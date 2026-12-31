// Scene 07 presentation only. Frame the whole roll without asking the player
// to inspect it. A local rescue snapshot owns the pose, never the shared boss.
import * as T from 'three';
import {makeSpeaker} from './storyCast43.js';
import {carving} from './carving15.js?v=1';
import {stampEye} from './dominion45.js';
import {mergeGeometries} from '../vendor/three/addons/utils/BufferGeometryUtils.js';

const {sin,cos,PI}=Math;
const bronze=0xc18b51,linen=0xf2d4a6,edge=0x504237,iron=0x353840;
const profile=[[-.52,.014],[-.425,.133],[-.29,.242],[-.145,.308],[.015,.344],
  [.135,.356],[.21,.359],[.285,.361],[.36,.358],[.412,.31],[.43,.15],[.44,.025]];
// Positions expressed in the rescue group's local frame. The upper left
// shield carries the dent. The layout carries no implied owner for the dent.
const layout=[
  [-.82,-.415,-.13],[-.022,-.305,.106],[.795,-.38,.19],
  [-.855,.595,-.18],[-.036,.735,.06],[.805,.592,.224]
];

function panel(){
  const pos=[],colors=[],faces=[],tint=new T.Color();
  function quad(c,a,b,d,e){
    const i=pos.length/3;
    tint.set(c);
    for(const v of [a,b,d,e]){pos.push(...v);colors.push(tint.r,tint.g,tint.b);}
    faces.push(i,i+1,i+2,i,i+2,i+3);
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(faces);g.computeVertexNormals();return g;
  }
  return {quad,finish};
}

function shield(i){
  const b=carving(),{quad,finish}=panel();
  const red=[0x842733,0x5c2628,0x843333,0x55282e,0x62212c,0x803031][i];
  for(const side of [-1,1]){
    const dent=i===0&&side===-1;
    function point(u,y,h=0){
      const groove=dent?Math.exp(-(((y-.207)/.059)**2))*Math.min(1,u/.275)**4:0;
      return [side*(u+.012+(.026*cos(i*3))*y+.005*sin(y*17+i))+.012*sin(y*22+i),y-side*.011,
        h+.049-.38*u*u-.085*groove+side*.012*y];
    }
    const rows=profile.map(([y,w],j)=>{
      const notch=dent&&j===6?.069:0;
      const end=w-notch;
      const crack=.003+.014*(1+sin(j*11+i))*.5;
      return [point(crack,y,-.034),point(crack,y,.003),point(crack+.014,y,.013),
        point(end*.40,y,.015),point(end*.69,y,.012),point(end*.84,y,.009),
        point(end*.88,y,.014),point(end*.93,y,.022),point(end,y,.015),point(end,y,-.042)];
    });
    for(let j=1;j<rows.length;j++){
      const a=rows[j-1],v=rows[j];
      const tones=[0x352622,0xb08457,red,new T.Color(red).multiplyScalar(.8),red,
        0xd1a16d,edge,dent&&j===6?0x7a5a49:bronze,iron,0x382821];
      for(let k=0;k<a.length;k++){
        const t=(k+1)%a.length;
        const corners=[a[k],a[t],v[t],v[k]];
        quad(tones[k],...(side===1?corners:corners.reverse()));
      }
      if(j>1&&j<10&&j%2===0)b.gem(linen,...v[7],.015,.015,.016);
    }
    // A split iron boss with a rubbed bronze seat on each half. Dark holes
    // above the boss are where the field badges were taken.
    for(let j=0;j<12;j++){
      const circle=(k,r,h)=>{
        const a=PI*(k/12-.5);
        return point(.004+r*cos(a),.046+r*sin(a),h);
      };
      const rings=[[.152,.023],[.147,.042],[.124,.044],[.102,.082],[.067,.114],[0,.13]];
      for(let k=1;k<rings.length;k++){
        const f=t=>circle(t,...rings[k-1]),g=t=>circle(t,...rings[k]);
        const vs=[f(j),f(j+1),g(j+1),g(j)];
        quad([edge,edge,bronze,0x696466,0x514f55,0x373941][k],...(side===1?vs:vs.reverse()));
      }
    }
    // Scrapes in the paint follow the grain, with different wear on every half.
    for(let k=0;k<14;k++){
      const f=i*11+k*37+side*6;
      const u=.054+.093*(1+sin(f)),y=.065+.251*cos(f*4);
      const t=point(u,y,.019);
      b.gem(k%4?0x492222:0x9e6742,...t,.002+.003*(1+sin(f)),.01+.022*(1+cos(f)),.003,0,0,.17*sin(f));
    }
    for(const y of [.258,.335])b.gem(0x291b1c,...point(.05,y,.017),.018,.017,.012);
    const p=(x,y)=>point(x,y,.021);
    for(const y of [-.161,-.213])b.rod(y===-.161?linen:bronze,p(.03,y-.081),p(.175,y+.024),.011);
    for(let k=0;k<4;k++){
      const u=.16+.027*k, y=.17+.03*sin(k*7+i);
      b.rod(0x542730,p(u,y),p(u-.029,y-.087-.047*cos(k)),.005);
    }
  }
  const pieces=[finish(),b.finish()],g=mergeGeometries(pieces);
  pieces.forEach(m=>m.dispose());return g;
}

