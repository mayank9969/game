import { Sculpt, sides, mat, tau, mix } from './sculpt.mjs';
import { block, rod, flower, foliage, ivory, tan, gold, rope, sea, bronze, lightwood } from './props.mjs';
import { randomStream } from './land.mjs';

// The full-size garden doubles as a reusable inspection stand in the review scene.
export function pedestal(){
  const M=new Sculpt('inspection_circle'),rnd=randomStream(4955);
  const base=mat('Worn ochre','#ae7e52'),bevel=mat('Warm limestone','#f2d49c'),sun=mat('Sandstone','#ffe6ae');
  const grass=mat('New growth','#91d942'),turf=mat('Moss edge','#60b639');
  M.loft(base,[[-.819,4.206],[.087,4.819],[.309,4.891],[.588,4.637]],{n:64,steps:1});
  M.loft(tan,[[.129,4.734],[.248,4.977],[.55,4.986],[.658,4.805]],{n:64,steps:1});
  M.torus(rope,[0,.464,0],4.939,4.939,.068,{axis:'y',n:64,steps:6});
  for(let j=0;j<20;j++){
    const a=tau*j/20;
    M.rings([sun,bevel,ivory,bevel][j%4],12,10,(t,u,i)=>{
      const k=Math.cos(u*tau),h=Math.sin(u*tau),center=!i||i===10,edge=i===1||i===9;
      const b=a+((Math.max(1,Math.min(i,9))-1)/8-.5)*.3129;
      const r=4.254+(center?0:(edge?.723:.773)*Math.sign(k)*Math.abs(k)**.491);
      return [Math.sin(b)*r,.569+(center?0:(edge?.129:.176)*Math.sign(h)*Math.abs(h)**.387)+.021*Math.sin(j*82),Math.cos(b)*r,.927+.073*h];
    });
  }
  M.loft(turf,[[.413,3.874],[.671,4.156],[.762,4.071],[.791,3.911]],{n:54,steps:1});
  M.loft(grass,[[.649,3.868],[.752,4.032],[.813,3.937],[.837,3.761],[.851,3.312],[.855,2.42],[.86,.931],[.86,0]],{n:56,steps:1,tint:(t,x,y)=>[.681+t*.284,.927+.073*t,.682+.135*t]});
  M.torus(gold,[0,.758,0],4.294,4.294,.042,{axis:'y',n:84,steps:6});
  for(let j=0;j<10;j++){
    M.local([0,0,0],[0,36*j,0],()=>{
      for(const s of sides)M.oval(mat('Petal inlay','#d79545'),[s*.127,.758,4.633],[.086,.021,.17],{r:[0,s*41,0],n:9,m:4,p:.802});
    });
  }
  for(let j=0;j<98;j++){
    const a=rnd()*tau,r=2.76+rnd()*1.089;
    const k=.041+.105*rnd();
    M.oval(j%4?mat('Sprig','#b1e852'):mat('Sprig','#7acc34'),[r*Math.sin(a),.842,r*Math.cos(a)],[k,.017,k*.504],{n:6,m:4,r:[0,j*67,0]});
  }
  return M;
}

