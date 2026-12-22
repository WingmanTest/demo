// Five shallow pools. One packed surface, one draw for water and one for the banks.
// No scene copy, framebuffer read or second camera. Positions follow the existing terrain.
import * as T from 'three';
import {rng} from 'sh/util';

const water = `
uniform sampler2D waves, fringe;
uniform vec3 flame, wake;
uniform float seconds, hasWaves;
varying vec3 site;
varying vec2 bank;
void main(){
 vec2 p=site.xz;
 float t=seconds;
 vec3 grit=texture2D(waves,p*.36).rgb;
 float bed=texture2D(waves,p*1.17).b;
 float coarse=texture2D(waves,p*.85).b;
 float silt=texture2D(waves,p*3.8).b;
 float soil=.5+hasWaves*(.48*grit.b+.28*bed+.24*silt-.5);
 float depth=1.-bank.x+(soil-.5)*.28+(coarse-.5)*.10*hasWaves;
 if(depth<-.15)discard;
 vec2 d1=texture2D(waves,p*.33+vec2(.012,-.019)*t).rg-.5;
 vec2 d2=texture2D(waves,mat2(.84,.54,-.54,.84)*p*.49+vec2(-.019,.034)*t).rg-.5;
 vec2 slope=(d1*vec2(.11,.21)+d2*vec2(.08,.10))*hasWaves;
 // Infrequent small expanding rings around isolated drips.
 float f=fract(.195*t+bank.y+dot(floor((p+vec2(1.9))/3.8),vec2(.849,.521)));
 vec2 delta=p-floor((p+vec2(1.9))/3.8)*3.8;
 delta+=vec2(.35,-.25);
 float distanceToDrop=length(delta);
 float wave=distanceToDrop-.85*f+.021*(grit.r-.5);
 float ring=smoothstep(.04,.19,f)*(1.-smoothstep(.37,.94,f))*exp(-abs(wave)*19.)*sin(64.*wave);
 slope+=delta/max(.03,distanceToDrop)*ring*.072;
 // One travelling wake from the last footfall, independent of combat and movement.
 float age=t-wake.z;
 if(age>=0. && age<1.38){
   vec2 off=p-wake.xy;
   float trail=length(off)-.11-.68*age+.013*(grit.b-.5);
   float pulse=sin(47.*trail)*exp(-abs(trail)*11.)*(1.-smoothstep(.22,1.38,age));
   slope+=off/max(.02,length(off))*.137*pulse;
   ring+=.81*pulse;
 }
 vec3 N=normalize(vec3(slope.x,1.,slope.y));
 vec3 V=normalize(cameraPosition-site);
 vec3 R=reflect(-V,N);
 float fresnel=pow(1.-clamp(dot(V,N),.0,1.),3.);
 // Reflect the same painted conifers as the prologue sky, distorted by the wave normals.
 vec4 forest=texture2D(fringe,vec2(fract(.51+R.x*.43+p.x*.028+bank.y),
                       clamp((R.y-.37)*1.33+.13*(grit.b-.5),.002,.998)));
 float shade=1.-forest.a*(1.-.76*forest.r);
 vec3 sky=mix(vec3(.016,.037,.056),vec3(.071,.104,.142),clamp(1.85-1.75*R.y,.0,1.));
 sky*=.12+.88*shade;
 float moon=length(vec2(R.x-.058,R.y-.676)*vec2(1.15,.61));
 float glitter=exp(-14.*moon)*.16+.67*exp(-moon*moon*1750.);
 sky+=vec3(.62,.79,1.)*glitter*(.20+.8*shade);
 vec3 fire=flame-site;
 float flameDot=max(0.,dot(normalize(fire),R));
 sky+=vec3(1.,.48,.16)*(.16*pow(flameDot,16.)+2.7*pow(flameDot,290.))/(1.+dot(fire,fire));
 vec3 sludge=mix(vec3(.005,.004,.003),vec3(.055,.045,.027),soil*soil*1.25);
 vec3 below=mix(sludge,vec3(.002,.011,.010),smoothstep(.0,.46,depth));
 vec3 pool=mix(below,sky,.35+.56*fresnel);
 pool+=vec3(.02,.035,.05)*abs(ring);
 pool*=.46+.54*smoothstep(.0,.21,depth);
 float rim=1.-smoothstep(.0,.014+fwidth(depth),abs(depth-.017));
 pool+=rim*(.011+.068*max(0.,grit.r-.45))*vec3(.65,.86,1.);
 vec3 colour=mix(sludge*(.3+silt),pool,smoothstep(-.012,.002,depth));
 diffuseColor=vec4(colour,smoothstep(-.15,-.045,depth));
`;

function surface(gfx, uniforms){
 const m=gfx.basic(0xffffff,{transparent:true,depthWrite:false});
 const bend=m.onBeforeCompile;
 m.customProgramCacheKey=()=>'verge-pools-1';
 m.onBeforeCompile=sh=>{
   bend(sh);
   Object.assign(sh.uniforms,uniforms);
   sh.vertexShader='varying vec3 site; varying vec2 bank;\n'+sh.vertexShader.replace(
     '#include <begin_vertex>','#include <begin_vertex>\nsite=position;bank=uv;');
   const [decl,code]=water.split('void main(){');
   sh.fragmentShader=decl+sh.fragmentShader.replace('#include <color_fragment>',code);
 };
 return m;
}

