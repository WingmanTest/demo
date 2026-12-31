import * as T from 'three';
import {sites} from './westmarch.js?v=31';
import {makeSite,makeDeep} from './dunwoldArt.js?v=32';
import {caveAt,at,ledge,confine,caves,original,additions,clearedFor} from './caveRoutes.js?v=32';
import {makePortal,makeInterior,paints} from './caveArt.js?v=32';
import {bus} from './events.js?v=1';

const CAVE_SAVE_KEY = 'sh_caves_v1';
const CAVE_KEY_ALIASES = { chimes: 'ice', ice_chimes: 'ice', reed_lights: 'reed' };
function loadCaveSave(){
  try{
    const raw = localStorage.getItem(CAVE_SAVE_KEY);
    if(!raw) return { v: 1, caves: {} };
    const p = JSON.parse(raw);
    if(!p || typeof p !== 'object') return { v: 1, caves: {} };
    const out = { v: 1, caves: Object.assign({}, p.caves || {}) };
    for(const [oldK, newK] of Object.entries(CAVE_KEY_ALIASES)){
      if(out.caves[oldK] && !out.caves[newK]) out.caves[newK] = out.caves[oldK];
      if(out.caves[oldK]) delete out.caves[oldK];
    }
    return out;
  }catch(e){ return { v: 1, caves: {} }; }
}
function saveCaveSave(st){ try{ localStorage.setItem(CAVE_SAVE_KEY, JSON.stringify(st)); }catch(e){} }

const landmarks=sites.concat(additions.map(c=>c.portal));
// Avoid loading a second page, resetting combat or resubscribing to the room.
// Keep the last exterior chunks resident so the walk back out is immediate.
export class WesternReach {
  constructor(gfx,level,root,ground) {
    Object.assign(this,{gfx,level,root,ground,inside:false,time:0,fade:0,crossing:0});
    this.active=null;
    this.landmarks=new Map();
    this.lit=new Set();
    this.saveState=loadCaveSave();
    this.lastWrongToast=0;
    this.lastTeleport=-1;
    this.dunwoldExternalInteract=false;
    // Use the same distance cull for peers, independent of surface terrain.
    this.sight={enabled:true,visible:box=>caveAt(box.min.x,box.min.z)===this.active};
    for(const {portal:mouth} of caves){
      const block=(x,z,hx,hz)=>level.addCollider({x:mouth.x+x,z:mouth.z+z,c:1,s:0,hx,hz,ext:Math.hypot(hx,hz),chunkKey:'cave:'+mouth.id});
      block(0,-4,6,3.9);
      for(const s of [-1,1])block(4.6*s,-.3,2.45,1.7);
    }
  }

  obstacles(s){
    if(s.form==='mine')return;
    const wall=(dx,dz,hx,hz,a=0)=>this.level.addCollider({
      x:s.x+dx,z:s.z+dz,hx,hz,c:Math.cos(a),s:Math.sin(a),
      ext:Math.hypot(hx,hz),chunkKey:'west:'+s.id
    });
    if(s.form==='fold'){
      wall(-.15,-3,6.3,.42);
      for(const dx of [-6,5.7])wall(dx,.12,.42,2.1);
    }else if(s.form==='watch'||s.form==='kiln'){
      const r=s.form==='watch'?3.45:2.25;
      for(let i=2;i<=14;i++){
        const a=i*Math.PI/8;
        wall(r*Math.sin(a),r*Math.cos(a),.208*r,.4,a);
      }
    }else{
      for(let i=0;i<9;i++){
        const a=i*Math.PI*2/9;
        wall(5*Math.cos(a),5*Math.sin(a),.68,.68);
      }
    }
  }

