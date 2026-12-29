import {icon} from './items.js?v=1';
import {protectedItem,toggleProtection} from './locks.js?v=35market';
import {SLOT_NAMES,formatCoin} from 'sh/rpg';

const labels={all:'All',equipment:'Gear',consumable:'Supplies',material:'Materials',quest:'Quest',saved:'★'};
const bonuses={attack:'Attack',maxHp:'Max HP',defense:'Defense'};
export function createBag(tile,visual,label,player,comparison,skillName,family){
 let selected,filter='all',order='type',query='';
 const kinds=Object.keys(labels);
 function displayName(row){return label(row.id)||row.item.name}
 function visible(inventory){
   const term=query.toLowerCase().trim();
   const result=inventory.filter(({id,item})=>
    (filter==='all'||filter===item.kind||filter==='saved'&&protectedItem(id))&&
    (!term||[label(id),SLOT_NAMES[item.slot],item.kind,family(id),skillName(id),item.perk?.title]
      .filter(Boolean).join(' ').toLowerCase().includes(term)));
   return result.sort((a,b)=>{
    if(order==='type'){
     const d=kinds.indexOf(a.item.kind)-kinds.indexOf(b.item.kind)||
       (a.item.slot||'').localeCompare(b.item.slot||'');
     if(d)return d;
    }else if(order==='qty'&&a.qty!==b.qty)return b.qty-a.qty;
    return displayName(a).localeCompare(displayName(b));
   });
 }
 function click(b){
   if(b.dataset.protect){toggleProtection(b.dataset.protect);return true}
   if(b.dataset.filter){filter=b.dataset.filter;selected=null;return true}
   if(b.dataset.cell){selected=b.dataset.cell;return true}
   return false;
 }
 function draw(panel,snap,el){

   const bar=el(panel,'div',null,'bagBar');
   const {used,capacity,over}=snap.bag;
   el(bar,'span','Backpack');el(bar,'small',used+' / '+capacity+' slots');
   if(over)el(panel,'div','Overburdened · Free '+over+' slot'+(over===1?'':'s')+' to run and dodge.','bagLoad over');
   else if(used===capacity)el(panel,'div','Bag full · Another stack means walking only.','bagLoad');
   const tools=el(panel,'div',null,'bagTools');
   const search=el(tools,'input');search.type='search';search.placeholder='Find item, slot or skill';
   search.setAttribute('aria-label','Search inventory');search.value=query;
   const sort=el(tools,'select');sort.setAttribute('aria-label','Sort inventory');
   for(const [key,name] of [['type','Type'],['name','Name'],['qty','Stack size']]){
     const opt=el(sort,'option',name);opt.value=key;
   }
   sort.value=order;
   const filters=el(panel,'div',null,'filters');
   for(const [key,name] of Object.entries(labels)){
     const b=el(filters,'button',name);
     if(key==='saved')b.setAttribute('aria-label','Protected items');
     b.dataset.filter=key;b.setAttribute('aria-pressed',filter===key);
   }
   const results=el(panel,'div',null,'bagResults');
   search.oninput=()=>{query=search.value;selected=null;render()};
   sort.onchange=()=>{order=sort.value;render()};
   render();
   function render(){
   results.replaceChildren();
   const rows=visible(snap.inventory);
   const current=rows.find(b=>b.id===selected)||rows[0];
   selected=current?.id;
   const grid=el(results,'div',null,'bagGrid');
   const overflow=new Set(snap.inventory.slice(capacity).map(row=>row.id));
   for(const {item,id,qty} of rows){
     const b=el(grid,'button',null,'cell '+item.kind+(id===selected?' on':''));
     if(overflow.has(id))b.classList.add('overflow');
     b.dataset.cell=id;b.setAttribute('aria-pressed',id===selected);b.setAttribute('aria-label',label(id)+', '+qty);
     b.innerHTML=item.kind==='equipment'?tile(id):icon(id);
     if(qty>1)el(b,'b',qty);
     if(protectedItem(id))el(b,'span','★','pin');
     if(item.kind==='equipment'&&comparison(id).some(d=>d.gain))el(b,'span','↑','gainBadge');
   }
   if(filter==='all'&&!query)for(let i=rows.length;i<capacity;i++)el(grid,'i',null,'cell vacant');
   const details=el(results,'div',null,'details');
   if(!current){el(details,'p',query?'No matches. Try another item or skill.':filter==='saved'?'Star an item to protect it from sale.':filter==='all'?'Your bag is empty.':'No items in this category.');return}
   const {id,item,qty}=current;
   const head=el(details,'div',null,'detailHead');
   const kind=SLOT_NAMES[item.slot]||labels[item.kind];
   el(head,'small',kind+(item.maxStack?'  ·  '+qty+' / '+item.maxStack:''));
   if(item.sell)el(head,'small',formatCoin(item.sell)+' each');
   if(item.kind!=='quest'&&!item.starter){
     const star=el(head,'button',protectedItem(id)?'★ Protected':'☆ Protect','protect');
     star.dataset.protect=id;star.setAttribute('aria-pressed',protectedItem(id));
     star.setAttribute('aria-label',protectedItem(id)?'Allow sale':'Protect from sale');
   }
   el(details,'strong',label(id));
   const stats=Object.entries(item.stats||{}).map(([k,n])=>k==='critChance'?'+'+Math.round(n*100)+'% Crit chance':'+'+n+' '+(bonuses[k]||k)).join('   ·   ');
   if(skillName(id))el(details,'div','Weapon skill · '+skillName(id),'weaponName');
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
     el(actions,'button','Try on').dataset.item=id;
     el(actions,'button','Equip').dataset.wear=id;
   }else if(item.kind==='consumable'){
     const full=!!item.heal&&player.hp>=player.maxHp;
     const b=el(actions,'button',full?'Health full':'Use');
     b.dataset.use=id;b.disabled=full||!player.alive;
   }
 }
 }
 return {draw,click,reset(){selected=null;filter='all';query=''}};
}
