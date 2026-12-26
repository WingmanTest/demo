import { bus } from 'sh/events';
import { rng } from 'sh/util';
import { ironAudio } from './ironAudio.js?v=2';
import { impactInk } from './impactInk.js?v=3folk';

// Match the presentation contact times in burden15 without delaying gameplay events.
const contact = {
  w_sword: 0.126,
  w_hammer: 0.187,
  c_burden_brace: 0.126,
  c_burden_slam: 0.219,
  u_burden: 0.405,
};
// Only use the projectile sequence for a single cast, even on multi-hit or area attacks.
function magic(id) {
  if (id === 'w_puppets') return 'ember';
  if (id === 'w_tenet' || id === 'w_seam' || /^(c|u)_(bonded|siphon|remnant)(_|$)/.test(id)) return 'drain';
  if (/^(c|u)_resonant(_|$)/.test(id)) return 'surge';
  if (/^(c|u)_keeper(_|$)/.test(id) || id === 'c_burden_share') return 'ward';
  return null;
}
const timing = id => contact[id] ?? (magic(id) ? .32 : 0);
export function combatFeedback({ gfx, level, player: p, skills, music, foes, isOpenWorld }, qs) {
  const random = rng(0x529cad);
  const audio = ironAudio(music, qs);
  const ink = impactInk(gfx, level, random, qs.get('blood') !== '0');
  const flinches = new Map(),
    windups = new Set(),
    next = new Map();
  const lastHit = new WeakMap(),
    pending = [];
  let time = 0,
    tp = p.tpN,
    side = 1,
    failed = false;
  const distance = (e) => Math.hypot(e.x - p.x, e.z - p.z);
  const variance = () => 0.935 + random() * 0.13;
  function sound(name, gain, rate = 1, e = p, channel = name, gap = 0.061) {
    if (time < (next.get(channel) || 0)) return;
    const dx = e.x - p.x,
      dz = e.z - p.z,
      d = Math.hypot(dx, dz);
    if (d > 13) return;
    const view = gfx.camera.matrixWorld.elements;
    const pan = Math.min(0.64, Math.max(-0.64, (dx * view[0] + dz * view[2]) * 0.164));
    const level = gain * Math.min(1, (13 - d) / 10);
    if (audio.play(name, level, rate * variance(), pan)) next.set(channel, time + gap);
  }
  function later(delay, fn) {
    if (!delay) fn();
    else if (pending.length < 36) pending.push({ due: time + delay, fn });
  }
  function reset() {
    for (const [node, f] of flinches) node.rotation.set(f.x, f.y, f.z);
    flinches.clear();
    pending.length = 0;
    windups.clear();
    ink.clear();
    next.clear();
    tp = p.tpN;
  }
  function stop(err) {
    failed = true;
    console.warn('[combat feedback] disabled', err);
    reset();
  }
  function on(name, fn) {
    bus.on(name, (d) => {
      if (failed) return;
      try {
        if (tp !== p.tpN) reset();
        fn(d);
      } catch (err) {
        stop(err);
      }
    });
  }
  function impact(e, crit, skill, swingSide, finisher) {
    if (distance(e) > 12) return;
    const boss = e.kind === 'boss'||e.boss||e.miniBoss,
      animal = e.owEnemy;
    const armored=e.boss||e.kind==='mini_skarn'||e.rareId==='barrowhand'||e.rareId==='giltback'||e.bossCairn;
    const beast=animal&&!armored&&e.kind!=='mini_veyl';
    const power = (crit ? 1.29 : finisher ? 1.17 : 1) * (skill ? 0.83 : 1);
    const yaw = Math.atan2(e.x - p.x, e.z - p.z),
      r = e.radius * (animal ? 1.13 : 0.82);
    ink.hit(
      e.x - r * Math.sin(yaw),
      e.z - r * Math.cos(yaw),
      e.height * (animal ? 0.65 : 0.59),
      yaw,
      power,
      !!armored,
      swingSide,
    );
    // Existing bone animation stays in control of windup, stagger and death.
    // Add a short, directional twist on the visual group only.
    const node = animal ? e.rend?.object : e.costume?.group;
    if (node && e.alive && !e.rend?.placeholder && !e.rend?.articulated) {
      const f = flinches.get(node) || { x: node.rotation.x, y: node.rotation.y, z: node.rotation.z };
      f.start = time;
      f.side = swingSide;
      f.strength = power * (boss ? 0.34 : animal ? 0.77 : 1) * (e.windup > 0 ? 0.35 : 1);
      flinches.set(node, f);
    }
    const blunt = !skill && (!isOpenWorld || skills?.getWeaponType?.() === 'hammer');
    const cue = crit || finisher ? 'crush' : blunt ? 'blunt' : 'strike';
    sound(cue, skill ? 0.32 : 0.64, boss ? 0.83 : 1, e, 'body');
    if (crit && !blunt && !skill) sound('edge', 0.29, 0.91, e, 'cut');
    // Let the death event win over a pain sound on lethal contact.
    later(0.041, () => {
      if (!e.alive) return;
      sound(
        beast ? 'snarl' : 'pain',
        animal ? 0.26 : 0.19,
        boss ? 0.64 : e.kind === 'brush_prowler' ? 0.81 : 1.04,
        e,
        'hurt',
        0.34,
      );
    });
  }
  on('swing', ({ idx }) => {
    side = idx === 1 ? -1 : 1;
    sound('swing' + idx, idx === 2 ? 0.45 : 0.36);
  });
  on('dodge', () => sound('roll', 0.28));
  on('foeHit', ({ foe: e }) => {
    // Predicted impact and the replicated flash can refer to the same swing.
    if (time - (lastHit.get(e) ?? -1) < 0.16) return;
    lastHit.set(e, time);
    impact(e, false, null, side, p.atk.active && p.atk.idx === 2);
  });
  function hit({ enemy, amount, isCrit, source, skillId }) {
    if (amount <= 0 || (source !== 'basic' && source !== 'skill')) return;
    const dir = source === 'skill' ? 1 : side;
    const heavy = source === 'basic' ? p.atk.idx === 2 : skillId !== 'w_sword';
    const delay = timing(skillId);
    later(delay, () => impact(enemy, isCrit, skillId, dir, heavy));
    // Damage has already resolved when the event fires, even for a long windup.
    if (enemy.hp <= 0) death(enemy, delay + 0.055);
  }
  on('owCombat:hit', hit);
  on('owCombat:localContact', hit);
  function death(e, delay) {
    later(delay, () =>
      sound(e.owEnemy&&!e.boss&&!e.bossCairn&&!['mini_skarn','mini_veyl','rare_barrowhand'].includes(e.kind) ? 'beastFall' : 'fall', 0.32, e.kind === 'boss' ? 0.73 : 0.93, e, 'death', 0.22),
    );
  }
  on('foeDied', ({ foe }) => death(foe, 0.053));
  on('owCombat:death', ({ enemy, source }) => {
    if (['dot', 'net', 'remote'].includes(source)) death(enemy, 0.055);
  });
  on('playerHit', ({ dmg }) => {
    if (dmg <= 0) return;
    sound('plate', 0.55, 0.88);
    ink.hit(p.x, p.z, 1.21, p.yaw, 0.91, true, -1);
  });
  on('owCombat:shieldHit', ({ enemy, remaining }) => {
    sound('parry', remaining > 0 ? 0.29 : 0.49, 1, enemy);
    if (remaining <= 0)
      ink.hit(p.x + 0.55 * Math.sin(p.yaw), p.z + 0.55 * Math.cos(p.yaw), 1.1, p.yaw, 1.18, true, 1, true);
  });
  if (!isOpenWorld) on('skillUsed', () => sound('swing1', 0.26, 1.08));
  on('owCombat:skillCast', ({ skillId: id, target }) => {
    const fx = magic(id);
    if (fx) {
      sound('cast', .35);
      if (target) later(.115, () => sound('bolt', .33, 1, target));
      later(timing(id), () => sound(target ? fx : 'ward', .55, 1, target || p, 'magic'));
      return;
    }
    const ultimate = id === 'u_burden',
      brace = id === 'c_burden_brace',
      sword = id === 'w_sword';
    sound(ultimate ? 'draw' : sword ? 'swing1' : brace ? 'roll' : 'swing2', brace ? 0.19 : 0.37);
    later(contact[id], () => {
      if (brace) sound('parry', 0.37, 0.81);
      else if (ultimate) sound('rupture', 0.68, 0.9);
      else if (sword) sound('edge', 0.44, 1.04, target || p);
      else if (id === 'w_hammer') sound('hammer', 0.58, 0.88, target || p);
      else if (id === 'c_burden_slam') sound('quake', 0.61);
    });
  });
  function update(dt) {
    if (failed) return;
    try {
      time += dt;
      if (tp !== p.tpN) reset();
      for (let i = pending.length - 1; i >= 0; i--) {
        if (pending[i].due <= time) pending.splice(i, 1)[0].fn();
      }
      for (const e of foes.list) {
        const left = e.owEnemy ? e.windup : e.state === 'windup' && e.cur ? e.cur.def.windup - e.st : 0;
        if (!(left > 0) || !e.alive) {
          windups.delete(e);
          continue;
        }
        if (left > 0.158 || windups.has(e) || distance(e) > 12) continue;
        windups.add(e);
        const boss = e.kind === 'boss';
        sound(
          e.owEnemy ? 'snarl' : 'swing0',
          boss ? 0.45 : 0.24,
          boss ? 0.69 : e.owEnemy ? 0.86 : 1.1,
          e,
          'incoming',
          0.13,
        );
        if (boss && e.cur.name === 'slam')
          later(left, () => {
            if (e.state === 'recover') sound('quake', 0.51, 0.83, e);
          });
      }
      for (const [node, f] of flinches) {
        const u = Math.min(1, (time - f.start + 0.014) / 0.303);
        const k = f.strength * Math.sin(6.3 * u) * (1 - u) ** 2;
        node.rotation.set(f.x - 0.135 * k, f.y + f.side * 0.31 * k, f.z + f.side * 0.115 * k);
        if (u >= 1) flinches.delete(node);
      }
      ink.update(dt);
    } catch (err) {
      stop(err);
    }
  }
  return { audio, update };
}
