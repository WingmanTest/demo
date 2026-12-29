import {moorVista} from "./moorVista.js?v=1";
import {GrassHorizon,grassBatch,grassFade} from './grassHorizon.js?v=1';
// Southern Vessmoor. All detail is cosmetic and follows the rendered height field.
import {edges} from './verges.js?v=2grass';
import {moorAir} from './moorAir.js?v=1';
import * as T from 'three';
import { HearthShade } from './hearthShade.js?v=1';
import { trail, halfWidth } from './land10.js?v=10grass';
import { verge, reserved } from './lanes11.js?v=1';

const { sin, cos, abs, min, max, round, floor, imul } = Math;
const mix = T.MathUtils.lerp;
const ink = new T.Color();
const tint = (color, hex, k) => color.lerp(ink.setHex(hex), k);

// One local, linear mask. R = cast shade, G = lantern bounce, B = contact.
// Sampling stays on a fixed world grid when the centre moves. Each channel
// uses its strongest contributor, so dense copses don't go completely black.
function shadowField(finish) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 384;
  const ctx = canvas.getContext('2d', {alpha:false});
  const texture = new T.CanvasTexture(canvas);
  texture.generateMipmaps = texture.flipY = false;
  texture.minFilter = texture.magFilter = T.LinearFilter;
  const stamps = ['#ff0000','#00ff00','#0000ff'].map(col => {
    const stamp = document.createElement('canvas');
    stamp.width = stamp.height = 64;
    const c = stamp.getContext('2d');
    const g = c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,col);
    g.addColorStop(.41,col+'c0');
    g.addColorStop(1,col+'00');
    c.fillStyle=g;
    c.fillRect(0,0,64,64);
    return stamp;
  });
  const centre = new T.Vector2(Infinity, Infinity);
  let lastX, lastZ, count;
  function update(px,pz,sun,chunks,pitch,roots,revision) {
    const cx=round(px/6)*6, cz=round(pz/6)*6;
    const sx=-sun.x/max(7,sun.y), sz=-sun.z/max(7,sun.y);
    let size=revision;
    for(const ch of chunks.values()) size+=ch.group.children.length;
    if(centre.x===cx && centre.y===cz && size===count &&
       abs(lastX-sx)<.022 && abs(lastZ-sz)<.022) return;
    lastX=sx; lastZ=sz; count=size;
    centre.set(cx,cz);
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
    ctx.fillStyle='black';
    ctx.fillRect(0,0,384,384);
    ctx.globalCompositeOperation='lighten';
    const angle=Math.atan2(sz,sx), scale=Math.hypot(sx,sz);
    function dab(i,x,z,w,d,r=0,opacity=1) {
      ctx.setTransform(8*cos(r),8*sin(r),-8*sin(r),8*cos(r),192+(x-cx)*8,192+(z-cz)*8);
      ctx.globalAlpha=opacity;
      ctx.drawImage(stamps[i],-w,-d,2*w,2*d);
    }
    function shade(x,z,r,h) {
      dab(2,x,z,r,r*.90);
      dab(0,x+sx*h*.48,z+sz*h*.48,h*scale*.68+r,r,angle,.86);
    }
    function house(o){
      const tall=o.name.startsWith('parish_inn'),w=tall?2.55:2.225,d=tall?2.30:1.95;
      const r=o.rotation.y, c=cos(r),s=sin(r),a=o.scale.x;
      function pool(u,v,side){
        const x=o.position.x+(u*c+v*s)*a,z=o.position.z+(v*c-u*s)*a;
        const yaw=side-r;
        // Two soft lobes leave the faint shadow of the central mullion.
        dab(1,x,z,1.44*a,1.74*a,yaw,.34);
        for(const dir of [-1,1]){
          const dx=dir*.31*a;
          dab(1,x+dx*cos(yaw),z+dx*sin(yaw),.39*a,1.22*a,yaw,.62);
        }
      }
      for(const dir of [-1,1]){
        pool(dir*.62*w,d+.99,0);
        for(const t of [-1,1])pool(dir*(w+.99),t*.49*d,Math.PI*.5);
        dab(2,o.position.x+dir*c*w*a,o.position.z-dir*s*w*a,.79*a,(d+.7)*a,-r);
        dab(2,o.position.x+dir*s*d*a,o.position.z+dir*c*d*a,(w+.7)*a,.79*a,-r);
      }
    }
    function pine(x,z,h) {
      if(abs(cx-x)>39||abs(cz-z)>39) return;
      shade(x,z,min(1.16,h*.22),h*.5);
      const w=min(2.7,h*.29);
      for(let i=0;i<7;i++){
        const u=.28+.085*i, radius=w*(1.14-.10*i);
        const bx=x+sx*h*u, bz=z+sz*h*u;
        dab(0,bx,bz,radius,radius*.83,angle,.83);
        dab(0,bx,bz,radius*1.38,radius*.43,i*2.4+x,.76);
      }
    }
    for(const ch of chunks.values()){
      if(abs(ch.cx*pitch-cx)>pitch*.5+42 || abs(ch.cz*pitch-cz)>pitch*.5+42) continue;
      for(const part of ch.forest||[]){
        const m=part.matrixWorld.elements;
        pine(m[12],m[14],part.bounds.max.y-part.bounds.min.y);
      }
      for(const obj of ch.group.children){
        const {x,z}=obj.position, n=obj.name;
        if(abs(cx-x)>39 || abs(cz-z)>39) continue;
        if(/^(tree_|parish_fir)/.test(n)) pine(x,z,8*obj.scale.x);
        else if(/^parish_(house|inn|forge|mill)/.test(n)){
          shade(x,z,4.1,5.6);
          if(finish && /^parish_(inn|house)/.test(n))house(obj);
        }
        else if(/^parish_lamp/.test(n)) shade(x,z,.38,2.5);
        else if(/^parish_rail/.test(n)) dab(2,x,z,1.65,.33,-obj.rotation.y);
        else if(/^parish_/.test(n)) shade(x,z,n.includes('stall')?1.9:1.06,1.35);
        else if(/^(rock_|ph_moss|climbable_|ruin_|poi_)/.test(n)) shade(x,z,2.5,2.6);
      }
      for(const [x,,z] of ch.lights||[]) dab(1,x,z,2.8,2.8);
      for(const [x,z,w,d,a,glow,h] of ch.traces||[]){
        dab(glow?1:2,x,z,w,d,a,glow||.85);
        if(!finish || glow) continue;
        // Overlapping shadows are combined by maximum, even on top of other scenery.
        const reach=h??min(1.5,max(w,d)*.82);
        dab(2,x,z,w*.67,d*.67,a,.99);
        for(let j=1;j<=3;j++)dab(0,x+sx*reach*j*.27,z+sz*reach*j*.27,w,d,a,.82-.08*j);
      }
    }
    for(let n=0;n<roots.length;n+=3){
      const x=roots[n], z=roots[n+1], r=roots[n+2];
      if(abs(x-cx)<20 && abs(z-cz)<20) dab(2,x,z,r,r*.84,0,.77);
    }
    ctx.resetTransform();
    texture.needsUpdate=true;
  }
  return { texture, centre, update };
}

