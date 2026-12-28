// One personal pickup window for all nearby enemy and group-boss pouches.
// Drop rolls, ownership, quest credit and timers stay with their source.
import {formatCoin, SLOT_NAMES} from 'sh/rpg';
import {itemView, icon} from './gear20/items.js?v=1';

const key = 'sh_open_loot_nearby_v1';
const purse = `<svg aria-hidden="true" viewBox="0 0 48 48" fill="#63432e" stroke="#dfbf83" stroke-width="1.4" stroke-linejoin="round">
 <path d="M19 16 13 6l8 2 4-4 4 4 7-2-7 10c3 6 13 11 11 20-2 10-30 10-32 0-2-9 8-14 11-20Z"/>
 <path d="M14 35q-1-6 7-15M21 9l2 5m6-5-3 5m3 7 4 6" fill="none" stroke="#a07748"/>
 <path d="M16 15h16v3H16zM25 24l5 7-5 7-5-7z" fill="#d1a25e"/><path d="m30 17 7 4-1 6" fill="none"/>
</svg>`;
const coins = `<svg aria-hidden="true" viewBox="0 0 48 48" fill="#86492b" stroke="#e5b676" stroke-width="1.5">
 <path d="M6 25v11c0 6 26 6 26 0V25"/><ellipse cx="19" cy="25" rx="13" ry="4"/>
 <path d="M6 30c0 6 26 6 26 0" fill="none"/>
 <circle cx="30" cy="20" r="13" fill="#bf7841"/><circle cx="30" cy="20" r="10" fill="#60331e"/>
 <path d="m30 13 5 7-5 7-5-7Z" fill="#edc78b"/>
</svg>`;
const typeOf = it => SLOT_NAMES[it.slot] || ({material:'Material', consumable:'Supply', quest:'Quest item'})[it.kind] || 'Item';
function part(parent,tag,text,cls) {
  const el=document.createElement(tag);
  if (cls) el.className=cls;
  if (text!=null) el.textContent=text;
  parent.append(el);
  return el;
}

