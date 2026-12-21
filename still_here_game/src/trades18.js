import * as T from 'three';
import {paint} from './homestead.js?v=23';
const {sin,cos,PI}=Math;
const ink=0x201a20,iron=0x383337,oak=0x593825,ash=0x91603d,clay=0x753330,brass=0xbc8c48,fire=0xff7921;
const stone=[0x5e524f,0x675c55,0x776960,0x635954,0x514744,0x766457];
const slates=[0x353442,0x3e3946,0x3c3841,0x494354,0x473841,0x3f3037];
const pick=(R,arr)=>arr[Math.floor(R()*arr.length)];
function grain(k,x,y,z,w,h){
 const {O,L}=k;
 O(x,y+h*.47,z,w,h*.58,w*.91,0xae8855,null,true);
 L([x,y+h*.86,z],[x+.03,y+h*1.12,z],w*.41,w*.26,0x805332,8);
 L([x,y+h*.94,z],[x,y+h*.98,z],w*.38,w*.38,ink,8);
 O(x-.02,y+h*1.11,z,w*.47,h*.071,w*.36,0x967244);
}
export function flour(k){
 const {B}=k;
 for(let i=0;i<6;i++)B((i-2.5)*.29,.11,0,.264,.132,1.2,ash);
 for(let j of [-1,1])B(0,-.05,j*.433,1.72,.217,.17,oak);
 for(const [x,z,w,h] of [[-.53,.2,.32,.71],[.017,.16,.31,.75],[.53,.17,.268,.56],[-.39,-.32,.287,.88],[.37,-.29,.354,.79]])
  grain(k,x,.18,z,w,h);
}
export function mill(k){
 const {B,L,glass,R,far,banner,timber}=k;
 const core=(y,h,r,s,c,n=16)=>L([0,y,0],[0,y+h,0],r,s,c,n);
 core(-.83,4.13,2.36,2.03,iron);
 // Tapered stone shell, basket hoist and an exposed oak gallery.
 for(let j=0;j<11;j++){
  let n=far?12:20;
  for(let i=0;i<n;i++){
   const a=(i+(j%2)*.5)*2*PI/n,r=2.289-.026*j;
   B(sin(a)*r,j*.297+.036,cos(a)*r,r*2*Math.tan(PI/n)-.012,.282,.16,pick(R,stone),[0,a,0]);
  }
 }
 core(3.02,.28,2.47,2.47,oak);core(3.3,.12,2.49,2.45,ash);
 core(3.4,3.26,1.94,1.51,0xb69970,12);
 for(let i=0;i<12;i++){
  const a=i*PI/6,at=(r,y,u=0)=>[sin(a)*r+cos(a)*u,y,cos(a)*r-sin(a)*u];
  B(...at(2.41,3.91),.11,1.21,.11,oak,[0,a,0]);
  B(...at(2.34,4.38),1.31,.106,.126,ash,[0,a,0]);
  B(...at(2.34,3.88),1.31,.069,.072,oak,[0,a,0]);
  timber(at(2.08,2.44),at(2.48,3.24),.085);
  timber(at(1.944,3.35),at(1.54,6.64),.103,oak);
  timber(at(1.81,4.5),at(1.56,6.58,.77),.065,oak);
  if(i%2===0){
   B(...at(1.76,5.24),.61,.96,.185,ink,[-.126,a,0,'YXZ']);
   B(...at(1.844,5.23),.44,.77,.105,0xffb355,[-.126,a,0,'YXZ']);
   B(...at(1.879,5.26),.056,.99,.147,oak,[-.126,a,0,'YXZ']);
   B(...at(1.899,5.29),.58,.061,.167,oak,[0,a,0]);
  }
 }
 core(4.34,.19,1.94,1.91,oak);core(6.32,.35,1.75,1.94,oak);
 for(let j=0;j<8;j++){
  const r=2.34-j*.267;
  core(6.6+j*.282,.365,r,r-.326,j%2?0x4c2931:0x672e33);
 }
 core(8.8,.31,.33,.126,brass,8);core(9.1,1.12,.056,.04,ink);
 B(.42,9.91,0,1.44,.059,.07,brass);B(.99,9.93,0,.37,.23,.08,brass,[0,0,-.33]);
 L([0,6.24,1.28],[0,6.24,2.94],.32,.24,ink,10);
 for(let j=-3;j<=3;j++)B(.201*j,1.06,2.319,.197,2.32,.143,pick(R,[oak,ash,0x673f29]));
 for(const a of [-1,1]){
  B(a*.776,1.09,2.29,.14,2.35,.31,ink);
  for(let j=0;j<3;j++)B(a*.414,.53+j*.656,2.405,.634,.092,.1,iron);
 }
 B(0,2.26,2.35,1.85,.22,.27,oak);
 B(0,2.53,2.51,2.26,.133,.95,slates[1],[.22,0,0]);
 glass(1.19,1.85,2.24);
 banner(-1.33,1.894,2.116,.566,1.11);
 if(!far)for(const s of [-1,1])grain(k,1.71*s,.015,1.78,.315,.75);
}
// One balanced rotor, with stitched canvas on the trailing edges.
// The central shaft turns in local space so a camera turn cannot flip it.
export function windmill(parish,row){
 const [,x,z,yaw]=row,world=parish.world;
 const {box:B,beam:L,tri:F,mesh}=paint(world.gfx);
 const pin=(a,b,r,c)=>L(a,b,r,r,c,5);
 for(let i=0;i<4;i++){
  const angle=i*PI*.5,c=cos(angle),s=sin(angle);
  const at=(u,v,d=0)=>[u*c-v*s,u*s+v*c,d];
  pin(at(0,0),at(4.28,0),.077,oak);
  pin(at(1,.77),at(4.11,1.01),.036,oak);
  for(let j=0;j<=9;j++){
   const u=1+j*.341,w=.76+.027*j;
   pin(at(u,-.17),at(u,w+.06),.025,ash);
   if(j===9)break;
   const fabric=j===0||j===7?clay:j%2?0xd4b37e:0xc8a573;
   for(let k=0;k<3;k++){
    const q=(t,h)=>at(u+.335*t,(w+.027*t)*h/3,.016+.089*sin(h*PI/3)*sin((j+.2)*PI/9));
    F(q(0,k),q(1,k),q(1,k+1),fabric);F(q(0,k),q(1,k+1),q(0,k+1),fabric);
   }
  }
  pin(at(.33,-.06,.076),at(1,.774,.042),.016,ink);
 }
 L([0,0,-.27],[0,0,.19],.36,.35,iron,10);
 L([0,0,.176],[0,0,.31],.27,.202,brass,10);
 const pivot=new T.Group(),m=mesh(parish.town);
 pivot.rotation.y=yaw;pivot.position.set(x+sin(yaw)*2.99,parish.ground(x,z)+6.24,z+cos(yaw)*2.99);
 pivot.add(m);world.root.add(pivot);
 const bounds=new T.Box3().setFromCenterAndSize(pivot.position,new T.Vector3(9.1,9.1,1.4));
 return (t,active)=>{
  pivot.visible=active&&(world.sight?.visible(bounds)??true);
  if(pivot.visible)m.rotation.z=.43-.32*t+.051*sin(t*.54)
 }
}