// Two ranges recede behind the existing far pines. Work in the sky's own
// angular coordinates so the whole skyline follows camera pitch and zoom.
function ridges(mat, weight) {
  mat.uniforms.moorHaze=weight;
  mat.fragmentShader=mat.fragmentShader.replace('void main(){',`
    uniform float moorHaze;
    float crag(float u) {
      float t=fract(u);
      return mix(h31(vec3(floor(u),1.,27.)),h31(vec3(floor(u)+1.,1.,27.)),t)-.5;
    }
    void main(){
  `).replace('vec2 uv=vec2(.5+d.x',`
    if(moorHaze>0. && y>uY0-.044){
      float x=d.x;
      float h=y-uY0;
      float bank=crag(x*13.+1.7)+.4*crag(57.*x)+.21*crag(123.*x)+.09*crag(310.*x);
      float folds=crag(94.*x-55.*h)+.53*crag(226.*x-129.*h);
      float crest=.097+.028*cos(x*24.+.4)+.061*bank;
      float low=.052+.026*sin(27.*x-.2)+.038*crag(30.*x)+.009*crag(x*230.);
      vec3 air=mix(uHor,col,.54);
      vec3 light=air*(.47+.12*folds)*vec3(.81,.92,1.);
      light=mix(light,air*.65,smoothstep(.008,.059,crest-h));
      vec3 ridge=mix(light,air*vec3(.29,.36,.44),1.-smoothstep(low-.001,low+.001,h));
      ridge=mix(air*.52,ridge,smoothstep(.002,.087,h));
      col=mix(col,ridge,moorHaze*(1.-smoothstep(crest-.001,crest+.001,h))*
         smoothstep(-.044,-.015,h));
    }
    vec2 uv=vec2(.5+d.x`);
}

