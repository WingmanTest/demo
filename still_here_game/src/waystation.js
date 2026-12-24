import * as T from 'three';
import { loadWorldTexture } from 'sh/world_tex';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {rng,lerp} from 'sh/util';

// Fit the optional models to the source kit's local extents. Gameplay retains the
// original prop list, transform, collider identifiers and extents.
const swaps = {
 d_barrel_large:['Barrel',2,1.88], d_barrel_small:['Barrel',1.1,.96], q_barrel:['Barrel',.86,.84],
 d_box_large:['Crate',1.77], d_box_small:['Crate',1.19], x_crate_A_small:['Crate',.86],
 q_crate:['Crate',1.05], x_bucket_empty:['Pail',1.04], x_tent:['Awning',1],
 d_banner_red:['Pennon',1],d_banner_brown:['Pennon',1],d_banner_thin_brown:['Narrow',1],
 q_bag:['Bale',1], x_sack:['Bale',1.14,.85], h_lantern_standing:['Lamp',1]
};
const key='Waystation';
function finish(gfx,planks){
 const m=gfx.lambertFade(0xffffff,{vertexColors:true,side:T.DoubleSide});
 const orig=m.onBeforeCompile;
 m.customProgramCacheKey=()=>'cooperage-v1';
 m.onBeforeCompile=s=>{
  orig(s);
  s.uniforms.stock={value:planks};
  s.vertexShader='varying vec2 stockUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstockUV=uv;');
  s.fragmentShader='uniform sampler2D stock; varying vec2 stockUV;\n'+s.fragmentShader.replace(
   '#include <color_fragment>',`#include <color_fragment>
    // UV islands distinguish timber, iron, woven cloth and burning wicks.
    float kind=floor(stockUV.x*.5);
    vec2 coord=stockUV-vec2(2.*kind,0.);
    vec3 fleck=texture2D(stock,coord).rgb;
    float grain=clamp(dot(fleck,vec3(1.4,1.9,.9)),.20,1.9);
    if(kind<.5)diffuseColor.rgb*=vec3(.48,.71,.90)*grain*clamp(4.2*texture2D(stock,coord*vec2(.8,.39)+.15).g,.42,1.28);
    else if(kind<1.5)diffuseColor.rgb*=mix(.39,1.1,grain*.67);
    else if(kind<2.5) {
     float wear=texture2D(stock,coord.yx*vec2(.27,.84)).g;
     diffuseColor.rgb*=vec3(.65,.77,.84)*(.26+2.34*wear+.22*grain);
    }
   `).replace('#include <opaque_fragment>',`
    if(kind>2.5) outgoingLight=vec3(1.98,.74,.156)+.09*diffuseColor.rgb;
    else if(kind>.5 && kind<1.5){
      float glint=max(.0,dot(normal,normalize(normalize(vViewPosition)+vec3(-.45,.81,.36))));
      outgoingLight+=vec3(.102,.115,.14)*pow(glint,14.)*(.55+.54*grain);
    }
    #include <opaque_fragment>`);
 };
 return m;
}
export async function supplies(gfx){
 try{
   const [file,planks]=await Promise.all([
    new GLTFLoader().loadAsync('./assets/mire/waystation.glb'),
    loadWorldTexture('./assets/open_world/textures/jpg/weathered_planks_diff.jpg', {
     wrapS: T.RepeatWrapping,
     wrapT: T.RepeatWrapping,
    })
   ]);
   const mat=finish(gfx,planks), replacement=new Map();
   for(const [name,[node,w,h=w]] of Object.entries(swaps)){
     const mesh=file.scene.getObjectByName(node);
     if(!mesh?.isMesh)continue;
     const {position,uv,color}=mesh.geometry.attributes, pos=position.array.slice();
     const vc=new Float32Array(pos.length);
     for(let j=0;j<position.count;j++){
       pos[3*j]*=w;pos[3*j+1]*=h;pos[3*j+2]*=w;
       vc[3*j]=color.getX(j);vc[3*j+1]=color.getY(j);vc[3*j+2]=color.getZ(j);
     }
     replacement.set(name,[{pos,uv:uv.array,vc,idx:mesh.geometry.index.array,key}]);
   }
   // Pass a detached render mesh to the existing pickup, with the same origin.
   const bag=file.scene.getObjectByName('Satchel');
   if(bag?.isMesh)gfx.satchelVisual=new T.Mesh(bag.geometry,mat);
   return {mat,replacement,key};
 }catch(e){console.warn('Retained original environment kit',e);return null}
}

// Same seed and eligibility rules as the original inert shapes. Do not register
// extra collision or enemy instances. Avoid laying figures across pools.
export function fallen(level){
 const R=rng(99),list=[];
 for(let i=0;i<22;i++){
   const z=lerp(-4,-96,R()),side=R()<.5?-1:1,x=level.pathXAtZ(z)+side*lerp(2.7,6.2,R());
   if(!level.walkable(x,z)&&level.distToPath(x,z)>9.5)continue;
   const r=R()*6.28;
   if(level.data.surfaces.some(s=>s.kind==='pool' && Math.hypot((x-s.x)/(s.rx+.83),(z-s.z)/(s.rz+.83))<1))continue;
   list.push({a:'m_shroud',x,z,r:r+Math.PI/2,s:.93,t:.76,verge:true});
 }
 return list;
}

// Soft contact under the passable dressing with no shadow-map pass.
export function contacts(gfx,level,props){
 const P=[],C=[],I=[],rows=[];
 for(const p of [...props].sort((a,b)=>a.z-b.z)){
   const name=swaps[p.a];
   if(!name&&!p.verge)continue;
   const sc=typeof p.s==='number'?p.s:1, r=(name?.[1]||1)*sc;
   const w=p.verge?1.22:name[0]==='Awning'?2.13:name[0]==='Lamp' ? .49 : r*.7;
   const h=p.verge ? .46 : w,c=Math.cos(p.r||0),s=Math.sin(p.r||0);
   const start=I.length,base=P.length/3;
   const add=(x,z,a)=>{P.push(x,level.terrainY(x,z)-.049,z);C.push(.008,.006,.012,a)};
   add(p.x,p.z,.94);
   for(let j=0;j<16;j++){
     const dx=Math.cos(j*Math.PI/8)*w,dz=Math.sin(j*Math.PI/8)*h;
     add(p.x+dx*c+dz*s,p.z+dz*c-dx*s,0);I.push(base,base+(j+1)%16+1,base+j+1);
   }
   rows.push({z:p.z,start,end:I.length});
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,4));g.setIndex(I);
 const mesh=new T.Mesh(g,gfx.basic(0xffffff,{transparent:true,depthWrite:false,vertexColors:true}));
 mesh.name='Waystation shadows';mesh.frustumCulled=false;mesh.renderOrder=-1;gfx.scene.add(mesh);
 return z=>{
  let a,b;
  for(const row of rows)if(Math.abs(row.z-z)<25){a=a||row;b=row}
  mesh.visible=!!a;
  if(a)g.setDrawRange(a.start,b.end-a.start);
 };
}