export function forge(k){
 const {base,glass,timber,window,gable,banner,B,L,O,T:tri,R,far}=k;
 base(5.7,4.61,.2);
 B(0,1.76,-2.21,5.72,3.31,.21,0x796356);
 for(const s of [-1,1]){
  B(2.75*s,1.77,-.89,.23,3.32,2.77,0x87654e);
  for(const z of [-2.29,-.34,2.21]){
   B(s*2.76,1.87,z,.24,3.47,.23,oak);
   for(const y of [.27,.71,2.82,3.12])B(s*2.76,y,z,.29,.124,.27,iron);
   timber([s*2.76,2.41,z],[s*1.66,3.34,z],.109);
  }
  B(2.76*s,3.35,0,.29,.27,4.85,oak);
  B(0,3.35,s*2.27,5.85,.32,.25,oak);
  tri([-2.84,3.38,s*2.27],[2.84,3.38,s*2.27],[0,5.71,s*2.27],0x7c6553);
  for(let j=-2;j<=2;j++)B(j*.81,3.41+(2.33-.68*Math.abs(j))*.5,s*2.32,.136,2.33-.68*Math.abs(j),.13,oak);
  window(s*2.80,1.86,-1.36,.78,1.07,s*PI/2,true);
 }
 gable(5.71,4.63,3.43,2.31,slates);
 // Open coal bed set into a ring of wedge stones.
 const x=-1.47;
 B(x,3.48,-.4,1.17,6.7,1.12,iron);
 for(let i=0;i<10;i++){
  B(x,4.085+i*.274,-.4,1.24+.08*R(),.254,1.22+.06*R(),pick(R,stone));
 }
 B(x,6.94,-.4,1.65,.29,1.59,ink);
 B(x,6.73,-.4,1.46,.12,1.42,0x9a7356);
 B(x,1.74,-.08,1.94,3.19,1.73,iron);
 B(x,1.38,.821,1.38,.94,.08,ink);
 for(let s of [-1,1])for(let i=0;i<4;i++)B(x+.81*s,.36+.29*i,.894,.322,.268,.64,pick(R,stone));
 for(let j=0;j<11;j++){
  const a=(j+.5)*PI/11;
  B(x+.81*cos(a),1.36+.81*sin(a),.91,.368,.217,.668,pick(R,stone),[0,0,a]);
 }
 for(let i=0;i<6;i++)B(x,2.43+.201*i,.35,.28*(7-i)+.21,.187,1.62-i*.19,pick(R,stone));
 B(x,.719,1.22,1.64,.77,.97,iron);
 B(x,.985,1.23,1.82,.156,1.12,0x69504a);
 B(x,1.12,1.12,1.23,.11,.58,fire);
 for(let j=0;j<29;j++){
  const u=x-.58+1.16*R(),z=.92+.54*R();
  O(u,1.146+R()*.097,z,.135,.096,.11,j%3?ink:fire);
  if(j%4===0)L([u,1.19,z],[u+.112,1.41+.445*R(),z-.08],.122,.004,fire,5);
 }
 // Workbench, tongs, suspended ironwork and a horned anvil.
 B(1.34,1,-.36,2.23,.19,.984,ash);
 for(let i=0;i<2;i++)for(let j=0;j<2;j++)B(.43+i*1.78,.54,-.719+j*.74,.137,.94,.117,oak);
 if(!far)for(let j=0;j<8;j++){
  const u=.38+j*.278;
  L([u,2.84,.04],[u,1.37+.39*R(),.03],.026,.033,ink,5);
  for(let i=0;i<3;i++)B(.56+j*.154,1.166+i*.11,-.35,.148,.101,.479,iron,[0,.09*j,0]);
 }
 B(1.4,2.82,-.02,2.38,.133,.166,oak);
 L([.57,.13,1.687],[.57,.859,1.687],.423,.36,0x633c2c,11);
 for(const y of [.36,.73])L([.57,y,1.687],[.57,y+.06,1.687],.419,.411,ink,11);
 B(.57,.88,1.687,.69,.106,.42,ink);B(.58,1.014,1.687,.396,.296,.289,iron);
 B(.571,1.179,1.687,.876,.148,.36,0x484455);
 L([.979,1.169,1.687],[1.39,1.23,1.687],.138,.015,iron,7);
 B(.571,1.257,1.687,.872,.029,.36,0x8b8585);
 // Short billet sits at the bottom of the smith’s hammer arc.
 B(.625,1.288,1.69,.12,.032,.53,0xb63814);B(.625,1.29,1.62,.123,.031,.226,fire);
 glass(2.17,2.25,2.31,1.16);
 banner(-2.29,2.745,2.346,.58,.78);
 // Brass tongs marque against blackened oak.
 L([0,4.33,2.31],[0,4.33,2.55],.732,.719,brass,12);
 L([0,4.33,2.54],[0,4.33,2.586],.637,.63,ink,12);
 for(const s of [-1,1]){
  timber([-.28*s,3.92,2.612],[.264*s,4.59,2.612],.051,brass);
  timber([.264*s,4.59,2.612],[.124*s,4.78,2.612],.043,brass);
 }
 O(0,4.31,2.662,.091,.091,.04,brass)
}
