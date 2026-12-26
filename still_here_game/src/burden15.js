import * as T from 'three';
import { motion } from './burdenMotion15.js?v=1';
import { inkBatch } from './strikeBatch15.js?v=1';

const { sin, cos, PI } = Math,
  TAU = 2 * PI;
const V = (x, y, z) => new T.Vector3(x, y, z);
const skills15 = {
  w_sword: ['cross', 0.126, 0.54, 0, 0xe5bd8b],
  w_hammer: ['anvil', 0.187, 0.79, 1.22, 0xf2aa5a],
  c_burden_brace: ['brace', 0.126, 0.86, 0, 0xe3bc79],
  c_burden_slam: ['swell', 0.219, 1.02, 3.65, 0x83b5c5],
  u_burden: ['fall', 0.405, 1.49, 4.86, 0xd46225],
};
const white = 0xffefc0,
  pale = 0xf9db92,
  soot = 0x21171e,
  red = 0x602b24;
const smooth = T.MathUtils.smoothstep;
const hash = (i) => {
  const k = sin(i * 328.725 + 14.124) * 43758.542;
  return k - Math.floor(k);
};

export function burdenPresentation({ gfx, level, player: p, skills, enemies }) {
  // Create these before the game's material precompile pass.
  const ink = inkBatch(gfx, false),
    fire = inkBatch(gfx, true);
  let rig,
    pose,
    active = null,
    guard = null;
  const pending = [],
    tip = V(),
    right = V(),
    up = V(),
    mid = V(),
    d1 = V(),
    d2 = V();
  const height = (x, z) => level.terrainY(x, z);
  const at = (x, z, h = 0.066) => V(x, height(x, z) + h, z);
  // Reuse short-lived vertex math across frames. Cast anchors and crack paths
  // have their own lifetime, so ground() and at() always return owned points.
  const scratch = [];
  let index = 0;
  function temp() {
    if (index === scratch.length) scratch.push(V());
    return scratch[index++];
  }
  const offset = (o, a, r, y = 0) => temp().set(o.x + sin(a) * r, o.y + y, o.z + cos(a) * r);
  function surface(o, a, r, h) {
    const pt = offset(o, a, r);
    pt.y = height(pt.x, pt.z) + h;
    return pt;
  }
  const ground = (o, a, r, h) => at(o.x + sin(a) * r, o.z + cos(a) * r, h);
  const handles = (id) => Object.hasOwn(skills15, id);
  // Other players' casts (multiplayer): drawn with the same code and batches, anchored to that remote player.
  const remotes = new Map();
  function remoteFor(r) {
    let st = remotes.get(r);
    if (!st) {
      st = { pending: [], active: null, guard: null, rig: null, pose: null };
      remotes.set(r, st);
    }
    return st;
  }
  function castRemote(r, { skillId, tx, tz, marks }) {
    if (!handles(skillId) || !r) return;
    const st = remoteFor(r);
    const [kind, hit, duration, radius, color] = skills15[skillId];
    const hasT = kind !== 'brace' && Number.isFinite(tx) && Number.isFinite(tz);
    const victim = hasT ? at(tx, tz) : at(r.x, r.z);
    const yaw = hasT ? Math.atan2(victim.x - r.x, victim.z - r.z) : r.yaw;
    const fx = {
      kind, hit, duration, radius, color, yaw, victim,
      age: 0, tp: r.tp, who: r,
      marks: (Array.isArray(marks) ? marks : []).filter((m) => Array.isArray(m) && Number.isFinite(m[0]) && Number.isFinite(m[1])).map((m) => at(m[0], m[1], Number.isFinite(m[2]) ? m[2] : 0.6)),
      trail: [], center: null, rifts: [], chips: [],
    };
    if (kind === 'brace') st.guard = { age: 0, tp: r.tp, ratio: 1, pulse: 0 };
    st.pending.push(fx);
    st.active = fx;
    if (st.pending.length > 4) st.pending.shift();
  }
  // a remote player's shield: shown while that player's snapshot says their Bulwark is up (same fragments, same fade rules)
  function remoteShield(r) {
    const st = remotes.get(r);
    const on = r.bw > 0 && r.alive;
    if (!on) { if (st) st.guard = null; return null; }
    const s = st || remoteFor(r);
    if (!s.guard || s.guard.tp !== r.tp) s.guard = { age: 0, tp: r.tp, ratio: 1, pulse: 0 };
    return s;
  }
  function cast({ skillId, target, targets }) {
    if (!handles(skillId)) return;
    const [kind, hit, duration, radius, color] = skills15[skillId];
    const victim = target ? at(target.x, target.z) : at(p.x, p.z);
    const yaw = target ? Math.atan2(victim.x - p.x, victim.z - p.z) : p.yaw;
    const fx = {
      kind,
      hit,
      duration,
      radius,
      color,
      yaw,
      victim,
      age: 0,
      tp: p.tpN,
      who: p,
      marks: enemies.filter((e) => targets.includes(e.id)).map((e) => at(e.x, e.z, e.height * 0.52)),
      trail: [],
      center: null,
      rifts: [],
      chips: [],
    };
    if (kind === 'brace') guard = { age: 0, tp: p.tpN, ratio: 1, pulse: 0 };
    pending.push(fx);
    active = fx;
    // Even rapid debug casts have a fixed budget. Regular casts are GCD gated.
    if (pending.length > 4) pending.shift();
  }
  function prepare(fx) {
    const { kind: k, radius: R, yaw } = fx;
    const ult = k === 'fall',
      swell = k === 'swell';
    const o = (fx.center = k === 'anvil' ? fx.victim : ground(at(fx.who.x, fx.who.z), yaw, swell ? 1.05 : 0.88));
    const count = ult ? 11 : swell ? 9 : 7;
    for (let j = 0; j < count; j++) {
      const a = yaw + ((j + 0.36 * hash(j + 71)) * TAU) / count;
      const length = R * (0.64 + 0.36 * hash(j + 15));
      const N = ult ? 9 : swell ? 7 : 4;
      let b = ground(o, a, 0.05);
      for (let i = 1; i <= N; i++) {
        const u = i / N,
          s = j * 33 + i,
          r = length * u;
        const h = a + (0.42 * hash(s) - 0.21) * (1 - u * 0.44);
        const t = ground(o, h, r);
        const w = (ult ? 0.049 : swell ? 0.037 : 0.031) * (0.59 + 0.73 * hash(s + 2)) * (1 - 0.63 * u);
        fx.rifts.push([b, t, u, w, false]);
        if (i % 3 === 0 && i < N)
          fx.rifts.push([
            t,
            ground(o, h + 0.19 + (hash(s + 1) - 0.5) * 0.56, r + length * 0.23),
            u + 0.12,
            w * 0.48,
            true,
          ]);
        b = t;
      }
    }
    for (let i = 0; i < (ult ? 86 : swell ? 62 : 34); i++) {
      const a = i * 2.39996,
        stone = i % 3 !== 0,
        r = R * (0.24 + 0.89 * hash(i + 53));
      const start = stone ? 0.62 * r : 0.08,
        end = ground(o, a, r);
      fx.chips.push({
        a,
        stone,
        from: ground(o, a, start),
        end,
        lag: stone ? (start / R) * 0.28 : hash(i) * 0.07,
        life: (ult ? 0.54 : 0.34) * (0.76 + 0.47 * hash(i + 17)),
        high: (ult ? 1.12 : swell ? 0.73 : 0.59) * (0.34 + 0.68 * hash(i + 28)),
        w: (stone ? 0.089 : 0.019) * (0.51 + 0.91 * hash(i + 137)),
        spin: hash(i + 8) * 6,
      });
    }
  }
  function flare(a, b, w, color, opacity, flat = false) {
    fire.edge(a, b, w * 3, w * 0.73, color, 0.12 * opacity, flat);
    fire.edge(a, b, w, 0.0008, color, opacity, flat);
    fire.edge(a, b, w * 0.31, 0.0004, white, 0.93 * opacity, flat);
  }
  function rock(o, w, h, rot, alpha, light) {
    const a = offset(o, rot, w, 0.15 * w),
      b = offset(o, rot + 2.36, w * 0.86, -0.54 * h);
    const c = offset(o, rot + 4.44, w * 0.96, -0.48 * h),
      d = offset(o, rot + 0.85, w * 0.46, h);
    ink.tri(a, b, c, 0x37292a, alpha);
    ink.tri(d, b, a, 0x54443a, alpha);
    ink.tri(c, b, d, 0x423738, alpha);
    ink.tri(a, d, c, 0x806d5d, alpha);
    fire.edge(d, a, 0.014, 0.002, light, 0.32 * alpha);
  }
  function fault(fx, t) {
    const { kind: k, radius: R, center: o, color } = fx,
      ult = k === 'fall',
      swell = k === 'swell';
    const time = fx.duration - fx.hit,
      fade = 1 - smooth(t, time * 0.45, time);
    const run = t / (ult ? 0.38 : swell ? 0.33 : 0.16);
    for (const [a, b, u, w, twig] of fx.rifts) {
      const amt = smooth(run, u - 0.22, u + 0.06);
      if (amt <= 0) continue;
      const c = mid.lerpVectors(a, b, amt),
        bright = 1 - smooth(run - u, 0.12, 1.9);
      ink.edge(a, c, w * 2.64, w * 1.75, soot, 0.91 * fade, true);
      ink.edge(a, c, w * 1.62, w * 0.92, swell ? 0x35434a : 0x842e17, 0.86 * fade, true);
      fire.edge(a, c, w * 3.2, w * 1.87, color, 0.136 * bright * fade, true);
      fire.edge(a, c, w, w * (twig ? 0.01 : 0.69), color, 0.69 * fade * bright, true);
      fire.edge(a, c, w * 0.36, 0.0002, white, 0.57 * fade * bright, true);
    }
    // Broken, surface-sampled wavefront. Leave gaps for the enemy warnings.
    const front = Math.min(1, run * 0.78),
      rad = R * front;
    if (front > 0 && front < 1) {
      for (let j = 0; j < 56; j++) {
        if (j % 7 === 0 || hash(j) < 0.22) continue;
        const a = (j * TAU) / 56,
          sz = rad * (0.93 + 0.057 * hash(j % 7));
        const opacity = Math.pow(1 - front, 0.55);
        const b = surface(o, a, sz, 0.086),
          c = surface(o, a + 0.119, sz, 0.086);
        const w = (ult ? 0.11 : 0.073) * (0.53 + hash(j) * 0.57);
        ink.edge(b, c, w, w * 0.58, swell ? 0x81796b : 0x925834, 0.47 * opacity, true);
        fire.edge(b, c, w * 0.51, 0.003, color, opacity, true);
        fire.edge(b, c, 0.014, 0.002, white, opacity, true);
        if ((swell || ult) && j % 3 === 0) {
          const v = surface(o, a, sz - 0.17, 0.093);
          ink.tri(b, c, v, 0x423c39, 0.7 * opacity);
          const b1 = offset(b, a, 0.07, 0.16 + hash(j) * 0.18);
          ink.tri(b, c, b1, 0xa18a6f, 0.54 * opacity);
        }
      }
    }
    for (const chip of fx.chips) {
      const u = (t - chip.lag) / chip.life;
      if (u < 0 || u > 1) continue;
      mid.lerpVectors(chip.from, chip.end, u);
      mid.y += 4 * chip.high * u * (1 - u);
      const alpha = (1 - smooth(u, 0.55, 1)) * fade;
      if (chip.stone) {
        rock(mid, chip.w, chip.w * (1.06 + sin(u * 8 + chip.spin) * 0.55), chip.spin + u * 6, alpha, color);
        d1.copy(mid).addScaledVector(right, -chip.w * 2.9);
        d2.copy(mid).addScaledVector(right, chip.w * 2.5);
        ink.edge(d1, d2, chip.w * 1.45, chip.w * 0.44, 0xaa9276, 0.19 * alpha);
      } else {
        d1.lerpVectors(chip.from, chip.end, u - 0.082);
        d1.y += 4 * chip.high * (u - 0.082) * (1.082 - u);
        flare(mid, d1, chip.w, ult ? pale : color, alpha);
      }
    }
    if (t < 0.19)
      for (let j = 0; j < 12; j++) {
        const b = offset(o, (j * TAU) / 12, 0.24 + t * 2, 0.11),
          a = offset(
            b,
            (j * TAU) / 12,
            (0.45 + hash(j) * 0.78) * (ult ? 1.5 : 1.03),
            0.2 + hash(j + 3) * 0.97,
          );
        flare(b, a, 0.071, color, 1 - t / 0.19);
      }
  }
  function cuts(fx) {
    const t = fx.age,
      o = fx.marks[0] || fx.victim;
    for (let s = 0; s < 2; s++) {
      const a = t - s * 0.142;
      if (a < 0 || a > 0.344) continue;
      const len = smooth(a, -0.035, 0.134),
        fade = 1 - smooth(a, 0.128, 0.344);
      for (let j = 0; j < 14; j++) {
        const u = j / 14;
        if (u > len) break;
        const v = Math.min(1, u + 0.077);
        const pt = (q) =>
          temp()
            .copy(o)
            .addScaledVector(right, (q - 0.5) * 2.25 * (s ? -1 : 1))
            .addScaledVector(up, (0.5 - q) * 1.94 + 0.24 * sin(PI * q));
        const b = pt(u),
          c = pt(v),
          w = 0.041 * sin(PI * u) * fade;
        b.addScaledVector(temp().copy(gfx.camera.position).sub(o).normalize(), 0.71);
        c.addScaledVector(temp().copy(gfx.camera.position).sub(o).normalize(), 0.71);
        ink.edge(b, c, w * 2.42, w * 2, red, 0.8 * fade);
        fire.edge(b, c, w * 2.13, w * 1.67, 0xbe763d, 0.38 * fade);
        fire.edge(b, c, w, w * 0.98, white, 0.89 * fade);
      }
    }
  }
  function strike(fx) {
    const { age: t, kind: k, hit, color, marks } = fx;
    if (k === 'cross') cuts(fx);
    if (t < 0.24)
      for (const o of marks) {
        // Hit confirmation at cast, using only IDs the engine actually resolved.
        const a = 1 - t / 0.24;
        for (let j = 0; j < 7; j++) {
          const b = (j * TAU) / 7,
            dir = temp().copy(right).multiplyScalar(cos(b)).addScaledVector(up, sin(b));
          d1.copy(o).addScaledVector(dir, 0.31 + t * 1.3);
          d2.copy(d1).addScaledVector(dir, 0.18 + hash(j) * 0.29);
          flare(d1, d2, 0.032 * a, color, a);
        }
      }
    if (k === 'fall' && t < hit) {
      const u = t / hit,
        base = at(fx.who.x, fx.who.z);
      for (let i = 0; i < 27; i++) {
        const a = 2.4 * i + u * 0.32,
          r = (1.48 + 0.83 * hash(i)) * (1 - 0.58 * u);
        const q = offset(base, a, r, (0.21 + hash(i + 7) * 1.22) * u * u);
        const end = offset(q, a, 0.27 + 0.32 * hash(i), -0.08);
        flare(q, end, 0.025, color, u);
        if (i % 2 === 0) rock(q, 0.058, 0.088, i + u * 4, u, pale);
      }
    }
    if (t >= hit && fx.radius) {
      if (!fx.center) prepare(fx);
      fault(fx, t - hit);
    }
    const path = fx.trail;
    if (path.length > 1 && t < hit + 0.22) {
      const a0 = 1 - smooth(t, hit + 0.031, hit + 0.22);
      for (let i = 1; i < path.length; i++) {
        const b = path[i - 1],
          c = path[i],
          a = a0 * smooth(i / path.length, 0, 0.94);
        if (b.distanceToSquared(c) > 4) continue;
        ink.edge(b, c, 0.098 * a, 0.134 * a, soot, 0.6 * a);
        fire.edge(b, c, 0.135 * a, 0.175 * a, color, 0.45 * a);
        fire.edge(b, c, 0.026 * a, 0.052 * a, white, a * 0.93);
      }
    }
  }
  // The ward has an open crown and gaps between the fragments. Its strength
  // tracks remaining Bulwark absorb, even on ticks with no damage to HP.
  function ward(dt, c = p, g = guard, shield = skills.getEffects('player').find((b) => b.id === 'bulwark' && b.absorb > 0), drop = () => { guard = null; }) {
    if (!shield || g.tp !== (c.tpN !== undefined ? c.tpN : c.tp) || !c.alive) {
      drop();
      return;
    }
    const fraction = shield.absorb / Math.max(1, shield.absorbMax);
    if (fraction < g.ratio) g.pulse = 1;
    g.ratio = fraction;
    g.pulse = Math.max(0, g.pulse - 4.6 * dt);
    const t = (g.age += dt),
      charge = smooth(t, 0, 0.18);
    const power = Math.max(1 - smooth(t, 0.32, 0.86), g.pulse);
    const strength = (0.21 + 0.79 * power) * charge * (0.38 + 0.62 * fraction);
    const o = at(c.x, c.z);
    for (let i = 0; i < 8; i++) {
      const f = (i * PI) / 4 + 0.13 * sin(t * 1.74) + 0.05;
      const radius = 0.65 + 0.22 * charge + power * 0.045 * sin(15 * t);
      const y = 0.28 + 0.24 * power + 0.071 * sin(2.12 * t + 3 * i);
      const q = (a, h, r = radius) => offset(o, f + a, r, h * charge);
      const a = q(-0.332, y + 0.51),
        b = q(-0.28, y + 0.04),
        c = q(0, y - 0.18),
        d = q(0.28, y + 0.04),
        e = q(0.332, y + 0.51),
        m = q(0, y + 0.67);
      const opacity = strength * (0.71 + 0.24 * cos(2 * f + t));
      ink.quad(a, b, c, m, 0x263238, 0.87 * opacity);
      ink.quad(c, d, e, m, 0x58717b, 0.71 * opacity);
      for (const [v, w] of [
        [a, b],
        [b, c],
        [c, d],
        [d, e],
        [e, m],
        [m, a],
      ]) {
        ink.edge(v, w, 0.032, 0.021, 0x14151a, opacity);
        fire.edge(v, w, 0.017, 0.008, 0xb7cec6, 0.63 * opacity);
        fire.edge(v, w, 0.068, 0.051, 0x799aa3, 0.127 * opacity);
      }
      const top = q(0, y + 0.5, radius + 0.034),
        bottom = q(0, y - 0.033, radius + 0.034);
      for (const sign of [-1, 1]) {
        const corner = q(sign * 0.134, y + 0.291, radius + 0.024);
        fire.edge(top, corner, 0.014, 0.023, pale, 0.82 * strength);
        fire.edge(corner, bottom, 0.022, 0.002, pale, 0.82 * strength);
      }
      if (power > 0.035) {
        const chip = q(0, y + 0.78 + power * 0.17);
        fire.tri(q(-0.065, y + 0.718), q(0.065, y + 0.718), chip, white, opacity * power);
        flare(q(0.38, y + 0.31), q(0.38, y + 0.78 + power * 0.44), 0.028, 0xe4cf9a, 0.62 * power * charge);
      }
    }
  }
  // Preserve the caster animation and impact time. In a crowd, draw just the
  // weapon edge and a small contact burst above the ground. No second floor
  // warning, debris field or full screen flash over a real enemy attack.
  function echo(f) {
    const t=f.age-f.hit, path=f.trail;
    if(t<.14)for(let i=Math.max(1,path.length-5);i<path.length;i++){
      const a=path[i-1],b=path[i];
      if(a.distanceToSquared(b)<4)fire.edge(a,b,.017,.041,f.color,.46*(1-smooth(t,0,.14)));
    }
    if(t<0||t>.32)return;
    const u=t/.32, strength=.64*(1-u);
    if(!f.center) f.center=f.kind==='fall'||f.kind==='swell'
      ? ground(at(f.who.x,f.who.z),f.yaw,.91) : f.victim;
    const n=f.kind==='cross'?3:7;
    for(let j=0;j<n;j++){
      const a=f.yaw+TAU*j/n,r=.22+.73*u;
      fire.edge(offset(f.center,a,r,.41+.36*u),offset(f.center,a,r+.29,.69+.47*u),.045,.002,f.color,strength);
    }
  }
  function updateRemote(dt, r, st, crowded) {
    const d2=(p.x-r.x)**2+(p.z-r.z)**2;
    if(!r.have||!r.alive||d2>34*34){
      st.pose?.restore();st.active=st.guard=null;st.pending.length=0;return;
    }
    if (r.rig !== st.rig) {
      st.pose?.restore();
      st.rig = r.rig;
      st.pose = st.rig && motion(st.rig);
    }
    if (st.active) {
      const a = st.active;
      if (r.tp !== a.tp || !r.alive || r.dodging || r.atk.active || r.hitReact > 0)
        st.active = null;
      else if (st.pose && st.pose.pose(a.kind, a.age + dt, tip)) {
        if (a.kind !== 'brace' && a.age < a.hit + 0.046) {
          if (a.trail.length >= 18) a.trail.shift();
          a.trail.push(tip.clone());
        }
      } else st.active = null;
    }
    for (let i = st.pending.length - 1; i >= 0; i--) {
      const f = st.pending[i];
      f.age += dt;
      if (f.tp !== r.tp || f.age > f.duration) {
        st.pending.splice(i, 1);
        continue;
      }
      if(f.kind==='brace')continue;
      if(f.compact===undefined)f.compact=crowded||d2>14*14||d2<5*5||!!pending.length;
      if(f.compact)echo(f);
      else strike(f);
    }
    const g = remoteShield(r);
    if(g&&g.guard&&(crowded||d2>14*14||d2<25)){
      g.guard.age+=dt;
      const o=at(r.x,r.z);
      for(let j=0;j<6;j++){
        const a=TAU*j/6+.14*sin(g.guard.age);
        fire.edge(offset(o,a-.17,.74,.88),offset(o,a,.81,.48),.027,.013,0x93d0df,.47);
        fire.edge(offset(o,a,.81,.48),offset(o,a+.17,.74,.88),.013,.027,0x93d0df,.47);
      }
      return;
    }
    if (g && g.guard) { const f = Math.max(0, Math.min(1, r.bwf || 0)); ward(dt, r, g.guard, { absorb: f, absorbMax: 1 }, () => { g.guard = null; }); }
  }
  function update(dt, others) {
    const peers=others||[];
    let close=0;
    for(const r of peers)if(r.have&&r.alive&&(p.x-r.x)**2+(p.z-r.z)**2<18*18)close++;
    for (const r of remotes.keys()) if (!peers.includes(r)) { remotes.get(r).pose?.restore(); remotes.delete(r); }
    const anyRemote = [...remotes.values()].some((st) => st.pending.length || st.guard || st.active) || (others ? others.some((r) => r && r.have && r.bw > 0) : false);
    if (!pending.length && !guard && !active && !anyRemote) { ink.finish(); fire.finish(); return; }
    index = 0;
    right.setFromMatrixColumn(gfx.camera.matrixWorld, 0);
    up.setFromMatrixColumn(gfx.camera.matrixWorld, 1);
    if (p.rig !== rig) {
      pose?.restore();
      rig = p.rig;
      pose = rig && motion(rig);
    }
    if (active) {
      if (p.tpN !== active.tp || !p.alive || p.dodging || p.atk.active || p.hitReact > 0 || p.locked)
        active = null;
      else if (pose && pose.pose(active.kind, active.age + dt, tip)) {
        if (active.kind !== 'brace' && active.age < active.hit + 0.046) {
          if (active.trail.length >= 18) active.trail.shift();
          active.trail.push(tip.clone());
        }
      } else active = null;
    }
    for (let i = pending.length - 1; i >= 0; i--) {
      const f = pending[i];
      f.age += dt;
      if (f.tp !== p.tpN || f.age > f.duration) {
        pending.splice(i, 1);
        continue;
      }
      if (f.kind !== 'brace') strike(f);
    }
    if (guard) ward(dt);
    if (others) for (const [r, st] of remotes) updateRemote(dt, r, st,close>=2);
    if (others) for (const r of others) if (r && r.have && r.bw > 0 && !remotes.has(r)) updateRemote(dt, r, remoteFor(r),close>=2);
    ink.finish();
    fire.finish();
  }
  return { handles, cast, castRemote, update, get posing(){return !!active}, restore: () => pose?.restore() };
}