export function pools(gfx,level,list){
 if(!list.length)return Promise.resolve(false);
 const time={value:0}, waves={value:null}, ok={value:0};
 const wake={value:new T.Vector3(0,0,-10)};
 const uniforms={wake,waves, hasWaves:ok, seconds:time,fringe:gfx.skyU.forest,flame:{value:gfx.lamp.position}};
 const P=[],U=[],I=[],B=[],C=[],J=[],ranges=[];
 const R=rng(6101), tau=2*Math.PI, y=(x,z)=>level.terrainY(x,z);
 const stone=new T.IcosahedronGeometry(1,0).attributes.position;
 const tint=new T.Color();
 function rock(x,z,r){
   const base=y(x,z)-.037,a=tau*R(),h=r*(.36+.3*R()),w=.6+.34*R();
   tint.setHex([0x48413b,0x534e46,0x3f4342,0x555257][Math.floor(R()*4)]);
   for(let k=0;k<stone.count;k++){
     const u=stone.getX(k)*r, v=stone.getZ(k)*r*w;
     B.push(x+u*Math.cos(a)+v*Math.sin(a),base+h*stone.getY(k),z+v*Math.cos(a)-u*Math.sin(a));
     const light=.53+.38*stone.getY(k);
     C.push(tint.r*light,tint.g*light,tint.b*light);J.push(B.length/3-1);
   }
 }
 function reed(x,z,h){
   const base=y(x,z)-.082,a=tau*R(),w=.009+.016*R(), dx=w*Math.cos(a),dz=w*Math.sin(a);
   const u=(R()-.5)*h*.95,v=(R()-.5)*h*.95;
   const i=B.length/3;
   B.push(x-dx,base,z-dz,x+dx,base,z+dz,x+u*.24-dx*.65,base+h*.6,z+v*.24-dz*.65,
          x+u*.24+dx*.65,base+h*.6,z+v*.24+dz*.65,x+u,base+h,z+v);
   tint.setHex(R()<.3?0x907345:0x59613a);
   for(const f of [.18,.18,.73,.73,1.26])C.push(tint.r*f,tint.g*f,tint.b*f);
   J.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4);
 }
 for(const s of list.sort((a,b)=>a.z-b.z)){
   const start=I.length, j0=J.length, v0=P.length/3, seg=64;
   const a0=R()*tau,c=Math.cos(s.rot||0),q=Math.sin(s.rot||0);
   function point(a,d){
     const radius=d*(.91+.086*Math.sin(3*a+a0)+.059*Math.sin(5*a-2*a0)+.04*Math.cos(8*a+a0)+.021*Math.sin(13*a));
     const u=Math.cos(a)*s.rx*radius,v=Math.sin(a)*s.rz*radius;
     return [s.x+c*u-q*v,s.z+q*u+c*v];
   }
   const seed=R();
   P.push(s.x,y(s.x,s.z)-.022,s.z);U.push(0,seed);
   for(let r=1;r<=6;r++)for(let k=0;k<seg;k++){
     const d=r*.207,[x,z]=point(k*tau/seg,d);
     P.push(x,y(x,z)-.022,z);U.push(d,seed);
     const i=v0+1+(r-1)*seg+k, next=i+1-(k===seg-1?seg:0);
     if(r===1)I.push(v0,next,i);
     else I.push(i-seg,next,i,next-seg,next,i-seg);
   }
   for(let n=0;n<10;n++){
     const a=R()*tau,[x,z]=point(a,.98+R()*.086);
     if(level.distToPath(x,z)<level.pathWidth*.5+.08)continue;
     for(let j=0;j<3;j++)rock(x+(R()-.5)*.43,z+(R()-.5)*.43,.033+R()**2*.146);
     if(n%3!==0)for(let j=0;j<13;j++)reed(x+(R()-.5)*.34,z+(R()-.5)*.34,.17+R()**2*.39);
   }
   ranges.push({z:s.z,start,j0,end:I.length,j1:J.length});
 }
 function batch(name,p,index,channel,data,mat){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));
   g.setAttribute(channel,new T.Float32BufferAttribute(data,channel==='uv'?2:3));
   g.setIndex(index);
   if(channel==='color')g.computeVertexNormals();
   const m=new T.Mesh(g,mat);
   m.name=name;m.frustumCulled=false;gfx.scene.add(m);
   return m;
 }
 const sheet=batch('Prologue water',P,I,'uv',U,surface(gfx,uniforms));
 const bank=batch('Reeds and shingle',B,J,'color',C,gfx.lambert(0xffffff,{vertexColors:true,side:T.DoubleSide}));
 sheet.renderOrder=0;
 const prev=gfx.orchardTick;
 gfx.orchardTick=(t,x,z)=>{
   prev(t,x,z); time.value=t;
   if(t-wake.value.z>.345 && Math.hypot(x-wake.value.x,z-wake.value.y)>.29){
     for(const s of list){
       if(Math.abs(z-s.z)>s.rz+.6)continue;
       if(Math.hypot((x-s.x)/s.rx,(z-s.z)/s.rz)<.94){wake.value.set(x,z,t);break}
     }
   }
   let l,r;
   for(const a of ranges)if(Math.abs(z-a.z)<35){l=l||a;r=a}
   sheet.visible=bank.visible=!!l;
   if(l){sheet.geometry.setDrawRange(l.start,r.end-l.start);bank.geometry.setDrawRange(l.j0,r.j1-l.j0)}
 };
 return new T.TextureLoader().loadAsync('./assets/mire/surface.png').then(tex=>{
   tex.wrapS=tex.wrapT=T.RepeatWrapping;
   waves.value=tex;ok.value=1;return true;
 }).catch(()=>false);
}
