// The prologue uses metres. All sampling is anchored before the horizon bend.
// Preserve the v20 material until both maps have decoded, including on slow connections.
import * as T from 'three';
import { rng } from 'sh/util';
import { wash } from './homestead.js?v=23';
import { loadWorldTexture } from 'sh/world_tex';
export const enabled = new URLSearchParams(location.search).get('materials') !== '0';
const maps = new Map();
function pair(id) {
  if (!maps.has(id)) {
    maps.set(
      id,
      Promise.all(
        ['color', 'detail'].map((k) =>
          // Color grading below is in perceptual space. Normal XY and roughness are raw.
          loadWorldTexture('./assets/field07/' + id + '-' + k + '.jpg', {
            wrapS: T.RepeatWrapping,
            wrapT: T.RepeatWrapping,
            anisotropy: 2,
            colorSpace: T.NoColorSpace,
          }),
        ),
      ),
    );
  }
  return maps.get(id);
}
const coords = `
varying vec2 land;
uniform sampler2D bladeMap,tintA, reliefA, tintB, reliefB, terrainWash;
`;
const backdrop = `
vec3 maskColor=texture2D(terrainWash,land/14.).rgb;
float soft=clamp((maskColor.g-.014)*33.,0.,1.);
float exposure=.76+.42*soft;
vec2 grassUv=land/6.1;
vec2 rockUv=mat2(.8,.6,-.6,.8)*land/6.45;
vec3 a=texture2D(tintA,grassUv).rgb;
vec3 b=texture2D(tintB,rockUv).rgb;
vec3 da=texture2D(reliefA,grassUv).rgb;
vec3 db=texture2D(reliefB,rockUv).rgb;
float breakup=texture2D(terrainWash,rockUv*.37).r;
float cover=smoothstep(.014,.047,maskColor.r-.38*maskColor.g+.45*breakup+.045*(a.g-.31));
float shelf=cover*mix(.52,1.,smoothstep(1.,55.,-land.y));
vec3 stone=mix(a,b,shelf);
vec3 packedField=mix(da,db,shelf);
vec2 slope=mix(da.rg-.5,mat2(.8,-.6,.6,.8)*(db.rg-.5),shelf);
float hue=smoothstep(-.005,.087,stone.g-stone.r+.028);
vec3 green=vec3(.413,.715,.468);
vec3 umber=vec3(.56,.475,.437);
float strength=dot(stone,vec3(.42,.5,.08));
vec3 pigment=mix(umber,green,hue)*strength+stone*vec3(.025,.038,.055);
pigment+=vec3(.001,.004,.028);
vec3 strokes=texture2D(bladeMap,mat2(.96,-.28,.28,.96)*land/3.7).rgb;
float tuft=smoothstep(-.10,.02,stone.g-stone.r)*(.95-.29*shelf)*clamp(soft+ .34,.4,1.);
pigment*=1.-min(.63,strokes.r*1.1)*tuft;
pigment+=vec3(.172,.221,.116)*tuft*strokes.g;
float gloss=mix(.95,.82,shelf);
`;
const road = `
vec2 drift=vec2(sin(land.y*.94+land.x*.63),cos(land.x*1.25-land.y*.67));
vec2 st=mat2(.961,-.276,.276,.961)*(land+.095*drift)/2.54;
vec3 stone=texture2D(tintA,st).rgb;
vec3 packedField=texture2D(reliefA,st).rgb;
vec2 slope=mat2(.961,.276,-.276,.961)*(packedField.rg-.5);
float grass=smoothstep(-.068,.03,stone.g-stone.r);
float strength=dot(stone,vec3(.55,.37,.08));
float exposure=.76+clamp(texture2D(terrainWash,land/14.).r*11.,.0,.57);
vec3 pigment=mix(vec3(.562,.541,.524),vec3(.243,.475,.263),grass)*max(.02,1.14*strength-.057);
float gloss=.84+grass*.13;
`;
function material(gfx, lane, A, B, terrainWash, bladeTexture) {
  const mat = gfx.bend(
    new T.MeshStandardMaterial({
      vertexColors: lane,
      transparent: lane,
      depthWrite: !lane,
      side: lane ? T.DoubleSide : T.FrontSide,
      polygonOffset: lane,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    false,
  );
  mat.name = lane ? 'Grassy cobblestone' : 'Heath and outcrops';

  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh) => {
    prev(sh);
    for (const [k, value] of Object.entries({
      tintA: A[0],
      reliefA: A[1],
      tintB: B[0],
      reliefB: B[1],
      terrainWash,
    }))
      sh.uniforms[k] = { value };
    if (!lane) sh.uniforms.bladeMap = { value: bladeTexture };
    sh.vertexShader =
      'varying vec2 land;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nland=position.xz;');
    sh.fragmentShader =
      coords +
      sh.fragmentShader
        .replace(
          '#include <map_fragment>',
          (lane ? road : backdrop) +
            `
    diffuseColor.rgb*=pow(max(pigment,vec3(.001)),vec3(2.16))*exposure;
   `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
    float roughnessFactor=clamp(packedField.b*gloss,.52,.99);
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    vec3 nudge=mat3(viewMatrix)*vec3(slope.x,0.,slope.y);
    normal=normalize(normal+nudge*1.65);
   `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    // Adapted pmndrs postprocessing vignette (alternate technique).
    // Apply only to surfaces, using projected UV. No full-screen buffer or HUD darkening.
    vec2 coord=groundScreen;
    outgoingLight=totalDiffuse+min(totalSpecular,vec3(.042))*SPEC;
    outgoingLight*=1.-.53*dot(coord,coord);
    #include <opaque_fragment>
   `.replace('SPEC', lane ? '.28' : '.112'),
        );
    sh.vertexShader =
      'varying vec2 groundScreen;\n' +
      sh.vertexShader.replace(
        '#include <fog_vertex>',
        '#include <fog_vertex>\ngroundScreen=.5*gl_Position.xy/max(.1,gl_Position.w);',
      );
    sh.fragmentShader = 'varying vec2 groundScreen;\n' + sh.fragmentShader;
  };
  return mat;
}
export async function field(gfx, W, level, orchard) {
  if (!enabled) return false;
  try {
    const [A, B, C, bristles] = await Promise.all([
      pair('meadow'),
      pair('outcrop'),
      pair('lane'),
      loadWorldTexture('./assets/field07/strokes.png', {
        wrapS: T.RepeatWrapping,
        wrapT: T.RepeatWrapping,
        anisotropy: 2,
        colorSpace: T.NoColorSpace,
      }),
    ]);
    const ground = W.ground.material,
      lane = W.path.material;
    const fresh = {
      ground: { id: W.ground.id + '-meadow', material: material(gfx, false, A, B, ground.map, bristles) },
      path: { id: W.path.id + '-lane', material: material(gfx, true, C, C, ground.map) },
    };
    // Reuse the existing orchard's hand-painted light pools and contact shadows.
    wash(gfx, fresh);
    W.ground.material = fresh.ground.material;
    W.path.material = fresh.path.material;
    lane.map.dispose();
    lane.dispose();
    ground.dispose();
    const verge = grasses(gfx, level);
    weather(gfx, orchard.dust, verge);
    return true;
  } catch (e) {
    console.warn('[field] retained original surfaces', e);
    return false;
  }
}

