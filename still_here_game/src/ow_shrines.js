// Still Here Zone 1 wild shrines, field campfires & timed world buffs (open world only).
// Pure gameplay: placement, interaction, timed buffs, and the stat hooks other systems read.
// Placeholder props are lightweight primitives; Astra can swap in Phase 16 environment art through
// registerShrineRenderer(kind, fn) without touching any of the buff logic.
import * as THREE from 'three';
import { bus } from 'sh/events';

export const SHRINE_INTERACT_RADIUS = 3.8;
export const CAMPFIRE_RADIUS = 4.2;
export const SHRINE_COOLDOWN = 60;

// Zone 1 (Vessmoor Hearth & Southern Vessmoor) spots: open ground, away from town buildings, road stops and boss / mini-boss spawns.
export const SHRINE_DEFS = [
  { id: 'ironbloom', kind: 'shrine', name: 'Ironbloom Shrine', x: -520, z: 1380, buff: 'fury',
    buffName: 'Ironbloom Fury', pill: 'FURY', duration: 180, tone: 'gold',
    desc: '+18% Attack damage, +8% Crit chance', color: 0xd8a23a, glow: 0xffc65a },
  { id: 'windward', kind: 'shrine', name: 'Windward Cairn', x: -1060, z: 1440, buff: 'stride',
    buffName: 'Gale Stride', pill: 'STRIDE', duration: 180, tone: 'sky',
    desc: '+18% Move speed, -20% Dodge cooldown', color: 0x8fb4c8, glow: 0xbfe6ff },
  { id: 'mossheart', kind: 'shrine', name: 'Mossheart Stone', x: -790, z: 1030, buff: 'vigor',
    buffName: 'Mossheart Vigor', pill: 'VIGOR', duration: 180, tone: 'emerald',
    desc: '+25 Max HP, 2 HP/s regen, -25% Slow/Bleed duration', color: 0x5f8a4a, glow: 0x8fe08a },
  { id: 'gilded', kind: 'shrine', name: 'Gilded Waystone', x: -330, z: 1040, buff: 'fortune',
    buffName: 'Wayfarer Fortune', pill: 'FORTUNE', duration: 240, tone: 'gold',
    desc: '+25% XP from kills & quests, +25% copper looted', color: 0xc9a04a, glow: 0xffe08a },
  { id: 'millrun_trail', kind: 'campfire', name: 'Millrun Trail Camp', x: -380, z: 1330, color: 0xff8a3a, glow: 0xffb060 },
  { id: 'overlook_watch', kind: 'campfire', name: 'Overlook Watchfire', x: -905, z: 1410, color: 0xff8a3a, glow: 0xffb060 },
  { id: 'falls_ridge', kind: 'campfire', name: 'Falls Ridge Camp', x: -1010, z: 880, color: 0xff8a3a, glow: 0xffb060 },
];

export const HEARTH = { id: 'hearth', buffName: 'Hearth Warmth', pill: 'HEARTH', duration: 300, tone: 'ember', desc: '+15 Max HP, +35% out-of-combat regen' };

// ---------- renderer hook (module-level so Astra can register before or after boot) ----------
const customRenderers = new Map();
const liveInstances = new Set();
export function registerShrineRenderer(kind, fn) {
  if (typeof fn === 'function') customRenderers.set(kind, fn);
  else customRenderers.delete(kind);
  for (const inst of liveInstances) inst.rebuildProps();
  return true;
}

