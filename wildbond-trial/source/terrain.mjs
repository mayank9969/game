import { Color } from 'three';
import { Sculpt, mat, clamp, mix, smooth, sq, tau } from './sculpt.mjs';
import { height, boundary, pathDistance, riverZ, randomStream, grassPlots } from './land.mjs';
const {sin,cos,abs,hypot}=Math;

function sheet(M,material,nx,nz,fn){
  const P=[],I=[],C=[];
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const [x,y,z,c]=fn(i/nx,j/nz,i,j);
    P.push(x,y,z);C.push(...c);
    const k=j*(nx+1)+i;
    if(i&&j)I.push(k-1,k,k-1-nx,k-1,k-1-nx,k-2-nx);
  }
  // Return the tile edges under the island. A narrow first drop preserves top
  // normals along shared tile borders while giving the mesh real closed volume.
  const rim=[];
  for(let x=0;x<nx;x++)rim.push(x);
  for(let z=0;z<nz;z++)rim.push(z*(nx+1)+nx);
  for(let x=nx;x>0;x--)rim.push(nz*(nx+1)+x);
  for(let z=nz;z>0;z--)rim.push(z*(nx+1));
  let prev=rim;
  const base=material.name==='Spring water'?-1.74:material.name==='Lagoon'?-3.251:-5.13;
  for(const layer of [0,1]){
    const next=rim.map(i=>{
      const j=P.length/3;P.push(P[i*3],layer?base:P[i*3+1]-.004,P[i*3+2]);C.push(...C.slice(i*3,i*3+3));return j;
    });
    for(let k=0;k<rim.length;k++){
      const n=(k+1)%rim.length;I.push(prev[k],prev[n],next[k],prev[n],next[n],next[k]);
    }
    prev=next;
  }
  const cap=P.length/3;
  P.push((P[0]+P[(nx+1)*(nz+1)*3-3])*.5,base-.27,(P[2]+P[(nx+1)*(nz+1)*3-1])*.5);C.push(.334,.342,.366);
  for(let k=0;k<rim.length;k++)I.push(prev[k],prev[(k+1)%rim.length],cap);
  M.parts.push({material,P,I,C,W:[]});
}
const white=mat('Earth','#ffffff',.988);
white.twoSided=true;
export function earth(shade){
  const M=new Sculpt('meadow');
  const low=new Color('#5dbb44'),high=new Color('#abdc4e'),sun=new Color('#9cd643'),shadow=new Color('#2f9e44');
  const sand=new Color('#ffe2a5'),gold=new Color('#e9b76a'),dark=new Color('#75b969');
  const loam=new Color('#987951');
  const terrainPoint=(x,z)=>{
    const y=height(x,z),r=boundary(x,z),d=abs(z-riverZ(x));
    const variation=.5+.167*sin(.323*x+.579*z)+.126*cos(.451*x-.266*z)+.24*sin(.154*x+.124*z)+.101*cos(.947*x+.627*z);
    let color=low.clone().lerp(high,variation).lerp(sun,.295*sin(z*.757-x*.69)**2);
    color.lerp(shadow,smooth((y-4)*.073));
    const dist=pathDistance(x,z);
    const pale=d<8.3;
    const path=smooth((.487-dist)*.666)*smooth((d-7.393)*.867);
    const pond=grassPlots.some(p=>abs(x-p.x)<p.w+.5&&abs(z-p.z)<p.d+.5);
    if(pond)color.lerp(shadow,.667);
    else color.lerp(gold.clone().lerp(sand,variation),path);
    if(r>.896)color.lerp(sand,smooth((r-.893)*20));
    if(pale)color.lerp(d<6.2?dark:loam,smooth((8.357-d)*.73));
    for(const [cx,cz,w,k] of shade){
      if(Math.abs(x-cx)>w||Math.abs(z-cz)>w)continue;
      const shadow=smooth(1-hypot((x-cx)/w,(z-cz)/w))*k;
      color.r*=1-shadow*.95;color.g*=1-shadow*.751;color.b*=1-shadow*.413;
    }
    return [x,y,z,color.toArray()];
  };
  // Sections stay independently editable below the Studio per-mesh budget.
  for(let j=0;j<3;j++)for(let i=0;i<3;i++){
    sheet(M,white,62,52,(u,v)=>terrainPoint(-116+(i+u)*232/3,-96+(j+v)*64));
  }
  return M;
}
export function sea(){
  const M=new Sculpt('ocean');
  const m=mat('Lagoon','#ffffff',.448,.038);
  sheet(M,m,74,74,(u,v)=>{
    const x=(u-.5)*399,z=(v-.5)*399;
    const color=new Color('#5be3dd').lerp(new Color('#1887c5'),smooth((boundary(x,z)-.963)*1.75));
    return [x,-1.2+.025*Math.cos(x*2.7-z*1.86),z,color.toArray()];
  });return M;
}
export function stream(){
  const M=new Sculpt('stream'),water=mat('Spring water','#ffffff',.213,.108);
  water.alpha=.857;
  sheet(M,water,129,19,(u,v)=>{
    const x=(u-.5)*219,z=riverZ(x)+(v-.5)*18.64;
    const y=-.224+.024*cos(.527*x+2*z)+.019*sin(1.476*x+z)-smooth((abs(x)-96)/14);
    const base=new Color('#06abc3').lerp(new Color('#70f4d5'),(.446+.54*cos(v*tau))*.843+.0498*sin(x*2.328+z));
    return [x,y,z,base.toArray()];
  });return M;
}
export function glints(){
  const M=new Sculpt('ripples'),rnd=randomStream(72);
  const milk=mat('Whitewater','#c5fff6',.4,.203);
  for(let i=0;i<104;i++){
    const x=rnd()*141-70,z=riverZ(x)+12.96*(rnd()-.5);
    M.oval(milk,[x,-.156,z],[.164+rnd()*.657,.011,.026+.066*rnd()],{n:6,m:3,r:[0,rnd()*44-22,0]});
  }
  return M;
}
export function ridge(){
  const M=new Sculpt('upland'),rnd=randomStream(64);
  M.loft(mat('Coastal basalt','#819aa1'),[[-3.71,8.549,8.882,0],[.847,9.404,9.696,0],[7.461,8.231,7.924,0,.457],[13.828,6.863,6.296,.639,1.796],[16.171,4.277,5.874,.737,1.844],[17.176,0,0,.038,2.197]],{p:.776,n:11,steps:2,warp:(x,y,z,t)=>[x,y-.217*z+.246*x,z],tint:t=>.63+.322*t});
  M.oval(mat('Hilltop','#56b469'),[1.541,15.737,.013],[6.369,2.561,6.824],{n:10,m:6,r:[12,0,16],p:.777});
  return M;
}
export function cloud(){
  const M=new Sculpt('cloud'),white=mat('Mist','#fffdf6',1,.315);
  for(const [x,y,z,w,h] of [[-8,1,0,6,3.17],[1,3,-1,8.72,6.77],[6,1.5,2,7.14,4.06],[12,.74,0,5,2.164],[1,.14,2,14.6,1.932]]){
    M.oval(white,[x,y,z],[w,h,h*.897],{n:12,m:8,tint:(x,y)=>[.916+.083*y,.942+.057*y,1]});
  }return M;
}