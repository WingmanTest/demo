import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {palettes,encode} from './identity33.js?v=33';

let parts;
export function loadParts(){
 return parts??=new GLTFLoader().loadAsync('./assets/burden/visage33.glb?v=34').then(g=>g.scene).catch(e=>{parts=null;throw e});
}
const art=new Map();
function paint(id){
 if(art.has(id))return art.get(id);
 const c=document.createElement('canvas');c.width=c.height=512;
 const ctx=c.getContext('2d');
 ctx.fillStyle=ctx.strokeStyle='white';ctx.lineJoin=ctx.lineCap='round';
 // Facial coordinates in millimetres relative to the eyes, mirrored at the nose.
 ctx.translate(256,256);ctx.scale(2,2);
 function line(w,...q){ctx.beginPath();ctx.lineWidth=w;for(let i=0;i<q.length;i+=2)ctx.lineTo(q[i],q[i+1]);ctx.stroke()}
 function star(x,y,w,h){
  ctx.beginPath();for(let i=0;i<8;i++){
   const r=i%2 ? .23:1;ctx.lineTo(x+w*r*Math.cos(i*Math.PI/4),y+h*r*Math.sin(i*Math.PI/4))
  }ctx.fill();
 }
 for(const s of [-1,1]){
  ctx.save();ctx.scale(s,1);
  if(id===1){
   line(1.5,68,1,51,16,39,18,29,28);star(43,18,5,11);star(30,28,2,4);star(54,28,2,3);
   line(1.3,0,-25,7,-37,22,-45);star(0,-38,5,13);star(14,-40,2,4);
  }else if(id===2){
   line(2.5,72,-30,59,-7,57,9,41,22,39,36,29,46);line(1.4,57,9,53,23,63,36);line(1.6,41,22,32,20,24,24);line(1,39,36,47,44);
   star(60,-11,3,9);star(39,34,3,8);
  }else if(id===3){
   line(3,8,9,29,15,49,13,71,0);line(1.8,27,21,51,18,64,10);line(2,0,-23,15,-39,18,-49);star(0,-25,6,16)
  }else if(id===4){
   line(2.2,55,-24,51,-12,61,5,46,16,50,23,29,42);line(1.2,64,12,55,20,58,27,47,34);star(46,16,4,7);
  }else if(id===5){
   line(3,0,-49,0,-13);line(2,0,-18,11,-34,0,-44);line(2,36,14,36,31);star(36,34,3,8);star(44,21,2,5)
  }else if(id===6&&s===-1){
   line(2,20,-42,30,-12);line(2.6,37,10,45,27,48,45);line(1,36,20,49,17);line(1,22,-23,32,-27)
  }
  ctx.restore();
 }
 const map=new T.CanvasTexture(c);art.set(id,map);return map;
}
const tone=(key,i)=>new T.Color('#'+palettes[key][i]);
function install(m,type){
 const old=m.onBeforeCompile,base=m.customProgramCacheKey(),u={
  paint33:{value:paint(0)},tint33:{value:new T.Color()},em33:{value:0}
 };
 m.onBeforeCompile=function(sh,renderer){
  old.call(this,sh,renderer);
  Object.assign(sh.uniforms,u);
  sh.vertexShader='varying vec3 point33;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npoint33=position;');
  sh.fragmentShader='varying vec3 point33; uniform vec3 tint33; uniform float em33; uniform sampler2D paint33;\n'+sh.fragmentShader;
  sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+(type==='head'? `
    float mark33=texture2D(paint33,vec2(.5)+(point33.xy-vec2(0.,1.808))/.256).a*smoothstep(.07,.108,point33.z);
    diffuseColor.rgb=mix(diffuseColor.rgb,tint33,mark33*.94);
  `:`
    float r33=length((vMapUv-.5)*vec2(1.,1.));
    float mark33=(1.-smoothstep(.091,.108,r33))*smoothstep(.027,.044,r33);
    diffuseColor.rgb=mix(diffuseColor.rgb,tint33*(.38+.76*smoothstep(.032,.086,r33)),mark33);
  `)).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=em33*mark33*tint33;');
 };
 m.customProgramCacheKey=()=>base+'-33-'+type;
 return u;
}
const smooth=T.MathUtils.smoothstep;
function sculpt(src,kind,a){
 const g=src.clone(),p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const side=Math.abs(x),sign=Math.sign(x);
  const jaw=smooth(y,1.635,1.70)*(1-smooth(y,1.70,1.773));
  const cheek=smooth(y,1.724,1.77)*(1-smooth(y,1.77,1.795));
  if(kind==='BareArms'){
   // Taper the upper arm around its centreline. Keep wrist sockets,
   // hands and the shoulder seam in contact with their equipment.
   const f=smooth(y,1.19,1.32)*(1-smooth(y,1.49,1.61));
   const centre=.307-.126*(y-1.26);
   const loss=f*[.105,0,-.069][a.build];
   x-=(x-centre*sign)*loss;
   z-=(z+.012)*loss;
  }
  if((kind==='Head'||kind==='FaceFur')&&y>1.63&&side<.18){
   if(a.origin&&y>1.744&&y<1.841&&z<.064){
    const t=smooth(side,.080,.099)*smooth(y,1.75,1.809);
    x+=sign*t*[.013,.037,.061][a.ear];y+=t*[.005,.021,.038][a.ear];z-=t*.031;
   }
   x*=1+jaw*([0,-.13,.15,-.16,-.045][a.face]-.045*a.origin)+cheek*[0,.065,.025,.08,-.02][a.face];
   y+=jaw*[0,-.003,-.002,.007,-.012][a.face];
   if(kind==='Head'&&z>.158)z+=(z-.158)*[0,-.12,.17,-.22,.18][a.face];
  }
  if(kind==='Eyebrows')y+=[0,.007*smooth(side,.02,.057),.003-.6*(y-1.819),-.004][a.brow];
  if(kind==='FaceFur'&&a.beard===4){x*=.966;z-=.002;y+=jaw*.009}
  p.setXYZ(i,x,y,z);
 }
 if(kind==='FaceFur'&&[2,3].includes(a.beard)){
  const index=g.index.array,out=[];
  for(let i=0;i<index.length;i+=3){
   const ids=index.subarray(i,i+3),x=Math.abs(ids.reduce((s,j)=>s+p.getX(j),0)/3),y=ids.reduce((s,j)=>s+p.getY(j),0)/3;
   if(x<(a.beard===2 ? .039:.034)&&(a.beard===2||y>1.707&&y<1.746))out.push(...ids);
  }g.setIndex(out);
 }
 return g;
}
// Female mesh and armor sets share the game skeleton and its animation clips.
// Keep joint changes per instance so changing frames is reversible, even for peers.
const garments=['Ranger_Body','Ranger_Body_Belts','Ranger_Legs','Ranger_Feet_Boots',
 'Ranger_Acc_Pauldron','Ranger_Arms_Bracer','Clasp','FlapFront','FlapBack'];
