import * as T from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { clamp, loop } from './data'

export class Actor {
  root = new T.Group()
  model: T.Group
  mixer: T.AnimationMixer
  clips: Record<string,T.AnimationClip> = {}
  action?: T.AnimationAction
  readonly id:string
  constructor(id:string, gltf:GLTF) {
    this.id=id
    this.model=gltf.scene
    this.model.traverse(m=>{
      if(m instanceof T.Mesh){
        m.castShadow=true
        m.receiveShadow=true
        m.frustumCulled=false
      }
    })
    this.root.name=id
    this.root.add(this.model)
    this.mixer=new T.AnimationMixer(this.model)
    for(const clip of gltf.animations)this.clips[clip.name.slice(id.length+1)]=clip
  }
  // Seek the GLB's skeleton, not the object transform. Sequencer and locomotion
  // can then share one actor without timers, transient clones or mixer races.
  pose(key:string,time:number){
    const clip=this.clips[key]
    if(!clip){this.mixer.stopAllAction();this.action=undefined;return}
    if(!this.action||this.action.getClip()!==clip){
      this.mixer.stopAllAction()
      this.action=this.mixer.clipAction(clip).reset().play()
    }
    this.action.time=loop(key)?time%clip.duration:clamp(time,0,clip.duration-.00001)
    this.mixer.update(0)
  }
  show(scene:T.Scene,x:number,y:number,z:number,angle=0,scale=1){
    if(this.root.parent!==scene)scene.add(this.root)
    this.root.visible=scale>.002
    this.root.position.set(x,y,z)
    this.root.rotation.set(0,angle,0,'YXZ')
    this.root.scale.setScalar(Math.max(.001,scale))
    return this
  }
}

export class Sounds {
  context?: AudioContext
  nodes = new Set<OscillatorNode>()
  enabled=true
  awaken(){
    if(!this.enabled||!window.AudioContext)return
    this.context??=new AudioContext()
    if(this.context.state==='suspended')void this.context.resume()
  }
  play(notes:number[],step=.109,volume=.057){
    const ctx=this.context
    if(!ctx||!this.enabled)return
    notes.forEach((note,i)=>{
      const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+i*step
      osc.type='sine';osc.frequency.setValueAtTime(note,t)
      gain.gain.setValueAtTime(.001,t)
      gain.gain.exponentialRampToValueAtTime(volume,t+.016)
      gain.gain.exponentialRampToValueAtTime(.0001,t+.276)
      osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+.28)
      this.nodes.add(osc);osc.onended=()=>this.nodes.delete(osc)
    })
  }
  stop(){for(const n of this.nodes){n.stop();n.disconnect()}this.nodes.clear()}
  dispose(){this.stop();void this.context?.close()}
}