// Street centrelines in world metres. Their union is used by the ground
// material, the grass scatter and the prop clearances.
export const lanes=[
 [1.54,[-668.8,1120.09],[-668.8,1128],[-669.7,1140],[-669,1154],[-668.55,1165.5],[-668.9,1176]],
 [1.27,[-668.8,1122],[-661,1121.2],[-653.1,1122],[-641,1121.8]],
 [1.01,[-669.1,1133.5],[-662.5,1134.4],[-657.73,1132.42],[-655.82,1132.14],[-654.38,1131.54],[-652.1,1134.058]],
 [1.15,[-668.55,1165.5],[-660,1165.6],[-653.65,1165.22]],
 [1.18,[-669,1175.9],[-664,1176.1],[-661.8,1180.1],[-656.05,1182.5],[-648.3,1182.6]],
 [1.46,[-630.15,1134.05],[-630.3,1143.6],[-629.6,1155.3],[-631.5,1169.3],[-631.1,1179.4]],
 [1.3,[-630.8,1161.8],[-635.9,1161.8],[-640.7,1161.3],[-643.84,1163.8],[-643.35,1172.2],[-641.9,1179.8]],
 [1.39,[-650,1180.64],[-641.9,1179.8],[-636.1,1180.45],[-631.1,1179.4]],
 [1.32,[-635.9,1161.8],[-635.9,1158.08]],
 [1.07,[-669.6,1145.2],[-665.48,1145.76]],
 [1.08,[-629.8,1152.8],[-626.76,1153.15]],
];
const segments=[];
for(const [w,...points] of lanes){
 for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1],[u,v]=points[i],dx=u-x,dz=v-z;
  segments.push({x,z,dx,dz,inv:1/(dx*dx+dz*dz),w});
 }
}
export function sideRoad(x,z){
 if(x< -680||x> -620||z<1100||z>1196)return 99;
 let best=99;
 for(const seg of segments){
  const {dx,dz,w}=seg,a=x-seg.x,b=z-seg.z;
  const t=Math.min(1,Math.max(0,(a*dx+b*dz)*seg.inv));
  best=Math.min(best,Math.sqrt((a-dx*t)**2+(b-dz*t)**2)-w);
 }
 return best;
}
// The lane field is one small single-channel texture. Rasterize only the
// neighbourhood of each segment. No per-stone geometry or new network fetch.
export function roadBytes(){
 const data=new Uint8Array(160*240).fill(255);
 for(const {x,z,dx,dz,w,inv} of segments){
  const l=Math.floor((Math.min(x,x+dx)+682-4)*2.5),r=Math.ceil((Math.max(x,x+dx)+682+4)*2.5);
  const n=Math.floor((Math.min(z,z+dz)-1100-4)*2.5),s=Math.ceil((Math.max(z,z+dz)-1100+4)*2.5);
  for(let j=n;j<=s;j++)for(let i=l;i<=r;i++){
   const a=(i+.5)*.4-682-x,b=(j+.5)*.4+1100-z;
   const t=Math.min(1,Math.max(0,(a*dx+b*dz)*inv));
   const d=Math.sqrt((a-dx*t)**2+(b-dz*t)**2)-w;
   const idx=j*160+i;
   data[idx]=Math.min(data[idx],Math.round(127.5+63.75*d));
  }
 }
 return data;
}
