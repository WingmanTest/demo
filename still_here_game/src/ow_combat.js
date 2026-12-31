import {spread,walkPack,wildStep,clearWild,tint} from './wild39.js?v=39';
import {paintWild,warnings} from './wildArt39.js?v=45iron';
import {roadfolk,settleRoads,warningFor,beginSwing,misses} from './roadfolk38.js?v=38';
import {roadRenderer} from './roadArt38.js?v=39';
import {orlainFields} from './field37.js?v=40';
import {caveAt,ledge,confine} from './caveRoutes.js?v=32';

import {bondGeometry} from './hazards15.js?v=45iron';
import { burdenPresentation } from './burden15.js?v=3focus';
import { dressRoad } from './encounter15.js?v=39';
// Still Here open-world combat, skills & loot loop (open world only, ?world=1). Self-contained in this module so Astra's
// Phase 15 (enemy models, animations, combat VFX) and Phase 20 (HUD, inventory, equipment, menus) can replace the placeholder
// silhouettes, nameplates and floating combat text through the hooks documented in /workspace/still_here/docs/ow_combat_api.md.
// Nothing in ui.js, combat.js, player.js or the prologue is touched. Touch-only: this module adds no keyboard listeners.
//
// Lore: the southern Corrick road's brush holds Pulled Hounds (campaign draft: wild moor-dogs and scavengers whose minds were
// crudely snagged by a distant thread of Dominion) and the Moor Strays Rusk and his jerkin tip talk about ("whatever's in the
// brush", "a stray's teeth"). Currency: copper / silver / gold through rpg.js (100c = 1s, 100s = 1g).
import * as THREE from 'three';
import { bus } from 'sh/events';
import { CFG } from 'sh/config';
import {createLoot} from './loot.js?v=21bag';
import { getMergedEnemyKinds, getAllCamps, getAllSafeSpots } from 'sh/zone_templates';
import { createConditionSystem, createHazardManager, isInterruptSkill } from 'sh/ow_conditions';
import { createGearPerks, getItemPerk } from 'sh/gear_perks';

export const ROAD_X = -650;
// Safe roadside & zone respawn spots (data-driven from sh/zone_templates: Z1 Corrick + Z2 Vessmoor Bog-Beds).
export const SAFE_SPOTS = getAllSafeSpots();

// ---------- enemy kinds (merged from sh/zone_templates) ----------
export const KINDS = {...getMergedEnemyKinds(),...roadfolk};

// Coin drops by level (copper units), approved Z1 Lv 1-5 sheet + Z2 Lv 6+ progression.
// Copper and silver only, never direct gold.
export function copperRangeFor(level) {
  if (level <= 1) return [25, 55];
  if (level === 2) return [40, 80];
  if (level === 3) return [60, 110];
  if (level === 4) return [90, 160];
  if (level === 5) return [120, 200];
  return [150, 250];
}

// ---------- camps (data-driven from sh/zone_templates: 16 Z1 Corrick packs + Z2 handoff packs) ----------
export const CAMPS = getAllCamps();
export const FIELDS = orlainFields(CAMPS, SAFE_SPOTS);
settleRoads(FIELDS.packs);
spread(FIELDS,CAMPS,KINDS);
FIELDS.westCrossings();

const BASIC_CD = 0.45;          // basic attack cadence (matches the swing animation)
const SKILL_REACH = 4.4;        // single-target skill reach (edge distance)
const AOE_RADIUS = 6.0;         // enemies_aoe radius around the target (or the player)
const LOOT_PICKUP_R = 4.5;
const LOOT_LIFE = 150;
const ATTACK_CD = 2.0;
const TELEGRAPH = 0.6;

