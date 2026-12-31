import {stampEye} from './dominion45.js';
// Effects consume the controller's radius, travel and cast clock. No timers or damage events.
import * as T from 'three';
import {carving} from './carving15.js?v=1';
const {sin,cos,PI}=Math, tau=PI*2;
const solid=(gfx,b)=>new T.Mesh(b.finish(),gfx.lambert(0xffffff,{vertexColors:true}));
const light=(gfx,b,opacity=1)=>new T.Mesh(b.finish(),gfx.basic(0xffffff,{
  vertexColors:true,transparent:true,opacity,depthWrite:false
}));
function replace(group,mesh){
  group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
  group.clear();group.add(mesh);
}

// The bright tip of each arrow travels towards its objective, inside the exact warning ring.
function mark(h,gfx){
  const b=carving(),stack=h.kind==='mark_stack',sign=stack?-1:1;
  const c=stack?0x7cffaf:0xff6144;
  for(let i=0;i<6;i++){
    const a=i*PI/3;
    const pt=(x,z)=>[z*sin(a)+x*cos(a),0,z*cos(a)-x*sin(a)];
    for(const d of [-1,1]){
      b.rod(c,pt(.22*d,1-sign*.07),pt(0,1+sign*.13),.053);
      b.rod(0xfff4ca,pt(.19*d,1-sign*.22),pt(0,1-sign*.05),.026);
    }
  }
  const arrows=light(gfx,b);
  arrows.name=h.kind;arrows.position.y=.16;h.group.add(arrows);
  return ()=>{
    const phase=h.t/h.delay*3%1,r=h.radius*(.56+sign*(phase-.5)*.36);
    arrows.scale.set(r,1,r);
    arrows.material.opacity=.6+.4*sin(PI*phase);
  };
}

function shock(h,gfx,ground){
  // Project the leading edge onto uneven ground. Sample once per segment, not per triangle.
  const geo=h.mesh.geometry,pos=geo.attributes.position,dirs=pos.array.slice(),n=pos.count/2;
  const points=new T.BufferAttribute(new Float32Array(pos.count*3),3);
  for(let i=0;i<n;i++){
    points.setXYZ(i,.34,.21,.28);points.setXYZ(i+n,1,1,1);
  }
  geo.setAttribute('color',points);h.mat.vertexColors=true;h.mesh.frustumCulled=false;
  const gy=h.group.position.y;
  return ()=>{
    const radius=h.r;
    for(let i=0;i<n;i++){
      const k=(i+n)*3;
      const y=ground(h.x+radius*dirs[k],h.z+radius*dirs[k+2])-gy+.14;
      pos.setY(i+n,y/radius);
      pos.setY(i,(y+.22+.11*sin(i*13+h.t*7))/radius);
    }
    pos.needsUpdate=true;
  };
}

function pool(h,gfx){
  const b=carving(),c=h.ringMat.color.clone().lerp(new T.Color(0xeee7a9),.42);
  for(let i=0;i<28;i++){
    const a=i*2.4,r=h.radius*(.3+.58*(i%7)/7);
    b.gem(c,r*sin(a),.04+.073*(i%5),r*cos(a),.036,.088+i%3*.034,.036);
    if(i%3===0)b.rod(c,[r*sin(a),.028,r*cos(a)],[r*sin(a+.34),.028,r*cos(a+.34)],.029);
  }
  const mist=light(gfx,b,.6);
  h.group.add(mist);
  return ()=>{
    mist.rotation.y=-.42*h.t;
    mist.scale.y=.9+.5*sin(h.t*4);
    mist.material.opacity=h.ringMat.opacity;
  };
}

// Subdivide long warning strips so they don't sink into uphill lanes.
function arrows(h,gfx,ground){
  const b=carving(),w=h.width/2,c=0xffdda0;
  for(const d of [-1,1]){
    b.box(c,d*w,.11,h.length*.5,.048,.024,h.length);
    for(let i=1;i<h.length-.6;i+=2)b.rod(c,[d*w*.43,.118,i],[0,.118,i+.52],.044);
  }
  const guide=light(gfx,b,.77);
  const surface=h.group.children[0],height=h.group.position.y;
  const segments=Math.ceil(h.length);
  surface.geometry.dispose();
  surface.geometry=new T.PlaneGeometry(w*2,h.length,2,segments).rotateX(-PI/2);
  for(const mesh of [guide,surface]){
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getZ(i)+mesh.position.z;
      const y=ground(h.x+u*h.uz+v*h.ux,h.z-u*h.ux+v*h.uz)-height;
      p.setY(i,p.getY(i)+y);
    }
  }
  h.group.add(guide);
  return guide;
}

