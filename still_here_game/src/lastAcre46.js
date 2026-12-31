// Presentation only. The Six owns all interactions, eligibility, rewards and saves.
import * as T from 'three';
import {bus} from 'sh/events';
import {carving} from './carving15.js?v=1';
import {castBellorn} from './bellornCast44.js';

const wood=0x5a3929,oak=0x805637,iron=0x353039,gold=0xba8649,linen=0xd9c69f,
      wine=0x81262b, stone=0x4e5357;
// Direction from the Parting Stone to the dispatch along the authored trail.
const road=Math.atan2(40.6,19.3);
const passThrough=()=>{};
function batch(root,gfx,name,build,lit=false){
  const b=carving();
  build(b);
  const opts={vertexColors:true,side:T.DoubleSide};
  const mesh=new T.Mesh(b.finish(),lit?gfx.basic(0xffffff,opts):gfx.lambert(0xffffff,opts));
  mesh.name=name;root.add(mesh);return mesh;
}
function clear(root){
  root.removeFromParent();
  const maps=new Set();
  root.traverse(o=>{
    if(o.isMesh){
      o.geometry.dispose();
      if(o.material.map)maps.add(o.material.map);
      o.material.dispose();
    }
  });
  maps.forEach(map=>map.dispose());
}

// Follow the chapel's 0.1 radian facing. Leave an aisle at the front door.
function vigil(root,{gfx,level},p){
  const heights=[];
  for(const x of [-2.26,-1.05,2.12]){
    const z=5.74;
    heights.push([x,level.terrainY(p.x+x*Math.cos(.1)+z*Math.sin(.1),p.z+z*Math.cos(.1)-x*Math.sin(.1))-p.y,z]);
  }
  root.rotation.y=.1;
  batch(root,gfx,'Three empty biers',({box,rod,stone})=>{
    for(const [x,y,z] of heights){
      for(const s of [-1,1]){
        for(const t of [-1,1]){
          box(wood,x+s*.345,y+.26,z+t*.82,.092,.84,.092);
          box(gold,x+s*.345,y+.625,z+t*.82,.103,.036,.103);
          box(iron,x+s*.345,y+.145,z+t*.82,.108,.073,.108);
        }
        box(wood,x+s*.345,y+.471,z,.105,.152,2.47);
        box(oak,x,y+.284,z+s*.82,.77,.1,.098);
        for(const t of [-1,1])rod(gold,[x+s*.345,y+.47,z+t*1.16],[x+s*.345,y+.47,z+t*1.2],.084);
      }
      for(let i=-5;i<=5;i++)box(i%2?oak:wood,x,y+.47,z+i*.175,.75,.095,.165);
      box(0x9e8d75,x,y+.542,z,.65,.076,1.84);
      // Folded head linen and the two slack, severed ties.
      stone(linen,x,y+.622,z-.66,.36,.104,.26,.08,x*.065);
      for(let i=-3;i<=3;i++){
        const h=.591+.011*Math.sin(i*7+x);
        box(i%2?0xc8b995:linen,x+i*.086,y+h,z+.412,.093,.044,.73+.071*Math.cos(i*8+x),0,0,.12*Math.sin(i*3));
      }
      for(const s of [-1,1]){
        box(wine,x+s*.292,y+.629,z+.21,.244,.02,.056,0,.21*s);
        box(wine,x+s*.398,y+.47,z+.19,.024,.334,.06,s*.13);
      }
      box(iron,x-.33,y+.694,z-.82,.19,.027,.19);
      rod(linen,[x-.33,y+.71,z-.82],[x-.33,y+.84,z-.82],.048);
    }
  });
  const flames=batch(root,gfx,'Vigil flames',({gem})=>{
    for(const [x,y,z] of heights)gem(0xffbb53,x-.33,y+.898,z-.82,.03,.081,.03,0,0,.19);
  },true);
  return t=>{flames.position.y=.009*Math.sin(t*9)};
}

