// Still Here creator v2: face paint (our own brows, stubble, scar), eye colour, skin tone and Eryndor star-marks.
import {THREE} from './burden_common_v2.js?v=4b';
const img=src=>new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=src; });

// ---------- skin shader: tone (multiply or night-sky remap) + glowing hereditary marks ----------
const NOISE=String.raw`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;} vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);} vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){ const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
 vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx); vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
 vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy; i=mod289(i);
 vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
 float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx; vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
 vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y); vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
 vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0)); vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
 vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
 vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3))); p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
 vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
 return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3))); }
vec3 hash3(vec3 p){ p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453); }
float marks(vec3 P){
  vec3 p=P*uMk1.x+uMk2.w;
  float cov=uMk2.z>=1.0?1.0:smoothstep(uMk2.z-0.15,uMk2.z+0.15,snoise(P*3.0+uMk2.w*0.37)*0.5+0.5);
  vec3 q=p+uMk1.w*vec3(snoise(p*0.45+11.0),snoise(p*0.45+23.0),snoise(p*0.45+37.0));
  float r1=1.0-abs(snoise(q)); float r2=1.0-abs(snoise(q*2.3+5.0));
  float w=uMk1.y; float l1=smoothstep(1.0-w,1.0-w*0.2,r1); float l2=smoothstep(1.0-w*0.7,1.0-w*0.12,r2)*smoothstep(0.6,0.92,r1);
  float vein=max(l1,l2*0.75)*uMk1.z;
  vec3 c=floor(p*2.6); vec3 f=fract(p*2.6); vec3 hp=hash3(c); float st=step(1.0-uMk2.x,hp.x)*smoothstep(uMk2.y,0.0,length(f-hash3(c+7.0)))*(0.6+0.4*hp.y);
  vec3 vc=floor(p*0.9); vec3 vf=fract(p*0.9); float f1=8.0,f2=8.0;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){ vec3 o=vec3(float(i),float(j),float(k)); vec3 r=o+hash3(vc+o)-vf; float d=dot(r,r); if(d<f1){f2=f1;f1=d;}else if(d<f2){f2=d;} }
  float lat=(1.0-smoothstep(0.0,0.025,sqrt(f2)-sqrt(f1)))*uMk3.x;
  float band=(1.0-smoothstep(0.0,0.05,abs(sin(P.y*uMk3.y*40.0+snoise(P*4.0)*2.2+P.x*8.0))))*uMk3.y*smoothstep(0.35,0.7,snoise(P*2.0+3.0)*0.5+0.5);
  float face=uMk3.z>0.0?mix(1.0,exp(-dot((P-vec3(0.0,1.80,0.12))*vec3(9.0,7.0,5.0),(P-vec3(0.0,1.80,0.12))*vec3(9.0,7.0,5.0))),uMk3.z):1.0;
  return clamp((vein+lat+band)*cov*face+st*uMk3.w,0.0,1.4);
}
`;
export function makeSkinUniforms(){ return { uDesat:{value:0}, uTint:{value:new THREE.Color(1,1,1)}, uMkAmt:{value:0}, uMkCol:{value:new THREE.Color(0.62,0.72,0.95)},
  uMk1:{value:new THREE.Vector4(30,0.08,1,0.6)}, uMk2:{value:new THREE.Vector4(0.25,0.12,1,0)}, uMk3:{value:new THREE.Vector4(0,0,0,1)} }; }
export function patchSkin(mat,U){
  mat.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,U);
    sh.vertexShader='varying vec3 vMkPos;\n'+sh.vertexShader.replace('#include <morphtarget_vertex>','#include <morphtarget_vertex>\nvMkPos=transformed;');
    sh.fragmentShader='varying vec3 vMkPos;\nuniform float uDesat; uniform vec3 uTint; uniform float uMkAmt; uniform vec3 uMkCol; uniform vec4 uMk1,uMk2,uMk3;\n'+NOISE+sh.fragmentShader
      .replace('#include <map_fragment>','#include <map_fragment>\n{ float L=dot(diffuseColor.rgb,vec3(0.3,0.59,0.11)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(L*1.6),uDesat)*uTint; }')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nif(uMkAmt>0.0){ float mk=marks(vMkPos); totalEmissiveRadiance+=uMkCol*mk*uMkAmt; diffuseColor.rgb=mix(diffuseColor.rgb,uMkCol*0.6,clamp(mk,0.0,1.0)*0.12*uMkAmt); }');
  };
  mat.customProgramCacheKey=()=>'skin2'; mat.needsUpdate=true;
}

