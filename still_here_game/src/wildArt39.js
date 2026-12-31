import * as T from 'three';
import {sculpture,beast,bird,sentinel,winter,depths} from './sculpt39.js?v=45iron';
import {hide} from './hide15.js?v=1';
import {shapes,tint} from './wild39.js?v=39';
const {PI,sin,cos,min,max,abs}=Math;
const art={
  rook:s=>bird(s,false),bear:s=>beast(s,true),boar:s=>beast(s,false),
  orven:s=>sentinel(s,false),miren:s=>bird(s,true),tharen:winter,
  gorren:s=>depths(s,true),osric:s=>depths(s,false),edran:s=>sentinel(s,true)
};
export function paintWild(gfx,player,renderers){
  const templates=new Map(),mat=hide(gfx,true);
  const shadow=new T.Mesh(new T.CircleGeometry(1,20).rotateX(-PI/2),gfx.basic(0x100e18,{transparent:true,opacity:.4,depthWrite:false}));
  for(const [key,build] of Object.entries(art))renderers.set(key,e=>{
    if(!templates.has(key)){
      const s=sculpture(mat);build(s);templates.set(key,s.finish());
    }
    const object=templates.get(key).clone(),foot=shadow.clone();
    object.name=e.name;
    const parts={};object.traverse(o=>{if(o.name)parts[o.name]=o});
    const b=parts.body,y0=b.position.y,head=parts.head;
    object.add(foot);foot.position.y=.055;
    const size=e.radius;
    let phase=e.idx,fade=0,was=false,walk=0,pose='idle';
    function update(dt,t){
      const fall=e.alive?0:T.MathUtils.smoothstep(e.deadT,0,.96);
      const a=e.cast39,k=a?a.t/a.duration:0,air=key==='rook',heron=key==='miren';
      if(air)e.tapY=e.rest>0?.45:1.83;
      object.visible=(player.x-e.x)**2+(player.z-e.z)**2<38**2;
      if(!object.visible)return;
      const wind=e.windup>0?1-e.windup/.6:0;
      if(was&&!(a||e.windup>0))fade=1;
      was=!!a||e.windup>0;fade=max(0,fade-2.3*dt);
      const load=a?sin(k*PI*.83):wind,hit=sin(fade*PI),hurt=e.hitFlash*1.28;
      const speed=e.state==='idle'?4.7:8.6;
      phase+=dt*speed;walk=T.MathUtils.damp(walk,Number(e.moving),10,dt);
      pose=fall?'death':e.rest?'recover':a?'cast':e.windup>0?'strike':walk>.2?'move':'idle';
      b.position.y=y0+.026*sin(t*2.3)+walk*.049*abs(cos(phase));
      b.position.z=.18*hit-.066*load;
      b.rotation.set(.18*hit-.16*load-hurt,.028*sin(t*1.4),.035*sin(phase)*walk);
      head.rotation.x=.057*sin(t*2.7)-.32*load+.34*hit;
      foot.scale.set(size*1.07,1,size*1.42);
      if(air||heron){
        const land=air?(e.rest>0?min(1,e.rest*3):T.MathUtils.smoothstep(k,.66,1)):0;
        const flap=sin(t*(air?10:4.6)+e.idx);
        b.position.y+=.126*flap;
        if(air){
          b.position.y=(1-land)*(b.position.y+.59*load)+.45*land;
          b.rotation.x+=.46*land*(1-land);
          e.tapY=b.position.y+.05;
        }
        parts.neck.rotation.x=-.38*load+.41*hit;
        for(const s of [-1,1]){
          parts['wing'+s].rotation.z=s*((.19+.65*flap+.6*load)*(1-land)-land*.9);
          parts['wing'+s].rotation.y=s*(land*1.1+.21+.12*flap);
          parts['pinion'+s].rotation.z=s*(.39*cos(t*(air?10:4.6)+e.idx)-.32);
          parts['shin'+s].rotation.x=.18+.35*s*walk*sin(phase);
        }
      }else if(key==='bear'||key==='boar'){
        b.rotation.x=load*(key==='bear'?-.54:.24)+hit*.18-hurt;
        if(key==='bear')b.position.y+=load*.32;
        for(const s of [-1,1])for(const f of [-1,1]){
          const step=sin(phase)*s*f*walk;
          parts['leg'+s+':'+f].rotation.x=.5*step-(key==='bear'&&f===1?load*.46:0);
          parts['knee'+s+':'+f].rotation.x=max(0,-step)*.68;
        }
      }else if(key==='edran'||key==='orven'){
        const knight=key==='edran';
        b.rotation.y+=load*.56-hit*.89;
        if(knight)b.position.y+=.152+.063*sin(t*3);
        for(const s of [-1,1]){
          const step=s*walk*sin(phase),strike=s<0?1:.26;
          parts['arm'+s].rotation.set(.36*step-strike*(1.79*load+.68*hit),s*(load*.43-hit*.6),s*(.18+load*.36));
          parts['hand'+s].rotation.x=-.25-.63*load+.33*hit;
          if(knight)parts['flag'+s].rotation.set(.12*sin(t*3)+.44*walk,.33*s,s*.09);
          else parts['foot'+s].rotation.x=-.5*step;
        }
      }else if(key==='tharen'){
        b.position.y+=.118*sin(t*2.5)+.17*load;
        for(let i=0;i<12;i++){
          const link=parts['link'+i];
          link.rotation.z=.069*sin(t*3-i*.47);
          link.rotation.y=.204*cos(t*2.9-i*.28)+load*.081;
          link.rotation.x=-b.rotation.x/12;
        }
      }else{
        for(const s of [-1,1])for(let i=0;i<4;i++){
          const end=s+':'+i,v=sin(phase+i*PI)*s*walk;
          const limb=parts['limb'+end];
          limb.rotation.order='YXZ';limb.rotation.x=-.21*max(v,0)-load*(i===0?.68:.15);
          limb.rotation.y=s*(.448+i*2.21/3+.14*v-.23*load);
          if(key==='gorren')parts['claw'+end].rotation.x=.21*v-.35*load;
          else for(let j=0;j<3;j++){
            const curl=parts['curl'+end+':'+j];
            curl.rotation.y=.28*sin(3*t+i+j);
            curl.rotation.x=-.12+.17*cos(t*3.6+i-j)-.31*load;
          }
        }
      }
      b.position.y=T.MathUtils.lerp(b.position.y,.24,fall);
      b.rotation.z+=fall*1.48;
      if(!e.alive)object.scale.setScalar(1-.98*T.MathUtils.smoothstep(e.deadT,1.4,2.16));
    }
    return {object,update,down:dt=>update(dt,e.deadT),reset(){object.scale.setScalar(1);was=false;fade=0;},get pose(){return pose}};
  });
}
// One warning mesh per casting enemy. Terrain sampling happens once per cast,
// not once per frame. Meshes remain at the original aim point through a dash.
export function warnings(gfx,level,player,root){
  const marks=new Map(),base=gfx.basic(0xffffff,{transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide});
  function remove(e){
    const mark=marks.get(e);if(!mark)return;
    mark.removeFromParent();mark.geometry.dispose();mark.material.dispose();marks.delete(e);
  }
  function create(e,a,id){
    const points=[],index=[],heat=[];
    function vertex(x,z){points.push(x,level.terrainY(x,z)+.102,z);}
    function strip(n,fn){
      for(let j=0;j<=n;j++){
        const b=points.length/3;
        fn(j/n);
        if(j)index.push(b-2,b-1,b,b,b-1,b+1);
      }
    }
    for(const p of shapes(a)){
      if(a.k==='orven' && p.hole){
        // Same annulus as combat. Two hot lips, with the middle left empty.
        const radii=[p.hole,p.hole+.115,p.hole+.41,(p.hole+p.r)/2,p.r-.41,p.r-.115,p.r];
        const ramp=[0xfff6ad,0xffba34,0xe44812,0xae2410,0xe44812,0xff9631,0xffef96].map(c=>new T.Color(c));
        for(let j=0;j<radii.length-1;j++)strip(96,t=>{
          const angle=t*2*PI;
          for(const i of [j,j+1]){
            vertex(p.x+sin(angle)*radii[i],p.z+cos(angle)*radii[i]);
            const c=ramp[i],f=i===0||i===6?1:.79+.21*cos(24*angle);
            heat.push(c.r*f,c.g*f,c.b*f);
          }
        });
      }else if(p.r){
        const n=Math.ceil((p.r-p.hole)/.72);
        for(let j=0;j<n;j++)strip(40,t=>{
          for(const f of [j,j+1]){
            const r=p.hole+(p.r-p.hole)*f/n;
            vertex(p.x+sin(2*PI*t)*r,p.z+cos(2*PI*t)*r);
          }
        });
      }else{
        strip(Math.ceil((p.length+p.back)*1.7),t=>{
          const d=t*(p.length+p.back)-p.back;
          for(const s of [-1,1])vertex(p.x+sin(p.angle)*d+s*p.width*cos(p.angle),p.z+cos(p.angle)*d-s*p.width*sin(p.angle));
        });
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(index);
    const m=base.clone();m.onBeforeCompile=base.onBeforeCompile;if(heat.length){
      g.setAttribute('color',new T.Float32BufferAttribute(heat,3));
      m.vertexColors=true;
    }else m.color.setHex(tint(e.kind));
    const mesh=new T.Mesh(g,m);mesh.name=id;mesh.frustumCulled=false;
    marks.set(e,mesh);root.add(mesh);return mesh;
  }
  return {remove,update(e){
    const a=e.cast39;
    if(!e.alive||!a||Math.hypot(player.x-e.x,player.z-e.z)>36){remove(e);return;}
    const id=e.id+':'+!!a.second;
    if(marks.get(e)?.name!==id)remove(e);
    const mark=marks.get(e)||create(e,a,id);
    mark.material.opacity=(a.k==='orven'?.49:.23)+.32*a.t/a.duration+.065*sin(19*a.t);
  }};
}
