import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {resident} from './residents16.js?v=1';
import {paint} from './homestead.js?v=23';
const {sin,cos,PI}=Math;
// Short errands use the verges. All motion is local scenery, with no
// pathfinding, quest IDs or network entities. Static workers face their trade.
export const staff=[
 // Costume, position, bearing, scale, wool dye, optional destination.
 ['miller',-670.72,1120.65,2.63,.967,0x99734f],
 ['baker',-670.21,1119.39,-.4,.943,0x65323c],
 ['orchard',-661.56,1123.5, .21,.971,0x575341],
 ['dyer',-667.56,1125,0,.952,0x823e31,[-668.47,1139.1]],
 ['orchard',-666.87,1147.86,-.66,.99,0x3c5157],
 ['keeper',-667.52,1149.04,2.62,.965,0x734835],
 ['baker',-670.24,1152.32,0,.956,0x68613d,[-669.77,1164.22]],
 ['carter',-654.83,1184.21,1.58,.961,0x6e3631],
 ['dyer',-653.62,1184.17,-1.3,.943,0x715039],
 // Smith standing on the stone floor just east of the anvil.
 ['carter',-634.64,1156.26,-PI/2,.987,0x433b39,'smith'],
 ['baker',-631.97,1141.05,-1.81,.978,0x695255],
 ['orchard',-629.11,1137.23,0,.956,0x724232,[-628.71,1151.83]],
 ['keeper',-629.63,1169.48,1.39,.976,0x414b47],
 ['dyer',-642.52,1174.4,0,.967,0x465357,[-643.01,1164.6]]
];
function dress(src,role,dye,smith,gfx){
 const m=clone(src),geo=m.geometry,attrs=geo.attributes;
 // Share the packed vertices and weights. Each worker only needs a new
 // colour stream and a separate skeleton for the animated pose.
 const g=new T.BufferGeometry();
 for(const [name,a] of Object.entries(attrs))g.setAttribute(name,a);
 g.setIndex(geo.index);
 const c=attrs.color,tint=new T.Color(dye),out=new T.BufferAttribute(new Uint8Array(3*c.count),3,true);
 for(let i=0;i<c.count;i++){
  const j=attrs.skinIndex.getX(i),r=c.getX(i),b=c.getZ(i),v=c.getY(i);
  const coat=j===2||j===1||j===11||j===14||j===12||j===15;
  const hat=j===4&&attrs.position.getY(i)>1.644&&r<.28;
  const lum=.26*r+.6*v+.14*b;
  if((coat||hat)&&lum>.012&&lum<.27&&!(r>v*1.6&&v>b*2.2)){
   const amount=Math.min(2.1,lum*10+.11);
   out.setXYZ(i,r*.24+tint.r*amount,v*.24+tint.g*amount,b*.24+tint.b*amount);
  }else out.setXYZ(i,r,v,b);
 }
 g.setAttribute('color',out);
 m.geometry=g;
 // corrick16 carter has a separate cup island at the right hand.
 // Replace it with a tool, retaining all of the fingers and cuff.
 if(smith&&attrs.position.count===4026){
  g.setIndex(Array.from(geo.index.array).filter(i=>i<3555||i>3688));
  const {box,beam,mesh}=paint(gfx);
  beam([0,0,-.117],[0,0,.397],.021,.024,0x855131,8);
  box(0,0,.344,.107,.232,.095,0x3f3838);
  box(0,-.106,.344,.118,.048,.114,0x897f73);
  box(0,.096,.344,.08,.075,.071,0x656063);
  const hammer=mesh();
  hammer.name='Forging hammer';
  hammer.position.set(-.206,1.033,.336).applyMatrix4(m.skeleton.boneInverses[13]);
  m.skeleton.bones[13].add(hammer);
 }
 const actor=resident(m,role);
 actor.b=m.skeleton.bones;
 actor.hip=actor.b[1].position.y;
 return actor;
}
function strike(a,t){
 const [,hips,chest,neck,head,,,,,,,arm,fore,hand,left,elbow]=a.b;
 // Three blows followed by a pause to check the work.
 const time=t%5.4,cycle=time/.98,up=cycle<3?Math.pow(sin(PI*Math.pow(cycle%1,1.73)),2):0;
 hips.rotation.z=0;
 chest.rotation.set(.102-.16*up,-.046,.02);
 neck.rotation.x=.1;
 head.rotation.set(.34+.05*sin(2*t),-.14,.04);
 arm.rotation.set(-.22-.35*up,0,-.032);
 fore.rotation.set(-.327-.465*up,.06,0);
 hand.rotation.set(.168-.25*up,0,0);
 left.rotation.set(-.18,0,-.15);elbow.rotation.set(-.49,-.41,-.08);
}
function wander(actor,distance,pace,scale){
 const b=actor.b,w=distance*PI/(.491*scale);
 b[1].position.y=actor.hip-.018*cos(2*w)*pace;
 b[2].rotation.y=.084*sin(w)*pace;
 for(const s of [1,-1]){
  const thigh=s===1?5:8,arm=s===1?11:14;
  const flex=pace*Math.max(0,s*sin(w));
  b[thigh].rotation.x=-.31*s*cos(w)*pace-.251*flex;
  b[thigh+1].rotation.x+=.57*flex;
  b[thigh+2].rotation.x=-.26*flex+.29*s*cos(w)*pace;
  b[arm].rotation.x+=.19*s*cos(w)*pace;
 }
}
function shade(world){
 const mat=world.gfx.basic(0x100d14,{transparent:true,opacity:.61,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const base=mat.onBeforeCompile;
 mat.customProgramCacheKey=()=> 'corrick-shadow18';
 mat.onBeforeCompile=sh=>{
  base(sh);
  sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',
   'diffuseColor.a*=1.-smoothstep(.04,1.,dot(foot18,foot18));\n#include <opaque_fragment>');
  sh.fragmentShader='varying vec2 foot18;\n'+sh.fragmentShader;
  sh.vertexShader='varying vec2 foot18;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfoot18=position.xz;');
 };
 const m=new T.InstancedMesh(new T.CircleGeometry(1,12).rotateX(-PI/2),mat,staff.length);
 m.frustumCulled=false;m.visible=false;world.root.add(m);return m;
}
const ease=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
export function quarter(market){
 const {world,parish,cast}=market,actors=[],shadow=shade(world),mat=new T.Matrix4().makeScale(.52,1,.4);
 const bounds=new T.Box3(),size=new T.Vector3(1.56,2.3,1.56),at=new T.Vector3();
 function update(t,active){
  shadow.count=0;
  const p=world.gfx.BU.uPlayer.value;
  for(let i=0;i<staff.length;i++){
   const [role,x0,z0,angle,scale,dye,task]=staff[i],smith=task==='smith';
   let actor=actors[i],x=x0,z=z0,yaw=angle,distance=0,pace=0;
   if(actor)actor.m.visible=false;
   if(!active)continue;
   if(Array.isArray(task)){
    const dx=task[0]-x,dz=task[1]-z,len=Math.hypot(dx,dz),duration=len/(.84+i*.013)+.6;
    const leg=duration+3.7,cycle=(t+3.56*i)%(leg*2),back=cycle>=leg,u=cycle%leg;
    // Accelerate and ease to a halt over .6 seconds at either end.
    const s=Math.min(u,duration);
    const pos=(s<.6?s*s/1.2:s>duration-.6?duration-.6-(duration-s)**2/1.2:s-.3)/(duration-.6);
    const alpha=back?1-pos:pos;
    x+=dx*alpha;z+=dz*alpha;
    pace=Math.max(0,Math.min(1,s/.6,(duration-s)/.6));
    distance=len*(back?1+pos:pos);
    yaw=Math.atan2(dx,dz)+PI*((back?1:0)+ease((u-duration-2.59)/1.08));
   }
   const d=Math.hypot(x-p.x,z-p.y);
   if(d>16)continue;
   const y=smith?parish.ground(-635.97,1154.37)+.193:parish.ground(x,z)-.013;
   bounds.setFromCenterAndSize(at.set(x,y+1,z),size);
   if(world.sight&&!world.sight.visible(bounds))continue;
   if(!actor){
    actor=actors[i]=dress(cast[role],role,dye,smith,world.gfx);
    actor.m.scale.setScalar(scale);world.root.add(actor.m);
   }
   actor.m.visible=true;actor.m.position.set(x,y,z);actor.m.rotation.y=yaw;
   actor.pose(t+(i%5)*1.89,Math.atan2(p.x-x,p.y-z)-yaw,d);
   if(smith)strike(actor,t);
   else if(task)wander(actor,distance,pace,scale);
   shadow.setMatrixAt(shadow.count++,mat.setPosition(x,y+.039,z));
  }
  shadow.visible=shadow.count>0;
  if(shadow.visible)shadow.instanceMatrix.needsUpdate=true;
 }
 return {update,actors};
}