// ---------- face paint canvas: clean head + our brows + stubble + scar ----------
const BROW={ inner:[0.533,0.203], peak:[0.582,0.188], outer:[0.644,0.211] }; // left brow in UV (right mirrored)
export const BROWS={
 human:[
  {id:'natural',name:'Natural',sub:'Even, lived-in',s:{th:0.0125,arch:-0.003,inn:0,out:0.002,len:1}},
  {id:'heavy',name:'Heavy',sub:'Low and thick',s:{th:0.02,arch:0.003,inn:0.007,out:0.007,len:1.02}},
  {id:'arched',name:'Arched',sub:'High, curious',s:{th:0.0095,arch:-0.014,inn:0.003,out:0.008,len:1}},
  {id:'furrowed',name:'Furrowed',sub:'Hard, angled',s:{th:0.016,arch:-0.001,inn:0.013,out:-0.008,len:1}},
  {id:'thin',name:'Thin',sub:'Sparse line',s:{th:0.0055,arch:-0.004,inn:0.001,out:0.003,len:0.95,a:0.8}},
  {id:'split',name:'Split',sub:'Cut by a scar',s:{th:0.0135,arch:-0.003,inn:0.002,out:0.002,len:1,split:true}},
 ],
 eryndor:[
  {id:'swept',name:'Swept',sub:'Long, rising',s:{th:0.009,arch:-0.006,inn:0.003,out:-0.016,len:1.22}},
  {id:'sharp',name:'Sharp',sub:'Angular peak',s:{th:0.011,arch:-0.013,inn:0.007,out:0.004,len:1.05,sharp:true}},
  {id:'feathered',name:'Feathered',sub:'Wispy tips',s:{th:0.012,arch:-0.004,inn:0.002,out:-0.008,len:1.15,wisp:true}},
  {id:'bold',name:'Bold',sub:'Straight and dark',s:{th:0.017,arch:0.0,inn:0.004,out:0.002,len:1.02}},
  {id:'faint',name:'Faint',sub:'Barely there',s:{th:0.008,arch:-0.004,inn:0.002,out:0.0,len:1,a:0.45}},
  {id:'split',name:'Split',sub:'Broken by a mark',s:{th:0.012,arch:-0.004,inn:0.002,out:-0.004,len:1.08,split:true}},
 ]};