export function scaleFigure(){
  const M=new Sculpt('scale_figure'),clay=mat('Warm grey','#e1ded1'),trim=mat('Scale joints','#788994'),jacket=mat('Field teal','#239992'),leather=mat('Leather','#8e583c');
  M.joint('root',null,[0,0,0]);M.joint('trunk','root',[0,2.322,0]);
  M.use('trunk');
  M.loft(jacket,[[2.004,.456,.33],[2.186,.576,.404],[2.506,.513,.368],[3.411,.669,.431],[3.611,.583,.357],[3.749,.298,.252]],{n:16,p:.826,steps:2});
  M.loft(trim,[[3.519,.278,.239],[3.837,.234,.251],[4.131,.237,.233]],{n:12});
  M.oval(clay,[0,4.355,.038],[.567,.645,.565],{p:.874,n:20,m:14,warp:(x,y,z)=>[x*(1+.086*y),y,z]});
  M.oval(trim,[0,4.363,.329],[.455,.328,.321],{p:.747,n:18,m:10});
  M.loft(leather,[[2.036,.562,.399],[2.228,.592,.408]],{steps:1,n:14,p:.724});
  M.oval(trim,[0,2.013,0],[.569,.387,.397],{p:.726,n:14,m:9});
  // Neutral mannequin with a small day pack so forward is apparent in follow view.
  M.oval(leather,[0,2.971,-.408],[.5,.641,.255],{p:.528});
  M.oval(rope,[0,3.207,-.593],[.488,.314,.135],{p:.589});
  M.oval(bronze,[0,3.074,-.75],[.061,.134,.053],{p:.623,n:10,m:6});
  for(const s of sides){
    const dir=s===1?'L':'R',x=s*.337;
    M.joint('arm_'+dir,'trunk',[s*.658,3.419,0]);M.joint('leg_'+dir,'trunk',[x,1.997,0]);
    M.joint('shin_'+dir,'leg_'+dir,[x,1.084,.062]);
    M.use('arm_'+dir);
    M.sweep(jacket,[[s*.579,3.469,0,.228],[s*.688,3.317,0,.259],[s*.774,2.904,0,.206]],{n:14,steps:2});
    M.sweep(clay,[[s*.774,2.959,0,.194],[s*.837,2.613,-.066,.178],[s*.898,2.143,.047,.143]],{n:12,steps:2});
    M.oval(clay,[s*.923,1.974,.105],[.141,.242,.18],{n:12,m:8});
    M.use('leg_'+dir);
    M.loft(trim,[[.909,.176,.18,.078,x],[1.176,.207,.244,.043,x],[1.829,.269,.319,0,x],[2.048,.204,.28,0,x]],{n:13,steps:2,p:.819});
    M.use('shin_'+dir);
    M.loft(clay,[[.228,.155,.165,-.057,x],[.771,.201,.209,-.062,x],[1.011,.183,.186,.061,x],[1.12,.168,.176,.058,x]],{n:12,steps:2});
    M.loft(leather,[[.005,.206,.364,.082,x],[.142,.223,.381,.083,x],[.25,.215,.28,.025,x],[.412,.171,.183,-.048,x]],{n:12,steps:2,p:.716});
  }
  return M;
}
export const walk={key:'walk',duration:.733333,loop:true,sample:t=>{
  const a=t*tau,b=Math.sin(a);
  const P={trunk:{r:[3,-b*6,b*3],t:[0,-.037+.041*Math.cos(2*a),0]}};
  for(const s of sides){
    const dir=s===1?'L':'R';
    P['leg_'+dir]={r:[-34*b*s-5,0,0]};
    P['arm_'+dir]={r:[29*b*s,0,1.47*s]};
    P['shin_'+dir]={r:[Math.max(0,Math.cos(a)*s)*41+4,0,0]};
  }
  return P;
}};

export function capsule(){
  const M=new Sculpt('field_capsule');
  const pearl=mat('Ivory husk','#ffefd3',.346),band=mat('Pacific enamel','#088383',.334),lining=mat('New shoot','#59cba1',.387);
  const dark=mat('Aperture','#124754',.47),light=mat('Beacon','#ffac28',.265,.592);
  M.joint('root',null,[0,0,0]);M.joint('core','root',[0,.522,0]);M.use('core');
  M.loft(pearl,[[.001,.164,.164],[.1,.32,.317],[.288,.496,.422],[.491,.552,.501],[.584,.524,.487]],{n:28});
  M.loft(band,[[.387,.541,.482],[.449,.591,.531],[.617,.596,.54],[.677,.537,.482]],{n:28,steps:2});
  M.torus(lining,[0,.468,0],.577,.516,.02,{axis:'y',n:24});
  M.oval(dark,[0,.634,0],[.533,.061,.494],{n:24,m:8});
  M.oval(lining,[0,.673,0],[.316,.056,.308],{n:18,m:7});
  M.oval(dark,[0,.522,.506],[.182,.18,.09],{n:16,m:9});
  M.oval(light,[0,.522,.589],[.119,.116,.051],{n:16,m:9});
  for(const s of sides){
    M.use('core');M.oval(band,[s*.538,.612,0],[.099,.126,.155],{n:14,m:8});
    M.oval(gold,[s*.614,.611,0],[.049,.074,.067],{n:10,m:7});
    const joint='shutter_'+(s===1?'L':'R');M.joint(joint,'core',[s*.53,.63,0]);M.use(joint);
    M.loft(pearl,[[.617,.238,.45,0,s*.279],[.684,.266,.486,0,s*.283],[.865,.247,.443,-.024,s*.259],[1.051,.188,.344,-.055,s*.201],[1.257,.081,.169,-.116,s*.091],[1.386,0,0,-.241,s*.009]],{n:20,p:.724,steps:3,warp:(x,y,z,t,u,b)=>[x*(1-.246*b*b),y,z]});
    M.line(lining,[[.481*s,.655,.326,0],[.368*s,.793,.448],[.231*s,1.102,.277,.81],[.021*s,1.329,-.013,0]],.036);
  }
  return M;
}
export const hinge=reverse=>({key:reverse?'close':'open',duration:.4,loop:false,sample:t=>{
  const angle=(reverse?1-t:t)*101;
  return {shutter_L:{r:[0,0,-angle]},shutter_R:{r:[0,0,angle]}};
}});