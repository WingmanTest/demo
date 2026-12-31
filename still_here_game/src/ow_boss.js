import {fitWhistler,fitWhistlerHound} from './dominion45.js';
import {pro,coat} from "./finish22.js";
import {hide} from "./hide15.js?v=1";
import {bossArt} from './hazards15.js?v=45iron';
// Still Here Z1 group encounter: Cullane Grist, Lv 5 crowned peat-cut overseer at Pine-Hush Hollow (open world only; moved here from
// Peat-Rack Cut after the Dec 21 playtest so he stands at the first objective after Nesta Quill's lead).
// Self-contained in this module. Gameplay / sync / rewards live here; the body is a visual stand-in built from the existing
// rigged brawny human (assets/burden/burden_anim_v8_jpg.glb, build_heavy + shoulders_broad morphs) scaled ~1.3x.
// Voss carries a physical whistle. Astra can replace the body, crown and telegraph look later (Phase 15) through registerBossRenderer /
// registerTelegraphStyle without touching the fight logic. See /workspace/still_here/docs/ow_boss_api.md.
//
// Multiplayer: the room master (same authority as ow_combat.js) simulates the boss, its telegraphs, threat and the summoned
// Pulled Hounds, and broadcasts ~8 Hz snapshots as ow_b_* messages. Other clients render the synced fight and send their
// hits to the master. Touch-only: this module adds no keyboard listeners.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import {getWorldKTX2Loader,hasWorldKTX2} from 'sh/world_tex';
import { makeAnimator } from 'sh/burden_loader';
import { bus } from 'sh/events';
import { formatCoin } from 'sh/rpg';
import { KINDS, copperRangeFor } from 'sh/ow_combat';
import { getZoneBoss } from 'sh/zone_templates';
import { isInterruptSkill } from 'sh/ow_conditions';
import { getItemPerk } from 'sh/gear_perks';

const Z1_BOSS = getZoneBoss('Z1');
export const BOSS = Z1_BOSS.config;
export const LOOT_ROLL = Z1_BOSS.lootRoll;
const CAST_NAME = Z1_BOSS.castNames;

const TIMER_SAVE_KEY = 'sh_boss_timers_v1';
function loadBossTimers() {
  try { const raw = localStorage.getItem(TIMER_SAVE_KEY); return raw ? (JSON.parse(raw) || {}) : {}; } catch (e) { return {}; }
}
function saveBossTimer(id, nextSpawnAt) {
  try {
    const all = loadBossTimers();
    if (nextSpawnAt > 0) all[id] = nextSpawnAt; else delete all[id];
    localStorage.setItem(TIMER_SAVE_KEY, JSON.stringify(all));
  } catch (e) {}
}

let announceEl = null, announceT = null, lastAnnounce = null;
export function showBossAnnouncement(name, place) {
  if (typeof document === 'undefined') return;
  if (!document.getElementById('owBossAnnCss')) {
    const s = document.createElement('style'); s.id = 'owBossAnnCss';
    s.textContent = [
      '#owBossAnnounce{position:fixed;left:50%;top:calc(var(--sat,0px) + 124px);transform:translate(-50%,-10px);z-index:42;pointer-events:none;opacity:0;transition:opacity .35s ease,transform .35s ease;',
      'min-width:220px;max-width:calc(100vw - 36px);padding:8px 16px;border-radius:12px;background:linear-gradient(rgba(20,14,12,.94),rgba(10,9,12,.95));',
      'border:1px solid rgba(235,176,84,.88);box-shadow:0 8px 26px rgba(0,0,0,.65);text-align:center;color:#f5ead2;text-shadow:0 1px 3px #000}',
      '#owBossAnnounce.on{opacity:1;transform:translate(-50%,0)}',
      '#owBossAnnounce .ey{display:block;font:700 9.5px/1.1 inherit;letter-spacing:.14em;text-transform:uppercase;color:#f0b85c;margin-bottom:2px}',
      '#owBossAnnounce .ti{display:block;font:700 13.5px/1.25 inherit;color:#fff2d6}',
    ].join('\n');
    document.head.appendChild(s);
  }
  if (!announceEl) {
    announceEl = document.createElement('div');
    announceEl.id = 'owBossAnnounce';
    announceEl.innerHTML = '<span class="ey">Boss Spawned</span><span class="ti"></span>';
    document.body.appendChild(announceEl);
  }
  const msg = place ? (name + ' has spawned at ' + place) : (name + ' has spawned');
  announceEl.querySelector('.ti').textContent = msg;
  announceEl.classList.add('on');
  lastAnnounce = { name, place: place || '', text: msg, at: Date.now() };
  try { window.__owBossAnnounceLast = lastAnnounce; } catch (e) {}
  if (announceT) clearTimeout(announceT);
  announceT = setTimeout(() => { if (announceEl) announceEl.classList.remove('on'); }, 5500);
}

