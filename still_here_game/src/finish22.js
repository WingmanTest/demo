import * as T from 'three';
import {surface} from './grain16.js?v=1';
import {flutter} from './wind22.js';

// Tileable pigment/roughness and tangent normal. Built once from the same
// seeded field as player armor, shared by all LODs, mobs and bosses.
let tiles;
function maps(){
  if(tiles)return tiles;
  const grain=surface().image.data, pigment=new Uint8ClampedArray(256*256*4);
  const normal=new Uint8ClampedArray(pigment.length);
  function height(x,y){
    const j=4*((x&255)+256*(y&255));
    return grain[j]+.065*grain[j+1]-.32*grain[j+2];
  }
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const i=4*(x+256*y), broad=grain[i]-128,grainy=grain[i+1]-128;
    const tint=190+.48*broad+.085*grainy-.34*grain[i+2]+.35*grain[i+3];
    pigment[i]=tint; pigment[i+1]=tint-.06*broad; pigment[i+2]=tint-.18*broad;
    pigment[i+3]=128-.64*broad+.28*grainy;
    const u=(height(x-1,y)-height(x+1,y))*.012;
    const v=(height(x,y-1)-height(x,y+1))*.012;
    const k=127/Math.hypot(u,v,1);
    normal[i]=128+u*k;normal[i+1]=128+v*k;normal[i+2]=128+k;normal[i+3]=255;
  }
  function tile(bytes){
    const t=new T.DataTexture(new Uint8Array(bytes.buffer),256,256);
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
    t.needsUpdate=true;return t;
  }
  return tiles={pigment:tile(pigment),normal:tile(normal)};
}

export function finish(m){
  const tex=maps();
  m.flatShading=false;
  if(!m.normalMap){
    m.normalMap=tex.normal;
    m.normalScale.set(.26,.26);
  }
  const old=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-surface22';
  m.onBeforeCompile=sh=>{
    old(sh);
    sh.uniforms.pigment22={value:tex.pigment};
    const vary='varying vec4 coat22; varying vec2 tile22;\n';
    sh.vertexShader=vary+'attribute vec4 _surface;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n coat22=_surface; tile22=uv;');
    sh.fragmentShader=vary+'uniform sampler2D pigment22;\n'+sh.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec4 dye22=texture2D(pigment22,tile22);
        diffuseColor.rgb*=.39+.82*dye22.rgb;
      `)
      .replace('#include <normal_fragment_maps>',`
        vec3 plane22=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
        normal=normalize(mix(normal,plane22,.79*coat22.w));
        #include <normal_fragment_maps>
      `)
      .replace('float edgeInk=',`
        float rough22=clamp(coat22.y+.35*(dye22.a-.5),.15,.98);
        vec3 eye22=normalize(vViewPosition);
        vec3 f022=mix(vec3(.041),sqrt(max(diffuseColor.rgb,vec3(.012))),coat22.x);
        #if NUM_DIR_LIGHTS > 0
          vec3 light22=directionalLights[0].direction;
          float shine22=max(0.,dot(normal,normalize(light22+eye22)));
          float spec22=pow(shine22,mix(108.,5.,rough22))*(1.-rough22);
          outgoingLight+=directionalLights[0].color*f022*spec22*.63;
        #endif
        float grazing22=1.-abs(dot(normal,eye22));
        outgoingLight+=mix(vec3(.022,.032,.043),f022*.39,coat22.x)*grazing22*grazing22;
        outgoingLight+=coat22.z*(.09+diffuseColor.rgb*1.6);
        float edgeInk=`);
  };
  return m;
}

// Missing UVs are generated once in bind space. Never reproject from a pose.
export function coat(g,style){
  const {position:p,color:c,normal:n}=g.attributes;
  const uv=new Float32Array(2*p.count), data=new Uint8ClampedArray(4*p.count);
  const dog=style==='hound'||style==='silt_hound'||style==='mire_stalker';
  const weld=new Map(),links=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    uv[2*i]=dog?z*1.32+x:1.47*x+z;
    uv[2*i+1]=dog?y*3.32+.47*x-z*.34:y*1.51-.53*z;
    let [metal,rough,glow,edge]=style instanceof Array?style:[.02,.88,0,0];
    if(dog){
      const r=c.getX(i),green=c.getY(i),b=c.getZ(i);
      const eye=r>.61&&green>.28&&b<.14;
      const collar=z>.14&&z<.365&&r>green*2.1;
      if(eye){rough=.22;glow=.85}
      else if(collar)rough=.52;
      else if(style!=='hound'){
        const stripe=Math.pow(.5+.5*Math.cos(37*z+15*y+5*Math.sin(8*x)),5);
        const reed=style==='mire_stalker';
        const value=(.28*r+.56*green+.16*b)*(.88+.76*stripe);
        c.setXYZ(i,value*(reed?.85:.73),value*(reed?1.32:1.13),value*(reed?.88:1.28));
        p.setX(i,x*(reed?.86:1.12));
        p.setY(i,y+(reed?.06:-.034)*Math.max(0,y-.5));
      }
      // Preserve UV/paint splits but share the underlying surface normal.
      const id=Math.round(x*10000)+','+Math.round(y*10000)+','+Math.round(z*10000);
      if(!weld.has(id))weld.set(id,new T.Vector3());
      links[i]=weld.get(id);
    }
    data[4*i]=255*metal;data[4*i+1]=255*rough;data[4*i+2]=255*glow;data[4*i+3]=255*edge;
  }
  if(dog){
    g.computeVertexNormals();
    const v=new T.Vector3();
    for(let i=0;i<p.count;i++)links[i].add(v.fromBufferAttribute(n,i));
    for(const sum of weld.values())sum.normalize();
    for(let i=0;i<p.count;i++){
      const w=links[i];if(w.lengthSq()>.1)n.setXYZ(i,w.x,w.y,w.z);
    }
  }
  if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(uv,2));
  if(!g.attributes._surface)g.setAttribute('_surface',new T.BufferAttribute(new Uint8Array(data.buffer),4,true));
}

export function pro(n,gfx){
  const metal=/Hammer|Plate|Armor|Pauldron|Steel|Brass|Buckle|Guard|Cuirass|Gorget|Greave|Kneecop/i.test(n.name);
  const leather=/Boot|Belt|Leather|Glove|Strap/i.test(n.name);
  coat(n.geometry,metal?[.74,.32,0,.27]:[.02,leather?.56:.83,0,0]);
  finish(n.material);
  if(/Flap/.test(n.name))flutter(gfx,n);
}
