import { Writer, exportModel, json } from './export.mjs';
import { Sculpt, tau, sides, mat, clamp } from './sculpt.mjs';
import * as prop from './props.mjs';
import * as top from './terrain.mjs';
import { pedestal, scaleFigure, walk, capsule, hinge } from './garden.mjs';
import { height, pathX, pathDistance, garden, grassPlots, boundary, riverZ, inGrass, randomStream } from './land.mjs';

const W=new Writer('sunmeadow'),rnd=randomStream(217847),{sin,cos,abs,hypot}=Math;
const library=new Map(),shade=[],collision=[],trees=[];
let sequence=0;
function register(item,ao=0,vertex=true){
  const mesh=W.mesh(item,{ao,vertex});library.set(item.id,mesh);return mesh;
}
function add(id,x,z,size=1,angle=0,y=height(x,z),r=0,k=0){
  if(r)collision.push({x,z,r:r*size,kind:id});
  if(k)shade.push([x,z,k*size,.665]);
  const s=Array.isArray(size)?size:[size,size,size];
  if(!library.get(id))throw Error('Unregistered '+id);
  return W.place(library.get(id),id+'_'+sequence++,[x,y,z],[0,angle,0],s);
}
async function prefab(model,ao=.94,vertex=true){
  register(model,ao,vertex);
  const file=new Writer(model.id);file.place(file.mesh(model,{vertex}),model.id);
  await file.write(`exports/environment/${model.id}.glb`);
}

await exportModel(scaleFigure(),[walk],'environment',.29);
await exportModel(capsule(),[hinge(false),hinge(true)],'environment',.082);
await prefab(pedestal(),.28,false);
for(const make of [prop.hut,prop.bridge,prop.dock,prop.gate,prop.boulder,prop.fence])await prefab(make());
for(let i=0;i<4;i++){
  const tree=prop.tree(i);
  if(!i)await prefab(tree,1.76);else register(tree,1.76);
  register(prop.flower(i),.073);
}
for(const name of ['tall_grass','short_grass','fern']){
  const model=prop.foliage(name);
  if(name==='tall_grass')await prefab(model,.16);else register(model,.094);
}
register(prop.shrub(),.371);register(top.ridge());register(top.cloud(),0,false);
const pebble=new Sculpt('cobble');
pebble.oval(mat('Path pebble','#ffdfa4'),[0,-.029,0],[.583,.104,.424],{n:7,m:4,p:.754});register(pebble);
const flake=new Sculpt('sunspot');
flake.oval(mat('Wild oat','#c1e861'),[0,.005,0],[.336,.047,.148],{n:6,m:4});register(flake);
add('field_camp',-24.3,8.4,.931,17,.372,7.55,14.12);
add('inspection_circle',...garden,1,0,.291,0,6.8);
add('bridge',0,0,1,0,0);add('dock',0,87,1,0,0);
add('woodland_gate',0,-76,1,0,height(0,-76),0,9.6);
for(const s of sides){
  for(let k=0;k<3;k++)add('fence',s*(11.794+k*5.447),-75.794+k*.331,1,s*5);
  for(let k=0;k<2;k++)add('fence',s*(8.8+k*5.423),11.572+k*.436,1,-s*6);
  add('fence',s*8.9,-10.881,1,s*6);
  for(let k=0;k<4;k++)add('fence',s*(8.615+k*5.393),66+k*.562,1,-s*6);
}
// Two pennant strings hang from real timber poles at the camp entrance.
const flags=new Sculpt('pennants');
for(const x of sides){
  prop.rod(flags,prop.wood,[x*5.575,-.25,0],[x*5.575,6.3,0],.149,.121);
  flags.oval(prop.gold,[x*5.575,6.327,0],[.226,.213,.225],{n:8,m:6});
}
flags.line(prop.rope,[[-5.575,5.956,0],[-2.744,5.239,0],[0,5.036,0],[2.744,5.239,0],[5.575,5.956,0]],.041);
for(let i=-3;i<=3;i++){
  const x=i*1.453,y=5.059+x*x*.0289;
  flags.loft([prop.turq,prop.gold,prop.coral][(i+3)%3],[[y-1.392,.034,.068,.168,x],[y-.064,.556,.063,0,x],[y+.025,.576,.053,0,x]],{n:8,p:.492,steps:2,warp:(X,Y,Z)=>[X,Y+x*.056*(X-x),Z]});
}
register(flags,.199);add('pennants',-13.916,31.993,.916,-15);
const signs=new Sculpt('trailpost');
prop.rod(signs,prop.log,[0,-.203,0],[0,4.233,0],.21,.166);
prop.block(signs,prop.lightwood,[0,3.519,.163],[3.303,1.207,.216],.086);
for(const s of sides)signs.oval(prop.sea,[s*.276,3.516,.297],[.226,.447,.045],{n:10,m:5,p:.776,r:[0,0,-s*46]});
signs.torus(prop.rope,[0,3.519,.283],.766,.482,.047,{n:18,steps:5});
register(signs);add('trailpost',-6.926,28.315,1,29,undefined,.438,1.7);