function frameFitter(root,bank){
 const skin=root.getObjectByName('Hammer').skeleton;
 const arms=['l','r'].map(side=>{
  const arm=root.getObjectByName('upperarm_'+side),base=arm.position.clone();
  const local=new T.Matrix3().setFromMatrix4(skin.boneInverses[skin.bones.indexOf(arm.parent)]);
  const delta=new T.Vector3(side==='l'?-.057:.057,.008,0).applyMatrix3(local);
  return {arm,base,delta};
 });
 const armor=garments.map(name=>{
  const m=root.getObjectByName(name),original=m.geometry;
  const fitted=bank.getObjectByName('F_'+name).geometry;
  // Both cloth grids retain their vertex order and pinned edge.
  if(original.attributes.drape&&!fitted.attributes.drape)fitted.setAttribute('drape',original.attributes.drape.clone());
  return {m,original,fitted};
 });
 const ink=root.getObjectByName('Burden_Ink');
 let previous;
 return frame=>{
  if(previous===frame)return;
  previous=frame;root.userData.femaleFrame=!!frame;
  for(const {arm,base,delta} of arms){
   arm.position.copy(base);
   if(frame)arm.position.add(delta);
  }
  for(const {m,original,fitted} of armor){
   m.geometry=frame?fitted:original;
   m.boundingBox=m.boundingSphere=null;
  }
  if(ink)ink.visible=!frame;
  root.getObjectByName('BareArms').visible=!frame;
  root.getObjectByName('Fittings19')?.userData.fitFrame?.(frame);
 };
}
const saved=new WeakMap();
export function styleRig(root,bank,a){
 if(!bank||!root?.getObjectByName('Ranger_Body'))return;
 let ctx=saved.get(root);
 if(!ctx){
  const pieces={};
  for(const k of ['Head','BareArms','FaceFur','Groom13','Iris','Eyebrows']){
   const m=root.getObjectByName(k);
   pieces[k]={m,geometry:m.geometry,map:m.material.map};
  }
  ctx={pieces,fit:frameFitter(root,bank),scale:root.scale.clone(),head:install(pieces.Head.m.material,'head'),iris:install(pieces.Iris.m.material,'iris')};
  saved.set(root,ctx);
 }
 const code=encode(a);if(ctx.code===code)return;
 ctx.code=code;
 const {pieces,scale,head,iris}=ctx;
 ctx.fit(a.frame);
 root.scale.copy(scale);
 root.scale.x*=[.9,1,1.085][a.build]*(a.origin ? .97:1);
 root.scale.z*=[.93,1,1.06][a.build];
 // Convert the authored light skin texture to a linear tint relative to its base tan.
 const skin=tone(a.origin?'dusk':'skin',a.skin).multiply(new T.Color(1.52,3.09,5.73));
 const hair=tone('tone',a.tone);
 for(const [name,o] of Object.entries(pieces)){
  const {m}=o,mat=m.material;
  if(name==='BareArms'&&a.frame)continue;
  const optional=name==='Groom13'?[null,'Hair_Buzzed','Hair_Long','Hair_Buns',null][a.hair]:
   a.frame?{Head:'Superhero_Female',Iris:'Eyes',Eyebrows:'Eyebrows'}[name]:null;
  const donor=optional&&bank.getObjectByName(optional);
  const src=donor?donor.geometry:o.geometry;
  const signature=[a.frame,a.build,a.origin,a.hair,a.ear,a.face,a.brow,a.beard].join('/');
  const reshape=o.signature!==signature;
  if(reshape){o.own?.dispose();o.own=null;o.signature=signature}
  mat.vertexColors=false;mat.map=donor&&name!=='Iris'&&optional!=='Hair_Buzzed'?donor.material.map:o.map;
  if(reshape&&(name==='Head'||name==='Eyebrows'||name==='FaceFur'||(name==='BareArms'&&(a.frame||a.build!==1))))o.own=sculpt(src,name,a);
  m.geometry=o.own||src;
  if(reshape)m.boundingBox=m.boundingSphere=null;
  // Cull only the body triangles behind the worn clothing.
  if(a.frame&&name==='Head')m.geometry.setDrawRange(0,donor.userData.visibleIndices);
  if(name==='Head'||name==='BareArms')mat.color.copy(skin).multiplyScalar(1.22);
  else if(name!=='Iris')mat.color.copy(hair).multiplyScalar(mat.isMeshLambertMaterial ? .64:1.42);
  if(name==='Eyebrows')mat.color.multiplyScalar(.46);
  if(name==='Groom13'){m.userData.shaved=a.hair===4;m.visible=!m.userData.shaved&&!m.userData.helmet}
  if(name==='FaceFur')m.visible=!a.frame&&a.beard!==0;
  if(reshape)mat.needsUpdate=true;
 }
 iris.tint33.value.copy(tone('eye',a.eye));iris.em33.value=a.origin ? .58:.11;
 head.paint33.value=paint(a.mark);head.tint33.value.copy(tone('ink',a.ink));head.em33.value=a.origin&&a.mark!==6 ? .32:0;
}
export function freeLook(root){
 const ctx=saved.get(root);if(!ctx)return;
 for(const part of Object.values(ctx.pieces))part.own?.dispose();
 saved.delete(root);
}
