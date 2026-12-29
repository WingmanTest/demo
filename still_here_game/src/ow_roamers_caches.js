// Still Here Zone 1 rare roamers & hidden caches (open world only). Pure gameplay / backend.
// Scarcity: strictly 1 rare roamer and 2 hidden caches active across all of Zone 1; 15-minute real-time respawns persisted in localStorage.
// Placeholder props only (golden-rimmed elite pill; weathered lockbox with a golden glint). Astra can swap Phase 15/16 art in through
// registerRoamerRenderer(idOrKind, fn) and registerCacheRenderer(idOrKind, fn). No permanent map markers: roamers and caches are found by exploring.
import * as THREE from 'three';
import { bus } from 'sh/events';
import { formatCoin, getItemPerk } from 'sh/rpg';

export const ROAMER_RESPAWN_MS = 15 * 60 * 1000;
export const CACHE_RESPAWN_MS = 15 * 60 * 1000;
export const ROAMER_CAP = 1;
export const CACHE_CAP = 2;
export const ROAMER_ALERT_RADIUS = 58;
export const CACHE_GLINT_RADIUS = 18;
export const CACHE_OPEN_RADIUS = 3.5;
export const ROAMER_KEY = 'sh_rare_roamer_v1';
export const CACHE_KEY = 'sh_hidden_caches_v1';

// Zone 1 spans x -1300..0, z 550..1650 (North = -Z). Long off-road patrol loops in three different corners.
export const ROAMER_DEFS = {
  ashmane: {
    id: 'ashmane', kind: 'rare_ashmane', name: 'Ravel, Red in the Heather', level: 7, kit: 'ashmane', drop: 'ashmane_mantle',
    region: 'northern moor and falls trails', color: 0x8a5a34, accent: 0xd8b070,
    copper: [320, 420], supplies: [['salve', 2]],
    route: [[-1000, 690], [-930, 640], [-840, 660], [-790, 730], [-830, 810], [-920, 830], [-1000, 780]],
  },
  barrowhand: {
    id: 'barrowhand', kind: 'rare_barrowhand', name: 'Caldran, Knight of the Spade', level: 8, kit: 'barrowhand', drop: 'barrowhand_pike',
    region: 'southern ridges and ruins', color: 0x4d4a52, accent: 0x9a8fb0,
    copper: [380, 480], supplies: [['salve', 2], ['kit', 1]],
    route: [[-1180, 1500], [-1100, 1560], [-1000, 1585], [-930, 1540], [-950, 1470], [-1060, 1440], [-1150, 1450]],
  },
  giltback: {
    id: 'giltback', kind: 'rare_giltback', name: 'Nim, Thief of Little Suns', level: 6, kit: 'giltback', drop: 'giltback_lantern',
    region: 'eastern flats and woodlines', color: 0x6b5a2a, accent: 0xf0cc55,
    copper: [420, 540], supplies: [['salve', 1], ['broth', 1]],
    route: [[-150, 1180], [-90, 1230], [-70, 1310], [-120, 1360], [-190, 1330], [-210, 1250]],
  },
};
export const ROAMER_IDS = ['ashmane', 'barrowhand', 'giltback'];

// Six tucked-away off-road hiding spots.
export const CACHE_SPOTS = [
  { id: 'stone_ring_ledge', name: 'Ord’s Shelf', x: -1010, z: 1360 },
  { id: 'cairn_hollow_bend', name: 'Ithval Bend', x: -1060, z: 1010 },
  { id: 'brazen_marker_wall', name: 'Brass Hand Wall', x: -250, z: 990 },
  { id: 'sodden_flats_rise', name: 'Leth Bank', x: -520, z: 700 },
  { id: 'grain_terrace_hedge', name: 'Southfields Hedge', x: -330, z: 1230 },
  { id: 'manor_west_ruin', name: 'Veyren West Wing', x: -960, z: 870 },
];
export const CACHE_DROP = 'wayfarer_cinch';

