// Vessmoor pines. One seeded mesh per growth habit, shared by all instances.
// UV.x < 0 marks bark and exposed wood. The remaining faces are folded sprays.
import * as T from 'three';
import { loadWorldTextureUniform } from 'sh/world_tex';
import { paint } from './homestead.js?v=23';
import { rng } from 'sh/util';

const {sin,cos,PI}=Math;
const v=(x,y,z)=>new T.Vector3(x,y,z);

// Each twig forks into bundles of needles. A dark spine remains visible
// through gaps in the outer needles even with the low-resolution mip levels.
function sprays(){
  const c=document.createElement('canvas');
  c.width=384;c.height=512;
  const g=c.getContext('2d'), R=rng(14471);
  g.lineCap='round';
  function mark(x,y,u,w,s,f){
    g.strokeStyle='rgb('+f+','+f+','+f+')';
    g.lineWidth=s;
    g.beginPath();g.moveTo(x,y);g.lineTo(u,w);g.stroke();
  }
  for(let i=0;i<30;i++){
    const t=i/30, y=t*432, side=i%2 ? 1 : -1;
    const reach=(.53+.46*R())*(1-t*.78);
    const dx=side*155*reach, dy=49+reach*84;
    mark(192,y,192+dx,y+dy,6-3*t,55);
    for(let j=0;j<11;j++){
      const u=j/11, x=192+dx*u, Y=y+dy*u;
      const d=side*(15+R()*24)*(1-u*.54), h=14+R()*24;
      const col=Math.floor(72+71*u+42*R());
      mark(x,Y,x+d,Y+h,6,col);
      for(let k=0;k<7;k++){
        const p=R(),a=x+d*p,b=Y+h*p;
        mark(a,b,a+side*(R()*24-7),b+R()*24+6,1.5+R()*2.87,col+Math.floor(R()*60));
      }
    }
  }
  for(let i=0;i<12;i++) mark(192,i*40,192,41+i*40,13-i,54+i*4);
  const tex=new T.CanvasTexture(c);
  tex.flipY=false; tex.anisotropy=2;
  return tex;
}

