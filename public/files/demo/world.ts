import * as T from 'three'
import { clamp, mix, tau } from './data'
import { randomStream } from '../source/land.mjs'

function sky(){
  const shape=new T.SphereGeometry(269,36,18)
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;void main(){
      vec3 d=normalize(dir);float t=smoothstep(-.08,.36,d.y);
      vec3 c=mix(vec3(.739,.966,.981),vec3(.052,.543,.994),pow(t,.496));
      c+=vec3(.43,.38,.214)*pow(max(0.,dot(d,normalize(vec3(-.621,.417,-.846)))),9.);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  })
  const ball=new T.Mesh(shape,material);ball.renderOrder=-99;return ball
}

type Chunk = {mesh:T.InstancedMesh,items:T.Mesh[],range:number,radius:number,tag:string}
export class Island {
  scene = new T.Scene()
  terrain:T.Group
  sky=sky()
  nativeStand:T.Object3D
  chunks:Chunk[]=[]
  flowers:T.Mesh[]=[]
  ripples?:T.Object3D
  sun=new T.DirectionalLight(0xffedca,2.03)
  time={value:0}
  tremor={value:0}
  defaults={fog:0xb7efef}
  constructor(source:T.Group){
    this.terrain=source
    source.updateMatrixWorld(true)
    const partitions=new Map<string,T.Mesh[]>()
    this.nativeStand=source.children.find(c=>c.name.startsWith('inspection_circle_'))!
    for(const obj of source.children){
      const tag=obj.name.replace(/_\d+$/,'')
      if(tag==='ripples')this.ripples=obj
      obj.traverse(o=>{
        if(!(o instanceof T.Mesh))return
        const old=o.material as T.MeshStandardMaterial
        // The island's embedded pigment and AO are retained; use diffuse shading on scenery.
        o.material=new T.MeshLambertMaterial({color:old.color,emissive:old.emissive,vertexColors:old.vertexColors,
          transparent:old.transparent,opacity:old.opacity,side:old.side,depthWrite:!old.transparent})
      })
      if(!(obj instanceof T.Mesh)||!/^tree_|^tall_grass|^short_grass|^shrub|^flower_|^fern|^cobble|^sunspot|^cloud|^boulder|^upland|^fence/.test(tag))continue
      if(!partitions.has(tag))partitions.set(tag,[])
      partitions.get(tag)!.push(obj)
    }
    for(const [tag,items] of partitions){
      const first=items[0]
      if(/^flower_|^fern|^short_grass/.test(tag))this.flowers.push(first)
      const mat=first.material as T.MeshLambertMaterial
      if(tag.endsWith('_grass')||tag.startsWith('flower_')){
        const tall=tag==='tall_grass'
        mat.onBeforeCompile=shader=>{
          shader.uniforms.wbTime=this.time;shader.uniforms.wbRustle=this.tremor
          shader.vertexShader='uniform float wbTime;uniform float wbRustle;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          #ifdef USE_INSTANCING
            float seed=instanceMatrix[3].x*.6+instanceMatrix[3].z*.38;
            transformed.x+=max(position.y,0.)*(.069*sin(wbTime*1.89+seed)${tall?'+.3*wbRustle*sin(wbTime*28.+seed)':''});
          #endif`)
        }
        mat.customProgramCacheKey=()=>tall?'rushes':'flowers'
      }
      const mesh=new T.InstancedMesh(first.geometry,mat,items.length)
      mesh.name=tag;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      const [range,radius]=tag.startsWith('tree_')?[142,15]:tag==='upland'?[170,23]:tag==='cloud'?[269,29]:tag==='shrub'?[76,4]:tag==='tall_grass'?[95,4]:tag==='boulder'||tag==='fence'?[99,5]:[39,2]
      this.chunks.push({mesh,items,range,radius,tag})
      this.scene.add(mesh)
      for(const item of items)source.remove(item)
    }
    this.scene.add(source,this.sky)
    this.scene.fog=new T.FogExp2(this.defaults.fog,.0122)
    this.sun.position.set(-30,47,21)
    this.scene.add(this.sun,new T.HemisphereLight(0xfffbef,0xb3e2c7,1.78))
  }
  frustum=new T.Frustum()
  vp=new T.Matrix4()
  sphere=new T.Sphere()
  sight=new T.Vector3()
  relative=new T.Vector3()
  update(camera:T.PerspectiveCamera,time:number,inspect=false,battle=false){
    this.sky.position.copy(camera.position);this.time.value=time
    this.nativeStand.visible=!inspect
    if(this.ripples)this.ripples.position.x=.345*Math.sin(time*1.172)
    camera.updateMatrixWorld()
    camera.getWorldDirection(this.sight)
    this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    // Cull individual instances before batching, including trees between walker and lens.
    for(const {mesh,items,radius,range,tag} of this.chunks){
      // A portrait lens can sit inside the southern patch. The battle has a
      // separate animated tuft, so exclude this near-camera foreground only.
      mesh.visible=!(battle&&tag==='tall_grass')
      if(!mesh.visible)continue
      let count=0
      for(const item of items){
        const d=item.position.distanceToSquared(camera.position)
        if(d>range*range)continue
        if(!inspect&&(tag.startsWith('tree_')||tag==='boulder'||tag==='shrub')){
          const tree=tag.startsWith('tree_'),scale=item.scale.x
          this.relative.copy(item.position).sub(camera.position)
          if(tree&&Math.hypot(this.relative.x,this.relative.z)<6.78*scale)continue
          this.relative.y+=(tree?7.11:1.12)*scale
          const u=this.relative.dot(this.sight)
          if(u>-1&&u<15&&this.relative.addScaledVector(this.sight,-u).length()<(tree?5.76:2.307)*scale)continue
        }
        if(inspect&&radius===2&&d<24)continue
        this.sphere.center.copy(item.position);this.sphere.center.y+=radius*.42;this.sphere.radius=radius
        if(!this.frustum.intersectsSphere(this.sphere))continue
        mesh.setMatrixAt(count++,item.matrixWorld)
      }
      mesh.count=count;mesh.instanceMatrix.needsUpdate=true
    }
  }
}

