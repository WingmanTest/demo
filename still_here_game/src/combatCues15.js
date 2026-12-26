// A single, capped additive pass for short-lived combat accents. No new images,
// timers in the simulation, or persistent emitters. The damage system is the
// only source of perk activations.
import { Vector3, MathUtils } from 'three';
import { bus } from 'sh/events';
import { inkBatch } from './strikeBatch15.js?v=3folk';

const {sin,cos,PI}=Math, tau=2*PI;
const smooth=MathUtils.smoothstep;
const procs={
  cairnbreaker_maul:['shatter',0xffc674,.56],
  houndbane_pike:['frenzy',0xff9c47,.78,true],
  mirefang_spear:['bite',0xff5252,.46],
  barrowhand_pike:['dread',0x7edccc,.59],
  twinbound_grips:['twin',0xe7b6ff,.41],
  sporehide_jerkin:['spores',0xb0df76,.74,true],
  rimeglass_boots:['frost',0x8dddff,.53,true],
  ashmane_mantle:['hunt',0xff7353,.67,true],
};
const colors={mini_skarn:0xff923c,mini_veyl:0xbf86ff,mini_gorseback:0xffce7d,
  mini_cragstalker:0x97dcff,mini_siltjaw:0x7cdebc,ow_boss_cullane_grist:0xbf91ff,
  ow_boss_darragh_pell:0xffce79};