  travel(dt,p,cam,ui,combat,paused,stickY=0){
    const deep=caveAt(p.x,p.z);
    // A party arrival may have a two-metre offset near a cavern wall.
    if(p.tpN!==this.lastTeleport){
      this.lastTeleport=p.tpN;
      this.crossing=0;
      if(deep){
        p.z=Math.max(deep.z-deep.length+4,Math.min(deep.z-4,p.z));
        p.x=confine(deep,p.x,p.z,.8).x;
      }
    }

    // A continuous northward push through the far exit must not
    // immediately walk the player back through the south-facing portal.
    if(stickY>=-.12||deep)this.waitForTurn=false;
    const ready=p.alive&&!p.locked&&!paused&&!p.dodging;
    if(deep && deep===this.active && ready && combat)this.interact(p,ui,combat);
    const enter=!this.waitForTurn&&!deep&&caves.find(({portal:s})=>Math.abs(p.x-s.x)<1.9 && p.z>s.z-.2 && p.z<s.z+1.9);
    const leave=deep && (p.z>deep.z-2.2 || p.z<deep.z-deep.length+2.4);
    if(!ready)this.crossing=0;
    if(!this.crossing && ready && (enter||leave))this.crossing=enter||deep;
    this.fade=T.MathUtils.clamp(this.fade+(this.crossing?dt*5:-dt*3),0,1);
    if(this.fade>0 && !this.veil){
      this.veil=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({color:0x07090e,transparent:true,depthTest:false,depthWrite:false,fog:false}));
      this.veil.position.z=-.6;this.veil.renderOrder=10000;
      this.gfx.camera.add(this.veil);
    }
    if(this.veil){this.veil.visible=this.fade>0;this.veil.material.opacity=this.fade;}
    if(this.fade<1)return !!this.crossing||!!this.waitForTurn;
    const c=this.crossing,goingIn=!deep;
    const dest=goingIn?at(c,6):ledge(c);
    this.waitForTurn=!goingIn && stickY<-.12;
    p.teleport(dest.x,dest.z,goingIn?Math.PI:0);
    this.lastTeleport=p.tpN;
    cam.syncTeleport(p.tpN);
    this.crossing=0;

