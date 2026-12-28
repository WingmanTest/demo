import {finish} from "./finish22.js";
import * as T from 'three';
import {surface} from './grain16.js?v=1';

// Anchor the dry brush marks to the rest mesh, including during an attack.
export function hide(gfx,actor=false) {
  const m=gfx.lambert(0xffffff,{side:T.DoubleSide,vertexColors:true});
  const base=m.onBeforeCompile,grain=surface();
  m.customProgramCacheKey=()=> 'corrick-hide15';
  m.onBeforeCompile=sh=>{
    base(sh);
    sh.uniforms.grain15={value:grain};
    sh.vertexShader='varying vec3 pelt;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\npelt=position;');
    sh.fragmentShader='varying vec3 pelt; uniform sampler2D grain15;\n'+sh.fragmentShader.replace('float edgeInk=',`
      vec2 st=vec2(pelt.z+pelt.x*.73,pelt.y+pelt.x*.47-pelt.z*.31);
      vec4 grain=texture2D(grain15,st*vec2(1.21,3.7));
      float broad=texture2D(grain15,st*.84).r-.50;
      float dull=dot(outgoingLight,vec3(.25,.68,.07));
      outgoingLight=mix(outgoingLight,vec3(dull),.19);
      outgoingLight*=1.18+1.10*(grain.r-.5)+.44*(grain.g-.5)+.57*broad;
      outgoingLight+=vec3(.013,.011,.011)+vec3(.054,.047,.041)*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.)+vec3(.016,.013,.011)*grain.b;
      float glint=smoothstep(.68,.93,vColor.r)*smoothstep(.39,.55,vColor.g)*(1.-smoothstep(.17,.26,vColor.b));
      outgoingLight+=vec3(.97,.38,.086)*glint;
      float edgeInk=`);
  };
  return actor?finish(m):m;
}