function colours(root,gfx){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=256;
  const c=canvas.getContext('2d');
  c.fillStyle='#79222a';c.fillRect(0,0,512,256);
  c.fillStyle='#d8aa68';
  for(const y of [10,21,228,241])c.fillRect(0,y,512,5);
  c.fillStyle='#f6dca2';c.textAlign='center';c.font='bold 62px serif';
  c.fillText('ORLAIN',233,121,283);c.fillText('WARD',233,188,236);
  for(const x of [53,408]){
    c.fillRect(x-2,60,4,138);
    for(let j=0;j<3;j++)for(const s of [-1,1]){
      c.save();c.translate(x,103+j*31);c.rotate(s*.6);c.fillRect(-4,-36,8,37);c.restore();
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const cols=24,rows=16,g=new T.PlaneGeometry(1,1,cols,rows),a=g.attributes.position;
  const cloth=new T.Mesh(g,gfx.lambert(0xffffff,{map}));
  cloth.name='Reed Guard Colours';root.add(cloth);
  const tear=[.05,.13,0,.08,.19,.08,.03,.12,0,.14,.04,.09,.18,.07,.06,.14,.03];
  function wave(t){
    for(let j=0,i=0;j<=rows;j++){
      const v=j/rows;
      for(let k=0;k<=cols;k++,i++){
        const u=k/cols,wind=Math.sin(9*u-3*t+v);
        a.setXYZ(i,.68+u*1.95-tear[j]*u**6,2.94+.18*Math.min(1,u*6)-v*(.21+.8*Math.min(1,u*6))-.19*u+.046*u*wind,
          .95+.65*u+.048*Math.sin(17*v)*(1-u)+u*.105*wind);
      }
    }
    a.needsUpdate=true;g.computeVertexNormals();
  }
  wave(0);g.computeBoundingSphere();g.boundingSphere.radius+=.42;
  // The stamp reads from either approach. Both faces share the deformation.
  const back=new T.BufferGeometry(),uv=g.attributes.uv.clone();
  for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));
  back.setIndex(g.index);
  back.setAttribute('uv',uv);back.setAttribute('position',a);back.setAttribute('normal',g.attributes.normal);
  back.boundingSphere=g.boundingSphere.clone();
  const lining=new T.Mesh(back,gfx.lambert(0xffffff,{map,side:T.BackSide}));
  lining.name='Reed Guard reverse';root.add(lining);
  return wave;
}

