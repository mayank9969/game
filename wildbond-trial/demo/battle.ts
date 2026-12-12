import * as T from 'three'
import type { Actor } from './actor'
import type { Island, Flourish } from './world'
import { clamp, ease, mix, clipTime, tau, type TrialState } from './data'
import timings from '../animation-cues.json'
import { walkY } from '../source/land.mjs'

const {sin,PI}=Math
const A=new T.Vector3(-3.418,.505,-38.238),B=new T.Vector3(3.36,.505,-39.614)
const pos=new T.Vector3(),focus=new T.Vector3(),up=new T.Vector3(0,1,0)
const bell=(x:number,start:number,end:number)=>sin(PI*clamp((x-start)/(end-start)))**2
export class Demonstration {
  cutGrass=new T.Group()
  capsule:Actor
  beacon:T.MeshStandardMaterial
  fx:Flourish
  camera:T.PerspectiveCamera
  island:Island
  constructor(island:Island,device:Actor,fx:Flourish,camera:T.PerspectiveCamera){
    this.island=island;this.capsule=device;this.fx=fx;this.camera=camera
    let light:T.MeshStandardMaterial|undefined
    device.model.traverse(m=>{if(m instanceof T.Mesh&&m.material.name==='Beacon')light=m.material})
    this.beacon=light!
    const grass=island.chunks.find(c=>c.tag==='tall_grass')!.items[0]
    for(let i=0;i<8;i++){
      const clump=grass.clone();clump.position.set((i%4-1.5)*1.336,0,Math.floor(i/4)*1.673);clump.rotation.set(0,i*2.98,0)
      this.cutGrass.add(clump)
    }
    island.scene.add(this.cutGrass)
  }
  clear(){
    this.island.tremor.value=0;this.cutGrass.visible=false
    this.capsule.root.visible=false;this.fx.group.visible=false
    this.beacon.emissive.setRGB(.497,.197,.027)
  }
  frame(state:TrialState,ally:Actor,wild:Actor,t:number,clock:number){
    const {scene}=this.island,{cue}=state
    const enter=cue==='encounter',capture=cue==='success'||cue==='failure'
    const portal=cue==='send'||cue==='recall'||cue==='heal'
    let alive=state.deployed?1:0,wildScale=1,alpha=0,throwFocus=0,zoomIn=0
    const camera=this.camera
    const wide=ally.id==='riftwing'||wild.id==='riftwing'
    const height=wide?1.758:1.644
    if(enter){
      const {wildEntrance,cameraTwoShot}=timings.encounter
      alpha=1-ease(t,cameraTwoShot[0],cameraTwoShot[1])
      wildScale=ease(t,wildEntrance[0],wildEntrance[0]+.235)
      const shake=1-ease(t,.626,1.394)
      this.island.tremor.value=shake;this.cutGrass.visible=shake>0
      this.cutGrass.position.set(B.x+.594,B.y-.123,B.z-1.259)
      this.cutGrass.scale.set(1,Math.max(.001,shake*.845),1)
      this.cutGrass.children.forEach((c,i)=>c.rotation.z=sin(21*tau*t*.191+i)*shake*.399)
    }
    if(capture){
      const c=timings.capture
      const failure=cue==='failure',draw=ease(t,...pair(c.drawInAndSpark))
      const release=failure?ease(t,3.59,4.018):ease(t,4.2,4.58)
      const [x,y,z]=this.throwCapsule(t,failure)
      wildScale=clamp(1-draw+release)
      if(t>1.416&&t<2.025)this.fx.play(B.x,B.y,B.z,(t-1.416)/.609,0x8efff6,true)
      if(t>3.483)this.fx.play(x,y,z,(t-3.483)/.897,failure?0xff785a:0xffed6b)
      if(t>4.151&&!failure)this.fx.play(B.x,B.y,B.z,(t-4.151)/1.192,0xc4ff95)
      throwFocus=ease(t,...pair(c.focus));zoomIn=throwFocus
      if(failure){throwFocus*=1-ease(t,...pair(c.failure.restoreCamera));zoomIn=throwFocus}
      else zoomIn*=1-.477*ease(t,4.101,4.583)
      const k=draw-release
      pos.copy(B).lerp(new T.Vector3(x,y+.657,z),k).addScaledVector(up,.561*bell(t,3.555,4.131))
    }else pos.copy(B)
    if(state.caught&&!cue){throwFocus=1;zoomIn=.523}
    const attack=cue==='attack'?bell(t,.262,.759):0
    if(portal)alive=this.relay(cue,A,t,clock,ally)
    else {
      ally.show(scene,A.x+attack*1.283,A.y,A.z-attack*.426,1.287,alive)
      if(enter&&t<.6)ally.pose('alert',t)
      else if((cue==='attack'||cue==='hit'||cue==='guard'||cue==='tired')&&t<clipTime(ally.id,cue)+.16)ally.pose(cue,t)
      else ally.pose('idle',clock)
    }
    const reveal=cue==='success'?ease(t,4.2,4.601):state.caught?1:0
    if(enter){pos.z-=2.08*(1-ease(t,.61,1.545));pos.x+=.749*(1-ease(t,.623,1.37))}
    wild.show(scene,pos.x,pos.y,pos.z,mix(-1.071,-.358,reveal),wildScale)
    if(enter&&t>=.6&&t<1.8)wild.pose('entrance',t-.6)
    else if(capture&&t>1.2&&t<3.57)wild.pose('resistance',t-1.2)
    else if(cue==='failure'&&t>=3.57&&t<4.317)wild.pose('alert',t-3.57)
    else if(cue==='success'&&t>4.196)wild.pose('happy',t-4.196)
    else if(cue==='attack'&&t>.436&&t<.912){wild.pose('hit',t-.436);this.fx.play(B.x-.987,B.y+.41,B.z,(t-.436)/.45,0xffcf57)}
    else wild.pose('idle',clock+.744)
    const narrow=camera.aspect<1,space=Math.max(1,1.102/camera.aspect)
    const dist=(wide?15.46:13.592)*space
    const framing=enter?alpha:0
    focus.set(-.22-.419*framing,height-(narrow?.526:.124)+framing*.391,-39.181)
    camera.position.set(-1.523-5.851*framing,5.477+framing*1.117+(space-1)*3,-39.181+dist-3.697*framing)
    const shift=(capture||state.caught)?throwFocus:0
    if(shift>0){
      const h=cue==='failure'?ease(t,3.555,3.957):ease(t,4.054,4.419)
      focus.lerp(new T.Vector3(B.x,mix(.993,1.784,state.caught&&!cue?1:h),B.z+.42),shift)
      const fall=1.792*zoomIn
      const portraitLens=Math.max(1,(wild.id==='riftwing'&&h>.1?.853:.556)/camera.aspect)
      camera.position.lerp(new T.Vector3(B.x-2.926,4.653-fall,B.z+(10.978-3.427*zoomIn)*portraitLens),shift)
    }
    camera.lookAt(focus)
  }
  throwCapsule(t:number,failure:boolean){
    const c=timings.capture
    const u=clamp((t-c.throw[0])/(c.throw[1]-c.throw[0])),drop=ease(t,...pair(c.closeAndDrop))
    const x=mix(-5.931,B.x,u),z=mix(-35.571,B.z+1.179,u)
    const wag=bell(t,...pair(c.pulses[0]))-bell(t,...pair(c.pulses[1]))
    const y=mix(2.95,1.657,u)+2.016*sin(u*PI)-1.152*drop+absWave(wag)
    const show=ease(t,.017,.247)*(1-ease(t,failure?3.887:4.086,failure?4.337:4.48))
    const turn=-.651*wag
    const cap=this.capsule.show(this.island.scene,x,y,z,-.245,.927*show)
    cap.root.rotation.z=-tau*u+turn
    if(t>=1.8&&t<3.5)cap.pose('close',.4*ease(t,1.8,2.138))
    else {
      const k=t<1.8?ease(t,...pair(c.open)):failure?ease(t,...pair(c.failure.reopen)):ease(t,4.08,4.388)
      cap.pose('open',.4*k)
    }
    const glow=clamp(Math.abs(wag)+ease(t,3.402,3.627))
    this.beacon.emissive.set(t<3.5?0xffa113:failure?0xff4122:0x52ffaf).multiplyScalar(1+glow*2.431)
    return [x,y,z]
  }
  relay(key:'send'|'recall'|'heal',origin:T.Vector3,t:number,clock:number,ally:Actor,angle=1.127){
    const {x,y,z}=origin,healing=key==='heal',send=key==='send'
    const scale=healing?1:send?ease(t,...pair(timings.sendOut.appear)):1-ease(t,...pair(timings.recall.drawIn))
    const amt=1-scale
    const y0=walkY(x,z)
    if(!healing){
      const size=.686*ease(t,0,.192)*(1-ease(t,send?.648:1.179,send?1.048:1.357))
      const cap=this.capsule.show(this.island.scene,x+.773,y0+.128,z+1.509,.072,size)
      if(send||t<.82)cap.pose('open',.4*ease(t,send?.12:0,send?.52:.4))
      else cap.pose('close',.4*ease(t,.82,1.22))
    }
    ally.show(this.island.scene,x+.773*amt,y+amt*.758,z+1.509*amt,angle,scale)
    if(healing)ally.pose('happy',t)
    else if(send)ally.pose('entrance',Math.max(0,t-.35))
    else ally.pose('idle',clock)
    this.fx.play(x,y,z,healing?t/1.419:(t-.149)/.976,healing?0xa3ff8b:0x95fcff,key==='recall')
    return scale
  }
}

function pair(a:number[]):[number,number]{return [a[0],a[1]]}
function absWave(x:number){return Math.abs(x)*.192}