import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Actor, Sounds } from './actor'
import { Flourish, Garden, Island, shadow } from './world'
import { travelKeys, Walker } from './walk'
import { Demonstration } from './battle'
import { clamp, mix, ease, byId, clipTime, fileRoot, initial, loop, roster, sequences, type Cue, type Mode, type TrialState } from './data'
import { walkY } from '../source/land.mjs'

const orientations=[-.372,-.592,-.537,-.641,-.314,-.48,-.292,-.738,-.467,-.492]
const span=[5.657,6.316,6.304,13,7.883,11.896,5.985,7.037,7.432,10.221]
const footprint=[.891,1.199,.979,2.352,1.652,.821,.946,.787,1.094,1.193]
const {PI,sin,cos,max,min,exp,hypot}=Math
const V=T.Vector3

export class Engine {
  canvas: HTMLCanvasElement
  publish: (value:TrialState)=>void
  notify: (error:string)=>void
  renderer:T.WebGLRenderer
  state:TrialState={...initial}
  actors: Record<string, Actor>={}
  island!:Island
  garden!:Garden
  battle!:Demonstration
  camera=new T.PerspectiveCamera(44,1,.079,376)
  sounds=new Sounds()
  walk=new Walker()
  fx=new Flourish()
  shadows=[shadow(),shadow(),shadow(),shadow()]
  shadowCount=0
  disposed=false
  frozen=false
  tick=0
  frameId=0
  now=0
  animTime=0
  cueTime=0
  selectTime=0
  previousTime=0
  angle=orientations[0];angleGoal=this.angle
  pitch=.176;pitchGoal=.176
  zoom=1;zoomGoal=1
  speedCap=1.853
  messageTime=0
  pointers=new Map<number,{x:number;y:number}>()
  lastPinch=0
  resizeObserver:ResizeObserver
  boundsCache=new Map<string,T.Vector3[]>()
  homeFrame=0
  constructor(canvas:HTMLCanvasElement,listener:(s:TrialState)=>void,failure:(s:string)=>void){
    this.canvas=canvas;this.publish=listener;this.notify=failure
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:location.search.includes('qa=1')})
    this.renderer.setClearColor(0x8addf4,1)
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap
    this.resizeObserver=new ResizeObserver(this.resize);this.resizeObserver.observe(canvas)
    window.addEventListener('keydown',this.key);window.addEventListener('keyup',this.up)
    window.addEventListener('blur',this.blur)
    canvas.addEventListener('pointerdown',this.down);canvas.addEventListener('pointermove',this.move)
    canvas.addEventListener('pointerup',this.release);canvas.addEventListener('pointercancel',this.release)
    canvas.addEventListener('wheel',this.wheel,{passive:false});canvas.addEventListener('contextmenu',this.menu)
    this.load().catch(e=>{if(!this.disposed){this.notify(e instanceof Error?e.message:String(e));console.error(e)}})
  }
  async load(){
    const loader=new GLTFLoader()
    const [ground,...models]=await Promise.all(['environment/sunmeadow','environment/field_capsule','environment/scale_figure',...roster.map(c=>'creatures/'+c.id)].map(name=>loader.loadAsync(`${fileRoot}exports/${name}.glb`)))
    if(this.disposed)return
    this.island=new Island(ground.scene)
    this.garden=new Garden(this.island)
    const ids=['field_capsule','scale_figure',...roster.map(c=>c.id)]
    models.forEach((gltf,i)=>{
      const id=ids[i];this.actors[id]=new Actor(id,gltf)
      if(i<2)return
      const points:T.Vector3[]=[]
      gltf.scene.updateMatrixWorld(true)
      gltf.scene.traverse(m=>{
        if(!(m instanceof T.Mesh))return
        const a=m.geometry.attributes.position
        for(let j=0;j<a.count;j+=4)points.push(new V(a.getX(j),a.getY(j),a.getZ(j)).applyMatrix4(m.matrixWorld))
      });this.boundsCache.set(id,points)
    })
    this.battle=new Demonstration(this.island,this.actors.field_capsule,this.fx,this.camera)
    this.island.scene.add(this.fx.group)
    this.walk.reset();this.selectTime=-1;this.resize()
    this.frame(0);this.patch({ready:true});this.previousTime=performance.now();this.frameId=requestAnimationFrame(this.update)
  }
  patch(partial:Partial<TrialState>){
    this.state={...this.state,...partial};this.publish(this.state)
  }
  showNote(message:string,duration=2.27){this.messageTime=duration;this.patch({message})}
  blur=()=>{this.walk.clear();this.pointers.clear();this.lastPinch=0}
  resize=()=>{
    if(this.disposed)return
    const w=max(1,this.canvas.clientWidth),h=max(1,this.canvas.clientHeight)
    const dpi=min(this.speedCap,window.devicePixelRatio,max(1,1781/max(w,h)))
    this.renderer.setPixelRatio(dpi);this.renderer.setSize(w,h,false)
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.garden?.resize(w,h)
  }
  key=(e:KeyboardEvent)=>{
    if(!this.state.ready||e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]'))return
    if((e.target as Element)?.matches('input,select,textarea,[contenteditable]'))return
    const {mode,cue,index}=this.state
    if(e.code==='KeyR'&&!e.repeat){this.reset();return}
    if(cue){if(e.code==='Escape')this.skip();return}
    if(mode==='explore'&&travelKeys.includes(e.code)){this.walk.input.add(e.code);e.preventDefault();return}
    if(e.repeat)return
    if(mode==='inspect'){
      if(e.code==='ArrowRight'||e.code==='ArrowLeft'){this.select(index+(e.code==='ArrowRight'?1:-1));e.preventDefault()}
      if(e.code==='Space'&&!(e.target as Element)?.matches('button')){this.pause();e.preventDefault()}
      if(e.code==='Digit1')this.view(0)
      if(e.code==='Digit2')this.view(-PI/2)
      if(e.code==='Digit3')this.view(PI)
    }else if(mode==='explore'){
      if(e.code==='KeyE')this.mode(this.walk.garden?'inspect':'demos',!this.walk.garden)
    }
  }
  up=(e:KeyboardEvent)=>this.walk.input.delete(e.code)
  down=(e:PointerEvent)=>{
    if(this.state.cue||!this.state.ready||this.state.mode==='demos')return
    this.canvas.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(this.state.spin)this.patch({spin:false})
    if(this.pointers.size===2)this.lastPinch=this.pinch()
  }
  release=(e:PointerEvent)=>{this.pointers.delete(e.pointerId);this.lastPinch=0}
  pinch(){const [a,b]=this.pointers.values();return hypot(a.x-b.x,a.y-b.y)}
  move=(e:PointerEvent)=>{
    const p=this.pointers.get(e.pointerId)
    if(!p||this.state.cue)return
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY
    if(this.pointers.size===2){
      const now=this.pinch();this.dolly((this.lastPinch-now)*.0075);this.lastPinch=now;return
    }
    if(this.state.mode==='inspect'){
      this.angleGoal+=dx*.0097;this.pitchGoal=clamp(this.pitchGoal+dy*.005,-.038,1.362)
    }else if(this.state.mode==='explore'){
      this.walk.yaw-=dx*.0071;this.walk.pitch=clamp(this.walk.pitch+dy*.0049,-.063,1.14)
    }
  }
  menu=(e:MouseEvent)=>e.preventDefault()
  wheel=(e:WheelEvent)=>{e.preventDefault();this.dolly(clamp(e.deltaY,-110,110)*.00156)}
  dolly(x:number){
    if(this.state.mode==='inspect')this.zoomGoal=clamp(this.zoomGoal*exp(x),.379,1.486)
    else if(this.state.mode==='explore')this.walk.distance=clamp(this.walk.distance*exp(x),7.48,23.49)
  }
  view(yaw:number){
    if(this.state.mode!=='inspect')return
    this.pitchGoal=.067;this.angleGoal=this.angle+Math.atan2(sin(yaw-this.angle),cos(yaw-this.angle));this.patch({spin:false})
  }
  center(immediate=false){
    this.angleGoal=orientations[this.state.index];this.zoomGoal=1;this.pitchGoal=this.state.index===4?.349:.176
    if(immediate){this.angle=this.angleGoal;this.zoom=1;this.pitch=this.pitchGoal}
    this.walk.home();if(this.state.spin)this.patch({spin:false})
  }
  select(i:number){
    if(this.state.cue)return
    const index=(i+roster.length)%roster.length
    this.selectTime=this.now;this.animTime=0;this.homeFrame=0
    this.patch({index,spin:false,paused:false,animation:'idle',message:''});this.center(true)
    this.sounds.play([582,769],.052,.032)
  }
  toggle(flag:'spin'|'compare'|'neutral'|'sound'){
    if(flag==='sound'){
      this.sounds.enabled=!this.state.sound
      if(this.sounds.enabled){this.sounds.awaken();this.sounds.play([630,824])}else this.sounds.stop()
    }
    if(flag==='compare')this.zoomGoal=1
    this.patch({[flag]:!this.state[flag]})
  }
  pause(){if(roster[this.state.index].pilot)this.patch({paused:!this.state.paused})}
  animation(key:string){
    if(this.state.mode!=='inspect'||!roster[this.state.index].pilot)return
    this.animTime=0;this.patch({animation:key,paused:false})
  }
  pilot(id:string,wild=false){
    if(this.state.cue||!byId(id)?.pilot)return
    const {ally,wild:other}=this.state
    const pair=wild?{wild:id,ally:ally===id?other:ally}:{ally:id,wild:other===id?ally:other}
    this.patch({...pair,caught:false,deployed:true,wildShown:true});this.sounds.play([523,659],.052,.036)
  }
  mode(mode:Mode,encounter=false){
    if(this.state.cue)return
    this.blur();this.sounds.stop();this.cueTime=0;this.animTime=0
    if(mode==='explore'&&this.state.mode==='inspect'&&!this.walk.garden)this.walk.reset()
    // Keep the crossing position and disarm that patch until the walker exits it.
    this.patch({mode,caught:false,cue:'',wildShown:!encounter,deployed:true,spin:false,animation:'idle',paused:false,message:''})
    if(this.garden)this.garden.dirty=true
    if(mode==='inspect'){this.selectTime=this.now;this.center(true)}
    if(encounter)this.play('encounter')
  }
  travelTo(x:number,z:number){
    if(this.state.cue)return
    this.walk.reset(x,z)
    this.patch({deployed:true,message:''})
  }
  play(cue:Cue){
    if(!this.state.ready||this.state.cue)return
    if(this.state.mode!=='demos'&&cue==='encounter'){this.mode('demos',true);return}
    const portal=cue==='send'||cue==='recall'||cue==='heal'
    if(!portal&&this.state.mode!=='demos'||cue==='recall'&&!this.state.deployed)return
    this.blur();this.cueTime=0;this.sounds.stop()
    if(cue==='encounter')this.sounds.play([448,572,673],.118)
    if(cue==='send'||cue==='heal')this.sounds.play([523,659,784,988])
    if(cue==='recall')this.sounds.play([741,581,373])
    this.patch({cue,caught:false,deployed:cue!=='send',wildShown:cue!=='encounter',message:''})
  }
  finish(){
    const {cue}=this.state
    this.cueTime=0
    this.patch({cue:'',deployed:cue!=='recall',wildShown:true,caught:cue==='success'})
    if(cue==='failure')this.showNote(`${byId(this.state.wild).name} broke free!`,1.83)
    if(cue==='recall')this.showNote('Companion recalled',1.56)
  }
  skip(){if(this.state.cue){this.sounds.stop();this.finish()}}
  reset(){
    this.blur();this.sounds.stop();this.battle?.clear()
    this.animTime=0;this.cueTime=0;this.messageTime=0;this.selectTime=-1;this.homeFrame=0
    this.walk.reset()
    for(const a of Object.values(this.actors)){a.root.visible=false;a.mixer.stopAllAction();a.action=undefined}
    this.patch({...initial,ready:this.state.ready,mode:this.state.mode,index:this.state.index,sound:this.state.sound,ally:this.state.ally,wild:this.state.wild})
    this.center(true);if(this.garden)this.garden.dirty=true
    if(this.state.ready)this.frame(0)
  }
  update=(timestamp:number)=>{
    if(this.disposed)return
    const dt=min(.226,max(0,(timestamp-this.previousTime)/1000));this.previousTime=timestamp
    if(!this.frozen&&!document.hidden)this.frame(dt)
    this.frameId=requestAnimationFrame(this.update)
  }
  frame(dt:number){
    this.now+=dt
    if(this.messageTime>0){this.messageTime-=dt;if(this.messageTime<=0)this.patch({message:''})}
    const {cue}=this.state
    if(cue){
      const prev=this.cueTime;this.cueTime+=dt
      if(cue==='encounter'&&this.cueTime>=.6&&!this.state.wildShown)this.patch({wildShown:true})
      if(cue==='success'||cue==='failure'){
        const hit=(at:number)=>prev<at&&this.cueTime>=at
        if(hit(.5))this.sounds.play([370,580],.063)
        if(hit(1.8)||hit(2.47)||hit(2.96))this.sounds.play([407],.124,.055)
        if(hit(3.5))this.sounds.play(cue==='success'?[659,831,988,1318]:[514,402,305],.126)
        if(hit(4.2)&&cue==='success')this.patch({caught:true})
      }
      if(this.cueTime>=sequences[cue][1])this.finish()
    }
    for(const a of Object.values(this.actors))a.root.visible=false
    for(const s of this.shadows)s.visible=false
    this.shadowCount=0;this.battle.clear()
    if(this.state.mode==='inspect')this.inspect(dt)
    else this.world(dt)
    this.tick++
  }
  addShadow(actor:Actor,ground:number,rx:number,rz:number,opacity=.456){
    if(!actor.root.visible)return
    const s=this.shadows[this.shadowCount++]
    if(s.parent!==actor.root.parent)actor.root.parent!.add(s)
    const p=actor.root.position,q=actor.root.scale.x
    s.visible=true;s.position.set(p.x,ground,p.z);s.rotation.set(-PI/2,actor.root.rotation.y,0,'YXZ')
    s.scale.set(rx*q,rz*q,1);s.material.uniforms.density.value=opacity
  }
  inspect(dt:number){
    const {index,animation,paused,compare,neutral,spin,speed}=this.state
    const info=roster[index],actor=this.actors[info.id],avatar=this.actors.scale_figure
    const {camera,scene}=this.garden,aspect=camera.aspect
    if(spin)this.angleGoal+=dt*.443
    this.angle=mix(this.angle,this.angleGoal,1-exp(-14*dt));this.pitch=mix(this.pitch,this.pitchGoal,1-exp(-13*dt))
    this.zoom=mix(this.zoom,this.zoomGoal,1-exp(-12*dt))
    if(!paused)this.animTime+=dt*speed
    if(info.pilot&&!loop(animation)&&this.animTime>clipTime(info.id,animation)+.286)this.animation('idle')
    const m=new T.Matrix4().makeRotationX(this.pitch).multiply(new T.Matrix4().makeRotationY(this.angle))
    const box=new T.Box3(),tmp=new V()
    for(const p of this.boundsCache.get(info.id)!)box.expandByPoint(tmp.copy(p).applyMatrix4(m))
    const width=box.max.x-box.min.x,depth=box.max.z-box.min.z
    const room=compare?width+2.795:width
    const narrow=aspect<=1.03
    const fraction=narrow?.849:index===3?.438:aspect<1.32?.493:.481
    const maxHeight=narrow?(this.canvas.clientHeight<740?.338:.375):.498
    const tall=max(compare?5.07/maxHeight:span[index],(box.max.y-box.min.y)/maxHeight,room/(aspect*fraction),depth*.872)
    this.homeFrame=this.homeFrame?mix(this.homeFrame,tall,1-exp(-14*dt)):tall
    const h=this.homeFrame
    const intro=ease(this.now-this.selectTime,0,.245),setback=compare?-1.389:0
    const rise=(1-intro)*h*.042
    const yCenter=(compare?max(5,box.max.y)*.5:(box.min.y+box.max.y)*.5)
    const y=yCenter+(narrow?.023:-.047)*h
    const zc=(box.min.z+box.max.z)*.5
    const space=narrow?0:max(0,room-.271*h*aspect)*.326
    const offX=-(box.min.x+box.max.x)*.5+setback+space
    actor.show(scene,offX,rise,-zc*.354,this.angle,1-.119*(1-intro));actor.pose(animation,this.animTime)
    this.addShadow(actor,.0082,footprint[index]*1.523,info.dimensions[2]*.599,index===4?.319:.532)
    if(compare){avatar.show(scene,width*.5+.267+space,0,0,-.272);avatar.pose('',0);this.addShadow(avatar,.01,.928,.636)}
    const dist=h*this.zoom/(2*Math.tan(camera.fov*PI/360))
    camera.position.set(0,y+sin(this.pitch)*dist,cos(this.pitch)*dist);camera.lookAt(0,y,0)
    camera.far=max(164,dist+50);camera.updateProjectionMatrix()
    this.renderer.shadowMap.enabled=true
    this.garden.update(this.renderer,this.island,neutral,this.now,h)
    this.renderer.render(scene,camera)
  }
  world(dt:number){
    const {scene}=this.island,{mode,cue,deployed}=this.state
    const ally=this.actors[this.state.ally],wild=this.actors[this.state.wild],fig=this.actors.scale_figure
    const w=this.walk
    if(mode==='explore'){
      const slices=max(1,Math.ceil(dt*40))
      let encounter=false
      for(let i=0;i<slices;i++)encounter=w.step(dt/slices,!cue,ally.id==='riftwing')||encounter
      if(this.state.zone!==w.zone||this.state.atGarden!==w.garden)this.patch({zone:w.zone,atGarden:w.garden})
      if(encounter&&deployed&&!cue){this.play('encounter');this.world(0);return}
      const {player:p,pet:c}=w
      fig.show(scene,p.x,p.y,p.z,w.heading);fig.pose(w.speed>.01?'walk':'',w.stride)
      this.addShadow(fig,p.y+.097,1.013,.799)
      if(cue==='recall'||cue==='send'||cue==='heal')this.battle.relay(cue,c,this.cueTime,this.now,ally,w.petHeading)
      else if(deployed){
        const walking=w.petSpeed>.396
        ally.show(scene,c.x,c.y,c.z,w.petHeading)
        if(ally.id==='riftwing')ally.root.rotation.z=w.lean
        ally.pose(walking?'travel':'idle',walking?w.petStride:this.now)
      }
      w.aim(this.camera)
    }else{
      this.battle.frame(this.state,ally,wild,this.cueTime,this.now)
    }
    for(const a of [ally,wild,this.actors.field_capsule]){
      if(!a.root.visible)continue
      const p=a.root.position,air=a.id==='riftwing',cap=a.id==='field_capsule'
      this.addShadow(a,walkY(p.x,p.z)+.056,cap?.666:air?2.793:1.347,cap?.598:air?1.711:a.id==='cindlet'?1.998:1.227,air?.293:.484)
    }
    this.island.update(this.camera,this.now,false,mode==='demos');this.renderer.shadowMap.enabled=false;this.renderer.render(scene,this.camera)
  }
  dispose(){
    this.disposed=true;cancelAnimationFrame(this.frameId);this.sounds.dispose();this.resizeObserver.disconnect()
    window.removeEventListener('keydown',this.key);window.removeEventListener('keyup',this.up);window.removeEventListener('blur',this.blur)
    const c=this.canvas;c.removeEventListener('pointerdown',this.down);c.removeEventListener('pointermove',this.move);c.removeEventListener('pointerup',this.release);c.removeEventListener('pointercancel',this.release);c.removeEventListener('wheel',this.wheel);c.removeEventListener('contextmenu',this.menu)
    this.garden?.target.dispose();this.garden?.lights.key.shadow.dispose()
    const seen=new Set<T.Mesh>()
    for(const root of [this.garden?.scene,this.island?.scene,...Object.values(this.actors).map(a=>a.root)])root?.traverse(m=>{
      if(m instanceof T.Mesh&&!seen.has(m)){
        seen.add(m);m.geometry.dispose();m.material.dispose()
        if(m instanceof T.SkinnedMesh)m.skeleton.dispose();if(m instanceof T.InstancedMesh)m.dispose()
      }
    })
    this.renderer.dispose()
  }
}