export function createOwBoss({ gfx, level, player, camera, ui, rpg, skills, foes, targeting, owCombat, storyVein, mp, bossDef = null, isQuestDone = null, onBossKilled = null }) {
  const DEF = bossDef || Z1_BOSS;
  const BCFG = DEF.config;
  const B_LOOT = DEF.lootRoll || B_LOOT;
  const B_CAST = DEF.castNames || B_CAST;
  const NET_PFX = BCFG.netPrefix || 'ow_b_';
  const PLACE = BCFG.place || (DEF.spot && DEF.spot.name) || 'Ithval';
  const TIMED_SEC = BCFG.timedRespawn || 600;
  const gy = (x, z) => level.terrainY(x, z);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ri = (a, b) => Math.floor(rnd(a, b + 1));
  const r2 = (v) => Math.round(v * 100) / 100;
  const sp0 = storyVein && storyVein.spots;
  const spot = DEF.spot || (BCFG.x != null ? { x: BCFG.x, z: BCFG.z } : ((sp0 && (sp0.grist || sp0.pine)) || { x: -971, z: 967 }));
  const HOME = { x: spot.x, z: spot.z };
  const conditions = owCombat && owCombat.conditions ? owCombat.conditions : null;
  const gearPerks = owCombat && owCombat.gearPerks ? owCombat.gearPerks : null;
  const hazards = owCombat && owCombat.hazards ? owCombat.hazards : null;
  const isPell = BCFG.id === 'ow_boss_darragh_pell';
  const isGrist = BCFG.id === 'ow_boss_cullane_grist';
  const checkQuestDone = () => {
    if (typeof isQuestDone === 'function') { try { return !!isQuestDone(); } catch (e) { return false; } }
    return !!(storyVein && storyVein.state && storyVein.state().grist === 'done');
  };

  // ---------- net ----------
  const net = {
    online: () => !!(mp && mp.net && mp.net.online),
    isMaster: () => !mp || !mp.net || !mp.net.online || mp.net.isMaster,
    myNr: () => (mp && mp.net && mp.net.online ? mp.net.myNr : 0),
    remotes: () => (mp && mp.remotes ? [...mp.remotes.values()] : []),
    send: (m, to) => { if (mp && mp.net && mp.net.online) mp.net.send(3, m, to); },
  };
  // EV.MSG code is 4 in net.js (checked below at runtime through mp if exposed)
  const isAuth = () => net.isMaster();

  const root = new THREE.Group(); root.name = 'ow_boss_' + BCFG.id; gfx.scene.add(root);

  // ---------- boss entity (joins foes.list so auto-target, tap-lock, swings and skills see it) ----------
  const b = {
    id: BCFG.id, idx: -1, owEnemy: true, owExternal: true, boss: true, camp: BCFG.id, kind: BCFG.id, name: BCFG.name, level: BCFG.level,
    maxHp: BCFG.hpSolo, hp: BCFG.hpSolo, defense: BCFG.defense, attack: BCFG.meleeDmg, radius: BCFG.radius, height: BCFG.height,
    home: HOME, x: HOME.x, z: HOME.z, yaw: Math.PI, state: 'idle', targetable: true, alive: true, awake: false, moving: false,
    windup: 0, hitFlash: 0, deadT: 0, tgtNr: 0, players: 1, cast: '', castT: 0, castDur: 0, castYaw: 0, whistleN: 0,
    nx: null, nz: 0, nyaw: 0, respawnIn: 0, kx: 0, kz: 0,
  };
  b.takeHit = (dmg, fx, fz, knock) => basicHit(b, dmg, fx, fz);
  b.extDamage = (amount, o) => applyDamage(b, amount, o);
  b.netState = () => [r2(b.x), r2(b.z), r2(b.yaw), r2(b.hp), 0, 0, 0, 0];
  b.netPush = () => {};
  if (foes && Array.isArray(foes.list)) foes.list.push(b);
  const prevEngaged = foes && foes.engaged;
  if (foes) foes.engaged = (x, z, r) => !!((b.alive && (b.state === 'chase' || b.state === 'attack')) || (prevEngaged && prevEngaged(x, z, r)));

  // ---------- summoned Pulled Hounds (external foes, synced with the boss) ----------
  const adds = [];
  const hdef = KINDS[BCFG.addKind || 'pulled_hound'] || KINDS.pulled_hound;
  function makeAdd(slot) {
    const n = BCFG.houndLevel - 1;
    const e = {
      id: BCFG.id + '_hound_' + slot, idx: -1, owEnemy: true, owExternal: true, bossAdd: true, slot, camp: 'peat_rack_cut', kind: BCFG.addKind || 'pulled_hound', name: hdef.name || 'Tracehound', level: BCFG.houndLevel, def: hdef,
      maxHp: Math.round(hdef.hp + hdef.hpPerLv * n), hp: 0, attack: hdef.attack + hdef.atkPerLv * n, defense: Math.round(hdef.defense + hdef.defPerLv * n),
      xpReward: Math.round(hdef.xp + hdef.xpPerLv * n), copperRange: copperRangeFor(BCFG.houndLevel), lootTable: hdef.loot,
      home: { x: HOME.x, z: HOME.z }, x: HOME.x, z: HOME.z, yaw: 0, radius: hdef.radius * hdef.scale, height: hdef.height * hdef.scale,
      attackRange: 2.4, state: 'idle', targetable: false, alive: false, active: false, awake: false, moving: false, windup: 0, atkCd: 1, hitFlash: 0, deadT: 0, tgtNr: 0,
      contrib: new Set(), rewarded: false, nx: null, nz: 0, nyaw: 0,
    };
    e.takeHit = (dmg, fx, fz) => basicHit(e, dmg, fx, fz);
    e.extDamage = (amount, o) => applyDamage(e, amount, o);
    e.netState = () => [r2(e.x), r2(e.z), r2(e.yaw), r2(e.hp), 0, 0, 0, 0];
    e.netPush = () => {};
    adds.push(e);
    if (foes && Array.isArray(foes.list)) foes.list.push(e);
    return e;
  }
  for (let i = 0; i < 6; i++) makeAdd(i);

  // ---------- visuals ----------
  const M = {
    tele: gfx.basic(0xd8412e, { transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide }),
    teleEdge: gfx.basic(0xff6a4a, { transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }),
    mire: gfx.basic(0x7a3fb0, { transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide }),
    crown: gfx.basic(0xbfe3ff, { transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }),
    crownGlow: gfx.basic(0x8fc8ff, { transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }),
    sack: gfx.lambertFade(0x6b5234), sackGlow: gfx.basic(0xffd27a, { transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }),
    coin: gfx.lambert(0xd08a4a, { emissive: 0x6a3a14, emissiveIntensity: 0.6 }),
    ph: gfx.lambertFade(0x3a3330),
  };
  let teleStyle = null;
  function registerTelegraphStyle(fn) { teleStyle = typeof fn === 'function' ? fn : null; }

  // ground telegraphs
  const halfArc = (BCFG.sweepArcDeg / 2) * Math.PI / 180;
  const sweepMesh = new THREE.Mesh(new THREE.CircleGeometry(BCFG.sweepReach + b.radius * 0.6, 28, Math.PI / 2 - halfArc, halfArc * 2), M.tele);
  sweepMesh.rotation.x = -Math.PI / 2; sweepMesh.visible = false; root.add(sweepMesh);
  const mireMesh = new THREE.Mesh(new THREE.RingGeometry(BCFG.mireRadius - 0.22, BCFG.mireRadius, 36), M.teleEdge);
  mireMesh.rotation.x = -Math.PI / 2; mireMesh.visible = false; root.add(mireMesh);
  const mireFill = new THREE.Mesh(new THREE.CircleGeometry(BCFG.mireRadius - 0.2, 36), M.mire);
  mireFill.rotation.x = -Math.PI / 2; mireFill.visible = false; root.add(mireFill);
  const meleeRing = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.05, 24), M.tele);
  meleeRing.rotation.x = -Math.PI / 2; meleeRing.visible = false; root.add(meleeRing);
  const mire = { on: false, nr: 0, x: 0, z: 0 };

  // Invulnerable shield visual (Darragh Pell add waves) + Channeled Cairn totem (Cullane Grist)
  const shieldMat = gfx.basic(0xffe694, { transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const shieldRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.52, 32).rotateX(-Math.PI / 2), shieldMat);
  shieldRing.position.y = 0.14; shieldRing.visible = false;
  const shieldDome = new THREE.Mesh(new THREE.SphereGeometry(1.45, 16, 12), gfx.basic(0xffeb9c, { transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
  shieldDome.position.y = 1.35; shieldDome.visible = false;
  const shieldGroup = new THREE.Group(); shieldGroup.add(shieldRing, shieldDome); root.add(shieldGroup);

  const cairn = {
    id: BCFG.id + '_cairn', idx: -2, owEnemy: true, owExternal: true, bossCairn: true, kind: 'boss_cairn',
    name: 'Wake the Stones', level: BCFG.level,
    maxHp: 85, hp: 0, defense: 4, radius: 0.9, height: 2.1,
    x: HOME.x, z: HOME.z, yaw: 0, state: 'idle', active: false, alive: false, targetable: false, hitFlash: 0,
    group: null, plate: null,
  };
  cairn.takeHit = (dmg, fx, fz) => basicHit(cairn, dmg, fx, fz);
  cairn.extDamage = (amount, o) => applyDamage(cairn, amount, o);
  cairn.netState = () => [r2(cairn.x), r2(cairn.z), 0, r2(cairn.hp), 0, 0, 0, 0];
  cairn.netPush = () => {};
  if (isGrist) {
    const cg = new THREE.Group();
    const runeMat = gfx.basic(0xffbd64, { transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const cr = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.12, 24).rotateX(-Math.PI / 2), runeMat); cr.position.y = 0.1; cg.add(cr);
    cg.visible = false; root.add(cg); cairn.group = cg;
    if (foes && Array.isArray(foes.list)) foes.list.push(cairn);
  }


  // boss body
  const holder = new THREE.Group(); root.add(holder); b.group = holder;
  let rend = null, bossRenderer = null, bodyReady = false;
  function placeholderBody() {
    const g = new THREE.Group();
    const pillMat = BCFG.pillColor ? gfx.lambert(BCFG.pillColor) : M.ph;
    const rad = BCFG.pillPlaceholder ? 0.56 : 0.42;
    const len = BCFG.pillPlaceholder ? 1.55 : 1.3;
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len, 6, 12), pillMat);
    m.position.y = rad + len * 0.5 + 0.08;
    g.add(m);
    if (BCFG.pillPlaceholder) {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.32), gfx.lambert(0xd8ccb4));
      visor.position.set(0, m.position.y + 0.55, rad * 0.92);
      g.add(visor);
      const sh = new THREE.Mesh(new THREE.CircleGeometry(0.88, 16).rotateX(-Math.PI / 2), gfx.basic(0x0a0a0c, { transparent: true, opacity: 0.5, depthWrite: false }));
      sh.position.y = 0.05; g.add(sh);
      const crown = new THREE.Group();
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 6, 20), M.crown); band.rotation.x = Math.PI / 2; crown.add(band);
      crown.position.y = m.position.y + len * 0.5 + rad + 0.24;
      g.add(crown);
      return {
        object: g, placeholder: true,
        update(dt, t, en) {
          crown.rotation.y = t * 0.8;
          m.position.y = rad + len * 0.5 + 0.08 + (en.moving ? Math.abs(Math.sin(t * 8)) * 0.08 : Math.sin(t * 2) * 0.03);
        },
        reset() {},
      };
    }
    return { object: g, placeholder: true };
  }
  async function brawnyBody() {
    const loader=new GLTFLoader();
    let gltf;
    if(hasWorldKTX2()&&!new URLSearchParams(location.search).has('jpg')){
      loader.setKTX2Loader(getWorldKTX2Loader(gfx.renderer));
      try{gltf=await loader.loadAsync('./assets/burden/burden_anim_v8_ktx2.glb');}
      catch(err){console.warn('[Voss] loading original model',err);}
    }
    gltf??=await loader.loadAsync('./assets/burden/burden_anim_v8_jpg.glb');
    const body=gltf.scene,anim=makeAnimator(body,gltf.animations);
    // brawny build: heavy body + broad shoulders morphs on the rig
    body.traverse((n) => {
      if (!n.isMesh) return;
      n.frustumCulled = false;
      const dict = n.morphTargetDictionary, inf = n.morphTargetInfluences;
      if (dict && inf) { if (dict.build_heavy !== undefined) inf[dict.build_heavy] = 1; if (dict.shoulders_broad !== undefined) inf[dict.shoulders_broad] = 0.8; }
      const src = n.material;
      const m = gfx.lambert(0xffffff,{ flatShading:false, emissive:0x211a23, map: src.map || null, normalMap: src.normalMap || null, alphaTest: src.alphaTest, vertexColors: src.vertexColors, side: src.side });
      // peat-dark, corpse-pale overseer: desaturated and darkened so he never reads as another player
      m.color.setRGB(.76,.69,.67);
      n.material = m;
      pro(n,gfx);
    });

    const whistle=isGrist?fitWhistler(gfx,body):null;
    anim.play('Idle_ShoulderHammer', { fade: 0 }); anim.update(0);
    body.updateMatrixWorld(true);
    const box = new THREE.Box3(), tmp = new THREE.Box3();
    body.traverse((n) => { if (n.isSkinnedMesh && n.name !== 'Hammer') { n.skeleton.update(); tmp.makeEmpty().expandByObject(n, true); box.union(tmp); } });
    const naturalH = Math.max(0.5, box.max.y - box.min.y), s = (1.75 / naturalH) * BCFG.bodyScale;
    body.scale.setScalar(s); body.position.y = -box.min.y * s;
    const g = new THREE.Group(); g.add(body);
    // The Whistler signals with brass. Other encounters keep their circlet.
    const crown = new THREE.Group();
    if(!isGrist){
      const head = body.getObjectByName('head');
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.016, 6, 20), M.crown); band.rotation.x = Math.PI / 2; crown.add(band);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const p = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.075, 4), M.crown); p.position.set(Math.sin(a) * 0.13, 0.04, Math.cos(a) * 0.13); crown.add(p); }
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), M.crownGlow); crown.add(glow);
      crown.position.set(0, 0.33, 0.0);   // floats just above the crown of the head (head bone sits at the skull base)
      if (head) head.add(crown); else { crown.position.y = 1.75 * BCFG.bodyScale + 0.1; g.add(crown); }
    }
    let dead = false, castAction, lastCast='', alert=false, lift=0;
    return {
      object: g, crown,
      interrupt(){lastCast='';lift=0;anim.play('Hit_React',{fade:.055,restart:true});},
      update(dt, t, en) {
        if(whistle)whistle.visible=en.alive&&en.cast==='whistle';
        if(en.awake&&!alert) lift=.95;
        alert=en.awake;
        if(!alert)lift=0;
        lift=Math.max(0,lift-dt);
        const flare=Math.sin(Math.PI*lift/.95);
        const ambush=en.cast==='ambush'?Math.sin(Math.PI*Math.min(1,en.castT/.65)):0;
        if(!isGrist){
          crown.scale.setScalar((1+.62*flare+.72*ambush)*(en.alive?1:Math.max(0,1-en.deadT*1.7)));
          crown.rotation.y = t * 0.6; M.crown.opacity = 0.7 + Math.sin(t * 2.2) * 0.15;
        }
        g.rotation.x=en.alive&&!whistle?.visible?-.13*flare+.21*ambush:0;
        if (!en.alive) { if (!dead) { dead = true; anim.play('Death', { fade: 0.1 }); } anim.update(dt); return; }
        dead = false;
        if (en.hitFlash > 0.1 && anim.current !== 'Hit_React' && !(en.cast)) anim.play('Hit_React', { fade: 0.05, restart: true });
        // play() restarts one-shots. Seek the swing once per cast clock instead.
        if(whistle?.visible){
          // Keep the hammer shouldered through the signal. A windup here
          // would incorrectly telegraph a second melee attack.
          if(lastCast)castAction?.setEffectiveTimeScale(1);
          lastCast='';
          anim.play('Idle_ShoulderHammer',{fade:.12});
        }else if(en.cast){
          const clip=en.cast==='melee'?'Attack_1':en.cast==='sweep'||en.cast==='rollers'?'Attack_2':'Attack_3';
          if(lastCast!==en.cast||anim.current!==clip)castAction=anim.play(clip,{fade:.085,restart:true,speed:0});
          lastCast=en.cast;
          if(castAction){
            const k=Math.min(1,en.castT/Math.max(.01,en.castDur));
            castAction.time=castAction.getClip().duration*(.05+.67*k*k);
          }
        }else if(lastCast){
          lastCast='';castAction?.setEffectiveTimeScale(1);anim.play(en.moving?'Walk':'Idle_ShoulderHammer',{fade:.14});
        }
        else if (anim.current === 'Hit_React' && !anim.finished()) { /* let flinch finish */ }
        else if (en.moving) anim.play('Walk', { fade: 0.12, speed: 1.25 });
        else anim.play('Idle_ShoulderHammer', { fade: 0.18 });
        anim.update(dt);
      },
      reset() { dead = alert = false; lift=0; lastCast=''; anim.play('Idle_ShoulderHammer', { fade: 0 }); },
    };
  }
  function setBody(r) {
    if (rend && rend.object) holder.remove(rend.object);
    rend = r && r.isObject3D ? { object: r } : r;
    if (!rend || !rend.object) rend = placeholderBody();
    holder.add(rend.object);
  }
  setBody(placeholderBody());
  function registerBossRenderer(fn) {
    bossRenderer = typeof fn === 'function' ? fn : null;
    if (!bossRenderer) return false;
    try { const r = bossRenderer(b, { THREE, gfx, level }); if (r && typeof r.then === 'function') r.then((rr) => setBody(rr)).catch((e) => console.warn('[ow boss] renderer', e)); else setBody(r); } catch (e) { console.warn('[ow boss] renderer failed', e); }
    return true;
  }
  if (BCFG.pillPlaceholder) { bodyReady = true; } else { brawnyBody().then((r) => { if (!bossRenderer) setBody(r); bodyReady = true; }).catch((e) => { console.warn('[ow boss] brawny body unavailable', e); bodyReady = true; }); }

  // hound visuals: Astra's rigged Pulled Hound (corrick15) when it loads, box silhouette until then
  let houndAsset = null;
  new GLTFLoader().loadAsync('./assets/open_world/corrick15/pulled_hound.glb').then((g) => {
    const fur=hide(gfx,true);
    g.scene.traverse(n=>{if(n.isSkinnedMesh){coat(n.geometry,"hound");n.material.dispose();n.material=fur;}});
    houndAsset = g; for (const e of adds) buildAdd(e); }).catch(() => {});
  function buildAdd(e) {
    if (e.group) root.remove(e.group);
    const g = new THREE.Group(); root.add(g); e.group = g;
    if (houndAsset) {
      const body = cloneSkinned(houndAsset.scene); body.scale.setScalar(1.66 * 1.06); body.position.y = -0.259 * 1.66;
      body.traverse((n) => { if (n.isSkinnedMesh) n.frustumCulled = false; });
      if(isGrist)fitWhistlerHound(gfx,body);
      const mixer = new THREE.AnimationMixer(body), acts = {};
      for (const c of houndAsset.animations) {
        const a=acts[c.name]=mixer.clipAction(c);
        if(c.name==='Death'||c.name==='Idle_HitReact1'){a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;}
      }
      let active = '';
      const play = (k) => { if (active === k || !acts[k]) return; if (acts[active]) acts[active].fadeOut(0.12); acts[k].reset().fadeIn(0.12).play(); active = k; };
      play('Idle_2_HeadLow');
      g.add(body); e.rig = true;
      let hurt=0;
      e.rend = { update(dt) {
        hurt=Math.max(0,hurt-dt);
        if(!e.alive){hurt=0;play('Death');}
        else if(e.windup>0){hurt=0;play('Attack');}
        else if(e.hitFlash>.11&&!hurt){hurt=.31;play('Idle_HitReact1');}
        else if(!hurt)play(e.moving?'Gallop':'Idle_2_HeadLow');
        e.hitFlash=Math.max(0,e.hitFlash-dt);
        mixer.update(dt);
      } };
    } else {
      const s = hdef.scale;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.4 * s, 1.05 * s), M.ph); m.position.y = 0.62 * s; g.add(m);
      e.rend = { update() {} };
    }
    const tele = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.95, 20), M.tele); tele.rotation.x = -Math.PI / 2; tele.position.y = 0.06; tele.visible = false; g.add(tele); e.tele = tele;
    g.visible = e.active && (e.alive || e.deadT < 2.2);
  }
  for (const e of adds) buildAdd(e);

  // ---------- DOM: boss bar, nameplates, combat text ----------
  if (!document.getElementById('owBossCss')) {
    const css = document.createElement('style'); css.id = 'owBossCss';
    css.textContent = [
      '.owBossBar{position:fixed;left:50%;transform:translateX(-50%);top:calc(var(--sat) + 66px);z-index:12;display:none;width:min(236px,62vw);padding:5px 9px 6px;border-radius:9px;background:linear-gradient(rgba(18,12,14,.86),rgba(8,7,9,.9));border:1px solid rgba(150,60,50,.75);box-shadow:0 3px 14px #000;pointer-events:none;color:var(--bone);text-shadow:0 1px 2px #000}',
      '.owBossBar .hd{display:flex;justify-content:space-between;align-items:baseline;font-size:11.5px;font-weight:700;letter-spacing:.06em}',
      '.owBossBar .hd b{color:#e7a08c;font-weight:700}',
      '.owBossBar .pc{font-size:9.5px;padding:1px 5px;border-radius:6px;border:1px solid rgba(201,154,74,.7);color:#f0c46a;margin-left:6px}',
      '.owBossBar .hp{position:relative;height:8px;margin-top:3px;border-radius:4px;background:rgba(0,0,0,.7);overflow:hidden;border:1px solid rgba(0,0,0,.6)}',
      '.owBossBar .hp i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#7d1f1a,#d8463a)}',
      '.owBossBar .hp span{position:absolute;inset:0;text-align:center;font-size:8px;line-height:8px;color:#fff}',
      '.owBossBar .cs{height:12px;margin-top:2px;text-align:center;font-size:10px;letter-spacing:.08em;color:#ffb08a;text-transform:uppercase}',
      '.owbp{position:absolute;left:0;top:0;display:none;pointer-events:none;text-align:center;white-space:nowrap;font-size:10.5px;font-weight:600;color:#f1d7d0;text-shadow:0 1px 2px #000,0 0 5px #000;z-index:6}',
      '.owbp .hb{display:block;width:40px;height:4px;margin:2px auto 0;border-radius:2px;background:rgba(0,0,0,.65);overflow:hidden}.owbp .hb i{display:block;height:100%;background:#d8463a}',
      '.owbf{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;font-size:17px;font-weight:700;color:#fff;text-shadow:0 2px 3px #000,0 0 6px #000;z-index:7}',
      '.owbf.crit{font-size:23px;color:#ffd35a}.owbf.taken{color:#ff7a66;font-size:16px}.owbf.miss{font-size:12px;color:#cfc8bb}.owbf.dot{font-size:13px;color:#e3b8ff}',
      '.owbf.xp{font-size:15px;font-weight:700;color:#ffe08a;letter-spacing:.03em;text-shadow:0 1px 2px #000,0 0 6px #000,0 0 2px #000}',
    ].join('\n');
    document.head.appendChild(css);
  }
  const wui = document.getElementById('wui') || document.body;
  const bar = document.createElement('div');
  bar.id = BCFG.id === 'ow_boss_cullane_grist' ? 'owBossBar' : ('owBossBar_' + BCFG.id);
  bar.className = 'owBossBar';
  bar.innerHTML = '<div class="hd"><span class="nm"></span><span><span class="pc"></span></span></div><div class="hp"><i></i><span></span></div><div class="owCastWrap"><i></i></div><div class="owCondRow"></div><div class="cs"></div>';
  bar.setAttribute('aria-label', BCFG.name);
  bar.querySelector('.nm').innerHTML = BCFG.name.split(',')[0] + ' · <b>Lv ' + BCFG.level + '</b>';
  document.body.appendChild(bar);
  for (const e of adds) { const el = document.createElement('div'); el.className = 'owbp'; el.innerHTML = '<span class="n">' + e.name + ' · Lv ' + e.level + '</span><span class="hb"><i></i></span>'; wui.appendChild(el); e.plate = el; }
  const fcts = [];
  const sc = { x: 0, y: 0, vis: false };
  function fct(x, y, z, text, cls) {
    const el = document.createElement('div'); el.className = 'owbf' + (cls ? ' ' + cls : ''); el.textContent = text; wui.appendChild(el);
    fcts.push({ el, x: x + rnd(-0.3, 0.3), y: gy(x, z) + y, z, t: 0, life: cls === 'xp' ? 1.6 : 1.0, xp: cls === 'xp' });
    if (fcts.length > 30) fcts.shift().el.remove();
  }

  // ---------- fight state (master) ----------
  const threat = new Map();        // nr -> {total, recent}
  const participants = new Set();  // nr engaged in this pull (drives HP scaling; grows when players join, shrinks when one leaves / disconnects for 6 s)
  const contrib = new Set();       // nr who damaged the boss (kill credit)
  let fightOn = false, pullGrace = 0, cd = { melee: 1.2, sweep: 4.5, mire: 7, mark: 9.5, rally: 12, uproot: 8, cairn: 13, rollers: 11 }, castCd = 0, callout = '', calloutT = 0;
  let markToggle = 0, phase2 = false, ambushLungeT = 0, ambushVx = 0, ambushVz = 0, ambushHit = false;
  b.invulnerable = false;
  let leashT = 0, deadClock = 0, rewardedHere = false, snapT = 0, time = 0;
  const stats = { pulls: 0, sweeps: 0, mires: 0, whistles: 0, kills: 0, snapsSent: 0, snapsRecv: 0, invulnWaves: 0, interrupts: 0, uproots: 0, cairns: 0, marks: 0, rollers: 0, ambushes: 0, shockwaves: 0 };

  function players() {
    const out = [{ nr: net.myNr(), x: player.x, z: player.z, alive: !!player.alive && player.state !== 'dead' && player.state !== 'downed', me: true }];
    if (net.online()) for (const r of net.remotes()) if (r.have) out.push({ nr: r.nr, x: r.x, z: r.z, alive: r.alive !== false, me: false });
    return out;
  }
  const byNr = (nr) => players().find((q) => q.nr === nr) || null;
  const dTo = (e, q) => Math.hypot(e.x - q.x, e.z - q.z);
  function scaledMax(n) { return Math.round(BCFG.hpSolo * (1 + BCFG.perExtra * (Math.max(1, Math.min(BCFG.maxPlayers, n)) - 1))); }
  let stuckT = 0, lastAct = { x: HOME.x, z: HOME.z, hp: BCFG.hpSolo }, simNow = 0;
  const goneT = new Map();   // participant nr -> seconds spent dead / away / disconnected mid-fight
  function refreshScale() {
    const n = Math.max(1, participants.size);
    if (n === b.players) return;
    const ratio = b.maxHp > 0 ? b.hp / b.maxHp : 1;
    b.players = n; b.maxHp = scaledMax(n);
    if (fightOn) b.hp = Math.max(1, Math.round(ratio * b.maxHp)); else b.hp = b.maxHp;
  }
  function addThreat(nr, dmg) {
    if (nr == null) return;
    const t = threat.get(nr) || { total: 0, recent: 0 };
    t.total += dmg; t.recent += dmg; threat.set(nr, t);
    contrib.add(nr); participants.add(nr); refreshScale();
  }
  function pickThreat() {
    const ps = players();
    let best = null, bs = -Infinity;
    for (const q of ps) {
      if (!q.alive) continue;
      const t = threat.get(q.nr);
      const score = t ? t.recent + t.total * 0.25 : 0;
      const near = dTo(b, q) <= BCFG.leashRadius;
      if (!near) continue;
      if (score > bs + 0.01 || (Math.abs(score - bs) <= 0.01 && best && dTo(b, q) < dTo(b, best))) { bs = score; best = q; }
    }
    if (!best) best = ps.find((q) => q.alive && dTo(b, q) <= BCFG.leashRadius + 8) || null;
    if (!best) { b.tgtNr = 0; return null; }
    // sticky: switch only when another player clearly out-threats the current target (lets a burst peel him off)
    const cur = b.tgtNr !== null ? ps.find((q) => q.nr === b.tgtNr && q.alive) : null;
    if (cur && best && cur !== best && dTo(b, cur) <= BCFG.leashRadius) {
      const tc = threat.get(cur.nr), tb = threat.get(best.nr);
      const sc0 = tc ? tc.recent + tc.total * 0.25 : 0, sb = tb ? tb.recent + tb.total * 0.25 : 0;
      if (sb < sc0 * 1.15 + 1) best = cur;
    }
    b.tgtNr = best ? best.nr : 0;
    return best;
  }


  function setInvulnerable(on, msg) {
    b.invulnerable = !!on;
    if (conditions) {
      if (on) conditions.apply(b.id, 'invulnerable', 180, { sticky: true });
      else conditions.remove(b.id, 'invulnerable');
    }
    if (msg) { callout = msg; calloutT = 3.2; ui.toast(msg); }
  }
  function clearCairn() {
    cairn.active = false; cairn.alive = false; cairn.targetable = false; cairn.hp = 0;
    if (cairn.group) cairn.group.visible = false;
    if (cairn.plate) cairn.plate.style.display = 'none';
    if (targeting && targeting.current === cairn) { targeting.current = null; targeting.locked = false; }
  }
  function spawnCairn() {
    if (!isGrist) return;
    const a = b.yaw + (Math.random() < 0.5 ? 1.2 : -1.2);
    cairn.x = b.x + Math.sin(a) * 4.2;
    cairn.z = b.z + Math.cos(a) * 4.2;
    cairn.maxHp = Math.round(75 + (b.players - 1) * 35);
    cairn.hp = cairn.maxHp;
    cairn.active = true; cairn.alive = true; cairn.targetable = true;
    if (cairn.group) { cairn.group.position.set(cairn.x, gy(cairn.x, cairn.z), cairn.z); cairn.group.visible = true; }
  }
  function isChannelInterruptable(castKind) {
    return castKind === 'rally' || castKind === 'cairn';
  }
  function interruptBoss(why) {
    if (!b.alive || !isChannelInterruptable(b.cast)) return false;
    const prev = b.cast;
    b.cast = ''; b.castT = 0; castCd = 1.0;
    const prevCairnX = (isGrist && prev === 'cairn') ? r2(cairn.x) : undefined;
    const prevCairnZ = (isGrist && prev === 'cairn') ? r2(cairn.z) : undefined;
    const prevCairnY = (isGrist && prev === 'cairn') ? r2(gy(cairn.x, cairn.z)) : undefined;
    if (prev === 'cairn') clearCairn();
    if (rend && rend.interrupt) rend.interrupt();
    const stagDur = prev === 'cairn' ? 3.2 : 3.0;
    if (conditions) conditions.apply(b.id, 'staggered', stagDur);
    try { bus.emit('owBoss:interrupt', { id: BCFG.id, name: BCFG.name, prev, source: why || 'interrupt', durationSec: stagDur, x: b.x, z: b.z, ...(prevCairnX != null ? { cairnX: prevCairnX, cairnY: prevCairnY, cairnZ: prevCairnZ } : {}) }); } catch (e) {}
    stats.interrupts++;
    const label = why === 'cairn_broken' ? 'CAIRN SHATTERED — STAGGERED!' : 'INTERRUPTED — STAGGERED!';
    fct(b.x, BCFG.height + 1.1, b.z, label, 'crit');
    if (gearPerks) gearPerks.onInterrupt(b, { reason: why, conditions, fct, baseStaggerDur: prev === 'cairn' ? 3.2 : 3.0, damageTarget: (h, d) => { if (h === b || h.bossAdd) applyDamage(h, d, { source: 'perk', cls: 'crit' }); else if (h.takeHit) h.takeHit(d, b.x, b.z, 0.8); } });
    callout = label; calloutT = 2.6;
    ui.toast(b.name + ': ' + label + ' (+35% damage)');
    return true;
  }

  // ---------- damage ----------
  function mitigate(e, raw) {
    const mods = skills ? skills.getStatModifiers(e.id) : { defensePct: 0, damageTakenPct: 0, damageTakenFlatPct: 0 };
    const def = Math.max(0, e.defense * (1 + (mods.defensePct || 0)));
    const mit = Math.min(0.75, def / (def + 100));
    return Math.max(1, Math.round(raw * (1 - mit) * Math.max(0, 1 + (mods.damageTakenPct || 0)) * (1 - Math.min(0.9, Math.max(0, mods.damageTakenFlatPct || 0)))));
  }
  function contact(e,amount,source,isCrit,skillId) {
    if(amount>0&&(source==='basic'||source==='skill')){
      bus.emit('owCombat:localContact',{enemy:e,amount,source,isCrit,skillId});
    }
  }
  function basicHit(e, dmg, fx, fz) {
    if (!e.alive || (e.bossAdd && !e.active)) return false;
    const crit = !!(rpg && rpg.combat && rpg.combat.lastCrit);
    if (!isAuth()) {
      net.send({ k: NET_PFX + 'hit', f: e.bossAdd ? e.slot : -1, d: r2(dmg), c: crit ? 1 : 0, b: 1 }, 'master');
      if (!takeover) { if(e!==b||!shieldRing.visible){e.hitFlash = 0.15;contact(e,dmg,'basic',crit);}return true; }
      applyDamage(e, mitigate(e, dmg), { crit, source: 'basic', by: net.myNr(), local: true }); return true;   // stalled master fallback
    }
    applyDamage(e, mitigate(e, dmg), { crit, source: 'basic', by: net.myNr() });
    return true;
  }
  function applyDamage(e, amount, o = {}) {
    if (!e.alive || ((e.bossAdd || e.bossCairn) && !e.active)) return 0;
    if (e === b && b.invulnerable) {
      fct(b.x, BCFG.height + 0.7, b.z, 'INVULNERABLE', 'miss');
      if (o.source === 'skill' && isInterruptSkill(o.skillId) && isChannelInterruptable(b.cast)) interruptBoss('skill');
      return 0;
    }
    const cm = conditions && e === b ? conditions.modsFor(b.id) : { dmgInMul: 1 };
    const baseDmg = Math.max(0, Math.round(amount * cm.dmgInMul));
    const perkMod = gearPerks ? gearPerks.modifyOutgoingDamage(e, baseDmg, { source: o.source || 'basic', isCrit: !!o.crit, skillId: o.skillId || null, conditions, fct }) : { dmg: baseDmg, bonusDmg: 0 };
    let dmg = perkMod.dmg + perkMod.bonusDmg;
    if (player && player.worldBuffDmgMul && player.worldBuffDmgMul !== 1 && dmg > 0 && o.source !== 'remote') dmg = Math.max(1, Math.round(dmg * player.worldBuffDmgMul));   // Ironbloom Fury (ow_shrines.js)
    if (e === b && o.source === 'skill' && isInterruptSkill(o.skillId) && isChannelInterruptable(b.cast)) interruptBoss('skill');
    if (!isAuth() && !o.local) {
      net.send({ k: NET_PFX + 'hit', f: e.bossAdd ? e.slot : -1, d: dmg, c: o.crit ? 1 : 0, s: o.cls || '' }, 'master');
      if (!takeover) {
      if(e!==b||!shieldRing.visible)contact(e,dmg,o.source,o.crit,o.skillId);
      e.hitFlash = 0.15; fct(e.x, e.height + 0.55, e.z, o.text || String(perkMod.dmg), o.crit ? 'crit' : (o.cls || ''));
      return dmg;
      }
    }
    const by = o.by != null ? o.by : net.myNr();
    e.hp = Math.max(0, e.hp - dmg); e.hitFlash = 0.15;
    fct(e.x, e.height + 0.55, e.z, o.text || String(perkMod.dmg), o.crit ? 'crit' : (o.cls || ''));
    contact(e,dmg,o.source,o.crit,o.skillId);
    if (gearPerks) gearPerks.onHit(e, dmg, { source: o.source || 'basic', isCrit: !!o.crit, skillId: o.skillId || null, conditions, fct });
    if (e === b) { addThreat(by, dmg); if (!fightOn && b.alive) startFight('hit'); }
    else if (e.bossAdd) e.contrib.add(by);
    if (e.hp <= 0) {
      if (e === b) { if (gearPerks) gearPerks.onKill(b, { fct }); killBoss(); }
      else if (e.bossCairn) { clearCairn(); interruptBoss('cairn_broken'); }
      else { if (gearPerks) gearPerks.onKill(e, { fct }); killAdd(e); }
    }
    else if (e.bossAdd && e.state === 'idle') e.state = 'chase';
    return dmg;
  }
  bus.on('skills:hit', (d) => {
    if (!d || d.casterId !== 'player') return;
    const e = [b, cairn, ...adds].find((x) => x.id === d.targetId); if (!e) return;
    applyDamage(e, d.final, { crit: d.isCrit, source: 'skill', skillId: d.skillId });
  });
  bus.on('skills:tick', (d) => {
    if (!d || d.kind !== 'dot' || !isAuth()) return;
    const e = [b, cairn, ...adds].find((x) => x.id === d.targetId); if (!e) return;
    applyDamage(e, d.amount, { cls: 'dot', source: 'dot' });
  });
  bus.on('skills:effect', (d) => {
    if (!d || !d.effect || d.targetId !== b.id) return;
    if (d.effect.id === 'stagger' && isChannelInterruptable(b.cast)) interruptBoss('stagger');
  });

  // ---------- fight flow ----------
  function startFight(why) {
    fightOn = true; pullGrace = 1.0; stats.pulls++; stuckT = 0; lastAct = { x: b.x, z: b.z, hp: b.hp };
    try { bus.emit('owBoss:aggro', { id: BCFG.id, name: BCFG.name, x: b.x, z: b.z, why }); } catch (e) {}
    b.state = 'chase'; b.awake = true;
    for (const q of players()) if (q.alive && dTo(b, q) <= BCFG.scaleRange) participants.add(q.nr);
    refreshScale();
  }
  function clearAdds() {
    for (const e of adds) { e.active = false; e.alive = false; e.targetable = false; e.state = 'idle'; if (e.group) e.group.visible = false; if (e.plate) e.plate.style.display = 'none'; if (targeting && targeting.current === e) { targeting.current = null; targeting.locked = false; } }
  }
  function resetBoss(reason) {
    fightOn = false; threat.clear(); participants.clear(); contrib.clear();
    b.hp = b.maxHp = BCFG.hpSolo; b.players = 1; b.x = HOME.x; b.z = HOME.z; b.state = 'idle'; b.awake = false; b.cast = ''; b.castT = 0; b.whistleN = 0; b.tgtNr = 0;
    mire.on = false; clearAdds(); clearCairn(); setInvulnerable(false); phase2 = false; ambushLungeT = 0; leashT = 0; goneT.clear(); stuckT = 0; lastAct = { x: b.x, z: b.z, hp: b.hp };
    cd = { melee: 1.2, sweep: 4.5, mire: 7, mark: 9.5, rally: 12, uproot: 8, cairn: 13, rollers: 11 }; castCd = 0;
    if (conditions) conditions.clear(b.id);
    if (hazards) hazards.clearBySource(b.id);
    if (skills) skills.clearEffects(b.id);
    if (rend && rend.reset) rend.reset();
    pushSnap(true);
  }
  let timedActive = false;
  let nextSpawnAt = 0;
  // Restore active 10-minute IRL cooldown if the boss's quest is already done
  {
    const saved = loadBossTimers();
    const tAt = saved[BCFG.id] || 0;
    if (checkQuestDone() && tAt > Date.now()) {
      b.alive = false; b.targetable = false; b.state = 'dead'; b.hp = 0; b.deadT = 9;
      holder.visible = false; timedActive = true; nextSpawnAt = tAt;
    }
  }
  function remainingRespawnSec() {
    if (b.alive) return 0;
    if (timedActive && nextSpawnAt > 0) return Math.max(0, (nextSpawnAt - Date.now()) / 1000);
    return Math.max(0, BCFG.respawn - deadClock);
  }
  function killBoss() {
    if (!b.alive) return;
    b.alive = false; b.targetable = false; b.state = 'dead'; b.hp = 0; b.awake = false; b.cast = ''; b.castT = 0; b.deadT = 0; deadClock = 0;
    const deadCairn = isGrist && (cairn.active || cairn.x || cairn.z) ? { cairnX: r2(cairn.x), cairnY: r2(gy(cairn.x, cairn.z)), cairnZ: r2(cairn.z) } : null;
    mire.on = false; clearAdds(); clearCairn(); setInvulnerable(false); phase2 = false; ambushLungeT = 0; stats.kills++;
    if (conditions) conditions.clear(b.id);
    if (hazards) hazards.clearBySource(b.id);
    if (targeting && targeting.current === b) { targeting.current = null; targeting.locked = false; }
    if (skills) skills.clearEffects(b.id);
    const by = [...contrib];
    if (net.online()) net.send({ k: NET_PFX + 'dead', by, x: r2(b.x), z: r2(b.z), s: 1, ...(deadCairn || {}) });
    try { bus.emit('owBoss:dead', { id: BCFG.id, name: BCFG.name, place: PLACE, x: b.x, z: b.z, by, ...(deadCairn || {}) }); } catch (e) {}
    rewardBoss(by, b.x, b.z);
    if (checkQuestDone()) {
      timedActive = true;
      nextSpawnAt = Date.now() + TIMED_SEC * 1000;
      saveBossTimer(BCFG.id, nextSpawnAt);
    } else {
      timedActive = false;
      nextSpawnAt = 0;
      saveBossTimer(BCFG.id, 0);
    }
    fightOn = false;
    pushSnap(true);
  }
  function remoteKillBoss(by, x, z, cairnPos) {
    const deadCairn = isGrist
      ? (cairnPos && cairnPos.cairnX != null ? cairnPos : ((cairn.active || cairn.x || cairn.z) ? { cairnX: r2(cairn.x), cairnY: r2(gy(cairn.x, cairn.z)), cairnZ: r2(cairn.z) } : null))
      : null;
    if (b.alive) {
      b.alive = false; b.targetable = false; b.state = 'dead'; b.hp = 0; b.cast = ''; b.deadT = 0;
      mire.on = false; clearAdds(); clearCairn();
      if (targeting && targeting.current === b) { targeting.current = null; targeting.locked = false; }
    }
    if (x != null) { b.x = x; b.z = z; }
    try { bus.emit('owBoss:dead', { id: BCFG.id, name: BCFG.name, place: PLACE, x: b.x, z: b.z, by: Array.isArray(by) ? by : [], ...(deadCairn || {}) }); } catch (e) {}
    rewardBoss(by, b.x, b.z);
  }
  function respawnBoss(announce = false) {
    timedActive = false; nextSpawnAt = 0; saveBossTimer(BCFG.id, 0);
    b.alive = true; b.targetable = true; b.state = 'idle'; b.deadT = 0; rewardedHere = false; resetBoss('respawn');
    holder.visible = true; holder.rotation.x = 0;
    if (announce) {
      showBossAnnouncement(BCFG.name, PLACE);
      if (net.online()) net.send({ k: NET_PFX + 'spawn', name: BCFG.name, place: PLACE });
    }
  }

  // ---------- rewards ----------
  const pouches = [];
  function dropPouch(copper, items) {
    const g = new THREE.Group(); const px = b.x + rnd(-1.2, 1.2), pz = b.z + rnd(1.2, 2.2); g.position.set(px, gy(px, pz), pz); root.add(g);
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    add(new THREE.SphereGeometry(0.28, 8, 6), M.sack, 0, 0.24, 0).scale.set(1, 0.85, 1);
    add(new THREE.CylinderGeometry(0.08, 0.13, 0.12, 6), M.sack, 0, 0.48, 0);
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 8), M.coin, 0.22, 0.03, 0.12);
    add(new THREE.SphereGeometry(0.7, 10, 8), M.sackGlow, 0, 0.3, 0);
    const pouch = {g, x:px, z:pz, copper, items:items.map(it=>({...it})), t:0, from:BCFG.name, boss:true};
    owCombat.loot.add(pouch, pouches, 180);
    return pouch;
  }
  function rollLoot() {
    const r = Math.random(); let acc = 0;
    for (const l of B_LOOT) { acc += l.chance; if (r < acc) { if (rpg.owns(l.id)) return [{ id: 'bog_sinew', qty: 2 }, { id: 'wire_scrap', qty: 1 }]; return [{ id: l.id, qty: 1 }]; } }
    return [{ id: 'bog_sinew', qty: 2 }, { id: 'wire_scrap', qty: 1 }];
  }
  let lastReward = null;
  function rewardBoss(by, x, z) {
    if (rewardedHere) return false;
    const me = net.myNr();
    const credited = !by || !by.length || by.includes(me) || Math.hypot(x - player.x, z - player.z) <= BCFG.creditRange;
    rewardedHere = true;
    if (!credited) return false;
    const copper = ri(BCFG.coinMin, BCFG.coinMax), items = rollLoot();
    rpg.addXp(BCFG.xp, { combat: true });
    fct(b.x, BCFG.height + 0.8, b.z, '+' + Math.max(0, Math.trunc(BCFG.xp * ((rpg.getPartyXpMul && rpg.getPartyXpMul()) || 1) * ((rpg.getRewardMultipliers && rpg.getRewardMultipliers().xp) || 1))) + ' XP', 'xp');
    let sigAwarded = null;
    if (BCFG.signatureDrop && !rpg.owns(BCFG.signatureDrop)) {
      if (rpg.addItem(BCFG.signatureDrop, 1) > 0) {
        sigAwarded = BCFG.signatureDrop;
        const it = rpg.getItem(BCFG.signatureDrop);
        const pk = getItemPerk(BCFG.signatureDrop);
        ui.toast((it ? it.name : BCFG.signatureDrop) + (pk ? ' — ' + pk.title : ''), 'Boss drop');
      }
    }
    const pouch = dropPouch(copper, items);
    let quest = null;
    if (BCFG.id === 'ow_boss_cullane_grist' && storyVein && storyVein.completeGrist) quest = storyVein.completeGrist();
    if (typeof onBossKilled === 'function') { try { quest = onBossKilled(BCFG.id) || quest; } catch (e) {} }
    try { bus.emit('owBoss:killed', { id: BCFG.id, name: BCFG.name, place: PLACE }); } catch (e) {}
    pouch.reward = lastReward = { xp: BCFG.xp, copper, items, signatureDrop: sigAwarded, quest, t: time };
    return true;
  }
  // adds: normal co-op credit (damage or within 40 m), normal Lv 5 hound pouch through ow_combat's pouch list is not shared, so grant directly
  function killAdd(e) {
    e.alive = false; e.targetable = false; e.state = 'dead'; e.deadT = 0; e.hp = 0;
    if (targeting && targeting.current === e) { targeting.current = null; targeting.locked = false; }
    const by = [...e.contrib];
    if (net.online()) net.send({ k: NET_PFX + 'dead', by, x: r2(e.x), z: r2(e.z), s: 0, f: e.slot });
    rewardAdd(e, by);
    if (b.invulnerable && !adds.some((x) => x.active && x.alive)) {
      setInvulnerable(false, 'Shield Broken — Strike ' + BCFG.name.split(',')[0] + '!');
    }
  }
  function rewardAdd(e, by) {
    if (e.rewarded) return;
    const me = net.myNr();
    if (by && by.length && !by.includes(me) && Math.hypot(e.x - player.x, e.z - player.z) > 40) { e.rewarded = true; return; }
    e.rewarded = true;
    rpg.addXp(e.xpReward, { combat: true });
    const copper = ri(e.copperRange[0], e.copperRange[1]);
    const creditedCopper = rpg.addLootCoin ? rpg.addLootCoin(copper) : (rpg.addCoin(copper), copper);
    const got = [];
    for (const l of e.lootTable) if (Math.random() < l.chance) { const it = rpg.getItem(l.id); if (!it) continue; if (it.kind === 'equipment' && rpg.owns(l.id)) continue; if (rpg.addItem(l.id, 1) > 0) got.push(it.name); }
    fct(e.x, e.height + 0.7, e.z, '+' + Math.max(0, Math.trunc(e.xpReward * ((rpg.getPartyXpMul && rpg.getPartyXpMul()) || 1) * ((rpg.getRewardMultipliers && rpg.getRewardMultipliers().xp) || 1))) + ' XP', 'xp');
    // Hound loot is granted directly (no pouch), so its loot line stays as a toast, without the old "defeated · +XP" part.
    ui.toast(formatCoin(creditedCopper) + (got.length ? ' · ' + got.join(', ') : ''), 'Looted');
  }

  // ---------- boss attacks on players ----------
  function hurtLocal(raw, sx, sz, label) {
    if (!player.alive) return 0;
    if (player.iframes || player.invuln > 0) { fct(player.x, 2.0, player.z, 'Dodged', 'miss'); return 0; }
    const pl = skills ? skills.getStatModifiers('player') : { defensePct: 0, defenseFlat: 0, damageTakenFlatPct: 0 };
    const pdef = Math.max(0, ((rpg ? rpg.getStats().defense : 0) + (pl.defenseFlat || 0)) * (1 + (pl.defensePct || 0)));
    let dmg = raw * rnd(0.92, 1.08) * (1 - Math.min(0.75, pdef / (pdef + 100))) * (1 - Math.min(0.9, Math.max(0, pl.damageTakenFlatPct || 0)));
    dmg = Math.max(1, Math.round(dmg));
    if (skills) dmg = skills.absorbDamage('player', dmg).remaining;
    if (dmg <= 0) return 0;
    if (gearPerks) dmg = gearPerks.modifyIncomingDamage(dmg, { fct });
    const flat = rpg ? (rpg.getStats().defense || 0) : 0;
    const before = player.hp;
    player.takeHit(flat > 0 && !player.god ? dmg + flat : dmg, sx, sz, 0.6);
    const dealt = Math.round(before - player.hp);
    if (dealt > 0) {
      fct(player.x, 2.0, player.z, '-' + dealt, 'taken');
      if (gearPerks) gearPerks.onTakeDamage(b, dealt, { conditions, fct });
    }
    return dealt;
  }
  function hurtPlayer(q, raw, sx, sz, kind) {
    if (!q) return;
    if (q.me) hurtLocal(raw, sx, sz, kind);
    else net.send({ k: NET_PFX + 'hurt', d: raw, x: r2(sx), z: r2(sz), c: kind }, q.nr);
  }
  const angDiff = (a, c) => Math.atan2(Math.sin(a - c), Math.cos(a - c));
  function inSweep(q) {
    const dx = q.x - b.x, dz = q.z - b.z, d = Math.hypot(dx, dz);
    if (d > BCFG.sweepReach + b.radius * 0.6) return false;
    return Math.abs(angDiff(Math.atan2(dx, dz), b.castYaw)) <= halfArc + 0.05;
  }
  function resolveSweep() {
    stats.sweeps++;
    const cm = conditions ? conditions.modsFor(b.id) : { dmgOutMul: 1 };
    for (const q of players()) if (q.alive && inSweep(q)) hurtPlayer(q, Math.round(BCFG.sweepDmg * cm.dmgOutMul), b.x, b.z, 'sweep');
    // Expanding dodge-through shockwave ring (Darragh Pell Hammer Slam & Cullane Grist Cut-Hook Shockwave)
    if (hazards) {
      stats.shockwaves++;
      hazards.spawnShockwave({ x: b.x, z: b.z, maxR: isPell ? 13.5 : 12.5, duration: 1.25, dmg: Math.round(BCFG.sweepDmg * 0.85 * cm.dmgOutMul), color: isPell ? 0xffb347 : 0xbf78ff, sourceId: b.id });
    }
  }
  function resolveMire() {
    stats.mires++;
    const q = byNr(mire.nr);
    mire.on = false;
    if (!q || !q.alive) return;
    if (Math.hypot(q.x - mire.x, q.z - mire.z) > BCFG.mireRadius) { if (q.me) fct(player.x, 2.0, player.z, 'Dodged', 'miss'); return; }
    // dragged through the mire to Grist's feet, then the heavy hit
    const dx = b.x - q.x, dz = b.z - q.z, l = Math.hypot(dx, dz) || 1, tx = b.x - dx / l * 2.0, tz = b.z - dz / l * 2.0;
    if (q.me) { player.x = tx; player.z = tz; hurtLocal(BCFG.mireDmg, b.x, b.z, 'mire'); }
    else net.send({ k: NET_PFX + 'pull', x: r2(tx), z: r2(tz), d: BCFG.mireDmg, bx: r2(b.x), bz: r2(b.z) }, q.nr);
    if (hazards) hazards.spawnSlowPool({ x: mire.x, z: mire.z, radius: 3.3, duration: 7.0, tickDmg: 7, color: 0x6f4ea8, sourceId: b.id });
  }
  function resolveMelee(tgt) {
    if (!tgt || !tgt.alive) return;
    if (dTo(b, tgt) - b.radius > BCFG.meleeRange + 0.4) return;
    hurtPlayer(tgt, BCFG.meleeDmg, b.x, b.z, 'melee');
  }
  function summon(waveIdx = 1) {
    stats.whistles++;
    const count = (BCFG.invulnWaves && waveIdx >= 2) ? 3 : 2;
    const free = adds.filter((e) => !e.active || !e.alive);
    let spawned = 0;
    for (let i = 0; i < count && i < free.length; i++) {
      const e = free[i], a = b.yaw + (i - (count - 1) / 2) * 1.15 + Math.PI;
      e.active = true; e.alive = true; e.targetable = true; e.hp = e.maxHp; e.state = 'chase'; e.awake = true; e.deadT = 0; e.rewarded = false; e.contrib.clear();
      e.x = b.x + Math.sin(a) * 3.0; e.z = b.z + Math.cos(a) * 3.0; e.home = { x: e.x, z: e.z }; e.atkCd = rnd(0.8, 1.5); e.windup = 0;
      if (e.group) { e.group.visible = true; e.group.rotation.set(0, 0, 0); e.hitFlash=0; }
      buildAddIfRigPending(e);
      spawned++;
    }
    if (BCFG.invulnWaves && spawned > 0) {
      stats.invulnWaves++;
      setInvulnerable(true, 'INVULNERABLE — Clear the Hounds! (Wave ' + waveIdx + ')');
    }
  }
  function buildAddIfRigPending(e) { if (houndAsset && !e.rig) buildAdd(e); }

  function beginCast(kind, tgt) {
    b.cast = kind; b.castT = 0;
    b.castDur = kind === 'sweep' ? BCFG.sweepTele
      : kind === 'mire' ? BCFG.mireTele
      : kind === 'whistle' ? 1.0
      : kind === 'rally' ? 3.2
      : kind === 'cairn' ? 4.2
      : kind === 'uproot' ? 1.1
      : kind === 'rollers' ? 0.9
      : kind === 'mark' ? 0.75
      : kind === 'ambush' ? 0.65
      : BCFG.meleeTele;
    if (tgt) b.castYaw = Math.atan2(tgt.x - b.x, tgt.z - b.z);
    if (kind === 'sweep') stats.sweepCasts = (stats.sweepCasts || 0) + 1;
    if (kind === 'mire') {
      const ps = players().filter((q) => q.alive && dTo(b, q) <= BCFG.leashRadius);
      const q = (tgt && Math.random() < 0.6) ? tgt : ps[Math.floor(Math.random() * ps.length)] || tgt;
      if (q) { mire.on = true; mire.nr = q.nr; mire.x = q.x; mire.z = q.z; if (q.me) ui.toast(B_CAST.mire + ' — move out of the ring!'); }
      else { b.cast = ''; return; }
    }
    if (kind === 'whistle') summon(b.whistleN || 1);
    if (kind === 'cairn') {
      stats.cairns++;
      spawnCairn();
      ui.toast('Voss casts Wake the Stones — interrupt him or smash the stone!');
    }
    if (kind === 'rally') {
      ui.toast('Berric Pell channels Sluice Cry — Interrupt him!');
    }
    if (kind === 'mark' && hazards) {
      stats.marks++;
      const mk = (markToggle++ % 2 === 0) ? 'spread' : 'stack';
      const ps = players().filter((q) => q.alive && dTo(b, q) <= BCFG.leashRadius);
      const q = tgt || ps[0];
      if (q) {
        hazards.spawnMark({
          kind: mk, target: q.me ? player : q, radius: 3.5, delay: 2.3,
          dmg: Math.round(BCFG.sweepDmg * 1.05), sourceId: b.id, playersFn: players,
          onDetonate: (p, dmg, mx, mz, ck) => hurtPlayer(p, dmg, mx, mz, ck),
        });
        ui.toast(mk === 'stack' ? 'STACK MARK — group up to split damage!' : 'SPREAD MARK — move apart!');
      }
    }
    if (kind === 'ambush') {
      stats.ambushes++;
      // Knockback pulse at 50% HP phase shift
      if (player.alive && dTo(b, player) <= 10.5) {
        const l = Math.hypot(player.x - b.x, player.z - b.z) || 1;
        player.kx += (player.x - b.x) / l * 10.5; player.kz += (player.z - b.z) / l * 10.5;
      }
      ui.toast('Phase 2 — Hadran Voss Mist Lunge!');
    }
    callout = isChannelInterruptable(kind) ? ('[INTERRUPT] ' + (B_CAST[kind] || kind)) : (B_CAST[kind] || '');
    calloutT = Math.max(2.4, b.castDur);
    const castCairn = (isGrist && kind === 'cairn') ? { cairnX: r2(cairn.x), cairnY: r2(gy(cairn.x, cairn.z)), cairnZ: r2(cairn.z), cairn: { active: cairn.active, alive: cairn.alive, x: r2(cairn.x), y: r2(gy(cairn.x, cairn.z)), z: r2(cairn.z) } } : null;
    try { bus.emit('owBoss:cast', { id: BCFG.id, name: BCFG.name, cast: kind, castDur: b.castDur, hpFrac: b.maxHp ? b.hp / b.maxHp : 1, whistleN: b.whistleN, x: b.x, z: b.z, ...(castCairn || {}) }); } catch (e) {}
  }
  function endCast(tgt) {
    const k = b.cast; b.cast = ''; b.castT = 0;
    const cm = conditions ? conditions.modsFor(b.id) : { dmgOutMul: 1 };
    if (k === 'sweep') resolveSweep();
    else if (k === 'mire') resolveMire();
    else if (k === 'melee') resolveMelee(tgt);
    else if (k === 'rally') {
      if (conditions) conditions.apply(b.id, 'enraged', 8.0);
      ui.toast('Berric Pell finishes Sluice Cry — ENRAGED!');
    } else if (k === 'uproot' && hazards) {
      stats.uproots++;
      const dx = tgt ? (tgt.x - b.x) : Math.sin(b.castYaw);
      const dz = tgt ? (tgt.z - b.z) : Math.cos(b.castYaw);
      hazards.spawnLaneProp({
        kind: 'timber', x: b.x, z: b.z, dirX: dx, dirZ: dz,
        speed: 14.0, length: 17, radius: 1.25, teleDur: 0.55,
        dmg: Math.round(BCFG.sweepDmg * 1.15 * cm.dmgOutMul), color: 0x5c422c, sourceId: b.id,
      });
    } else if (k === 'rollers' && hazards) {
      stats.rollers++;
      const baseAng = tgt ? Math.atan2(tgt.x - b.x, tgt.z - b.z) : b.yaw;
      for (const side of [-1, 1]) {
        const perpX = Math.cos(baseAng) * side * 3.0, perpZ = -Math.sin(baseAng) * side * 3.0;
        hazards.spawnLaneProp({
          kind: 'roller', x: b.x + perpX, z: b.z + perpZ, dirX: Math.sin(baseAng), dirZ: Math.cos(baseAng),
          speed: 10.8, length: 16, radius: 1.05, teleDur: 0.7,
          dmg: Math.round(BCFG.sweepDmg * 0.9 * cm.dmgOutMul), color: 0x6b5642, sourceId: b.id,
        });
      }
    } else if (k === 'cairn') {
      clearCairn();
      if (hazards) {
        hazards.spawnShockwave({ x: b.x, z: b.z, maxR: 15, duration: 1.2, dmg: Math.round(BCFG.sweepDmg * 1.25 * cm.dmgOutMul), color: 0xba75ff, sourceId: b.id });
        if (tgt) hazards.spawnSlowPool({ x: tgt.x, z: tgt.z, radius: 3.6, duration: 7.5, tickDmg: 8, color: 0x6b4aa0, sourceId: b.id });
      }
    } else if (k === 'ambush') {
      const dx = tgt ? (tgt.x - b.x) : Math.sin(b.yaw), dz = tgt ? (tgt.z - b.z) : Math.cos(b.yaw);
      const l = Math.hypot(dx, dz) || 1;
      ambushLungeT = 0.45; ambushVx = dx / l * 17.5; ambushVz = dz / l * 17.5; ambushHit = false;
    }
    castCd = k === 'melee' ? 0.35 : (phase2 ? 0.8 : 1.05);
  }

  function moveBoss(tx, tz, sp, dt) {
    const dx = tx - tx * 0 - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { b.moving = false; return d; }
    const step = Math.min(d, sp * dt); b.x += dx / d * step; b.z += dz / d * step; b.moving = true;
    return d - step;
  }

  function updateAuth(dt) {
    for (const t of threat.values()) t.recent *= Math.exp(-dt / 6);
    calloutT = Math.max(0, calloutT - dt);
    if (!b.alive) {
      b.deadT += dt; deadClock += dt;
      if (b.deadT > 3.0) holder.visible = false;
      if (timedActive && nextSpawnAt > 0) {
        if (Date.now() >= nextSpawnAt) respawnBoss(true);
      } else {
        const anyNear = players().some((q) => Math.hypot(q.x - HOME.x, q.z - HOME.z) < 24);
        if (deadClock >= BCFG.respawn && !anyNear) respawnBoss(false);
      }
      return;
    }
    holder.visible = true;
    const ps = players();
    if (!fightOn) {
      // idle: HP reflects how many players stand at the cut (within 35 m), so the bar reads 2P / 2,240 before the pull
      const nearN = ps.filter((q) => q.alive && Math.hypot(q.x - HOME.x, q.z - HOME.z) <= BCFG.scaleRange).length;
      const wantN = Math.max(1, Math.min(BCFG.maxPlayers, nearN));
      if (wantN !== b.players) { b.players = wantN; b.maxHp = scaledMax(wantN); b.hp = b.maxHp; }
      b.moving = false;
      const near = ps.filter((q) => q.alive && dTo(b, q) <= BCFG.aggroRadius);
      if (near.length) { startFight('proximity'); for (const q of near) participants.add(q.nr); refreshScale(); }
      return;
    }
    // scaling: anyone who joins the fight area mid-fight counts; a participant who dies, disconnects or leaves (> 35 m from
    // the boss and the cut) for 6 s stops counting, so HP scales back down. HP% is preserved both ways (refreshScale).
    pullGrace = Math.max(0, pullGrace - dt);
    let changed = false;
    for (const q of ps) if (q.alive && dTo(b, q) <= BCFG.scaleRange && !participants.has(q.nr)) { participants.add(q.nr); goneT.delete(q.nr); changed = true; }
    for (const nr of [...participants]) {
      const q = ps.find((x) => x.nr === nr);
      const present = !!q && q.alive && (dTo(b, q) <= BCFG.scaleRange || Math.hypot(q.x - HOME.x, q.z - HOME.z) <= BCFG.scaleRange);
      if (present) { goneT.delete(nr); continue; }
      const g = (goneT.get(nr) || 0) + dt; goneT.set(nr, g);
      if (g >= 6 && participants.size > 1) { participants.delete(nr); goneT.delete(nr); changed = true; }
    }
    if (changed) refreshScale();
    // leash / wipe: nobody alive near the cut -> reset cleanly
    const aliveNear = ps.some((q) => q.alive && (dTo(b, q) <= BCFG.leashRadius || Math.hypot(q.x - HOME.x, q.z - HOME.z) <= BCFG.leashRadius));
    if (!aliveNear) { leashT += dt; if (leashT > 4) { resetBoss('leash'); return; } } else leashT = 0;
    const dh = Math.hypot(b.x - HOME.x, b.z - HOME.z);
    if (dh > BCFG.leashRadius + 8) { resetBoss('leash'); return; }
    const tgt = pickThreat();
    if (!tgt) { b.moving = false; return; }
    const dp = dTo(b, tgt);
    b.moving = false;
    // watchdog: a live fight must keep acting. If he has neither moved, cast nor lost HP for 5 s while a target is up, re-arm him.
    if (Math.hypot(b.x - lastAct.x, b.z - lastAct.z) > 0.3 || b.cast || Math.abs(b.hp - lastAct.hp) > 0.5) { stuckT = 0; lastAct = { x: b.x, z: b.z, hp: b.hp }; }
    else { stuckT += dt; if (stuckT > 5) { stuckT = 0; stats.unstuck = (stats.unstuck || 0) + 1; b.cast = ''; mire.on = false; castCd = 0; cd.melee = Math.min(cd.melee, 0.2); b.state = 'chase'; } }
    const cm = conditions ? conditions.modsFor(b.id) : { staggered: false, atkSpeedMul: 1, speedMul: 1, dmgOutMul: 1 };
    if (cm.staggered) {
      b.moving = false; b.state = 'attack';
      return;
    }
    if (ambushLungeT > 0) {
      ambushLungeT -= dt; b.x += ambushVx * dt; b.z += ambushVz * dt; b.moving = true; b.state = 'attack';
      if (!ambushHit && tgt && tgt.me && dTo(b, player) - b.radius <= 2.3) {
        ambushHit = true;
        if (hurtLocal(Math.round(BCFG.sweepDmg * 1.15 * cm.dmgOutMul), b.x, b.z, 'ambush') > 0 && conditions) {
          conditions.apply('player', 'bleed', 4.5, { power: 9 });
        }
      }
      return;
    }
    if (b.cast) {
      b.castT += dt;
      if (b.cast !== 'mire') b.yaw = b.cast === 'sweep' ? b.castYaw : Math.atan2(tgt.x - b.x, tgt.z - b.z);
      if (b.castT >= b.castDur || b.castT > 5.5) endCast(tgt);
      b.state = 'attack';
      return;
    }
    b.yaw = Math.atan2(tgt.x - b.x, tgt.z - b.z);
    const cdMul = cm.atkSpeedMul * (phase2 ? 1.2 : 1);
    for (const k of Object.keys(cd)) cd[k] -= dt * cdMul;
    castCd -= dt * cdMul;
    const frac = b.hp / b.maxHp;
    // Cullane Grist 50% HP Phase-Change Ambush
    if (isGrist && !phase2 && frac <= 0.50) {
      phase2 = true;
      beginCast('ambush', tgt);
      return;
    }
    // Add-wave triggers (Darragh Pell: 70% & 35% invulnerable waves; Cullane Grist: 70% & 35% hounds)
    if (b.whistleN < BCFG.whistleAt.length && frac <= BCFG.whistleAt[b.whistleN]) {
      b.whistleN++;
      beginCast('whistle', tgt);
      return;
    }
    if (castCd <= 0) {
      if (isPell) {
        if (cd.rally <= 0) { cd.rally = 15 + rnd(0, 3); beginCast('rally', tgt); return; }
        if (cd.mark <= 0) { cd.mark = 11.5 + rnd(0, 2.5); beginCast('mark', tgt); return; }
        if (cd.sweep <= 0 && dp <= BCFG.sweepReach + 2.0) { cd.sweep = 6.5 + rnd(0, 2); beginCast('sweep', tgt); return; }
        if (cd.melee <= 0 && dp - b.radius <= BCFG.meleeRange) { cd.melee = BCFG.meleeCd + rnd(0, 0.5); beginCast('melee', tgt); return; }
      } else if (isGrist) {
        if (cd.cairn <= 0) { cd.cairn = (phase2 ? 14 : 17) + rnd(0, 3); beginCast('cairn', tgt); return; }
        if (cd.uproot <= 0 && dp <= 16) { cd.uproot = (phase2 ? 8.5 : 10.5) + rnd(0, 2.5); beginCast('uproot', tgt); return; }
        if (cd.rollers <= 0) { cd.rollers = (phase2 ? 10.5 : 13.5) + rnd(0, 3); beginCast('rollers', tgt); return; }
        if (cd.mark <= 0) { cd.mark = 12.5 + rnd(0, 2.5); beginCast('mark', tgt); return; }
        if (cd.mire <= 0 && ps.some((q) => q.alive && dTo(b, q) <= BCFG.leashRadius)) { cd.mire = BCFG.mireEvery + rnd(0, 3); beginCast('mire', tgt); return; }
        if (cd.sweep <= 0 && dp <= BCFG.sweepReach + 1.4) { cd.sweep = 6.2 + rnd(0, 2); beginCast('sweep', tgt); return; }
        if (cd.melee <= 0 && dp - b.radius <= BCFG.meleeRange) { cd.melee = BCFG.meleeCd + rnd(0, 0.5); beginCast('melee', tgt); return; }
      } else {
        if (cd.mire <= 0 && ps.some((q) => q.alive && dTo(b, q) <= BCFG.leashRadius)) { cd.mire = BCFG.mireEvery + rnd(0, 3); beginCast('mire', tgt); return; }
        if (cd.sweep <= 0 && dp <= BCFG.sweepReach + 1.2) { cd.sweep = 6.5 + rnd(0, 2); beginCast('sweep', tgt); return; }
        if (cd.melee <= 0 && dp - b.radius <= BCFG.meleeRange) { cd.melee = BCFG.meleeCd + rnd(0, 0.5); beginCast('melee', tgt); return; }
      }
    }
    if (dp - b.radius > BCFG.meleeRange - 0.5) { b.state = 'chase'; moveBoss(tgt.x, tgt.z, BCFG.speed * cm.speedMul, dt); } else b.state = 'attack';
  }

  // adds AI (master)
  function updateAddsAuth(dt) {
    const ps = players();
    for (const e of adds) {
      if (!e.active) continue;
      if (!e.alive) { e.deadT += dt; continue; }
      // peel: nearest alive player, sticky
      let best = null, bd = Infinity;
      for (const q of ps) { if (!q.alive) continue; const d = dTo(e, q); if (d < bd) { bd = d; best = q; } }
      if (!best) { e.moving = false; continue; }
      e.tgtNr = best.nr;
      e.yaw = Math.atan2(best.x - e.x, best.z - e.z);
      e.moving = false;
      if (e.windup > 0) { e.windup -= dt; if (e.windup <= 0) { e.windup = 0; if (dTo(e, best) - e.radius <= e.attackRange + 0.6) hurtPlayer(best, e.attack, e.x, e.z, 'hound'); e.atkCd = 1.9 + rnd(0, 0.5); } continue; }
      e.atkCd -= dt;
      if (bd - e.radius <= e.attackRange - 0.3) { e.state = 'attack'; if (e.atkCd <= 0) e.windup = 0.6; }
      else { e.state = 'chase'; const dx = best.x - e.x, dz = best.z - e.z, d = Math.hypot(dx, dz) || 1; const step = Math.min(d, hdef.speed * dt); e.x += dx / d * step; e.z += dz / d * step; e.moving = true; }
    }
  }

  // ---------- replica ----------
  function updateReplica(dt) {
    calloutT = Math.max(0, calloutT - dt);
    const k = 1 - Math.exp(-12 * dt);
    if (b.nx != null) {
      if (Math.hypot(b.nx - b.x, b.nz - b.z) > 8) { b.x = b.nx; b.z = b.nz; } else { b.x += (b.nx - b.x) * k; b.z += (b.nz - b.z) * k; }
      b.yaw += angDiff(b.nyaw, b.yaw) * k;
    }
    if (b.cast) b.castT += dt;
    if (!b.alive) { b.deadT += dt; if (b.deadT > 3.0) holder.visible = false; } else holder.visible = true;
    for (const e of adds) {
      if (!e.active) continue;
      if (!e.alive) { e.deadT += dt; continue; }
      if (e.nx != null) { if (Math.hypot(e.nx - e.x, e.nz - e.z) > 8) { e.x = e.nx; e.z = e.nz; } else { e.x += (e.nx - e.x) * k; e.z += (e.nz - e.z) * k; } e.yaw += angDiff(e.nyaw, e.yaw) * k; }
    }
  }

  // ---------- sync ----------
  function snapshot() {
    return {
      x: r2(b.x), z: r2(b.z), y: r2(b.yaw), hp: r2(b.hp), mh: b.maxHp, a: b.alive ? 1 : 0, st: b.state, p: b.players, t: b.tgtNr || 0, m: b.moving ? 1 : 0,
      c: b.cast || '', ct: r2(b.castT), cd: r2(b.castDur), cy: r2(b.castYaw), w: b.whistleN, fo: fightOn ? 1 : 0,
      ta: timedActive ? 1 : 0, ri: (timedActive && nextSpawnAt > 0) ? Math.max(0, Math.ceil((nextSpawnAt - Date.now()) / 1000)) : 0,
      mr: mire.on ? [mire.nr, r2(mire.x), r2(mire.z)] : 0,
      ...(isGrist ? { cn: cairn.active ? [1, cairn.alive ? 1 : 0, r2(cairn.x), r2(cairn.z), r2(cairn.hp), cairn.maxHp] : 0 } : {}),
      adds: adds.map((e) => [e.active ? 1 : 0, e.alive ? 1 : 0, r2(e.x), r2(e.z), r2(e.yaw), r2(e.hp), r2(e.windup), e.moving ? 1 : 0, e.state]),
    };
  }
  function pushSnap() { if (net.online() && isAuth()) { stats.snapsSent++; net.send({ k: NET_PFX + 'snap', b: snapshot() }); } }
  function applySnap(s) {
    stats.snapsRecv++; lastSnapAt = simNow; takeover = false;
    const wasAlive = b.alive;
    if (!s.a && wasAlive) remoteKillBoss(null, s.x, s.z);
    if (s.a && !wasAlive) { b.alive = true; b.targetable = true; b.deadT = 0; rewardedHere = false; holder.visible = true; if (rend && rend.reset) rend.reset(); }
    if (s.ta != null) { timedActive = !!s.ta; nextSpawnAt = (timedActive && s.ri > 0) ? (Date.now() + s.ri * 1000) : 0; }
    if (s.a && s.hp < b.hp - 0.05) b.hitFlash = 0.15;
    b.hp = s.a ? s.hp : 0; b.maxHp = s.mh; b.players = s.p || 1; b.tgtNr = s.t || 0; b.moving = !!s.m; b.state = s.a ? s.st : 'dead';
    b.awake = b.state === 'chase' || b.state === 'attack';
    if (s.c && s.c !== b.cast) { b.cast = s.c; b.castT = s.ct; callout = B_CAST[s.c] || ''; calloutT = 2.2; if (s.c === 'mire' && s.mr && s.mr[0] === net.myNr()) ui.toast(B_CAST.mire + ' — move out of the ring!'); }
    else if (!s.c) b.cast = '';
    b.castDur = s.cd; b.castYaw = s.cy; b.whistleN = s.w;
    // remember the master's fight flag so a client promoted to master (old master left) resumes the fight instead of idling
    if (s.fo != null) replicaFight = !!s.fo; else replicaFight = b.awake || b.hp < b.maxHp;
    if (s.mr) { mire.on = true; mire.nr = s.mr[0]; mire.x = s.mr[1]; mire.z = s.mr[2]; } else mire.on = false;
    if (isGrist && 'cn' in s) {
      if (s.cn && s.cn[0]) {
        cairn.active = true; cairn.alive = !!s.cn[1]; cairn.targetable = cairn.alive;
        cairn.x = s.cn[2]; cairn.z = s.cn[3]; cairn.hp = s.cn[4]; cairn.maxHp = s.cn[5];
        if (cairn.group) { cairn.group.position.set(cairn.x, gy(cairn.x, cairn.z), cairn.z); cairn.group.visible = cairn.alive; }
      } else if (cairn.active) {
        clearCairn();
      }
    }
    b.nx = s.x; b.nz = s.z; b.nyaw = s.y;
    if (!s.a || b.nx === null) { b.x = s.x; b.z = s.z; }
    if (!wasAlive && s.a) { b.x = s.x; b.z = s.z; }
    (s.adds || []).forEach((a, i) => {
      const e = adds[i]; if (!e) return;
      const active = !!a[0], alive = !!a[1];
      if (active && !e.active) { e.rewarded = false; e.contrib.clear(); e.rig = e.rig || false; buildAddIfRigPending(e); }
      if (e.active && e.alive && active && !alive) { e.deadT = 0; if (targeting && targeting.current === e) { targeting.current = null; targeting.locked = false; } rewardAdd(e, null); }
      if (active && alive && e.hp > a[5] + 0.05) e.hitFlash = 0.15;
      if(active && alive && !e.alive){e.x=a[2];e.z=a[3];e.deadT=0;e.hitFlash=0;e.group.rotation.z=0;}
      e.active = active; e.alive = active && alive; e.targetable = e.alive;
      e.hp = a[5]; e.windup = a[6]; e.moving = !!a[7]; e.state = e.alive ? a[8] : 'dead';
      e.nx = a[2]; e.nz = a[3]; e.nyaw = a[4];
      if (!e.active || !wasAliveSync(e)) { e.x = a[2]; e.z = a[3]; }
    });
  }
  function wasAliveSync(e) { return e.nx != null; }
  function onMsg(d, nr) {
    if (!d || typeof d.k !== 'string' || d.k.indexOf(NET_PFX) !== 0) return false;
    switch (d.k) {
      case NET_PFX + 'snap': if (!isAuth() && d.b) applySnap(d.b); break;
      case NET_PFX + 'spawn': showBossAnnouncement(BCFG.name, PLACE); break;
      case NET_PFX + 'hit': {
        if (!isAuth()) break;
        const e = d.f >= 0 ? adds[d.f] : b; if (!e || !e.alive) break;
        const dmg = d.b ? mitigate(e, +d.d || 0) : Math.min(5000, +d.d || 0);
        applyDamage(e, dmg, { crit: !!d.c, cls: d.s || '', by: nr, source: 'remote' });
        break;
      }
      case NET_PFX + 'dead': {
        const by = Array.isArray(d.by) ? d.by : [];
        if (d.s) remoteKillBoss(by, d.x, d.z, d.cairnX != null ? { cairnX: d.cairnX, cairnY: d.cairnY, cairnZ: d.cairnZ } : null);
        else { const e = adds[d.f]; if (e) { if (e.alive) { e.alive = false; e.targetable = false; e.state = 'dead'; e.deadT = 0; } rewardAdd(e, by); } }
        break;
      }
      case NET_PFX + 'hurt': hurtLocal(+d.d || 0, +d.x, +d.z, d.c); break;
      case NET_PFX + 'pull': if (player.alive) { player.x = +d.x; player.z = +d.z; hurtLocal(+d.d || 0, +d.bx, +d.bz, 'mire'); } break;
      case NET_PFX + 'hello': if (isAuth()) pushSnap(); break;
    }
    return true;
  }
  if (mp) { const prev = mp.owOut; mp.owOut = (d, nr) => { if (onMsg(d, nr)) return; if (prev) prev(d, nr); }; }
  let helloT = 0, wasOnline = false, replicaFight = false, wasAuth = isAuth(), lastSnapAt = 0, takeover = false, wallLast = 0;

  // ---------- visuals per frame ----------
  function placeGround(m, x, z) { m.position.set(x, gy(x, z) + 0.07, z); }
  const paintBoss=(isPell||isGrist)?bossArt(gfx,b,root,holder,cairn.group,shieldGroup,adds,gy):null;
  function updateVisuals(dt) {
    holder.position.set(b.x, gy(b.x, b.z), b.z); holder.rotation.y = b.yaw;
    if (rend && rend.update) { try { rend.update(dt, time, b); } catch (e) { /* visual only */ } }
    if (b.hitFlash > 0) b.hitFlash -= dt;
    // telegraphs
    const castK = b.castDur > 0 ? Math.min(1, b.castT / b.castDur) : 0;
    // The existing snapshots include the living hounds but no invulnerability flag.
    // Derive only the local art on guests, without changing damage or replication.
    const wardUp=b.alive&&(isAuth()||takeover?!!b.invulnerable:
      !!BCFG.invulnWaves&&adds.some(a=>a.active&&a.alive));
    paintBoss?.(dt,time,castK,wardUp);
    sweepMesh.visible = b.alive && b.cast === 'sweep';
    if (sweepMesh.visible) { placeGround(sweepMesh, b.x, b.z); sweepMesh.rotation.z = -b.castYaw; M.tele.opacity = 0.24 + castK * 0.3; }
    meleeRing.visible = b.alive && b.cast === 'melee';
    if (meleeRing.visible) { placeGround(meleeRing, b.x + Math.sin(b.yaw) * 1.6, b.z + Math.cos(b.yaw) * 1.6); meleeRing.scale.setScalar(0.8 + castK * 0.5); }
    mireMesh.visible = mireFill.visible = b.alive && mire.on && b.cast === 'mire';
    if (mireMesh.visible) { placeGround(mireMesh, mire.x, mire.z); placeGround(mireFill, mire.x, mire.z); mireFill.scale.setScalar(0.25 + castK * 0.75); }
    if (teleStyle) { try { teleStyle({ sweep: sweepMesh, mire: mireMesh, boss: b }); } catch (e) { /* visual only */ } }
    shieldRing.visible = shieldDome.visible = wardUp;
    if (shieldRing.visible) {
      shieldGroup.position.set(b.x, gy(b.x, b.z), b.z);
      shieldRing.rotation.z = time * 1.8;
      shieldMat.opacity = 0.42 + 0.25 * Math.sin(time * 6);
    }
    if (isGrist && cairn.plate) {
      if (cairn.active && cairn.alive) {
        cairn.group.position.set(cairn.x, gy(cairn.x, cairn.z), cairn.z);
        cairn.group.visible = true;
        camera.worldToScreen(cairn.x, gy(cairn.x, cairn.z) + cairn.height + 0.45, cairn.z, sc);
        if (sc.vis) {
          cairn.plate.style.display = 'block';
          cairn.plate.style.transform = 'translate3d(' + sc.x.toFixed(1) + 'px,' + sc.y.toFixed(1) + 'px,0) translate(-50%,-100%)';
          cairn.plate.querySelector('.hb i').style.width = (100 * cairn.hp / cairn.maxHp).toFixed(1) + '%';
        } else cairn.plate.style.display = 'none';
      } else {
        if (cairn.group) cairn.group.visible = false;
        cairn.plate.style.display = 'none';
      }
    }
    for (const e of adds) {
      if (!e.group) continue;
      e.group.visible = e.active && (e.alive || e.deadT < 2.2);
      if (!e.group.visible) { e.plate.style.display = 'none'; continue; }
      e.group.position.set(e.x, gy(e.x, e.z), e.z); e.group.rotation.y = e.yaw;
      if (!e.alive) e.group.rotation.z = Math.min(1, e.deadT / 0.6) * Math.PI / 2 * (e.rig ? 0 : 1);
      if (e.rend && e.rend.update) e.rend.update(dt, time, e);
      if (e.tele) { e.tele.visible = e.alive && e.windup > 0; if (e.tele.visible) e.tele.scale.setScalar(0.8 + (1 - e.windup / 0.6) * 0.6); }
      const d = Math.hypot(e.x - player.x, e.z - player.z);
      if (!e.alive || d > 34) { e.plate.style.display = 'none'; continue; }
      camera.worldToScreen(e.x, gy(e.x, e.z) + e.height + 0.5, e.z, sc);
      if (!sc.vis) { e.plate.style.display = 'none'; continue; }
      e.plate.style.display = 'block';
      e.plate.style.transform = 'translate3d(' + sc.x.toFixed(1) + 'px,' + sc.y.toFixed(1) + 'px,0) translate(-50%,-100%)';
      e.plate.querySelector('.hb i').style.width = (100 * e.hp / e.maxHp).toFixed(1) + '%';
    }
    // boss bar: only within engagement range and while he stands
    const pd = Math.hypot(b.x - player.x, b.z - player.z);
    const show = b.alive && pd <= BCFG.engageRange;
    bar.style.display = show ? 'block' : 'none';
    if (show) {
      bar.querySelector('.hp i').style.width = (100 * b.hp / b.maxHp).toFixed(1) + '%';
      bar.querySelector('.hp span').textContent = Math.ceil(b.hp) + ' / ' + b.maxHp;
      bar.querySelector('.pc').textContent = b.players + 'P';
      bar.querySelector('.cs').textContent = calloutT > 0 ? callout : '';
      const cw = bar.querySelector('.owCastWrap');
      if (cw) {
        const showCast = b.alive && b.cast && b.cast !== 'melee' && b.castDur > 0.4;
        cw.style.display = showCast ? 'block' : 'none';
        cw.classList.toggle('intr', isChannelInterruptable(b.cast));
        if (showCast) cw.querySelector('i').style.width = (100 * Math.min(1, b.castT / Math.max(0.1, b.castDur))).toFixed(1) + '%';
      }
      const cr = bar.querySelector('.owCondRow');
      if (cr && conditions) {
        const ch = conditions.badgeHtml(b.id);
        if (cr.innerHTML !== ch) cr.innerHTML = ch;
      }
    }
    for (let i = fcts.length - 1; i >= 0; i--) {
      const f = fcts[i]; f.t += dt;
      if (f.t >= f.life) { f.el.remove(); fcts.splice(i, 1); continue; }
      const k = f.t / f.life;
      camera.worldToScreen(f.x, f.y + k * (f.xp ? 0.75 : 0.6), f.z, sc);
      if (!sc.vis) { f.el.style.display = 'none'; continue; }
      f.el.style.display = 'block'; f.el.style.opacity = String(k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3);
      let fx = sc.x;
      if (f.xp) { const hw = f.el.offsetWidth / 2 + 6; fx = Math.max(hw, Math.min(innerWidth - hw, fx)); }   // keep kill XP on a portrait screen
      f.el.style.transform = 'translate3d(' + fx.toFixed(1) + 'px,' + sc.y.toFixed(1) + 'px,0) translate(-50%,-100%)';
    }
  }

  function update(dt) {
    // Wall-clock time for the boss simulation. The main loop clamps dt to 0.05 s, so a slow client (e.g. a headless tab that is
    // the room master) simulated the boss in slow motion; here the boss keeps real-time speed down to ~4 fps (cap 0.25 s).
    const wall = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    let sdt = wallLast ? wall - wallLast : dt; wallLast = wall;
    sdt = Math.max(dt, Math.min(0.25, sdt));
    if (!(sdt > 0)) sdt = dt;
    dt = sdt;
    time += dt; simNow += dt;
    const auth = isAuth();
    if (auth && !wasAuth) {
      // promoted to master: continue the fight the old master was running
      if (b.alive && (replicaFight || b.state === 'chase' || b.state === 'attack' || b.hp < b.maxHp - 0.5)) {
        fightOn = true; b.awake = true; leashT = 0;
        for (const q of players()) if (q.alive && dTo(b, q) <= BCFG.scaleRange) participants.add(q.nr);
        refreshScale();
      }
      takeover = false;
    }
    wasAuth = auth;
    if (auth) { updateAuth(dt); updateAddsAuth(dt); }
    else {
      // Fallback: if the master stops sending boss snapshots for 1.5 s (stalled / frozen master tab), keep the fight alive
      // locally until its snapshots resume, so the boss never stands frozen on the other players' screens.
      const stale = net.online() && lastSnapAt > 0 && simNow - lastSnapAt > 4.0;
      if (stale) {
        if (!takeover) {
          takeover = true; stats.takeovers = (stats.takeovers || 0) + 1;
          if (b.alive && (replicaFight || b.state === 'chase' || b.state === 'attack' || b.hp < b.maxHp - 0.5)) fightOn = true;
        }
        updateAuth(dt); updateAddsAuth(dt);
      } else { takeover = false; updateReplica(dt); }
    }
    // snapshots ~8 Hz while anyone is in the room; new peers get one right away
    const online = net.online();
    if (online && !wasOnline) helloT = 0.5;
    wasOnline = online;
    if (online && !isAuth() && helloT > 0) { helloT -= dt; if (helloT <= 0) { net.send({ k: NET_PFX + 'hello' }, 'master'); helloT = lastSnapAt > 0 ? 0 : 2; } }
    snapT += dt;
    if (online && isAuth() && snapT >= 0.125) { snapT = 0; if (!mp.remotes || mp.remotes.size) pushSnap(); }
    for (let i = pouches.length - 1; i >= 0; i--) {
      const p = pouches[i]; p.t += dt; p.g.rotation.y = time * 1.2; p.g.position.y = gy(p.x, p.z) + 0.05 + Math.sin(time * 3) * 0.05;
      if (p.t > 180) owCombat.loot.remove(p);
    }
    updateVisuals(dt);
  }

  function getMapMarker() {
    return {
      id: BCFG.id, name: BCFG.name, place: PLACE, x: HOME.x, z: HOME.z, level: BCFG.level,
      kind: 'group', alive: b.alive, timed: timedActive || checkQuestDone(),
      respawnInSec: b.alive ? 0 : Math.max(0, Math.ceil(remainingRespawnSec())),
    };
  }

  return {
    update, boss: b, adds, cairn: isGrist ? cairn : null, home: HOME, place: PLACE, getMapMarker, registerBossRenderer, registerTelegraphStyle,
    state: () => ({
      id: BCFG.id, name: BCFG.name, place: PLACE, timedActive, questDone: checkQuestDone(), respawnInSec: Math.ceil(remainingRespawnSec()), lastAnnouncement: lastAnnounce,
      auth: isAuth(), alive: b.alive, hp: Math.round(b.hp), maxHp: b.maxHp, players: b.players, state: b.state, cast: b.cast, castT: r2(b.castT), invulnerable: !!b.invulnerable, phase2: !!phase2, cairn: isGrist ? { active: cairn.active, alive: cairn.alive, hp: Math.round(cairn.hp), maxHp: cairn.maxHp, x: r2(cairn.x), y: r2(gy(cairn.x, cairn.z)), z: r2(cairn.z) } : null,
      x: r2(b.x), z: r2(b.z), tgt: b.tgtNr, me: net.myNr(), fightOn, takeover, whistleN: b.whistleN, mire: mire.on ? { nr: mire.nr, x: r2(mire.x), z: r2(mire.z) } : null,
      threat: [...threat.entries()].map(([nr, t]) => ({ nr, total: Math.round(t.total), recent: Math.round(t.recent) })),
      participants: [...participants], contrib: [...contrib],
      adds: adds.filter((e) => e.active).map((e) => ({ slot: e.slot, alive: e.alive, hp: Math.round(e.hp), x: r2(e.x), z: r2(e.z), rig: !!e.rig, tgt: e.tgtNr })),
      bar: bar.style.display, barText: bar.innerText.replace(/\n/g, ' | '), callout, bodyReady, rigged: !!(rend && !rend.placeholder),
      pouches: pouches.map((p) => ({ copper: p.copper, items: p.items })), lastReward, stats, home: HOME,
    }),
    debug: {
      damage(amount, by) { const e = b; if (!isAuth()) return false; return applyDamage(e, amount, { by: by != null ? by : net.myNr(), source: 'debug' }); },
      setFrac(f) { if (isAuth()) b.hp = Math.max(1, Math.round(b.maxHp * f)); },
      reset() { if (isAuth()) { if (!b.alive) respawnBoss(false); else resetBoss('debug'); } },
      kill(by) { if (!isAuth() || !b.alive) return false; return applyDamage(b, b.hp + 9999, { by: by != null ? by : net.myNr(), source: 'debug' }); },
      setRespawnSec(sec) { if (!isAuth() || b.alive) return false; timedActive = true; nextSpawnAt = Date.now() + Math.max(0, Number(sec) || 0) * 1000; saveBossTimer(BCFG.id, nextSpawnAt); pushSnap(true); return true; },
      cast(kind) { if (isAuth() && b.alive) { const t = pickThreat(); b.cast = ''; beginCast(kind, t); } },
      interrupt(why) { return interruptBoss(why || 'debug'); },
      killAdds() { for (const e of adds) if (e.active && e.alive) applyDamage(e, e.hp + 9999, { by: net.myNr(), source: 'debug' }); },
      damageCairn(amt) { if (!isGrist || !cairn.active || !cairn.alive) return false; return applyDamage(cairn, amt || 9999, { by: net.myNr(), source: 'debug' }); },
    },
  };
}
