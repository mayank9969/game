// Wildbond surface authoring. Right-handed XYZ; Y is up and the nose faces +Z.
import { Vector3, Euler, Quaternion, BufferGeometry, Float32BufferAttribute } from 'three';

export const tau = Math.PI * 2, rad = Math.PI / 180;
export const v = a => new Vector3(...a);
export const sq = x => x * x;
export const clamp = (x, a=0, b=1) => Math.max(a,Math.min(b,x));
export const mix = (a,b,t) => a+(b-a)*t;
export const smooth = t => clamp(t)**2*(3-2*clamp(t));
export const sp = (x,n) => Math.sign(x)*Math.abs(x)**n;
export const rot = ([x=0,y=0,z=0]) => new Quaternion().setFromEuler(new Euler(x*rad,y*rad,z*rad,'YXZ'));
export const mat = (name,hex,rough=.8,glow=0,metal=0) => ({name,hex,rough,glow,metal});
export const ink = mat('Night Ink','#211b32',.48), snow = mat('Catchlight','#fffdf3',.21,.36);
export const cream = mat('Buttermilk','#fff0c7'), gold = mat('Nectar','#ffbf32',.4,.08);
export const sides = [-1,1];
export function spline(rows,t,wrap=false,linear=false) {
  const last = rows.length-1, a=t*(wrap?last+1:last), i=Math.floor(a), f=a-i;
  const at=n=>rows[wrap?(n+rows.length)%rows.length:clamp(n,0,last)];
  const r=at(i-1), s=at(i), q=at(i+1), u=at(i+2);
  return s.map((x,j)=> linear?mix(x,q[j],f):
    x+f*.5*(q[j]-r[j]+f*(2*r[j]-5*x+4*q[j]-u[j]+f*(3*(x-q[j])+u[j]-r[j]))));
}

// A superellipse's front surface, for wrapping markings and sculpted eyelids.
export function front([cx,cy,cz],[w,h,d],p=1,lean=0) {
  const k=2/p;
  return (x,y) => cz+(y-cy)*lean+d*Math.pow(Math.max(.005,1-Math.pow(Math.abs((x-cx)/w),k)-Math.pow(Math.abs((y-cy)/h),k)),1/k);
}

