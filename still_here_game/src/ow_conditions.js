// Still Here Zone 1 Combat Conditions & Arena Hazards (open world only).
// Pure gameplay / combat math + lightweight placeholder telegraphs with clean hooks
// (registerHazardRenderer) so Astra can swap in Phase 15 VFX/models without touching combat logic.
import * as THREE from 'three';
import { bus } from 'sh/events';

export const CONDITION_META = {
  bleed:        { id: 'bleed',        label: 'BLEED',        color: '#e85d5d', bg: 'rgba(130,24,24,.88)' },
  slow:         { id: 'slow',         label: 'SLOW',         color: '#88d4ff', bg: 'rgba(24,68,108,.88)' },
  staggered:    { id: 'staggered',    label: 'STAGGERED',    color: '#ffd966', bg: 'rgba(116,84,18,.92)' },
  enraged:      { id: 'enraged',      label: 'ENRAGED',      color: '#ff7b47', bg: 'rgba(138,38,14,.92)' },
  invulnerable: { id: 'invulnerable', label: 'INVULNERABLE', color: '#fff2b2', bg: 'rgba(126,102,38,.92)' },
  bonded:       { id: 'bonded',       label: 'BONDED',       color: '#d9a6ff', bg: 'rgba(78,36,112,.90)' },
};

const INTERRUPT_SKILL_IDS = new Set([
  'w_hammer', 'wv_hammer_quake', 'wv_tenet_palm',
  'c_burden_heave', 'c_burden_slam',
  'c_resonant_shock', 'c_pursuer_snare',
]);

export function isInterruptSkill(skillOrId) {
  if (!skillOrId) return false;
  if (typeof skillOrId === 'string') return INTERRUPT_SKILL_IDS.has(skillOrId);
  if (INTERRUPT_SKILL_IDS.has(skillOrId.id)) return true;
  if (Array.isArray(skillOrId.effects) && skillOrId.effects.some((e) => e && (e.id === 'stagger' || e.id === 'hamstring'))) return true;
  return (skillOrId.powerMult || 0) >= 1.7;
}

