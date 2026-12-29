// Deterministic substitutions after road crews. Preserve pack indices, levels
// and population so a reconnect never needs to roll a new encounter.
import {zoneAt,insideWorld} from 'sh/openworld_data';
import {trackGap} from './westmarch.js?v=31';
import {caveAt} from './caveRoutes.js?v=32';
const {hypot,sin,cos,PI}=Math;
export const keepers={
  dunwold:['orven',2.76,.96,'Kilnfall'],reed:['miren',2.9,.7,'Reed Lanterns'],
  ice:['tharen',2.72,.86,'Glass Fan'],forge:['gorren',2.1,1.04,'Crucible Cross'],
  tide:['osric',2.35,.98,'Undertow'],tomb:['edran',2.88,.82,'Severance']
};
export function spread(fields,camps,kinds){
  function add(kind,name,parent,hp,speed,height,radius,extra={}){
    const base=kinds[parent];
    kinds[kind]={...base,kind,name,hp,speed,height,radius,scale:1,...extra};
  }
  const forage=[{id:'bog_sinew',chance:.35},{id:'broth',chance:.18},{id:'salve',chance:.11}];
  add('rook','Carrion Rook','moor_stray',35,4.65,1.05,.5,{loot:forage,hpPerLv:15});
  add('boar','Briarback Boar','pulled_hound',54,3.65,1.05,.61,{loot:forage});
  add('bear','Duskwood Bear','brush_prowler',83,3.1,1.45,.76,{loot:forage,hpPerLv:26});
  add('hart','Thornhart','brush_prowler',57,4,2.1,.6,{loot:forage});
  add('levy','Hollow Levy','highwayman',48,3.32,1.75,.43,{deathless:true,reach:2.1});
  add('crofter','Blighted Crofter','highwayman',39,3.55,1.72,.42,{deathless:true,hpPerLv:17});
  add('knight','Ashbound Knight','deserter',74,2.96,1.84,.49,{deathless:true,reach:2.28,defense:7});
  for(const c of camps)if(c.guardian){
    const [id,height,radius,signature]=keepers[caveAt(c.x,c.z).id];
    const [parent]=c.members[0],base=kinds[parent];
    add(id,c.guardian,parent,base.hp,base.speed*.86,height,radius,{signature,shape:'pill',loot:[{id:'salve',chance:1},{id:'kit',chance:.5},{id:'wire_scrap',chance:.65}]});
    c.members[0]=[id,...c.members[0].slice(1)];
  }
  for(const p of fields.packs){
    const {field:i,members:m,x,z}=p,lv=m[0][1],pair=m.length>=2;
    if(lv<3||hypot(x+650,z-1580)<240)continue;
    const human=kinds[m[0][0]].human;
    // Independent spatial hash; do not consume the world or loot RNG.
    let h=Math.imul(x,73856093)^Math.imul(z,19349663);
    const roll=()=>((h=Math.imul(h,1664525)+1013904223>>>0)>>>0)/4294967296;
    if(!human){
      const r=roll();
      const lead=r<.1?'rook':r<.21?'boar':r<.3?'hart':r<.38&&lv>=5?'bear':
        r<.46?'crofter':r<.54?'levy':r<.61&&lv>=6?'knight':null;
      if(lead){
        m[0][0]=lead;
        if(pair)m[1][0]=lead==='knight'?'levy':lead==='crofter'?'crofter':
          lead==='levy'?'crofter':lead==='boar'?'boar':lead==='rook'?'moor_stray':lead==='bear'?'rook':'hart';
        if(m.length===3)m[2][0]=lead==='knight'?'crofter':'moor_stray';
      }
    }
    if(!pair||lv<4)continue;
    const leader=m[0][0],crew=kinds[leader].human;
    const hunt=!crew&&['pulled_hound','moor_stray','brush_prowler','silt_hound','mire_stalker'].includes(leader);
    if(!crew&&!hunt)continue;
    const road=trackGap(x,z)<9||Math.abs(x+650)<24;
    const ambush=road&&i%3!==1;
    if(!ambush && roll()>.54)continue;
    const ang=roll()*PI,dx=sin(ang),dz=cos(ang);
    // Shared waypoints preserve the authored formation. Reject entire routes
    // near a safe area or border, including the outside member of the pack.
    const route=ambush?[[0,0]]:[[-17,0],[-5,6],[18,1],[6,-6]].map(([a,b])=>[a*dx+b*dz,a*dz-b*dx]);
    const safe=(a,b)=>insideWorld(a,b)&&zoneAt(a,b).id==='Z1'&&fields.safePath(a,b);
    if(!route.every(([u,v],j)=>{
      const [w,q]=route[(j+1)%route.length];
      for(let t=0;t<=1;t+=.2)for(const [,,ox,oz] of m)
        if(!safe(x+ox+u+(w-u)*t,z+oz+v+(q-v)*t))return false;
      return true;
    }))continue;
    p.travel={type:ambush?'ambush':hunt?'hunt':'patrol',route};
  }
}
export function walkPack(e,tg,d,dt,move,pack,aggro){
  const team=e.team;if(!team)return false;
  if(team.type==='ambush'){
    if(d<18&&tg.alive){
      for(const other of pack)if(other.camp===e.camp&&other.alive&&other.state==='idle'){
        other.spring=.84;aggro(other,'ambush');
      }
    }else e.yaw+=.14*dt;
    return true;
  }
  // If a member is fighting the others break formation to assist.
  if(d<19&&tg.alive&&pack.some(o=>o!==e&&o.alive&&o.camp===e.camp&&o.awake)){
    aggro(e,'pack');return true;
  }
  if(d<21&&tg.alive)return false;
  const [dx,dz]=team.route[team.next];
  if(move(e,e.home.x+dx,e.home.z+dz,(team.type==='hunt'?1.95:1.45),dt)<.12)
    team.next=(team.next+1)%team.route.length;
  return true;
}
const colors={rook:0xff9252,boar:0xff803c,hart:0xffcd71,bear:0xef734e,
 levy:0x85ede6,crofter:0xafe55a,knight:0xe6ac59,orven:0xff7c32,miren:0xe1db58,
 tharen:0x84ecff,gorren:0xff522f,osric:0x3ae5c1,edran:0xf59abc};
