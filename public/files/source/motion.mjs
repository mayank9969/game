import { Matrix4 } from 'three';
import { tau, smooth, mix, clamp, v, rot } from './sculpt.mjs';

export const legs=['fore_L','hind_R','fore_R','hind_L'];
export const blink=(t,p=.67)=>[1,1-.955*smooth(1-Math.abs(t-p)*32),1];
export function sproutIdle(t){
  const a=t*tau,b=Math.sin(a),k=Math.sin(2*a-.4),bob=.022*(1+k);
  const pose={
    body:{t:[.022*b,bob,0],r:[-1.1*k,0,-1.9*b]},
    head:{r:[1.7*Math.cos(a*2)-2,6*b,3*Math.sin(a-.4)]},
    eyes:{s:blink(t)},stem:{r:[4*Math.sin(a*2-.7),0,3*b]},
    leaf:{r:[-4*Math.sin(a*2-.2),3*b,3*Math.sin(a-.48)]},
    leaf_tip:{r:[5*Math.cos(a*2-.4),0,1.3*b]}
  };
  for(const name of legs)pose[name]={r:[k,0,2*b],t:[-.016*b,-bob+.015*b*(name.endsWith('L')?1:-1),0]};
  return pose;
}
export const calibration=[{key:'idle',duration:3.2,loop:true,sample:sproutIdle}];

const sin=Math.sin,cos=Math.cos;
const impulse=(t,a,b)=>Math.sin(Math.PI*clamp((t-a)/(b-a)))**2;
const ease=(t,a,b)=>smooth((t-a)/(b-a));
// Time, lift, fore/aft, pitch, head pitch, yaw, roll, brace, extension, accent.
// Values are relative to rest. Only the body translates; no clip translates root.
const keys={
  alert:[[0],[.16,-.069,-.047,5,4,3,-4,.15],[.39,.139,-.072,-8,-12,19,5,.07,.08,1],[.68,.053,0,-3,-3,4,-4,0,0,.65],[1,.015,.036,0,-3,0,0,.08,0,.3]],
  entrance:[[0,-.149,-.2,12,7,-16,-6,.81,0,.05],[.16,-.181,-.139,7,-4,-7,-3,1,0,.51],[.379,.614,.045,-12,-8,15,9,0,.91,1.08],[.52,.431,.142,1,5,11,4,0,.44,.43],[.68,-.189,.146,11,-6,-6,-3,.94,0,.63],[.853,.035,.061,-3,-4,1,2,.02,0,.12],[1]],
  attack:[[0],[.179,-.169,-.229,7,-8,-13,4,.74,0,.44],[.307,-.213,-.251,11,-3,-17,5,.982,0,1],[.508,.371,.616,-8,11,7,-6,0,1,1.4],[.62,.203,.662,13,5,4,-2,0,.455,.852],[.744,-.158,.241,8,-7,1,4,.803,0,.381],[1]],
  hit:[[0],[.19,.13,-.225,-12,-9,-9,-13,.109,.349,.85],[.365,.079,-.227,-9,-7,-15,-8,.01,.097,-.453],[.651,-.128,-.044,7,5,6,5,.632,0,-.351],[1]],
  guard:[[0],[.14,-.039,-.063,-3,-5,0,-1,.062,0,.838],[.29,-.21,-.063,7,11,-4,-4,1,0,1],[.693,-.186,-.081,7,8,-1,-4,.967,0,1],[.845,-.082,-.045,2,-3,0,-1,.43,0,.668],[1]],
  tired:[[0],[.182,.035,-.08,-5,-6,-6,-4,.17,0,-.348],[.393,-.131,.073,4,9,7,7,.493,0,-.634],[.56,-.089,.022,0,6,-5,3,.664,0,-.324],[.801,-.286,.041,7,17,4,-9,1,0,-1],[1,-.266,.056,6,15,2,-8,1,0,-.999]],
  resistance:[[0],[.147,-.125,-.127,9,-2,14,8,.691,0,.653],[.34,-.077,-.168,5,-8,-22,-11,.824,0,.99],[.487,-.198,-.094,7,4,14,11,.974,0,.592],[.69,-.139,-.16,5,-8,-14,-7,.769,0,.987],[.88,-.154,-.153,6,3,6,6,.893,0,.362],[1,-.091,-.101,6,7,3,1,.657,0,.48]],
  happy:[[0],[.119,-.17,0,8,6,9,5,.783,0,.282],[.306,.723,.075,-11,-7,-13,-12,0,1,1.184],[.493,-.154,.089,6,-5,-7,4,.701,0,.592],[.667,.364,.041,-7,-3,9,9,0,.545,1],[.807,-.082,.036,5,4,6,-4,.432,0,.29],[1]],
};
function sampleKey(k,t){
  const rows=keys[k],idx=Math.max(1,rows.findIndex(([time])=>time>=t));
  const a=rows[idx-1],b=rows[idx],u=ease(t,a[0],b[0]);
  return Array.from({length:9},(_,i)=>mix(a[i+1]??0,b[i+1]??0,u));
}