export function createConditionSystem({ player, rpg, skills, fct, gearPerks: initialGearPerks = null }) {
  let gearPerksRef = initialGearPerks;
  const map = new Map(); // entityId -> Map<condId, { id, rem, dur, power, tickT, source }>
  const getBag = (id) => {
    let b = map.get(id);
    if (!b) { b = new Map(); map.set(id, b); }
    return b;
  };

  // Player condition strip inside #tl (stays visible during boss_focus.js)
  let playerBar = null;
  if (typeof document !== 'undefined') {
    if (!document.getElementById('owCondCss')) {
      const s = document.createElement('style');
      s.id = 'owCondCss';
      s.textContent = [
        '#shPlayerConds{position:absolute;left:104px;top:calc(100% + 16px);width:276px;display:flex;flex-wrap:wrap;gap:4px;pointer-events:none;min-height:14px}',
        '.shCondBadge{display:inline-flex;align-items:center;gap:3px;padding:1px 6px;border-radius:5px;font-size:9px;font-weight:700;letter-spacing:.06em;border:1px solid rgba(255,255,255,.28);text-shadow:0 1px 2px #000;box-shadow:0 1px 4px rgba(0,0,0,.5)}',
        '.owCondRow{display:inline-flex;flex-wrap:wrap;justify-content:center;gap:3px;margin-top:2px}',
        '.owCondTag{display:inline-block;padding:1px 5px;border-radius:4px;font-size:8.5px;font-weight:700;letter-spacing:.06em;border:1px solid rgba(255,255,255,.24);text-shadow:0 1px 2px #000}',
        '.owCastWrap{display:none;width:100%;height:7px;margin-top:3px;border-radius:4px;background:rgba(0,0,0,.72);border:1px solid rgba(255,196,92,.7);overflow:hidden}',
        '.owCastWrap.intr{border-color:#ffcf5a;box-shadow:0 0 8px rgba(255,204,84,.5)}',
        '.owCastWrap i{display:block;height:100%;width:0%;background:linear-gradient(90deg,#d97b24,#ffd966)}',
        '.owfp .castbar{display:none;width:62px;height:4px;margin:2px auto 0;border-radius:2px;background:rgba(0,0,0,.75);border:1px solid rgba(255,204,84,.8);overflow:hidden}',
        '.owfp .castbar i{display:block;height:100%;width:0%;background:linear-gradient(90deg,#e07f24,#ffe169)}',
        '.owfp .castlbl{display:none;font-size:8.5px;font-weight:700;letter-spacing:.05em;color:#ffd978;margin-top:1px}',
      ].join('\n');
      document.head.appendChild(s);
    }
    const tl = document.getElementById('tl');
    if (tl && !document.getElementById('shPlayerConds')) {
      playerBar = document.createElement('div');
      playerBar.id = 'shPlayerConds';
      tl.appendChild(playerBar);
    } else {
      playerBar = document.getElementById('shPlayerConds');
    }
  }

  function apply(entityId, condId, duration, opts = {}) {
    if (!entityId || !CONDITION_META[condId]) return null;
    const bag = getBag(entityId);
    const cur = bag.get(condId);
    const durMul = gearPerksRef && typeof gearPerksRef.conditionDurationMul === 'function' ? gearPerksRef.conditionDurationMul(entityId, condId) : 1;
    const scaledDur = Math.max(0.1, (duration || 3) * durMul);
    const entry = {
      id: condId,
      dur: scaledDur,
      rem: scaledDur,
      power: opts.power != null ? opts.power : (cur ? cur.power : 0),
      tickT: cur ? cur.tickT : (opts.tickInterval || 1.5),
      tickInterval: opts.tickInterval || 1.5,
      source: opts.source || null,
      sticky: !!opts.sticky,
    };
    bag.set(condId, entry);
    try { bus.emit('owCond:applied', { entityId, condId, duration: entry.dur, power: entry.power }); } catch (e) {}
    return entry;
  }

  function remove(entityId, condId) {
    const bag = map.get(entityId);
    if (!bag) return false;
    const had = bag.delete(condId);
    if (had) { try { bus.emit('owCond:removed', { entityId, condId }); } catch (e) {} }
    return had;
  }

  function clear(entityId) {
    map.delete(entityId);
  }

  function has(entityId, condId) {
    const bag = map.get(entityId);
    return !!(bag && bag.has(condId));
  }

  function get(entityId, condId) {
    const bag = map.get(entityId);
    return bag ? (bag.get(condId) || null) : null;
  }

  function list(entityId) {
    const bag = map.get(entityId);
    return bag ? [...bag.values()] : [];
  }

  function modsFor(entityId) {
    const bag = map.get(entityId);
    const m = {
      speedMul: 1,
      dmgOutMul: 1,
      dmgInMul: 1,
      atkSpeedMul: 1,
      staggered: false,
      invulnerable: false,
      enraged: false,
      bonded: false,
      slowed: false,
      bleeding: false,
    };
    if (!bag || !bag.size) return m;
    if (bag.has('slow')) { m.speedMul *= 0.6; m.slowed = true; }
    if (bag.has('staggered')) { m.staggered = true; m.dmgInMul *= 1.35; }
    if (bag.has('enraged')) { m.enraged = true; m.dmgOutMul *= 1.25; m.atkSpeedMul *= 1.35; m.speedMul *= 1.2; }
    if (bag.has('bonded')) { m.bonded = true; m.dmgOutMul *= 1.25; m.dmgInMul *= 0.70; }
    if (bag.has('invulnerable')) { m.invulnerable = true; m.dmgInMul = 0; }
    if (bag.has('bleed')) { m.bleeding = true; }
    return m;
  }

  function badgeHtml(entityId) {
    const arr = list(entityId);
    if (!arr.length) return '';
    return arr.map((c) => {
      const meta = CONDITION_META[c.id];
      const sec = c.sticky ? '' : (' ' + Math.ceil(c.rem) + 's');
      return '<span class="owCondTag" style="color:' + meta.color + ';background:' + meta.bg + '">' + meta.label + sec + '</span>';
    }).join('');
  }

  function hurtPlayerBleed(amount) {
    if (!player || !player.alive || amount <= 0) return;
    let dmg = Math.max(1, Math.round(amount));
    if (skills) dmg = skills.absorbDamage('player', dmg).remaining;
    if (dmg <= 0) return;
    const flat = rpg ? (rpg.getStats().defense || 0) : 0;
    const before = player.hp;
    player.takeHit(flat > 0 && !player.god ? dmg + flat : dmg, player.x, player.z, 0);
    const dealt = Math.round(before - player.hp);
    if (dealt > 0 && fct) fct(player.x, 2.05, player.z, '-' + dealt + ' Bleeding', 'taken');
  }

  let uiT = 0;
  function update(dt) {
    for (const [eid, bag] of map.entries()) {
      for (const [cid, c] of bag.entries()) {
        if (!c.sticky) {
          c.rem -= dt;
          if (c.rem <= 0) { bag.delete(cid); continue; }
        }
        if (cid === 'bleed') {
          c.tickT -= dt;
          if (c.tickT <= 0) {
            c.tickT += c.tickInterval;
            if (eid === 'player') hurtPlayerBleed(c.power || 5);
          }
        }
      }
      if (!bag.size) map.delete(eid);
    }
    // Sync player slow multiplier cleanly
    if (player) {
      const pm = modsFor('player');
      player.slowMul = player.alive ? pm.speedMul : 1;
      if (!player.alive) clear('player');
    }
    uiT += dt;
    if (playerBar && uiT >= 0.12) {
      uiT = 0;
      // Condition badges live in their own host so shrine / campfire buff pills (ow_shrines.js) in #shPlayerConds are kept.
      let condHost = playerBar.querySelector('#shPlayerCondList');
      if (!condHost) {
        condHost = document.createElement('span');
        condHost.id = 'shPlayerCondList';
        condHost.style.display = 'contents';
        playerBar.insertBefore(condHost, playerBar.firstChild);
      }
      const arr = list('player');
      if (!arr.length) {
        if (condHost.innerHTML) condHost.innerHTML = '';
      } else {
        condHost.innerHTML = arr.map((c) => {
          const meta = CONDITION_META[c.id];
          return '<span class="shCondBadge" style="color:' + meta.color + ';background:' + meta.bg + '">' + meta.label + ' ' + Math.ceil(c.rem) + 's</span>';
        }).join('');
      }
    }
  }

  return {
    apply, remove, clear, has, get, list, modsFor, badgeHtml, update,
    setGearPerks(gp) { gearPerksRef = gp || null; },
    state: () => {
      const out = {};
      for (const [eid, bag] of map.entries()) {
        out[eid] = [...bag.values()].map((c) => ({ id: c.id, rem: +c.rem.toFixed(1), sticky: !!c.sticky }));
      }
      return out;
    },
  };
}

