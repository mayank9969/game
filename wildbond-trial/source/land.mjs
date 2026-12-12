// Shared designer sampling functions. The viewer walks the same surface used by the exporter.
import { clamp, smooth, mix, sq } from './sculpt.mjs';
const {sin,cos,abs,hypot}=Math;
export const garden=[-13,22], camp=[0,33], arena=[0,-39], dock=[0,88], gate=[0,-76];
export const pathX=z=>z>10?2.7*sin((z-10)*.079)*smooth((80-z)*.15):z< -27?2.1*sin((z+27)*.11):0;
export const riverZ=x=>3.61*sin(x*.067)+1.88*sin(x*.147);
export const boundary=(x,z)=>hypot(x/112,z/91)+.013*sin(.143*x+z*.193)+.017*sin(.109*x-.13*z);
export function height(x,z){
  const r=boundary(x,z),d=abs(z-riverZ(x)),far=smooth((abs(x)-14)/57);
  const hills=5.92+2.9*sin(.107*x+z*.073)+2.4*cos(.074*x-z*.071)+2.15*cos(.116*z+x*.12);
  const ridge=far*hills+smooth((-z-48)/28)*4.9;
  const plain=.42+.139*sin(x*.204+z*.086)+.112*cos(z*.149-x*.05)+.14*sin(z*.094);
  let y=plain+ridge;
  y=mix(y,.421,smooth((23-hypot(x+15,z-19))*.164));
  y=mix(y,.505,smooth((19-hypot(x,z+39))*.203));
  y=mix(y,.464,smooth((37-abs(x))*.142)*smooth((15-abs(z))*.16));
  y=mix(y,-1.914,smooth((r-.867)/.133));
  y=mix(y,-1.167-.285*cos(x*.507),smooth((9.27-d)*.215));
  return y;
}
export const bridgeY=z=>.528+.791*(1-sq(clamp(z/11,-1,1)));
export function walkY(x,z){
  if(abs(x)<5.12&&abs(z)<11.6)return bridgeY(z);
  if(abs(x)<4.82&&z>=75.5&&z<99)return .36;
  const on=hypot(x-garden[0],z-garden[1]);
  return height(x,z)+.635*smooth((5.44-on)/.93);
}
export function pathDistance(x,z){
  const a=abs(x-pathX(z))-(z>17&&z<34?5.88:4.43);
  const courtyard=hypot(x+5,z-23)-6.387;
  const circle=hypot(x,z+39)-14.97;
  const retreat=hypot(x+20,z-21)-4.548;
  return Math.min(a,courtyard,circle,retreat)+.238*sin(z*1.109+x*.86)+.266*cos(z*.562-x*.64);
}
export const grassPlots=[{x:0,z:-18,w:13,d:4.25},{x:-13,z:-24.2,w:6.5,d:3.63},{x:13,z:-23.1,w:6.5,d:4.04}];
export const inGrass=(x,z)=>grassPlots.some(p=>abs(x-p.x)<p.w&&abs(z-p.z)<p.d);
export const randomStream=seed=>()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};