export class FacePaint{
  async init(headMat){ this.mat=headMat; const [clean,stub,scar]=await Promise.all([img('./tex/head_clean.jpg?v=2'),img('./tex/stubble.png?v=2'),img('./tex/scar.png?v=2')]);
    this.clean=clean; this.stub=stub; this.scar=scar; const c=document.createElement('canvas'); c.width=c.height=1024; this.c=c; this.g=c.getContext('2d');
    this.tex=new THREE.CanvasTexture(c); this.tex.flipY=false; this.tex.colorSpace=THREE.SRGBColorSpace; this.tex.anisotropy=8;
    if(headMat.map){ this.tex.wrapS=headMat.map.wrapS; this.tex.wrapT=headMat.map.wrapT; } headMat.map=this.tex; headMat.needsUpdate=true; }
  draw(o){ // o: {brow, browColor, stubble(0..1), scar(bool), eryndor(bool)}
    const g=this.g,S=1024; g.globalAlpha=1; g.globalCompositeOperation='source-over'; g.drawImage(this.clean,0,0,S,S);
    if(o.stubble>0){ g.globalAlpha=o.stubble; g.drawImage(this.stub,0,0,S,S); g.globalAlpha=1; }
    if(o.scar){ g.globalAlpha=0.95; g.drawImage(this.scar,0,0,S,S); g.globalAlpha=1; }
    if(o.brow) for(const side of [1,-1]) this.brow(o.brow,o.browColor||'#2a1d14',side);
    this.tex.needsUpdate=true; }
  brow(st,color,side){ const g=this.g,S=1024; let seed=side>0?11:23; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };
    const mu=u=>side>0?u:1-u; const L=st.len||1;
    const P0=[BROW.inner[0],BROW.inner[1]+(st.inn||0)], P2=[BROW.inner[0]+(BROW.outer[0]-BROW.inner[0])*L,BROW.outer[1]+(st.out||0)], P1=[BROW.peak[0]+(L-1)*0.03,BROW.peak[1]+(st.arch||0)];
    const pt=t=>{ if(st.sharp){ const k=t<0.62?t/0.62:(t-0.62)/0.38; return t<0.62?[P0[0]+(P1[0]+0.008-P0[0])*k,P0[1]+(P1[1]-P0[1])*k]:[P1[0]+0.008+(P2[0]-P1[0]-0.008)*k,P1[1]+(P2[1]-P1[1])*k]; }
      const a=(1-t)*(1-t),b=2*(1-t)*t,c=t*t; return [a*P0[0]+b*P1[0]+c*P2[0],a*P0[1]+b*P1[1]+c*P2[1]]; };
    const thick=t=>st.th*1.5*(t<0.25?0.75+t:1.0)*(1-Math.pow(t,2.2)*0.75);
    g.save(); g.fillStyle=color; g.strokeStyle=color; g.lineCap='round';
    // soft body
    g.globalAlpha=0.72*(st.a||1); g.beginPath(); const top=[],bot=[]; for(let i=0;i<=24;i++){ const t=i/24; const p=pt(t),w=thick(t)*0.5; top.push([mu(p[0])*S,(p[1]-w*0.9)*S]); bot.push([mu(p[0])*S,(p[1]+w*0.7)*S]); }
    g.moveTo(top[0][0],top[0][1]); for(const q of top) g.lineTo(q[0],q[1]); for(const q of bot.reverse()) g.lineTo(q[0],q[1]); g.closePath(); g.filter='blur(2px)'; g.fill(); g.filter='none';
    // hair strokes, growing outward and slightly up
    const n=Math.round(230*(st.th/0.012)); for(let k=0;k<n;k++){ const t=Math.pow(rnd(),0.9); if(st.split&&t>0.5&&t<0.64) continue; const p=pt(t),w=thick(t); const off=(rnd()-0.5)*w*0.9;
      const tq=pt(Math.min(1,t+0.03)); let dx=tq[0]-p[0],dy=tq[1]-p[1]; const dl=Math.hypot(dx,dy)||1; dx/=dl; dy/=dl;
      const ang=(t<0.2?-0.9:-0.25)+(rnd()-0.5)*0.4; const ca=Math.cos(ang),sa=Math.sin(ang); const ex=dx*ca-dy*sa, ey=dx*sa+dy*ca; const len=(0.008+rnd()*0.009)*(st.wisp&&t>0.6?1.8:1);
      const x0=p[0]+(-dy)*off, y0=p[1]+dx*off; g.globalAlpha=(0.55+rnd()*0.4)*(st.a||1); g.lineWidth=2+rnd()*2.2;
      g.beginPath(); g.moveTo(mu(x0)*S,y0*S); g.lineTo(mu(x0+ex*len)*S,(y0+ey*len)*S); g.stroke(); }
    if(st.split){ g.globalAlpha=0.7; g.strokeStyle='#b88378'; g.lineWidth=3; const p=pt(0.57); g.beginPath(); g.moveTo(mu(p[0]-0.01)*S,(p[1]-0.03)*S); g.quadraticCurveTo(mu(p[0])*S,p[1]*S,mu(p[0]+0.006)*S,(p[1]+0.035)*S); g.stroke(); }
    g.restore(); }
}