const RARE_KINDS = {
  rare_ashmane: { kind: 'rare_ashmane', name: 'Ravel, Red in the Heather', shape: 'pill', rareElite: true, pillColor: 0x8a5a34, hp: 300, hpPerLv: 26, attack: 15, atkPerLv: 2.4, defense: 6, defPerLv: 1.6, xp: 260, xpPerLv: 14, speed: 4.3, radius: 0.72, height: 2.0, scale: 1.5, signatureDrop: 'ashmane_mantle', loot: [{ id: 'salve', chance: 1 }, { id: 'salve', chance: 1 }, { id: 'hound_pelt', chance: 0.8 }] },
  rare_barrowhand: { kind: 'rare_barrowhand', name: 'Caldran, Knight of the Spade', shape: 'pill', rareElite: true, pillColor: 0x4d4a52, hp: 420, hpPerLv: 30, attack: 18, atkPerLv: 2.6, defense: 10, defPerLv: 2.0, xp: 320, xpPerLv: 16, speed: 2.9, radius: 0.85, height: 2.4, scale: 1.8, signatureDrop: 'barrowhand_pike', loot: [{ id: 'salve', chance: 1 }, { id: 'salve', chance: 1 }, { id: 'kit', chance: 1 }, { id: 'wire_scrap', chance: 0.8 }] },
  rare_giltback: { kind: 'rare_giltback', name: 'Nim, Thief of Little Suns', shape: 'pill', rareElite: true, pillColor: 0x6b5a2a, hp: 250, hpPerLv: 22, attack: 13, atkPerLv: 2.2, defense: 5, defPerLv: 1.4, xp: 240, xpPerLv: 12, speed: 4.6, radius: 0.66, height: 1.9, scale: 1.42, signatureDrop: 'giltback_lantern', loot: [{ id: 'salve', chance: 1 }, { id: 'broth', chance: 1 }, { id: 'wire_scrap', chance: 0.9 }] },
};

// ---------- renderer hooks (module-level so Astra can register before or after boot) ----------
const roamerRenderers = new Map();
const cacheRenderers = new Map();
const liveInstances = new Set();
export function registerRoamerRenderer(idOrKind, fn) {
  if (typeof fn === 'function') roamerRenderers.set(idOrKind, fn); else roamerRenderers.delete(idOrKind);
  for (const inst of liveInstances) inst.refreshRoamerRenderer();
  return true;
}
export function registerCacheRenderer(idOrKind, fn) {
  if (typeof fn === 'function') cacheRenderers.set(idOrKind, fn); else cacheRenderers.delete(idOrKind);
  for (const inst of liveInstances) inst.rebuildCaches();
  return true;
}

