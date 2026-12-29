import {CLASSES} from 'sh/skills';
import {mirror} from './mirror33.js?v=34fit';
import {initial,savedLook,creationDefaults,options,palettes,saveLook} from './identity33.js?v=33';

const roles={burden:'Front line · Heavy blows',resonant:'Shields · Armor breaking',bonded:'Spirit bonds · Raising the fallen',keeper:'Healing · Ally support',remnant:'Skirmishing · Quick strikes',pursuer:'Hunting · Pursuit',siphon:'Life drain · Sustain'};
const people=[['Alden','Edda','Orrin','Runa','Bran','Fenna','Callan','Mara','Soren','Isen','Anwen','Torren'],['Ilyren','Veyra','Saelis','Eldris','Maelin','Nyra','Elion','Rhyen','Liora','Vaelis','Neris','Sylas']];
const symbols={
 undo:'M4 10a8 8 0 1 1 2 8M4 4v6h6',
 dice:'M4 3h16l1 1v16l-1 1H4l-1-1V4z M7 7h.2M7 17h.2M12 12h.2M17 7h.2M17 17h.2',
 zoom:'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M7 10.5h7M10.5 7v7',
 out:'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M7 10.5h7',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',wand:'M3 21L16 8M6 18l-1-1m14-14v6m-3-3h6M8 3v6M5 6h6M18 14v6M15 17h6'
};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[k]+'"/></svg>';
const pick=(n)=>Math.floor(Math.random()*n);
export let editing=false;
let abandon;
export function leaveChair(){abandon?.()}
export async function createHero({barber=false,equipment,apply}={}){
 if(editing)return;
 editing=true;
 const start=savedLook()||initial(),identity=creationDefaults();
 let a={...start},job=Object.hasOwn(CLASSES,identity.job)?identity.job:'burden',name=identity.name;
 const tabs=barber?['Build','Face','Hair','Marks']:['Origin','Face','Hair','Marks','Calling'];
 let view,tab=0,zoom=barber,closed=false,working=false;
 const host=document.createElement('section');
 host.id='atelier';host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-label',barber?'Bellorn barber':'Character creation');
 if(barber)host.className='chair';
 const button=(id,label,s,extra='')=>`<button type="button" data-do="${id}" aria-label="${label}" ${extra}>${s}</button>`;
 const ib=(key,label,act=key)=>button(act,label,icon(key));
 host.innerHTML=`<div class="atelier-body">
  <header>${ib('undo','Reset appearance')}<div><small>${barber?'BELLORN':'STILL HERE'}</small><h1>${barber?'Maren’s chair':'Create character'}</h1></div>${ib('dice','Randomize appearance')}</header>
  <div class="portrait">
   <svg class="orbit" viewBox="-160 -160 320 320" aria-hidden="true"><circle r="145"/><circle r="139" stroke-dasharray="1 6"/><path d="M-147 0Q-137 -128 0 -145Q137 -128 147 0Q137 128 0 145Q-137 128 -147 0M-153 0l8-12 8 12-8 12zM137 0l8-12 8 12-8 12zM0-155l6 10-6 10-6-10z"/></svg>
   <div class="ground"></div><div class="model"></div><div class="await">Preparing the mirror…</div>
   ${ib('left','Rotate left','turnL')}${ib('right','Rotate right','turnR')}${ib('zoom','Inspect face')}
   <div class="origin"></div>
  </div>
  <nav>${tabs.map((t,i)=>button('tab:'+i,t,t)).join('')}</nav>
  <div class="choices"></div>
  <footer>${button('back','Back','Back')}${button('next','Next','Next')}</footer>
  <div class="note" role="status"></div>
 </div>`;
 const $=q=>host.querySelector(q),ctrl=id=>$('[data-do="'+id+'"]');
 const box=$('.choices');
 document.body.append(host);
 for(const event of ['pointerdown','pointermove','pointerup','touchstart','touchmove','touchend','keydown','keyup'])host.addEventListener(event,e=>{e.stopPropagation();if(e.key==='Escape'&&barber)finish()});
 let resolve,notice;
 const done=new Promise(r=>resolve=r);
 function message(t){clearTimeout(notice);$('.note').textContent=t;notice=setTimeout(()=>$('.note').textContent='',3500)}
 function finish(value){
  if(closed)return;
  closed=true;clearTimeout(notice);abandon=null;view?.dispose();host.remove();editing=false;resolve(value);
 }
 if(barber)abandon=()=>finish();
 function picker(k,label,list=options[k],selected=a[k]){
  return `<div class="pick"><label>${label}</label>${ib('left','Previous '+label,'prev:'+k)}<span>${list[selected]}</span>${ib('right','Next '+label,'more:'+k)}</div>`;
 }
 function colors(k,title){
  const p=palettes[k==='skin'&&a.origin?'dusk':k];
  return `<div class="swatch"><label>${title}</label><div>${p.map((c,i)=>button('color:'+k+':'+i,title+' '+(k==='skin'&&a.origin?['Pearl','Moon','Heather','Iris','Duskwine','Plum','Mist','Slate'][i]:options[k][i]),'<i style="--tone:#'+c+'"></i>','aria-pressed="'+(a[k]===i)+'"')).join('')}</div></div>`;
 }
 function pair(k){
  return '<div class="pair">'+options[k].map((v,i)=>button('choose:'+k+':'+i,v,v,'aria-pressed="'+(a[k]===i)+'"')).join('')+'</div>';
 }
 const jobs=Object.keys(CLASSES);
 function refresh(){
  if(closed)return;
  host.dataset.race=a.origin?'eryndor':'human';host.dataset.close=zoom;
  $('.origin').textContent=options.origin[a.origin]+'   ·   '+CLASSES[job].name;
  ctrl('zoom').innerHTML=icon(zoom?'out':'zoom');ctrl('zoom').setAttribute('aria-label',zoom?'Full figure':'Inspect face');
  tabs.forEach((t,i)=>ctrl('tab:'+i).setAttribute('aria-pressed',tab===i));
  ctrl('back').hidden=tab===0&&!barber;
  for(const [id,text] of [['back',barber?'Cancel':'Back'],['next',barber?'Save changes':tab===4?'Begin prologue':'Next']]){
   ctrl(id).textContent=text;ctrl(id).setAttribute('aria-label',text)
  }
  if(tab===0)box.innerHTML=(barber?'<p>'+options.origin[a.origin]+' · '+CLASSES[job].name+'</p>':pair('origin'))+picker('frame','Frame')+picker('build','Build')+colors('skin','Skin');
  if(tab===1)box.innerHTML=picker('face','Face')+picker('brow','Brows')+colors('eye','Eyes')+colors('skin','Skin');
  if(tab===2)box.innerHTML=picker('hair','Style')+colors('tone','Color')+(a.frame?'':picker('beard','Beard'))+picker('brow','Brows');
  if(tab===3)box.innerHTML=picker('mark',a.origin?'Birthmark':'Mark')+colors('ink','Color')+(a.origin?picker('ear','Ears'):'')+'<p>'+(a.origin?'Eryndor inherit their markings. No two lines run quite the same.':'Choose a painted design, a scar or bare skin.')+'</p>';
  if(tab===4){
   box.innerHTML=picker('job','Class',Object.values(CLASSES).map(j=>j.name),jobs.indexOf(job))+'<p>'+roles[job]+'</p><div class="naming"><input aria-label="Character name" type="text" maxlength="14" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Character name">'+ib('wand','Suggest a name')+'</div><p class="hint">Your race and class stay with you. Visit the barber in Bellorn to change your appearance.</p>';
   const input=$('input');input.value=name;input.oninput=()=>{name=input.value};
   input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
  }
  view?.set(a,zoom);
 }
 function go(i){tab=i;zoom=i!==0&&i!==4;view?.front();refresh()}
 function change(k,v){
  if(k==='job'){job=jobs[v];return}
  if(k==='frame'&&v!==a.frame){zoom=true;view?.front()}
  if(k==='origin'&&v!==a.origin){
   a={...initial(v),frame:a.frame,build:a.build};if(a.frame)a.beard=0;
   zoom=true;view?.front();
  }else a[k]=v;
 }
 async function load(){
  if(working)return;working=true;
  ctrl('next').disabled=true;
  try{
   $('.await').hidden=false;$('.await').textContent='Preparing the mirror…';
   const scene=await mirror($('.model'),equipment);
   if(closed){scene.dispose();return}
   view=scene;$('.await').hidden=true;ctrl('next').disabled=false;refresh();
  }catch(e){
   console.warn('[Mirror]',e);view?.dispose();view=null;ctrl('next').disabled=true;$('.await').hidden=false;
   if(!closed)$('.await').innerHTML=button('retry','Retry loading','Retry loading');
  }finally{working=false}
 }
 host.onclick=e=>{
  const b=e.target.closest('button');if(!b||closed)return;
  const [cmd,k,index]=b.dataset.do.split(':');
  if(cmd==='retry'){load();return}
  if(cmd==='turnL'||cmd==='turnR'){view?.turn(cmd==='turnL'?-1:1);return}
  if(cmd==='back'){if(barber)finish();else go(Math.max(0,tab-1));return}
  if(cmd==='tab'){go(+k);return}
  if(cmd==='next'){
   if(!barber&&tab<4){go(tab+1);return}
   if(!view)return;
   try{saveLook(a,barber?null:{job,name:name.trim()})}
   catch(error){message(error.message);return}
   finish(a);apply?.(a);return;
  }
  if(cmd==='wand'){const pool=people[a.origin];name=pool[(pool.indexOf(name)+1+pick(pool.length-1))%pool.length]}
  if(cmd==='zoom'){zoom=!zoom;view?.front()}
  if(cmd==='undo'){a={...start};view?.front()}
  if(cmd==='dice'){
   for(const f of Object.keys(options))if(f!=='origin')a[f]=pick(options[f].length);
   if(a.frame)a.beard=0;if(a.origin&&!a.mark)a.mark=1;
  }
  if(cmd==='prev'||cmd==='more'){
   const n=k==='job'?jobs.length:options[k].length,cur=k==='job'?jobs.indexOf(job):a[k];
   change(k,(cur+n+(cmd==='prev'?-1:1))%n);
  }
  if(cmd==='color'||cmd==='choose')change(k,+index);
  refresh();
 };
 refresh();load();return done;
}