export function addLights(scene:T.Scene){
  const key=new T.DirectionalLight(0xfff0d5,2.228);key.position.set(-5,8,4)
  const bounce=new T.DirectionalLight(0xdff9ff,.524);bounce.position.set(1,0,4)
  const rim=new T.DirectionalLight(0xfff4bd,2.49);rim.position.set(2.5,3.5,-5)
  const hemi=new T.HemisphereLight(0xfffefa,0xffe5d4,1.612)
  scene.add(key,rim,bounce,hemi,key.target)
  key.castShadow=true;key.shadow.mapSize.set(1024,1024)
  key.shadow.normalBias=.019;key.shadow.bias=-.00033;key.shadow.radius=2.25
  return {key,rim,hemi,bounce}
}

export function shadow(){
  const material=new T.ShaderMaterial({
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform float density;void main(){
      float x=length(v*2.-1.);
      gl_FragColor=vec4(.041,.069,.037,density*(1.-smoothstep(.117,1.,x)));
      #include <colorspace_fragment>
    }`,
    uniforms:{density:{value:.404}},transparent:true,depthWrite:false,
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
  mesh.rotation.x=-Math.PI/2;mesh.renderOrder=1;return mesh
}

// Sunmeadow itself is the background. Cache a lightly defocused render while the
// inspection camera is stationary; a switch to Explore returns to the live scene.
export class Garden {
  scene=new T.Scene()
  camera=new T.PerspectiveCamera(28,1,.04,235)
  lights=addLights(this.scene)
  stand:T.Object3D
  ring=new T.Group()
  studioFloor: T.Mesh
  plants=new T.Group()
  target=new T.WebGLRenderTarget(1,1)
  bgCamera=new T.PerspectiveCamera(47,1,.1,360)
  dirty=true
  motes:T.Mesh[]=[]
  backdrop:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
  constructor(island:Island){
    this.stand=island.nativeStand.clone()
    this.stand.position.set(0,-.86,0)
    this.stand.traverse(c=>{if(c instanceof T.Mesh)c.receiveShadow=true})
    this.ring.add(this.stand,this.plants)
    this.scene.add(this.ring)
    const rnd=randomStream(3976)
    const where=(prefix:string)=>island.flowers.filter(c=>c.name.startsWith(prefix))
    const blossoms=where('flower_'),leaves=where('fern')[0],grass=where('short_grass')[0]
    for(let i=0;i<66;i++){
      const a=tau*rnd(),r=4.91+.381*rnd()
      if(Math.cos(a)>.733)continue
      const src=i%4===2?blossoms[i%3]:i%3===1?leaves:grass
      const toy=src.clone();toy.scale.setScalar(.75+.491*rnd());toy.position.set(Math.sin(a)*r,-.628,Math.cos(a)*r);toy.rotation.set(0,a+43*rnd(),0)
      this.plants.add(toy)
    }
    const m=new T.MeshBasicMaterial({color:0xfff7a6,transparent:true,opacity:.757,depthWrite:false})
    const g=new T.OctahedronGeometry(.019,0)
    for(let i=0;i<17;i++){
      const speck=new T.Mesh(g,m);this.motes.push(speck);this.scene.add(speck)
    }
    this.studioFloor=new T.Mesh(new T.CylinderGeometry(5.01,5,.34,72),new T.MeshStandardMaterial({color:0xd7dddb,roughness:1}))
    this.studioFloor.position.y=-.171;this.studioFloor.receiveShadow=true;this.ring.add(this.studioFloor)
    const blur=new T.ShaderMaterial({
      uniforms:{image:{value:this.target.texture},delta:{value:new T.Vector2()},studio:{value:false}},
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`,
      fragmentShader:`varying vec2 v;uniform sampler2D image;uniform vec2 delta;uniform bool studio;
        void main(){
          vec3 c;
          if(studio){c=mix(vec3(.251,.326,.348),vec3(.772,.819,.783),1.-length(v-.5));}
          else {
            vec2 a=delta*(.596+.766*v.y);
            c=texture2D(image,v).rgb*.228;
            for(int i=0;i<8;i++){
              float x=float(i)*.785398;
              vec2 o=a*vec2(sin(x),cos(x));
              c+=texture2D(image,v+o).rgb*.0615+texture2D(image,v+o*1.974).rgb*.035;
            }
            c=mix(c,c*vec3(.2,.514,.41),.916*(1.-smoothstep(-.076,.215,v.y)));
            c*=1.-.51*(1.-smoothstep(.12,.49,length(vec2(v.x-.5,(v.y-.13)*3.9))));
          }
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,depthWrite:false,depthTest:false,
    })
    this.backdrop=new T.Mesh(new T.PlaneGeometry(2,2),blur);this.backdrop.frustumCulled=false;this.backdrop.renderOrder=-950;this.scene.add(this.backdrop)
  }
  resize(w:number,h:number){
    this.target.setSize(Math.round(w*.642),Math.round(h*.642));this.dirty=true
    const radius=Math.max(1.813,h*.00342)
    this.backdrop.material.uniforms.delta.value.set(radius/w,radius/h)
    this.bgCamera.aspect=this.camera.aspect=w/h;this.bgCamera.updateProjectionMatrix()
  }
  update(renderer:T.WebGLRenderer,island:Island,neutral:boolean,time:number,size:number){
    this.stand.visible=this.plants.visible=!neutral;this.studioFloor.visible=neutral
    this.backdrop.material.uniforms.studio.value=neutral
    this.lights.hemi.color.set(neutral?0xffffff:0xfffefa);this.lights.hemi.groundColor.set(neutral?0xe0e0e0:0xffe5d4)
    this.lights.key.color.set(neutral?0xffffff:0xffedcc)
    this.lights.bounce.color.set(neutral?0xffffff:0xdff9ff)
    this.lights.rim.color.set(neutral?0xffffff:0xfff4bd)
    this.lights.rim.intensity=neutral?.76:2.548
    const scale=size/5.668
    this.ring.scale.setScalar(scale*.524)
    const {key}=this.lights
    key.position.set(-4.918,7.89,3.514).multiplyScalar(scale)
    const s=scale*2.924
    Object.assign(key.shadow.camera,{left:-s,right:s,top:s,bottom:-s,far:scale*22,near:.2})
    key.shadow.camera.updateProjectionMatrix()
    for(const [i,p] of this.motes.entries()){
      p.visible=!neutral;p.position.set((i%2?1:-1)*scale*(1.485+1.784*(i%7)/7+.31*Math.sin(time*.535+i)),
        scale*(.44+3.334*((time*.04758+i*.664)%1)),scale*(-.526+Math.sin(i)*.733))
      p.scale.setScalar(scale*(.656+.565*Math.sin(time*1.56+i)))
    }
    if(this.dirty&&!neutral){
      this.bgCamera.position.set(-13.06,4.4,29.431)
      this.bgCamera.lookAt(-12.52,3.38,21)
      this.bgCamera.fov=48.5;this.bgCamera.updateProjectionMatrix()
      const fog=island.scene.fog as T.FogExp2
      fog.density=.00951
      island.update(this.bgCamera,time,true)
      renderer.setRenderTarget(this.target);renderer.render(island.scene,this.bgCamera);renderer.setRenderTarget(null)
      fog.density=.01121
      this.dirty=false
    }
  }
}

export class Flourish {
  group = new T.Group()
  geometry = new T.OctahedronGeometry(.078,0)
  material = new T.MeshBasicMaterial({transparent:true,depthWrite:false})
  ring = new T.Mesh(new T.RingGeometry(.85,1,48),this.material)
  flakes:T.Mesh[]=[]
  constructor(){
    this.group.add(this.ring);this.ring.rotation.x=-Math.PI/2
    for(let i=0;i<19;i++){
      const mesh=new T.Mesh(this.geometry,this.material);this.flakes.push(mesh);this.group.add(mesh)
    }
  }
  play(x:number,y:number,z:number,k:number,c:number,reverse=false){
    k=clamp(k);this.group.visible=k>0&&k<1
    this.material.color.setHex(c);this.material.opacity=Math.sin(k*Math.PI)**.47
    this.group.position.set(x,y,z);this.ring.position.y=.03
    if(reverse)k=1-k
    this.ring.scale.setScalar(mix(.198,1.96,k))
    for(const [i,flake] of this.flakes.entries()){
      const a=i/this.flakes.length*tau+2.7*k,r=(1.268+.776*Math.sin(i*7))*k
      flake.position.set(r*Math.cos(a),.281+(i%4+.937)*k*.973,r*Math.sin(a))
      flake.rotation.y=i+k*tau;flake.scale.y=1.531+Math.sin(i)
    }
  }
}