import { zoneAt } from 'sh/openworld_data';
import { additions } from './blocks18.js?v=1';
import { Market } from './market12.js?v=16';
import * as T from 'three';
import { makePiece, townMaterial } from './joinery11.js?v=2';
import { groves } from './woods11.js?v=2';
const pi = Math.PI;
// World positions are independent of camera and streaming order.
export const layout = [
  ...additions,
  ['barrels', -650.18, 1173.66, -0.13],
  ['barrels', -651.06, 1167.23, -0.32],
  ['barrels', -656.24, 1143.63, -0.7],
  ['barrels', -323.24, 938.06, 0.13],
  ['inn', -648.15, 1170.6, -0.195],
  ['bell', -650.1, 1159.2, -0.07],
  ['houseblue', -659.67, 1171.7, 0.57],
  ['house', -661, 1161.5, 1.16],
  ['stall', -650.56, 1164.36, -1.13],
  ['pile', -648.07, 1173.79, 0.19],
  ['rail', -655.07, 1178, 1.09],
  ['rail', -646.86, 1177, -1.34],
  ['lamp', -648.34, 1177.65, pi + 0.83],
  ['lamp', -655.25, 1175, 0],
  ['rail', -656.48, 1174.75, 1.27],
  ['houseblue', -648, 1154.15, -0.73],
  ['house', -641.8, 1151.69, -0.08],
  ['stall', -658.04, 1154.8, 1.2],
  ['houseblue', -659.7, 1148.3, 0.39],
  ['rail', -657.6, 1151.95, 1.37],
  ['innblue', -657.2, 1139.65, 0.28],
  ['house', -646.68, 1139.25, -0.64],
  ['stall', -647.2, 1143.05, -0.16],
  ['pile', -655.62, 1142.24, 0.09],
  ['rail', -648.87, 1133, -1.53],
  ['lamp', -654.4, 1134, 0],
  ['houseblue', -646.59, 1129.28, -0.13],
  ['rail', -655.96, 1129.22, 1.54],
  ['house', -638.45, 1140.3, -0.04],
  ['rail', -642.55, 1148.4, -0.02],
  ['innblue', -316.39, 935.76, -0.155],
  ['house', -325.8, 935.55, 0.17],
  ['stall', -320.96, 936.68, 0.04],
  ['pile', -314.52, 938.4, 0.38],
  ['rail', -326.2, 943.97, 0.07],
  ['rail', -313, 944.13, 0.08],
  ['lamp', -328, 939.21, -pi * 0.5],
  ['houseblue', 984.19, 715.64, -0.26],
  ['rail', 974, 719, 0.06],
  ['stall', 978.7, 717, 0.27],
];
const footprints = {
  mill:[2.32,2.32], forge:[2.89,2.37], flour:[.96,.64], housemoss:[2.3,2.02],
  barrels: [0.735, 0.635],
  inn: [2.62, 2.4],
  house: [2.3, 2.02],
  bell: [1.86, 1.86],
  lamp: [0.132, 0.132],
  rail: [1.779, 0.101],
  stall: [1.47, 0.83],
  pile: [0.82, 0.63],
};
export class Parish {
  constructor(world, ground, size) {
    this.world = world;
    this.size = size;
    this.ground = ground;
    this.models = new Map();
    this.time = { value: 0 };
    this.town = townMaterial(world.gfx, this.time);
    this.green = groves(world.gfx);
    this.market = new Market(this,layout);
    // A single additive pass for all visible lanterns, without per-post point lights.
    const fx = world.gfx.basic(0xff9236, {
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: false,
    });
    const prev = fx.onBeforeCompile;
    fx.customProgramCacheKey = () => 'lanternBloom11';
    fx.onBeforeCompile = (s) => {
      prev(s);
      s.vertexShader =
        'varying vec2 flame;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n flame=uv;').replace(
          'gl_Position=projectionMatrix*mvPosition;',
          `
    mvPosition.xy+=(flame-.5)*1.79;mvPosition.z+=.32;
    gl_Position=projectionMatrix*mvPosition;`,
        );
      s.fragmentShader =
        'varying vec2 flame;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
    float radial=length(flame-.5)*2.;
    diffuseColor.a*=pow(max(0.,1.-radial),2.8);
    #include <opaque_fragment>`,
        );
    };
    const sheet = new T.PlaneGeometry(1, 1);
    sheet.attributes.position.array.fill(0);
    const m = (this.glow = new T.InstancedMesh(sheet, fx, 32));
    m.frustumCulled = false;
    m.count = 0;
    m.name = 'Chandlery';
    this.world.root.add(m);
    this.haloBounds = new T.Sphere(new T.Vector3(),1);
    this.glimmer = new T.Matrix4();
  }
  update(dt) {
    this.time.value += dt;
    this.green.update(dt);
    this.market.update(this.time.value,dt);
    const p = this.world.gfx.BU.uPlayer.value;
    const m = this.glow;
    m.count = 0;
    for (const ch of this.world.chunks.values())
      for (const light of ch.lights || []) {
        const [x, y, z] = light;
        if ((x-p.x)**2+(z-p.y)**2>34**2 || m.count >= 32) continue;
        this.haloBounds.center.set(x,y-this.world.gfx.bendDrop(x,z),z);
        const sight=this.world.sight;
        if(sight?.enabled&&!sight.frustum.intersectsSphere(this.haloBounds))continue;
        m.setMatrixAt(m.count++, this.glimmer.makeTranslation(x, y, z));
      }
    m.visible = m.count > 0;
    if (m.visible) {
      m.instanceMatrix.needsUpdate = true;
      m.material.opacity =
        (0.35 + 0.64 * this.world.gfx.torchFactor) * (0.95 + 0.048 * Math.sin(this.time.value * 5));
    }
  }
  set(ch, name, x, z, rot = 0, scale = 1) {
    const decorate = !!this.world.gfx.hearth && /^(house|inn)/.test(name) && zoneAt(x,z).id==='Z1';
    const key = decorate ? 'hearth_' + name : name;
    let g = this.models.get(key);
    if (!g) {
      g = makePiece(name, this.world.gfx, this.town, false, decorate);
      this.models.set(key, g);
    }
    const mesh = new T.Mesh(g, this.town);
    mesh.name = 'parish_' + name;
    mesh.frustumCulled = false;
    mesh.position.set(x, this.ground(x, z), z);
    mesh.rotation.y = rot;
    mesh.scale.setScalar(scale);
    if (name === 'lamp' || name.startsWith('stall') || name.startsWith('house') || name.startsWith('inn')) {
      const [u, v, h] =
        name === 'lamp'
          ? [0.83, 0, 1.99]
          : name.startsWith('stall')
            ? [1.31, 0.82, 1.79]
            : [0.84, (name.startsWith('inn') ? 2.3 : 1.95) + 0.72, 2.06];
      (ch.lights ??= []).push([
        x + u * Math.cos(rot) + v * Math.sin(rot),
        mesh.position.y + h,
        z - u * Math.sin(rot) + v * Math.cos(rot),
      ]);
    }
    if(name==='forge'||name==='mill'){
      const [u,v,h]=name==='forge'?[-1.47,1.51,1.42]:[1.19,2.24,1.85];
      (ch.lights??=[]).push([x+u*Math.cos(rot)+v*Math.sin(rot), mesh.position.y+h,z-u*Math.sin(rot)+v*Math.cos(rot)]);
    }
    ch.group.add(mesh);
    this.world.sight?.track(mesh, ch.key);
    const [a, b] = footprints[name.startsWith('stall')?'stall':name.replace('blue','')],
      hx = a * scale,
      hz = b * scale;
    this.world.level.addCollider({
      x,
      z,
      hx,
      hz,
      c: Math.cos(rot),
      s: Math.sin(rot),
      ext: Math.hypot(hx, hz),
      chunkKey: ch.key,
    });
  }
  lamp(ch, x, z) {
    // A hanging lantern points to the street, with its support clear of the lane.
    if (z === 940 || z === 720) this.set(ch, 'lamp', x, z - 0.9, -pi / 2);
    else this.set(ch, 'lamp', x, z, pi);
  }
  populate(ch, zone) {
    const { cx, cz } = ch,
      size = this.size,
      x0 = cx * size,
      z0 = cz * size;
    const terrain = ch.group.children[0].geometry;
    const shadow = (x, z, r, weight) => {
      const n = terrain.parameters.widthSegments,
        unit = size / n,
        b = terrain.attributes.district;
      const i = (x - x0 + size / 2) / unit,
        j = (z - z0 + size / 2) / unit,
        d = r / unit;
      for (let iz = Math.max(0, Math.ceil(j - d)); iz <= Math.min(n, j + d); iz++) {
        for (let ix = Math.max(0, Math.ceil(i - d)); ix <= Math.min(n, i + d); ix++) {
          const sample = iz * (n + 1) + ix,
            v = Math.max(0, 1 - ((iz - j) ** 2 + (ix - i) ** 2) / (d * d));
          b.setW(sample, Math.min(0.88, b.getW(sample) + v * v * weight));
        }
      }
    };
    for (const row of layout) {
      const [name, x, z, rot] = row;
      if (Math.abs(x - x0) > size * 0.5 + 7 || Math.abs(z - z0) > size * 0.5 + 7) continue;
      if (Math.round(x / size) === cx && Math.round(z / size) === cz) this.set(ch, ...row);
      if (name === 'lamp') shadow(x + Math.cos(rot), z - Math.sin(rot), 3.1, -0.74);
      else
        shadow(
          x,
          z,
          name === 'rail' ? 2.4 : name.startsWith('stall') || name === 'pile' || name === 'barrels' || name === 'flour' ? 2.3 : 5.5,
          0.81,
        );
    }
    for (const p of zone.pois) if (p.model === 'poi_corrick_lantern_post') shadow(p.x, p.z, 3.25, -0.92);
    this.market.populate(ch,shadow);
    this.green.plant(ch, zone, this.world, this.ground, size, shadow);
  }
}