export function createRoamersCaches({ gfx, level, player, rpg, ui, camera, owCombat, music = null, navMap = null }) {
  const gy = (x, z) => level.terrainY(x, z);
  const root = new THREE.Group(); root.name = 'ow_roamers_caches'; gfx.scene.add(root);
  const store = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const load = (k) => { try { const r = store && store.getItem(k); return r ? JSON.parse(r) : null; } catch (e) { return null; } };
  const save = (k, v) => { try { if (store) store.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const toast = (t) => { if (ui && ui.toast) ui.toast(t); };
  const now = () => Date.now();
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  // register rare kinds into the shared enemy kind table (combat, targeting, skills, loot all reuse ow_combat)
  for (const [k, def] of Object.entries(RARE_KINDS)) if (!owCombat.kinds[k]) owCombat.kinds[k] = def;

  // ---------- placement checks ----------
  const avoid = [
    { x: -650, z: 1150, r: 70 }, { x: -420, z: 1280, r: 45 }, { x: -880, z: 1320, r: 40 }, { x: -980, z: 960, r: 45 },
    { x: -320, z: 940, r: 35 }, { x: -860, z: 820, r: 45 }, { x: -650, z: 1470, r: 40 }, { x: -650, z: 1330, r: 40 },
    { x: -971, z: 967, r: 55 }, { x: -230, z: 1418, r: 55 }, { x: -1148, z: 1272, r: 40 }, { x: -296, z: 1456, r: 40 },
    { x: -1076, z: 756, r: 40 }, { x: -260, z: 820, r: 40 },
    { x: -520, z: 1380, r: 14 }, { x: -1060, z: 1440, r: 14 }, { x: -790, z: 1030, r: 14 }, { x: -330, z: 1040, r: 14 },
    { x: -380, z: 1330, r: 12 }, { x: -905, z: 1410, r: 12 }, { x: -1010, z: 880, r: 12 },
  ];
  function slope(x, z) {
    const h = gy(x, z);
    return Math.max(Math.abs(gy(x + 1.5, z) - h), Math.abs(gy(x - 1.5, z) - h), Math.abs(gy(x, z + 1.5) - h), Math.abs(gy(x, z - 1.5) - h)) / 1.5;
  }
  function blocked(x, z, avoidR = 1) {
    if (level.walkable && !level.walkable(x, z)) return true;
    for (const c of level.colliders || []) {
      const ext = (c.ext != null ? c.ext : Math.max(c.hx || 0, c.hz || 0)) + 1.6;
      if (Math.abs(x - c.x) <= ext && Math.abs(z - c.z) <= ext) return true;
    }
    for (const a of avoid) if (Math.hypot(a.x - x, a.z - z) < a.r * avoidR) return true;
    if (Math.abs(x + 650) < 9) return true; // stay off the main southern road
    return false;
  }
  function settle(x, z, maxSlope = 0.5) {
    const cands = [[0, 0]];
    for (const r of [3, 6, 9, 14, 20]) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; cands.push([Math.cos(a) * r, Math.sin(a) * r]); }
    for (const [ox, oz] of cands) {
      const px = x + ox, pz = z + oz;
      if (blocked(px, pz) || slope(px, pz) > maxSlope) continue;
      return { x: px, z: pz, moved: Math.hypot(ox, oz) };
    }
    return { x, z, moved: 0, unchecked: true };
  }
  const routes = {};
  for (const id of ROAMER_IDS) routes[id] = ROAMER_DEFS[id].route.map(([x, z]) => settle(x, z, 0.6));
  const spots = CACHE_SPOTS.map((s) => Object.assign({}, s, settle(s.x, s.z, 0.55)));

  // ---------- state ----------
  // roamer: { v, active: id|null, respawnAt: ms|null, last: id|null }
  let rs = load(ROAMER_KEY);
  if (!rs || rs.v !== 1) rs = { v: 1, active: pick(ROAMER_IDS), respawnAt: null, last: null };
  if (rs.active && !ROAMER_DEFS[rs.active]) rs.active = pick(ROAMER_IDS);
  // caches: { v, active: [idx...], pending: [{ at, from }] }
  let cs = load(CACHE_KEY);
  if (!cs || cs.v !== 1 || !Array.isArray(cs.active)) {
    const order = spots.map((_, i) => i).sort(() => Math.random() - 0.5);
    cs = { v: 1, active: order.slice(0, CACHE_CAP), pending: [] };
  }
  cs.active = cs.active.filter((i) => Number.isInteger(i) && i >= 0 && i < spots.length).slice(0, CACHE_CAP);
  cs.pending = Array.isArray(cs.pending) ? cs.pending : [];
  const saveR = () => save(ROAMER_KEY, rs);
  const saveC = () => save(CACHE_KEY, cs);

  // ---------- rare roamer ----------
  let roamer = null; // enemy entity
  let roamerId = null;
  const stats = { roamerKills: 0, cachesLooted: 0, alerts: 0, glints: 0 };

  function applyRoamerRenderer(e) {
    const fn = roamerRenderers.get(roamerId) || roamerRenderers.get(e.kind) || roamerRenderers.get('roamer');
    if (!fn || !e.rend) return;
    try {
      const obj = fn({ THREE, gfx, def: ROAMER_DEFS[roamerId], kind: e.kind, enemy: e });
      if (obj) { e.rend.object.visible = false; if (e.customProp) e.group.remove(e.customProp); e.customProp = obj; e.group.add(obj); }
    } catch (err) { console.warn('[roamers] custom renderer failed', err); }
  }
  function refreshRoamerRenderer() {
    if (!roamer || !roamer.group) return;
    if (roamer.customProp) { roamer.group.remove(roamer.customProp); roamer.customProp = null; }
    if (roamer.rend) roamer.rend.object.visible = true;
    applyRoamerRenderer(roamer);
  }
  function spawnRoamer(id, forced = false) {
    const def = ROAMER_DEFS[id]; if (!def) return null;
    if (roamer) despawnRoamer();
    if (!forced && roamer) return null;
    const rt = routes[id];
    const start = Math.floor(Math.random() * rt.length);
    const e = owCombat.spawnDynamicEnemy({ kind: def.kind, level: def.level, x: rt[start].x, z: rt[start].z, camp: 'rare_' + id, id: 'rare_' + id, aggroRadius: 13, leashRadius: 60, noRespawn: true });
    if (!e) return null;
    e.rareRoamer = true; e.rareId = id;
    e.rarePatrol = rt; e.rarePi = (start + 1) % rt.length;
    e.copperRange = def.copper.slice();
    e.leashRadius = 60;
    if (e.plate) {
      const n = e.plate.querySelector('.n');
      if (n && !n.querySelector('.rareTag')) { const b = document.createElement('span'); b.className = 'rareTag'; b.textContent = 'RARE'; n.insertBefore(b, n.firstChild); }
      e.plate.classList.add('rare');
    }
    roamer = e; roamerId = id;
    applyRoamerRenderer(e);
    return e;
  }
  function despawnRoamer() {
    if (roamer) { try { owCombat.removeDynamicEnemy(roamer.id); } catch (e) {} }
    roamer = null; roamerId = null;
  }
  function chooseNext(exclude) {
    const pool = ROAMER_IDS.filter((id) => id !== exclude);
    return pick(pool.length ? pool : ROAMER_IDS);
  }
  function onRoamerKilled(e) {
    if (!roamer || e !== roamer) return;
    stats.roamerKills++;
    rs.last = roamerId; rs.active = null; rs.respawnAt = now() + ROAMER_RESPAWN_MS;
    saveR();
    try { bus.emit('rare:killed', { id: roamerId, respawnAt: rs.respawnAt }); } catch (err) {}
  }
  owCombat.on('death', (d) => { if (d && d.enemy && d.enemy.rareRoamer) onRoamerKilled(d.enemy); });

  let corpseT = 0;
  function tickRoamer(dt) {
    if (roamer && !roamer.alive) {
      corpseT += dt;
      if (corpseT > 6) { despawnRoamer(); corpseT = 0; }
    }
    if (!rs.active && rs.respawnAt && now() >= rs.respawnAt) {
      rs.active = chooseNext(rs.last); rs.respawnAt = null; saveR();
    }
    // enforce cap: exactly the saved active roamer, never more than one
    const live = owCombat.enemies.filter((e) => e.rareRoamer);
    if (live.length > ROAMER_CAP) for (const e of live) if (e !== roamer || !rs.active) owCombat.removeDynamicEnemy(e.id);
    if (rs.active && (!roamer || roamerId !== rs.active)) { if (!roamer || roamer.alive) spawnRoamer(rs.active); }
    if (!rs.active && roamer && roamer.alive) despawnRoamer();
  }

  // ---------- proximity alert ----------
  let alertEl = null, alertT = 0, alertShownFor = null;
  if (typeof document !== 'undefined') {
    const s = document.createElement('style'); s.id = 'roamerCacheCss';
    s.textContent = [
      '.owfp .rareTag{display:inline-block;margin-right:5px;padding:0 5px;border-radius:4px;font-size:9px;font-weight:900;letter-spacing:.1em;color:#3a2604;background:linear-gradient(#ffe08a,#e0a93a);border:1px solid #fff1bf;text-shadow:none;vertical-align:1px}',
      '.owfp.rare .n{color:#ffe6a0}',
      '#rareAlert{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--sab, 0px) + 272px);z-index:15;display:none;padding:6px 14px;border-radius:16px;border:1px solid rgba(240,200,100,.85);background:rgba(30,22,8,.82);color:#ffe39a;font:700 12px/1.2 -apple-system,sans-serif;letter-spacing:.04em;text-shadow:0 1px 2px #000;box-shadow:0 0 14px rgba(240,200,100,.35);pointer-events:none;transition:opacity .4s}',
      '#cacheAct{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--sab, 0px) + 206px);z-index:16;display:none;min-width:150px;padding:11px 20px;border-radius:24px;border:1.5px solid rgba(232,196,110,.9);background:linear-gradient(rgba(46,36,18,.94),rgba(18,14,8,.96));color:#f6e7c1;font:700 13px/1.1 -apple-system,sans-serif;letter-spacing:.06em;text-shadow:0 1px 2px #000;box-shadow:0 4px 18px #000,0 0 14px rgba(232,196,110,.25);touch-action:manipulation}',
      '#cacheAct small{display:block;margin-top:4px;font-size:9px;font-weight:600;letter-spacing:.12em;color:#cdbf9c;text-transform:uppercase}',
    ].join('\n');
    document.head.appendChild(s);
    alertEl = document.createElement('div'); alertEl.id = 'rareAlert'; alertEl.textContent = 'A rare presence stalks nearby...';
    document.body.appendChild(alertEl);
  }
  function chime(notes) {
    try {
      const ctx = music && music.ctx; if (!ctx) return;
      const t0 = ctx.currentTime;
      notes.forEach((f, i) => {
        const o = ctx.createOscillator(), gn = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        const t = t0 + i * 0.1;
        gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.06, t + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
        o.connect(gn); gn.connect(ctx.destination); o.start(t); o.stop(t + 0.65);
      });
    } catch (e) {}
  }
  let alertVisible = false;
  function tickAlert(dt) {
    let near = false, d = Infinity;
    if (roamer && roamer.alive && player.alive) { d = Math.hypot(roamer.x - player.x, roamer.z - player.z); near = d <= ROAMER_ALERT_RADIUS; }
    if (near && alertShownFor !== roamer) { alertShownFor = roamer; alertT = 5.0; stats.alerts++; chime([523.25, 783.99]); }
    if (!near) { if (d > ROAMER_ALERT_RADIUS + 12) alertShownFor = null; alertT = 0; }
    if (alertT > 0) alertT -= dt;
    const show = near;   // stays while the rare roamer is within ~58 m
    if (alertEl && show !== alertVisible) { alertVisible = show; alertEl.style.display = show ? 'block' : 'none'; }
  }

  // ---------- hidden caches ----------
  const cacheObjs = new Map(); // idx -> { group, prop, glint, chimed }
  function placeholderCache() {
    const g = new THREE.Group();
    const wood = gfx.lambert(0x5a4632), iron = gfx.lambert(0x3c3a36), lid = gfx.lambert(0x6a543c);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.46, 0.6), wood); box.position.y = 0.23; g.add(box);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.16, 0.64), lid); top.position.y = 0.53; g.add(top);
    for (const sx of [-0.3, 0.3]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.64, 0.66), iron); band.position.set(sx, 0.32, 0); g.add(band); }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.05), gfx.lambert(0xb8923e)); lock.position.set(0, 0.4, 0.33); g.add(lock);
    return g;
  }
  function buildCache(idx) {
    const sp = spots[idx];
    const group = new THREE.Group(); group.name = 'cache_' + sp.id; group.position.set(sp.x, gy(sp.x, sp.z), sp.z);
    const fn = cacheRenderers.get(sp.id) || cacheRenderers.get('cache');
    let prop = null;
    if (fn) { try { prop = fn({ THREE, gfx, def: sp, kind: 'cache' }); } catch (e) { console.warn('[caches] custom renderer failed', e); } }
    if (!prop) prop = placeholderCache();
    group.add(prop);
    const glintMat = gfx.basic(0xffe08a, { transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending });
    const glint = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glintMat); glint.position.y = 0.95; glint.visible = false; group.add(glint);
    const ringMat = gfx.basic(0xffd878, { transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 28).rotateX(-Math.PI / 2), ringMat); ring.position.y = 0.05; ring.visible = false; group.add(ring);
    root.add(group);
    return { group, prop, glint, glintMat, ring, ringMat, chimed: false, idx };
  }
  function syncCaches() {
    for (const [idx, c] of cacheObjs) if (!cs.active.includes(idx)) { root.remove(c.group); cacheObjs.delete(idx); }
    for (const idx of cs.active) if (!cacheObjs.has(idx)) cacheObjs.set(idx, buildCache(idx));
  }
  function rebuildCaches() { for (const c of cacheObjs.values()) root.remove(c.group); cacheObjs.clear(); syncCaches(); }
  function refillCaches() {
    let changed = false;
    for (let i = cs.pending.length - 1; i >= 0; i--) {
      const p = cs.pending[i];
      if (now() < p.at) continue;
      if (cs.active.length >= CACHE_CAP) { cs.pending.splice(i, 1); changed = true; continue; }
      const busy = new Set([...cs.active, ...cs.pending.filter((q) => q !== p).map((q) => q.from)]);
      let pool = spots.map((_, k) => k).filter((k) => !busy.has(k) && k !== p.from);
      if (!pool.length) pool = spots.map((_, k) => k).filter((k) => !cs.active.includes(k));
      if (pool.length && cs.active.length < CACHE_CAP) cs.active.push(pick(pool));
      cs.pending.splice(i, 1); changed = true;
    }
    // fresh/corrupt saves: top up only if nothing is pending
    while (cs.active.length + cs.pending.length < CACHE_CAP) {
      const pool = spots.map((_, k) => k).filter((k) => !cs.active.includes(k));
      if (!pool.length) break;
      cs.active.push(pick(pool)); changed = true;
    }
    if (cs.active.length > CACHE_CAP) { cs.active.length = CACHE_CAP; changed = true; }
    if (changed) { saveC(); syncCaches(); }
  }

  let prompt = null;
  if (typeof document !== 'undefined') {
    prompt = document.createElement('button'); prompt.id = 'cacheAct'; prompt.type = 'button';
    document.body.appendChild(prompt);
    const stop = (e) => e.stopPropagation();
    prompt.addEventListener('pointerdown', stop);
    prompt.addEventListener('pointerup', (e) => { stop(e); e.preventDefault(); openNearest(); });
    prompt.addEventListener('click', stop);
  }
  function nearestCache(maxD) {
    let best = null, bd = maxD;
    for (const idx of cs.active) { const sp = spots[idx]; const d = Math.hypot(player.x - sp.x, player.z - sp.z); if (d <= bd) { bd = d; best = idx; } }
    return best;
  }
  function grantGear(id, label) {
    if (rpg.owns(id)) return null;
    const where = rpg.giveGear ? rpg.giveGear(id) : (rpg.addItem(id, 1), 'bag');
    const it = rpg.getItem(id), pk = getItemPerk(id);
    return label + ': ' + (it ? it.name : id) + (pk ? ' — ' + pk.title : '') + (where === 'equipped' ? ' (equipped)' : '');
  }
  function openCache(idx) {
    if (!cs.active.includes(idx)) return { ok: false, reason: 'inactive' };
    if (!player.alive) return { ok: false, reason: 'downed' };
    const sp = spots[idx];
    cs.active = cs.active.filter((i) => i !== idx);
    cs.pending.push({ at: now() + CACHE_RESPAWN_MS, from: idx });
    saveC(); syncCaches();
    stats.cachesLooted++;
    const base = 180 + Math.floor(Math.random() * 140);
    const copper = rpg.addLootCoin ? rpg.addLootCoin(base) : (rpg.addCoin(base), base);
    const xp = 140;
    rpg.addXp(xp);
    const got = [];
    const nSalve = 1 + (Math.random() < 0.5 ? 1 : 0);
    if (rpg.addItem('salve', nSalve) > 0) got.push(nSalve + 'x Sedge Balm');
    if (Math.random() < 0.5 && rpg.addItem('broth', 1) > 0) got.push('Salted Rations');
    const gear = grantGear(CACHE_DROP, 'Rare find');
    chime([880, 1174.66, 1567.98]);
    const msg = 'Opened ' + sp.name + ' cache · ' + formatCoin(copper) + ' · +' + xp + ' XP' + (got.length ? ' · ' + got.join(', ') : '') + (gear ? ' · ' + gear : '');
    toast(msg);
    try { bus.emit('cache:opened', { id: sp.id, idx, copper, xp }); } catch (e) {}
    return { ok: true, id: sp.id, copper, xp, supplies: got, gear };
  }
  function openNearest() { const i = nearestCache(CACHE_OPEN_RADIUS + 0.6); if (i == null) return { ok: false, reason: 'none' }; return openCache(i); }

  let tAnim = 0;
  function tickCaches(dt) {
    tAnim += dt;
    refillCaches();
    for (const [idx, c] of cacheObjs) {
      const sp = spots[idx];
      const d = Math.hypot(player.x - sp.x, player.z - sp.z);
      const hint = player.alive && d <= CACHE_GLINT_RADIUS;
      c.glint.visible = hint; c.ring.visible = hint;
      if (hint) {
        const pulse = 0.5 + 0.5 * Math.sin(tAnim * 5 + idx);
        c.glintMat.opacity = 0.35 + 0.6 * pulse;
        c.ringMat.opacity = 0.12 + 0.3 * pulse;
        c.glint.position.y = 0.95 + Math.sin(tAnim * 3 + idx) * 0.12;
        c.glint.rotation.y = tAnim * 2.2;
        const s = 0.8 + 0.5 * pulse; c.glint.scale.setScalar(s);
        if (!c.chimed) { c.chimed = true; stats.glints++; chime([1318.5, 1760]); }
      } else if (d > CACHE_GLINT_RADIUS + 4) c.chimed = false;
    }
    if (prompt) {
      const shrineBusy = (() => { const el = document.getElementById('shrineAct'); return el && el.style.display !== 'none'; })();
      const i = player.alive && !shrineBusy ? nearestCache(CACHE_OPEN_RADIUS) : null;
      if (i == null) { if (prompt.style.display !== 'none') prompt.style.display = 'none'; }
      else {
        prompt.style.display = 'block';
        const html = 'Open Cache<small>' + spots[i].name + ' · hidden stash</small>';
        if (prompt.innerHTML !== html) prompt.innerHTML = html;
      }
    }
  }

  // ---------- gear perk: loot copper bonuses (Hoarder Gleam +20%, Lucky Find +15%) ----------
  if (rpg && typeof rpg.addLootCoin === 'function' && !rpg.__rareLootWrapped) {
    const orig = rpg.addLootCoin.bind(rpg);
    rpg.addLootCoin = (copper) => {
      const credited = orig(copper);
      const eq = rpg.getEquipment ? Object.values(rpg.getEquipment() || {}) : [];
      let mul = 1;
      if (eq.includes('giltback_lantern')) mul += 0.20;
      if (eq.includes('wayfarer_cinch')) mul += 0.15;
      if (mul === 1 || !(credited > 0)) return credited;
      const total = Math.round(credited * mul);
      rpg.addCoin(total - credited);
      return total;
    };
    rpg.__rareLootWrapped = true;
  }

  // initial spawn
  if (rs.active && !rs.respawnAt) spawnRoamer(rs.active);
  else if (!rs.active && rs.respawnAt && now() >= rs.respawnAt) { rs.active = chooseNext(rs.last); rs.respawnAt = null; saveR(); spawnRoamer(rs.active); }
  saveR();
  refillCaches(); syncCaches(); saveC();

  function update(dt) {
    tickRoamer(dt);
    tickAlert(dt);
    tickCaches(dt);
  }

  const api = {
    update,
    refreshRoamerRenderer, rebuildCaches,
    registerRoamerRenderer, registerCacheRenderer,
    activeRoamer: () => (roamer && roamer.alive ? { id: roamerId, name: roamer.name, level: roamer.level, hp: Math.round(roamer.hp), maxHp: roamer.maxHp, x: +roamer.x.toFixed(1), z: +roamer.z.toFixed(1), state: roamer.state, chan: roamer.chan ? roamer.chan.name : null, patrolIndex: roamer.rarePi, alive: roamer.alive } : null),
    activeRoamerCount: () => owCombat.enemies.filter((e) => e.rareRoamer && e.alive).length,
    roamerEntity: () => roamer,
    activeCaches: () => cs.active.map((i) => ({ idx: i, id: spots[i].id, name: spots[i].name, x: +spots[i].x.toFixed(1), z: +spots[i].z.toFixed(1), y: +gy(spots[i].x, spots[i].z).toFixed(2), moved: +spots[i].moved.toFixed(1), unchecked: !!spots[i].unchecked })),
    timers: () => ({ roamerRespawnIn: rs.respawnAt ? Math.max(0, Math.round((rs.respawnAt - now()) / 1000)) : 0, cacheRespawnsIn: cs.pending.map((p) => Math.max(0, Math.round((p.at - now()) / 1000))), savedRoamer: Object.assign({}, rs), savedCaches: JSON.parse(JSON.stringify(cs)) }),
    routes: () => JSON.parse(JSON.stringify(routes)),
    spots: () => spots.map((s) => ({ id: s.id, name: s.name, x: +s.x.toFixed(1), z: +s.z.toFixed(1), y: +gy(s.x, s.z).toFixed(2), moved: +s.moved.toFixed(1), unchecked: !!s.unchecked, slope: +slope(s.x, s.z).toFixed(2) })),
    alertVisible: () => alertVisible,
    alertText: () => (alertEl && alertVisible ? alertEl.textContent : null),
    promptText: () => (prompt && prompt.style.display !== 'none' ? prompt.textContent : null),
    glintsVisible: () => [...cacheObjs.values()].filter((c) => c.glint.visible).map((c) => spots[c.idx].id),
    openNearest, openCache,
    stats: () => Object.assign({}, stats),
    // testing only
    forceSpawnRoamer(id) { if (!ROAMER_DEFS[id]) return false; rs.active = id; rs.respawnAt = null; saveR(); spawnRoamer(id, true); corpseT = 0; return true; },
    forceSpawnCache(idx) { idx = +idx; if (!spots[idx]) return false; if (!cs.active.includes(idx)) { if (cs.active.length >= CACHE_CAP) cs.active.shift(); cs.active.push(idx); } cs.pending = []; saveC(); syncCaches(); return true; },
    debugExpireTimers() { if (rs.respawnAt) rs.respawnAt = now() - 1; for (const p of cs.pending) p.at = now() - 1; saveR(); },
    debugDamageRoamer(amount) { const e = roamer; if (!e || !e.alive) return null; e.takeHit(amount, player.x, player.z, 0); return { hp: e.hp, alive: e.alive }; },
  };
  liveInstances.add(api);
  return api;
}