export function createOwCombat({ gfx, level, player, camera, ui, rpg, skills, foes, targeting, input, death = null }) {
  const listeners = new Map();
  const renderers = new Map();
  const humanRig=roadRenderer(gfx,player,level);
  let humanoidsReady=false;
  const emit = (ev, data) => {
    for (const fn of listeners.get(ev) || []) { try { fn(data); } catch (e) { console.warn('[ow combat] listener', ev, e); } }
    try { bus.emit('owCombat:' + ev, data); } catch (e) { /* ignore */ }
  };
  const on = (ev, fn) => { if (!listeners.has(ev)) listeners.set(ev, []); listeners.get(ev).push(fn); return () => { const a = listeners.get(ev) || []; const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }; };

  const root = new THREE.Group(); root.name = 'ow_combat'; gfx.scene.add(root);
  paintWild(gfx,player,renderers);
  const signals=warnings(gfx,level,player,root);
  const gy = (x, z) => level.terrainY(x, z);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ri = (a, b) => Math.floor(rnd(a, b + 1));

  // ---------- placeholder silhouettes (Phase 15 replaces these via registerEnemyRenderer) ----------
  const PM = {
    hound: gfx.lambertFade(0x5a4a3a), houndDark: gfx.lambertFade(0x3b3128), stray: gfx.lambertFade(0x6b5a48),
    prowler: gfx.lambertFade(0x4a4354), bone: gfx.lambertFade(0xbdb39c), eye: gfx.basic(0xffc25a),
    tele: gfx.basic(0xd8412e, { transparent: true, opacity: 0.32, depthWrite: false }),
    sack: gfx.lambertFade(0x6b5234), sackGlow: gfx.basic(0xffd27a, { transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }),
    coin: gfx.lambert(0xd08a4a, { emissive: 0x6a3a14, emissiveIntensity: 0.6 }),
  };
  const add = (p, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); p.add(m); return m; };
  function placeholderHound(e) {
    const g = new THREE.Group(), s = e.def.scale, fur = e.kind === 'moor_stray' ? PM.stray : PM.hound;
    const body = add(g, new THREE.BoxGeometry(0.42 * s, 0.4 * s, 1.05 * s), fur, 0, 0.62 * s, 0);
    add(g, new THREE.BoxGeometry(0.3 * s, 0.3 * s, 0.36 * s), fur, 0, 0.78 * s, 0.66 * s);           // head
    add(g, new THREE.BoxGeometry(0.16 * s, 0.14 * s, 0.26 * s), PM.houndDark, 0, 0.72 * s, 0.94 * s);  // muzzle
    for (const sd of [-1, 1]) add(g, new THREE.ConeGeometry(0.07 * s, 0.2 * s, 4), PM.houndDark, sd * 0.1 * s, 1.0 * s, 0.62 * s);
    for (const sd of [-1, 1]) add(g, new THREE.SphereGeometry(0.03 * s, 5, 4), PM.eye, sd * 0.08 * s, 0.82 * s, 0.84 * s);
    const legs = [];
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) legs.push(add(g, new THREE.CylinderGeometry(0.055 * s, 0.045 * s, 0.46 * s, 5), PM.houndDark, sx * 0.15 * s, 0.23 * s, sz * 0.36 * s));
    add(g, new THREE.CylinderGeometry(0.03 * s, 0.05 * s, 0.5 * s, 5), fur, 0, 0.8 * s, -0.7 * s, -0.9, 0, 0);  // tail
    // torn hide patch: a pale exposed rib line (snagged, dragged look)
    add(g, new THREE.BoxGeometry(0.44 * s, 0.05 * s, 0.3 * s), PM.bone, 0, 0.66 * s, -0.12 * s);
    return { object: g, update(dt, t, en) { const w = en.moving ? Math.sin(t * 13) * 0.5 : Math.sin(t * 2) * 0.05; legs.forEach((l, i) => { l.rotation.x = (i % 2 ? w : -w); }); body.position.y = 0.62 * s + (en.moving ? Math.abs(Math.sin(t * 13)) * 0.04 : 0); } };
  }
  function placeholderProwler(e) {
    const g = new THREE.Group(), s = e.def.scale;
    add(g, new THREE.CylinderGeometry(0.22 * s, 0.34 * s, 0.95 * s, 7), PM.prowler, 0, 0.62 * s, 0);
    add(g, new THREE.SphereGeometry(0.2 * s, 8, 6), PM.prowler, 0, 1.25 * s, 0.08 * s);
    for (const sd of [-1, 1]) { const a = add(g, new THREE.CylinderGeometry(0.05 * s, 0.06 * s, 0.8 * s, 5), PM.prowler, sd * 0.34 * s, 0.78 * s, 0.12 * s); a.rotation.x = -0.9; }
    for (const sd of [-1, 1]) add(g, new THREE.CylinderGeometry(0.07 * s, 0.06 * s, 0.3 * s, 5), PM.houndDark, sd * 0.13 * s, 0.15 * s, 0);
    for (const sd of [-1, 1]) add(g, new THREE.SphereGeometry(0.03 * s, 5, 4), PM.eye, sd * 0.07 * s, 1.27 * s, 0.26 * s);
    add(g, new THREE.BoxGeometry(0.5 * s, 0.08 * s, 0.12 * s), PM.bone, 0, 0.95 * s, 0.2 * s);
    return { object: g, update(dt, t, en) { g.rotation.z = en.moving ? Math.sin(t * 9) * 0.06 : 0; } };
  }
  function placeholderPill(e) {
    const g = new THREE.Group(), s = e.def.scale || 1.5;
    const bodyMat = gfx.lambert(e.def.pillColor || 0x7c4f38);
    const body = add(g, new THREE.CapsuleGeometry(0.36 * s, 0.92 * s, 6, 12), bodyMat, 0, 0.88 * s, 0);
    add(g, new THREE.BoxGeometry(0.30 * s, 0.16 * s, 0.24 * s), PM.bone, 0, 1.24 * s, 0.34 * s);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.58 * s, 16).rotateX(-Math.PI / 2), gfx.basic(0x0a0a0c, { transparent: true, opacity: 0.5, depthWrite: false }));
    sh.position.y = 0.05; g.add(sh);
    if (e.def.miniBoss || e.def.rareElite) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.62 * s, 0.78 * s, 24).rotateX(-Math.PI / 2), gfx.basic(0xf0b24a, { transparent: true, opacity: 0.65, depthWrite: false }));
      ring.position.y = 0.07; g.add(ring);
    }
    return {
      object: g,
      update(dt, t, en) {
        body.position.y = 0.88 * s + (en.moving ? Math.abs(Math.sin(t * 9)) * 0.06 : Math.sin(t * 2) * 0.02);
        g.rotation.z = en.moving ? Math.sin(t * 9) * 0.04 : 0;
      },
    };
  }
  function buildRenderer(e) {
    const fn = renderers.get(e.kind);
    let r = null;
    if (fn) { try { r = fn(e, { THREE, gfx, level }); } catch (err) { console.warn('[ow combat] renderer failed for', e.kind, err); r = null; } }
    if (r && r.isObject3D) r = { object: r };
    if (!r || !r.object) {
      r = e.def.human || e.def.shape === 'pill' ? placeholderPill(e) : (e.def.shape === 'prowler' ? placeholderProwler(e) : placeholderHound(e));
      r.placeholder = true;
    }
    return r;
  }
  function registerEnemyRenderer(kind, fn) {
    if (fn) renderers.set(kind, fn); else renderers.delete(kind);
    for (const e of enemies) if (!e.owExternal && (e.kind === kind || kind === '*')) rebuild(e);
    return true;
  }
  function rebuild(e) {
    if (e.group) {
      root.remove(e.group);
      e.tele.geometry.dispose();
      e.rend.dispose?.();
      if (e.rend.placeholder) e.rend.object.traverse(o=>o.geometry?.dispose());
    }
    const holder = new THREE.Group(); root.add(holder);
    e.rend = buildRenderer(e); holder.add(e.rend.object);
    const tele = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.95, 24), PM.tele); tele.rotation.x = -Math.PI / 2; tele.position.y = 0.06; tele.visible = false; holder.add(tele);
    e.tele = tele; e.group = holder;
    syncMesh(e);
  }

  // ---------- enemies ----------
  const enemies = [];
  let uid = 1;
  function makeEnemy(camp, kind, level, ox, oz, fieldKey=0) {
    const def = KINDS[kind], n = level - 1;
    const e = {
      fieldKey, id: fieldKey ? 'ow_field_'+fieldKey : 'ow_' + camp.id + '_' + (uid++), idx: enemies.length, owEnemy: true, camp: camp.id, kind, name: def.name, level, def,
      maxHp: Math.round(def.hp + def.hpPerLv * n), hp: 0, attack: def.attack + def.atkPerLv * n, defense: Math.round(def.defense + def.defPerLv * n),
      xpReward: Math.round(def.xp + def.xpPerLv * n), copperRange: copperRangeFor(level), lootTable: def.loot,
      home: { x: camp.x + ox, z: camp.z + oz }, x: camp.x + ox, z: camp.z + oz, yaw: Math.random() * 6.28,
      aggroRadius: level <= 2 ? 11 : 12.5, leashRadius: 28, attackRange: def.reach || 2.6,
      radius: def.radius * def.scale, height: def.height * def.scale,
      state: 'idle', targetable: true, awake: false, alive: true, deadT: 0, respawnIn: (def.respawnDelay || 25) + rnd(0, 4), atkCd: rnd(0.2, 1), windup: 0,
      wanderT: rnd(1, 4), wanderTo: null, moving: false, kx: 0, kz: 0, engagedT: 0, hitFlash: 0, respawnDelay: def.respawnDelay || 25,
      miniBoss: !!def.miniBoss, signatureDrop: def.signatureDrop || null, place: camp.place || camp.name || '',
      contrib: new Set(), tgtNr: 0, nx: null, nz: 0, nyaw: 0, tags: '',
      duoGroup: def.duoGroup || null, duoRole: def.duoRole || null, kitCd: rnd(2.2, 4.2), kitStep: 0, chan: null, ambushDone: false, lungeT: 0, lungeVx: 0, lungeVz: 0, flankDir: Math.random() < 0.5 ? 1 : -1, flankT: rnd(1.5, 3.0),
    };
    if(camp.travel)e.team={...camp.travel,next:0};
    const cave=caveAt(e.x,e.z);
    if (cave) {
      e.inDeep=cave;
      e.leashRadius=19;
      e.respawnIn=e.respawnDelay=180;
      if (camp.guardian) {
        e.name=camp.guardian;
        e.maxHp=Math.round(e.maxHp*2.1);
        e.xpReward*=2;
        e.next39=.7;
        e.attackRange+=.45;
        e.guardian=true;
      }
    }
    e.hp = e.maxHp;
    e.takeHit = (dmg, fx, fz, knock) => basicHit(e, dmg, fx, fz, knock);
    e.netState = () => [Math.round(e.x * 100) / 100, Math.round(e.z * 100) / 100, Math.round(e.yaw * 100) / 100, Math.round(e.hp * 10) / 10, 0, 0, 0, 0];   // mp foe stream safety (open-world enemies are simulated locally)
    e.netPush = () => {};
    enemies.push(e);
    rebuild(e);
    emit('spawn', { enemy: e, object: e.group, respawn: false });
    return e;
  }
  for (const c of CAMPS) for (const [k, lv, ox, oz] of c.members) makeEnemy(c, k, lv, ox, oz);
  // Plug into the open-world foes placeholder so auto-targeting, tap-lock, basic swings and out-of-combat regen all see these enemies.
  if (foes) { foes.list = enemies; foes.engaged = (x, z, r) => engaged(x, z, r); foes.dropAggro = () => resetAll(); foes.resetLiving = () => resetAll(); }

  const aliveEnemies = () => enemies.filter((e) => e.alive);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const pdist = (e) => Math.hypot(e.x - player.x, e.z - player.z);
  function syncMesh(e) {
    if (!e.group) return;
    if (e.inDeep) Object.assign(e,confine(e.inDeep,e.x,e.z,e.radius));
    e.group.position.set(e.x, gy(e.x, e.z), e.z);
    e.group.rotation.y = e.yaw;
  }

  // ---------- DOM: nameplates + floating combat text ----------
  const css = document.createElement('style');
  css.textContent = [
    '.owfp{position:absolute;left:0;top:0;display:none;pointer-events:none;text-align:center;white-space:nowrap;font-size:11px;font-weight:600;line-height:1.15;color:#f1d7d0;text-shadow:0 1px 2px #000,0 0 5px #000;z-index:6}',
    '.owfp .epithet{display:none}.owfp.tgt .epithet{display:block;color:#ffe2ab;font:italic 11px Georgia,serif}.owfp .n{display:block;letter-spacing:.04em}.owfp .n b{color:#e7a08c;font-weight:700}',
    '.owfp .hb{display:block;width:46px;height:4px;margin:2px auto 0;border-radius:2px;background:rgba(0,0,0,.65);border:1px solid rgba(0,0,0,.5);overflow:hidden}',
    '.owfp .hb i{display:block;height:100%;background:linear-gradient(90deg,#b3372a,#e0583f)}',
    '.owfp .db{display:block;margin-top:2px;font-size:8.5px;letter-spacing:.06em;color:#e9c4ff}',
    '.owfp.tgt .n{color:#ffe2a0}.owfp.tgt .hb{width:56px;height:5px;border-color:rgba(240,196,106,.9);box-shadow:0 0 6px rgba(240,196,106,.55)}',
    '.owfp.mini .n{color:#ffd88a}.owfp.mini .hb{width:62px;height:5px;border-color:rgba(240,176,78,.85)}',
    '.owfct{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;font-size:17px;font-weight:700;line-height:1;color:#fff;text-shadow:0 2px 3px #000,0 0 6px #000;z-index:7;will-change:transform,opacity}',
    '.owfct.crit{font-size:23px;color:#ffd35a}.owfct.heal{color:#8fe08a;font-size:16px}.owfct.dot{font-size:13px;color:#e3b8ff}.owfct.taken{color:#ff7a66;font-size:16px}',
    '.owfct.block{color:#9fd0ff;font-size:13px}.owfct.debuff{font-size:11px;color:#e9c4ff;font-weight:700;letter-spacing:.05em}.owfct.buff{font-size:11px;color:#a9e3ff;font-weight:700;letter-spacing:.05em}',
    '.owfct.miss{font-size:12px;color:#cfc8bb}',
    '.owfct.xp{font-size:15px;font-weight:700;color:#ffe08a;letter-spacing:.03em;text-shadow:0 1px 2px #000,0 0 6px #000,0 0 2px #000}',
  ].join('\n');
  document.head.appendChild(css);
  const wui = document.getElementById('wui') || document.body;
  function makePlate(e) {
    const el = document.createElement('div'); el.className = 'owfp' + (e.def && e.def.miniBoss ? ' mini' : '');
    el.innerHTML = '<span class="n"></span><span class="hb"><i></i></span><span class="castbar"><i></i></span><span class="castlbl"></span><span class="db"></span>';
    const prefix = e.def && e.def.miniBoss ? '★ ' : '';
    el.querySelector('.n').innerHTML = ''; const nm = document.createElement('span'); nm.textContent = prefix + e.name.split(',')[0] + ' · '; el.setAttribute('aria-label', e.name); const lv = document.createElement('b'); lv.textContent = 'Lv ' + e.level; el.querySelector('.n').append(nm, lv);
    if (e.name.includes(', ')) {
      const title = document.createElement('small');
      title.className = 'epithet';
      title.textContent = e.name.slice(e.name.indexOf(', ') + 2);
      el.querySelector('.n').append(title);
    }
    wui.appendChild(el); e.plate = el;
    return el;
  }
  for (const e of enemies) makePlate(e);

  function spawnDynamicEnemy(opts) {
    const def = KINDS[opts.kind];
    if (!def) return null;
    const camp = { id: opts.camp || 'event', x: opts.x, z: opts.z };
    const e = makeEnemy(camp, opts.kind, opts.level || 3, 0, 0);
    if (opts.id) e.id = opts.id;
    if (opts.aggroRadius != null) e.aggroRadius = opts.aggroRadius;
    if (opts.leashRadius != null) e.leashRadius = opts.leashRadius;
    e.noRespawn = opts.noRespawn !== false;
    e.dynamic = true;
    makePlate(e);
    return e;
  }
  function removeDynamicEnemy(id) {
    const i = enemies.findIndex((x) => x.id === id);
    if (i < 0) return false;
    const e = enemies[i];
    signals.remove(e);
    if (e.group) {
      root.remove(e.group);
      try { e.tele?.geometry?.dispose(); } catch (err) {}
      e.rend?.dispose?.();
      if (e.rend?.placeholder) e.rend.object.traverse((o) => o.geometry?.dispose());
    }
    if (e.plate) e.plate.remove();
    enemies.splice(i, 1);
    for (let k = i; k < enemies.length; k++) enemies[k].idx = k;
    return true;
  }
  // The host streams the union of player neighborhoods. Field IDs never
  // depend on activation order or shift the original snapshot slots.
  const active=new Map(), fieldBase=10000;
  function wireId(e){
    if(e.fieldKey)return e.fieldKey;
    let id=e.idx;
    for(const m of active.values())if(m.idx<e.idx)id--;
    return id;
  }
  function byWire(id){
    if(id>=fieldBase)return active.get(id);
    let n=0;
    for(const m of enemies)if(!m.fieldKey && n++===id)return m;
  }
  function activate(key){
    if(active.has(key))return active.get(key);
    const camp=FIELDS.packs[Math.floor((key-fieldBase)/4)];
    const member=camp?.members[key%4];
    if(!member)return;
    const m=makeEnemy(camp,...member,key);
    makePlate(m);
    active.set(key,m);
    return m;
  }
  function retire(m){
    if(targeting?.current===m){targeting.current=null;targeting.locked=false;}
    conditions.clear(m.id);
    skills?.clearEffects(m.id);
    active.delete(m.fieldKey);
    removeDynamicEnemy(m.id);
  }
  let scanIn=0,lastX=Infinity,lastZ=Infinity;
  function streamFields(dt,others){
    scanIn-=dt;
    if(scanIn>0 && (player.x-lastX)**2+(player.z-lastZ)**2<100)return;
    scanIn=.35;lastX=player.x;lastZ=player.z;
    const near=[player];
    if(net.h?.online())for(const r of others)if(r.have)near.push(r);
    // Hold dead packs until their normal respawn, even across fast travel.
    for(const m of active.values()){
      if(!m.alive||m.state!=='idle'||m.hp<m.maxHp)continue;
      if(near.every(q=>(m.home.x-q.x)**2+(m.home.z-q.z)**2>92**2))retire(m);
    }
    for(const q of near)FIELDS.around(q.x,q.z,66,c=>{
      c.members.forEach((_,i)=>activate(fieldBase+4*c.field+i));
    });
  }
  const fcts = [];
  function fct(x, y, z, text, cls, follow) {
    // Callers give relative heights. Anchor once to the ground at the hit.
    // Keep enemy conditions in their existing nameplate and group paired buffs.
    const dx = rnd(-0.3, 0.3);
    if (cls === 'debuff') return;
    if (cls === 'buff') {
      const pair = fcts.find(f => f.t === 0 && f.el.classList.contains('buff'));
      if (pair) { pair.el.textContent += ' · ' + text; return; }
    }
    const el = document.createElement('div'); el.className = 'owfct' + (cls ? ' ' + cls : ''); el.textContent = text;
    wui.appendChild(el);
    fcts.push({ el, x: x + dx, y: gy(x, z) + y, z, t: 0, life: cls === 'crit' ? 1.25 : cls === 'xp' ? 1.6 : 1.0, follow: follow || null, oy: 0, xp: cls === 'xp' });
    if (fcts.length > 40) { const f = fcts.shift(); f.el.remove(); }
  }

  // ---------- Zone 1 combat overhaul: conditions, arena hazards & paired duo tether ----------
  function hurtPlayerRaw(raw, sx, sz, label, knock = 0.65) {
    if (!player.alive) return 0;
    if (player.iframes || player.invuln > 0) { fct(player.x, 2.0, player.z, 'Dodged', 'miss'); return 0; }
    const pl = skills ? skills.getStatModifiers('player') : { defensePct: 0, defenseFlat: 0, damageTakenFlatPct: 0 };
    const pdef = Math.max(0, ((rpg ? rpg.getStats().defense : 0) + (pl.defenseFlat || 0)) * (1 + (pl.defensePct || 0)));
    let dmg = raw * rnd(0.92, 1.08) * (1 - Math.min(0.75, pdef / (pdef + 100))) * (1 - Math.min(0.9, Math.max(0, pl.damageTakenFlatPct || 0)));
    dmg = Math.max(1, Math.round(dmg));
    if (skills) { const a = skills.absorbDamage('player', dmg); if (a.blocked > 0) fct(player.x + 0.4, 2.3, player.z, 'Shield ' + Math.round(a.blocked), 'block'); dmg = a.remaining; }
    markCombat();
    if (dmg <= 0) return 0;
    if (typeof gearPerks !== 'undefined' && gearPerks) dmg = gearPerks.modifyIncomingDamage(dmg, { fct });
    const flat = rpg ? (rpg.getStats().defense || 0) : 0;
    const before = player.hp;
    player.takeHit(flat > 0 && !player.god ? dmg + flat : dmg, sx, sz, knock);
    const dealt = Math.round(before - player.hp);
    if (dealt > 0) {
      fct(player.x, 2.0, player.z, '-' + dealt, 'taken');
      if (typeof gearPerks !== 'undefined' && gearPerks) gearPerks.onTakeDamage(null, dealt, { conditions, fct });
    }
    return dealt;
  }
  const conditions = createConditionSystem({ player, rpg, skills, fct });
  const gearPerks = createGearPerks({
    rpg, player, conditions,
    getEnemies: () => enemies,
    getBosses: () => (typeof window !== 'undefined' && window.__game && window.__game.owBosses) ? window.__game.owBosses : [],
    fct,
  });
  conditions.setGearPerks(gearPerks);
  const hazards = createHazardManager({ gfx, level, player, conditions, hurtPlayerFn: hurtPlayerRaw, fct });
  const DUO_BOND_DIST = 12.0;
  const duoTethers = new Map();
  function ensureDuoTether(groupId) {
    if (duoTethers.has(groupId)) return duoTethers.get(groupId);
    const mat = gfx.basic(0xd9a6ff, { transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(bondGeometry(), mat);
    mesh.visible = false;
    root.add(mesh);
    const rec = { mesh, mat };
    duoTethers.set(groupId, rec);
    return rec;
  }
  function interruptEnemy(e) {
    if (!e || !e.alive || !e.chan || !e.chan.interruptable) return false;
    e.chan = null;
    e.windup = 0;
    if (e.tele) e.tele.visible = false;
    if (e.rend && e.rend.interrupt) e.rend.interrupt();
    conditions.apply(e.id, 'staggered', 3.0);
    fct(e.x, e.height + 1.0, e.z, 'INTERRUPTED!', 'crit');
    gearPerks.onInterrupt(e, { reason: 'interrupt', conditions, fct, baseStaggerDur: 3.0, damageTarget: (h, d) => applyDamage(h, d, { source: 'perk', cls: 'crit' }) });
    ui.toast('Interrupted ' + e.name + ' — Staggered (+35% damage)!');
    emit('interrupted', { enemy: e });
    return true;
  }

  const sc = { x: 0, y: 0, vis: false };
  function project(x, y, z) { camera.worldToScreen(x, y, z, sc); return sc; }

  // ---------- loot pouches ----------
  const pouches = [];
  const loot = createLoot({rpg, skills, player, input, camera, ui, emit, engaged, radius: LOOT_PICKUP_R});
  const lootPouch = p => loot.collect([p]);
  function dropPouch(e, secured) {
    const copper = ri(e.copperRange[0], e.copperRange[1]);
    const items = [];
    for (const l of e.lootTable) if (Math.random() < l.chance) {
      const it = rpg.getItem(l.id); if (!it) continue;
      if (it.kind === 'equipment' && rpg.owns(l.id)) continue;   // no duplicate unique gear
      items.push({ id: l.id, qty: 1 });
    }
    const g = new THREE.Group(); g.position.set(e.x, gy(e.x, e.z), e.z); root.add(g);
    add(g, new THREE.SphereGeometry(0.22, 8, 6), PM.sack, 0, 0.2, 0).scale.set(1, 0.85, 1);
    add(g, new THREE.CylinderGeometry(0.07, 0.11, 0.1, 6), PM.sack, 0, 0.4, 0);
    add(g, new THREE.CylinderGeometry(0.09, 0.09, 0.03, 8), PM.coin, 0.2, 0.03, 0.12);
    add(g, new THREE.SphereGeometry(0.55, 10, 8), PM.sackGlow, 0, 0.25, 0);
    const p = { g, x: e.x, z: e.z, copper, items, t: 0, from: e.name, level: e.level, secured };
    loot.add(p, pouches, LOOT_LIFE);
    emit('lootDrop', { enemy: e, pouch: p, copper, items: items.map(it=>({...it})), position: { x: e.x, z: e.z } });
    return p;
  }
  // ---------- damage resolution ----------
  // ---------- multiplayer sync (mp.js wires this through api.setNet) ----------
  // The room's master client simulates every open-world enemy and broadcasts snapshots ~8 Hz. Other clients render those
  // snapshots (same enemies, same positions, same HP) and send their hits / skill damage / debuffs to the master.
  let olderHost=0;
  const net = { h: null, auth: true, lastSnap: 0, snapN: 0, rx: 0, hitsSent: 0, hitsApplied: 0 };
  const ST = ['idle', 'chase', 'attack', 'return', 'dead'];
  const isAuth = () => !net.h || !net.h.online() || net.auth;
  const r2 = (v) => Math.round(v * 100) / 100;
  function setNet(h) {
    net.h = h || null;
    if (!h) return;
    h.setFieldCount?.(FIELDS.packs.length);
    h.onMsg = onNetMsg;
    h.onAuthority = (on) => { net.auth = !!on; for (const e of enemies) { e.nx = null; if (on) e.tgtNr = e.tgtNr || 0; } };
    h.onPeerJoin = () => { net.lastSnap = -99; };
    net.auth = h.isAuthority();
  }

  let combatT = 0;          // seconds since last combat action
  let basicCd = 0;
  const markCombat = () => { combatT = 0; };
  function aggro(e, why) {
    if (!e.alive) return;
    if (e.state !== 'chase' && e.state !== 'attack') { e.state = 'chase'; e.awake = true; emit('aggro', { enemy: e, reason: why || 'damage' }); }
    e.engagedT = 6;
  }
  function applyDamage(e, amount, o = {}) {
    if (e.owExternal && e.extDamage) return e.extDamage(amount, o);   // Cullane Grist + his summoned hounds resolve their own damage (ow_boss.js)
    if (!e.alive || amount <= 0 && !o.allowZero) return 0;
    const cm = conditions.modsFor(e.id);
    if (cm.invulnerable) { fct(e.x, e.height + 0.65, e.z, 'INVULNERABLE', 'block'); return 0; }
    const baseDmg = Math.max(0, Math.round(amount * cm.dmgInMul));
    const perkMod = gearPerks.modifyOutgoingDamage(e, baseDmg, { source: o.source || 'basic', isCrit: !!o.crit, skillId: o.skillId || null, conditions, fct });
    let dmg = perkMod.dmg + perkMod.bonusDmg;
    if (player && player.worldBuffDmgMul && player.worldBuffDmgMul !== 1 && dmg > 0 && o.source !== 'remote') dmg = Math.max(1, Math.round(dmg * player.worldBuffDmgMul));   // Ironbloom Fury (ow_shrines.js)
    if (o.source === 'skill' && isInterruptSkill(o.skillId) && e.chan && e.chan.interruptable) interruptEnemy(e);
    if (!isAuth()) {   // replica: the master applies it; show the number right away
      net.hitsSent++; net.h.send({ k: 'ow_hit', f: wireId(e), d: dmg, c: o.crit ? 1 : 0, s: o.cls || '', y: o.dy || 0, p: o.pre ? 1 : 0 }, 'master');
      e.hitFlash = 0.15; markCombat();
      fct(e.x, e.height + 0.55 + (o.dy || 0), e.z, o.text || String(perkMod.dmg), o.crit ? 'crit' : (o.cls || ''), e);
      if (e.state !== 'chase' && e.state !== 'attack') e.engagedT = 6;
      if (o.source === 'skill') emit('localContact', { enemy: e, amount: dmg, isCrit: !!o.crit, source: 'skill', skillId: o.skillId });
      return dmg;
    }
    e.contrib.add(o.by || (net.h ? net.h.myNr() : 0));
    e.hp = Math.max(0, e.hp - dmg); e.hitFlash = 0.15; markCombat();
    fct(e.x, e.height + 0.55 + (o.dy || 0), e.z, o.text || String(perkMod.dmg), o.crit ? 'crit' : (o.cls || ''), e);
    gearPerks.onHit(e, dmg, { source: o.source || 'basic', isCrit: !!o.crit, skillId: o.skillId || null, conditions, fct });
    emit('hit', { enemy: e, amount: dmg, isCrit: !!o.crit, source: o.source || 'basic', skillId: o.skillId || null });
    if (e.hp <= 0) kill(e, o.source || 'basic'); else aggro(e, 'hit');
    return dmg;
  }
  // Basic swings arrive through the existing player swing (rpg.js already scaled it by Attack and rolled the crit).
  function basicHit(e, dmg, fx, fz, knock) {
    if (e.owExternal) return e.takeHit(dmg, fx, fz, knock);
    if (!e.alive) return false;
    const mods = skills ? skills.getStatModifiers(e.id) : { defensePct: 0, damageTakenPct: 0, damageTakenFlatPct: 0 };
    const def = Math.max(0, e.defense * (1 + (mods.defensePct || 0)));
    const mit = Math.min(0.75, def / (def + 100));
    const final = Math.max(1, Math.round(dmg * (1 - mit) * Math.max(0, 1 + (mods.damageTakenPct || 0)) * (1 - Math.min(0.9, Math.max(0, mods.damageTakenFlatPct || 0)))));
    if (!isAuth()) {   // replica: send the raw swing; the master mitigates it with the synced debuffs
      net.hitsSent++; net.h.send({ k: 'ow_hit', f: wireId(e), d: Math.round(dmg * 10) / 10, c: rpg && rpg.combat && rpg.combat.lastCrit ? 1 : 0, b: 1, x: r2(fx), z: r2(fz), n: knock || 0 }, 'master');
      e.hitFlash = 0.15; markCombat();
      emit('localContact', { enemy: e, amount: final, isCrit: !!rpg?.combat?.lastCrit, source: 'basic' });
      return true;
    }
    if (knock) { const l = Math.hypot(e.x - fx, e.z - fz) || 1; e.kx += (e.x - fx) / l * knock * 1.2; e.kz += (e.z - fz) / l * knock * 1.2; }
    applyDamage(e, final, { crit: !!(rpg && rpg.combat && rpg.combat.lastCrit), source: 'basic' });
    return true;
  }
  function kill(e, source) {
    clearWild(e);signals.remove(e);
    if (!e.alive) return;
    e.alive = false; e.targetable = false; e.state = 'dead'; e.awake = false; e.deadT = 0; e.hp = 0;
    if (e.tele) e.tele.visible = false;
    if (skills) skills.clearEffects(e.id);
    conditions.clear(e.id);
    e.chan = null;
    hazards.clearBySource(e.id);
    if (e.duoGroup) {
      for (const p of enemies) {
        if (p !== e && p.alive && p.duoGroup === e.duoGroup) {
          conditions.remove(p.id, 'bonded');
          conditions.apply(p.id, 'enraged', 90, { sticky: true });
          p.kitCd = Math.min(p.kitCd || 2, 0.8);
          fct(p.x, p.height + 1.0, p.z, 'ENRAGED!', 'crit');
          ui.toast(p.name.split(',')[0] + ' is ENRAGED by ' + e.name.split(',')[0] + "'s fall!");
          emit('duoEnrage', { survivor: p, fallen: e });
        }
      }
    }
    if (targeting && targeting.current === e) { targeting.current = null; targeting.locked = false; }
    gearPerks.onKill(e, { fct });
    emit('death', { enemy: e, source });
    if (net.h && net.h.online()) {
      const by = [...e.contrib];
      net.h.send({ k: 'ow_dead', f: wireId(e), by, x: r2(e.x), z: r2(e.z) });
      rewardKill(e, by);
    } else rewardKill(e, null);
    e.contrib.clear();
  }
  // XP + loot pouch for this player if they fought it (or nobody is synced: solo). Others who fought it get theirs from ow_dead.
  function rewardKill(e, by) {
    const me = net.h ? net.h.myNr() : 0;
    // co-op: everyone who damaged it, plus anyone standing near the kill (within 40 m), gets the XP and a loot pouch
    if (by && by.length && !by.includes(me) && Math.hypot(e.x - player.x, e.z - player.z) > 40) return false;
    if (e.rewarded) return false;
    e.rewarded = true;
    rpg.addXp(e.xpReward, { combat: true });
    fct(e.x, e.height + 0.7, e.z, '+' + Math.max(0, Math.trunc(e.xpReward * ((rpg.getPartyXpMul && rpg.getPartyXpMul()) || 1) * ((rpg.getRewardMultipliers && rpg.getRewardMultipliers().xp) || 1))) + ' XP', 'xp');
    let secured=null;
    if (e.signatureDrop) {
      const duoCleared = !e.duoGroup || !enemies.some((p) => p !== e && p.duoGroup === e.duoGroup && p.alive);
      if (duoCleared && !rpg.owns(e.signatureDrop)) {
        const added = rpg.addItem(e.signatureDrop, 1);
        if (added > 0) {
          secured=e.signatureDrop;
          const it = rpg.getItem(e.signatureDrop);
          const pk = getItemPerk(e.signatureDrop);
          ui.toast('Boss Drop: ' + (it ? it.name : e.signatureDrop) + (pk ? ' — ' + pk.title : ''));
        }
      }
    }
    dropPouch(e, secured);
    return true;
  }
  function remoteKill(e, by, x, z, credit=true) {
    clearWild(e);signals.remove(e);
    if (e.alive) {
      e.alive = false; e.targetable = false; e.state = 'dead'; e.awake = false; e.deadT = 0; e.hp = 0;
      if (e.tele) e.tele.visible = false;
      if (skills) skills.clearEffects(e.id);
      if (targeting && targeting.current === e) { targeting.current = null; targeting.locked = false; }
      emit('death', { enemy: e, source: 'net' });
    }
    if (x != null) { e.x = x; e.z = z; }
    if(credit)rewardKill(e, by);
    e.contrib.clear();
  }
  function respawn(e) {
    clearWild(e);signals.remove(e);
    if(e.inDeep || e.fieldKey)e.respawnIn=e.respawnDelay;
    e.alive = true; e.targetable = true; e.state = 'idle'; e.hp = e.maxHp; e.x = e.home.x; e.rewarded = false; e.contrib.clear(); e.tgtNr = 0; e.z = e.home.z; e.awake = false; e.windup = 0; e.kx = e.kz = 0; e.chan = null; e.ambushDone = false; e.kitCd = rnd(2.2, 4.2); e.kitStep = 0; e.lungeT = 0; conditions.clear(e.id);
    if (e.group) { e.group.visible = true; e.group.rotation.x = 0; e.group.scale.setScalar(1); }
    syncMesh(e);
    emit('respawn', { enemy: e, object: e.group, respawn: true });
    emit('spawn', { enemy: e, object: e.group, respawn: true });
  }
  function resetEnemy(e) {
    clearWild(e);signals.remove(e);
    if (!e.alive) return;
    e.state = 'return'; e.windup = 0; e.chan = null; e.ambushDone = false; e.lungeT = 0; conditions.clear(e.id); hazards.clearBySource(e.id); if (e.tele) e.tele.visible = false;
  }
  function resetAll() { for (const e of enemies) { if (e.owExternal) continue; if (e.alive && (e.state === 'chase' || e.state === 'attack')) resetEnemy(e); } }

  // skills.js events -> enemy HP / floating text
  // Group bosses, their summons and cairns share the targeting list, but
  // ow_boss already resolves these two skill events. Forwarding them through
  // extDamage here would duplicate both the damage and its impact effects.
  bus.on('skills:hit', (d) => {
    if (!d || d.casterId !== 'player') return;
    const e = enemies.find((x) => x.id === d.targetId); if (!e || !e.alive || e.owExternal) return;
    applyDamage(e, d.final, { crit: d.isCrit, source: 'skill', skillId: d.skillId });
  });
  // debuffs / DoTs a replica's skill puts on an enemy are mirrored onto the master, which owns enemy modifiers and DoT ticks
  bus.on('skills:effect', (d) => {
    if (!d || !d.effect || isAuth() || !net.h || !net.h.online()) return;
    if (d.action !== 'applied' && d.action !== 'stacked' && d.action !== 'refreshed') return;
    const e = enemies.find((x) => x.id === d.targetId); if (!e || !e.alive) return;
    net.h.send({ k: 'ow_fx', f: wireId(e), e: d.effect.id, n: d.effect.stacks || 1 }, 'master');
  });
  bus.on('skills:tick', (d) => {
    if (!d) return;
    if (d.kind === 'dot') {
      const e = enemies.find((x) => x.id === d.targetId); if (!e || !e.alive || e.owExternal) return;
      if (!isAuth()) return;   // the master ticks synced DoTs and broadcasts the HP
      applyDamage(e, d.amount, { cls: 'dot', source: 'dot', dy: 0.25 });
      emit('dotTick', { enemy: e, effectId: d.effectId, name: d.name, amount: d.amount, stacks: d.stacks });
    } else if (d.kind === 'hot' && d.targetId === 'player') {
      fct(player.x, 2.1, player.z, '+' + d.amount, 'heal');
    }
  });
  bus.on('skills:heal', (d) => { if (d && d.targetId === 'player' && d.amount > 0) fct(player.x, 2.0, player.z, '+' + d.amount + (d.lifesteal ? '' : ''), 'heal'); });
  bus.on('skills:effect', (d) => {
    if (!d || !d.effect || d.action === 'expired' || d.action === 'removed') return;
    const e = enemies.find((x) => x.id === d.targetId);
    if (e && e.alive) {
      if (d.effect.id === 'stagger' && e.chan && e.chan.interruptable) interruptEnemy(e);
      fct(e.x, e.height + 1.0, e.z, d.effect.name + (d.effect.stacks > 1 ? ' x' + d.effect.stacks : ''), 'debuff');
    }
    else if (d.targetId === 'player') fct(player.x, 2.35, player.z, d.effect.name, 'buff');
  });

  // ---------- targeting helpers ----------
  function currentTarget() {
    const t = targeting && targeting.current;
    if (t && t.owEnemy && t.alive) return t;
    return null;
  }
  function nearestEnemy(maxEdge, from) {
    const o = from || player; let best = null, bd = Infinity;
    for (const e of enemies) { if (!e.alive) continue; const d = Math.hypot(e.x - o.x, e.z - o.z) - e.radius; if (d <= maxEdge && d < bd) { bd = d; best = e; } }
    return best;
  }
  function pickTarget(maxEdge) {
    const t = currentTarget();
    if (t && Math.hypot(t.x - player.x, t.z - player.z) - t.radius <= maxEdge) return t;
    return nearestEnemy(maxEdge);
  }
  function face(e) { player.yaw = Math.atan2(e.x - player.x, e.z - player.z); }

  // ---------- HUD buttons ----------
  // Bottom to top: c1 = equipped weapon skill, c2 / wpn / c3 = class loadout slots 1-3, ult = class ultimate.
  function slotSkill(slot) {
    if (!skills) return null;
    if (slot === 'c1') return skills.getWeaponSkill();
    const cls = skills.getClass();
    if (slot === 'ult') return skills.listSkills({ category: 'class', classId: cls, slot: 'ultimate' })[0] || null;
    const id = skills.getLoadout()[{ c2: 0, wpn: 1, c3: 2 }[slot]];
    return id ? skills.getSkill(id) : null;
  }
  const HUD_SLOTS = ['c1', 'c2', 'wpn', 'c3', 'ult'];
  let toastT = -99, clock = 0;
  function say(msg, gap = 1.2) { if (clock - toastT < gap) return; toastT = clock; ui.toast(msg); }
  const REASON = { cooldown: (s, c) => s.name + ' · ' + Math.ceil(c.remaining) + 's', gcd: () => '', locked_level: (s, c) => s.name + ' unlocks at Lv ' + c.unlockLevel,
    wrong_weapon: (s) => s.name + ' needs its weapon', wrong_class: (s) => s.name + ' belongs to another class' };

  function onAttack() {
    if (!player.alive || player.locked) return false;
    player.pressAttack(ctxRef);
    return true;
  }
  let ctxRef = null;
  function onSkill(slot) {
    if (!skills || !player.alive || player.locked) return { ok: false };
    const s = slotSkill(slot);
    if (!s) { say('No skill in this slot yet'); return { ok: false, reason: 'empty' }; }
    const chk = skills.canUse(s.id);
    if (!chk.ok) { const m = REASON[chk.reason] ? REASON[chk.reason](s, chk) : ''; if (m) say(m); flashSlot(slot); return chk; }
    const enemySide = s.targetType === 'enemy' || s.targetType === 'enemies_aoe';
    let target = null, ids = [];
    if (enemySide) {
      const reach = s.targetType === 'enemies_aoe' ? AOE_RADIUS : SKILL_REACH;
      target = pickTarget(reach + 1.2);
      if (!target) {
        const any = nearestEnemy(40);
        say(any ? s.name + ' · out of range' : s.name + ' · no enemy in range'); flashSlot(slot); return { ok: false, reason: 'out_of_range' };
      }
      face(target);
      if (s.targetType === 'enemies_aoe') {
        ids = enemies.filter((e) => e.alive && (e === target || Math.hypot(e.x - target.x, e.z - target.z) <= AOE_RADIUS || Math.hypot(e.x - player.x, e.z - player.z) - e.radius <= AOE_RADIUS)).map((e) => e.id);
      } else ids = [target.id];
    }
    const byId = {}; for (const e of enemies) byId[e.id] = { defense: e.defense };
    const res = skills.cast(s.id, { targetId: target ? target.id : 'player', targets: ids, targetStatsById: byId, allies: ['player'] });
    if (!res.ok) { const m = REASON[res.reason] ? REASON[res.reason](s, res) : ''; if (m) say(m); return res; }
    markCombat();
    if (enemySide) for (const e of enemies) if (e.alive && ids.includes(e.id)) aggro(e, 'skill');
    // Keep the existing lunge and skill events. Only replace the generic arc for supported casts.
    try { if (ctxRef && player.useSkill) { const keep = player.skillCd[slot]; player.skillCd[slot] = 0; player.useSkill(slot, ctxRef, !art.handles(s.id)); player.skillCd[slot] = keep || 0; } } catch (e) { /* visual only */ }
    if (player.onSkillTap) player.onSkillTap();   // auto-attack weaves around the skill even if the visual skill hook bailed (e.g. mid-dodge)
    gearPerks.onSkillCast({ slot, skillId: s.id, skill: s }, { fct });
    emit('skillCast', { slot, skillId: s.id, name: s.name, skill: s, target, targets: ids, result: res });   // mp.js relays the skill id to other players
    return res;
  }
  const flashUntil = {};
  function flashSlot(slot) { flashUntil[slot] = clock + 0.25; }

  // Cache the static slot layout only. Casting still asks the skill engine for a fresh view.
  let hudClass, hudWeapon, hudSkills, hudRevision, hudLevel;
  function updateButtons() {
    if (!input || !input.setCooldown || !skills) return;
    const cls = skills.getClass(), weapon = skills.getWeaponType();
    const revision=skills.loadoutRevision();
    if (!hudSkills || cls !== hudClass || weapon !== hudWeapon || revision !== hudRevision || rpg.getLevel() !== hudLevel) {
      hudRevision=revision; hudLevel=rpg.getLevel();
      hudClass = cls; hudWeapon = weapon;
      hudSkills = Object.fromEntries(HUD_SLOTS.map(slot => [slot, slotSkill(slot)]));
    }
    const lv = rpg.getLevel(), gcd = skills.getGcd();
    for (const slot of HUD_SLOTS) {
      const s = hudSkills[slot], locked = !s || lv < s.unlockLevel;
      input.setSkill?.(slot, s, locked, flashUntil[slot] > clock);
      const cd = locked ? 0 : skills.getCooldown(s.id);
      let frac = 0, num = '';
      if (cd > 0) {
        frac = Math.min(1, cd / Math.max(.1, s.cooldownSec));
        num = cd >= 1 ? String(Math.ceil(cd)) : Math.max(.1, cd).toFixed(1);
      } else if (!locked && gcd > 0) frac = Math.min(1, gcd / .6) * .35;
      input.setCooldown(slot, frac, num);
    }
  }

  // ---------- engaged (out-of-combat regen) ----------
  function engaged(x, z, r = 11) {
    if (combatT < 5 && enemies.some((e) => e.alive && (e.state === 'chase' || e.state === 'attack'))) return true;
    for (const e of enemies) if (e.alive && (e.state === 'chase' || e.state === 'attack') && Math.hypot(e.x - (x == null ? player.x : x), e.z - (z == null ? player.z : z)) <= r + 4) return true;
    return false;
  }

  // ---------- enemy AI ----------
  function moveToward(e, tx, tz, sp, dt) {
    const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { e.moving = false; return d; }
    const step = Math.min(d, sp * dt);
    e.x += dx / d * step; e.z += dz / d * step; e.yaw = Math.atan2(dx, dz); e.moving = true;
    return d - step;
  }
  function separate(e) {
    for (const o of enemies) {
      if (o === e || !o.alive) continue;
      const min = e.radius + o.radius + 0.2, dx = e.x - o.x;
      if (Math.abs(dx) >= min) continue;
      const dz = e.z - o.z;
      if (Math.abs(dz) >= min) continue;
      const d = Math.hypot(dx, dz);
      if (d > .001 && d < min) {
        e.x += dx / d * (min - d) * .5;
        e.z += dz / d * (min - d) * .5;
      }
    }
  }
  // Take one membership snapshot per simulation step. A local hit can
  // down or move the player mid-step, so refresh that entry on every pick.
  function candidates(peers = net.h?.remotes() || []) {
    const out = [{ nr: net.h ? net.h.myNr() : 0, me: true }];
    if (net.h?.online()) for (const r of peers) if (r.have) {
      out.push({ nr: r.nr, x: r.x, z: r.z, alive: r.alive, me: false, r });
    }
    return out;
  }
  // Estimate travel from world positions for both local and remote players.
  // Ignore warps and stationary players. Only the room host steers the packs.
  const travel=new Map();
  function sampleTravel(roster){
    for(const q of roster){
      const p=q.me?player:q, last=travel.get(q.nr);
      if(!last || !p.alive || (q.me&&player.locked) || time-last.t>1){
        travel.set(q.nr,{x:p.x,z:p.z,t:time});
        continue;
      }
      const dx=p.x-last.x,dz=p.z-last.z,d=Math.hypot(dx,dz);
      if(time-last.t>=.25||d>4){
        last.dir=d>.22&&d<4?{x:dx/d,z:dz/d}:null;
        last.x=p.x;last.z=p.z;last.t=time;
      }
      q.dir=last.dir;
    }
    if(travel.size>roster.length)for(const n of travel.keys())if(!roster.some(q=>q.nr===n))travel.delete(n);
  }
  // Approach the path at a trot before normal aggro. Never start combat
  // at range, chase from behind, or keep following a player who veers off.
  function investigate(e,tg,sp,dt,dh,west){
    const dir=tg.dir;
    if(dir && tg.alive){
      const dx=e.home.x-tg.x,dz=e.home.z-tg.z;
      const ahead=dx*dir.x+dz*dir.z,side=dx*dir.z-dz*dir.x;
      // A patrol may be 17 m off its route center. Account for its
      // actual position even when the home is directly on the path.
      if(ahead>1 && ahead<(west?46:38) && Math.abs(side)<=(west?23:21) && (west||Math.abs(side)>3)){
        const shift=side-Math.sign(side)*Math.min(2,Math.abs(side));
        const x=e.home.x-shift*dir.z,z=e.home.z+shift*dir.x;
        if(FIELDS.safePath(x,z)){
          e.wanderTo=null;
          moveToward(e,x,z,sp*(west?1:.9),dt);
          return true;
        }
      }
    }
    if(west&&e.team)return false;
    if(dh>3){moveToward(e,e.home.x,e.home.z,sp*.65,dt);return true;}
    return false;
  }
  // Never aim at or damage an older guest with a pack absent from their build.
  function knowsPack(e,q){
    return !e.fieldKey || q.me || e.fieldKey < fieldBase+4*(q.r.fieldCount??876);
  }
  function pickFoe(e, roster = candidates()) {
    const me = roster[0];
    me.x = player.x; me.z = player.z; me.alive = player.alive && !player.locked;
    let best = me, bestSq = Infinity, current, currentSq;
    for (const q of roster) {
      if (!q.alive || !knowsPack(e,q)) continue;
      const sq = (q.x - e.x)**2 + (q.z - e.z)**2;
      if (sq < bestSq) { best = q; bestSq = sq; }
      if (e.tgtNr && e.tgtNr === q.nr) { current = q; currentSq = sq; }
    }
    if (current && Math.sqrt(currentSq) < Math.sqrt(bestSq) + 1.5) best = current;
    e.tgtNr = best.nr;
    return best;
  }
  function patternHit(e,q,mul){
    if(!knowsPack(e,q))return;
    const pm=skills?.getStatModifiers(e.id);
    const raw=e.attack*mul*conditions.modsFor(e.id).dmgOutMul*(1+(pm?.attackPct||0));
    if(q.me)hurtPlayerRaw(raw,e.x,e.z,e.kind);
    else net.h.send({k:'ow_hurt',f:wireId(e),d:Math.round(raw),x:r2(e.x),z:r2(e.z)},q.nr);
  }
  function enemyStrike(e, tgt) {
    if(misses(e,tgt)){
      e.tele.visible=false;e.windup=0;e.atkCd=2.65;
      emit('attackMiss',{enemy:e,target:tgt.nr});
      return;
    }
    if (tgt && !tgt.me) return enemyStrikeRemote(e, tgt);
    const d = pdist(e) - e.radius;
    e.tele.visible = false; e.windup = 0; e.atkCd = ATTACK_CD + (e.kind==='poacher' ? .65 : 0) + rnd(0, 0.5);
    if (!player.alive || d > e.attackRange + 0.6) { emit('attackMiss', { enemy: e }); return; }
    // dodge i-frames / post-hit invulnerability are respected by player.takeHit
    if (player.iframes || player.invuln > 0) { fct(player.x, 2.0, player.z, 'Dodged', 'miss'); return; }
    const pm = skills ? skills.getStatModifiers(e.id) : { attackPct: 0 };
    const pl = skills ? skills.getStatModifiers('player') : { defensePct: 0, defenseFlat: 0, damageTakenFlatPct: 0 };
    const cm = conditions.modsFor(e.id);
    let dmg = e.attack * (1 + (pm.attackPct || 0)) * cm.dmgOutMul * rnd(0.9, 1.1);
    const pdef = Math.max(0, ((rpg ? rpg.getStats().defense : 0) + (pl.defenseFlat || 0)) * (1 + (pl.defensePct || 0)));
    dmg = dmg * (1 - Math.min(0.75, pdef / (pdef + 100))) * (1 - Math.min(0.9, Math.max(0, pl.damageTakenFlatPct || 0)));
    dmg = Math.max(1, Math.round(dmg));
    let blocked = 0;
    if (skills) { const a = skills.absorbDamage('player', dmg); blocked = a.blocked; dmg = a.remaining; }
    markCombat();
    if (blocked > 0) emit('shieldHit', { enemy: e, blocked, remaining: dmg });
    if (blocked > 0) fct(player.x + 0.4, 2.3, player.z, 'Shield ' + Math.round(blocked), 'block');
    if (dmg <= 0) return;
    dmg = gearPerks.modifyIncomingDamage(dmg, { fct });
    // rpg.js wraps takeHit with its flat "-1 per Defense"; skills.js uses the scaling curve above, so hand rpg the raw value back.
    const flat = rpg ? (rpg.getStats().defense || 0) : 0;
    const before = player.hp;
    player.takeHit(flat > 0 && !player.god ? dmg + flat : dmg, e.x, e.z, 0.6);
    const dealt = Math.round(before - player.hp);
    if (dealt > 0) {
      fct(player.x, 2.0, player.z, '-' + dealt, 'taken');
      gearPerks.onTakeDamage(e, dealt, { conditions, fct });
    }
    emit('playerHit', { enemy: e, amount: dealt, blocked });
  }
  // a remote player takes the hit: compute it with the enemy's modifiers and let that player apply it (their own i-frames / Defense)
  function enemyStrikeRemote(e, tgt) {
    const d = Math.hypot(tgt.x - e.x, tgt.z - e.z) - e.radius;
    e.tele.visible = false; e.windup = 0; e.atkCd = ATTACK_CD + (e.kind==='poacher' ? .65 : 0) + rnd(0, 0.5);
    if (!tgt.alive || d > e.attackRange + 0.6) { emit('attackMiss', { enemy: e, target: tgt.nr }); return; }
    const pm = skills ? skills.getStatModifiers(e.id) : { attackPct: 0 };
    let dmg = e.attack * (1 + (pm.attackPct || 0)) * rnd(0.9, 1.1);
    dmg = Math.max(1, Math.round(dmg));
    net.h.send({ k: 'ow_hurt', f: wireId(e), d: dmg, x: r2(e.x), z: r2(e.z) }, tgt.nr);
    emit('remoteHit', { enemy: e, target: tgt.nr, amount: dmg });
  }

  function decayFlash(e,dt) {
    e.hitFlash=Math.max(0,e.hitFlash-dt);
    // Animated rigs take impacts through their joints. Only scale a fallback.
    if(e.rend.placeholder)e.rend.object.scale.setScalar(1+e.hitFlash*.5);
  }
  function updateReplica(e, dt, t) {
    if (!e.alive) {
      e.deadT += dt;
      if (e.group) {
        if (e.rend.down) e.rend.down(dt);
        else { const k = Math.min(1, e.deadT / 0.6); e.group.rotation.x = 0; e.rend.object.rotation.z = k * Math.PI / 2; }
        if (e.deadT > 2.2) e.group.visible = false;
      }
      e.plate.style.display = 'none';
      return;
    }
    e.engagedT = Math.max(0, e.engagedT - dt);
    if (e.nx != null) {
      const k = 1 - Math.exp(-12 * dt);
      if (Math.hypot(e.nx - e.x, e.nz - e.z) > 8) { e.x = e.nx; e.z = e.nz; } else { e.x += (e.nx - e.x) * k; e.z += (e.nz - e.z) * k; }
      let dy = e.nyaw - e.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); e.yaw += dy * k;
    }
    if (e.tele) {
      if (e.windup > 0) { e.windup = Math.max(0, e.windup - dt); e.tele.visible = true; e.tele.material = PM.tele; const k = 1 - e.windup / warningFor(e); e.tele.scale.setScalar(0.8 + k * 0.6); }
      else e.tele.visible = false;
    }
    syncMesh(e);
    if (e.rend && e.rend.update) { try { e.rend.update(dt, t, e); } catch (err) { /* renderer error */ } }
    decayFlash(e, dt);
  }


  function finishEnemyChannel(e, tg) {
    const ch = e.chan; e.chan = null;
    if (!ch || !e.alive) return;
    const cm = conditions.modsFor(e.id);
    const dmgBase = e.attack * cm.dmgOutMul;
    const dx = tg ? (tg.x - e.x) : Math.sin(e.yaw), dz = tg ? (tg.z - e.z) : Math.cos(e.yaw);
    if (ch.kind === 'cleave') {
      // Brush Prowler / Mire Stalker heavy frontal cleave
      if (tg && tg.me) {
        const d = pdist(e) - e.radius;
        const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(player.x - e.x, player.z - e.z) - e.yaw), Math.cos(Math.atan2(player.x - e.x, player.z - e.z) - e.yaw)));
        if (d <= 3.8 && ang <= 1.05) {
          hurtPlayerRaw(dmgBase * 1.5, e.x, e.z, 'cleave', 1.1);
          if (e.kind === 'mire_stalker') conditions.apply('player', 'bleed', 4.5, { power: Math.max(5, Math.round(dmgBase * 0.35)) });
        }
      }
      e.kitCd = 7.0;
    } else if (ch.kind === 'gorse_stomp') {
      hazards.spawnShockwave({ x: e.x, z: e.z, maxR: 11.5, duration: 1.2, dmg: dmgBase * 1.35, color: 0xa8e055, sourceId: e.id, cond: { id: 'slow', dur: 2.5 } });
      e.kitCd = 7.5;
    } else if (ch.kind === 'crag_resonance') {
      hazards.spawnShockwave({ x: e.x, z: e.z, maxR: 12.5, duration: 1.15, dmg: dmgBase * 1.45, color: 0x76d6ff, sourceId: e.id, cond: { id: 'slow', dur: 3.0 } });
      e.kitCd = 7.5;
    } else if (ch.kind === 'dread_slam') {
      hazards.spawnShockwave({ x: e.x, z: e.z, maxR: 9.0, duration: 1.0, dmg: dmgBase * 1.55, color: 0x9a8fb0, sourceId: e.id, cond: { id: 'staggered', dur: 1.2 } });
      e.kitCd = 6.5;
    } else if (ch.kind === 'skarn_roar') {
      conditions.apply(e.id, 'enraged', 6.5);
      hazards.spawnShockwave({ x: e.x, z: e.z, maxR: 10.5, duration: 1.15, dmg: dmgBase * 1.3, color: 0xff8c42, sourceId: e.id });
      e.kitCd = 8.0;
    }
  }

  function runEnemyKit(e, tg, dp, dt, cm) {
    // 50% HP phase-change ambushes for Siltjaw & Cragstalker
    if (!e.ambushDone && (e.kind === 'mini_siltjaw' || e.kind === 'mini_cragstalker') && e.hp / e.maxHp <= 0.5) {
      e.ambushDone = true;
      // Knockback ripple
      if (tg.me && dp <= 8.5) {
        const l = Math.hypot(player.x - e.x, player.z - e.z) || 1;
        player.kx += (player.x - e.x) / l * 9; player.kz += (player.z - e.z) / l * 9;
      }
      const label = e.kind === 'mini_siltjaw' ? 'Gorrach’s Rush!' : 'Sivren’s Leap!';
      fct(e.x, e.height + 0.9, e.z, 'AMBUSH!', 'crit');
      ui.toast(label);
      const dx = tg.x - e.x, dz = tg.z - e.z, l = Math.hypot(dx, dz) || 1;
      e.lungeT = 0.42; e.lungeVx = dx / l * 15.5; e.lungeVz = dz / l * 15.5;
      e.lungeDmg = e.attack * cm.dmgOutMul * 1.4;
      e.lungeCond = e.kind === 'mini_siltjaw' ? { id: 'bleed', dur: 4.5, power: Math.max(6, Math.round(e.attack * 0.35)) } : { id: 'slow', dur: 3.0 };
      e.lungeHit = false;
      e.kitCd = 5.0;
      return true;
    }
    e.kitCd -= dt * cm.atkSpeedMul;
    if (e.kitCd > 0) return false;
    const dx = tg.x - e.x, dz = tg.z - e.z, l = Math.hypot(dx, dz) || 1;
    const dmgBase = e.attack * cm.dmgOutMul;

    if (e.kind === 'pulled_hound' || e.kind === 'silt_hound') {
      if (dp >= 3.2 && dp <= 8.5) {
        e.lungeT = 0.35; e.lungeVx = dx / l * 13.5; e.lungeVz = dz / l * 13.5;
        e.lungeDmg = dmgBase * 1.25;
        e.lungeCond = e.kind === 'pulled_hound' ? { id: 'bleed', dur: 4.5, power: Math.max(4, Math.round(dmgBase * 0.35)) } : { id: 'slow', dur: 2.8 };
        e.lungeHit = false; e.kitCd = 6.5;
        fct(e.x, e.height + 0.7, e.z, 'Pack Lunge', 'miss');
        return true;
      }
      return false;
    }
    if (e.kind === 'moor_stray') {
      if (dp - e.radius <= e.attackRange + 0.6) {
        if (tg.me) {
          if (hurtPlayerRaw(dmgBase * 1.05, e.x, e.z, 'snap', 0.45) > 0) conditions.apply('player', 'slow', 3.0);
        }
        e.flankDir = -e.flankDir;
        e.kitCd = 6.0;
        return true;
      }
      return false;
    }
    if (e.kind === 'brush_prowler' || e.kind === 'mire_stalker') {
      if (dp <= 4.3) {
        e.chan = { kind: 'cleave', name: 'Great Hew', t: 0, dur: 1.2, interruptable: true };
        e.kitCd = 7.2;
        return true;
      }
      if (dp >= 5.0 && dp <= 13.5) {
        hazards.spawnProjectile({ x: e.x, z: e.z, dirX: dx, dirZ: dz, speed: 12.5, maxDist: 14.5, dmg: dmgBase * 0.9, color: 0x9de66b, sourceId: e.id, cond: { id: 'slow', dur: 2.5 } });
        e.kitCd = 6.5;
        return true;
      }
      return false;
    }
    if (e.kind === 'mini_gorseback') {
      const step = (e.kitStep++) % 3;
      if (step === 0) {
        hazards.spawnSlowPool({ x: tg.x, z: tg.z, radius: 3.3, duration: 6.5, tickDmg: Math.round(dmgBase * 0.35), color: 0x7bc244, sourceId: e.id });
        e.kitCd = 5.5;
      } else if (step === 1) {
        hazards.spawnLaneProp({ kind: 'roller', appearance: 'boulder', x: e.x, z: e.z, dirX: dx, dirZ: dz, speed: 11.5, length: 15, radius: 1.1, teleDur: 0.7, dmg: dmgBase * 1.35, color: 0x755234, sourceId: e.id });
        e.kitCd = 6.0;
      } else {
        e.chan = { kind: 'gorse_stomp', name: 'Furrow Break', t: 0, dur: 2.8, interruptable: true };
        e.kitCd = 7.5;
      }
      return true;
    }
    if (e.kind === 'mini_siltjaw') {
      const step = (e.kitStep++) % 2;
      if (step === 0) {
        // Lure pull + mire slow pool
        if (tg.me && dp <= 12) {
          const pull = Math.min(3.5, Math.max(0, dp - 2.4));
          player.x -= dx / l * pull; player.z -= dz / l * pull;
          hurtPlayerRaw(dmgBase * 0.85, e.x, e.z, 'lure_pull', 0.3);
        }
        hazards.spawnSlowPool({ x: tg.x, z: tg.z, radius: 3.4, duration: 6.5, tickDmg: Math.round(dmgBase * 0.35), color: 0x5c9ab8, sourceId: e.id });
        e.kitCd = 6.0;
      } else {
        hazards.spawnShockwave({ x: e.x, z: e.z, maxR: 11.5, duration: 1.2, dmg: dmgBase * 1.3, color: 0x62d9e8, sourceId: e.id });
        e.kitCd = 6.2;
      }
      return true;
    }
    if (e.kind === 'mini_cragstalker') {
      const step = (e.kitStep++) % 2;
      if (step === 0) {
        hazards.spawnSpikeLine({ x: e.x, z: e.z, dirX: dx, dirZ: dz, length: 12.5, width: 2.1, delay: 0.85, dmg: dmgBase * 1.35, color: 0x76d6ff, sourceId: e.id, cond: { id: 'slow', dur: 3.0 } });
        e.kitCd = 5.8;
      } else {
        e.chan = { kind: 'crag_resonance', name: 'Glass Song', t: 0, dur: 3.0, interruptable: true };
        e.kitCd = 7.5;
      }
      return true;
    }
    if (e.kind === 'mini_skarn') {
      const step = (e.kitStep++) % 2;
      if (cm.enraged || step === 0) {
        hazards.spawnShockwave({ x: e.x, z: e.z, maxR: cm.enraged ? 12.5 : 9.5, duration: 1.15, dmg: dmgBase * 1.3, color: 0xff8c42, sourceId: e.id, cond: { id: 'bleed', dur: 4.5, power: Math.max(5, Math.round(dmgBase * 0.3)) } });
        e.kitCd = cm.enraged ? 4.4 : 6.2;
      } else {
        e.chan = { kind: 'skarn_roar', name: 'Iron Bellow', t: 0, dur: 2.6, interruptable: true };
        e.kitCd = 7.0;
      }
      return true;
    }
    if (e.kind === 'mini_veyl') {
      const step = (e.kitStep++) % 2;
      if (cm.enraged) {
        // Enraged triple bolt fan + slow pool
        for (const off of [-0.32, 0, 0.32]) {
          const a = Math.atan2(dx, dz) + off;
          hazards.spawnProjectile({ x: e.x, z: e.z, dirX: Math.sin(a), dirZ: Math.cos(a), speed: 13.5, maxDist: 15, dmg: dmgBase * 0.95, color: 0xa894ff, sourceId: e.id, cond: { id: 'slow', dur: 2.5 } });
        }
        hazards.spawnSlowPool({ x: tg.x, z: tg.z, radius: 3.0, duration: 5.5, tickDmg: Math.round(dmgBase * 0.3), color: 0x7b63c9, sourceId: e.id });
        e.kitCd = 4.6;
      } else if (step === 0) {
        hazards.spawnProjectile({ x: e.x, z: e.z, dirX: dx, dirZ: dz, speed: 13.5, maxDist: 15, dmg: dmgBase * 0.95, color: 0x8ea8ff, sourceId: e.id, cond: { id: 'slow', dur: 2.5 } });
        e.kitCd = 5.2;
      } else {
        e.lungeT = 0.35; e.lungeVx = dx / l * 14.0; e.lungeVz = dz / l * 14.0;
        e.lungeDmg = dmgBase * 1.25; e.lungeCond = { id: 'slow', dur: 2.8 }; e.lungeHit = false;
        e.kitCd = 5.8;
      }
      return true;
    }
    if (e.kind === 'rare_ashmane') {   // Bleed pounce + burst dash
      const step = (e.kitStep++) % 2;
      if (step === 0 && dp <= 11) {
        e.lungeT = 0.34; e.lungeVx = dx / l * 16.0; e.lungeVz = dz / l * 16.0;
        e.lungeDmg = dmgBase * 1.3; e.lungeCond = { id: 'bleed', dur: 5.0, power: Math.max(5, Math.round(dmgBase * 0.35)) }; e.lungeHit = false;
        fct(e.x, e.height + 0.9, e.z, 'BLEED POUNCE', 'crit');
      } else {
        e.lungeT = 0.26; e.lungeVx = dx / l * 20.0; e.lungeVz = dz / l * 20.0;
        e.lungeDmg = dmgBase * 1.1; e.lungeCond = null; e.lungeHit = false;
        fct(e.x, e.height + 0.9, e.z, 'BURST DASH', 'crit');
      }
      e.kitCd = 5.0;
      return true;
    }
    if (e.kind === 'rare_barrowhand') {   // interruptable Dread Slam, then a shockwave
      const step = (e.kitStep++) % 2;
      if (step === 0) {
        e.chan = { kind: 'dread_slam', name: 'Grave Blow', t: 0, dur: 2.4, interruptable: true };
        e.kitCd = 7.5;
      } else {
        hazards.spawnShockwave({ x: e.x, z: e.z, maxR: 10.5, duration: 1.15, dmg: dmgBase * 1.2, color: 0xb9a4e0, sourceId: e.id, cond: { id: 'slow', dur: 2.5 } });
        e.kitCd = 6.0;
      }
      return true;
    }
    if (e.kind === 'rare_giltback') {   // fast skirmisher; darts away when low
      e.kitStep++;
      if (e.hp / e.maxHp < 0.35) {
        e.x -= dx / l * 4.5; e.z -= dz / l * 4.5; e.moving = true;
        fct(e.x, e.height + 0.9, e.z, 'DARTS AWAY', 'miss');
      }
      hazards.spawnProjectile({ x: e.x, z: e.z, dirX: dx / l, dirZ: dz / l, speed: 14, maxDist: 14, dmg: dmgBase * 0.9, color: 0xf0cc55, sourceId: e.id, cond: { id: 'slow', dur: 2.0 } });
      e.kitCd = e.hp / e.maxHp < 0.35 ? 3.2 : 4.6;
      return true;
    }
    return false;
  }

  function updateDuoBonds() {
    const groups = new Map();
    for (const e of enemies) {
      if (e.duoGroup && !e.owExternal) {
        if (!groups.has(e.duoGroup)) groups.set(e.duoGroup, []);
        groups.get(e.duoGroup).push(e);
      }
    }
    for (const [gid, pair] of groups.entries()) {
      const tether = ensureDuoTether(gid);
      if (pair.length >= 2 && pair[0].alive && pair[1].alive) {
        const a = pair[0], b = pair[1];
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        const fighting = a.awake || b.awake || a.state === 'chase' || a.state === 'attack' || b.state === 'chase' || b.state === 'attack';
        if (d <= DUO_BOND_DIST) {
          conditions.apply(a.id, 'bonded', 0.6, { sticky: true });
          conditions.apply(b.id, 'bonded', 0.6, { sticky: true });
          tether.mesh.visible = fighting || d <= DUO_BOND_DIST;
          const ax = a.x, ay = gy(a.x, a.z) + 1.2, az = a.z;
          const bx = b.x, by = gy(b.x, b.z) + 1.2, bz = b.z;
          tether.mesh.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
          tether.mesh.scale.set(1, 1, Math.max(0.1, Math.hypot(bx - ax, by - ay, bz - az)));
          tether.mesh.lookAt(bx, by, bz);
          tether.mat.opacity = 0.55 + 0.3 * Math.sin(time * 8);
        } else {
          conditions.remove(a.id, 'bonded');
          conditions.remove(b.id, 'bonded');
          tether.mesh.visible = false;
        }
      } else {
        for (const m of pair) conditions.remove(m.id, 'bonded');
        tether.mesh.visible = false;
      }
    }
  }

  function updateEnemy(e, dt, t, roster) {
    if (!isAuth()) return updateReplica(e, dt, t);
    if (!e.alive) {
      e.deadT += dt;
      if (e.group) {
        if (e.rend.down) e.rend.down(dt);
        else { const k = Math.min(1, e.deadT / 0.6); e.group.rotation.x = 0; e.rend.object.rotation.z = k * Math.PI / 2; }
        if (e.deadT > 2.2) e.group.visible = false;
      }
      if (e.noRespawn) { e.plate.style.display = 'none'; return; }
      e.respawnIn -= dt;
      if (e.respawnIn > 0) { e.plate.style.display = 'none'; return; }
      const far = (q) => Math.hypot(q.x - e.x, q.z - e.z) > 22 && Math.hypot(q.x - e.home.x, q.z - e.home.z) > 22;
      let clear = far(player);
      if (clear) for (const r of roster) if (!r.me && !far(r)) { clear = false; break; }
      if (clear) { e.rend.object.rotation.z = 0; respawn(e); }
      else e.respawnIn = 1.5;
      e.plate.style.display = 'none';
      return;
    }
    e.engagedT = Math.max(0, e.engagedT - dt);
    const mods = skills ? skills.getStatModifiers(e.id) : { moveSpeedPct: 0, staggered: false };
    const cm = conditions.modsFor(e.id);
    const sp = e.def.speed * Math.max(0.1, 1 + (mods.moveSpeedPct || 0)) * cm.speedMul;
    const tg = pickFoe(e, roster);
    const dp = Math.hypot(e.x - tg.x, e.z - tg.z), dpMe = pdist(e), dh = Math.hypot(e.x - e.home.x, e.z - e.home.z);
    const playerOK = tg.alive;
    e.moving = false;
    if (e.kx || e.kz) { e.x += e.kx * dt; e.z += e.kz * dt; const f = Math.exp(-8 * dt); e.kx *= f; e.kz *= f; if (Math.abs(e.kx) < 0.01) e.kx = 0; if (Math.abs(e.kz) < 0.01) e.kz = 0; }
    switch (e.state) {
      case 'idle': {
        if(playerOK && e.team?.type==='ambush' && walkPack(e,tg,dp,dt,moveToward,enemies,aggro))break;
        if (playerOK && dp < e.aggroRadius) { aggro(e, 'proximity'); break; }
        // Watch the approach before resuming a western patrol. An idle
        // group still has to get within ordinary aggro range to fight.
        const west=e.fieldKey&&e.home.x< -900&&e.team?.type!=='ambush';
        if(west && investigate(e,tg,sp,dt,dh,true))break;
        if(e.team && walkPack(e,tg,dp,dt,moveToward,enemies,aggro))break;
        if(e.fieldKey && !west && investigate(e,tg,sp,dt,dh,false))break;
        if (e.rareRoamer && e.rarePatrol && e.rarePatrol.length) {   // rare roamers walk long off-road patrol loops (ow_roamers_caches.js)
          const wp = e.rarePatrol[e.rarePi || 0];
          if (moveToward(e, wp.x, wp.z, sp * 0.5, dt) < 0.8) e.rarePi = ((e.rarePi || 0) + 1) % e.rarePatrol.length;
          e.home.x = e.x; e.home.z = e.z;
          break;
        }
        e.wanderT -= dt;
        if (e.wanderTo) { if (moveToward(e, e.wanderTo.x, e.wanderTo.z, sp * 0.35, dt) < 0.1) e.wanderTo = null; }
        else if (e.wanderT <= 0) { e.wanderT = rnd(3, 7); const a = Math.random() * 6.28, r = rnd(0.5, 2.6); e.wanderTo = { x: e.home.x + Math.cos(a) * r, z: e.home.z + Math.sin(a) * r }; }
        break;
      }
      case 'chase': case 'attack': {
        e.awake = true; markCombatSoft();
        if (!tg.alive || dh > e.leashRadius || dp > e.leashRadius + 6) { resetEnemy(e); break; }
        const facing=e.windup>0&&e.aim?e.aim:tg;
        e.yaw = Math.atan2(facing.x - e.x, facing.z - e.z);
        if (mods.staggered || cm.staggered) { clearWild(e); if (e.windup > 0 || e.chan) e.rend.interrupt?.(); e.windup = 0; e.chan = null; e.lungeT = 0; if (e.tele) e.tele.visible = false; break; }
        if((e.spring>0||tint(e.kind)) && wildStep(e,dt,tg,dp,roster,patternHit))break;
        if (e.lungeT > 0) {
          e.lungeT -= dt; e.x += e.lungeVx * dt; e.z += e.lungeVz * dt; e.moving = true;
          if (!e.lungeHit && tg.me && pdist(e) - e.radius <= 1.8) {
            e.lungeHit = true;
            if (hurtPlayerRaw(e.lungeDmg || e.attack, e.x, e.z, 'lunge', 0.85) > 0 && e.lungeCond) {
              conditions.apply('player', e.lungeCond.id, e.lungeCond.dur, { power: e.lungeCond.power || 0 });
            }
          }
          break;
        }
        if (e.chan) {
          e.chan.t += dt; e.state = 'attack';
          if (e.tele) { e.tele.visible = true; e.tele.scale.setScalar(0.9 + 0.6 * Math.min(1, e.chan.t / e.chan.dur)); }
          if (e.chan.t >= e.chan.dur) { if (e.tele) e.tele.visible = false; finishEnemyChannel(e, tg); }
          break;
        }
        if (e.windup > 0) {
          e.windup -= dt;
          e.tele.visible = true; e.tele.material = PM.tele; const k = 1 - Math.max(0, e.windup) / warningFor(e); e.tele.scale.setScalar(0.8 + k * 0.6);
          if (e.windup <= 0) enemyStrike(e, tg);
          break;
        }
        if (!tint(e.kind) && runEnemyKit(e, tg, dp, dt, cm)) break;
        let packMul = 1;
        if (e.kind === 'pulled_hound') {
          for (const o of enemies) if (o !== e && o.alive && o.awake && o.camp === e.camp && Math.hypot(o.x - e.x, o.z - e.z) <= 12) { packMul = 1.15; break; }
        }
        e.atkCd -= dt * cm.atkSpeedMul * packMul;
        if (e.kind === 'rare_giltback' && e.hp / e.maxHp < 0.35 && dp < 9 && tg.me) {   // Giltback kites when low
          e.state = 'chase';
          const ax = e.x - (tg.x - e.x) / (dp || 1) * 4, az = e.z - (tg.z - e.z) / (dp || 1) * 4;
          moveToward(e, ax, az, sp * 1.1, dt);
          e.yaw = Math.atan2(tg.x - e.x, tg.z - e.z);
        } else if (dp - e.radius <= e.attackRange - 0.4) {
          e.state = 'attack';
          if (e.atkCd <= 0) { beginSwing(e,tg); e.tele.visible = true; emit('attackTelegraph', { enemy: e, windup: warningFor(e) }); }
          else if ((e.kind === 'moor_stray'||e.kind==='highwayman') && e.atkCd > 0.5) {
            // Skirmish flank sidestep
            e.flankT -= dt; if (e.flankT <= 0) { e.flankDir = -e.flankDir; e.flankT = rnd(1.4, 2.8); }
            const fx = -Math.cos(e.yaw) * e.flankDir, fz = Math.sin(e.yaw) * e.flankDir;
            e.x += fx * sp * 0.55 * dt; e.z += fz * sp * 0.55 * dt; e.moving = true;
          }
        } else { e.state = 'chase'; moveToward(e, tg.x, tg.z, sp, dt); }
        break;
      }
      case 'return': {
        if (moveToward(e, e.home.x, e.home.z, sp * 1.25, dt) < 0.15) { e.state = 'idle'; e.awake = false; e.hp = e.maxHp; if (skills) skills.clearEffects(e.id); }
        else e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25 * dt);
        // re-aggro only once back home, so a leashed enemy doesn't yo-yo
        break;
      }
    }
    if(!e.cast39)separate(e);
    syncMesh(e);
    if (e.rend && e.rend.update) { try { e.rend.update(dt, t, e); } catch (err) { /* renderer error */ } }
    decayFlash(e, dt);
  }
  function markCombatSoft() { if (combatT > 1.5) combatT = 1.5; }

  // Only the defeated player moves. The room host's normal targeting and
  // leash checks decide which enemies keep fighting.
  function recoverAtRoad() {
    let best = SAFE_SPOTS[0], bd = Infinity;
    for (const s of SAFE_SPOTS) {
      const d = Math.hypot(s.x - player.x, s.z - player.z);
      if (d < bd) { bd = d; best = s; }
    }
    const cave=caveAt(player.x,player.z);
    if(cave)best={...ledge(cave),name:cave.portal.name+' ledge'};
    player.teleport(best.x, best.z, Math.PI);
    player.fullRestore();
    player.locked = false;
    camera.y = gy(best.x, best.z);
    combatT = 99;
    ui.toast('You come to on ' + best.name + ', whole again');
    emit('playerRecovered', { spot: best });
  }

  // ---------- nameplates, combat text, pouches ----------
  function updatePlates() {
    const tgt = targeting && targeting.current;
    for (const e of enemies) {
      if (e.owExternal) continue;   // Cullane Grist uses the boss bar; his hounds draw their own plates (ow_boss.js)
      const el = e.plate, d = pdist(e);
      if (!e.alive || d > 34 || !player.alive) { el.style.display = 'none'; continue; }
      project(e.x, gy(e.x, e.z) + (e.tapY!=null?e.tapY+.48:e.height) + 0.55, e.z);
      if (!sc.vis) { el.style.display = 'none'; continue; }
      el.style.display = 'block';
      el.style.opacity = String(Math.max(0.12, Math.min(1, (34 - d) / 12)));
      const hw = el.offsetWidth / 2 + 4, cx = Math.max(hw, Math.min(innerWidth - hw, sc.x));
      el.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + sc.y.toFixed(1) + 'px,0) translate(-50%,-100%)';
      el.querySelector('.hb i').style.width = (100 * e.hp / e.maxHp).toFixed(1) + '%';
      const isT = tgt === e; if (el.classList.contains('tgt') !== isT) el.classList.toggle('tgt', isT);
      const tags = skills ? skills.getEffects(e.id).filter((x) => x.kind !== 'buff').map((x) => x.name + (x.stacks > 1 ? ' ' + x.stacks : '')) : [];
      const cHtml = conditions.badgeHtml(e.id);
      const txt = isAuth() ? tags.join(' · ') : (e.tags || '');
      const db = el.querySelector('.db');
      const wantHtml = (cHtml ? '<span class="owCondRow">' + cHtml + '</span>' : '') + (txt ? (cHtml ? ' ' : '') + txt : '');
      if (db.innerHTML !== wantHtml) db.innerHTML = wantHtml;
      const cb = el.querySelector('.castbar'), cl = el.querySelector('.castlbl');
      if (cb && cl) {
        if(e.cast39||e.spring>0){
          cb.style.display='block';cl.style.display='block';
          cb.querySelector('i').style.width=(100*(e.cast39?e.cast39.t/e.cast39.duration:1-e.spring/.84))+'%';
          cl.textContent=e.spring>0?'Ambush':e.def.signature||({rook:'Dive',boar:'Charge',bear:'Maul',hart:'Antler rush',levy:'Thrust',crofter:'Blight',knight:'Ash ring'})[e.kind];
        } else if (e.chan) {
          cb.style.display = 'block'; cl.style.display = 'block';
          cb.querySelector('i').style.width = (100 * Math.min(1, e.chan.t / Math.max(0.1, e.chan.dur))).toFixed(1) + '%';
          cl.textContent = (e.chan.interruptable ? '[INT] ' : '') + e.chan.name;
        } else if (cb.style.display !== 'none') {
          cb.style.display = 'none'; cl.style.display = 'none';
        }
      }
    }
  }
  function updateFcts(dt) {
    for (let i = fcts.length - 1; i >= 0; i--) {
      const f = fcts[i]; f.t += dt;
      if (f.t >= f.life) { f.el.remove(); fcts.splice(i, 1); continue; }
      const k = f.t / f.life;
      // A charging foe can cross the original damage label in a few frames.
      // Keep the number below its bar, then let it rise slightly.
      const e = f.follow;
      if (f.xp) {
        // Kill XP: small gold text floating up over the fallen enemy (replaces the old "<enemy> defeated" toast).
        project(f.x, f.y + k * 0.75, f.z);
      } else if (e && e.alive) {
        project(e.x, gy(e.x, e.z) + (e.tapY!=null?e.tapY+.48:e.height) + 0.55, e.z);
        sc.y += 40 - k * 16;
      } else {
        project(f.x, f.y + k * 0.63, f.z);
      }
      if (!sc.vis) { f.el.style.display = 'none'; continue; }
      f.el.style.display = 'block';
      f.el.style.opacity = String(k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3);
      let fx = sc.x;
      if (f.xp) { const hw = f.el.offsetWidth / 2 + 6; fx = Math.max(hw, Math.min(innerWidth - hw, fx)); }   // keep kill XP on a portrait screen
      f.el.style.transform = 'translate3d(' + fx.toFixed(1) + 'px,' + sc.y.toFixed(1) + 'px,0) translate(-50%,-100%)';
    }
  }
  function updatePouches(dt, t) {
    for (let i = pouches.length - 1; i >= 0; i--) {
      const p = pouches[i]; p.t += dt;
      p.g.rotation.y = t * 1.2; p.g.position.y = gy(p.x, p.z) + 0.05 + Math.sin(t * 3) * 0.05;
      if (p.t > LOOT_LIFE) loot.remove(p);
    }
  }

  // ---------- multiplayer messages ----------
  function snapshot() {
    const base=[],fields=[];
    for(const e of enemies){
      if(e.owExternal)continue;
      const tags = skills ? skills.getEffects(e.id).filter((x) => x.kind !== 'buff').map((x) => x.name + (x.stacks > 1 ? ' ' + x.stacks : '')).join(' · ') : '';
      const row=[r2(e.x), r2(e.z), r2(e.yaw), Math.round(e.hp * 10) / 10, Math.max(0, ST.indexOf(e.state)), e.alive ? 1 : 0, r2(e.windup || 0), e.moving ? 1 : 0, e.tgtNr || 0, tags];
      if(e.windup>0 && e.aim)row.push([r2(e.aim.x),r2(e.aim.z),e.aim.nr]);
      if(e.cast39||e.rest>0||e.spring>0||e.team||e.next39!=null){
        row[10]??=null;
        row[11]=[e.cast39?{...e.cast39}:null,e.rest||0,e.spring||0,e.team?.next||0,e.next39??null];
      }
      if(e.fieldKey)fields.push([e.fieldKey,row,r2(e.respawnIn)]);
      else base.push(row);
    }
    return {k:'ow_snap',e:base,fields,fieldCount:FIELDS.packs.length};
  }
  function applySnapshot(A,fields=[]) {
    const L = enemies.filter((x) => !x.owExternal && !x.fieldKey);
    for(let i=0;i<A.length && i<L.length;i++)applyRow(L[i],A[i]);
    const seen=new Set();
    for(const [key,row,remaining] of fields){
      const m=activate(key);
      if(!m)continue;
      seen.add(key);
      applyRow(m,row);
      m.respawnIn=remaining;
    }
    for(const m of active.values())if(!seen.has(m.fieldKey))retire(m);
  }
  function applyRow(e,a){
      const alive = !!a[5];
      if (!alive && e.alive) remoteKill(e, null, a[0], a[1], !e.fieldKey);   // ow_dead normally arrives first (with the contributor list)
      else if (alive && !e.alive) { e.rend.object.rotation.z = 0; respawn(e); }
      if (alive && a[3] < e.hp - 0.05) e.hitFlash = 0.15;
      e.hp = alive ? a[3] : 0;
      e.state = ST[a[4]] || (alive ? 'idle' : 'dead');
      e.awake = e.state === 'chase' || e.state === 'attack';
      if (a[6] > 0 && (a[10] || !(e.windup > 0))) e.windup = a[6]; else if (!(a[6] > 0)) e.windup = 0;
      if(e.kind==='poacher')e.aim=a[10]?{x:a[10][0],z:a[10][1],nr:a[10][2]}:null;
      if(tint(e.kind)||e.team){
        const w=a[11];
        e.cast39=w?.[0]?{...w[0]}:null;e.rest=w?.[1]||0;e.spring=w?.[2]||0;
        if(e.team)e.team.next=w?.[3]||0;
        e.next39=w?.[4]??undefined;
      }
      e.moving = !!a[7]; e.tgtNr = a[8] || 0; e.tags = a[9] || '';
      e.nx = a[0]; e.nz = a[1]; e.nyaw = a[2];
      if (!alive) { e.x = a[0]; e.z = a[1]; }
  }
  function onNetMsg(d, nr) {
    if (!d || typeof d.k !== 'string') return;
    const e = d.f !== undefined ? byWire(d.f) : null;
    switch (d.k) {
      case 'ow_snap':
        if (isAuth() || !Array.isArray(d.e)) return;
        // Older masters either omit streamed packs entirely or know fewer
        // shared homes. Keep one source of combat and loot for the room.
        if(!Array.isArray(d.fields)||d.fieldCount<FIELDS.packs.length||d.fieldCount==null){
          if(++olderHost===20)ui.toast('Older world host · Have the host reload for updated encounters');
        }else olderHost=0;
        net.rx++; applySnapshot(d.e,d.fields); break;
      case 'ow_hit': {
        if (!isAuth() || !e || !e.alive) return;
        net.hitsApplied++;
        if (d.b) {   // basic swing: mitigate here with the synced debuffs
          const mods = skills ? skills.getStatModifiers(e.id) : { defensePct: 0, damageTakenPct: 0, damageTakenFlatPct: 0 };
          const def = Math.max(0, e.defense * (1 + (mods.defensePct || 0)));
          const mit = Math.min(0.75, def / (def + 100));
          const final = Math.max(1, Math.round((+d.d || 0) * (1 - mit) * Math.max(0, 1 + (mods.damageTakenPct || 0)) * (1 - Math.min(0.9, Math.max(0, mods.damageTakenFlatPct || 0)))));
          if (d.n) { const l = Math.hypot(e.x - d.x, e.z - d.z) || 1; e.kx += (e.x - d.x) / l * d.n * 1.2; e.kz += (e.z - d.z) / l * d.n * 1.2; }
          applyDamage(e, final, { crit: !!d.c, source: 'basic', by: nr });
          net.h.send({ k: 'ow_num', f: wireId(e), d: final, c: d.c ? 1 : 0 }, nr);
        } else applyDamage(e, Math.min(5000, +d.d || 0), { crit: !!d.c, cls: d.s || '', dy: +d.y || 0, source: 'remote', by: nr });
        if (e.alive && nr) e.tgtNr = e.tgtNr || nr;
        break;
      }
      case 'ow_fx': {
        if (!isAuth() || !e || !e.alive || !skills) return;
        try { skills.applyEffect(e.id, { effect: String(d.e), stacks: Math.max(1, d.n | 0) }, null, { casterId: 'player', source: 'remote' }); } catch (err) { /* unknown effect */ }
        aggro(e, 'skill');
        break;
      }
      case 'ow_dead':
        if (isAuth() || !e) return;
        remoteKill(e, Array.isArray(d.by) ? d.by : [], d.x, d.z); break;
      case 'ow_num':
        if (e) fct(e.x, e.height + 0.55, e.z, String(d.d), d.c ? 'crit' : '', e); break;
      case 'ow_hurt': {   // an enemy struck me while another client hosts the enemies
        if (!player.alive) return;
        const flat = rpg ? (rpg.getStats().defense || 0) : 0;
        const before = player.hp;
        // remote strike carries the raw attack; apply my Defense curve like a local strike
        const pl = skills ? skills.getStatModifiers('player') : { defensePct: 0, defenseFlat: 0, damageTakenFlatPct: 0 };
        const pdef = Math.max(0, ((rpg ? rpg.getStats().defense : 0) + (pl.defenseFlat || 0)) * (1 + (pl.defensePct || 0)));
        let dmg = (+d.d || 0) * (1 - Math.min(0.75, pdef / (pdef + 100))) * (1 - Math.min(0.9, Math.max(0, pl.damageTakenFlatPct || 0)));
        dmg = Math.max(1, Math.round(dmg));
        if (skills) {
          const a = skills.absorbDamage('player', dmg);
          dmg = a.remaining;
          if (a.blocked > 0) emit('shieldHit', { enemy: e || player, blocked: a.blocked, remaining: dmg });
        }
        if (dmg <= 0) return;
        markCombat();
        player.takeHit(flat > 0 && !player.god ? dmg + flat : dmg, +d.x, +d.z, 0.6);
        const dealt = Math.round(before - player.hp);
        if (dealt > 0) fct(player.x, 2.0, player.z, '-' + dealt, 'taken');
        break;
      }
    }
  }

  let time = 0;
  function update(dt) {
    time += dt; clock += dt; combatT += dt; basicCd = Math.max(0, basicCd - dt);
    if (net.h) {
      const on = net.h.online(), a = !on || net.h.isAuthority();
      if (a !== net.auth) {
        olderHost = 0; net.auth = a;
        for (const e of enemies) {
          e.nx = null;
          if (a && e.alive && !e.owExternal && (e.state === 'chase' || e.state === 'attack' || e.hp < e.maxHp - 0.5)) {
            e.state = 'chase'; e.leashT = 0;
          }
        }
        if (a && on) net.lastSnap = 0;
      }
      if (on && net.auth && net.h.peers() > 0 && time - net.lastSnap >= 0.12) { net.lastSnap = time; net.snapN++; net.h.send(snapshot()); }
    }
    conditions.update(dt);
    gearPerks.update(dt);
    hazards.update(dt);
    updateDuoBonds();
    const others = net.h?.remotes() || [];
    if(!humanoidsReady && player.rig?.fitPeer){
      for(const kind of Object.keys(KINDS).filter(k=>KINDS[k].human))registerEnemyRenderer(kind,humanRig);
      humanoidsReady=true;
    }
    if(isAuth())streamFields(dt,others);
    const roster = isAuth() ? candidates(others) : null;
    if(roster)sampleTravel(roster);
    for (const e of enemies) {
      if (e.owExternal) continue;
      updateEnemy(e, dt, time, roster);
      // Three still visits every bone of invisible objects during the
      // scene matrix pass. Park only the skin, leaving the target and
      // its warning mesh in place. The renderer still decides visibility.
      signals.update(e);
      const skin = e.rend.object;
      if (!skin.visible || !e.group.visible) {
        if (skin.parent === e.group) e.group.remove(skin);
      } else if (!skin.parent) e.group.add(skin);
    }
    updatePouches(dt, time);
    updatePlates();
    updateFcts(dt);
    updateButtons();
    // other players' skill effects: same art as our own casts, anchored to their character
    if (net.h) {
      for (const r of others) {
        const c = r.skillCast;
        if (c && c.n !== r.skillSeen) { r.skillSeen = c.n; if (r.have) {
            if (art.handles(c.id)) art.castRemote(r, { skillId: c.id, tx: c.tx, tz: c.tz, marks: c.mk });
            else { const d = CFG.skills[c.sid]; if (d && r.g && r.g.tele) r.g.tele.flashArc(r.x, r.z, r.yaw, d.reach, 90); }   // skills without open-world art (e.g. Carry On) keep the generic arc other players saw before
          } }
      }
      const sh = skills ? skills.getEffects('player').find((b) => b.id === 'bulwark' && b.absorb > 0) : null;
      player.bwNet = sh ? 1 : 0; player.bwFrac = sh ? sh.absorb / Math.max(1, sh.absorbMax) : 0;
    }
    art.update(dt, others);
  }

  const api = {
    update, recoverAtRoad, on, registerEnemyRenderer, spawnDynamicEnemy, removeDynamicEnemy, engaged, onAttack, onSkill, slotSkill,
    enemies, camps: CAMPS, kinds: KINDS, pouches, lootPouch, loot, safeSpots: SAFE_SPOTS, gearPerks,
    getMiniBosses: () => enemies.filter((e) => e.miniBoss && !e.noRespawn).map((e) => ({
      id: e.id, name: e.name, place: e.place || '', x: e.home.x, z: e.home.z, level: e.level,
      kind: 'mini', alive: e.alive, timed: false, respawnInSec: e.alive ? 0 : Math.max(0, Math.ceil(e.respawnIn)),
    })),
    setCtx(c) { ctxRef = c; },
    target: () => currentTarget() || nearestEnemy(SKILL_REACH),
    state: () => ({ enemies: enemies.map((e) => ({ id: e.id, camp: e.camp, kind: e.kind, name: e.name, level: e.level, hp: e.hp, maxHp: e.maxHp, state: e.state, alive: e.alive, x: +e.x.toFixed(2), z: +e.z.toFixed(2), home: e.home, respawnIn: +e.respawnIn.toFixed(1) })),
      pouches: pouches.map((p) => ({ x: p.x, z: p.z, copper: p.copper, items: p.items })), engaged: engaged(), combatT: +combatT.toFixed(1) }),
    conditions, hazards, interruptEnemy,
    debugKill(id) { const e = enemies.find((x) => x.id === id || x.kind === id); if (e) applyDamage(e, 1e6, { source: 'debug' }); },
    debugTrigger(id, action) {
      const e = enemies.find((x) => x.id === id || x.kind === id || x.name.toLowerCase() === String(id).toLowerCase());
      if (!e || !e.alive) return false;
      aggro(e, 'debug');
      if (action === 'channel') { e.kitCd = 0; e.kitStep = e.kind === 'mini_gorseback' ? 2 : 1; runEnemyKit(e, pickFoe(e), pdist(e), 0.016, conditions.modsFor(e.id)); return true; }
      if (action === 'interrupt') return interruptEnemy(e);
      if (action === 'ambush') { e.hp = Math.max(1, Math.round(e.maxHp * 0.45)); runEnemyKit(e, pickFoe(e), pdist(e), 0.016, conditions.modsFor(e.id)); return true; }
      e.kitCd = 0; runEnemyKit(e, pickFoe(e), pdist(e), 0.016, conditions.modsFor(e.id)); return true;
    },
    setNet,
    netInfo: () => ({ authority: isAuth(), synced: !!net.h && net.h.online(), snapsSent: net.snapN, snapsRecv: net.rx, hitsSent: net.hitsSent, hitsApplied: net.hitsApplied,
      visible: enemies.filter((e) => e.alive && e.group && e.group.visible).length,
      enemies: enemies.map((e) => ({ id: e.id, hp: Math.round(e.hp * 10) / 10, alive: e.alive, state: e.state, x: r2(e.x), z: r2(e.z), tgt: e.tgtNr, vis: !!(e.group && e.group.visible), rig: !!(e.rend && !e.rend.placeholder) })) }),
  };
  const art = burdenPresentation({gfx,level,player,skills,enemies});
  player.skillPresentation = art;
  on('skillCast', art.cast);
  api.artReady = dressRoad(api,gfx,level,player,TELEGRAPH);
  return api;
}