const fmtClock = (sec) => { const s = Math.max(0, Math.ceil(sec)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

export function createShrines({ gfx, level, player, rpg, ui, camera, conditions = null, owCombat = null, owBosses = null, foes = null, music = null, navMap = null }) {
  const root = new THREE.Group();
  root.name = 'ow_shrines';
  gfx.scene.add(root);
  const gy = (x, z) => level.terrainY(x, z);

  // ---------- placement check: nudge off colliders / steep ground, keep clear of bosses ----------
  const bossSpots = [
    { x: -971, z: 967 }, { x: -230, z: 1418 }, { x: -1148, z: 1272 }, { x: -296, z: 1456 },
    { x: -1076, z: 756 }, { x: -260, z: 820 },
  ];
  function blocked(x, z) {
    if (level.walkable && !level.walkable(x, z)) return true;
    for (const c of level.colliders || []) {
      const dx = x - c.x, dz = z - c.z;
      const ext = (c.ext != null ? c.ext : Math.max(c.hx || 0, c.hz || 0)) + 2.2;
      if (Math.abs(dx) <= ext && Math.abs(dz) <= ext) return true;
    }
    return false;
  }
  function slope(x, z) {
    const h = gy(x, z);
    return Math.max(Math.abs(gy(x + 1.5, z) - h), Math.abs(gy(x - 1.5, z) - h), Math.abs(gy(x, z + 1.5) - h), Math.abs(gy(x, z - 1.5) - h)) / 1.5;
  }
  function settle(def) {
    const cands = [[0, 0]];
    for (const r of [3, 6, 9, 12]) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; cands.push([Math.cos(a) * r, Math.sin(a) * r]); }
    for (const [ox, oz] of cands) {
      const x = def.x + ox, z = def.z + oz;
      if (blocked(x, z)) continue;
      if (slope(x, z) > 0.45) continue;
      if (bossSpots.some((b) => Math.hypot(b.x - x, b.z - z) < 30)) continue;
      return { x, z, moved: Math.hypot(ox, oz) };
    }
    return { x: def.x, z: def.z, moved: 0, unchecked: true };
  }

  // ---------- placeholder props ----------
  const lambert = (c, o) => gfx.lambert(c, o);
  function placeholderShrine(def) {
    const g = new THREE.Group();
    const stone = lambert(0x6d6a62), dark = lambert(0x4a4842);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 0.32, 8), dark); base.position.y = 0.16;
    const step = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 0.26, 8), stone); step.position.y = 0.45;
    g.add(base, step);
    if (def.id === 'windward') {
      for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.42 - i * 0.07, 0.5 - i * 0.07, 0.34, 7), i % 2 ? dark : stone); s.position.y = 0.75 + i * 0.34; s.rotation.y = i * 0.5; g.add(s); }
    } else if (def.id === 'mossheart') {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), lambert(0x5d6b4c)); rock.position.y = 1.15; rock.scale.set(1, 1.25, 0.9); g.add(rock);
    } else {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.7, 0.34), stone); slab.position.y = 1.42; g.add(slab);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.44), dark); cap.position.y = 2.32; g.add(cap);
    }
    const glowMat = gfx.basic(def.glow, { transparent: true, opacity: 0.85 });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), glowMat);
    gem.position.y = def.id === 'windward' ? 2.25 : def.id === 'mossheart' ? 1.25 : 1.55;
    if (def.id !== 'mossheart' && def.id !== 'windward') gem.position.z = 0.2;
    g.add(gem);
    const ringMat = gfx.basic(def.glow, { transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.85, 36).rotateX(-Math.PI / 2), ringMat); ring.position.y = 0.06; g.add(ring);
    g.userData.glow = gem; g.userData.glowMat = glowMat; g.userData.ring = ring; g.userData.ringMat = ringMat;
    return g;
  }
  function placeholderCampfire(def) {
    const g = new THREE.Group();
    const stone = lambert(0x5e5a52), wood = lambert(0x4a3322);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), stone); s.position.set(Math.cos(a) * 0.62, 0.12, Math.sin(a) * 0.62); g.add(s); }
    for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.95, 5), wood); l.rotation.z = Math.PI / 2; l.rotation.y = (i / 3) * Math.PI; l.position.y = 0.1 + i * 0.05; g.add(l); }
    const flameMat = gfx.basic(0xffa040, { transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 7), flameMat); flame.position.y = 0.6; g.add(flame);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 6), gfx.basic(0xffe29a, { transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })); core.position.y = 0.48; g.add(core);
    const ringMat = gfx.basic(0xffb060, { transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const ring = new THREE.Mesh(new THREE.RingGeometry(CAMPFIRE_RADIUS - 0.25, CAMPFIRE_RADIUS, 48).rotateX(-Math.PI / 2), ringMat); ring.position.y = 0.05; g.add(ring);
    g.userData.glow = flame; g.userData.glowMat = flameMat; g.userData.ring = ring; g.userData.ringMat = ringMat;
    return g;
  }

  const sites = [];
  function buildProp(site) {
    if (site.prop) { site.group.remove(site.prop); site.prop.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    const fn = customRenderers.get(site.def.id) || customRenderers.get(site.def.kind);
    let prop = null;
    if (fn) { try { prop = fn({ THREE, gfx, def: site.def, kind: site.def.kind }); } catch (e) { console.warn('[shrines] custom renderer failed', e); prop = null; } }
    if (!prop) prop = site.def.kind === 'campfire' ? placeholderCampfire(site.def) : placeholderShrine(site.def);
    site.prop = prop; site.group.add(prop);
  }
  for (const def of SHRINE_DEFS) {
    const p = settle(def);
    const group = new THREE.Group();
    group.name = 'shrine_' + def.id;
    group.position.set(p.x, gy(p.x, p.z), p.z);
    root.add(group);
    const site = { def, id: def.id, kind: def.kind, name: def.name, x: p.x, z: p.z, y: gy(p.x, p.z), moved: p.moved, group, prop: null, cd: 0, pulse: 0, standT: 0, blessed: false };
    buildProp(site);
    sites.push(site);
  }

  // ---------- buffs ----------
  const buffs = new Map(); // buffId -> { id, rem, dur, def }
  const buffDefs = {};
  for (const d of SHRINE_DEFS) if (d.buff) buffDefs[d.buff] = d;
  buffDefs.hearth = HEARTH;
  const has = (id) => buffs.has(id);

  function mods() {
    return {
      dmgMul: has('fury') ? 1.18 : 1,
      critBonus: has('fury') ? 0.08 : 0,
      moveMul: has('stride') ? 1.18 : 1,
      dodgeCdMul: has('stride') ? 0.8 : 1,
      maxHpBonus: (has('vigor') ? 25 : 0) + (has('hearth') ? 15 : 0),
      vigorRegen: has('vigor') ? 2 : 0,
      condDurMul: has('vigor') ? 0.75 : 1,
      oocRegenMul: has('hearth') ? 1.35 : 1,
      xpMul: has('fortune') ? 1.25 : 1,
      lootCopperMul: has('fortune') ? 1.25 : 1,
    };
  }

  function syncRpg() {
    const m = mods();
    if (rpg && typeof rpg.setWorldBuffStats === 'function') rpg.setWorldBuffStats({ maxHp: m.maxHpBonus, critChance: m.critBonus });
    if (rpg && typeof rpg.setRewardMultipliers === 'function') rpg.setRewardMultipliers({ xp: m.xpMul, lootCopper: m.lootCopperMul });
  }
  function syncPlayer() {
    if (!player) return;
    const m = mods();
    player.worldBuffMoveMul = m.moveMul;
    player.worldBuffDodgeMul = m.dodgeCdMul;
    player.worldBuffRegenMul = m.oocRegenMul;
    player.worldBuffDmgMul = m.dmgMul;
  }

  function grant(buffId, sourceName) {
    const d = buffDefs[buffId]; if (!d) return null;
    const refresh = buffs.has(buffId);
    buffs.set(buffId, { id: buffId, rem: d.duration, dur: d.duration });
    syncRpg(); syncPlayer(); renderPills(true);
    try { bus.emit('shrines:buff', { id: buffId, name: d.buffName, duration: d.duration, refresh, source: sourceName || null }); } catch (e) {}
    return { refresh };
  }
  function expire(buffId) {
    buffs.delete(buffId);
    syncRpg(); syncPlayer(); renderPills(true);
    try { bus.emit('shrines:expired', { id: buffId }); } catch (e) {}
  }

  // ---------- condition duration hook (Mossheart Vigor) ----------
  if (conditions && typeof conditions.apply === 'function' && !conditions.__shrineWrapped) {
    const origApply = conditions.apply.bind(conditions);
    conditions.apply = (entityId, condId, duration, opts) => {
      if (entityId === 'player' && (condId === 'slow' || condId === 'bleed') && has('vigor')) duration = (duration || 3) * 0.75;
      return origApply(entityId, condId, duration, opts);
    };
    conditions.__shrineWrapped = true;
  }

  // ---------- UI: prompt + buff pills ----------
  let prompt = null, pillHost = null;
  if (typeof document !== 'undefined') {
    if (!document.getElementById('shrineCss')) {
      const s = document.createElement('style');
      s.id = 'shrineCss';
      s.textContent = [
        '#shrineAct{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--sab, 0px) + 206px);z-index:16;display:none;min-width:150px;padding:11px 20px;border-radius:24px;border:1.5px solid rgba(232,196,110,.9);background:linear-gradient(rgba(46,36,18,.94),rgba(18,14,8,.96));color:#f6e7c1;font:700 13px/1.1 -apple-system,sans-serif;letter-spacing:.06em;text-shadow:0 1px 2px #000;box-shadow:0 4px 18px #000,0 0 14px rgba(232,196,110,.25);touch-action:manipulation}',
        '#shrineAct small{display:block;margin-top:4px;font-size:9px;font-weight:600;letter-spacing:.12em;color:#cdbf9c;text-transform:uppercase}',
        '#shrineAct.cool{opacity:.72;border-color:rgba(180,170,150,.6)}',
        '#shBuffPills{display:contents}',
        '.shBuffBadge{display:inline-flex;align-items:center;gap:3px;padding:1px 6px;border-radius:5px;font-size:9px;font-weight:800;letter-spacing:.06em;border:1px solid rgba(255,236,170,.75);text-shadow:0 1px 2px #000;box-shadow:0 0 6px rgba(255,214,110,.35),0 1px 4px rgba(0,0,0,.5);font-variant-numeric:tabular-nums}',
        '.shBuffBadge.gold{color:#ffe39a;background:linear-gradient(rgba(122,88,18,.94),rgba(78,54,10,.94))}',
        '.shBuffBadge.emerald{color:#b8f5b0;background:linear-gradient(rgba(22,92,46,.94),rgba(12,58,28,.94));border-color:rgba(170,245,170,.7);box-shadow:0 0 6px rgba(120,230,140,.35),0 1px 4px rgba(0,0,0,.5)}',
        '.shBuffBadge.sky{color:#c8ecff;background:linear-gradient(rgba(26,78,112,.94),rgba(14,48,74,.94));border-color:rgba(170,225,255,.7);box-shadow:0 0 6px rgba(130,205,255,.35),0 1px 4px rgba(0,0,0,.5)}',
        '.shBuffBadge.ember{color:#ffd2a0;background:linear-gradient(rgba(128,58,16,.94),rgba(82,34,8,.94));border-color:rgba(255,190,120,.75);box-shadow:0 0 6px rgba(255,150,70,.4),0 1px 4px rgba(0,0,0,.5)}',
      ].join('\n');
      document.head.appendChild(s);
    }
    prompt = document.createElement('button');
    prompt.id = 'shrineAct';
    prompt.type = 'button';
    document.body.appendChild(prompt);
    const stop = (e) => { e.stopPropagation(); };
    prompt.addEventListener('pointerdown', stop);
    prompt.addEventListener('pointerup', (e) => { stop(e); e.preventDefault(); interact(); });
    prompt.addEventListener('click', stop);
  }
  function ensurePillHost() {
    if (pillHost && pillHost.isConnected) return pillHost;
    const bar = document.getElementById('shPlayerConds');
    if (!bar) return null;
    pillHost = document.getElementById('shBuffPills');
    if (!pillHost) { pillHost = document.createElement('span'); pillHost.id = 'shBuffPills'; bar.appendChild(pillHost); }
    return pillHost;
  }
  let pillKey = '';
  function renderPills(force) {
    const host = ensurePillHost();
    if (!host) return;
    const order = ['fury', 'stride', 'vigor', 'fortune', 'hearth'];
    const html = order.filter((id) => buffs.has(id)).map((id) => {
      const b = buffs.get(id), d = buffDefs[id];
      return '<span class="shBuffBadge ' + d.tone + '" data-buff="' + id + '">' + d.pill + ' ' + fmtClock(b.rem) + '</span>';
    }).join('');
    if (force || html !== pillKey) { pillKey = html; host.innerHTML = html; }
  }

  // ---------- audio chime ----------
  function chime(kind) {
    try {
      const ctx = music && music.ctx;
      if (!ctx) return;
      const t0 = ctx.currentTime;
      const notes = kind === 'campfire' ? [392, 523.25] : [659.25, 987.77, 1318.5];
      notes.forEach((f, i) => {
        const o = ctx.createOscillator(), gn = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        const t = t0 + i * 0.09;
        gn.gain.setValueAtTime(0.0001, t);
        gn.gain.exponentialRampToValueAtTime(0.07, t + 0.02);
        gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
        o.connect(gn); gn.connect(ctx.destination);
        o.start(t); o.stop(t + 0.75);
      });
    } catch (e) {}
  }

  const toast = (t) => { if (ui && ui.toast) ui.toast(t); };

  function nearestShrine() {
    let best = null, bd = SHRINE_INTERACT_RADIUS;
    for (const s of sites) {
      if (s.kind !== 'shrine') continue;
      const d = Math.hypot(player.x - s.x, player.z - s.z);
      if (d <= bd) { bd = d; best = s; }
    }
    return best;
  }

  function activate(id) {
    const s = sites.find((x) => x.id === id && x.kind === 'shrine');
    if (!s) return { ok: false, reason: 'missing' };
    if (!player.alive) return { ok: false, reason: 'downed' };
    if (s.cd > 0) { toast(s.name + ' is quiet · blesses again in ' + Math.ceil(s.cd) + 's'); return { ok: false, reason: 'cooldown', cd: s.cd }; }
    const r = grant(s.def.buff, s.name);
    s.cd = SHRINE_COOLDOWN; s.pulse = 1; s.blessed = true;
    chime('shrine');
    const d = s.def;
    toast(d.name + ' · ' + d.buffName + (r && r.refresh ? ' refreshed' : '') + ' (' + fmtClock(d.duration) + ') · ' + d.desc);
    return { ok: true, buff: d.buff, refresh: !!(r && r.refresh) };
  }
  function interact() {
    const s = nearestShrine();
    if (!s) return { ok: false, reason: 'none' };
    return activate(s.id);
  }

  function inCombat() {
    if (!player.alive) return true;
    if (player.sinceHurt < 4) return true;
    if (foes && typeof foes.engaged === 'function' && foes.engaged(player.x, player.z, 11)) return true;
    const bosses = typeof owBosses === 'function' ? owBosses() : owBosses;
    if (Array.isArray(bosses)) for (const bb of bosses) {
      const b = bb && (bb.boss || bb);
      if (!b || !b.alive) continue;
      const fighting = bb.fightOn || bb.inFight || (b.state && b.state !== 'idle' && b.state !== 'dead' && b.awake);
      if (fighting && Math.hypot(b.x - player.x, b.z - player.z) < 40) return true;
    }
    return false;
  }

  // ---------- map markers ----------
  if (navMap && typeof navMap.setShrineSource === 'function') {
    navMap.setShrineSource(() => sites.map((s) => ({ id: s.id, kind: s.kind, name: s.name, x: s.x, z: s.z, buff: s.def.buffName || 'Hearth Warmth' })));
  }

  let clock = 0, uiT = 0, campHealAcc = 0, hearthChimed = false;
  const stats = { activations: 0, campHealed: 0, hearthGrants: 0 };
  function update(dt) {
    clock += dt;
    for (const s of sites) {
      if (s.cd > 0) s.cd = Math.max(0, s.cd - dt);
      if (s.pulse > 0) s.pulse = Math.max(0, s.pulse - dt * 0.8);
      const ud = s.prop && s.prop.userData;
      if (ud && ud.glow) {
        if (s.kind === 'campfire') { const f = 1 + Math.sin(clock * 11 + s.x) * 0.08 + Math.sin(clock * 17) * 0.05; ud.glow.scale.set(f, 1 + (f - 1) * 1.6, f); }
        else { ud.glow.rotation.y += dt * 0.8; ud.glow.position.y += 0; const k = 1 + s.pulse * 1.2; ud.glow.scale.setScalar(k); }
      }
      if (ud && ud.ringMat) ud.ringMat.opacity = (s.kind === 'campfire' ? 0.16 : 0.26) + s.pulse * 0.6 + (s.kind === 'shrine' ? Math.sin(clock * 1.6 + s.z) * 0.06 : 0);
      if (ud && ud.ring && s.pulse > 0) ud.ring.scale.setScalar(1 + (1 - s.pulse) * 1.4);
      else if (ud && ud.ring) ud.ring.scale.setScalar(1);
    }
    // buff timers
    for (const [id, b] of [...buffs.entries()]) {
      b.rem -= dt;
      if (b.rem <= 0) expire(id);
    }
    syncPlayer();
    if (player.alive) {
      // Mossheart Vigor: steady regen, even in combat
      if (has('vigor') && player.hp < player.maxHp) player.hp = Math.min(player.maxHp, player.hp + 2 * dt);
      // Campfires
      let near = null;
      for (const s of sites) if (s.kind === 'campfire' && Math.hypot(player.x - s.x, player.z - s.z) <= CAMPFIRE_RADIUS) { near = s; break; }
      const calm = !inCombat();
      for (const s of sites) if (s.kind === 'campfire' && s !== near) s.standT = 0;
      if (near && calm) {
        if (player.hp < player.maxHp) {
          const before = player.hp;
          player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.15 * dt);
          stats.campHealed += player.hp - before;
        }
        near.standT += dt;
        if (near.standT >= 2) {
          const had = has('hearth');
          const hb = buffs.get('hearth');
          if (!had || hb.rem < HEARTH.duration - 1) {
            grant('hearth', near.name);
            if (!had) { stats.hearthGrants++; chime('campfire'); toast(near.name + ' · Hearth Warmth (5:00) · ' + HEARTH.desc); }
          }
        }
      } else if (near) near.standT = 0;
    }
    // prompt
    if (prompt) {
      const s = player.alive ? nearestShrine() : null;
      if (!s) { if (prompt.style.display !== 'none') prompt.style.display = 'none'; }
      else {
        prompt.style.display = 'block';
        prompt.classList.toggle('cool', s.cd > 0);
        const html = s.cd > 0
          ? s.name + '<small>Blessed · ' + Math.ceil(s.cd) + 's</small>'
          : 'Bless · ' + s.name + '<small>' + s.def.buffName + ' · ' + s.def.desc + '</small>';
        if (prompt.innerHTML !== html) prompt.innerHTML = html;
      }
    }
    uiT += dt;
    if (uiT >= 0.2) { uiT = 0; renderPills(false); }
  }

  const api = {
    update,
    activate, interact,
    grant: (id) => grant(id),
    clearBuffs: () => { for (const id of [...buffs.keys()]) expire(id); },
    hasBuff: has,
    mods,
    sites: () => sites.map((s) => ({ id: s.id, kind: s.kind, name: s.name, x: +s.x.toFixed(1), z: +s.z.toFixed(1), y: +gy(s.x, s.z).toFixed(2), moved: +s.moved.toFixed(1), cd: +s.cd.toFixed(1), standT: +s.standT.toFixed(2), buff: s.def.buff || 'hearth', buffName: s.def.buffName || HEARTH.buffName })),
    buffs: () => [...buffs.values()].map((b) => ({ id: b.id, name: buffDefs[b.id].buffName, pill: buffDefs[b.id].pill, rem: +b.rem.toFixed(1), clock: fmtClock(b.rem) })),
    pills: () => [...document.querySelectorAll('#shPlayerConds .shBuffBadge')].map((e) => e.textContent),
    promptText: () => (prompt && prompt.style.display !== 'none' ? prompt.textContent : null),
    inCombat,
    stats,
    registerShrineRenderer,
    rebuildProps() { for (const s of sites) buildProp(s); },
    teleportTo(id, dist = 2.2) { const s = sites.find((x) => x.id === id); if (!s) return false; player.teleport(s.x + dist, s.z, -Math.PI / 2); return true; },
    defs: SHRINE_DEFS,
  };
  liveInstances.add(api);
  syncRpg(); syncPlayer();
  return api;
}
