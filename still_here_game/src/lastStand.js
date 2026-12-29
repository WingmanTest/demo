// Open world only. Existing player snapshots carry a compact, temporary rescue
// intent. Only the downed player advances their timer and restores their HP.
const RANGE=3.5, CHANNEL=3, STALE=.65;
const now=()=>performance.now()/1000;
const value=(el,text)=>{ if (el.textContent!==text) el.textContent=text; };
const percent=x=>Math.min(100,Math.max(0,Math.floor(x*100)))+'%';

export function createLastStand({death, player:p, skills, owCombat, mp, social, roadStops, ui, input}) {
  const bar=document.getElementById('lsbar');
  const sheet=document.createElement('div');
  sheet.className='standKit';
  sheet.innerHTML=`<div class="lsHelp" role="status"></div>
    <div class="lsProgress" hidden><i></i></div>
    <button><b></b><small></small></button><p></p>`;
  bar.append(sheet);
  const action=sheet.querySelector('button'), status=sheet.querySelector('.lsHelp');
  const progress=sheet.querySelector('.lsProgress'), description=sheet.querySelector('p');
  const help=document.createElement('button');
  help.id='rescue'; help.hidden=true;
  help.innerHTML='<b></b><small></small><i></i>';
  document.body.append(help);

  let deadline=0, serial=0, fall=null, skill, boon, used=false;
  let offered=null, casting=null, incoming=null, attempt=0;
  const standing=()=>death.state==='alive' && p.alive && p.hp>0;
  const wound=()=>death.state==='lastStand' && !death.scripted && fall!==null;
  const fresh=r=>r.have && now()-r.standAt<STALE;
  const party=r=>mp?.active && social?.isPartyNr(r.nr);
  const close=r=>Math.hypot(p.x-r.x,p.z-r.z)<=RANGE;
  const capable=()=>standing() && !p.locked && mp?.active && skills.getClass()==='keeper';
  const free=()=>!p.dodging && input.move.mag<.1 && !ui.dialogueOpen &&
    !document.querySelector('#nmMap.on,#socialSheet.on,#mmoChatFull.on,#lootPanel[open]');
  function stop() {
    casting=null; offered=null; p.rescuing=false; help.hidden=true;
    help.classList.remove('working');
  }
  function begin() {
    stop();
    fall=++serial;
    deadline=now()+death.total;
    incoming=null; used=false;
    skill=skills.getSkill('ls_'+skills.getClass());
    boon=skill && skills.effects[skill.returnEffect];
    action.hidden=!boon;
    if(boon) {
      value(action.firstChild,skill.name);
      value(action.lastChild,'Spend '+skill.lastStandCutSec+' s');
      value(description,boon.name+' on return · '+boon.desc);
      action.disabled=false;
    }
    social?.closeSheets();
    roadStops?.closeDrawer();
    document.body.classList.add('fallen');
    skills.clearEffects('player');
    owCombat.conditions.clear('player');
    ui.hideHint();
    paint();
  }
  function paint() {
    ui.lastStand(true, death.t/death.total, death.t, false);
    let msg='You’ll return at the nearest safe stop';
    if(incoming) msg=social.nameOf(incoming.r.nr)+' is reviving you';
    else if(mp?.active && social) {
      for(const r of mp.remotes.values()) {
        if(r.have && r.alive && party(r) && social.classOf(r.nr)==='keeper') {
          msg='A Keeper in your party can revive you';
          break;
        }
      }
    }
    value(status,msg);
    if(progress.hidden!==!incoming) progress.hidden=!incoming;
    if(incoming) progress.firstChild.style.width=percent(incoming.elapsed/CHANNEL);
    if(boon && !used && !action.disabled && death.t<=skill.lastStandCutSec) {
      action.disabled=true;
      value(action.lastChild,'Too little time');
    }
    bar.classList.toggle('urgent',death.t<=5);
  }
  action.onclick=()=>{
    if(!wound() || used || !boon || deadline-now()<=skill.lastStandCutSec) return;
    const result=skills.cast(skill.id,{lastStand:true});
    if(!result.ok) return;
    deadline-=result.lastStandCutSec;
    death.t=deadline-now(); used=true;
    action.disabled=true;
    value(action.lastChild,boon.name+' ready');
    paint();
  };
  function hide() {
    ui.lastStand(false);
    document.body.classList.remove('fallen');
    fall=null; incoming=null;
  }
  function restore() {
    skills.clearEffects('player');
    owCombat.conditions.clear('player');
    if(used && boon) skills.applyEffect('player',boon.id,null,{source:skill.id});
    used=false;
  }
  function revive(r) {
    hide();
    p.setDowned(false); p.locked=false; p.sinceHurt=0;
    p.hp=p.maxHp*.5; p.invuln=.8;
    death.state='alive'; death.t=0;
    restore();
    ui.toast('Revived by '+social.nameOf(r.nr)+' · 50% HP');
  }
  function tick() {
    // A separate full restore (e.g. a scene reset) invalidates the old fall.
    if(p.alive && p.hp>0) { hide(); death.state='alive'; used=false; return; }
    p.hp=0;
    death.t=Math.max(0,deadline-now());
    if(death.t<=0) {hide(); death.die(); return;}
    if(incoming) {
      const r=incoming.r;
      if(!party(r) || mp.remotes.get(r.nr)!==r || !fresh(r) || !close(r) ||
         social.classOf(r.nr)!=='keeper') incoming=null;
      else if(incoming.elapsed>=CHANNEL) {revive(r);return;}
    }
    paint();
  }
  function respawn() {
    owCombat.recoverAtRoad();
    restore();
  }

  // Never accept a remote health value, completion time, or revive command.
  // Require continuous, fresh intent for this specific fall, in this room.
  function receive(r,m,at) {
    if(r.standStamp!=null && m.ts<=r.standStamp) return;
    const gap=at-(r.standAt??0);
    r.standAt=at; r.standStamp=m.ts;
    r.stand=m.s===1 && Array.isArray(m.ls) ? m.ls : null;
    if(!wound() || (incoming && incoming.r!==r)) return;
    const a=m.aid;
    if(!Array.isArray(a) || a[0]!==mp.net.myNr || a[1]!==fall || !Number.isInteger(a[2]) ||
       !party(r) || social.classOf(r.nr)!=='keeper' || m.s!==0 || !(m.h>0) ||
       !(Math.hypot(p.x-m.x,p.z-m.z)<=RANGE)) {
      incoming=null; return;
    }
    if(!incoming || gap>STALE || incoming.id!==a[2] || incoming.hit!==m.n ||
       incoming.tp!==m.tp || Math.hypot(m.x-incoming.x,m.z-incoming.z)>.35) {
      incoming={r,id:a[2],start:at,x:m.x,z:m.z,hit:m.n,tp:m.tp,elapsed:0};
    }
    // Count only elapsed time witnessed on the receiving client, through
    // the last valid packet. A lost connection cannot finish a rescue.
    incoming.elapsed=at-incoming.start;
  }
  function write(m) {
    if(wound()) m.ls=[fall,Math.ceil(death.t*10),incoming?.r.nr||0,Math.floor((incoming?.elapsed||0)*10)];
    if(casting && validCast()) m.aid=[casting.r.nr,casting.fall,casting.id];
  }
  function eligible(r) {
    return r?.stand && fresh(r) && r.state==='downed' && party(r) && close(r) &&
      (!r.stand[2] || r.stand[2]===mp.net.myNr) && mp.remotes.get(r.nr)===r;
  }
  function validCast() {
    return capable() && eligible(casting.r) && casting.fall===casting.r.stand[0] &&
      p.animN.hit===casting.hit && p.tpN===casting.tp && free() &&
      Math.hypot(p.x-casting.x,p.z-casting.z)<=.35;
  }
  function beforeInput(events) {
    if(death.state==='alive' && (p.downed || p.hp<=0)) death.onZero(false);
    if(!standing()) events.length=0;
    if(casting && (!validCast() || events.some(e=>['attack','skill','dodge'].includes(e.type)))) stop();
  }
  function updateHelper() {
    if(!capable()) {if(!help.hidden || casting) stop();return;}
    if(casting && !validCast()) stop();
    let best=casting?.r, d=Infinity;
    if(!best) for(const r of mp.remotes.values()) {
      if(!eligible(r)) continue;
      const dist=Math.hypot(r.x-p.x,r.z-p.z);
      if(dist<d){best=r;d=dist;}
    }
    if(!best) {if(!help.hidden) stop();return;}
    offered=best;
    const elapsed=best.stand[3]/10;
    const ready=best.stand[1]>CHANNEL*10;
    if(help.hidden) help.hidden=false;
    const disabled=!casting && !ready;
    if(help.disabled!==disabled) help.disabled=disabled;
    help.classList.toggle('working',!!casting);
    value(help.firstChild,(casting?'Reviving ':'Revive ')+social.nameOf(best.nr));
    value(help.children[1],casting?'Tap to cancel · '+Math.max(0,CHANNEL-elapsed).toFixed(1)+' s':
      ready?'Stay still for 3 s':'Too little time');
    help.lastChild.style.width=percent(elapsed/CHANNEL);
  }
  help.onclick=()=>{
    if(casting){stop();return;}
    if(!capable() || !eligible(offered) || offered.stand[1]<=CHANNEL*10) return;
    if(!free()) {ui.toast('Stand still to revive');return;}
    casting={r:offered,fall:offered.stand[0],id:++attempt,x:p.x,z:p.z,tp:p.tpN,hit:p.animN.hit};
    p.rescuing=true;
    p.atk.active=false; p.atk.buffer=0;
    updateHelper();
  };
  return {begin,tick,respawn,write,receive,beforeInput,updateHelper};
}
