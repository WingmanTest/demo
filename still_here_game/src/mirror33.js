import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {loadParts,styleRig,freeLook} from './visage33.js?v=34fit';
import {wind} from './wind22.js';
import {wardrobe} from './gear20/world.js?v=22carry';
import {fitBurdenHammer} from './gear20/weaponScale.js?v=22carry';

export async function mirror(stage,equipment){
 const [gltf,bank]=await Promise.all([new GLTFLoader().loadAsync('./assets/burden/grounded26.glb?v=29waist'),loadParts()]);
 const avatar=gltf.scene;
 const geometry=new Set(),materials=new Set(),textures=new Set(),bones=new Set();
 avatar.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  geometry.add(o.geometry);bones.add(o.skeleton);materials.add(o.material);
  for(const t of Object.values(o.material))if(t?.isTexture)textures.add(t);
  o.frustumCulled=false;
 });
 const breeze={wind22:{value:0}};
 wind(breeze,avatar);
 const mixer=new T.AnimationMixer(avatar);
 mixer.clipAction(gltf.animations.find(c=>c.name==='Idle_ShoulderHammer')).play();mixer.update(0);
 const scene=new T.Scene(),pivot=new T.Group();
 scene.add(pivot);pivot.add(avatar);
 const hammer=avatar.getObjectByName('Hammer');fitBurdenHammer(hammer);
 if(equipment){
  const hide=new T.MeshStandardMaterial({roughness:.87,side:T.DoubleSide});
  const trim=new T.MeshStandardMaterial({roughness:.67,side:T.DoubleSide,vertexColors:true});
  materials.add(hide);materials.add(trim);
  wardrobe(avatar,hide,trim)({...equipment,helm:false});
  avatar.traverse(o=>{if(o.geometry&&!bank.getObjectByName(o.name))geometry.add(o.geometry)});
 }
 hammer.visible=false;
 const camera=new T.OrthographicCamera(-1,1,1,-1,.01,25);
 scene.add(new T.HemisphereLight(0xfff2eb,0x8889ac,1.32));
 function light(x,y,z,color,power){
  const sun=new T.DirectionalLight(color,power);sun.position.set(x,y,z);scene.add(sun);return sun;
 }
 light(-3,4,5,0xffe0b7,2.14);light(4,1.6,3,0xa9caff,.86);
 const rim=light(2,3,-4,0xc4dcff,4.7);
 light(-4,1,-3,0xffbd7a,2.2);
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));stage.append(renderer.domElement);
 let zoom=false,yaw=.10,nowYaw=yaw,frame,prev=0,drag,half=1.1,center=.99;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function draw(t){
  frame=requestAnimationFrame(draw);
  if(t-prev<32||document.hidden||window.__introActive)return;
  const dt=Math.min(.066,(t-prev)*.001);prev=t;
  const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
  const dpr=renderer.getPixelRatio();
  if(renderer.domElement.width!==Math.floor(w*dpr)||renderer.domElement.height!==Math.floor(h*dpr))renderer.setSize(w,h,false);
  if(!reduced){mixer.update(dt*.8);breeze.wind22.value=t*.001}
  const k=reduced?1:1-Math.exp(-dt*13);
  half+=((zoom?Math.max(.263,.199*h/w):Math.max(1.072,.53*h/w))-half)*k;
  center+=((zoom?1.748:.977)-center)*k;
  nowYaw+=(yaw-nowYaw)*(drag?1:k);pivot.rotation.y=nowYaw;
  camera.left=-half*w/h;camera.right=-camera.left;camera.top=half;camera.bottom=-half;
  camera.position.set(0,center+.065,5);camera.lookAt(0,center,0);camera.updateProjectionMatrix();
  renderer.render(scene,camera);
 }
 stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);drag=[e.clientX,yaw,e.pointerId]};
 stage.onpointermove=e=>{if(drag?.[2]===e.pointerId)yaw=drag[1]+(e.clientX-drag[0])*5/stage.clientWidth};
 stage.onlostpointercapture=()=>drag=null;
 frame=requestAnimationFrame(draw);
 return {
  set(a,close){styleRig(avatar,bank,a);zoom=close;rim.color.setHex(a.origin?0xbcbaff:0xb7dfff)},
  turn(dir){yaw+=dir*Math.PI/4},
  front(){yaw=.08;nowYaw=.08},
  dispose(){
   cancelAnimationFrame(frame);mixer.stopAllAction();freeLook(avatar);
   for(const set of [geometry,materials,bones,textures])for(const x of set)x.dispose();
   renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();
  }
 };
}
