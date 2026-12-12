import { Sculpt, mat, sides, mix, tau, sp, clamp, rot, v } from './sculpt.mjs';
import { randomStream } from './land.mjs';
import { along, mirror } from './features.mjs';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const wood=mat('Ironwood','#965434'),lightwood=mat('Sunbleached cedar','#d18a49'),log=mat('Bark','#6b3927'),darkwood=mat('Red oak','#743423');
export const rope=mat('Hemp','#fbd28c'),ivory=mat('Soapstone','#ffeccb'),tan=mat('Limestone','#e5b67b'),granite=mat('Stone','#849391');
export const bronze=mat('Marigold','#ffa329'),gold=mat('Sun inlay','#ffd454'),sea=mat('Deep teal','#125665'),turq=mat('Tidepool','#1ba69e'),leg=mat('Waders','#30465c');
export const coral=mat('Flame','#ec6639'),chalk=mat('Petal','#fffef0'),navy=mat('Waterline','#24344d');
const bark=mat('Walnut','#925537'),newleaf=mat('Leaf light','#a5dc3d'),moss=mat('Moss','#72b737');
const awning=mat('Paprika tile','#c2432d'),tile=mat('Terracotta tile','#f2622c');
const glass=mat('Firelight','#ffbb40',.34,.565),lead=mat('Cornice','#4d2d2a');

