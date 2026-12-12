import * as T from 'three'
import { walkY, boundary, inGrass, garden } from '../source/land.mjs'
import navigation from './navigation.json'
import { clamp, mix } from './data'

const {cos,sin,abs,hypot,atan2,PI}=Math
const shortest=(from:number,to:number)=>atan2(sin(to-from),cos(to-from))
export const travelKeys=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']

function resolve(x:number,z:number,r:number){
  for(const o of navigation.collision){
    const dx=x-o.x,dz=z-o.z,b=o.r+r
    if(abs(dx)>b||abs(dz)>b)continue
    const d=hypot(dx,dz)
    if(d<b){x=o.x+dx*b/Math.max(.01,d);z=o.z+dz*b/Math.max(.01,d)}
  }
  if(z<-73.72&&abs(x)<10.7)z=-73.72
  if(z>81&&abs(x)<5){x=clamp(x,-4.2,4.2);z=Math.min(z,97.38)}
  else if(boundary(x,z)>.925){
    const k=.925/boundary(x,z);x*=k;z*=k
  }
  // Permit shallow stream crossings anywhere, but do not clip through the bridge rails.
  if(abs(z)<10.45&&abs(x)>4.05&&abs(x)<5.68)x=Math.sign(x)*(abs(x)<4.92?4.05:5.68)
  return [x,z]
}

export class Walker {
  player=new T.Vector3()
  pet=new T.Vector3()
  yaw=0;pitch=.28;distance=13.2
  heading=PI;petHeading=PI;lean=0
  speed=0;stride=0;petStride=0;petSpeed=0
  zone='Field Camp';wasGrass=false;garden=false
  input=new Set<string>()
  stick=new T.Vector2()
  keys(...names:string[]){return names.some(k=>this.input.has(k))?1:0}
  clear(){this.input.clear();this.stick.set(0,0)}
  reset(x=0,z=33){
    this.player.set(x,walkY(x,z),z);this.pet.set(x+2.284,walkY(x+2.284,z+2.43),z+2.43)
    this.home();this.heading=PI;this.petHeading=PI;this.lean=0;this.speed=0;this.petSpeed=0;this.clear()
    this.zone='Field Camp';this.wasGrass=inGrass(x,z);this.garden=false
  }
  home(){this.pitch=.224;this.yaw=0;this.distance=16.67}
  step(dt:number,active:boolean,hover:boolean){
    const dx=active?this.keys('KeyD','ArrowRight')-this.keys('KeyA','ArrowLeft')+this.stick.x:0
    const dz=active?this.keys('KeyS','ArrowDown')-this.keys('KeyW','ArrowUp')+this.stick.y:0
    const normal=Math.max(1,hypot(dx,dz)),step=dt*(this.keys('ShiftLeft','ShiftRight')?16.71:9.13)
    const p=this.player,c=this.pet
    const x0=p.x,z0=p.z
    let x=x0,z=z0
    if(dx||dz){
      const vx=(dx*cos(this.yaw)+dz*sin(this.yaw))/normal,vz=(dz*cos(this.yaw)-dx*sin(this.yaw))/normal
      ;[x,z]=resolve(x0+vx*step,z0+vz*step,.632)
      this.heading+=shortest(this.heading,atan2(vx,vz))*(1-Math.exp(-13*dt))
    }
    p.set(x,mix(p.y,walkY(x,z),1-Math.exp(-22*dt)),z)
    this.speed=hypot(x-x0,z-z0)/Math.max(.001,dt);this.stride+=this.speed*dt*.128
    const f=hover?2.897:2.13,side=hover?3.164:2.645
    let [tx,tz]=resolve(x-sin(this.heading)*f-cos(this.heading)*side,z-cos(this.heading)*f+sin(this.heading)*side,.67)
    if(abs(z)<12.113&&abs(x)<5.18)tx=clamp(tx,-3.391,3.391)
    const distance=hypot(tx-c.x,tz-c.z)
    const rate=distance>11.49?1:Math.min(dt*22/Math.max(.0001,distance),1-Math.exp(-dt*6.7))
    let [cx,cz]=resolve(mix(c.x,tx,rate),mix(c.z,tz,rate),.605)
    const delta=hypot(cx-c.x,cz-c.z)
    this.petSpeed=delta/Math.max(.001,dt)
    if(this.petSpeed<.13&&distance>2.54||hypot(x-cx,z-cz)>11.321){cx=tx;cz=tz}
    // Close to formation face the trail, not the moving side offset. This avoids
    // spinning back towards the player when the offset crosses the pet on turns.
    const chasing=clamp((distance-1.9)/3.05)
    const dir=this.heading+shortest(this.heading,atan2(cx-c.x,cz-c.z))*chasing
    const turn=shortest(this.petHeading,dir)
    this.petHeading+=turn*(1-Math.exp(-7.9*dt));this.lean=mix(this.lean,clamp(turn,-1,1)*-.378,1-Math.exp(-dt*7))
    this.petStride+=dt*clamp(this.petSpeed*.168,1,2.807)
    c.set(cx,mix(c.y,walkY(cx,cz),distance>11?1:1-Math.exp(-24*dt)),cz)
    this.garden=hypot(x-garden[0],z-garden[1])<5.552
    const grass=inGrass(x,z),entered=grass&&!this.wasGrass
    this.wasGrass=grass
    this.zone=this.garden?'Inspection Garden':z>71?'Arrival Dock':z>12?'Field Camp':z>-12?'Sunmeadow Stream':z>-28?'Tall Grass':z>-57?'Battle Clearing':'Woodland Gate'
    return entered
  }
  aim(camera:T.PerspectiveCamera){
    const p=this.player,d=this.distance*Math.max(1,.906/camera.aspect),h=cos(this.pitch)*d
    const anchor=new T.Vector3(p.x,p.y+1.84,p.z)
    const x=p.x+sin(this.yaw)*h,z=p.z+cos(this.yaw)*h,y=Math.max(anchor.y+sin(this.pitch)*d,walkY(x,z)+2.897)
    camera.position.set(x,y,z)
    camera.lookAt(anchor)
  }
}