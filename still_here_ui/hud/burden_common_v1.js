// Still Here UI mockups: shared Burden loader (Three.js r170). Same locked v4 model as still_here_viewer/burden.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
export {THREE};

export async function loadBurden(renderer, o={}){
  const {base='./models/', transcoder='./vendor/three/addons/libs/basis_v4/', outlines=true, tex=null, onProgress=null,
         widths={body:0.0062,head:0.0016,beard:0.0028}} = o;
  const manager=new THREE.LoadingManager();
  manager.onProgress=(u,l,t)=>{ if(onProgress) onProgress(l/Math.max(t,1)); };
  const loader=new GLTFLoader(manager);
  loader.setKTX2Loader(new KTX2Loader().setTranscoderPath(transcoder).detectSupport(renderer));
  const ex=renderer.extensions;
  const hasCompressed=!!(ex.has('WEBGL_compressed_texture_astc')||ex.has('WEBGL_compressed_texture_etc')||ex.has('WEBGL_compressed_texture_s3tc'));
  const wantKtx = tex==='ktx2' || (tex!=='jpg' && hasCompressed);
  const load=u=>new Promise((res,rej)=>loader.load(u,res,undefined,rej));
  let gltf=null, texMode='jpg';
  if(wantKtx){ try{ gltf=await load(base+'burden_v4_ktx2.glb?v=1'); texMode='ktx2'; }catch(e){ console.warn('ktx2 failed, using jpg',e); } }
  if(!gltf){ gltf=await load(base+'burden_v4_jpg.glb?v=1'); texMode='jpg'; }
  const root=gltf.scene; root.name='Burden';
  const meshes={}, morphMeshes=[], mats={}, ol=[];
  const U={body:{value:widths.body},head:{value:widths.head},beard:{value:widths.beard}};
  const mk=u=>{ const m=new THREE.MeshLambertMaterial({color:0x000000,side:THREE.BackSide});
    m.onBeforeCompile=sh=>{ sh.uniforms.uOutline=u; sh.vertexShader='uniform float uOutline;\n'+sh.vertexShader.replace('#include <project_vertex>','transformed += normalize(objectNormal)*uOutline;\n#include <project_vertex>'); };
    m.customProgramCacheKey=()=>'ol'; return m; };
  const mBody=mk(U.body), mHead=mk(U.head), mBeard=mk(U.beard);
  root.traverse(o=>{
    if(o.isMesh||o.isSkinnedMesh){
      meshes[o.name]=o; o.castShadow=true; o.receiveShadow=true; o.frustumCulled=false;
      const m=o.material; if(m){ mats[m.name]=m; if(m.name==='Burden_Eyes') m.roughness=0.2; if(m.map) m.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); }
      if(o.morphTargetInfluences&&o.morphTargetDictionary) morphMeshes.push(o);
      if(outlines && o.name!=='Eyes'){
        const om=o.name==='Head'?mHead:(o.name==='Beard'?mBeard:mBody);
        const h=o.isSkinnedMesh?new THREE.SkinnedMesh(o.geometry,om):new THREE.Mesh(o.geometry,om);
        h.name=o.name+'_outline'; h.frustumCulled=false;
        if(o.isSkinnedMesh) h.bind(o.skeleton,o.bindMatrix);
        if(o.morphTargetInfluences){ h.morphTargetInfluences=o.morphTargetInfluences; h.morphTargetDictionary=o.morphTargetDictionary; }
        ol.push({h,src:o});
      }
    }
  });
  for(const {h,src} of ol) src.parent.add(h);
  const clip=gltf.animations.find(a=>/Idle/i.test(a.name))||gltf.animations[0];
  const mixer=new THREE.AnimationMixer(root); if(clip) mixer.clipAction(clip).play();
  const byName={}; for(const {h,src} of ol) byName[src.name]=h;
  return {
    root, meshes, mats, mixer, texMode, morphMeshes, outlineU:U, outlines:ol,
    setMorph(n,v){ for(const m of morphMeshes){ const i=m.morphTargetDictionary[n]; if(i!==undefined) m.morphTargetInfluences[i]=v; } },
    setPartVisible(n,vis){ if(meshes[n]) meshes[n].visible=vis; if(byName[n]) byName[n].visible=vis; },
    setOutlinesVisible(vis){ for(const {h,src} of ol) h.visible=vis&&src.visible; },
    setSkinTint(r,g,b){ for(const k of ['Burden_Skin','Burden_Head']) if(mats[k]) mats[k].color.setRGB(r,g,b); },
    setBodyOutline(px,dist,focalPx){ const w=px*dist/focalPx; U.body.value=w; U.head.value=w*0.26; U.beard.value=w*0.45; }
  };
}
