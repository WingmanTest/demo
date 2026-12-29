import {additions} from './caveRoutes.js?v=32';
import { sites,trackGap } from './westmarch.js?v=31';
// Repeatable woodland cells. The forest canopy reuses a forked twig mask
// on ridged boughs, not a flat tree facing the camera.
import * as T from 'three';
import { loadWorldTextureUniform } from 'sh/world_tex';
import { pineMaterial, pine, habit } from './blackwood.js?v=2moor';
import { rng } from 'sh/util';
import { trail, halfWidth } from './land10.js?v=6';
import { reserved, verge } from './lanes11.js?v=1';
import { paint } from './homestead.js?v=23';
import { CAMPS } from 'sh/ow_combat';
import {getStoryTemplate,getExtraZoneBosses} from 'sh/zone_templates';
// Only the authored homes, never the live enemy positions. The clearings
// cannot shift when a creature pursues a player or leaves a loaded chunk.
const clearance = 4.25;
const homes = CAMPS.flatMap(({ x, z, members }) =>
  members.map(([, , dx, dz]) => [x + dx, z + dz]),
);
const pairs=CAMPS.filter(c=>c.duoGroup);
const arenas=[getStoryTemplate().spots.grist,...getExtraZoneBosses('Z1').map(b=>b.spot||b.config)];
export function arenaClearing(x,z){
  return arenas.some(c=>(x-c.x)**2+(z-c.z)**2<64)||pairs.some(c=>Math.abs(x-c.x)<10&&Math.abs(z-c.z)<6);
}
function clearing(x, z) {
  if(arenaClearing(x,z))return true;
  for (const [u, v] of homes) {
    if (Math.abs(x - u) < clearance && (x - u) ** 2 + (z - v) ** 2 < clearance ** 2) return true;
  }
  return false;
}
const tau = Math.PI * 2,
  vec = (...a) => new T.Vector3(...a);