export class Vessmoor {
  constructor(gfx,height,pitch) {
    this.gfx=gfx;
    this.pitch=pitch;

    this.uniforms={
      shadeMap:{value:null}, shadeCentre:{value:null},
      daylight:{value:1}, moorWeight:{value:0}
    };
    ridges(gfx.skyMaterial, this.uniforms.moorWeight);
    this.vista=moorVista(gfx,this.uniforms.moorWeight);
    this.height=height;
    if(new URLSearchParams(location.search).get('hearth')!=='0') {
      this.sunMap=new HearthShade(gfx);
      const options=new URLSearchParams(location.search);
      this.finish=options.get('woodland')!=='0' && options.get('polish')!=='0';
      if(this.finish)this.uniforms.moorPolish={value:1};
      gfx.hearth={...this.uniforms,...this.sunMap.uniforms};
    }
    this.shade=shadowField(this.finish);
    this.uniforms.shadeMap.value=this.shade.texture;
    this.uniforms.shadeCentre.value=this.shade.centre;
  }
  update(dt,x,z,zone,chunks,cycle,sight) {
    const g=this.gfx, u=this.uniforms;
    // Grade the walkable southwest fringe as Orlain without changing any zone boundaries.
    const border=Math.max(min(zone.hw-abs(x-zone.cx),zone.hd-abs(z-zone.cz)),
      min(x+2520,-x-930,z-915,2200-z));
    const k=u.moorWeight.value=zone.id==='Z1'?T.MathUtils.smoothstep(border,0,19):0;
    this.vista(dt,x,z);
    if(this.detail) this.detail.mesh.visible=k>0;
    if(this.air)this.air.mesh.visible=k>0;
    if(!k) {
      this.horizon?.tiles.clear();
      this.horizon=null;
      if(this.sunMap) { this.sunMap.uniforms.hearthActive.value=0; this.sunMap.lastX=Infinity; }
      return;
    }
    const day=u.daylight.value=1-(g.torchFactor??0);
    const key=g.lights.moon, fill=g.lights.front, sky=g.skyU, fog=g.scene.fog;
    // DayNightCycle restores the ungraded keyframe values before every update.
    if(cycle?.enabled){
      tint(sky.uHor.value,0x353857,k*.38*(1-day));
      tint(sky.uHor.value,0x5f7484,k*.92*day);
      tint(sky.uZen.value,0x384460,k*.89*day);
      tint(fog.color,0x4d6176,k*.95*day);
      fog.near=mix(fog.near,12.5,k);
      fog.far=mix(fog.far,45+8*day,k);
      sky.uHorizonGlow.value*=1-.58*k;
      g.renderer.setClearColor(fog.color,1);
      tint(key.color,0xffdda5,k*.48*day);
      key.intensity*=1+.19*k;
      fill.intensity*=1+.13*k;
      tint(fill.color,0xa1bde4,k*.40);
      g.lights.hemi.intensity*=1+.11*k;
      tint(g.lights.hemi.groundColor,0x796258,k*.56);
    }

    if(this.finish){
      this.air??=moorAir(g,this.height,u);
      this.air.update(dt,x,z);
    }
    this.detail??=understory(g,this.height,u);
    if(this.finish){
      this.horizon??=new GrassHorizon(this.height);
      this.horizon.update(x,z,sight);
    }
    this.detail.update(dt,x,z,zone,chunks,this.pitch,this.horizon,sight);
    this.shade.update(x,z,key.position,chunks,this.pitch,this.detail.roots,this.detail.revision);
    this.sunMap?.update(x,z,chunks,this.height,this.pitch);
  }
}