function timber(b){
  b.rod(0x51352b,[-1.29,0,0],[1.52,0,0],.24);
  for(let i=0;i<9;i++){
    const a=i*tau/9,y=cos(a),z=sin(a);
    b.rod(i%2?0x7e5636:0x362d29,[-1.36,y*.226,z*.226],[1.37,y*.19,z*.19],.066);
    const joint=[-1.36,y*.43,z*.43];
    b.rod(0x553622,[-.82,0,0],joint,.127);
    b.rod(0x9b6f45,joint,[-1.77+.19*cos(a*3),y*.91,z*.91],.102,true);
    if(i%2)b.stone(0x3c2b21,-1.33,y*.33,z*.33,.35,.27,.28);
  }
  b.rod(0x986738,[.22,.13,0],[.98,.74,.21],.137,true);
  b.rod(0xc39769,[1.43,0,0],[1.55,0,0],.224);
  for(let i=-1;i<=1;i++)b.rod(0xd7ab6c,[1.44,i*.13,.11],[1.78+i*.094,i*.193,.1],.079,true);
}

function lane(h,gfx,ground){
  const b=carving(),tree=h.kind==='timber',stone=h.appearance==='boulder';
  const guide=arrows({...h,width:h.radius*2.1},gfx,ground);
  const r=h.radius*(stone?.91:.63);
  if(tree)timber(b);
  else if(stone){
    b.stone(0x575049,0,0,0,r,r,r,.44,.25,.31);
    for(let i=0;i<9;i++){
      const a=tau*i/9;b.stone(i%2?0x887663:0x635a47,sin(2*a)*.36,r*.73*sin(a),r*.73*cos(a),.45,.33,.32,0,a,a);
    }
  }else{
    b.rod(0x543328,[-h.radius,0,0],[h.radius,0,0],r);
    for(let i=0;i<9;i++){
      const a=tau*i/9;
      b.box(i%2?0x67402c:0x885638,0,.91*r*cos(a),.91*r*sin(a),h.radius*2,.111,.381,a);
    }
    for(const d of [-1,1]){
      const x=d*h.radius;
      b.rod(0xc99357,[x,0,0],[x*1.022,0,0],r*.9);
      b.rod(0x724328,[x*1.022,0,0],[x*1.03,0,0],r*.56);
      b.rod(0x372f32,[x*.62,0,0],[x*.81,0,0],r*1.09);
    }
  }
  const model=solid(gfx,b);
  model.name=tree?'Uprooted tree':stone?'Boulder':'Bound log';
  replace(h.prop,model);
  return ()=>{
    guide.material.opacity=h.t>=h.teleDur?.33:.63+.27*sin(h.t*13);
    if(h.t<h.teleDur){
      if(tree){
        // Hold the trunk through the warning interval before the projectile advances.
        h.prop.visible=true;
        h.prop.position.y=2.72;
      }
      return;
    }
    // Offset the rotating pivot vertically in parent space to keep the log rolling on its surface.
    const k=h.dist/h.length;
    h.prop.position.y+=tree?2.72*(1-k)+.69*k+4.35*k*(1-k):r;
    if(tree)h.prop.rotation.y=k*tau;
    else h.prop.rotation.x=h.dist/r;
  };
}
function spikes(h,gfx,ground){
  const guide=arrows(h,gfx,ground),b=carving();
  for(let z=1;z<h.length;z+=1.44){
    const dy=ground(h.x+z*h.ux,h.z+z*h.uz)-h.group.position.y;
    for(const s of [-1,0,1]){
      const top=[s*.81,dy+(s===0?2.15:1.29),z+.38];
      b.rod(s===0?0x8ac8ed:0x5376a9,[s*.48,dy,z],top,.343,true);
      b.rod(0xc9f5ff,[s*.51,dy+.01,z-.185],top,.091,true);
    }
  }
  replace(h.spikes,solid(gfx,b));
  return ()=>{
    guide.visible=!h.erupted;
    if(h.erupted)h.spikes.scale.y=.1+.92*sin(PI*Math.min(1,(h.t-h.delay)/.55)**.55);
  };
}
function bolt(h,gfx){
  const b=carving(),tint=h.group.children[0].material.color;
  b.gem(0xfff0ce,0,1.05,0,.156,.156,.336);
  for(let i=0;i<5;i++){
    const a=i*tau/5;
    b.rod(tint,[.182*cos(a),1.05+.182*sin(a),.094],[0,1.05,-1.32+.29*cos(a)],.091,true);
  }
  const trail=light(gfx,b);
  trail.rotation.y=Math.atan2(h.ux,h.uz);h.group.add(trail);
}

export function hazardArt(hazards,gfx,level){
  const ground=(x,z)=>level.terrainY(x,z);
  const hooks={shockwave:shock,slow_pool:pool,roller:lane,timber:lane,spike_line:spikes,mark_stack:mark,mark_spread:mark,projectile:bolt};
  for(const [key,fn] of Object.entries(hooks))hazards.registerHazardRenderer(key,h=>fn(h,gfx,ground));
}

