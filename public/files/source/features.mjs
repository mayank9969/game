import { mat, ink, snow, gold, cream, sides, tau, mix, sp, spline, v, clamp } from './sculpt.mjs';
import { Color } from 'three';

export const along={fixed:[0,0,1]};
export function edge(M,m,points,size,o={}){
  const a=points[0],b=points.at(-1),A=v(a).sub(v(b)).normalize();
  const axis=Math.abs(A.x)>.62?[0,0,1]:[1,0,0];
  M.sweep(m,points.map(([x,y,z,w=1,d=w,roll=0])=>[x,y,z,w*size,d*size,roll]),{n:12,axis,...o});
}
export const mirror=(s,points)=>points.map(([x,...args])=>[x*s,...args]);
export const mount=(f,h)=>(x,y)=>f(x,y)+h;
export const night=mat('Lid','#181129',.5);

// Overlapping tapered eyelids with a contrasting iris. Positive tilt lifts the outside.
export function stern(M,sf,x,y,w,h,o={}){
  const {tilt=.5,iris=gold,brow,top=night,gleam=snow,pupil=night,offset=.027,look=0,slit=.29}=o;
  for(const s of sides){
    const xy=(a,b,k=1)=>[s*(x+a*w),y+h*(b+a*tilt),k];
    const scale=w/.22;
    const shape=k=>[xy(-k,.17*k),xy(-k*.46,.624*k),xy(.437*k,.76*k),xy(k,1.07*k),xy(.85*k,.017*k),xy(.414*k,-.732*k),xy(-.395*k,-.83*k)];
    M.stamp(top,shape(1.18),sf,offset,.037*scale);
    M.stamp(iris,shape(.944),sf,offset+.035*scale,.034*scale);
    if(pupil){
      const cx=s*(x-.205*w)+look*w;
      M.dot(pupil,sf,cx,y-.099*h,w*slit,h*.721,offset+.068*scale,.018*scale,-5*s);
      M.dot(gleam,sf,cx-.088*w,y+.238*h,w*.116,w*.112,offset+.09*scale,.006*scale,0,{n:10});
    }
    if(brow)M.stroke(brow,sf,[xy(-1.235,.06,.39),xy(-.487,.872,.858),xy(.59,1.109,1.24),xy(1.33,1.77,.068)],h*.564,offset+.059*scale,{n:10,p:.76});
  }
}
export function nose(M,m,center,w,o={}){
  M.oval(m,center,[w,w*.64,w*.543],{p:.695,n:14,m:8,warp:(x,y,z)=>[x*(1+.295*y),y,z],...o});
}

// Soft, curved ringed tails: the stripes share a surface and never float off it.
export function tailRings(M,name,rows,palette,rings,o={}){
  const {n=18,bulge=.044,axis=[0,1,0]}=o;
  const colors=palette.map(h=>new Color(h).toArray());
  const m=mat(name,'#ffffff',.96);
  const count=rows.length-1;
  M.sweep(m,rows,{axis,n,steps:Math.ceil(rings*7/count),warp:(x,y,z,t,u,f)=>{
    const r=spline(rows,t),flight=1+bulge*Math.sin(t*rings*tau)-.014*Math.cos(Math.atan2(f,u)*7);
    return [mix(r[0],x,flight),mix(r[1],y,flight),mix(r[2],z,flight)];
  },tint:(t,x,y)=>{
    const idx=clamp(Math.floor(t*rings+.04),0,rings-1);
    return colors[idx%colors.length];
  }});
}
export function paws(M,m,s,x,z,w,h,d,o={}){
  const {toe=m,claw,base=0}=o;
  const f=h/2;
  M.loft(m,[[base,.685*w,.8*d,z,x*s],[base+.13*h,.94*w,.94*d,z,x*s],[base+f,w,d,z-.034*d,x*s],[base+.87*h,w*.847,d*.786,z-.184*d,x*s],[base+1.11*h,0,0,z-.362*d,x*s]],{steps:2,n:14,p:.764});
  for(let i=-1;i<=1;i++){
    const X=x*s+w*i*.558,Z=z+d*(.81-.15*Math.abs(i));
    M.oval(toe,[X,base+h*.389,Z],[w*.375,h*.377,d*.387],{n:10,m:6,p:.83,r:[0,i*11,0]});
    if(claw)M.sweep(claw,[[X,base+h*.446,Z+.14*d,w*.199],[X,base+h*.328,Z+.41*d,w*.197,h*.169],[X+i*.07*w,base+.053*h,Z+.65*d,0]],{n:8,steps:2,p:.74});
  }
}
export function maskMouth(M,sf,x,y,w,d,s=1,o={}){
  const {m=ink,z=.072}=o;
  M.stroke(m,sf,[[x-w*.64*s,y+d*.05,.12],[x,y-d*.306],[x+w*.672*s,y-d*.043],[x+w*s,y+d*.61,.09]],.018*w/.214,z);
}
export {ink,cream,snow,gold};