export function combatCues(gfx,level,player,combat,bosses){
  const batch=inkBatch(gfx,true,'Corrick accents',3072);
  const effects=[], a=new Vector3(), b=new Vector3(), c=new Vector3(), d=new Vector3();
  const ground=(x,z)=>level.terrainY(x,z);
  const near=e=>(e.x-player.x)**2+(e.z-player.z)**2<31*31;
  function add(e,type,color,life,follow=false){
    if(!e||!near(e))return;
    if(effects.length>=10)effects.shift();
    effects.push({e,type,color,life,follow,x:e.x,z:e.z,base:ground(e.x,e.z),
      yaw:e.yaw||0,age:0,tp:player.tpN});
  }
  bus.on('gearPerk:proc',({perkId,callout,targetId})=>{
    if(!Object.hasOwn(procs,perkId)||callout==='TWIN READY')return;
    const [type,color,life,self]=procs[perkId];
    add(self?player:combat.enemies.find(e=>e.id===targetId),type,color,life,self&&type!=='frost'&&type!=='spores');
  });
  combat.on('interrupted',({enemy})=>add(enemy,'break',0xffe7ad,.42));
  combat.on('death',({enemy})=>{
    if(enemy.duoGroup){
      const survivor=combat.enemies.find(e=>e!==enemy&&e.duoGroup===enemy.duoGroup&&e.alive);
      if(survivor)add(survivor,'rage',0xff6935,.93,true);
    }
  });
  const watch=combat.enemies.filter(e=>Object.hasOwn(colors,e.kind)).map(e=>({
    e,api:bosses.find(api=>api.boss===e),alert:false,ward:false,ambush:false,cast:''
  }));
  function transitions(s){
    const {e,api}=s;
    const alert=e.alive&&(e.state==='chase'||e.state==='attack');
    const ward=alert&&e.kind==='ow_boss_darragh_pell'&&api?.adds.some(x=>x.alive&&x.active);
    const ambush=alert&&(e.ambushDone||e.cast==='ambush');
    if(alert&&near(e)){
      if(!s.alert&&!e.cast&&!ambush)add(e,'rise',colors[e.kind],.84,true);
      if(s.ward&&!ward)add(e,'break',0xffcd66,.61);
      if(ambush&&!s.ambush)add(e,'ambush',colors[e.kind],.66);
      if(!e.cast&&s.cast==='rally'&&combat.conditions.has(e.id,'enraged'))add(e,'rage',0xff7639,.88,true);
    }
    s.alert=alert;s.ward=ward;s.ambush=ambush;s.cast=e.cast;
  }
  function draw(f){
    const {type,color,yaw}=f, t=f.age/f.life;
    const x=f.follow?f.e.x:f.x,z=f.follow?f.e.z:f.z;
    const y=f.follow?ground(x,z):f.base;
    const alpha=(1-smooth(t,.38,1))*smooth(t,0,.09);
    const reach=1-(1-t)**3;
    const pt=(v,angle,r,h)=>v.set(x+sin(angle)*r,y+h,z+cos(angle)*r);
    function blade(angle,r,h,w,l,lean,brightness=1){
      pt(a,angle,r,h);
      pt(b,angle,r+lean,h+l);
      pt(c,angle+w/r,r+lean*.32,h+l*.31);
      pt(d,angle-w/r,r+lean*.32,h+l*.31);
      batch.tri(a,c,b,color,alpha*.84*brightness);
      batch.tri(a,b,d,color,alpha*.42*brightness);
      batch.edge(a,b,.017,.001,0xfff5e1,.75*alpha*brightness);
    }
    if(type==='rise'||type==='rage'||type==='ambush'||type==='break'){
      const up=type==='rise',burst=type==='break',rage=type==='rage';
      const n=up?9:14;
      for(let i=0;i<n;i++){
        const u=tau*i/n, seed=.5+.5*sin(i*53);
        const angle=u+yaw+(rage?.87:up?.35:-.18)*t;
        const r=up?1.55-.42*reach:rage?.78+.31*seed:1+reach*(.74+seed*.61);
        const h=up?.19+1.04*reach:burst?1.22+.53*seed+1.24*t-2.45*t*t:.15+seed*.54;
        blade(angle,r,h,.095,burst?.37-t*.68:(.71+seed*.69)*sin(PI*t),burst?.39:up?-.17:.25);
        if(up||rage){
          pt(a,angle,r,h);pt(b,angle+.28,r,h+.28);pt(c,angle+.55,r,h);
          batch.edge(a,b,.011,.032,color,alpha*.6);batch.edge(b,c,.032,.01,color,alpha*.6);
        }
      }
    }else if(type==='bite'||type==='twin'||type==='dread'){
      // Paired inward fangs, a delayed crossing cut, or three spectral tines.
      const dread=type==='dread', bite=type==='bite';
      const center=Math.min(1.46,(f.e.height||1.8)*.55);
      const local=(v,w,h,r)=>v.set(x+cos(yaw)*w+sin(yaw)*r,y+center+h,z-sin(yaw)*w+cos(yaw)*r);
      for(const side of (dread?[-1,0,1]:[-1,1])){
        const u=type==='twin'&&side>0?Math.max(0,(t-.19)/.81):t;
        if(!u)continue;
        let prev=a,next=b;
        for(let i=0;i<=10;i++){
          const k=i/10;
          const w=dread?side*(.8-.33*k):bite?side*(.34+.32*sin(PI*k)):(k-.5)*side*2;
          const h=dread?1.87*k-.91+.54*u:1.24-1.82*k-.68*reach;
          local(next,w,h,.75+.32*sin(k*PI));
          if(i&&u*3>=k){
            const width=.076*sin(PI*k)+.016;
            batch.edge(prev,next,width*2,width,color,alpha*.29);
            batch.edge(prev,next,width,.013,color,alpha);
          }
          const tmp=prev;prev=next;next=tmp;
        }
      }
    }else if(type==='frenzy'||type==='hunt'){
      for(let j=0;j<3;j++){
        for(let i=0;i<12;i++){
          const angle=yaw+j*tau/3+3.4*t+i*.126;
          const r=.78+.37*(1-t),h=.16+.99*t+.047*i;
          pt(a,angle,r,h);pt(b,angle+.13,r,h+.049);
          batch.edge(a,b,.052*i/12,.052*(i+1)/12,color,alpha);
        }
      }
    }else{
      const spores=type==='spores',ice=type==='frost';
      for(let i=0;i<15;i++){
        const u=i*2.4, seed=.5+.5*sin(i*17);
        const r=.48+reach*(.79+seed*(ice?1.04:1.46));
        const offset=ground(x+sin(u)*r,z+cos(u)*r)-y+.075;
        if(spores){
          blade(u,r,offset+t*(.63+seed),.067,.15,.04,.63);
        }else{
          blade(u,r,offset,.12,(ice?.61:.91)*sin(PI*t)*(.45+seed),ice?.25:.43);
          pt(a,u,r,offset);pt(b,u-.08,r*.67,0);
          b.y=ground(b.x,b.z)+.082;
          batch.edge(a,b,.04,.002,color,.83*alpha,true);
        }
      }
    }
  }
  return dt=>{
    for(const s of watch)transitions(s);
    for(let i=effects.length-1;i>=0;i--){
      const f=effects[i];
      f.age+=dt;
      if(f.age>=f.life||player.tpN!==f.tp||!near(f.e)||
         (f.follow&&!f.e.alive)||((f.type==='rise'||f.type==='rage')&&f.e.state==='idle')){
        effects.splice(i,1);continue;
      }
      draw(f);
    }
    batch.finish();
  };
}