// A single mesh for small silhouettes. World-cell seeds are independent of
// game RNG. Cell turnover occurs outside the visible ring in every direction.
function understory(g,height,u) {
  const geo=new T.BufferGeometry(), limit=(u.moorPolish?3200:27500)*9;
  const xyz=new Float32Array(limit), rgb=new Uint8Array(limit);
  const pos=new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage);
  const col=new T.BufferAttribute(rgb,3,true).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',pos);
  geo.setAttribute('color',col);
  const mat=g.basic(0xffffff,{vertexColors:true,side:T.DoubleSide});
  const bend=mat.onBeforeCompile, clock={value:0};
  mat.customProgramCacheKey=()=> u.moorPolish?'vessmoor-horizon':'vessmoor-verge-1';
  mat.onBeforeCompile=(sh,r)=>{
    bend(sh,r);
    Object.assign(sh.uniforms,u,{gustTime:clock});
    sh.vertexShader=`
      uniform float gustTime, daylight, moorWeight;
      uniform sampler2D shadeMap;
      uniform vec2 shadeCentre;
    `+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float dist=distance(position.xz,uPlayer);
      float fade=moorWeight*(1.-${u.moorPolish?grassFade:'smoothstep(9.,15.,dist)'});
      transformed.y-=(1.-fade)*1.28;
      float gust=sin(dot(position.xz,vec2(.51,.83))+gustTime*1.55);
      transformed.x+=.062*gust*min(1.,vColor.g*3.)*step(vColor.b,vColor.g);
      vec3 shade=texture2D(shadeMap,.5+(position.xz-shadeCentre)/48.).rgb;
      ${u.moorPolish?'shade*=1.-smoothstep(15.,20.,dist);':''}
      vec3 ambient=mix(vec3(.29,.40,.66),vec3(.96,.95,.89),daylight);
      vColor*=ambient*(1.-.5*shade.r-.23*shade.b)+vec3(1.45,.66,.11)*shade.g;
    `);
  };
  const mesh=new T.Mesh(geo,mat);
  mesh.name='Vessmoor groundcover';
  mesh.frustumCulled=false;
  g.scene.add(mesh);
  let roots=[];
  let lastX,lastZ,n,seed;
  const rand=()=>((seed=imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  function vertex(x,y,z,c,f) {
    xyz[n]=x; xyz[n+1]=y; xyz[n+2]=z;
    rgb[n++]=min(255,(c>>16)*f);
    rgb[n++]=min(255,((c>>8)&255)*f);
    rgb[n++]=min(255,(c&255)*f);
  }
  function leaf(x,y,z,a,w,h,d,c,tip) {
    const dx=cos(a), dz=sin(a);
    const X=x+dx*d*.46,Z=z+dz*d*.46,Y=y+h*.69;
    vertex(x,y,z,c,.08);
    vertex(X-dz*w,Y,Z+dx*w,c,.42);
    vertex(X+dz*w,Y,Z-dx*w,c,.68);
    vertex(X-dz*w,Y,Z+dx*w,c,.42);
    vertex(x+dx*d,y+h,z+dz*d,c,tip);
    vertex(X+dz*w,Y,Z-dx*w,c,.68);
  }
  function shale(x,y,z,s){
    const c=rand()<.5?0x191d24:0x2c2520;
    const h=s*(.30+.46*rand()), a=rand()*6;
    for(let i=0;i<5;i++){
      const p=a+i*1.257,q=p+1.257,f=.38+.3*cos(p);
      vertex(x+s*cos(p),y-.07,z+.75*s*sin(p),c,.21);
      vertex(x+s*cos(q),y-.07,z+.75*s*sin(q),c,.28);
      vertex(x+s*.32,y+h,z-.21*s,c,.72+f);
    }
  }
  function plant(x,y,z,s,type) {
    const start=rand()*6.28;
    const color=[0x313618,0x14251a,0x592811,0x41471e,0x5e431d][type];
    const blades=type===4?11:9;
    for(let i=0;i<blades;i++){
      const a=start+i*2.4,h=s*(.38+rand()*.65);
      const d=s*(.23+rand()*.71);
      const c=rand()<.29?0x41451a:color;
      leaf(x,y,z,a,s*(type===4 ? .039 : .057),h,d,c,.61+rand()*.77);
    }
    if(type!==4 && type!==3) return;
    for(let i=0;i<3;i++){
      const a=start+i*2.4, h=s*(.87+rand()*.67), d=(rand()-.5)*s;
      const X=x+cos(a)*d, Z=z+sin(a)*d;
      const c=type===4?0xb57524:0xad866c;
      vertex(x-.012,y,z-.008,0x36341a,.19);
      vertex(x+.012,y,z+.008,0x36341a,.29);
      vertex(X,y+h+.035,Z,0x655525,.91);
      leaf(X,y+h-.025,Z,a,s*.042,s*.26,s*.082,c,1.15);
    }
  }
  // Three-colour folded leaves, tiny umbels and fragments of fallen wood.
  // All share the grass draw. The dark purple-brown wood is excluded from
  // the green-channel grass sway in the vertex shader.
  function rosette(x,z,s){
    const y=height(x,z)-.024, a=rand()*6;
    for(let i=0;i<10;i++){
      const r=a+i*2.399,d=s*(.39+rand()*.52),h=s*(.2+.58*rand());
      leaf(x,y,z,r,d*.162,h,d,i%3===0?0x313e17:0x152b14,.72+rand()*.44);
    }
    roots.push(x,z,s*.96);
  }
  function flowers(x,z,s){
    const tint=rand()<.36?0xa56850:rand()<.43?0xc6ac6a:0xb7b091;
    for(let j=0;j<6;j++){
      const u=x+s*(rand()-.5),v=z+s*(rand()-.5), y=height(u,v);
      const h=s*(.44+.58*rand()),r=.029+s*.038;
      const X=u+.08*sin(j*4.),Z=v+.08*cos(j*4.);
      vertex(u-.012,y-.034,v-.008,0x21291a,.48);
      vertex(u+.012,y-.034,v+.008,0x21291a,.48);
      vertex(X,y+h+.015,Z,0x4c5824,1.);
      for(let i=0;i<5;i++){
        const a=i*1.257+j;
        vertex(X,y+h,Z,0x968432,.92);
        for(const b of [a-.48,a+.48])
          vertex(X+r*sin(b),y+h+.027+rand()*.024,Z+r*cos(b),tint,1.31);
      }
    }
  }
  function branch(x,z,a){
    function wood(x,z,u,v,r,t){
      const yaw=Math.atan2(v-z,u-x);
      const c=cos(yaw),s=sin(yaw),y=height(x,z)+r*.55,h=height(u,v)+t*.60;
      const point=(j,top,col,f)=>{
        const p=j*1.257,rad=top?t:r;
        vertex((top?u:x)-rad*s*cos(p),(top?h:y)+rad*sin(p),(top?v:z)+rad*c*cos(p),col,f);
      };
      for(let j=0;j<5;j++){
        const col=j===0?0x382429:0x26191b, f=.46+.44*sin((j+.5)*1.257);
        point(j,0,col,f);point(j+1,0,col,f);point(j,1,col,f);
        point(j,1,col,f);point(j+1,0,col,f);point(j+1,1,col,f);
        vertex(x,y,z,0x63494b,.94);point(j,0,0x63494b,.73);point(j+1,0,0x63494b,.71);
      }
      roots.push(x,z,r*2.8,(x+u)/2,(z+v)/2,r*2.5,u,v,t*2.5);
    }
    const X=x+.73*cos(a),Z=z+.73*sin(a);
    wood(x,z,X,Z,.096,.057);
    wood(X,Z,X+.79*cos(a+.31),Z+.79*sin(a+.31),.065,.021);
    wood(X,Z,X+.56*cos(a-.83),Z+.56*sin(a-.83),.041,.012);
    rosette(x-.04,z+.11,.24);
  }
  function fringe(list,zone){
    for(const [x,z,kind] of list){
      const [d,fade]=trail(x,z,zone);
      if((fade>.2 && abs(d)<halfWidth(zone))||verge(x,z,zone)<0)continue;
      seed=imul(round(x*33),176671)^imul(round(z*33),144269);
      if(rand()<.22 || n>limit-1400)continue;
      const s=.24+.29*rand();
      roots.push(x,z,s*1.84);
      rosette(x,z,s);
      if(rand()<.25)flowers(x,z,s*.93);
      if(kind>0){
        const a=x+.31*rand()-.15,b=z+.31*rand()-.15;
        shale(a,height(a,b),b,.085+.15*rand());
        plant(a,height(a,b)-.016,b,s*1.16,1);
      }
    }
  }
  function cell(i,j,zone){
      seed=imul(i,6830623)^imul(j,19349663)^0x71a3fe;
      const px=i+rand(),pz=j+rand();
      if(abs(px+635.97)<3.3 && abs(pz-1154.37)<2.8) return;
      const [offset,fade]=trail(px,pz,zone);
      const edge=min(fade>.2?abs(offset)-halfWidth(zone):99,verge(px,pz,zone));
      const wave=.5+.28*sin(px*.81+pz*.45)+.22*cos(pz*1.81-px*.66);
      const town=reserved(px,pz);
      if(n>limit-520) return;
      if(edge<.16){
        if(edge<-.92 || rand()>.64) return;
        for(let f=0;f<4;f++){
          const u=px+(rand()-.5)*.56,v=pz+(rand()-.5)*.56;
          leaf(u,height(u,v)+.014,v,rand()*6.28,.019+rand()*.026,.025,.082+rand()*.13,rand()<.5?0x7f390e:0x623c15,.92);
        }
        return;
      }
      const vergePlant=edge<1.04;
      if(rand()>(vergePlant ? .89 : .13+wave*wave*1.02)) return;
      const y=height(px,pz);
      if(rand()<(vergePlant ? .23 : .11)){
        const s=(.08+.24*rand())*(town ? .76 : 1);
        roots.push(px+s*.16,pz,s*1.65);
        shale(px,y,pz,s);
        shale(px+s,y,pz-.61*s,s*.58);
        return;
      }
      const copper=sin(px*.32-pz*.42)+cos(pz*.73);
      const harvest=abs(px+420)<70 && abs(pz-1280)<65;
      const type=harvest && rand()<.67 ? 4 :
        rand()<.15 ? 3 : rand()<.30 ? 4 : copper>1.08 ? 2 : wave>.70 ? 1 : 0;
      const s=(.17+.35*rand()+.19*wave)*(town ? .63 : vergePlant ? .81 : 1);
      roots.push(px,pz,s*.78);
      plant(px,y-.036,pz,s,type);
      if(u.moorPolish && n<limit-1500){
        const meadow=sin(px*.96+pz*.51)+cos(pz*.63-.48*px);
        if(meadow>1.28 && !town){
          flowers(px,pz,.42+.19*rand());
          rosette(px+.24,pz-.09,.33);
        }else if(!town && edge>1.33 && rand()<.064 && !harvest){
          branch(px,pz,rand()*6.28);
        }else if(wave>.59 && rand()<.48)rosette(px-.23,pz,.29+rand()*.34);
      }
      if(!town && !vergePlant && wave>.55 && n<limit-420){
        const a=px+.32,b=pz-.18;
        plant(a,height(a,b)-.026,b,s*.60,type===4 ? 4 : 1);
      }
    }
  const batch=grassBatch(mesh);
  let population=-1,revision=0,priorField,priorRevision;
  function update(dt,x,z,zone,chunks,pitch,field,sight) {
    clock.value+=dt;
    if(field){
      let total=0;
      for(const ch of chunks.values())total+=ch.group.children.length;
      const changed=priorField!==field||priorRevision!==field.revision||total!==population;
      if(changed){
        priorField=field;priorRevision=field.revision;population=total;
        for(const p of field.tiles.values()){
          p.oldBorder=p.border;
          p.border=null;
        }
        for(const q of edges(chunks,field.x,field.z,height,pitch,51)){
          const tile=field.tileAt(q[0],q[1]);
          if(tile)(tile.border??=[]).push(q);
        }
        // Static props can arrive after a tile first becomes visible.
        for(const p of field.tiles.values()){
          if(p.trim && (p.border?.length!==p.oldBorder?.length ||
              p.border?.some((q,j)=>q!==p.oldBorder[j]))){
            p.trim=null;
            p.trimContacts=null;
          }
          p.oldBorder=null;
        }
        roots=[];revision++;
      }
      const contacts=roots;
      for(const p of field.tiles.values()){
        if(!p.visible && !(p.close&&changed))continue;
        if(!p.plants){
          n=0;roots=[];
          const ends=[];
          for(let i=p.i;i<p.i+4;i++)for(let j=p.j;j<p.j+4;j++){
            cell(i,j,zone);
            if(j&1)ends.push(n/3);
          }
          p.plants=batch.capture(n/3,ends);
          p.contacts=roots;
        }
        if(p.border && !p.trim){
          n=0;roots=[];fringe(p.border,zone);
          p.trim=batch.capture(n/3);
          p.trimContacts=roots;
        }
        if(changed && p.close){
          contacts.push(...p.contacts);
          if(p.border)contacts.push(...p.trimContacts);
        }
        if(p.visible){
          batch.include(p.plants,sight);
          if(p.border)batch.include(p.trim,sight);
        }
      }
      roots=contacts;
      batch.draw();
      return;
    }
    const cx=round(x/4)*4,cz=round(z/4)*4;
    if(cx===lastX && cz===lastZ)return;
    lastX=cx;lastZ=cz;n=0;roots.length=0;revision++;
    for(let i=cx-19;i<cx+19;i++)for(let j=cz-19;j<cz+19;j++){
      if((i+.5-cx)**2+(j+.5-cz)**2<=19**2)cell(i,j,zone);
    }
    geo.setDrawRange(0,n/3);
    for(const a of [pos,col]){
      a.clearUpdateRanges();
      a.addUpdateRange(0,n);
      a.needsUpdate=true;
    }
  }
  return {mesh,update,get roots(){return roots;},get revision(){return revision;}};
}