// ---------- Lightweight Arena Hazards & Combat Telegraphs ----------
// Clean placeholder geometry + registerHazardRenderer(kind, fn) for Astra's Phase 15 VFX swap.
export function createHazardManager({ gfx, level, player, conditions, hurtPlayerFn, fct }) {
  const root = new THREE.Group();
  root.name = 'ow_hazards';
  gfx.scene.add(root);

  const gy = (x, z) => level.terrainY(x, z);
  const customRenderers = new Map();
  const hazards = [];
  const stats = { shockwaves: 0, pools: 0, rollers: 0, timbers: 0, marks: 0, spikes: 0, projectiles: 0 };

  function registerHazardRenderer(kind, fn) {
    if (typeof fn === 'function') customRenderers.set(kind, fn);
    else customRenderers.delete(kind);
    return true;
  }

  function hitPlayer(dmg, sx, sz, label, knock = 0.65, cond = null) {
    if (!player || !player.alive) return false;
    if (player.iframes || player.invuln > 0) {
      if (fct) fct(player.x, 2.0, player.z, 'Dodged', 'miss');
      return false;
    }
    if (hurtPlayerFn) hurtPlayerFn(dmg, sx, sz, label, knock);
    if (cond && conditions) {
      conditions.apply('player', cond.id, cond.dur || 3, { power: cond.power || 0 });
    }
    return true;
  }

  // Visual callbacks are optional and never decide hazard lifetime or damage.
  function spawn(h) {
    hazards.push(h);
    const decorate=customRenderers.get(h.kind);
    if(!decorate)return;
    try { h.draw=decorate(h); }
    catch(err){console.warn('[hazard art]',h.kind,err);}
  }

  function removeHazard(h) {
    const idx = hazards.indexOf(h);
    if (idx >= 0) hazards.splice(idx, 1);
    if (h.group) {
      root.remove(h.group);
      h.group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }
  }

  function clearBySource(sourceId) {
    for (let i = hazards.length - 1; i >= 0; i--) {
      if (hazards[i].sourceId === sourceId) removeHazard(hazards[i]);
    }
  }

  // 1. Expanding dodge-through shockwave ring
  function spawnShockwave({ x, z, maxR = 13, duration = 1.25, dmg = 28, color = 0xff944d, sourceId = '', cond = null }) {
    stats.shockwaves++;
    const g = new THREE.Group();
    const mat = gfx.basic(color, { transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.0, 40).rotateX(-Math.PI / 2), mat);
    g.add(mesh);
    g.position.set(x, gy(x, z) + 0.12, z);
    root.add(g);
    const h = {
      kind: 'shockwave', sourceId, group: g, mesh, mat, x, z, maxR, duration, dmg, cond,
      t: 0, r: 0.8, hitSet: new Set(),
      update(dt) {
        this.t += dt;
        const k = Math.min(1, this.t / this.duration);
        this.r = 0.8 + (this.maxR - 0.8) * k;
        this.mesh.scale.setScalar(this.r);
        this.mat.opacity = 0.82 * (1 - k * 0.65);
        this.group.position.y = gy(this.x, this.z) + 0.12;
        if (player && player.alive && !this.hitSet.has('player')) {
          const d = Math.hypot(player.x - this.x, player.z - this.z);
          if (Math.abs(d - this.r) <= 1.05) {
            this.hitSet.add('player');
            hitPlayer(this.dmg, this.x, this.z, 'shockwave', 0.9, this.cond);
          }
        }
        return this.t < this.duration;
      },
    };
    spawn(h);
    return h;
  }

  // 2. Persistent slow pool (mire / fungal / frost)
  function spawnSlowPool({ x, z, radius = 3.2, duration = 6.5, tickDmg = 6, color = 0x5aa858, sourceId = '' }) {
    stats.pools++;
    const g = new THREE.Group();
    const fillMat = gfx.basic(color, { transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
    const ringMat = gfx.basic(color, { transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
    const fill = new THREE.Mesh(new THREE.CircleGeometry(radius, 28).rotateX(-Math.PI / 2), fillMat);
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.18, radius, 28).rotateX(-Math.PI / 2), ringMat);
    ring.position.y = 0.02;
    g.add(fill, ring);
    g.position.set(x, gy(x, z) + 0.08, z);
    root.add(g);
    const h = {
      kind: 'slow_pool', sourceId, group: g, fillMat, ringMat, x, z, radius, duration, tickDmg,
      t: 0, tickCd: 0.35,
      update(dt) {
        this.t += dt;
        const fade = this.t > this.duration - 1.0 ? Math.max(0, (this.duration - this.t)) : 1;
        this.fillMat.opacity = 0.34 * fade;
        this.ringMat.opacity = 0.72 * fade;
        if (player && player.alive && Math.hypot(player.x - this.x, player.z - this.z) <= this.radius) {
          if (conditions) conditions.apply('player', 'slow', 1.4);
          this.tickCd -= dt;
          if (this.tickCd <= 0 && this.tickDmg > 0) {
            this.tickCd = 1.2;
            hitPlayer(this.tickDmg, this.x, this.z, 'pool', 0, null);
          }
        }
        return this.t < this.duration;
      },
    };
    spawn(h);
    return h;
  }

  // 3. Rolling log/boulder OR uprooted thrown tree/timber
  function spawnLaneProp({ kind = 'roller', appearance = '', x, z, dirX, dirZ, speed = 11.5, length = 16, radius = 1.15, teleDur = 0.65, dmg = 34, color = 0x7b5638, sourceId = '', cond = null }) {
    if (kind === 'timber') stats.timbers++; else stats.rollers++;
    const len = Math.hypot(dirX, dirZ) || 1;
    const ux = dirX / len, uz = dirZ / len;
    const yaw = Math.atan2(ux, uz);
    const g = new THREE.Group();
    // Telegraph lane
    const laneMat = gfx.basic(kind === 'timber' ? 0xff7c38 : 0xe8a84a, { transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.1, length).rotateX(-Math.PI / 2), laneMat);
    lane.position.set(0, 0.08, length * 0.5);
    g.add(lane);
    // Prop mesh (uprooted tree trunk with stub branches OR rolling boulder/log)
    const prop = new THREE.Group();
    const trunkMat = gfx.lambert(color);
    if (kind === 'timber') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 3.6, 8), trunkMat);
      trunk.rotation.z = Math.PI / 2;
      trunk.position.y = 0.95;
      prop.add(trunk);
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.16, 1.4, 6), trunkMat);
      branch.position.set(0.6, 1.35, 0.25);
      branch.rotation.set(0.4, 0, -0.6);
      prop.add(branch);
      const rootBall = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), gfx.lambert(0x4b3828));
      rootBall.position.set(-1.75, 0.95, 0);
      prop.add(rootBall);
    } else {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.62, radius * 2.1, 10), trunkMat);
      cyl.rotation.z = Math.PI / 2;
      cyl.position.y = radius * 0.6;
      prop.add(cyl);
    }
    prop.visible = false;
    g.add(prop);
    g.position.set(x, gy(x, z), z);
    g.rotation.y = yaw;
    root.add(g);

    const h = {
      kind, appearance, sourceId, group: g, lane, laneMat, prop, x, z, ux, uz, speed, length, radius, teleDur, dmg, cond,
      t: 0, dist: 0, hitDone: false,
      update(dt) {
        this.t += dt;
        if (this.t < this.teleDur) {
          this.laneMat.opacity = 0.22 + 0.32 * (this.t / this.teleDur);
          return true;
        }
        this.prop.visible = true;
        this.laneMat.opacity = 0.14;
        this.dist += this.speed * dt;
        const px = this.x + this.ux * this.dist;
        const pz = this.z + this.uz * this.dist;
        this.prop.position.set(0, gy(px, pz) - gy(this.x, this.z), this.dist);
        if (this.kind === 'timber') this.prop.rotation.y += dt * 7.5;
        else this.prop.rotation.x += dt * 7.0;
        if (!this.hitDone && player && player.alive) {
          if (Math.hypot(player.x - px, player.z - pz) <= this.radius + 0.55) {
            this.hitDone = true;
            hitPlayer(this.dmg, px, pz, this.kind, 1.35, this.cond);
          }
        }
        return this.dist < this.length;
      },
    };
    spawn(h);
    return h;
  }

  // 4. Linear spike eruption (Cragstalker crystal spike line)
  function spawnSpikeLine({ x, z, dirX, dirZ, length = 12, width = 2.0, delay = 0.85, dmg = 26, color = 0x76d6ff, sourceId = '', cond = null }) {
    stats.spikes++;
    const len = Math.hypot(dirX, dirZ) || 1;
    const ux = dirX / len, uz = dirZ / len;
    const yaw = Math.atan2(ux, uz);
    const g = new THREE.Group();
    const mat = gfx.basic(color, { transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(width, length).rotateX(-Math.PI / 2), mat);
    lane.position.set(0, 0.08, length * 0.5);
    g.add(lane);
    const spikes = new THREE.Group();
    const smat = gfx.lambert(color, { emissive: color, emissiveIntensity: 0.35 });
    for (let d = 1.5; d <= length - 0.5; d += 1.8) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.65, 5), smat);
      cone.position.set(0, 0.8, d);
      spikes.add(cone);
    }
    spikes.visible = false;
    g.add(spikes);
    g.position.set(x, gy(x, z), z);
    g.rotation.y = yaw;
    root.add(g);

    const h = {
      kind: 'spike_line', sourceId, group: g, mat, spikes, x, z, ux, uz, length, width, delay, dmg, cond,
      t: 0, erupted: false,
      update(dt) {
        this.t += dt;
        if (!this.erupted) {
          this.mat.opacity = 0.24 + 0.42 * Math.min(1, this.t / this.delay);
          if (this.t >= this.delay) {
            this.erupted = true;
            this.spikes.visible = true;
            this.mat.opacity = 0.65;
            if (player && player.alive) {
              const rx = player.x - this.x, rz = player.z - this.z;
              const along = rx * this.ux + rz * this.uz;
              const perp = Math.abs(-rx * this.uz + rz * this.ux);
              if (along >= 0 && along <= this.length + 0.4 && perp <= this.width * 0.5 + 0.45) {
                hitPlayer(this.dmg, this.x, this.z, 'spike_line', 0.85, this.cond);
              }
            }
          }
          return true;
        }
        this.mat.opacity = Math.max(0, 0.65 * (1 - (this.t - this.delay) / 0.55));
        return this.t < this.delay + 0.55;
      },
    };
    spawn(h);
    return h;
  }

  // 5. Ranged projectile bolt
  function spawnProjectile({ x, z, dirX, dirZ, speed = 13, maxDist = 15, radius = 0.65, dmg = 14, color = 0x9de66b, sourceId = '', cond = null }) {
    stats.projectiles++;
    const len = Math.hypot(dirX, dirZ) || 1;
    const ux = dirX / len, uz = dirZ / len;
    const g = new THREE.Group();
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), gfx.basic(color));
    orb.position.y = 1.05;
    g.add(orb);
    g.position.set(x, gy(x, z), z);
    root.add(g);
    const h = {
      kind: 'projectile', sourceId, group: g, x, z, ux, uz, speed, maxDist, radius, dmg, cond,
      dist: 0,
      update(dt) {
        this.dist += this.speed * dt;
        const px = this.x + this.ux * this.dist;
        const pz = this.z + this.uz * this.dist;
        this.group.position.set(px, gy(px, pz), pz);
        if (player && player.alive && Math.hypot(player.x - px, player.z - pz) <= this.radius + 0.4) {
          hitPlayer(this.dmg, px, pz, 'projectile', 0.35, this.cond);
          return false;
        }
        return this.dist < this.maxDist;
      },
    };
    spawn(h);
    return h;
  }

  // 6. Co-op Stack or Spread Mark
  function spawnMark({ kind = 'spread', target, radius = 3.4, delay = 2.3, dmg = 38, sourceId = '', playersFn = null, onDetonate = null }) {
    stats.marks++;
    const isStack = kind === 'stack';
    const col = isStack ? 0x62e894 : 0xff5a4a;
    const g = new THREE.Group();
    const ringMat = gfx.basic(col, { transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
    const fillMat = gfx.basic(col, { transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.22, radius, 36).rotateX(-Math.PI / 2), ringMat);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(radius, 32).rotateX(-Math.PI / 2), fillMat);
    ring.position.y = 0.11;
    fill.position.y = 0.09;
    g.add(fill, ring);
    root.add(g);
    const h = {
      kind: isStack ? 'mark_stack' : 'mark_spread', sourceId, group: g, ring, fill, ringMat, fillMat,
      target, radius, delay, dmg, t: 0,
      update(dt) {
        this.t += dt;
        const tx = this.target ? this.target.x : player.x;
        const tz = this.target ? this.target.z : player.z;
        this.group.position.set(tx, gy(tx, tz), tz);
        const k = Math.min(1, this.t / this.delay);
        this.fill.scale.setScalar(isStack ? (1 - 0.65 * k) : (0.2 + 0.8 * k));
        this.ringMat.opacity = 0.6 + 0.35 * Math.sin(this.t * 14);
        if (this.t >= this.delay) {
          const ps = playersFn ? playersFn().filter((p) => p.alive) : [{ me: true, x: player.x, z: player.z, alive: player.alive }];
          const inside = ps.filter((p) => Math.hypot(p.x - tx, p.z - tz) <= this.radius + 0.35);
          if (isStack) {
            const mult = inside.length >= 2 ? 0.45 : 1.0;
            const splitDmg = Math.max(8, Math.round(this.dmg * mult));
            for (const p of inside) {
              if (p.me) hitPlayer(splitDmg, tx, tz, 'stack_mark', 0.5, null);
              else if (onDetonate) onDetonate(p, splitDmg, tx, tz, 'stack_mark');
            }
          } else {
            for (const p of inside) {
              if (p.me) hitPlayer(this.dmg, tx, tz, 'spread_mark', 0.8, null);
              else if (onDetonate) onDetonate(p, this.dmg, tx, tz, 'spread_mark');
            }
          }
          return false;
        }
        return true;
      },
    };
    spawn(h);
    return h;
  }

  function update(dt) {
    for (let i = hazards.length - 1; i >= 0; i--) {
      const h = hazards[i];
      let keep = false;
      try { keep = h.update(dt); } catch (e) { keep = false; }
      if (!keep) removeHazard(h);
      else if(typeof h.draw==='function'){
        try { h.draw(dt); }
        catch(err){ h.draw=null; console.warn('[hazard art]',h.kind,err); }
      }
    }
  }

  return {
    spawnShockwave, spawnSlowPool, spawnLaneProp, spawnSpikeLine, spawnProjectile, spawnMark,
    clearBySource, registerHazardRenderer, update,
    activeCount: () => hazards.length,
    state: () => ({ active: hazards.length, kinds: hazards.map((h) => h.kind), stats: { ...stats } }),
  };
}
