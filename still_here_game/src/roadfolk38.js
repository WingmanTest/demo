// Field encounters use existing home slots. No changes to quest packs or IDs.
import {trackGap,sites} from './westmarch.js?v=31';
import {street} from './lanes11.js?v=1';
import {ZONES} from 'sh/openworld_data';

const supplies=[{id:'salve',chance:.12},{id:'wire_scrap',chance:.11}];
const common={human:true,shape:'human',height:1.75,scale:1,radius:.43,xpPerLv:6,atkPerLv:2,defPerLv:1};
export const roadfolk={
  highwayman:{...common,kind:'highwayman',name:'Hedge Highwayman',hp:48,hpPerLv:21,
    attack:7,defense:3,speed:3.7,xp:16,reach:1.85,
    loot:[...supplies,{id:'peatcutter_axe',chance:.02}]},
  deserter:{...common,kind:'deserter',name:'Greycoat Deserter',hp:62,hpPerLv:22,
    attack:8,defense:5,speed:3.05,xp:20,reach:2.95,
    loot:[...supplies,{id:'kit',chance:.06},{id:'corded_girdle',chance:.025}]},
  poacher:{...common,kind:'poacher',name:'Briar Poacher',hp:40,hpPerLv:18,
    attack:6,defense:2,speed:3.6,xp:17,reach:10.5,
    loot:[{id:'bog_sinew',chance:.24},{id:'broth',chance:.14},{id:'lantern_charm',chance:.02}]}
};
export function settleRoads(packs){
  for(const {x,z,members,field} of packs){
    if(members[0][1]<3 || Math.hypot(x+650,z-1580)<240)continue;
    const lane=street(x,ZONES[0]);
    const road=trackGap(x,z)<9 || Math.abs(x+650)<30 || (lane && Math.abs(lane[0]-z)<35);
    const watch=sites.some(p=>p.form==='watch' && Math.hypot(x-p.x,z-p.z)<120);
    const roll=(Math.imul(field+71,0x9e3779b1)>>>0)%100;
    if(roll>=(watch?75:road?56:21))continue;
    const lead=watch?'deserter':road?'highwayman':(field%3===0?'deserter':'poacher');
    members[0][0]=lead;
    if(members.length>1){
      // Hunters travel with a hound. A road crew has at most one ranged attacker.
      members[1][0]=lead==='poacher'?'pulled_hound':lead==='deserter'?'highwayman':field%2?'poacher':'moor_stray';
    }
    if(members.length===3)members[2][0]='moor_stray';
  }
}
export const THROW_TIME=1.15;
export const warningFor=e=>e.kind==='poacher'&&e.aim?THROW_TIME:e.kind==='deserter' ? .88 : .6;
export function beginSwing(e,tg){
  e.aim=e.kind==='poacher'&&Math.hypot(tg.x-e.x,tg.z-e.z)>3
    ? {x:tg.x,z:tg.z,nr:tg.nr}:null;
  e.windup=warningFor(e);
}
// Lock a point, not a homing shot. Moving to another player during the
// windup must never cause an untelegraphed hit on that player.
export function misses(e,tg){
  if(e.kind!=='poacher')return false;
  if(!e.aim)return Math.hypot(tg.x-e.x,tg.z-e.z)>3.3;
  return e.aim.nr!==tg.nr || Math.hypot(tg.x-e.aim.x,tg.z-e.aim.z)>1.15;
}
