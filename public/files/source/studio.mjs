import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
document.body.append(renderer.domElement);
const loader=new GLTFLoader();
const scene=new T.Scene();
const key=new T.DirectionalLight(0xfff4dc,2.22); key.position.set(-4,7,4);
const rim=new T.DirectionalLight(0xfff3bf,2.44);rim.position.set(2,3,-4);
const fill=new T.DirectionalLight(0xd6f4ff,.66);fill.position.set(1,0,3);
scene.add(new T.HemisphereLight(0xfffffc,0xffe4d8,1.8),key,rim,fill);
let actor;
window.shoot=async({file,angle=25,pitch=11,width=600,height=600,focus,span,clip,time=0,bg=false,folder='creatures'})=>{
  renderer.setSize(width,height);
  if(actor)scene.remove(actor);
  const gltf=await loader.loadAsync(`../exports/${folder}/${file}.glb`);
  actor=gltf.scene;scene.add(actor);
  if(clip){const mixer=new T.AnimationMixer(actor);mixer.clipAction(gltf.animations.find(a=>a.name.endsWith('_'+clip))).play();mixer.setTime(time);}
  actor.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(actor,true),target=focus?new T.Vector3(...focus):box.getCenter(new T.Vector3());
  const dir=new T.Vector3().setFromSphericalCoords(1,(90-pitch)*Math.PI/180,angle*Math.PI/180);
  const cam=new T.OrthographicCamera(-1,1,1,-1,.01,500);
  cam.position.copy(dir).multiplyScalar(50).add(target);cam.lookAt(target);cam.updateMatrixWorld();
  const projected=new T.Box3();
  actor.traverse(o=>{
    if(!o.isMesh)return;
    for(let i=0;i<o.geometry.attributes.position.count;i++){
      projected.expandByPoint(o.getVertexPosition(i,new T.Vector3()).applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse));
    }
  });
  const S=projected.getSize(new T.Vector3()),C=focus?new T.Vector3():projected.getCenter(new T.Vector3());
  const H=(span??Math.max(S.x*height/width,S.y)*1.1)/2,W=H*width/height;
  cam.left=C.x-W;cam.right=C.x+W;cam.bottom=C.y-H;cam.top=C.y+H;cam.updateProjectionMatrix();
  scene.background=bg?new T.Color(bg):null;
  renderer.render(scene,cam);
  return renderer.domElement.toDataURL().split(',')[1];
};