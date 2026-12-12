import { Sculpt, sides, mat, front, smooth, tau, sp, clamp, mix, spline } from './sculpt.mjs';
import { along, mirror, stern, ink, cream, snow } from './features.mjs';

export function riftwing(){
  const M=new Sculpt('riftwing');
  const plum=mat('Eclipse','#44205e',.53),voidM=mat('Aubergine','#2c163c',.56),veil=mat('Violet veil','#9652dd',.55);
  const coral=mat('Dawn coral','#ff6084',.54,.038),violet=mat('Ultraviolet','#d685ff',.24,.495),iris=mat('Lilac','#edbdff',.24,.36);
  const Y=1.703;
  M.joint('root',null,[0,0,0]);M.joint('body','root',[0,Y,-.128]);M.joint('head','body',[0,Y,.476]);
  M.joint('eyes','head',[0,Y+.073,1.299]);M.joint('crest','head',[0,2.034,.769]);
  M.use((x,y,z)=>{const a=smooth((z-.184)/.524);return {body:1-a,head:a};});
  M.sweep(plum,[[0,Y,-1.769,.148,.153],[0,Y,-1.091,.58,.369],[0,Y,-.331,1.084,.573],[0,Y,.21,1.229,.598],[0,Y,.816,.931,.544],[0,Y,1.431,.375,.21],[0,Y,1.71,0,0]],{...along,p:.965,n:22,steps:4});
  M.sweep(voidM,[[0,Y-.012,-1.514,.196,.228],[0,Y-.189,-.184,.923,.462],[0,Y-.175,.553,.93,.431],[0,Y-.095,1.37,.441,.21],[0,Y-.034,1.657,0,0]],{...along,n:18,steps:3});
  M.use('head');
  const c=[0,Y+.003,.943],d=[.805,.473,.646],sf=front(c,d,.874);
  M.oval(plum,c,d,{p:.874,n:26,m:16});
  M.use('eyes');stern(M,sf,.448,Y+.042,.242,.095,{tilt:.695,iris:violet,pupil:null,top:voidM});
  for(const s of sides){
    M.dot(iris,sf,.401*s,Y+.05,.03,.065,.11,.017,-24*s);
    M.use('head');
    M.stamp(cream,mirror(s,[[.199,Y+.214],[.352,Y+.348],[.533,Y+.343],[.361,Y+.313]]),sf,.035,.021);
    M.sweep(plum,mirror(s,[[.451,1.496,1.228,.126,.162],[.772,1.549,1.04,.161,.208],[1.011,1.449,.638,.154,.118],[1.288,1.236,.233,0]]),{p:.791,n:12});
    M.sweep(coral,mirror(s,[[.739,1.398,1.124,0],[.901,1.353,.915,.076,.062],[1.123,1.291,.545,.066,.04],[1.277,1.241,.25,0]]),{n:8});
    M.use('eyes');
  }
  M.use('crest');
  M.sweep(plum,[[0,1.839,1.581,.043,.082],[0,2.052,1.252,.168,.218],[0,2.313,.827,.192,.206],[0,2.573,.611,.154,.167],[0,2.816,.71,.083,.106],[0,2.962,1.035,0]],{p:.778,n:14,steps:4});
  M.sweep(coral,[[0,2.007,1.517,0],[0,2.232,1.239,.082,.091],[0,2.446,.886,.096,.099],[0,2.668,.734,.081,.044],[0,2.927,.91,0]],{n:10});
  for(const s of sides){
    const side=s===1?'L':'R',w='wing_'+side,tip='fan_'+side;
    M.joint(w,'body',[s*.719,Y,0]);M.joint(tip,w,[s*2.179,Y+.19,.279]);
    M.use(x=>{const a=smooth((Math.abs(x)-.57)/.568),b=smooth((Math.abs(x)-1.914)/.74);return {body:1-a,[w]:a-b,[tip]:b};});
    // Leading and trailing edges split into two angular swept points. Layer markings
    // are projected parametrically so they stay registered during the double fold.
    const sections=[[.505,1.063,-1.318,.015,.237],[1.04,1.218,-1.561,.068,.211],[1.843,1.069,-.739,.167,.154],[2.277,.872,-.642,.21,.124],[2.737,.651,-1.249,.071,.085],[3.194,.15,-1.079,-.049,.06],[3.53,-.561,-.561,-.155,0]];
    const membrane=(t,q,r)=>{
      const [x,f,b,h,d]=spline(sections,clamp(t));
      const y=Y+h+(.108-.126*q+.217*Math.sin(q*Math.PI))*smooth((1-t)*5)+.094*Math.sin(3*t);
      return [x*s,y+d*r,mix(f,b,q)];
    };
    // Dedicated color samples at stripe boundaries avoid coplanar decals at the tips.
    const pigment=mat('Twilight gradient','#ffffff',.56);
    M.rings(pigment,28,33,(_,u,i,j)=>{
      const t=clamp((i-1)/32),k=j>14?28-j:j;
      const wave=Math.sin(t*Math.PI),a=.358+.122*wave,b=a+.058+.199*wave;
      const q=[0,.024,.081,.173,.262,a-.033,a,a+.04,b-.037,b,b+.039,.91,.952,.989,1][k];
      const p=membrane(t,q,Math.sign(.5-u)*Math.sqrt(Math.max(0,1-(2*q-1)**2)));
      const col=k<2||k>10?[.069,.012,.138]:k<6||k>9?[.322,.091,.834]:[1,.104,.227];
      return [...(!i?membrane(0,.5,0):p),col.map(x=>x*(u>.5?.76:1))];
    },s>0);
    const ledge=sections.map((row,i)=>{const [x,y,z]=membrane(i/6,0,0),d=row[4];return [x,y,z-.018,d*1.111,d*1.257];});
    M.sweep(plum,ledge,{axis:[0,1,0],n:14,steps:4,p:.793});
    M.line(cream,[[s*1.33,2.139,1.207,0],[s*1.74,2.189,1.176],[s*2.08,2.216,1.027,.64],[s*2.392,2.119,.91,0]],.044);
    for(const [x,t] of [[.986,.159],[.711,.286],[.49,.416]]){
      const p=membrane(t,.296,.879);
      M.oval(cream,p,[.087*x,.057,.203*x],{p:.691,n:10,m:6,r:[-5,29*s,0]});
    }
  }
  const tail=[[0,Y,-1.28,.236,.226],[0,Y-.03,-1.997,.206,.161],[0,Y-.129,-2.721,.151,.131],[.122,Y-.146,-3.421,.117,.104],[.215,Y-.052,-4.027,.095,.084],[.223,Y+.158,-4.828,.034,.046]];
  for(let j=0;j<5;j++)M.joint('tail_'+j,j?'tail_'+(j-1):'body',tail[j].slice(0,3));
  M.use((x,y,z)=>{
    let w={tail_0:1};
    for(let j=1;j<5;j++){
      const a=smooth((tail[j][2]-z+.29)/.58);
      if(a>0)w={['tail_'+(j-1)]:1-a,['tail_'+j]:a};
    }
    return w;
  });
  M.sweep(voidM,tail,{n:12});
  for(let j=0;j<5;j++){
    const row=(t,k)=>{const [x,y,z,w,d]=spline(tail,(j+t)/5);return [x,y,z,w*k,d*k];};
    M.sweep(j%2?veil:plum,[row(.063,1),row(.227,1.31),row(.731,1.299),row(.884,.993)],{n:10,steps:2,p:.795});
    M.sweep(coral,[row(.822,1.185),row(.902,1.233)],{n:10,steps:1});
  }
  M.sweep(coral,[[.224,1.774,-4.334,.034,.047],[.269,1.86,-4.853,.291,.079],[.284,1.909,-5.071,.175,.057],[.344,2.025,-5.619,0]],{p:.625,n:12});
  return M;
}