export function pineMaterial(gfx,wind) {
  const m=gfx.lambertFade(0xffffff,{vertexColors:true,side:T.DoubleSide});
  const base=m.onBeforeCompile, needles=sprays();
  const bark=loadWorldTextureUniform('./assets/grove08/wood.jpg',{flipY:false,anisotropy:2});
  m.customProgramCacheKey=()=> 'vessmoor-pine-3';
  m.onBeforeCompile=sh=>{
    base(sh);
    Object.assign(sh.uniforms,{wind,needles:{value:needles},pineBark:bark});
    if(gfx.hearth.moorPolish){
      sh.uniforms.moorWeight=gfx.hearth.moorWeight;
      sh.fragmentShader='uniform float moorWeight;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=mix(outgoingLight,fogColor,moorWeight*airDepth);
        #include <opaque_fragment>`);
    }
    const varying='varying vec2 branchUV; varying vec3 pineP; varying float shadeP, airDepth;\n';
    sh.vertexShader=varying+'uniform float wind;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      branchUV=uv; pineP=position;
      vec2 root=modelMatrix[3].xz;
      #ifdef USE_INSTANCING
        root=instanceMatrix[3].xz;
      #endif
      float seed=fract(dot(root,vec2(.36891,.17261)));
      float sway=sin(wind*1.13+root.x*.47+root.y*.32);
      float h=max(position.y,0.);
      transformed.x+=h*h*(.0068*(seed-.5)+.00064*sway);
      if(uv.x>=0.) {
        float ripple=sin(wind*2.26+position.z*1.65+position.x+h*.55+seed*5.);
        transformed.y+=.048*(sway+.52*ripple)*uv.y*uv.y;
      }
      // Use the same world-space distance as the ground shader. Elevate
      // the veil just above the exposed roots to keep their contact dark.
      float band=smoothstep(9.,23.,length(root-uPlayer));
      airDepth=band*mix(.10,.26,smoothstep(.09,1.67,h))*(1.-.49*smoothstep(2.,7.,h));
      shadeP=.79+.38*seed;
    `);
    sh.fragmentShader=varying+'uniform sampler2D needles,pineBark;\n'+sh.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float leaf=step(0.,branchUV.x);
        float cover=smoothstep(6.2+1.7*leaf,10.55+1.45*leaf,vFadeZ);
        if(cover<1. && fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>cover)discard;
        if(leaf>.5){
          vec4 blade=texture2D(needles,branchUV);
          if(blade.a<.36)discard;
          float reach=smoothstep(.0,.92,branchUV.y);
          float light=.19+blade.r*1.10+reach*.22;
          diffuseColor.rgb*=light*shadeP;
          diffuseColor.rgb+=vec3(.016,.014,.004)*reach*blade.r;
          totalEmissiveRadiance+=diffuseColor.rgb*.10;
        }else if(branchUV.x< -1.5){
          vec2 st=vec2(atan(pineP.x,pineP.z)*.3183,pineP.y*.23);
          float furrow=textureGrad(pineBark,vec2(.508,.008)+.484*fract(st),.484*dFdx(st),.484*dFdy(st)).r;
          float moss=(1.-smoothstep(.29,2.,pineP.y))*smoothstep(.31,.52,furrow+.087*sin(st.x*20.));
          diffuseColor.rgb*=clamp(.93+(furrow-.34)*4.8,.23,1.95);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.046,.060,.020),moss*.86);
          diffuseColor.rgb*=mix(.37,1.,smoothstep(-.04,.9,pineP.y));
        }`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        if(branchUV.x>=0.)normal=normalize(normal+mat3(viewMatrix)*vec3(0.,1.31,0.));`)
      .replace('#include <fog_fragment>',`#include <fog_fragment>
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.42*smoothstep(16.,43.,vFadeZ));`);
  };
  return m;
}

const habits=[
  // height, radius, first living limbs, sweep, number of boughs, palette
  [10.9,2.75,.24,.36,52,[0x274134,0x314e44,0x435948,0x435744]],
  [8.85,3.06,.29,.51,44,[0x293c35,0x3d5036,0x50603e,0x637049]],
  [9.6,2.45,.42,1.26,36,[0x364438,0x434b32,0x6b572f,0x905632]],
  [11.5,2.25,.34,-.69,47,[0x203937,0x2c4a43,0x35564f,0x415646]],
  [8.2,2.76,.46,-1.04,31,[0x353f32,0x414c39,0x626239,0x71623e]],
  [5.7,1.4,0,.52,0,[]],
  [7.6,1.7,0,-.91,0,[]],
];
export function habit(x,z,finish) {
  const h=Math.sin(x*7.131+z*3.241)*23117.23;
  const q=h-Math.floor(h);
  if(finish && q<.092)return q<.05?5:6;
  return q<.28?0:q<.54?1:q<.67?2:q<.92?3:4;
}

export function pine(gfx,mat,kind,distant=false){
  const [height,radius,skirt,sweep,count,colors]=habits[kind], R=rng(14114+kind*73);
  const p=paint(gfx), uv=[];
  const line=(a,b,r,t,c=0x47342c,sides=5)=>p.beam(a.toArray(),b.toArray(),r,t,c,sides);
  const mark=(n)=>{while(uv.length<2*p.count())uv.push(n,0)};
  const spine=t=>v(sweep*t*t+.062*sin(t*10),height*t,.135*sin(t*9)*t);
  const sections=6;
  for(let i=0;i<sections;i++){
    const a=i/sections,b=(i+1)/sections;
    line(spine(i?a:-.06),spine(b),.29*(1-a)+.015,kind>=5 ? .245*(1-b)+.073 : .29*(1-b)+.01,0x574135,distant?5:8);
  }
  if(!distant){
    for(let i=0;i<6;i++){
      const a=i*2.399,dx=cos(a),dz=sin(a);
      const joint=v(dx*.42,.119,dz*.42);
      const r=.83+.19*sin(2*i+kind);
      line(v(dx*.12,.66+.11*cos(i),dz*.12),joint,.177,.103,0x47332c,4);
      line(joint,v(dx*r,-.17,dz*r),.102,.013,0x49382a,4);
    }
    for(let i=0;i<5;i++){
      const a=i*2.4+kind, x=cos(a),z=sin(a);
      const at=spine(.16+.031*i),end=at.clone().add(v(.58*x,.05+i*.064,.58*z));
      line(at,end,.082,.032,0x412c21,4);
      line(end,end.clone().add(v(.029*x,.017,.029*z)),.034,.026,0xbc925f,4);
    }
  }
  if(kind>=5){
    // Keep the old trunk centres and collision. The crown has splintered
    // off, leaving an uneven sapwood break and a few crooked limbs.
    const cap=spine(1);
    for(let i=0;i<5;i++){
      const a=i*2.4, p=spine(.898).add(v(.04*cos(a),0,.04*sin(a)));
      line(p,cap.clone().add(v(cos(a)*.089,R()*.42,sin(a)*.089)),.065,.004,0x876241,4);
    }
    for(let j=0;j<(kind===5?5:7);j++){
      const a=j*2.4+kind,dx=cos(a),dz=sin(a), reach=radius*(.66+R()*.46);
      const base=spine(.28+j*.098);
      const elbow=base.clone().add(v(dx*reach*.56,.12+R()*.62,dz*reach*.56));
      const end=elbow.clone().add(v((dx-.44*dz)*reach*.58,.30+R()*.88,(dz+.44*dx)*reach*.58));
      line(base,elbow,.113,.069,0x48342d,5);
      line(elbow,end,.071,.023,0x362826,4);
      if(!distant){
        line(end,end.clone().add(v(dx*.27,.39,dz*.27)),.031,.006,0x382724,4);
        line(elbow,elbow.clone().add(v(dx*.58,.07,dz*.58)),.05,.01,0x533c2a,4);
      }
    }
  }
  if(!distant && gfx.hearth.moorPolish){
    for(let i=0;i<3;i++){
      const a=kind+i*2.14, dx=cos(a),dz=sin(a);
      const root=v(.61*dx,.068,.61*dz);
      line(v(.124*dx,.47,.124*dz),root,.148,.087,0x503726,5);
      const toe=v(1.01*dx-.27*dz,.045,1.01*dz+.27*dx);
      line(root,toe,.088,.049,0x513826,4);
      line(toe,v(dx*1.39,-.139,dz*1.39),.05,.007,0x533d29,4);
      line(root,v(dx*.98+.33*dz,-.12,dz*.98-.33*dx),.053,.006,0x493124,4);
    }
  }
  mark(-2);
  // Fold each spray about its axis, drooping at the sides and rising at
  // the tip. The offshoots leave visible gaps between the whorls.
  function spray(start,end,wide,sag,c) {
    const diff=end.clone().sub(start);
    const across=v(-diff.z,0,diff.x).normalize().multiplyScalar(wide);
    const mid=start.clone().lerp(end,.54).add(v(0,-sag,0));
    const tri=(a,b,d,u,f,w)=>{p.tri(a.toArray(),b.toArray(),d.toArray(),c);uv.push(...u,...f,...w)};
    if(distant && gfx.hearth.moorPolish){
      // Same centre line and outline, four faces per far branch.
      const left=mid.clone().addScaledVector(across,-1);
      const right=mid.clone().add(across);
      left.y-=wide*.43;right.y-=wide*.43;
      tri(start,left,mid,[.5,0],[0,.54],[.5,.54]);
      tri(start,mid,right,[.5,0],[.5,.54],[1,.54]);
      tri(left,end,mid,[0,.54],[.5,1],[.5,.54]);
      tri(mid,end,right,[.5,.54],[.5,1],[1,.54]);
      return;
    }
    for(const side of [-1,1]){
      const U=(side+1)*.5;
      const a=start.clone().addScaledVector(across,side*.27);
      const b=mid.clone().addScaledVector(across,side).add(v(0,-wide*.43,0));
      const d=end.clone().addScaledVector(across,side*.36);
      tri(start,a,b,[.5,0],[U,0],[U,.54]);
      tri(start,b,mid,[.5,0],[U,.54],[.5,.54]);
      tri(mid,b,d,[.5,.54],[U,.54],[U,1]);
      tri(mid,d,end,[.5,.54],[U,1],[.5,1]);
    }
  }
  for(let i=0;i<count;i++){
    const t=(i+R()*.67)/count, a=i*2.39996+R()*.70, dx=cos(a),dz=sin(a);
    const r=radius*(.16+.92*(1-Math.pow(t,1.53)))*(.62+.50*R());
    const base=spine(skirt+t*(.993-skirt));
    const joint=base.clone().add(v(dx*r*.41,-r*(.08+.19*R()),dz*r*.41));
    const end=base.clone().add(v(dx*r+.25*sweep*(1-t),r*(t*.52-.27+R()*.26),dz*r));
    const tint=colors[Math.min(3,Math.floor(R()*2.7+t*1.22))];
    if(!distant && i%3===0 && t<.80) {
      line(base,joint,.082*(1-t)+.022,.028,0x44342b,4);
      line(joint,end,.03,.009,0x4c3b2c,3);
      mark(-1);
    }
    spray(base,end,.35*r+.14,r*.15,tint);
    if(!distant && t<.78 && i%4!==1) {
      for(const side of [-1,1]){
        const outer=joint.clone().add(v((dx*.45-dz*.33*side)*r,.03+r*(t*.26-.23), (dz*.45+dx*.33*side)*r));
        spray(joint,outer,.195*r+.08,.10*r,colors[side<0?1:2]);
      }
    }
  }
  const geo=p.mesh(mat).geometry;
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(!distant)geo.userData.farPine=pine(gfx,mat,kind,true);
  return geo;
}