function ground(id,k,t){
  const seed=id==='mosskip',a=t*tau;
  if(seed&&k==='idle')return sproutIdle(t);
  const idle=k==='idle',travel=k==='travel',tired=k==='tired';
  let lift=0,z=0,pitch=0,nod=0,yaw=0,roll=0,brace=0,extend=0,accent=0;
  if(idle){
    lift=.031*sin(a);pitch=-1.65*sin(a);nod=3*sin(a+.3);yaw=7*sin(a-.36);roll=1.371*cos(a);accent=.19+.117*sin(a*2);
  }else if(travel){
    lift=seed?.142-.163*cos(2*a):.063-.073*cos(2*a);
    pitch=seed?5*sin(2*a):4+2.7*sin(2*a);nod=-pitch*.71;yaw=4*sin(a);roll=(seed?5:3)*sin(a-.6);accent=.45+.27*sin(2*a+.179);
  }else{
    [lift,z,pitch,nod,yaw,roll,brace,extend,accent]=sampleKey(k,t);
    if(!seed){
      lift*=k==='attack'?.579:1.13;z*=k==='attack'?1.338:1.138;
      pitch*=.763;nod*=.763;
      if(tired){lift-=.145*brace;pitch*=.53;nod*=.659;}
    }
  }
  const shut=tired?.935*ease(t,.446,.816):k==='hit'?.93*impulse(t,.03,.566):k==='happy'?.91*(impulse(t,.17,.445)+impulse(t,.546,.765)):0;
  const P={body:{r:[pitch,yaw*.184,roll*.57],t:[.004*roll,lift,z]},head:{r:[nod,yaw*.811,roll*.545]},eyes:{s:idle?blink(t,.718):[1,1-shut,1]}};
  for(const [i,name] of legs.entries()){
    const side=name.endsWith('L')?1:-1,f=name.startsWith('fore')?1:-1;
    const phase=a+(i>1?Math.PI:0)+(f<0?.15:0), swing=travel?sin(phase):0, step=travel?Math.max(0,cos(phase)):0;
    const angle=(seed?33:32)*-swing-f*(brace*(seed?26:17)+extend*(f===1?43:32));
    const lean=.01*(f*pitch-side*roll*.55);
    const crouch=idle?-lift:travel?.095*step:Math.min(seed?.151:.134,Math.max(-lift,0));
    P[name]={r:[angle,-side*brace*10,side*(brace*19+extend*14)+roll*.21],t:[side*(brace*.084+.028*step),crouch+lean*(seed?.68:.917),travel?-swing*.097:0]};
    if(!seed)P[name+'_paw']={r:[-angle*.86-19*step+extend*f*9,0,-side*brace*14],t:[0,brace*.066,0]};
  }
  const secondary=travel?sin(a*2-.62):idle?sin(a-.297):sin(a*1.21)*Math.sin(a*.5);
  if(seed){
    const fold=k==='guard'?brace*25:tired?brace*12:0;
    P.stem={r:[-pitch*.775+secondary*5.6+fold*.313,-yaw*.476,-roll*.33]};
    P.leaf={r:[fold*.311-6.9*accent+(travel?7:5)*secondary,roll*.71,roll*.679+yaw*.79]};
    P.leaf_tip={r:[(travel?11:7)*secondary+fold*.39+pitch*.749,-roll*.379,-yaw*.18]};
  }else{
    P.tail={r:[(idle?5:7)*secondary-7*brace+pitch*.55, (idle?14:travel?19:9)*sin(a+.26)-yaw,-roll]};
    P.curl={r:[7*cos(a)-accent*9, -12*cos(a-.4)-yaw*.34,6*sin(a)]};
    for(let j=0;j<3;j++){
      const e=accent+.082*sin(a*(travel?2:1)-j*.865);
      P['plate_'+j]={r:[-e*(6+2*j),0,roll*.161],t:[0,e*(.125-.018*j),-e*.025*j]};
    }
  }
  return P;
}
function flying(k,t){
  const idle=k==='idle',travel=k==='travel',a=t*tau,loop=idle||travel;
  let lift=0,z=0,pitch=0,nod=0,yaw=0,roll=0,brace=0,extend=0,accent=0;
  if(!loop)[lift,z,pitch,nod,yaw,roll,brace,extend,accent]=sampleKey(k,t);
  const stroke=a*(idle?2:1),sweep=k==='attack'?impulse(t,.09,.67):0,fold=k==='guard'?brace:0,sink=k==='tired'?ease(t,.238,.939):0;
  const speed=travel?23:idle?14:19;
  const bank=idle?4*sin(a):travel?5*sin(a):(roll*1.376+sweep*19)*(1-.814*sink);
  const liftY=lift*.587-sink*.737+.122*sin(stroke-.873)*(1-sink);
  const P={body:{t:[.051*sin(a)+sweep*.282,liftY,z*1.379],r:[pitch*.804+(travel?6:0)+3.5*cos(stroke),yaw*.48,bank]},
    head:{r:[nod*.853-2.199*cos(a),yaw*.56+(idle?7*sin(a):0),-bank*.341]},
    eyes:{s:[1,1-.942*sink,1]},crest:{r:[6*sin(stroke-.425)+nod*.661,yaw*.4,-bank*.572]}};
  for(const s of [1,-1]){
    const side=s>0?'L':'R';
    const raised=(1-sink)*(1-fold);
    P['wing_'+side]={r:[-3.237*cos(stroke)-accent*6,s*(travel?12:4)+s*(12*extend-56*fold-14*sink),s*(speed*sin(stroke)*raised+11*fold-2*sink+.982*accent)]};
    P['fan_'+side]={r:[5*sin(stroke-.827),s*(6*cos(stroke)+16*extend-67*fold),s*(speed*.802*sin(stroke-1.362)*raised-23*fold-2*sink)]};
  }
  for(let i=0;i<5;i++)P['tail_'+i]={r:[(idle?6.2:9)*cos(stroke-.844*i)*(1-sink)+2*sink+3.196*fold, (travel?8:11)*sin(a-.749*i)-yaw*.379+bank*.314+sink*14,3*sin(stroke+.306*i)]};
  return P;
}
export const durations={idle:3.2,travel:.8,alert:.6,entrance:1.2,attack:.866667,hit:.4,guard:1.2,tired:1.066667,resistance:.6,happy:1.266667};
// Solve fore/hind sole penetration in the parent's local space at bake time.
// The torso can still crouch independently, and no track moves the scene root.
function contacts(model){
  const rest=Object.fromEntries(model.bones.map(b=>[b.name,v(b.center)]));
  const vertices=model.parts.map(({P,W})=>({P,joints:W.map(w=>typeof w==='string'?[[w,1]]:Object.entries(w))}));
  return (pose,minimum)=>{
    const matrices={},floors={};let other=Infinity;
    for(const {name,parent} of model.bones){
      const {t=[0,0,0],r=[0,0,0],s=[1,1,1]}=pose[name]??{};
      const local=new Matrix4().compose(rest[name].clone().add(v(t)),rot(r),v(s));
      local.multiply(new Matrix4().makeTranslation(rest[name].clone().negate()));
      matrices[name]=parent?matrices[parent].clone().multiply(local):local;
    }
    for(const {P,joints} of vertices)for(let i=0;i<joints.length;i++){
      let low=0;
      for(const [name,weight] of joints[i]){
        const m=matrices[name].elements;
        low+=weight*(m[1]*P[i*3]+m[5]*P[i*3+1]+m[9]*P[i*3+2]+m[13]);
      }
      const key=joints[i][0][0].replace('_paw','');
      if(legs.includes(key))floors[key]=Math.min(floors[key]??Infinity,low);
      else other=Math.min(other,low);
    }
    const extra=Math.max(0,minimum-other);
    pose.body.t[1]+=extra;
    for(const [name,y] of Object.entries(floors))pose[name].t[1]+=Math.max(0,minimum-y-extra)/matrices.body.elements[5];
    return pose;
  };
}
export function motions(id,model){
  const groundContact=contacts(model);
  return Object.entries(durations).map(([key,duration])=>({key,duration:key==='travel'&&id==='riftwing'?1:duration,
    loop:key==='idle'||key==='travel',sample:t=>groundContact(id==='riftwing'?flying(key,t):ground(id,key,t),id==='riftwing'?(key==='tired'?.081:.206):.003)}));
}