// ---------- eyes: repaint irises on a copy of the eye texture (+ glow map for Eryndor) ----------
export const EYES={
 human:[ {id:'storm',name:'Storm Grey',c:'#7d8a93'},{id:'hazel',name:'Hazel',c:'#8a6a35'},{id:'brown',name:'Umber',c:'#4a2c18'},{id:'ice',name:'Ice Blue',c:'#7fb2d6'},{id:'moss',name:'Moss',c:'#5d7a3c'},{id:'amber',name:'Amber',c:'#c08a2a'} ],
 eryndor:[ {id:'starwhite',name:'Star White',c:'#f2f4ff',glow:1.6,blank:true},{id:'violet',name:'Violet',c:'#a25cff',glow:1.6},{id:'silver',name:'Silver',c:'#c9d0e0',glow:0.9},
   {id:'dusk',name:'Dusk Violet',c:'#7b4fd0',glow:0.8,blank:true},{id:'frost',name:'Frost',c:'#9fe2ff',glow:1.3},{id:'hollow',name:'Hollow',c:'#ffffff',glow:2.4,blank:true,full:true} ]};
export class EyePaint{
  async init(eyeMat){ this.mat=eyeMat; this.base=await img('./tex/eyes_base.jpg?v=2'); const mk=()=>{ const c=document.createElement('canvas'); c.width=c.height=256; return c; };
    this.c=mk(); this.e=mk(); this.tex=new THREE.CanvasTexture(this.c); this.etex=new THREE.CanvasTexture(this.e);
    for(const t of [this.tex,this.etex]){ t.flipY=false; t.colorSpace=THREE.SRGBColorSpace; }
    eyeMat.map=this.tex; eyeMat.emissiveMap=this.etex; eyeMat.emissive=new THREE.Color(1,1,1); eyeMat.emissiveIntensity=0; eyeMat.needsUpdate=true; }
  draw(o){ const g=this.c.getContext('2d'),e=this.e.getContext('2d'); g.drawImage(this.base,0,0,256,256); e.fillStyle='#000'; e.fillRect(0,0,256,256);
    const C=[[226,104],[226,228]], R=21;
    for(const [x,y] of C) for(const dx of [0,-256]){ const cx=x+dx;
      const gr=g.createRadialGradient(cx,y,R*0.2,cx,y,R); gr.addColorStop(0,o.c); gr.addColorStop(0.55,o.c); gr.addColorStop(0.85,o.c); gr.addColorStop(1,'#0c0a09');
      g.fillStyle=gr; g.beginPath(); g.arc(cx,y,R,0,Math.PI*2); g.fill();
      if(!o.blank){ g.fillStyle='#050404'; g.beginPath(); g.arc(cx,y,R*0.36,0,Math.PI*2); g.fill(); }
      g.fillStyle='rgba(255,255,255,0.55)'; g.beginPath(); g.arc(cx-R*0.3,y-R*0.32,R*0.13,0,Math.PI*2); g.fill();
      if(o.glow){ const eg=e.createRadialGradient(cx,y,0,cx,y,R*(o.full?1.6:1)); eg.addColorStop(0,o.c); eg.addColorStop(o.blank?0.85:0.75,o.c); eg.addColorStop(1,'#000'); e.fillStyle=eg; e.beginPath(); e.arc(cx,y,R*(o.full?1.6:1),0,Math.PI*2); e.fill();
        if(!o.blank){ e.fillStyle='#000'; e.beginPath(); e.arc(cx,y,R*0.36,0,Math.PI*2); e.fill(); } } }
    if(o.full){ g.globalAlpha=0.6; g.fillStyle=o.c; g.fillRect(0,0,256,256); g.globalAlpha=1; }
    this.tex.needsUpdate=true; this.etex.needsUpdate=true; this.mat.emissiveIntensity=o.glow||0; }
}