// Weather the stone faces in the merged environment batches. Preserve atlas UVs for non-stone props.
export function masonry(mat) {
  const orig = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => prevKey + '-wall07';
  mat.onBeforeCompile = (sh) => {
    orig(sh);
    sh.uniforms.wall = { value: mat.userData.stoneMaps[0] };
    sh.uniforms.stoneN = { value: mat.userData.stoneMaps[1] };
    sh.vertexShader =
      'attribute float masonry; varying vec4 ruin;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nruin=vec4(position,masonry);',
      );
    sh.fragmentShader =
      'varying vec4 ruin;uniform sampler2D wall,stoneN;\n' +
      sh.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
    #include <normal_fragment_maps>
    if(ruin.w>.5){
      vec3 n=abs(inverseTransformDirection(normal,viewMatrix));
      vec2 p=n.y>.68?ruin.xz:(n.x>n.z?ruin.zy:ruin.xy);
      vec3 stone=texture2D(wall,p/2.7).rgb;
      vec3 detail=texture2D(stoneN,p/2.7).rgb;
      float patina=clamp((dot(stone,vec3(.35,.45,.20))-.55)*2.6+.87,.24,1.51);
      diffuseColor.rgb *= patina*vec3(.94,.99,1.04)/(1.+diffuseColor.rgb*1.65);
      vec2 grit=(detail.xy-.72)*.65;
      normal=normalize(normal+mat3(viewMatrix)*(n.y>.68?vec3(grit.x,0.,grit.y):n.x>n.z?vec3(0.,grit.y,grit.x):vec3(grit,0.)));
    }
  `,
      );
  };
}
export function prepareStone(mats) {
  if (!enabled) return;
  return pair('ruin')
    .then((tiles) => {
      for (const mat of mats) {
        mat.userData.stoneMaps = tiles;
        masonry(mat);
        mat.needsUpdate = true;
      }
    })
    .catch((e) => console.warn('[field] retained original masonry', e));
}

export function doorstep({ dressing, firstStone, endStone }) {
  if (!enabled) return;
  const values = new Uint8Array(dressing.geometry.attributes.position.count);
  values.fill(1, firstStone, endStone);
  dressing.geometry.setAttribute('masonry', new T.Uint8BufferAttribute(values, 1));
  prepareStone([dressing.material]);
}

// Thin broken contours at the road edges. Keep a sorted strip so even the mobile
// renderer only submits the nearby section. No changes to walkability or collision.
function grasses(gfx, L) {
  const R = rng(5128),
    p = [],
    c = [],
    weights = [],
    row = [],
    swatches = [0x617853, 0x5e7451, 0x637956, 0x808460, 0x637d68, 0x848060];
  const top = new T.Color(),
    foot = new T.Color(0x161e1b);
  for (let d = -9; d <= 98; d++) {
    row.push(weights.length);
    for (let n = 0; n < 25; n++) {
      const z = -(d + R()),
        side = R() < 0.5 ? 1 : -1;
      let edge = L.pathWidth / 2;
      for (const k of L.data.path.pockets) {
        const u = (z - k.z0) / (k.z1 - k.z0);
        if (u > 0 && u < 1) edge += (k.width * 0.48 - edge) * Math.sin(u * Math.PI) ** 2;
      }
      const x = L.pathXAtZ(z) + side * (edge - 0.04 + 4.25 * R() ** 1.67);
      if (L.data.surfaces.some((s) => Math.hypot((x - s.x) / s.rx, (z - s.z) / s.rz) < 1.06)) continue;
      if (Math.hypot(x + 3.65, z - 3.4) < 1.45 || Math.hypot(x + 2.6, z - 3.9) < 0.83) continue;
      const wind = 0.45 + 0.24 * Math.sin(z * 1.3 - x * 2.2),
        h = (0.08 + 0.13 * R()) * (1 + 0.37 * Math.sin(z * 1.2 + x)),
        sx = 0.24 + 0.37 * R();
      const tint = swatches[Math.floor(R() * swatches.length)];
      for (let j = 0; j < 11; j++) {
        const k = R() * 2 - 1,
          X = x + sx * k,
          Z = z + 0.24 * (R() - 0.5),
          Y = L.terrainY(X, Z) - 0.085;
        const w = 0.011 + R() * 0.016,
          H = h * (0.52 + 0.73 * R()),
          lean = (wind + k * 0.89) * H;
        p.push(X - w, Y, Z, X + lean, Y + H, Z - H * (0.13 + R() * 0.53), X + w, Y, Z);
        top.set(tint).multiplyScalar(0.25 + 0.71 * R());
        c.push(...foot, ...top, ...foot);
        weights.push(0, H, 0);
      }
    }
  }
  row.push(weights.length);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  geo.setAttribute('tip', new T.Float32BufferAttribute(weights, 1));
  const mat = gfx.basic(0xffffff, { vertexColors: true, side: T.DoubleSide });
  const prev = mat.onBeforeCompile,
    clock = { value: 0 };
  mat.customProgramCacheKey = () => 'field-sedge';
  mat.onBeforeCompile = (sh) => {
    prev(sh);
    sh.uniforms.grassTime = clock;
    sh.vertexShader =
      'uniform float grassTime;attribute float tip;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `
  #include <begin_vertex>
  float phase=grassTime*1.85+position.z*1.57-position.x*.64;
  transformed.x+=tip*(.12*sin(phase)+.04*sin(phase*2.47));
  `,
      );
  };
  geo.setDrawRange(0, 0);
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.name = 'Roadside grass';
  gfx.scene.add(mesh);
  return (t, z) => {
    const offset = Math.floor(-z) + 9,
      at = (i) => row[Math.max(0, Math.min(row.length - 1, i))];
    geo.setDrawRange(at(offset - 10), at(offset + 31) - at(offset - 10));
    clock.value = t;
  };
}
// Adapted three.quarks tile_fragment: use the existing 60 points as billboards
// and crossfade two small sprites. No emission pass or new particle system.
function weather(gfx, dust, verge) {
  const atlas = document.createElement('canvas');
  atlas.width = 128;
  atlas.height = 64;
  const ctx = atlas.getContext('2d');
  for (const i of [0, 1]) {
    const x = 32 + i * 64,
      r = i ? 16 : 30,
      gradient = ctx.createRadialGradient(x, 32, 0, x, 32, r);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(0.24, '#ffefe2cb');
    gradient.addColorStop(1, '#ffcf8100');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - 32, 0, 64, 64);
  }
  const sheet = { value: new T.CanvasTexture(atlas) },
    time = { value: 0 },
    mat = dust.material;
  mat.size = 0.096;
  mat.opacity = 0.77;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.sparkAtlas = sheet;
    sh.uniforms.sparkTime = time;
    sh.vertexShader =
      'uniform float sparkTime;varying float glint;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `
  #include <begin_vertex>
  glint=.5+.5*sin(sparkTime*2.3+float(gl_VertexID)*13.78);`,
      );
    sh.fragmentShader =
      'uniform sampler2D sparkAtlas;varying float glint;\n' +
      sh.fragmentShader.replace(
        '#include <map_particle_fragment>',
        `
  vec2 tile=gl_PointCoord*vec2(.5,1.);
  diffuseColor*=mix(texture2D(sparkAtlas,tile),texture2D(sparkAtlas,tile+vec2(.5,0.)),glint);
  `,
      );
  };
  mat.needsUpdate = true;
  const tick = gfx.orchardTick;
  gfx.orchardTick = (t, x, z) => {
    tick(t, x, z);
    time.value = t;
    verge(t, z);
  };
}