function needleMask() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d'),
    R = rng(1753);
  function line(x, y, u, v, w, shade) {
    ctx.strokeStyle = 'rgb(' + [shade, shade, shade].join(',') + ')';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  }
  line(128, 0, 128, 370, 9, 98);
  for (let k = 0; k < 44; k++) {
    const dr = k % 2 ? 1 : -1,
      y = k * 7.84;
    const end = 128 + dr * (107 - y * 0.272) * (0.64 + R() * 0.43),
      v = y + 40 + R() * 41 - y * 0.092;
    line(128, y, end, v, 5, 124);

    for (let j = 0; j < 32; j++) {
      const t = R(),
        x = 128 + (end - 128) * t,
        h = y + (v - y) * t;
      const shade = 105 + Math.floor(98 * t + R() * 42);
      line(x, h, x + dr * (R() * 22 - 6), h + 11 + R() * 23, 2 + R() * 3.5, shade);
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.flipY = false;
  tex.anisotropy = 2;
  return tex;
}
function material(gfx, wind) {
  const m = gfx.lambertFade(0xffffff, { vertexColors: true, side: T.DoubleSide });
  const before = m.onBeforeCompile,
    map = needleMask(),
    grain = loadWorldTextureUniform('./assets/grove08/wood.jpg', { flipY: false, anisotropy: 2 });
  m.customProgramCacheKey = () => gfx.hearth ? 'moorFir2' : 'blackFir125';
  m.onBeforeCompile = (s) => {
    before(s);
    if(gfx.hearth) s.uniforms.moorWeight=gfx.hearth.moorWeight;
    Object.assign(s.uniforms, { frond: { value: map }, bark: grain, wind });
    s.vertexShader =
      'uniform float wind;varying vec2 firUV;varying vec3 twig;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
 #include <begin_vertex>
 firUV=uv;twig=position;
 if(uv.x>=0.)transformed.x+=.055*uv.y*sin(position.y*1.74+position.x+wind*1.41);
 `,
      );
    s.fragmentShader =
      (gfx.hearth?'uniform float moorWeight;':'')+
      'uniform sampler2D frond,bark;varying vec2 firUV;varying vec3 twig;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
 #include <color_fragment>
 // Branches between the camera and the avatar dissolve before filling the screen.
 float cover=smoothstep(6.6,10.45,vFadeZ);
 if(firUV.x>=0.){
  // Clear near needles before the existing character cutout is needed.
  cover*=smoothstep(8.25,11.9,vFadeZ);
 }
 if(cover<1. && fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>cover)discard;
 if(firUV.x>=0.){
  vec4 mask=texture2D(frond,firUV);
  if(mask.a<.34)discard;
  diffuseColor.rgb*=vec3(1.13,.79,.74)*(.25+.98*mask.r);
  ${gfx.hearth ? `
  float tip=smoothstep(.08,.96,firUV.y);
  float shade=smoothstep(1.,7.,twig.y);
  vec3 coat=mix(vec3(.46,.55,.61),vec3(1.28,1.1,.91),tip*.64+shade*.36);
  diffuseColor.rgb*=mix(vec3(1.),coat,moorWeight);
  diffuseColor.rgb+=vec3(.015,.017,.006)*tip*mask.r*moorWeight;
  ` : ''}
  totalEmissiveRadiance+=diffuseColor.rgb*.12;
 }else if(firUV.x< -1.5){
  vec2 st=vec2(atan(twig.x,twig.z)/6.283+.5,twig.y*.39);
  float barkLum=textureGrad(bark,vec2(.508,.008)+.484*fract(st),.484*dFdx(st),.484*dFdy(st)).r;
  diffuseColor.rgb*=clamp(1.+(barkLum-.34)*4.4,.27,1.86);
  ${gfx.hearth ? `
  float lichen=(1.-smoothstep(.31,1.81,twig.y))*smoothstep(.24,.53,barkLum+.12*sin(57.*st.x));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.044,.061,.022),moorWeight*lichen*.77);
  diffuseColor.rgb*=mix(1.,.58+.44*smoothstep(-.01,1.18,twig.y),moorWeight);
  ` : ''}
 }`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\n if(firUV.x>=0.)normal=normalize(normal+mat3(viewMatrix)*vec3(0.,1.45,0.));',
        )
        .replace(
          '#include <fog_fragment>',
          '#include <fog_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.48*smoothstep(15.,44.,vFadeZ));',
        );
  };
  return m;
}
function tree(gfx, mat, species, moor) {
  const R = rng(7583 + species * 231),
    p = paint(gfx),
    { tri, beam } = p,
    uv = [];
  const mark = (m) => {
    while (uv.length < p.count() * 2) uv.push(m, 0);
  };
  const bough = (start, tip, w, col) => {
    const d = tip.clone().sub(start),
      side = vec(-d.z, 0, d.x).normalize().multiplyScalar(w);
    const mid = start
      .clone()
      .addScaledVector(d, 0.59)
      .add(vec(0, 0.19 * w, 0));
    const t = (a, b, c, u, v, k) => {
      tri(a.toArray(), b.toArray(), c.toArray(), col);
      uv.push(...u, ...v, ...k);
    };
    for (const a of [-1, 1]) {
      const u = a === 1 ? 1 : 0,
        pt = start
          .clone()
          .addScaledVector(side, a * w * 0.32)
          .add(vec(0, -0.17 * w, 0));
      const q = mid
        .clone()
        .addScaledVector(side, a)
        .add(vec(0, -w * 0.47, 0));
      const end = tip.clone().addScaledVector(side, a * 0.38);
      t(start, pt, q, [0.5, 0], [u, 0], [u, 0.59]);
      t(q, start, mid, [u, 0.59], [0.5, 0], [0.5, 0.59]);
      t(mid, q, end, [0.5, 0.59], [u, 0.59], [u, 1]);
      t(end, mid, tip, [u, 1], [0.5, 0.59], [0.5, 1]);
    }
  };
  const fir = species !== 2;
  if (fir) {
    const r = 0.274,
      h = species === 1 ? 8.4 : 10;
    beam([0, -0.6, 0], [0.12, h * 0.59, 0.04], r, 0.142, 0x513831, 8);
    beam([0.12, h * 0.59, 0.04], [-0.14, h, 0], 0.15, 0.014, 0x503e37, 6);
    // A narrow, continuous silhouette from the ground to the first whorl.
    for (let i = 0; i < 3; i++) {
      const a = i * 2.4,
        y = 1.89 + i * 0.29;
      beam([0.05, y, 0], [Math.cos(a) * 0.43, y + 0.172, Math.sin(a) * 0.43], 0.054, 0.012, 0x382b26, 4);
    }
    if(moor) {
      const root=rng(835+species);
      for(let j=0;j<6;j++){
        const a=j*tau/6+root()*.53, u=Math.cos(a),v=Math.sin(a);
        const reach=.52+.55*root();
        const joint=[u*.39,.114,v*.39];
        beam([.06*u,.58+root()*.39,.06*v],joint,.142,.093,0x45332b,5);
        beam(joint,[reach*u,-.18,reach*v],.101,.018,0x3b3026,4);
      }
    }
    mark(-2);
    const rows = species === 1 ? 9 : 10;
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < 8; j++) {
        const f = (i + 0.14 * R()) / rows,
          angle = (j * tau) / 8 + i * 2.39 + R() * 0.27;
        const r = (0.32 + 2.38 * (1 - f)) * (0.8 + R() * 0.28),
          y = h * (0.346 + f * 0.674);
        const x = Math.cos(angle),
          z = Math.sin(angle);
        const anchor = vec(0.12 - 0.22 * f, y, 0.04),
          end = vec(x * r, Math.max(1.62 + .2 * f, y - r * (0.46 + R() * 0.197) + 0.16), z * r);
        const col = [0x284439, 0x193933, 0x304c41, 0x3b5041, 0x203833, 0x294136][Math.floor(R() * 6)];
        bough(anchor, end, r * 0.48 + 0.07, col);
      }
  }
  // The low plants have their own silhouette and are rooted below the grass.
  for (let i = 0; i < (fir ? 0 : 7); i++) {
    const a = i * 2.39,
      h = 0.16 + R() * 0.26,
      L = 0.09 + R() * 0.43;
    const origin = vec(L * Math.cos(a), -0.104, L * Math.sin(a));
    for (let j = 0; j < 6; j++) {
      const v = j * 2.4 + a,
        dx = Math.cos(v),
        dz = Math.sin(v),
        len = h * (0.65 + R() * 0.74);
      const tip = origin.clone().add(vec(dx * len, len * (0.35 + 0.82 * R()), dz * len));
      const pt = origin
        .clone()
        .lerp(tip, 0.51)
        .add(vec(0, len * 0.39, 0));
      const left = pt.clone().add(vec(0.15 * len * dz, 0, -0.15 * len * dx)),
        right = pt.clone().add(vec(-0.15 * len * dz, 0, 0.15 * len * dx));
      const color = [0x414b29, 0x5b633a, 0x45532e, 0x6a6838, 0x344537][Math.floor(R() * 5)];
      tri(origin.toArray(), left.toArray(), right.toArray(), 0x303b24);
      tri(tip.toArray(), right.toArray(), left.toArray(), color);
    }
  }
  mark(-1);
  const geo = p.mesh(mat).geometry;
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return geo;
}