// Sample continuous ribbons against the ground. Never draw a row of square decals.
function trail(root,{gfx,level},p){
  const pts=[],faces=[],dx=Math.sin(road),dz=Math.cos(road);
  function vertex(d,s){
    const x=d*dx-s*dz,z=d*dz+s*dx;
    pts.push(x,level.terrainY(p.x+x,p.z+z)-p.y+.018,z);
  }
  function strip(n,fn){
    for(let i=0;i<=n;i++){
      const k=pts.length/3;
      fn(i/n);
      if(i)faces.push(k-2,k-1,k,k,k-1,k+1);
    }
  }
  for(const s of [-1,1])strip(54,u=>{
    const d=1.58+u*9.6,m=.37*Math.sin(u*6)+s*.152+.25,r=.044*Math.sin(u*Math.PI)**.45;
    vertex(d,m-r);vertex(d,m+r);
  });
  for(let i=0;i<14;i++){
    const d=1.86+i*.66,m=.32*Math.sin(i*.43)+(i%2?.86:1.15);
    for(const [l,h,w] of [[-.12,.05,.081],[.071,.183,.069]])strip(8,u=>{
      const r=w*Math.sin(Math.PI*u)**.36;
      vertex(d+l+u*(h-l),m-r);vertex(d+l+u*(h-l),m+r);
    });
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(faces);
  const mesh=new T.Mesh(g,gfx.basic(0x291e1c,{side:T.DoubleSide,transparent:true,opacity:.67,depthWrite:false}));
  mesh.name='Iron tread and paired ruts';root.add(mesh);
}
function cairn(root,setup,p){
  trail(root,setup,p);
  batch(root,setup.gfx,'Knot and stave',({box,rod,stone})=>{
    rod(wood,[.57,-.21,.94],[.72,3.21,.94],.07);
    rod(gold,[.72,3.12,.94],[.73,3.5,.94],.104,true);
    for(let j=0;j<6;j++)rod(j%2?gold:wine,[.707,2.68+j*.05,.94],[.707,2.727+j*.05,.94],.101);
    stone(wine,.72,2.81,1.045,.128,.112,.121);
    box(wine,.62,2.48,1.05,.098,.65,.041,.08,0,-.21);
    for(let i=0;i<6;i++)stone(i%2?0x655e54:0x454244,.61+.23*Math.sin(i),.087,.96+.23*Math.cos(i),.2,.17,.23);
  });
  return colours(root,setup.gfx);
}

function letter(root,{gfx}){
  root.rotation.y=road-Math.PI;
  batch(root,gfx,'Arven dispatch',({box,rod,gem})=>{
    box(wood,0,.95,0,.196,2.43,.19);
    for(const y of [.13,.38,.64,1.59,1.95])box(iron,0,y,0,.217,.067,.214);
    for(let i=-2;i<=2;i++)box(i%2?oak:wood,i*.155,1.1,.143,.149,.83,.084);
    for(const s of [-1,1]){
      box(iron,0,1.1+s*.37,.202,.815,.061,.053);
      for(const d of [-.34,.34])gem(gold,d,1.1+s*.37,.235,.024,.024,.016);
      box(wood,s*.284,1.913,0,.74,.075,.56,0,0,-s*.43);
      box(gold,s*.284,1.913,.28,.741,.031,.042,0,0,-s*.43);
      rod(wood,[s*.03,1.48,0],[s*.43,1.82,0],.046);
    }
    box(0xe7cc94,0,1.1,.234,.528,.617,.024,0,0,-.051);
    for(let i=0;i<6;i++)box(0x725039,-.034,1.318-i*.043,.25,.36-.066*Math.cos(i*4),.011,.005,0,0,-.051);
    for(let i=0;i<5;i++)gem(0x772727,-.18+.043*i,.916+.039*Math.sin(i),.25,.036,.04+i*.011,.005,0,0,.43);
    for(const s of [-1,1])box(wine,.118+s*.037,.851,.258,.054,.211,.015,0,0,s*.33);
    rod(0xb52524,[.12,.971,.253],[.12,.971,.3],.091);
    gem(gold,.12,.971,.304,.036,.061,.009);
    rod(iron,[0,1.376,.24],[0,1.39,.314],.03);
    for(const y of [1.534,1.82])box(iron,0,y,.203,.24,.046,.195);
    for(const s of [-1,1])box(iron,s*.092,1.68,.285,.024,.29,.022);
    gem(gold,0,2.184,0,.077,.147,.077);
  });
  const glow=batch(root,gfx,'Post lantern',({box})=>box(0xffc166,0,1.68,.204,.183,.24,.147),true);
  return t=>glow.material.color.setScalar(.93+.07*Math.sin(9*t));
}

function gate(root,{gfx}){
  root.rotation.y=road-Math.PI;
  batch(root,gfx,'Foldway · split arch',({box,gem,stone:rock})=>{
    for(const s of [-1,1]){
      const x=s*1.94;
      for(let i=0;i<6;i++){
        const w=.68-.039*i;
        box(i%2?stone:0x3f454b,x,.21+i*.48,0,w,.458,w+.13,0,s*.03*Math.sin(i));
      }
      for(const y of [.38,2.59]){
        box(iron,x,y,0,.81,.236,.84);
        for(const d of [-1,1])box(gold,x,y+d*.095,0,.83,.032,.863);
      }
      for(const d of [-1,1])box(iron,x,1.49,d*.342,.264,1.96,.113);
      for(const d of [-1,1]){
        for(const side of [-1,1])box(0x858071,x+side*.157,1.51,d*.342,.043,1.96,.078);
        for(let j=0;j<3;j++){
          const u=.4+j*.37;
          box(gold,s*(1.92-u),2.74+u*.46,d*.29,.378,.036,.038,0,0,-s*.43);
          gem(gold,s*(1.92-u),2.86+u*.46,d*.29,.051,.078,.042);
        }
      }
      box(stone,x,2.85,0,.81,.218,.799);
      for(let i=0;i<3;i++){
        const u=.4+i*.37;
        box(i===1?stone:0x3b4048,s*(1.92-u),2.81+u*.46,0,.413,.465,.568,0,0,-s*.43);
      }
      gem(gold,x,3.237,0,.174,.487,.18);
      for(let i=0;i<7;i++)rock(i%2?stone:0x676565,x+.56*Math.sin(i),.032,.59*Math.cos(i),.26,.23,.21);
    }
  });
  const light=batch(root,gfx,'Foldway · facets',({box,gem,rod})=>{
    for(const s of [-1,1]){
      for(const d of [-1,1]){
        const x=s*1.94,z=d*.408;
        for(let j=0;j<4;j++){
          const y=.79+j*.45;
          for(const e of [-1,1])box(0x77ddd6,x+.051*e,y,z,.032,.195,.026,0,0,e*.57);
          gem(0xcef5ee,x,y+.152,z,.035,.072,.028);
        }
      }
      for(let j=0;j<12;j++){
        const u=j*Math.PI/12,v=u+.244;
        rod(0x60c8ce,[1.59*Math.cos(u),.059,s*1.59*Math.sin(u)],[1.59*Math.cos(v),.059,s*1.59*Math.sin(v)],.021);
      }
    }
  },true);
  const key=batch(root,gfx,'Foldway · keystone',({gem})=>{
    gem(0x7de6e5,0,3.43,0,.185,.434,.19);
    for(const s of [-1,1])gem(0xceedff,s*.277,3.37,0,.052,.167,.055);
  },true);
  return t=>{
    key.position.y=.077*Math.sin(2*t);key.rotation.y=t;
    light.material.color.setScalar(.81+.18*Math.sin(2*t));
  };
}

function speaker(root,setup,p,id){
  const {gfx,player}=setup,scout=id==='kivo';
  const actor=castBellorn(id,setup);
  if(!actor)throw Error('Missing story rig for '+id);
  root.add(actor.root);
  // Author equipment in standing space. Rigid attachments follow the animated bones.
  const kit=[];
  function fit(name,bone,build,lit=false){
    const group=new T.Group(),joint=actor.root.getObjectByName(bone);
    actor.root.updateMatrixWorld(true);
    const mesh=batch(group,gfx,name,build,lit);
    mesh.geometry.applyMatrix4(joint.matrixWorld.clone().invert().multiply(actor.root.matrixWorld));
    joint.add(group);kit.push(group);return mesh;
  }
  fit(scout?'Aeloryn · reed quiver':'Fort Arven · officer plate','spine_03',({rod,box,gem,stone})=>{
    if(scout){
      rod(wood,[-.136,.838,-.16],[.243,1.498,-.201],.104);
      rod(gold,[.219,1.451,-.2],[.25,1.51,-.203],.113);
      for(let i=0;i<5;i++){
        const x=.301+i*.042,y=1.69+.072*Math.sin(i*3.9),z=-.215+i*.015;
        rod(oak,[.189+i*.026,1.47,-.19],[x,y,z],.009);
        gem(i%2?0x54b2a5:0xb4bdb0,x-.033,y-.058,z,.023,.086,.015,0,0,-.49);
      }
      // Bent wood and sinew, slung beneath the mantle.
      for(let i=0;i<14;i++){
        const point=j=>[-.42+.72*(j/14)-.136*Math.sin(Math.PI*j/14),.56+1.2*j/14+.088*Math.sin(Math.PI*j/14),-.286];
        rod(i===0||i===13?gold:oak,point(i),point(i+1),.016);
        if(!i)rod(linen,point(0),point(14),.002);
      }
      for(let i=0;i<4;i++)gem(i%2?0x386668:0x50908a,-.211-.022*i,1.354-.027*i,.03,.073,.132,.142,0,0,-.45);
      gem(gold,-.204,1.385,.151,.041,.076,.017);
    }else{
      for(const s of [-1,1]){
        for(let i=0;i<3;i++){
          const y=1.274+.056*i,x=s*(.247-.016*i);
          stone(0x485262,x,y,.007,.132,.094,.164);
          stone(gold,x,y-.026,.007,.135,.078,.165);
        }
        box(gold,s*.06,1.291,.202,.149,.022,.022,0,0,s*.49);
      }
      gem(0xc79a50,0,1.331,.209,.045,.079,.022);
      rod(iron,[-.165,.92,-.162],[.269,1.549,-.181],.046);
      rod(gold,[.153,1.529,-.182],[.335,1.405,-.182],.027);
      rod(wood,[.244,1.469,-.182],[.396,1.697,-.182],.025);
      gem(gold,.396,1.697,-.182,.048,.057,.047);
    }
  });
  const sparks=scout?null:fit('Brazen grant','hand_r',({gem})=>{
    const hand=actor.root.getObjectByName('hand_r');
    const v=hand.getWorldPosition(new T.Vector3());actor.root.worldToLocal(v);
    for(let i=0;i<4;i++)gem(0xffad4d,v.x-.052,v.y-.005-.013*i,v.z+.024+i*.017,.009,.012,.01);
  },true);
  const pose={reach:0,rest:0,attention:0};
  let yaw=-Math.PI/2;
  function update(t,dt,node){
    const dx=player.x-p.x,dz=player.z-p.z;
    const talking=node===(scout?'z2_trestle_kivo':'z2_trestle_hester');
    if(dx*dx+dz*dz>.04){
      const a=Math.atan2(dx,dz)-yaw;
      yaw+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-5*dt));
    }
    root.rotation.y=yaw-p.yaw;
    pose.reach=T.MathUtils.damp(pose.reach,talking?.72:.05,7,dt);
    pose.rest=scout?.24:.51;
    actor.update(dt,pose);
    if(sparks)sparks.material.color.setScalar(.68+.23*Math.sin(t*5)+.075*Math.sin(t*17));
  }
  update(0,0);
  update.dispose=()=>{kit.forEach(clear);actor.dispose()};
  return update;
}