// The paired mini-bosses carry the same double diamond seen on their breastplates.
export function bondGeometry(){
  const b=carving();
  for(const sign of [-1,1]){
    let from=[0,0,-.5];
    for(let i=1;i<=20;i++){
      const dz=i/20;
      const to=[sign*.065*sin(dz*4*PI),-.19*sin(dz*PI)+sign*.047*sin(dz*6*PI),dz-.5];
      b.rod(0xffffff,from,to,.024);
      from=to;
    }
  }
  b.gem(0xffffff,0,-.19,0,.133,.22,.021);
  return b.finish();
}

function ward(gfx){
  const b=carving();
  for(let i=0;i<10;i++){
    const a=i*tau/10;
    const p=(u,y)=>[1.532*sin(a+u),y,1.532*cos(a+u)];
    for(const s of [-1,1]){
      b.rod(0xffcd62,p(0,.48),p(s*.225,1.13),.023);
      b.rod(0xffdf9b,p(s*.225,1.13),p(0,1.78),.017);
    }
    b.gem(0xffdf89,...p(0,1.13),.084,.225,.039,0,a);
    b.gem(0xffe5ac,...p(0,2),.031,.136,.024,0,a);
  }
  const m=light(gfx,b,.85);m.name='Millrun ward';return m;
}
function seal(gfx,color){
  const b=carving();
  for(let i=0;i<14;i++){
    const a=tau*i/14,point=t=>[sin(a+t),0,cos(a+t)];
    b.rod(color,point(-.17),point(.17),.026);
    b.gem(color,.915*sin(a),0,.915*cos(a),.057,i%2?.14:.31,.057);
  }
  return light(gfx,b,.86);
}
function runeStone(gfx,cairn){
  const b=carving(),core=carving();
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    b.stone(i%2?0x645448:0x38383a,.44*sin(a),.16,.44*cos(a),.31,.29,.35,.3,a);
  }
  for(const s of [-1,1]){
    b.box(0x433c36,s*.242,.92,0,.452,1.52+s*.15,.58,0,0,-s*.041);
    b.stone(0x564c42,s*.245,1.65+s*.07,0,.269,.274,.305,.13,.22);
    for(const y of [.63,1.46]){
      b.box(0x1c1a1b,0,y,s*.316,1.12,.15,.088);
      for(const d of [-1,1])b.gem(0xb57e46,d*.43,y,s*.36,.047,.052,.049);
    }
    b.box(0x241f20,s*.526,1.04,0,.091,1.06,.73);
    stampEye(b,0,1.046,.352*s,.49,s===1?0:PI);
    core.gem(0xffc86b,0,1.045,s*.458,.061,.163,.032);
    core.box(0xffa545,0,1.594,s*.252,.112,.37,.049);
  }
  const glow=light(gfx,core);
  cairn.add(solid(gfx,b),glow);return glow;
}
export function bossArt(gfx,b,root,holder,cairn,shield,adds,ground){
  const gold=0xffcc72;
  const armor=cairn?null:ward(gfx);
  if(armor)shield.add(armor);
  const stone=cairn?runeStone(gfx,cairn):null;
  const call=seal(gfx,gold);
  call.name='Cast seal';holder.add(call);
  const pulse=seal(gfx,gold);
  const arrivals=adds.map(e=>{
    const fx=pulse.clone();fx.visible=false;fx.name='Hound arrival';root.add(fx);
    return {e,fx,active:false,age:0};
  });
  const casts=new Set(['rally','cairn','ambush','uproot','rollers']);
  let log;
  return (dt,time,k,wardUp)=>{
    if(armor){
      armor.visible=wardUp;
      if(armor.visible){armor.rotation.y=time*.42;armor.position.y=.16+.094*sin(time*3);}
    }
    if(stone&&cairn.visible)stone.material.opacity=.72+.27*cos(time*8);
    call.visible=b.alive&&casts.has(b.cast);
    if(call.visible){
      call.rotation.y=-time*2;
      call.scale.setScalar(b.cast==='ambush'?1.89-k:1.62-.55*k);
      call.position.y=b.cast==='ambush'?.23:.31+1.71*k;
    }
    if(b.alive&&b.cast==='uproot'){
      if(!log){
        const wood=carving();timber(wood);
        log=solid(gfx,wood);log.name='Tree lift';holder.add(log);
      }
      log.visible=true;
      log.position.set(0,.18+2.55*sin(Math.min(1,k*1.25)*PI/2),1.02-.5*k);
      log.rotation.z=.72*(1-k);log.rotation.y=.38*(1-k);
    }else if(log)log.visible=false;
    for(const a of arrivals){
      const live=a.e.active&&a.e.alive;
      if(live&&!a.active){
        const {x,z}=a.e;
        a.fx.position.set(x,ground(x,z)+.24,z);a.age=0;
      }
      a.active=live;
      a.fx.visible=live&&a.age<.84;
      if(a.fx.visible){
        const u=a.age/.84;
        a.fx.scale.set(.41+u,.4+3*sin(u*PI),.41+u);
        a.fx.rotation.y=time*3;a.age+=dt;
      }
    }
  };
}
