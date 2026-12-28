import * as T from 'three';

import {ClothMotion} from './cloth23.js';

// All pieces sample the final rendered pose once, after animation and gear
// overrides. Off-screen characters cost no simulation work.
const layers = new WeakMap();
function driver(gfx,root){
  const motion=new ClothMotion(), spine=root.getObjectByName('spine_03');
  const clock=gfx.wind22;
  return {motion, update(){
    if(motion.time===clock.value)return;
    const a=root.matrixWorld.elements;
    const yaw=Math.atan2(a[8],a[10]), s=spine?.matrixWorld.elements;
    const shoulders=s && s[0]*s[0]+s[2]*s[2]>.04 ? Math.atan2(-s[2],s[0]) : yaw;
    motion.sample(clock.value,a[12],a[14],yaw,shoulders);
  }};
}

export function flutter(gfx, mesh, flow=driver(gfx,mesh.parent||mesh), owner){
  const g=mesh.geometry, name=mesh.name;
  let m=mesh.material;
  const parts=mesh.userData.fabric || mesh.userData.inkParts || [[name,g.index?.count ?? g.attributes.position.count]];
  if(!g.attributes.drape){
    const p=g.attributes.position, mask=new Float32Array(p.count*2);
    let start=0, found=false;
    for(const [part,count] of parts){
      const flap=/Flap(Back|Front)/.test(part), cape=part==='Burden_Mantle';
      if(cape||flap||part==='Mantle'||part==='Brass'){
        for(let j=start;j<start+count;j++){
          const i=g.index?g.index.getX(j):j;
          const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i);
          const back=cape?z<.04:flap?part.endsWith('Back'):z<-.122 && x<.204 && y>.62 && (y>1.22||z<-.153);
          const front=cape?false:flap?!back:z>.119 && y>.63 && x<.117;
          if(!back&&!front)continue;
          const u=cape?(1.4-y)/.5:flap?(1.07-y)/.56:back?(1.53-y)/.84:(1.055-y)/.416;
          if(u<=0)continue;
          mask[2*i]=Math.min(1,u);
          mask[2*i+1]=back?-1:1;
          found=true;
        }
      }
      start+=count;
    }
    if(!found)return;
    g.setAttribute('drape',new T.BufferAttribute(mask,2));
  }
  const layer=layers.get(m);
  if(layer?.flow===flow)return;
  // SkeletonUtils shares ink materials. Keep the GPU program and buffers
  // shared, but give each avatar its own uniforms, even for the outline.
  const previous=layer?.previous ?? m.onBeforeCompile;
  const key=layer?.key ?? m.customProgramCacheKey();
  if(layer){
    mesh.material=m=m.clone();
    owner?.addEventListener('dispose',()=>m.dispose());
  }
  layers.set(m,{previous,key,flow});
  const before=mesh.onBeforeRender;
  mesh.onBeforeRender=function(renderer,scene,camera,geometry,material,group){
    before.call(this,renderer,scene,camera,geometry,material,group);
    flow.update();
  };
  m.customProgramCacheKey=()=>key+'-cloth23';
  m.onBeforeCompile=sh=>{
    previous(sh);
    sh.uniforms.gustClock=gfx.wind22;
    sh.uniforms.clothOffset={value:flow.motion.offset};
    sh.vertexShader='attribute vec2 drape; uniform float gustClock; uniform vec4 clothOffset;\n'+sh.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        vec3 breeze=vec3(0.);
        if(drape.x>0.){
          float u=drape.x, side=drape.y, x=position.x;
          float t=gustClock+dot(modelMatrix[3].xz,vec2(.14,.08));
          float lag=t*2.7-u*3.55;
          float pulse=.55+.28*sin(t*1.29-u)+.17*sin(t*2.24-u*2.);
          float wave=sin(lag+x*5.5);
          float curl=sin(2.17*lag+x*24.+.6*sin(t*3.));
          float gain=u*u*(side<0.?1.:.44);
          float wind=dot(normalize(modelMatrix[0].xz+vec2(.00001)),vec2(.82,-.57));
          breeze.x=gain*(wind*(.037+.132*pulse)+.07*wave+.015*curl);
          breeze.z=side*gain*(.115+.1*pulse+.054*wave+.025*curl);
          breeze.y=gain*(.019+.053*pulse+.015*curl)+.51*dot(breeze.xz,breeze.xz);
          // The pinned edge always stays at the authored bind position.
          // Wind remains active underneath travel, turns and recovery.
          vec2 follow=mix(clothOffset.xy,clothOffset.zw,smoothstep(.22,.98,u));
          float rear=step(side,0.);
          float split=sin(12.*u-10.*gustClock+15.*x);
          float load=clamp(length(follow)*2.3,0.,1.);
          float trail=max(-.08,follow.y);
          vec2 response=vec2(mix(-.6,1.,rear)*follow.x,
            side*(mix(.42,1.,rear)*trail + .026*load*split));
          response.x+=.021*load*split;
          vec2 rest=breeze.xz;
          breeze.xz=rest*(1.-.38*load)+gain*response;
          // Limit extension. As the hem sweeps away from the body it
          // rises along an arc instead of stretching the embroidered edge.
          float span=mix(.42,.84,rear)*u;
          float reach=max(.001,.81*span);
          breeze.xz*=min(1.,reach/max(.0001,length(breeze.xz)));
          float rise=span-sqrt(max(.0,span*span-dot(breeze.xz,breeze.xz)));
          breeze.y+=load*(rise-.51*dot(rest,rest)+.013*gain*split);
          objectNormal.y+=dot(objectNormal.xz,breeze.xz)*mix(4.2,2.25,rear);
          objectNormal.x-=objectNormal.z*side*gain*.38*cos(2.17*lag+x*24.);
          objectNormal=normalize(objectNormal);
        }`)
      .replace('#include <begin_vertex>','#include <begin_vertex>\n transformed+=breeze;');
  };
}
export function wind(gfx,root,owner){
  const flow=driver(gfx,root);
  root.traverse(n=>{
    if(n.isMesh && (n.userData.fabric || /^(Mantle|Brass|Burden_Ink|Burden_Mantle|.*Flap(Front|Back))$/.test(n.name)))flutter(gfx,n,flow,owner);
  });
  return flow.motion;
}