function forest(x,z,k,i=Math.floor(3*rnd())){
  const y=height(x,z)-.231;
  add('tree_'+i,x,z,k,360*rnd(),y,1.25,5.49);trees.push([x,z,k]);
  shade.push([x+1.5*k,z-1.49*k,8.007*k,.427]);
  for(let b=0;b<3;b++){
    const a=b*2.39+rnd(),X=x+3.117*k*cos(a),Z=z+2.728*k*sin(a);
    add('shrub',X,Z,k*(.569+rnd()*.498),a*47,undefined,0,2.592);
  }
}
for(const [x,z,k,i] of [[-31,15,1.44,0],[-36,6,1.216,2],[-20,26.34,1.341,2],[-24.486,27,.968,0],[-33,34,1.373,1],[-34,41,.84,3],[-4.861,19,1.029,0],[9.437,22,1.307,0],[21,15,1.125,2],[27,9,1.61,1],[13.4,34,.873,2],[-17.67,41,1.12,1],[-22,-17.49,.883,0],[-27,-14,1.437,1],[-19.752,-32,.959,2],[22,-17,1.049,3],[27,-28,1.677,1],[27,-34,.894,0],[9,49,1.144,2],[-14,57,1.341,0],[-25,62,1.509,2],[24,56,1.516,1],[23,63,1.116,0]])forest(x,z,k,i);
for(const s of sides){
  for(let i=0;i<7;i++){
    const z=-76+i*4.133;
    forest(s*(11.844+6.517*rnd()+2*i),z,.811+.581*rnd(),i%3);
  }
}
for(let j=0;j<63;j++){
  const a=j*.531,b=.417+.361*rnd(),x=115*b*cos(a),z=91*b*sin(a);
  if(abs(x)<32||abs(z-riverZ(x))<11.156||trees.some(([X,Z])=>hypot(X-x,Z-z)<7))continue;
  forest(x,z,.86+.76*rnd());
}
for(let j=0;j<37;j++){
  const a=(j+rnd()*.38)*tau/37,x=cos(a)*95,z=sin(a)*73;
  if(abs(x)<35||abs(z-riverZ(x))<14)continue;
  const k=.521+.816*rnd();
  add('upland',x,z,k,a*57,height(x,z)-1.274,8.369,14.122);
}
for(let j=0;j<21;j++){
  const a=(j+rnd()*.445)*tau/21;
  add('cloud',124*cos(a),123*sin(a),.794+rnd()*.86,-a*57,14.815+rnd()*18.822);
}
for(const [x,z,k] of [[6.908,37.176,1.39],[-6.973,48.737,1.111],[7.918,13.818,.779],[-6.679,15.74,.596],[-16.535,16.628,.569],[-28,21,1.24],[23,35,1.639],[-24,-27,1.652],[-19,-42,1.615],[17,-45,1.327],[-9,-56,1.261],[11.381,-61,1.096],[-11,-66,1.638],[12.575,71,.694],[-8.694,70.382,.76]]){
  add('boulder',x,z,k,rnd()*113,undefined,2.372,3.732);
}
for(let i=0;i<42;i++){
  const x=187*rnd()-93;if(abs(x)<6.476)continue;
  const z=riverZ(x)+(i%2?1:-1)*(4.4+4.137*rnd());
  add('boulder',x,z,.251+rnd()*.491,182*rnd(),height(x,z)-.19,1.433,3.611);
}
for(const {x,z,w,d} of grassPlots){
  for(let row=-d+.743;row<d;row+=1.545)for(let col=-w+.644;col<w;col+=1.653){
    const X=x+col+rnd()*.599,Z=z+row+rnd()*.534;
    add('tall_grass',X,Z,.916+.203*rnd(),360*rnd(),height(X,Z)-.072);
  }
}
// Ground cover is grouped along verges, river banks and around shaded tree roots.
for(let j=0;j<448;j++){
  let x=185*rnd()-92,z=150*rnd()-75;
  if(j<177){z=142*rnd()-69;x=pathX(z)+(j%2?1:-1)*(5.907+8.65*rnd());}
  if(abs(z-riverZ(x))<8.697||inGrass(x,z)||boundary(x,z)>.886||pathDistance(x,z)<.739||hypot(x+13,z-22)<5.51)continue;
  const group=j%5;
  for(let i=0;i<3;i++){
    const X=x+2.317*rnd()-1.131,Z=z+2.134*rnd()-1.069;
    add(i===0&&group<4?'flower_'+group:i===1&&j%4===1?'fern':'short_grass',X,Z,.594+1.147*rnd(),360*rnd());
  }
}
for(let j=0;j<197;j++){
  const z=-71+147*rnd(),x=pathX(z)+(rnd()-.5)*15;
  if(Math.abs(z-riverZ(x))<10.879||inGrass(x,z))continue;
  add(pathDistance(x,z)<-.214?'cobble':'sunspot',x,z,.341+.679*rnd(),rnd()*180);
}
for(let j=0;j<77;j++){
  const a=tau*rnd(),d=5.467+rnd()*1.567,x=garden[0]+cos(a)*d,z=garden[1]+sin(a)*d;
  if(a>.493&&a<1.21)continue;
  add(j%4===1?'flower_'+j%3:j%3===0?'fern':'short_grass',x,z,.546+.796*rnd(),rnd()*180);
  if(j%12===0)add('shrub',x+cos(a)*1.068,z+sin(a)*1.068,.675,a*56);
}
for(const model of [top.earth(shade),top.glints(),top.stream(),top.sea()]){
  register(model,0,false);add(model.id,0,0,1,0,0);
}
await W.write('exports/environment/sunmeadow.glb');
await json('demo/navigation.json',{collision:collision.map(c=>({kind:c.kind,x:+c.x.toFixed(3),z:+c.z.toFixed(3),r:+c.r.toFixed(3)}))});
console.log(sequence,'scene placements;',collision.length,'obstacles');