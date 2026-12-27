import {icon} from './items.js?v=1';
import {SLOT_NAMES} from 'sh/rpg';

const labels={all:'All',equipment:'Gear',consumable:'Supplies',material:'Materials',quest:'Quest'};
const bonuses={attack:'Attack',maxHp:'Max HP',defense:'Defense'};
export function createBag(tile,visual,label,player,comparison){
 let selected,filter='all';
 function click(b){
   if(b.dataset.filter){filter=b.dataset.filter;selected=null;return true}
   if(b.dataset.cell){selected=b.dataset.cell;return true}
   return false;
 }
 function draw(panel,snap,el){
   const rows=snap.inventory.filter(b=>filter==='all'||filter===b.item.kind);
   const current=rows.find(b=>b.id===selected)||rows[0];
   selected=current?.id;
   const bar=el(panel,'div',null,'bagBar');
   el(bar,'span','Backpack');el(bar,'small',snap.inventory.length+' / 30 slots');
   const filters=el(panel,'div',null,'filters');
   for(const [key,name] of Object.entries(labels)){
     const b=el(filters,'button',name);
     b.dataset.filter=key;b.setAttribute('aria-pressed',filter===key);
   }
   const grid=el(panel,'div',null,'bagGrid');
   for(const {item,id,qty} of rows){
     const b=el(grid,'button',null,'cell '+item.kind+(id===selected?' on':''));
     b.dataset.cell=id;b.setAttribute('aria-pressed',id===selected);b.setAttribute('aria-label',label(id)+', '+qty);
     b.innerHTML=item.kind==='equipment'?tile(id):icon(id);
     if(qty>1)el(b,'b',qty);
   }
   for(let i=rows.length;i<Math.max(30,Math.ceil(rows.length/6)*6);i++)el(grid,'i',null,'cell vacant');
   const details=el(panel,'div',null,'details');
   if(!current){el(details,'p',filter==='all'?'Your bag is empty.':'No items in this category.');return}
   const {id,item,qty}=current;
   const head=el(details,'div',null,'detailHead');
   const kind=SLOT_NAMES[item.slot]||labels[item.kind];
   el(head,'small',kind+(item.maxStack?'  ·  '+qty+' / '+item.maxStack:''));
   if(item.sell)el(head,'small',item.sell+'c each');
   el(details,'strong',label(id));
   const stats=Object.entries(item.stats||{}).map(([k,n])=>k==='critChance'?'+'+Math.round(n*100)+'% Crit chance':'+'+n+' '+(bonuses[k]||k)).join('   ·   ');
   if(stats)el(details,'div',stats,'bonus');
   if(item.kind==='equipment'){
     const cmp=el(details,'div',null,'compare20');
     el(cmp,'small','Wearing · '+(label(snap.equipment[item.slot])||'Empty slot'));
     const changes=comparison(id);
     for(const {text,gain} of changes)el(cmp,'span',text,gain?'gain':'loss');
     if(!changes.length)el(cmp,'span','No stat change');
   }
   const tip=id==='otis_sword'&&visual(id)==='hammer'?'A heavy iron head on a leather-bound haft.':item.tip||'';
   el(details,'p',stats?tip.split(' +')[0]:tip);
   if(item.perk)el(details,'div','Perk · '+item.perk.title+': '+item.perk.desc,'bonus');
   const actions=el(details,'div',null,'bagActions');
   if(item.kind==='equipment'){
     el(actions,'button','Inspect').dataset.item=id;
     el(actions,'button','Equip').dataset.wear=id;
   }else if(item.kind==='consumable'){
     const full=!!item.heal&&player.hp>=player.maxHp;
     const b=el(actions,'button',full?'Health full':'Use');
     b.dataset.use=id;b.disabled=full||!player.alive;
   }
 }
 return {draw,click,reset(){selected=null;filter='all'}};
}