export const tint=kind=>colors[kind];
const reach={rook:10,boar:8,hart:7,bear:3.5,levy:4.6,crofter:3,knight:4.3,
 orven:5.2,miren:11,tharen:10,gorren:7,osric:8,edran:9};
// Warnings and damage share these exact shapes, fixed at the beginning of
// the windup. Positive Z is forward in local combat space.
export function shapes(a){
  const y=a.yaw;
  const disk=(x,z,r,hole=0)=>({x,z,r,hole});
  const bar=(angle,length,width,back=0)=>({x:a.x,z:a.z,angle,length,width,back});
  const line=(w,l=a.d)=>bar(y,l,w);
  switch(a.k){
    case 'rook':return [disk(a.tx,a.tz,1.6)];
    case 'boar':return [line(1.08,a.d+.6)];
    case 'hart':return [line(.82,a.d+1)];
    case 'bear':return [disk(a.x,a.z,3.6)];
    case 'levy':return [line(.92,5)];
    case 'crofter':return [disk(a.tx,a.tz,1.8)];
    case 'knight':return [disk(a.x,a.z,4.45,1.7)];
    case 'orven':return [disk(a.x,a.z,5.4,2.05)];
    case 'miren':return [-1,0,1].map(s=>disk(a.tx+s*3.3*cos(y),a.tz-s*3.3*sin(y),1.49));
    case 'tharen':return [-.69,0,.69].map(u=>bar(y+u,10,.76));
    case 'gorren':return [bar(y,7,1,7),bar(y+PI/2,7,1,7)];
    case 'osric':return [disk(a.x,a.z,8,2.45)];
    case 'edran':return a.second?[{...bar(y,6,1.23,6),x:a.tx,z:a.tz}]:[bar(y,9,1.23,1)];
    default:return [];
  }
}
export function inside(p,q){
  const dx=q.x-p.x,dz=q.z-p.z;
  if(p.r){const d=hypot(dx,dz);return d>=p.hole&&d<=p.r;}
  const u=dx*sin(p.angle)+dz*cos(p.angle);
  return u>=-p.back&&u<=p.length&&Math.abs(dx*cos(p.angle)-dz*sin(p.angle))<=p.width;
}
export function wildStep(e,dt,tg,d,roster,strike){
  const k=e.kind;
  if(e.spring>0){e.spring=Math.max(0,e.spring-dt);e.state='chase';return true;}
  if(!reach[k])return false;
  if(e.rest>0){e.rest=Math.max(0,e.rest-dt);return true;}
  if(!e.cast39){
    e.next39=(e.next39??(e.guardian?.7:.24))-dt;
    if(e.next39>0||d>reach[k]||e.windup>0)return false;
    const {x,z,yaw}=e;
    const duration=e.guardian?1.58:k==='rook'?1.12:1.03;
    e.cast39={k,x,z,yaw,d,tx:tg.x,tz:tg.z,t:0,duration};
    e.state='attack';
  }
  const a=e.cast39;a.t+=dt;e.yaw=a.yaw;
  const dash=k==='boar'||k==='rook'||k==='hart';
  const u=Math.max(0,Math.min(1,(a.t/a.duration-.67)/.33));
  if(dash){
    e.x=a.x+(a.tx-a.x)*u;e.z=a.z+(a.tz-a.z)*u;e.moving=u>0;
  }
  if(a.t<a.duration)return true;
  const areas=shapes(a);
  for(const q of roster)if(q.alive&&areas.some(p=>inside(p,q)))strike(e,q,e.guardian?1.34:1.08);
  // A final blade drops across the first cut, giving a second dodge window.
  if(k==='edran'&&!a.second){
    e.cast39={...a,t:0,yaw:a.yaw+PI/2,second:true,duration:1.12};return true;
  }
  e.cast39=null;e.rest=k==='rook'?2.35:dash?1.23:.78;
  e.atkCd=.75;e.next39=e.guardian?(e.hp<e.maxHp*.5?3.6:5.1):5.8;
  return true;
}
export function clearWild(e){e.cast39=null;e.rest=e.spring=0;e.next39=undefined;}