function bed(){
  const b=carving();
  for(let i=0;i<79;i++){
    const x=1.37*sin(i*7.16),z=.16+1.16*cos(i*3.1);
    b.stone([0x3f3833,0x564d44,0x252328,0x696054][i%4],x,.018,z,.14+.11*cos(i),.047,.157,.06,i);
  }
  for(let i=0;i<13;i++){
    const x=1.34*sin(i*4.4),z=.15+1.12*cos(i*3.25);
    b.box(i%2?0x312a26:0x211d1d,x,.048,z,.08,.087,.35+.21*sin(i*.8),.09,i);
  }
  // The broken restraint carries the same die as the Whistler's iron.
  b.box(iron,1.315,.102,1.115,.204,.175,.452);
  for(const z of [.88,1.35])b.box(iron,1.315,.17,z,.2,.33,.077);
  stampEye(b,1.315,.204,1.39,.118);
  return b.finish();
}

// Sample a ridged oilcloth that pulls away toward the right side of the
// bed, gathering into narrower folds. Reuse buffers throughout the reveal.
function oilcloth(){
  const g=new T.PlaneGeometry(1,1,48,24),a=g.attributes.position;
  const colors=[];
  for(let j=0;j<=24;j++)for(let i=0;i<=48;i++){
    const c=new T.Color(j===1||j===23||i===1||i===47?0x947955:0x474b40);
    colors.push(...c.multiplyScalar(.79+.18*sin(i*7+j*6)+.19*cos(i*.69)).toArray());
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  function fold(t){
    const eased=t*t*(3-2*t);
    for(let j=0;j<=24;j++)for(let i=0;i<=48;i++){
      const u=i/48,v=j/24;
      const x=1.52-(1-u)*(3.08-2.8*eased)+.064*sin(v*7+u)*eased;
      const crease=sin(u*PI*9+.67*sin(13*v+u)+1.1*sin(5*u+v));
      const z=-1.145+2.61*v+.053*sin(12*u+v)+.033*sin(28*u+12*v);
      const edge=Math.min(1,Math.min(u,1-u,v,1-v)*13);
      const base=(.617-.157*v+.093*cos(4*PI*v-2.23)+.033*sin(10*u+v))*(.09+.91*edge);
      const y=.05+base*(1-eased**12)+(.025+.075*eased)*crease+
        .087*eased+.24*sin(PI*t)*(1-u)+.022*sin(v*29+u*13);
      a.setXYZ(j*49+i,x,y,z);
    }
    a.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
  }
  fold(0);
  return {g,fold};
}

export function createWardRoll(gfx){
  const root=new T.Group(),pieces=[],mat=gfx.lambert(0xffffff,{vertexColors:true,side:T.DoubleSide});
  root.name='Ithval · the six shields';
  const detail=bed();
  const ranges=[];
  layout.forEach(([x,z,yaw],i)=>{
    const g=shield(i);
    g.rotateX(i<3?-1.03:-1.21);g.rotateY(yaw);
    g.translate(x,i<3?.336:.246,z);
    ranges.push({x,z,start:pieces.reduce((s,o)=>s+o.index.count,0),count:g.index.count});
    pieces.push(g);
  });
  const assembled=mergeGeometries(pieces);
  pieces.forEach(g=>g.dispose());
  const shields=new T.Mesh(assembled,mat),ash=new T.Mesh(detail,mat);
  const sheet=oilcloth(),cover=new T.Mesh(sheet.g,mat);
  shields.name='Split Ward shields';cover.name='Oilcloth';ash.name='Ash and broken staple';
  root.add(ash,shields,cover);
  let amount=-1;
  function reveal(value){
    const t=T.MathUtils.clamp(value,0,1);
    if(t===amount)return;
    shields.visible=t>0;sheet.fold(t);amount=t;
  }
  reveal(0);
  return {root,reveal,ranges,dispose(){
    root.removeFromParent();assembled.dispose();detail.dispose();sheet.g.dispose();mat.dispose();
  }};
}

// The caller supplies local state and owns the outer group. No quest mutation,
// item transfer, reward grants, ambient timers or global event listeners.
export function makeIthvalScene(setup){
  const scout=makeSpeaker('tareth_hald',setup);
  if(!scout)return null;
  const root=new T.Group(),roll=createWardRoll(setup.gfx);
  root.name='Ithval · behind the cairn';root.visible=false;
  root.add(roll.root,scout.body);
  scout.body.position.set(-.83,0,-1.19);scout.body.rotation.y=.34;
  const hands=['hand_r','hand_l'].map(n=>scout.inner.getObjectByName(n));
  const rope=carving();
  for(let k=0;k<3;k++)for(let i=0;i<16;i++){
    const pt=j=>[.126*cos(j*PI/8),.076*sin(j*PI/8),k*.021-.021];
    rope.rod(k===1?0x765338:0xb88c5a,pt(i),pt(i+1),.014);
  }
  rope.stone(0xb38b5b,0,.042,.046,.04,.044,.055);
  const knot=new T.Mesh(rope.finish(),setup.gfx.lambert(0xffffff,{vertexColors:true}));
  root.add(knot);knot.name='Wrist knot';
  const target=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),q=new T.Quaternion(),r=new T.Quaternion();
  function aim(joint,child,p,weight){
    joint.getWorldPosition(a);child.getWorldPosition(b);
    b.sub(a).normalize();target.copy(p).sub(a).normalize();
    joint.parent.getWorldQuaternion(r).invert();
    q.setFromUnitVectors(b.applyQuaternion(r),target.applyQuaternion(r)).multiply(joint.quaternion);
    joint.quaternion.slerp(q,weight);
  }
  const mark=new T.Vector3(),neck=scout.inner.getObjectByName('head');
  const finger=scout.inner.getObjectByName('middle_03_r');
  let progress=0,first=true,disposed=false;
  function update(dt,{visible=true,freed=false,standing=false,handPause=false}){
    if(disposed)return;
    root.visible=visible;
    if(!visible){first=true;scout.update(0,{visible:false});return;}
    progress=first||!freed?Number(freed):Math.min(1,progress+Math.max(dt,0)/.91);
    first=false;
    roll.reveal(progress);
    knot.visible=!freed;
    scout.update(dt,{visible:true,kneeling:!freed||!standing||handPause,facingWest:true},{transferred:true});
    if(!freed||handPause){
      neck.rotateX(freed?.77:.47);
      if(freed)neck.rotateY(-.51);
      for(let i=0;i<2;i++){
        const hand=hands[i],elbow=hand.parent,upper=elbow.parent;
        if(freed&&i===1)continue;
        if(!freed)scout.body.localToWorld(mark.set(i?.127:-.127,.703,.09));
        else root.localToWorld(mark.set(-1.102,.671,-.961));
        aim(upper,elbow,mark,.84);
        if(!freed)scout.body.localToWorld(mark.set(i?.047:-.047,.786,.305));
        else root.localToWorld(mark.set(-1.08,.49,-.531));
        aim(elbow,hand,mark,1);
        if(freed){
          root.localToWorld(mark.set(-1.096,.436,-.655));
          aim(hand,finger,mark,1);
        }
      }
      if(!freed){
        hands[0].getWorldPosition(a);hands[1].getWorldPosition(b);
        knot.position.copy(root.worldToLocal(a.lerp(b,.5)));
        knot.rotation.y=scout.body.rotation.y;
      }
    }
  }
  return {root,roll,update,dispose(){
    if(disposed)return;
    disposed=true;root.removeFromParent();scout.dispose();roll.dispose();knot.geometry.dispose();knot.material.dispose();
  }};
}
