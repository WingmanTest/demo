import { Vector3 } from 'three';
import { inkBatch } from './strikeBatch15.js?v=3folk';

// One transient draw for sparks, cuts, droplets and ground marks together.
// Keep everything in world metres so the regular terrain bend applies.
export function impactInk(gfx, level, random, blood) {
  const batch = inkBatch(gfx, false, 'Impact', 1800, './assets/field07/strike.png');
  const max = 144,
    pool = Array.from({ length: max }, () => ({
      pos: new Vector3(),
      velocity: new Vector3(),
      life: 0,
      age: 0,
    }));
  const right = new Vector3(),
    up = new Vector3(),
    a = new Vector3(),
    b = new Vector3();
  let cursor = 0,
    busy = false;
  const sparks = [0xffe3a0, 0xf48235, 0xfff5d9, 0xf6aa4a];
  const claret = [0x560f19, 0x7e111a, 0xb32624, 0x390a14];
  const dust = [0x513937, 0x997055, 0xb18e6b, 0x3c3030];

  function spawn(kind, pos, velocity, width, color, life) {
    const s = pool[cursor];
    cursor = (cursor + 1) % max;
    s.pos.copy(pos);
    s.velocity.copy(velocity);
    s.kind = kind;
    s.width = width;
    s.color = color;
    s.life = life;
    s.age = 0;
    busy = true;
    return s;
  }
  function hit(x, z, h, yaw, power, metal, side, cold = false) {
    const origin = a.set(x, level.terrainY(x, z) + h, z);
    const palette = blood ? claret : dust;
    // A single flash replaces the four double-edged glints after the atlas loads.
    if(batch.textured) {
      const flash=spawn('flash',origin,b.set(side,cold?1:0,0),power,cold?0xaff4ff:0xffbc61,.155);
      flash.metal=metal;
    } else
    // A brief broken cross, followed by a fan that carries the swing direction.
    for (let i = 0; i < 4; i++) {
      const angle = 0.41 * side + (i * Math.PI) / 2;
      spawn(
        'glint',
        origin,
        b.set(Math.cos(angle), Math.sin(angle), 0),
        (i % 2 ? 0.34 : 0.69) * power,
        cold ? 0xd8fcff : 0xfff0bd,
        0.104,
      );
    }
    const count = Math.round((metal ? 17 : 9) * power);
    for (let i = 0; i < count; ++i) {
      const theta = yaw + (random() - 0.5) * 5.8;
      const speed = (1.2 + random() * 5.8) * power;
      b.set(Math.sin(theta) * speed, 1 + random() * 5.4, Math.cos(theta) * speed);
      spawn(
        'spark',
        origin,
        b,
        0.009 + random() * 0.016,
        cold && i % 3 ? 0xafe4f1 : sparks[i % 4],
        0.16 + 0.27 * random(),
      );
    }
    if (metal) return;
    for (let i = 0; i < Math.round(16 * power); i++) {
      const angle = yaw + side * (1.18 + (random() - 0.5) * 1.38 + (i % 4 === 0 ? -2.4 : 0));
      const speed = (0.8 + random() * 3.7) * power;
      b.set(Math.sin(angle) * speed, random() * 4.5 - 0.84, Math.cos(angle) * speed);
      spawn('drop', origin, b, 0.017 + random() ** 2 * 0.044, palette[i % 4], 0.86);
    }
  }
  function update(dt) {
    if (!busy) return;
    busy = false;
    right.setFromMatrixColumn(gfx.camera.matrixWorld, 0);
    up.setFromMatrixColumn(gfx.camera.matrixWorld, 1);
    for (const s of pool) {
      if (s.age >= s.life) continue;
      busy = true;
      const p = s.pos,
        v = s.velocity,
        age = s.age,
        fade = 1 - age / s.life;
      s.age += dt;
      if (s.kind === 'flash') {
        const r=s.width*(.72+.45*(1-fade)),angle=v.x*(.34+.42*(1-fade));
        batch.sprite(p,angle,r*.95,r*.95,v.y?3:0,s.color,fade);
        batch.sprite(p,angle,r*.51,r*.51,0,v.y?0xe3fdff:0xfff6db,fade*1.3);
        if(!s.metal)batch.sprite(p,angle+v.x*.38,r*1.07,r*.76,2,s.color,fade*.73);
      } else if (s.kind === 'glint') {
        b.copy(p)
          .addScaledVector(right, v.x * s.width * fade)
          .addScaledVector(up, v.y * s.width * fade);
        batch.edge(p, b, 0.054 * fade, 0.001, s.color, fade);
        batch.edge(p, b, 0.112 * fade, 0.002, 0xffb351, 0.2 * fade);
      } else if (s.kind === 'stain') {
        a.copy(p).addScaledVector(v, -0.048);
        b.copy(p).addScaledVector(v, 0.029);
        batch.edge(a, b, 0.22 * s.width, 1.38 * s.width, 0x440d17, Math.min(0.8, 1.5 * fade), true);
      } else {
        const spark = s.kind === 'spark';
        v.y -= (spark ? 15 : 21) * dt;
        p.addScaledVector(v, dt);
        if (p.y < 0.35 + level.terrainY(p.x, p.z)) {
          const y = level.terrainY(p.x, p.z) + 0.059;
          if (p.y < y) {
            if (spark || !blood || s.width < 0.03) {
              s.life = 0;
              continue;
            }
            s.kind = 'stain';
            s.age = 0;
            s.life = 1.04 + random() * 0.6;
            p.y = y;
            v.y = 0;
            continue;
          }
        }
        const width = s.width * (spark ? fade : 0.96);
        a.copy(p).addScaledVector(v, -(spark ? 0.062 : 0.056) * fade);
        if(spark && batch.textured){
          const dx=v.dot(right),dy=v.dot(up),w=width*3.9;
          b.copy(p).addScaledVector(v,-.023*fade);
          batch.sprite(b,Math.atan2(-dx,dy),w,.065+.055*Math.hypot(dx,dy)*fade,1,s.color,Math.min(1,fade*2.6));
          continue;
        }
        batch.edge(a, p, 0.001, width, s.color, spark ? Math.min(1, fade * 2) : 0.95);
        if (spark) {
          b.copy(p).addScaledVector(v, -0.014 * fade);
          batch.edge(b, p, width * 0.29, width * 0.7, 0xfff7d2, fade);
        } else {
          b.copy(p).addScaledVector(v, 0.011);
          batch.edge(p, b, width, 0.001, s.color, 0.95);
        }
      }
    }
    batch.finish();
  }
  function clear() {
    for (const s of pool) s.life = 0;
    busy = false;
    batch.finish();
  }
  return { hit, update, clear, ready:batch.ready };
}