    ui.toast(goingIn?c.portal.name+' · '+c.hint:c.portal.name+' · Outside');
    return true;
  }

  guidance(p){
    let best,dist=Infinity;
    this.room.fires.forEach((f,i)=>{
      const d=Math.hypot(p.x-f.position.x,p.z-f.position.z);
      if(clearedFor(this.active,i,this.lit)&&d<dist){
        dist=d;best={name:this.active.chambers[i].name,x:f.position.x,z:f.position.z};
      }
    });
    const c=this.active;
    return best||{...at(c,p.z<c.z-c.length/2?c.length-1:1),name:'Way out'};
  }

  syncDunwoldBraziers(litIndices, { done = false, clue = null, orvenDefeated = false, schema = 'p45_shared' } = {}){
    const sorted = Array.from(new Set((litIndices || []).filter((i) => Number.isInteger(i) && i >= 0 && i < 3))).sort((a,b)=>a-b);
    const rec = this.saveState.caves.dunwold || { lit: [], done: false, clue: null };
    rec.lit = sorted;
    rec.schema = schema;
    if (orvenDefeated) rec.orvenDefeated = true;
    if (done) rec.done = true;
    else if (!rec.done) rec.done = false;
    if (clue) rec.clue = clue;
    else if (!rec.done) rec.clue = null;
    this.saveState.caves.dunwold = rec;
    saveCaveSave(this.saveState);
    if (this.active && this.active.id === 'dunwold') {
      this.lit.clear();
      for (const idx of sorted) this.lit.add(idx);
      if (this.room && Array.isArray(this.room.fires)) {
        this.room.fires.forEach((f, idx) => { f.visible = this.lit.has(idx); });
      }
    }
  }

  interact(p,ui,combat){
    const c=this.active,{chambers}=c;
    if(c.id==='dunwold' && this.dunwoldExternalInteract) return;
    for(let i=0;i<chambers.length;i++){
      const fire=this.room.fires[i];
      if(Math.hypot(fire.position.x-p.x,fire.position.z-p.z)>3.2)continue;
      const pack=combat.enemies.filter(e=>e.camp===chambers[i].id);
      if(pack.length<chambers[i].members.length||pack.some(e=>e.alive))continue;
      if(!clearedFor(c,i,this.lit)){
        if(!this.lit.has(i) && c.order && this.time - this.lastWrongToast > 2.5){
          this.lastWrongToast = this.time;
          const nextIdx = c.order[this.lit.size];
          const nextName = nextIdx != null && chambers[nextIdx] ? chambers[nextIdx].name : 'next step';
          ui.toast('Wrong alignment · align ' + nextName + ' first');
          try{ bus.emit('cave:wrong_alignment', { caveId: c.id, attempted: i, expected: nextIdx }); }catch(e){}
        }
        continue;
      }
      fire.visible=true;this.lit.add(i);
      const complete=this.lit.size===chambers.length;
      const rec = this.saveState.caves[c.id] || { lit: [], done: false, clue: null };
      rec.lit = [...this.lit].sort((a,b)=>a-b);
      if(complete){
        rec.done = true;
        if(c.clue) rec.clue = c.clue.id;
      }
      this.saveState.caves[c.id] = rec;
      saveCaveSave(this.saveState);
      try{ bus.emit('cave:stage', { caveId: c.id, chamberIdx: i, litCount: this.lit.size, total: chambers.length, done: complete, clue: complete && c.clue ? c.clue.id : null }); }catch(e){}
      this.sfx?.play(complete?'questComplete':'lootPickup',{gainMul:.68});
      ui.toast(complete?c.done+' · Leave by either passage':chambers[i].name+' · '+this.lit.size+'/'+chambers.length+' · Next: '+this.guidance(p).name);
      break;
    }
  }

  present(x,z,dt,moor){
    const g=this.gfx;
    this.time+=dt;
    const cave=caveAt(x,z),below=!!cave;
    if(cave!==this.active){
      this.inside=below;
      this.active=cave;
      this.root.visible=!below;
      g.skyMaterial.visible=!below;
      this.lit.clear();
      if(below){
        if(cave!==this.resident){
          this.room?.dispose();
          this.room=cave===original?makeDeep(g):makeInterior(g,cave);
          this.resident=cave;
        }
        this.zone={id:cave.zone,name:cave.portal.name,levels:cave.levels};
        const saved = this.saveState.caves[cave.id];
        if(saved && Array.isArray(saved.lit)) for(const idx of saved.lit) if(idx >= 0 && idx < cave.chambers.length) this.lit.add(idx);
        this.room.fires.forEach((f, idx)=>{ f.visible = this.lit.has(idx); });
        if(moor?.air)moor.air.mesh.visible=false;
        if(moor?.detail)moor.detail.mesh.visible=false;
      }
      this.room.root.visible=below;
    }
    if(below){
      const {moon,front,hemi}=g.lights;
      const tint=paints[cave.id];
      g.scene.fog.color.setHex(tint?.fog??0x101e29);
      g.scene.fog.near=12;g.scene.fog.far=32;
      g.renderer.setClearColor(g.scene.fog.color,1);
      moon.color.setHex(tint?.key??0x89c9ec);moon.intensity=2.05;moon.position.set(-5,8,-6);
      front.color.setHex(0x89b1c7);front.intensity=.68;
      hemi.color.setHex(tint?.sky??0x8ab0ca);hemi.groundColor.setHex(0x664a53);hemi.intensity=.92;
      g.torchFactor=1;
      this.room.update(this.time,x,z);
      return true;
    }
    for(const s of landmarks){
      const d=Math.hypot(s.x-x,s.z-z);
      let site=this.landmarks.get(s);
      if(d<120 && !site){
        const entry=additions.find(c=>c.portal===s);
        site=entry?makePortal(g,this.root,this.ground,entry):makeSite(g,this.root,this.ground,s);
        this.obstacles(s);
        this.landmarks.set(s,site);
      }
      if(d>155 && site){
        this.level.removeCollidersByChunk('west:'+s.id);
        site.dispose();this.landmarks.delete(s);
      }
      else if(site)site.update(this.time,x,z);
    }
    return false;
  }
}
