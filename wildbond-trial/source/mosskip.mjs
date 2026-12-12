import { Sculpt, sides, mat, front, snow, smooth, clamp, spline, tau } from './sculpt.mjs';

export function mosskip(){
  const M=new Sculpt('mosskip');
  const husk=mat('Spring husk','#89cb38'),rim=mat('Lime rind','#b9e549'),seed=mat('Pear cream','#ecf78b');
  const foot=mat('Honey roots','#d49849'),twig=mat('Stalk','#51a431'),leaf=mat('Umbrella','#16a452',.58),vein=mat('Midrib','#9bd83f',.55);
  const blush=mat('Apricot','#ff9770'),berry=mat('Tongue','#f97159'),eye=mat('Cocoa','#502336',.28),pupil=mat('Espresso','#321a29',.21),amber=mat('Chestnut','#b5592a',.28);
  M.joint('root',null,[0,0,0]);M.joint('body','root',[0,.77,-.1]);
  M.joint('head','body',[0,1,0]);M.joint('eyes','head',[0,1.04,.75]);
  M.joint('stem','head',[0,1.6,-.51]);M.joint('leaf','stem',[0,2.27,-.62]);M.joint('leaf_tip','leaf',[0,2.39,.4]);
  for(const s of sides)for(const f of sides){
    const name=(f>0?'fore':'hind')+(s>0?'_L':'_R');
    M.joint(name,'body',[s*.47,.48,f*.43]);M.use(name);
    const z=f*.46;
    M.loft(foot,[[.005,.158,.188,z+.055,s*.55],[.05,.21,.24,z+.058,s*.55],[.143,.216,.25,z+.045,s*.547],[.26,.183,.186,z,s*.533],[.47,.174,.161,z-.023,s*.479],[.576,0,0,z-.038,s*.465]],{n:14,steps:2,p:.88,tint:t=>[1,.86+t*.14,.72+t*.28]});
    M.loft(husk,[[.19,0,0,z,s*.535],[.254,.198,.204,z,s*.53],[.388,.227,.233,z,s*.521],[.54,.206,.22,z,s*.47],[.64,0,0,z,s*.45]],{n:14,steps:2,warp:(x,y,z,t,a,b)=>[x,y+.046*a*s*Math.sin(Math.PI*t)-.03*b,z]});
    for(const a of [-1,1]) M.oval(foot,[s*.55+a*.08,.105,z+.237],[.102,.09,.083],{n:9,m:5});
  }
  M.use((x,y)=>{const f=smooth((y-.43)/.47);return {body:1-f,head:f};});
  const center=[0,1.005,-.065],size=[.938,.801,.937];
  M.oval(husk,center,size,{p:.91,n:36,m:24,warp:(x,y,z)=>[x*(1-.145*y),y,z*(1-.09*y)],tint:(x,y)=>[.82+.18*y, .9+.1*y,.82+.18*y]});
  const face=(x,y)=>{
    const t=(y-center[1])/size[1];
    return center[2]+(front([0,center[1],0],size,.91)(x/(1-.145*t),y))*(1-.09*t);
  };
  const mask=[[0,.293],[.36,.354],[.671,.571],[.777,.845],[.756,1.15],[.594,1.387],[.346,1.505],[.152,1.473],[0,1.413]];
  const outline=mask.concat(mask.slice(1,-1).reverse().map(([x,y])=>[-x,y]));
  M.stamp(rim,outline.map(([x,y])=>[x*1.058,.93+(y-.93)*1.06]),face,.013,.055,{n:48});
  M.stamp(seed,outline,face,.056,.091,{n:48,profile:[[0,-1],[.75,-1],[.985,-.42],[1,0],[.97,.48],[.88,.76],[.71,.91],[.56,.968],[.43,.989],[.31,.995],[.2,1],[.079,1],[0,1]]});
  const skin=(x,y)=>face(x,y)+.146-.032*((x/.73)**4+((y-.894)/.61)**4);
  for(const s of sides){
    M.use('head');
    M.sweep(husk,[[.65*s,.86,.17,.14,.18],[.835*s,1.055,.111,.193,.26],[.908*s,1.212,.021,.124,.186],[1.01*s,1.374,-.138,0,0]],{n:15,axis:[0,0,1]});
    M.sweep(rim,[[.77*s,.696,.291,.143,.123],[.887*s,.78,.278,.136,.15],[1.035*s,.936,.155,0,0]],{n:12});
    for(const [x,y,w] of [[.744,1.29,.043],[.681,1.366,.026],[.131,1.563,.029]]){
      M.dot(rim,face,x*s,y,w,w*.93,.013,.01,0,{n:9});
    }
    M.dot(blush,skin,.563*s,.873,.109,.058,.012,.015,7*s);
    M.stroke(twig,skin,[[.262*s,1.281,.1],[.315*s,1.316],[.376*s,1.317],[.413*s,1.303,.05]],.018,.014);
    M.use('eyes');
    const x=.354*s,y=1.047;
    M.dot(eye,skin,x,y,.137,.185,.024,.047,-s*4,{n:22});
    M.dot(amber,skin,x,y-.042,.113,.128,.055,.025,-s*4);
    M.dot(pupil,skin,x,y+.032,.121,.139,.068,.025,-s*4);
    M.dot(snow,skin,x-.041,y+.088,.044,.049,.102,.01,0,{n:13});
    M.dot(snow,skin,x+.054,y-.079,.018,.02,.087,.006,0,{n:9});
  }
  M.use('head');
  M.stamp(eye,[[-.154,.903],[0,.882],[.154,.903],[.124,.819],[.06,.765],[0,.754],[-.06,.765],[-.124,.819]],skin,.013,.02);
  M.stamp(berry,[[-.101,.811],[-.055,.838],[.034,.842],[.104,.814],[.051,.778],[-.043,.778]],skin,.037,.009);
  // Contoured seed husk runs around the rear, not a separate head sphere.
  for(const s of sides){
    M.sweep(rim,[[0,1.703,-.47,0,0],[s*.303,1.483,-.773,.059,.047],[s*.466,1.033,-.914,.085,.045],[s*.55,.714,-.814,.026,.032],[s*.526,.591,-.74,0,0]],{n:9});
  }
  M.use('stem');
  M.sweep(twig,[[0,1.561,-.37,.123],[0,1.849,-.569,.089],[-.063,2.11,-.665,.077],[-.082,2.307,-.523,.109]],{n:14,steps:4});
  M.use((x,y,z)=>{const f=smooth((z-.17)/.59);return {leaf:1-f,leaf_tip:f};});
  // Continuous umbrella blade. Veins use the same curved surface as the lamina.
  const spine=[[-.09,2.157,-1.03,0],[-.091,2.344,-.878,.706],[-.072,2.474,-.504,1.014],[0,2.486,-.045,1.095],[.1,2.406,.443,.944],[.236,2.254,.852,.61],[.384,2.095,1.112,.262],[.488,1.947,1.284,0]];
  const blade=(t,x,up)=>{
    const [cx,y,z,w]=spline(spine,clamp(t));
    const arc=Math.abs(x), r=Math.sin(Math.PI*t)**.55;
    return [cx+x*w,y-(.23*arc*arc+.065*arc)*w+.065*up*r-.065*x*w,z-.1*x*x*w*t];
  };
  M.rings(leaf,28,28,(t,u)=>{
    const b=Math.sin(u*tau);
    return [...blade(t,Math.cos(u*tau),b),[.8+.19*b,.88+.11*b,.75+.23*b]];
  });
  M.line(vein,Array.from({length:12},(_,i)=>[...blade(.07+i*.08,0,1.04),Math.sin((i+.4)*Math.PI/11.8)**.6]),.028);
  for(const s of sides)for(let j=0;j<3;j++){
    M.line(vein,Array.from({length:5},(_,i)=>{
      const t=i/4,x=t*.891;
      return [...blade(.158+j*.187+t*.115+t*t*.036,s*x,Math.sqrt(1-x*x)*1.06),1-.94*t];
    }),.021);
  }
  return M;
}