export function createLoot({rpg,skills,player,input,camera,ui,emit,engaged,radius}) {
  const {itemLabel,comparison,tile}=itemView(rpg,skills);
  const ground=new Map(), nearby=[], dismissed=new WeakSet();
  let selected, auto=false, dirty=true, blocked=false, busy=false, idle=0, scan=0, seconds=-1;
  try {auto=localStorage.getItem(key)==='1';} catch {}
  const prompt=part(document.body,'button');
  prompt.id='nearLoot'; prompt.hidden=true;
  prompt.innerHTML=purse+'<span>Loot<small></small></span>';
  const panel=part(document.body,'dialog');
  panel.id='lootPanel';
  panel.setAttribute('aria-labelledby','lootTitle');
  panel.innerHTML=`
    <header><i>${purse}</i><div><small>Personal loot</small><h2 id="lootTitle"></h2></div>
      <button class="lpClose" aria-label="Close loot">×</button></header>
    <div class="lpMeta"><span></span><time></time></div>
    <div class="lpSecured"></div>
    <div class="lpScroll"><div class="lpRows"></div><section aria-live="polite"></section></div>
    <div class="lpLoad" role="status"></div>
    <div class="lpNote" role="status"></div>
    <label><input type="checkbox"><span>Open automatically nearby</span></label>
    <footer><button class="lpTake">Take selected</button><button class="lpAll">Take all</button></footer>`;
  const $=s=>panel.querySelector(s);
  const rows=$('.lpRows'), detail=$('section'), note=$('.lpNote'), toggle=$('input');
  const take=$('.lpTake'), all=$('.lpAll'), clock=$('time');
  toggle.checked=auto;
  toggle.onchange=()=>{
    auto=toggle.checked;
    try {localStorage.setItem(key,auto?'1':'0');} catch {}
  };
  function add(p,list,life) {
    ground.set(p,{list,life});
    list.push(p);
    scan=0;
  }
  function remove(p) {
    const entry=ground.get(p);
    if (!entry) return;
    ground.delete(p);
    const index=entry.list.indexOf(p);
    if(index>=0) entry.list.splice(index,1);
    p.g.removeFromParent();
    // Pouch meshes own their geometries. The materials are shared.
    for(const mesh of p.g.children) mesh.geometry?.dispose();
    scan=0;
  }
  const inRange=p=>ground.has(p) && p.t>.5 && p.t<=ground.get(p).life &&
    Math.hypot(p.x-player.x,p.z-player.z)<=radius;
  const unavailable=()=>blocked || player.locked || !player.alive || player.hp<=0 ||
    document.body.matches('.shBossFocus,.dlg') ||
    !!document.querySelector('#nmMap.on,#socialSheet.on,#mmoChatFull.on,#owdrawer.on') || engaged();
  function room(it) {
    if (!it) return 0;
    return it.stackable ? Math.max(0,(it.maxStack||99)-rpg.getCount(it.id)) : Number(!rpg.owns(it.id));
  }
  function contents() {
    const byId=new Map();
    for(const p of nearby){
      for(const entry of p.items) byId.set(entry.id,(byId.get(entry.id)||0)+entry.qty);
      if(p.copper) byId.set('coin',(byId.get('coin')||0)+p.copper);
    }
    return [...byId].map(([id,qty])=>{
      const it=rpg.getItem(id), coin=id==='coin';
      return {id,qty,it,coin,can:coin?qty:Math.min(qty,room(it)),
        priority:coin?3:it?.kind==='equipment'?0:it?.kind==='consumable'?1:2};
    }).sort((a,b)=>a.priority-b.priority);
  }
  function render() {
    const entries=contents();
    const pick=entries.find(row=>row.id===selected)||entries.find(row=>row.can)||entries[0];
    selected=pick?.id;
    const source=new Set(nearby.map(p=>p.from));
    $('#lootTitle').textContent=source.size===1?nearby[0].from:'Nearby spoils';
    const {used,capacity,over}=rpg.getBagLoad();
    const added=entries.filter(row=>row.can && !row.coin && !rpg.getCount(row.id)).length;
    $('.lpMeta span').textContent=nearby.length+' pouch'+(nearby.length===1?'':'es')+'  ·  Bag '+used+' / '+capacity;
    $('.lpLoad').textContent=over?'Overburdened · Walking only':used+added>capacity?'Take all → '+(used+added)+' / '+capacity+' slots · Walking only':'';
    const secured=nearby.map(p=>p.secured || p.reward?.signatureDrop).filter(Boolean);
    $('.lpSecured').textContent=secured.length?'Already collected  ·  '+secured.map(itemLabel).join(', '):'';
    rows.replaceChildren();
    for(const {id,qty,it,coin,can} of entries) {
      const b=part(rows,'button',null,'lpRow');
      b.dataset.item=id;
      b.setAttribute('aria-pressed',String(id===selected));
      const art=part(b,'i',null,'lpArt');
      art.innerHTML=coin?coins:it.kind==='equipment'?tile(id):icon(id);
      const body=part(b,'span');
      part(body,'b',coin?'Coin':itemLabel(id));
      const tag=coin?'Currency':it.bossDrop?'Boss gear':it.rareDrop?'Rare gear':typeOf(it);
      part(body,'small',!can?(it.stackable?'Stack full':'Already owned'):can<qty?can+' fit in stack':tag);
      part(b,'strong',coin?formatCoin(qty):'×'+qty);
      b.onclick=()=>{
        selected=id;
        for(const row of rows.children) row.setAttribute('aria-pressed',String(row===b));
        b.scrollIntoView({block:"nearest"});
        inspect({it,coin,qty,can,id});
      };
    }
    if(pick) inspect(pick);
    all.disabled=!entries.some(e=>e.can);
    dirty=false;
  }
  function inspect({id,it,coin,qty,can}) {
    detail.replaceChildren();
    detail.scrollTop=0;
    take.disabled=!can;
    take.textContent=can && can<qty?'Take '+can:'Take selected';
    if(coin) {
      part(detail,'b','Wallet  ·  '+formatCoin(rpg.getCopper()));
      part(detail,'p','Coin bonuses apply when collected.');
    } else if(it.kind==='equipment') {
      const equipped=rpg.getEquipment()[it.slot];
      part(detail,'b',typeOf(it)+'  ·  Wearing '+(itemLabel(equipped)||'nothing'));
      const delta=comparison(id);
      for(const d of delta) part(detail,'span',d.text,d.gain?'lpGain':'lpLoss');
      if(!delta.length) part(detail,'p','No stat change');
      if(it.perk) part(detail,'p',it.perk.title+' — '+it.perk.desc);
    } else {
      const count=rpg.getCount(id);
      part(detail,'b','In bag  '+count+' / '+(it.maxStack||99)+(it.sell?'  ·  Sells for '+formatCoin(it.sell)+' each':''));
      part(detail,'p',it.tip);
    }
    if(!can) part(detail,'p',it.stackable?'Make room in your stack to collect this.':'You already own this piece.','lpLoss');
    else if(can<qty) part(detail,'p',(qty-can)+' will stay in the pouch.','lpLoss');
  }
  function close(manual=false) {
    if(manual) for(const p of nearby) dismissed.add(p);
    if(panel.open) panel.close();
    note.textContent='';
    idle=0; selected=null; scan=0;
  }
  function open() {
    if(panel.open || !nearby.length || unavailable() || !nearby.every(inRange)) return;
    render();
    panel.showModal();
    prompt.hidden=true;
  }
  function sync() {
    const next=[];
    for(const p of ground.keys()) {
      if(inRange(p)) next.push(p);
      else dismissed.delete(p);
    }
    const changed=next.length!==nearby.length || next.some((p,i)=>nearby[i]!==p);
    if(changed) {
      nearby.splice(0,nearby.length,...next);
      dirty=true; idle=0; seconds=-1;
      prompt.querySelector('small').textContent=next.length+' pouch'+(next.length===1?'':'es');
    }
    const hide=!nearby.length || unavailable();
    if(hide && panel.open) close();
    if(prompt.hidden!==(hide || panel.open)) prompt.hidden=hide || panel.open;
    if(hide) {idle=0;return;}
    const left=Math.ceil(Math.min(...nearby.map(p=>ground.get(p).life-p.t)));
    if(left!==seconds) {
      seconds=left;
      clock.textContent=(nearby.length>1?'First expires in ':'Expires in ')+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
      clock.classList.toggle('lpLoss',left<=20);
    }
    if(panel.open && dirty) render();
  }
  function collect(group,only=null) {
    if(busy || unavailable()) return;
    busy=true;
    let money=0, pieces=0;
    try {
      // Never take new arrivals that weren't in the view when the player tapped.
      for(const p of [...group]) {
        if(!inRange(p)) continue;
        let copper=0;
        const items=[];
        if(p.copper && (!only||only==='coin')) {
          copper=rpg.addLootCoin(p.copper);
          p.copper=0; money+=copper;
        }
        for(const entry of p.items) {
          if(only && only!==entry.id) continue;
          // addItem clamps at maxStack but returns the requested count.
          const count=Math.min(entry.qty,room(rpg.getItem(entry.id)));
          if(count<=0) continue;
          const qty=rpg.addItem(entry.id,count);
          if(qty>0) {entry.qty-=qty; pieces+=qty; items.push({id:entry.id,qty});}
        }
        p.items=p.items.filter(it=>it.qty>0);
        if(!p.items.length && !p.copper) remove(p);
        if(!copper && !items.length) continue;
        if(p.reward) {
          const record=p.reward.looted??={copper:0,items:[]};
          record.copper+=copper;
          record.items.push(...items);
        }
        emit('loot',{pouch:p,copper,items});
      }
      const summary=[money?formatCoin(money):'',pieces?pieces+' item'+(pieces===1?'':'s'):''].filter(Boolean).join(' · ');
      if(summary) note.textContent='Collected  ·  '+summary;
      dirty=true;
      sync();
      if(!panel.open && summary) ui.toast(summary,'Looted');
    } finally {busy=false;}
  }
  prompt.onclick=open;
  $('.lpClose').onclick=()=>close(true);
  panel.oncancel=e=>{e.preventDefault();close(true);};
  panel.onclick=e=>{
    if(e.target!==panel) return;
    const box=panel.getBoundingClientRect();
    if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) close(true);
  };
  take.onclick=()=>collect(nearby,selected);
  all.onclick=()=>collect(nearby);
  rpg.onChange(()=>{if(panel.open) dirty=true;});
  function update(dt,obscured) {
    blocked=obscured;
    if(!ground.size && !nearby.length) return;
    scan-=dt;
    if(scan<=0 || (panel.open && (blocked||!player.alive||dirty||player.locked))) {
      scan=.1;
      sync();
    }
    if(!auto || prompt.hidden || input.move.mag>.08 || input.stickId!=null || input.swipe ||
       player.dodging || !nearby.some(p=>!dismissed.has(p))) {idle=0;return;}
    if((idle+=dt)>.5) open();
  }
  function onTap(x,y) {
    if(prompt.hidden || unavailable()) return false;
    const point={};
    for(const p of nearby) {
      if(!inRange(p)) continue;
      camera.worldToScreen(p.x,p.g.position.y+.25,p.z,point);
      if(point.vis && Math.hypot(x-point.x,y-point.y)<=24) {
        open();
        return panel.open;
      }
    }
    return false;
  }
  return {add,remove,collect,update,onTap};
}
