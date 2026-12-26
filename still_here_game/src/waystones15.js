import * as T from 'three';
import {carving} from './carving15.js?v=1';
import {hide} from './hide15.js?v=1';
import {registerShrineRenderer} from 'sh/ow_shrines';
import {registerCacheRenderer} from 'sh/ow_roamers_caches';

const {sin,cos,PI}=Math;
const brass=0xc89043,iron=0x413539,oak=0x69412e,lichen=0x525632;
function lockbox(){
  const {box,rod,gem,finish}=carving();
  for(let i=0;i<4;i++)box([0x583526,oak,0x744633,0x553229][i],0,.06+i*.116,0,1.14,.109,.68);
  for(let i=-3;i<=3;i++){
    const a=i*.42;
    box(i%2?oak:0x804e2e,0,.444+.318*cos(a),.315*sin(a),1.145,.066,.141,a);
    for(const s of [-1,1])box(iron,s*.394,.444+.358*cos(a),.354*sin(a),.096,.042,.158,a);
  }
  for(const s of [-1,1]){
    rod(oak,[s*.545,.447,0],[s*.577,.447,0],.324);
    for(const z of [-.36,.36]){
      box(iron,s*.394,.244,z,.095,.489,.053);
      for(const y of [.08,.435])gem(brass,s*.394,y,z*1.07,.024,.024,.024);
    }
    for(const y of [.047,.44])box(iron,0,y,0,1.186,.064,.737);
    for(const z of [-.291,.291])box(iron,s*.549,.24,z,.08,.491,.133);
  }
  box(brass,0,.437,.383,.221,.221,.044,0,0,PI/4);
  box(iron,0,.437,.411,.158,.158,.032,0,0,PI/4);
  gem(0xffc946,0,.437,.439,.047,.073,.033);
  return finish();
}

function hearth(){
  const {rod,box,stone,finish}=carving();
  for(let i=0;i<13;i++){
    const a=2*PI*i/13;
    stone([0x655856,0x493c36,0x706356][i%3],.75*sin(a),.103,.75*cos(a),.263,.2+.051*sin(i*3),.23,0,a,.25*sin(i));
    const x=.45*sin(a),z=.45*cos(a);
    if(i%2===0)rod(0x3a2824,[x,.15,z],[-x*.78,.33+.09*sin(i),-z*.78],.104);
    stone(i%2?0xff9230:0xb43512,x,.192,z,.114,.073,.129);
  }
  for(const x of [-.83,.83])rod(oak,[x,.01,-.38],[x*.77,1.48,-.35],.048);
  rod(0x352829,[-.91,1.305,-.35],[.92,1.305,-.35],.048);
  rod(iron,[.18,1.312,-.35],[.18,.91,-.35],.017);
  stone(iron,.18,.812,-.35,.241,.205,.22);
  rod(0x6b5545,[.18,.89,-.35],[.18,.952,-.35],.224);
  for(let i=0;i<3;i++){
    const x=-1.01-i*.168;
    rod(oak,[x,.13,.18],[x-.16,.13,-.55],.095);
    box(0xc6945f,x,.13,.18,.126,.135,.02);
  }
  return finish();
}