export class Sculpt {
  parts=[]; bones=[]; bind=null; transform=null; label='';
  constructor(id){this.id=id;}
  joint(name,parent,center){
    this.bones.push({name,parent,center});
    return name;
  }
  use(bind){this.bind=bind;return this;}
  // Closed indexed stacks. A pole is one vertex, not a collapsed ring of triangles.
  rings(material,n,rows,sample,flip=false,poles=true){
    const P=[], I=[], W=[], C=[];
    let prev;
    for(let i=0;i<=rows;i++){
      const end=poles && (!i||i===rows), row=[];
      for(let j=0;j<(end?1:n);j++) {
        const point=sample(i/rows,j/n,i,j);
        let [x,y,z,c=1]=point;
        if(this.transform) [x,y,z]=this.transform(x,y,z);
        if(!Number.isFinite(x+y+z))throw Error(`Bad point in ${this.id}: ${material.name}`);
        row.push(P.length/3);P.push(x,y,z);
        if(this.bind) W.push(typeof this.bind==='function'?this.bind(x,y,z):this.bind);
        C.push(...(Array.isArray(c)?c:[c,c,c]));
      }
      if(prev) for(let j=0;j<n;j++){
        const k=(j+1)%n, a=prev[j]??prev[0],b=prev[k]??prev[0],c=row[j]??row[0],d=row[k]??row[0];
        if(a!==b)I.push(a,b,c);
        if(c!==d)I.push(b,d,c);
      }
      prev=row;
    }
    if(flip)I.reverse();
    this.parts.push({material,P,I,W,C,label:this.label});
  }
  oval(material,center,size,o={}){
    const {n=18,m=12,p=1,r=[0],warp,tint}=o, q=rot(r);
    this.rings(material,n,m,(t,u)=>{
      const lat=(t-.5)*Math.PI, a=tau*u, b=sp(Math.cos(lat),p);
      const x=sp(Math.cos(a),p)*b,y=sp(Math.sin(lat),p),z=-sp(Math.sin(a),p)*b;
      const unit=warp?warp(x,y,z):[x,y,z];
      const [X,Y,Z]=v(unit).multiply(v(size)).applyQuaternion(q).add(v(center)).toArray();
      return [X,Y,Z,tint?.(x,y,z)];
    });
  }
  // Sections [x,y,z,half width,half depth,roll]. Curves use a transported frame.
  sweep(material,rows,o={}){
    const {n=14,steps=3,p=1,axis=[1,0,0],fixed,warp,linear=false,tint}=o;
    const R=rows.map(([x,y,z,w,d=w,a=0])=>[x,y,z,w,d,a]);
    const at=t=>spline(R,clamp(t),false,linear);
    let A,B,O,w,h,guide=v(axis);
    const first=R[0][3]>1e-6,last=R.at(-1)[3]>1e-6, count=steps*(R.length-1);
    const M=count+Number(first)+Number(last);
    this.rings(material,n,M,(_,u,i,j)=>{
      const t=clamp((i-Number(first))/count);
      if(!j){
        const pt=at(t), normal=fixed?v(fixed).normalize():v(at(t+.0001)).sub(v(at(t-.0001))).normalize();
        O=v(pt);w=Math.abs(pt[3]);h=Math.abs(pt[4]);
        if(!i||i===M){w=0;h=0;}
        B=normal.clone().cross(guide).normalize();
        if(B.lengthSq()<.001)B=normal.clone().cross(v([0,1,0])).normalize();
        guide=B.clone().cross(normal).normalize();
        A=guide.clone().applyAxisAngle(normal,pt[5]*rad);
        B.applyAxisAngle(normal,pt[5]*rad);
      }
      const x=sp(Math.cos(u*tau),p),y=sp(Math.sin(u*tau),p);
      const result=O.clone().addScaledVector(A,w*x).addScaledVector(B,h*y).toArray();
      return [...(warp?warp(...result,t,x,y):result),tint?.(t,x,y)];
    });
  }
  // Horizontal contours [height, half width, half depth, Z, X], bottom to top.
  loft(m,rows,o={}){
    this.sweep(m,rows.map(([y,w,d=w,z=0,x=0])=>[x,y,z,w,d]),{fixed:[0,1,0],...o});
  }
  line(m,points,width,o={}){
    const a=v(points.at(-1)).sub(v(points[0]));
    this.sweep(m,points.map(([x,y,z,k=1])=>[x,y,z,k*width]),{axis:Math.abs(a.x)>Math.abs(a.z)?[0,0,1]:[1,0,0],n:8,steps:3,...o});
  }
  torus(m,[x,y,z],w,h,r,o={}){
    const {axis='z',n=36,steps=8,tint}=o;
    const off=this.parts.length;
    this.rings(m,steps,n,(t,u)=>{
      const a=t*tau,b=u*tau,d=r*Math.cos(b),X=(w+d)*Math.cos(a),Y=(h+d)*Math.sin(a),Z=r*Math.sin(b);
      return [...(axis==='z'?[x+X,y+Y,z+Z]:[x+X,y+Z,z-Y]),tint?.(t,u)];
    },true,false);
    const part=this.parts[off],end=steps*n;
    part.I=part.I.map(i=>i%end);
    part.P.length=part.C.length=3*end;
    if(part.W.length)part.W.length=end;
  }
  // Rounded inlays conform to a support surface, with a solid return below the rim.
  stamp(m,contour,surface,offset=.02,thick=.025,o={}){
    const cx=o.center?.[0]??contour.reduce((s,r)=>s+r[0],0)/contour.length;
    const cy=o.center?.[1]??contour.reduce((s,r)=>s+r[1],0)/contour.length;
    const area=contour.reduce((s,[x,y],i)=>s+x*contour[(i+1)%contour.length][1]-y*contour[(i+1)%contour.length][0],0);
    const rings=o.profile??[[0,-1],[.7,-.75],[.97,-.4],[1,0],[.91,.55],[.69,.85],[.36,.97],[0,1]];
    this.rings(m,o.n??(contour.length*3),rings.length-1,(_,u,i)=>{
      const [a,b]=spline(contour,u,true),[f,d]=rings[i];
      const x=mix(cx,a,f),y=mix(cy,b,f);
      return [x,y,surface(x,y)+offset+thick*d];
    },area<0);
  }
  dot(m,sf,x,y,w,h,z=.02,d=.022,a=0,o={}){
    const c=Math.cos(rad*a),s=Math.sin(rad*a);
    const contour=Array.from({length:8},(_,i)=>{
      const X=w*Math.cos(i*tau/8),Y=h*Math.sin(i*tau/8);
      return [x+c*X-s*Y,y+s*X+c*Y];
    });
    this.stamp(m,contour,sf,z,d,{n:16,...o});
  }
  stroke(m,sf,points,w,z,o={}){
    this.line(m,points.map(([x,y,r=1])=>[x,y,sf(x,y)+z,r]),w,o);
  }
  // Allows grouping custom parts for rigid prop instances and local transforms.
  local(center,rotation,fn,scale=[1,1,1]){
    const old=this.transform,q=rot(rotation);
    this.transform=(x,y,z)=>{
      const p=v([x,y,z]).multiply(v(scale)).applyQuaternion(q).add(v(center)).toArray();
      return old?old(...p):p;
    };
    fn();this.transform=old;
  }
}

export function normalGeometry(P,I){
  const geo=new BufferGeometry();geo.setAttribute('position',new Float32BufferAttribute(P,3));
  geo.setIndex(I);geo.computeVertexNormals();return geo;
}