export function rod(M,m,a,b,w,h=w,o={}){
  const d=v(b).sub(v(a)).normalize();
  M.sweep(m,[[...a,w],[...b,h]],{steps:1,n:o.n??8,axis:Math.abs(d.x)>.91?[0,0,1]:[1,0,0],...o});
}
export function block(M,m,pos,dims,r=.082,angle=[0,0,0]){
  let geo=new RoundedBoxGeometry(...dims,1,r);
  geo.deleteAttribute('normal');geo.deleteAttribute('uv');geo=mergeVertices(geo,.0001);
  const P=[],C=[],arr=geo.attributes.position.array,q=rot(angle);
  for(let j=0;j<arr.length;j+=3){
    let a=v([arr[j],arr[j+1],arr[j+2]]).applyQuaternion(q).add(v(pos)).toArray();
    if(M.transform)a=M.transform(...a);
    P.push(...a);const c=.922+.125*arr[j+1]/dims[1];C.push(c,c,c);
  }
  const I=[];
  for(let i=0;i<geo.index.count;i+=3){
    const [a,b,c]=geo.index.array.subarray(i,i+3);
    if(a!==b&&b!==c&&a!==c)I.push(a,b,c);
  }
  M.parts.push({P,I,C,W:[],material:m,label:M.label});
}
function facet(M,m,c,size,r=[0,0,0],n=9){
  M.oval(m,c,size,{m:6,n,p:.67,r,warp:(x,y,z)=>[x+.19*y,y+.09*z,z+.17*x]});
}
export function boulder(){
  const M=new Sculpt('boulder');
  facet(M,granite,[0,.853,0],[2.097,1.654,1.69],[3,-16,-8],10);
  facet(M,mat('Feldspar','#a7adaa'),[-1.723,.41,.694],[1.198,.943,1.289],[-9,35,12],8);
  facet(M,mat('Granite','#8f99a4'),[1.399,.312,.999],[.995,.902,.967],[18,2,-24],7);
  facet(M,moss,[-.165,2.216,.057],[1.741,.396,1.18],[1,-17,-7],11);
  facet(M,moss,[-1.809,1.205,.546],[.755,.238,.753],[-4,34,14],9);
  for(let j=0;j<3;j++)facet(M,granite,[-.486+j*.643,.091,1.876+.176*j],[.356,.349,.336],[j*15,j*35,8],7);
  return M;
}
export function tree(i){
  const M=new Sculpt('tree_'+i),rnd=randomStream(23+i);
  const colors=[['#50ab35','#6db932','#9dd533'],['#198955','#2fa84e','#63c545'],['#1e9572','#40b76f','#7bc853'],['#86b832','#abc02a','#edca34']][i];
  M.loft(bark,[[-.66,1.47,1.386,0],[.31,1.073,1.044,.103],[1.414,.771,.816,.062,.181],[3.249,.632,.663,-.077,-.038],[5.091,.498,.483,.066,-.41],[6.474,.284,.296,.039,-.707],[8.497,0,0,.073,-.451]],{n:10,steps:2,tint:(t,x,y)=>.72+.235*Math.sin(t*4)+.042*y});
  for(let j=0;j<5;j++){
    const a=j*tau/5;
    M.sweep(bark,[[.109,2.292,0,.46],[Math.sin(a)*.772,.577,Math.cos(a)*.78,.423],[Math.sin(a)*1.977,-.123,Math.cos(a)*1.913,.148]],{n:7,steps:2});
  }
  for(const s of sides)M.sweep(bark,mirror(s,[[.084,3.43+s*.436,.132*s,.515],[1.399,4.876,.613*s,.391],[2.406,6.346,1.056*s,.241],[2.658,7.811,1.296*s,0]]),{n:8,steps:2});
  for(const [j,[x,y,z,w,h,d,k]] of [[0,8.539,0,4.067,3.098,3.856,1],[2.563,7.121,1.276,2.919,2.253,2.799,0],[-2.911,7.467,-.611,2.974,2.46,3.263,0],[-1.771,7.28,2.189,2.746,2.201,2.263,1],[1.716,8.266,-2.553,2.721,2.316,2.263,1],[.629,10.258,.152,3.189,2.337,2.979,2],[-1.714,9.477,1.259,2.967,2.191,2.209,2]].entries()){
    const m=mat('Foliage',colors[k]);
    M.oval(m,[x,y,z],[w,h,d],{n:13,m:8,p:.894,r:[j*12,32*j,-j*7],warp:(x,y,z)=>{
      const a=1+.066*Math.sin(5*x+4*y-2*z)*Math.cos(4*z+3*y);
      return [x*a,y*a,z*a];
    },tint:(x,y,z)=>[.71+.273*y+.051*z,.866+.133*y,.717-.16*y]});
    for(let b=0;b<5;b++){
      const a=b*tau*.2+1.3*rnd(),u=.447*rnd();
      M.oval(mat('Highlights',colors[Math.min(2,k+1)]),[x+w*.888*Math.cos(a),y+u*h,z+d*.883*Math.sin(a)],[.438+.508*rnd(),.282+.314*rnd(),.617+.47*rnd()],{n:7,m:4,r:[9,15-57*a,14]});
    }
  }
  return M;
}
export function shrub(){
  const M=new Sculpt('shrub');
  for(const [i,[x,y,z,r]] of [[-.79,.53,.11,1.032],[.664,.562,-.38,1.144],[-.408,.944,-.506,1.036],[.536,.349,.744,.866]].entries()){
    M.oval(mat('Thicket',['#3dae4c','#4cba42','#7ccc34','#59bc41'][i]),[x,y,z],[r,r*.907,r],{p:.891,n:10,m:6,tint:(x,y)=>.65+.348*y});
    for(let k=0;k<4;k++)M.oval(newleaf,[x+r*.765*Math.cos(k*1.6),y+r*.491,z+r*.765*Math.sin(k*1.6)],[.294,.145,.236],{n:6,m:4,r:[1,-k*91,30]});
  }
  return M;
}
export function foliage(kind){
  const M=new Sculpt(kind),rnd=randomStream(1407);
  const tall=kind==='tall_grass',broad=kind==='fern',n=tall?19:broad?10:9;
  const colors=tall?['#329343','#58bb32','#62bb29','#328c42']:broad?['#268c41','#43b644','#65cc38']:['#72bd2d','#addf32','#8ace37'];
  for(let j=0;j<n;j++){
    const a=j*tau*.389+1.37*rnd(),t=j/n;
    const w=(.764+.472*rnd())*(tall?.229:broad?.199:.12);
    const h=(tall?2.95:broad?1.19:.51)*(1.142-.541*t)*(.788+.346*rnd());
    const X=rnd()-.5,Z=rnd()-.5;
    M.local([X*(tall?2.18:.612),-.155,Z*(tall?2.18:.612)],[0,a*57,0],()=>{
      const bend=t*h*.573+.14;
      M.sweep(mat('Leaf',colors[j%colors.length]),[[0,0,0,w*.415,w*.19],[0,h*.443,.209*bend,w,w*.279],[0,h*.846,.564*bend,w*(broad?.86:.595),w*.149],[0,h,bend*1.349,0]],{n:4,steps:broad?2:1,tint:(t,x,y)=>[.324+.674*t,.42+.575*t,.503-.345*t]});
    });
  }
  return M;
}
export function flower(color){
  const M=new Sculpt('flower_'+color),petal=mat('Wildflower',['#fffcdf','#ffbc16','#ff7771','#cba0fa'][color]);
  for(const [j,[x,z,h]] of [[-.194,.119,.526],[.269,-.092,.774],[.501,.221,.438]].entries()){
    rod(M,moss,[x,-.07,z],[x,h,z],.029,.022,{n:5});
    M.local([x,h,z],[j*13+17,j*38,14-j*12],()=>{
      for(let i=0;i<5;i++){
        const a=tau*i/5;
        M.oval(petal,[.113*Math.sin(a),0,.113*Math.cos(a)],[.094,.059,.132],{n:7,m:4,p:.816,r:[-14,72*i,0]});
      }
      M.oval(color===1?coral:gold,[0,.042,0],[.09,.075,.09],{n:7,m:4});
    });
    for(const s of sides)M.oval(moss,[x+s*.116,h*.311,z],[.207,.046,.084],{r:[0,j*13,s*32],n:7,m:4});
  }
  return M;
}
export function bridge(){
  const M=new Sculpt('bridge');
  const Y=z=>.528+.791*(1-(z/11)**2);
  for(let j=0;j<19;j++){
    const z=(j-9)*1.167;
    block(M,[lightwood,wood,lightwood,mat('Deck','#c27a42')][j%4],[0,Y(z)-.216,z],[10.39+Math.sin(j*35)*.198,.432,1.145],.071,[z*.745,Math.sin(j)*.448]);
    for(const s of sides)rod(M,lead,[s*4.147,Y(z)-.033,z],[s*4.147,Y(z)+.016,z],.083);
  }
  for(const s of sides){
    M.line(log,[-11,-6,0,6,11].map(z=>[s*4.448,Y(z)-.613,z]),.289);
    for(let i=-2;i<=2;i++){
      const z=i*4.96,y=Y(z);
      rod(M,wood,[s*4.906,-1.641,z],[s*4.906,y+1.921,z],.417,.369);
      rod(M,lightwood,[s*4.906,y+1.853,z],[s*4.906,y+2.084,z],.405,.351);
      for(let b=0;b<2;b++)rod(M,rope,[s*4.906,y+1.187+.211*b,z],[s*4.906,y+1.375+.211*b,z],.397);
      if(i<2)M.line(wood,[[s*4.902,y+1.323,z],[s*4.88,Y(z+2.48)+1.012,z+2.48],[s*4.902,Y(z+4.96)+1.323,z+4.96]],.124);
    }
  }
  return M;
}
export function dock(){
  const M=new Sculpt('dock');
  for(let j=0;j<18;j++)block(M,j%3?lightwood:wood,[0,.139,j*1.331-10.947],[j>12?14.4:9.7,.436,1.307],.079);
  for(const s of sides)for(let j=0;j<5;j++){
    const z=5.23*j-9.19,x=(j>3?6.69:4.297)*s;
    rod(M,wood,[x,-2.64,z],[x,1.994,z],.461,.379);rod(M,rope,[x,1.097,z],[x,1.508,z],.418);
    rod(M,lightwood,[x,1.924,z],[x,2.018,z],.39);
    if(j===4)rod(M,glass,[x,2.02,z],[x,2.541,z],.273);
  }
  return M;
}
export function fence(){
  const M=new Sculpt('fence');
  for(const x of sides){
    block(M,wood,[x*2.368,.939,0],[.496,2.364,.47],.067,[1,2,x*2]);
    block(M,lightwood,[x*2.413,2.064,0],[.587,.276,.586],.068);
  }
  for(const i of [0,1])block(M,lightwood,[0,.749+.882*i,.216],[5.048,.39,.229],.036,[0,0,3-i*5]);
  return M;
}
export function gate(){
  const M=new Sculpt('woodland_gate');
  for(let j=-7;j<=7;j++){
    const h=7.194+.394*Math.sin(j*2.16)+.674*Math.cos(j*.294);
    block(M,j%2?wood:darkwood,[j*.924,h*.5-.5,0],[.904,h+1,.507],.078);
  }
  for(const s of sides){
    for(let i=0;i<6;i++)block(M,granite,[s*7.976,i*1.923+.58,0],[3.1+.196*Math.cos(i),1.923,3.1],.233,[0,i%2*4,0]);
    block(M,moss,[s*7.976,11.332,0],[3.183,.793,3.203],.334);
    block(M,lightwood,[s*3.464,3.315,.39],[7.573,.593,.384],.102,[0,0,s*37]);
  }
  block(M,lead,[0,7.896,0],[18,.699,1.481],.115);
  for(const h of [1.098,6.126])block(M,log,[0,h,.405],[14.879,.691,.406]);
  M.oval(sea,[0,3.59,.656],[1.931,1.914,.276],{n:22,m:10});
  M.torus(rope,[0,3.59,.766],1.717,1.717,.155);
  block(M,bronze,[0,3.287,.917],[1.553,1.437,.327],.165);
  M.line(gold,[[-.557,3.794,1.014],[-.491,4.536,1.019],[0,4.773,1.013],[.491,4.536,1.019],[.557,3.794,1.014]],.158);
  return M;
}
export function hut(){
  const M=new Sculpt('field_camp');
  block(M,granite,[0,.231,0],[13.96,1.56,11.76],.266);
  block(M,lightwood,[0,3.952,0],[13.37,6.129,11.097],.129);
  for(let i=0;i<8;i++){
    const y=1.325+i*.717;
    block(M,i%3?lightwood:wood,[0,y,5.49],[13.693,.71,.387],.048);
    for(const s of sides)block(M,i%3?wood:lightwood,[s*6.722,y,0],[.313,.714,11.483],.046);
  }
  for(const x of [-6.482,-2.161,2.148,6.482])for(const z of sides)block(M,log,[x,4.016,z*5.755],[.495,7.077,.647]);
  for(const s of sides){
    block(M,ivory,[0,7.066,5.736*s],[12.96,1.092,.398]);
    block(M,wood,[0,8.958,5.644*s],[6.118,6.118,.538],.069,[0,0,45]);
    block(M,rope,[0,8.518,5.916*s],[6.114,6.112,.198],.05,[0,0,45]);
    block(M,log,[0,6.649,s*5.83],[14.962,.511,.709]);
  }
  for(const s of sides){
    block(M,awning,[s*4.174,9.107,0],[10.606,.663,14.562],.127,[0,0,-s*37]);
    for(let k=0;k<6;k++){
      const x=s*(.853+1.376*k),y=12.263-k*1.044;
      for(let t=0;t<5;t++)block(M,[tile,coral,awning,tile,tile][(t+k*4)%5],[x,y,2.961*(t-2)],[2.025,.529,2.996],.188,[0,0,-s*32]);
    }
    for(const z of sides){
      M.line(lead,[[0,12.831,z*7.42],[s*4.023,9.486,z*7.42],[s*7.217,6.883,z*7.42],[s*8.576,6.341,z*7.42]],.457,{p:.658});
      M.line(rope,[[0,12.877,z*7.756],[s*4.023,9.538,z*7.756],[s*7.27,6.956,z*7.756],[s*8.578,6.376,z*7.756]],.151);
    }
  }
  block(M,awning,[0,12.908,.139],[1.129,.681,15.129],.228);
  block(M,granite,[3.585,10.212,-2.868],[1.598,6.113,1.618],.133);
  block(M,lead,[3.585,13.326,-2.868],[2.103,.578,2.104],.129);
  M.oval(sea,[0,9.164,6.178],[1.305,1.3,.318],{n:24,m:12});
  M.torus(chalk,[0,9.164,6.284],1.23,1.23,.172);
  for(const s of sides)M.oval(newleaf,[s*.343,9.202,6.527],[.224,.551,.098],{p:.721,n:10,m:6,r:[0,0,-s*39]});
  block(M,log,[0,3.652,5.96],[3.698,5.461,.468],.214);
  block(M,turq,[0,3.551,6.174],[3.098,5.067,.231],.091);
  for(const x of [-.942,0,.942])block(M,sea,[x,3.524,6.273],[.061,4.939,.073],.029);
  M.oval(gold,[1.017,3.39,6.482],[.157,.157,.181],{m:8,n:12});
  M.oval(glass,[0,4.751,6.238],[.759,.775,.107],{n:18,m:8});
  M.torus(rope,[0,4.751,6.369],.781,.781,.119);
  for(const s of sides){
    const x=4.339*s;
    block(M,lead,[x,4.169,5.719],[3.164,3.207,.37],.156);
    block(M,glass,[x,4.169,5.951],[2.619,2.564,.164]);
    block(M,ivory,[x,4.169,6.073],[.164,2.664,.174]);block(M,ivory,[x,4.169,6.057],[2.723,.149,.193]);
    block(M,lead,[x,2.708,6.123],[3.546,.423,.821]);
    for(let k=0;k<7;k++)M.oval(k%2?moss:newleaf,[x+(k-3)*.411,3.019,6.212],[.36,.299,.321],{n:8,m:6});
    block(M,wood,[s*2.684,3.691,8.036],[.353,5.571,.426]);
    block(M,sea,[s*1.491,6.353,7.283],[3.616,.358,3.786],.082,[0,0,-s*11]);
    rod(M,lead,[s*2.672,5.984,8.783],[s*2.672,5.393,8.783],.097);
    rod(M,glass,[s*2.672,5.356,8.783],[s*2.672,4.506,8.783],.271,.379);
    rod(M,lead,[s*2.672,5.333,8.783],[s*2.672,5.628,8.783],.446,.117);
    rod(M,lead,[s*2.672,4.497,8.783],[s*2.672,4.646,8.783],.403);
  }
  for(let i=0;i<3;i++)block(M,i===1?wood:lightwood,[0,.132+i*.348,9.792-i*1.013],[7.202-i*.254,.389,1.629],.092);
  block(M,log,[0,.536,6.783],[7.007,1.096,2.318],.145);
  return M;
}