function monument(id,tint){
  const {rod,stone,box,gem,finish}=carving();
  const pale=0x867a66,slate=0x504d4b;
  for(let i=0;i<10;i++){
    const a=i*PI/5;
    stone(i%3?slate:lichen,.651*sin(a),.082,.634*cos(a),.314,.24,.239,0,a);
    if(i%3===0)for(let j=0;j<3;j++)rod(j===1?0x909054:lichen,[.76*sin(a),0,.76*cos(a)],[.89*sin(a+j*.12),.52-j*.075,.91*cos(a)],.07,true);
  }
  for(let i=0;i<3;i++)rod(i===1?iron:slate,[0,.19*i,0],[0,.19*i+.191,0],.736-.104*i);
  rod(brass,[0,.396,0],[0,.444,0],.591);
  if(id==='ironbloom'){
    for(let i=0;i<7;i++){
      const a=2*PI*i/7,pt=(r,y)=>[r*sin(a),y,r*cos(a)];
      rod(iron,pt(.228,.48),pt(.573,1.35),.123);
      gem(i%2?brass:0xa0542d,...pt(.615,1.58),.158,.64,.092,.39,a);
      gem(tint,...pt(.536,1.127),.045,.155,.086,.39,a);
    }
  }else if(id==='windward'){
    for(let i=0;i<5;i++)stone(i%2?pale:slate,.07*sin(i*4),.61+.183*i,0,.61-.053*i,.163,.43-.023*i,.02,i*.31,.042*cos(i));
    for(const s of [-1,1])for(let i=0;i<3;i++)
      gem(i===1?0x737c81:0xaab6ae,s*(.407+.153*i),1.66-i*.154,0,.137,.713,.084,0,0,-s*(.38+i*.233));
  }else if(id==='mossheart'){
    stone(0x535c47,0,1,0,.581,.788,.508);
    for(let i=0;i<5;i++){
      const a=i*PI*.4,pt=(r,y,t)=>[r*sin(a+t),y,r*cos(a+t)];
      rod(oak,pt(.822,.113,0),pt(.437,1.127,.51),.144);
      rod(oak,pt(.437,1.127,.51),pt(.686,2.132,.93),.105,true);
      for(let j=0;j<4;j++)stone(j%2?lichen:0x819044,...pt(.511+j*.042,1.513+j*.162,.87),.168,.112,.23,0,a+.79);
    }
  }else{
    rod(slate,[0,.45,0],[0,1.2,0],.354);
    for(let i=0;i<16;i++){
      const a=i*PI/8;
      box(i%4?brass:pale,.604*sin(a),1.713+.604*cos(a),0,.224,i%4?.097:.27,.133,0,0,-a);
      if(i%4===0)gem(tint,.603*sin(a),1.713+.603*cos(a),.078,.047,.075,.035);
    }
  }
  if(id==='ironbloom')rod(iron,[0,.51,0],[0,1.263,0],.216);
  for(const s of [-1,1]){
    box(brass,0,.322,s*.65,.147,.147,.045,0,0,.785);
    gem(tint,0,.322,s*.688,.044,.073,.026);
  }
  return finish();
}

export function dressField(gfx){
  const base=hide(gfx),cache=new T.Mesh(lockbox(),base);
  cache.rotation.y=.32;
  registerCacheRenderer('cache',()=>cache.clone());
  function site({def}){
    const fire=def.kind==='campfire';
    const group=new T.Group(),light=carving();
    group.add(new T.Mesh(fire?hearth():monument(def.id,def.glow),base));
    if(fire){
      for(let i=0;i<13;i++){
        const x=.26*sin(i*2.4),z=.25*cos(i*2.4),h=.49+.31*cos(i*1.62);
        light.rod(i%2?0xff631b:0xffad2f,[x,0,z],[x*.6,h,z*.59],.136,true);
        light.gem(0xffac38,x*1.34,h+.49,z,.012,.036,.012);
      }
      light.gem(0xffe897,0,.31,0,.226,.508,.226);
    }else{
      light.gem(def.glow,0,0,0,.182,.306,.182);
      for(let j=0;j<4;j++)light.gem(def.glow,.287*sin(j*PI/2),0,.287*cos(j*PI/2),.035,.095,.035);
    }
    const glow=new T.Mesh(light.finish(),gfx.basic(0xffffff,{vertexColors:true}));
    glow.position.y=fire?.27:def.id==='mossheart'?1.98:1.728;
    const ringMat=gfx.basic(def.glow,{transparent:true,opacity:.3,depthWrite:false,blending:T.AdditiveBlending});
    const ring=new T.Mesh(new T.RingGeometry(.88,.943,40).rotateX(-PI/2),ringMat);
    ring.position.y=.095;
    group.add(glow,ring);
    Object.assign(group.userData,{glow,ring,ringMat});
    return group;
  }
  registerShrineRenderer('shrine',site);
  registerShrineRenderer('campfire',site);
}