export function mountLastAcre(setup){
  const {theSix,player,level,bellorn,questEngine,gfx}=setup;
  if(!theSix?.actors?.partingStone||theSix.disposed)return null;
  const actors=theSix.actors;
  const chapel=bellorn.anchors.chapel;
  const slots=[];
  function slot(id,build,range){
    const handle=actors[id],p=handle?.group.position||{...chapel,y:level.terrainY(chapel.x,chapel.z)};
    slots.push({id,handle,p,build,range});
  }
  slot('chapel',vigil,24);slot('partingStone',cairn,36);slot('watchDispatch',letter,27);
  slot('foldway',gate,36);slot('kivo',speaker,22);slot('hesterGallow',speaker,22);
  let disposed=false,time=0;
  function release(s){
    if(!s.root)return;
    if(s.handle?.getVisual()===s.root)s.handle.setVisual(null);
    s.animate?.dispose?.();clear(s.root);s.root=s.animate=null;
  }
  function update(dt){
    if(disposed)return;
    const node=questEngine.state.activeDialogueCursor?.nodeId;
    dt=Math.min(.08,dt);time+=dt;
    for(const s of slots){
      const {p,range,handle,id}=s;
      const d2=(p.x-player.x)**2+(p.z-player.z)**2;
      if(d2>(range+(s.root?5:0))**2){release(s);continue}
      const state=(handle||actors.bellornDessa).getState();
      const enabled=handle?(state.unlocked??state.open):(state.readyForChapelReport||state.chapelTheftSeen);
      if(!enabled){release(s);continue}
      if(!s.root){
        if(handle?.getVisual())continue;
        const root=s.root=new T.Group();root.name='The Six · '+id;
        s.animate=s.build(root,setup,handle?state:p,id);
        // Input belongs to the existing proximity actions, including on touchscreens.
        root.traverse(o=>{if(o.isMesh)o.raycast=passThrough});
        if(handle)handle.setVisual(root);
        else{root.position.set(p.x,p.y,p.z);gfx.scene.add(root)}
      }
      s.animate(time,dt,node);
    }
  }
  function target(scene){
    if(disposed)return null;
    const node=questEngine.state.activeDialogueCursor?.nodeId||'';
    if(scene==='sc_z1_09_last_acre_letter')return (node.includes('letter')?actors.watchDispatch:actors.partingStone).group.position;
    if(scene==='sc_z1_09_long_trestle')return (node.includes('hester')?actors.hesterGallow:actors.kivo).group.position;
    return null;
  }
  const off=bus.on('theSix:cleanup',dispose);
  function dispose(){
    if(disposed)return;
    disposed=true;off();slots.forEach(release);
  }
  return {update,dispose,target};
}