export function groves(gfx) {
  const wind = { value: 0 },
    geos = [];
  let mat,needles;
  const forms=[];
  const detailed=!!gfx.hearth && new URLSearchParams(location.search).get('woodland')!=='0';
  return {
    update(dt) {
      wind.value += dt;
    },
    plant(ch, zone, world, ground, size, shadow) {
      const { cx, cz } = ch,
        x0 = cx * size,
        z0 = cz * size;
      const amount = { Z1: 1, Z2: 0.32, Z8: 0.41, Z10: 0.35 }[zone.id];
      if (!amount) return;
      if (!mat) mat = material(gfx, wind);
      const add = (kind, x, z, s, angle) => {
        const moor=zone.id==='Z1' && !!gfx.hearth;
        let mesh;
        if(moor && detailed && kind!==2) {
          const form=habit(x,z,gfx.hearth.moorPolish);
          needles??=pineMaterial(gfx,wind);
          forms[form]??=pine(gfx,needles,form);
          mesh=new T.Mesh(forms[form],needles);
        } else {
          const index=kind+(moor?3:0);
          if (!geos[index]) geos[index] = tree(gfx, mat, kind, moor);
          mesh=new T.Mesh(geos[index], mat);
        }
        mesh.name = 'parish_fir' + kind;
        mesh.frustumCulled = false;
        mesh.scale.setScalar(s);
        mesh.rotation.y = angle;
        mesh.position.set(x, ground(x, z), z);
        if (world.sight) {
          mesh.updateMatrixWorld(true);
          if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
          (ch.forest ??= []).push({
            geometry: mesh.geometry,
            material: mesh.material,
            matrixWorld: mesh.matrixWorld,
            bounds: mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld),
            far: mesh.geometry.userData.farPine ? {geometry:mesh.geometry.userData.farPine,
              material:mesh.material,matrixWorld:mesh.matrixWorld} : null,
          });
        } else ch.group.add(mesh);
        if (kind !== 2)
          world.level.addCollider({
            chunkKey: ch.key,
            x,
            z,
            hx: 0.245 * s,
            hz: 0.245 * s,
            ext: 0.36 * s,
            c: 1,
            s: 0,
          });
      };
      // Sample one extra cell on each side for continuous shade across seams.
      const pitch = size / 15;
      for (let i = -1; i <= 15; i++)
        for (let j = -1; j <= 15; j++) {
          const R = rng((Math.imul(cx * 15 + i, 73856093) ^ Math.imul(cz * 15 + j, 19349663)) >>> 0);
          const x = x0 - size / 2 + (i + 0.18 + 0.64 * R()) * pitch,
            z = z0 - size / 2 + (j + 0.18 + 0.64 * R()) * pitch;
          const [d, fade] = trail(x, z, zone);
          const gap = Math.min(fade > 0 ? Math.abs(d) - halfWidth(zone) : 100, verge(x, z, zone));
          const grove = 0.5 + 0.26 * Math.sin(0.072 * x + 0.034 * z) + 0.28 * Math.sin(0.042 * z - 0.09 * x);
          const path=trackGap(x,z);
          if(path<2.6 || additions.some(({portal:p})=>(x-p.x)**2+(z-p.z)**2<196) || (x < -1150 && z>1200 && sites.some(s=>(x-s.x)**2+(z-s.z)**2<100)))continue;
          const chance = amount * (path<9?.37+.35*grove:gap < 19 ? 0.65 + 0.29 * grove : Math.max(0, grove - 0.52) * 0.79);
          const keep = R() < chance;
          if (
            !keep ||
            gap < 1.89 ||
            (zone.id === 'Z1' && clearing(x, z)) ||
            reserved(x, z, 1) ||
            zone.pois.some((p) => Math.hypot(x - p.x, z - p.z) < 7.5)
          )
            continue;
          const s = 0.71 + R() * 0.65,
            angle = R() * tau;
          shadow(x, z, 3.84 * s, 0.62);
          if (i < 0 || i > 14 || j < 0 || j > 14) continue;
          add(R() < 0.55 ? 0 : 1, x, z, s, angle);
          // Break up the regimented second plant at every trunk. Leave
          // the lane side bare. Skip steep banks where leaves would float.
          if (gap > 3.35 && gap < 11 && R() < 0.34) {
            const u = x + 1.1 * Math.cos(angle),
              v = z + 1.1 * Math.sin(angle);
            if ((zone.id !== 'Z1' || !clearing(u, v)) && Math.abs(ground(x, z) - ground(u, v)) < 0.117)
              add(2, u, v, 0.83, angle);
          }
        }
      if (zone.id !== 'Z1') return;
      for (const [x, z, s] of [
        [-658, 1167, 0.88],
        [-652.52, 1129.61, 0.87],
        [-642, 1165, 1.25],
        [-655, 1191, 0.85],
        [-329.95, 937, 1.16],
        [-321, 931, 1.3],
        [-313, 931, 0.94],
      ]) {
        shadow(x, z, 4, 0.6);
        if (
          Math.round(x / size) === cx &&
          Math.round(z / size) === cz &&
          Math.abs(trail(x, z, zone)[0]) > 3.1 &&
          verge(x, z, zone) > 1.8
        )
          add(1, x, z, s, 1.24);
      }
      for (const [x, z, s] of [
        [-651.12, 1173.33, 0.86],
        [-654.55, 1178.65, 1.04],
        [-655.49, 1179.75, 1.32],
        [-652.65, 1163.18, 0.82],
        [-656.33, 1172.26, 1.03],
        [-646.6, 1176, 1.24],
        [-647.3, 1174.9, 1.4],
        [-655.4, 1177, 1.46],
        [-656, 1176.3, 1.3],
        [-648.29, 1176, 0.93],
        [-656.78, 1169, 1.36],
        [-657.36, 1166.9, 1.34],
        [-649.3, 1150.69, 1.4],
        [-655.67, 1144, 1.4],
        [-648.8, 1135, 1.6],
        [-317.7, 938.8, 1.27],
        [-323.64, 938.9, 1.19],
        [-328.65, 943.72, 1.53],
      ]) {
        if (Math.round(x / size) === cx && Math.round(z / size) === cz) add(2, x, z, s, x + z);
      }
    },
  };
}
