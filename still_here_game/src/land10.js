import { trackGap } from './westmarch.js?v=31';
import {grassBatch,grassFade} from './grassHorizon.js?v=1';
import {readShadow} from './hearthShade.js?v=1';
import {roadBytes} from './streets18.js?v=1';
import {street,verge} from './lanes11.js?v=1';
import * as T from 'three';
import { loadWorldTexture } from 'sh/world_tex';
import { zoneAt } from 'sh/openworld_data';

// turf, snow, wet ground, worked stone, trail intensity, trail half-width
const regions = {
  Z1: [1, 0, 0.08, 0.1, 1, 1.38],
  Z2: [0.85, 0, 1, 0, 0.45, 0.88],
  Z3: [0.05, 0, 0.08, 1, 1, 2.12],
  Z4: [0.19, 0.06, 0, 0.18, 0.94, 1.68],
  Z5: [0, 0.96, 0.05, 0, 0.15, 0.91],
  Z6: [0, 0.78, 0.36, 0.17, 0.56, 1.08],
  Z7: [0.04, 0, 0, 0.21, 0.78, 1.46],
  Z8: [0.19, 0, 0.76, 0.92, 0.86, 1.78],
  Z9: [0.77, 0, 0.35, 0.11, 0.55, 1.04],
  Z10: [0.24, 0, 0.13, 0.51, 0.72, 1.42],
  Z11: [0, 0.73, 0.15, 0.28, 0.9, 1.54],
  Z12: [0, 0.92, 0.23, 0.91, 0.84, 2.24],
};

// Worn ground is paint, not a new navigation path. Anchor it on the
// existing approaches and pass centres. Fade it before zone boundaries.
// Short bends around fixed landmarks keep both ends of a flight of stairs accessible.
// Values are lateral offsets, relative to the unbent road guide in metres.
const bends = {
  Z1: [[1150, -1.05]],
  Z3: [[100, -3.8]],
  Z4: [[-920, -3.4], [-1160, 6.3], [-1620, -4.7], [-1880, 10.5]],
  Z5: [[-2420, 8]],
  Z6: [[-3820, 7]],
  Z7: [[280, 5], [-40, -6.2], [-380, 6.4]],
  Z10: [[-420, 8]],
  Z11: [[-2580, -6.4], [-2950, 6.2], [-3380, -5]],
  Z12: [[-4180, -12]],
};
function guideX(z, zone) {
  const home = zone.passCorridor?.x ?? zone.spawn[0];
  const turns = bends[zone.id];
  if (turns) for (const [at, shift] of turns) {
    const t = Math.max(0, Math.abs(z - at) - 5) / Math.max(12, Math.abs(shift) * 2.8);
    if (t < 1) return home + shift * (1 - t * t * (3 - 2 * t));
  }
  return home;
}
export const halfWidth = zone => regions[zone.id][5];
export function trail(x, z, zone) {
  const [, az] = zone.spawn;
  const home = guideX(z, zone);
  const bend = zone.passCorridor ? 0.32 : 1;
  const u = z - az;
  const offset = bend * (2.1 * Math.sin(u * 0.126) + 0.47 * Math.sin(u * 0.323) + 3.3 * Math.sin(u * 0.047));
  const range = zone.passCorridor
    ? Math.max(zone.passCorridor.zEnd - z, z - zone.passCorridor.zStart, 0)
    : zone.id === 'Z1' && u > 0 ? u - 405 : Math.abs(u) - 130;
  const dx = x - home - offset;
  // Fade before a signed distance from a different zone can interpolate across zero.
  return [dx, Math.max(0, Math.min(1, 1 - range / 55, (16 - Math.abs(dx)) / 7))];
}
export function surfaceData(geo, x0, z0) {
  const a = geo.attributes.position;
  const village = new Float32Array(a.count*4);
  const biomes = new Float32Array(a.count * 4),
    lane = new Float32Array(a.count * 4),
    guide = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) {
    const x = x0 + a.getX(i),
      z = z0 + a.getZ(i),
      zone = zoneAt(x, z),
      r = regions[zone.id] ?? regions.Z1;
    const [d, fade] = trail(x, z, zone);
    const route=street(x,zone);
    if(route){
      const [mid,slope,end]=route;
      village.set([Math.min(12,Math.max(-12,(z-mid)/Math.hypot(1,slope))),slope,end,0],i*4);
    }else village.set([12,0,12,0],i*4);
    guide.set([guideX(z, zone), zone.spawn[1], zone.passCorridor ? 0.32 : 1], 3 * i);
    biomes.set(r.slice(0, 4), 4 * i);
    lane.set([Math.max(-16, Math.min(16, d)), fade * r[4], r[5], zone.id === 'Z7' ? 1 : -Math.max(0,1-trackGap(x,z)/3.4)], 4 * i);
  }
  geo.setAttribute('district',new T.BufferAttribute(village,4));
  geo.setAttribute('landClimate', new T.BufferAttribute(biomes, 4));
  geo.setAttribute('landGuide', new T.BufferAttribute(guide, 3));
  geo.setAttribute('landTrail', new T.BufferAttribute(lane, 4));
}
const vary = 'varying vec4 ward; varying vec2 fieldXZ; varying vec4 climate; varying vec4 way; varying vec3 guide;\n';
const layers = `
vec2 p=fieldXZ;
float turf=climate.x, frost=climate.y, bog=climate.z, paved=climate.w;
vec3 pool=texture2D(sward,mat2(.8,.6,-.6,.8)*p/25.1).rgb;
float patchiness=clamp((pool.g-.19)*4.25,0.,1.);
vec2 warp=(pool.rg-.30)*.69;
vec2 mead=mat2(.96,-.28,.28,.96)*(p+warp)/4.7;
vec2 crag=mat2(.8,.6,-.6,.8)*(p+.62*warp)/5.34;
vec2 track=(p+.46*warp)/3.24;
vec3 m=texture2D(sward,mead).rgb;
vec3 r=texture2D(rocks,crag).rgb;
vec3 l=texture2D(pavers,track).rgb;
vec3 a=texture2D(swardN,mead).rgb;
vec3 b=texture2D(rocksN,crag).rgb;
vec3 c=texture2D(paversN,track).rgb;
vec3 grass=texture2D(brush,mead*1.33).rgb;
float mh=dot(m,vec3(.43,.5,.07)), rh=dot(r,vec3(.45,.43,.12)), lh=dot(l,vec3(.46,.44,.10));
float scatter=patchiness-.46+(rh-.22)*1.36;
float line=abs(way.x+warp.g*.84);
float margin=(line-way.z)+scatter*.74+(mh-.295)*1.35;
// A stone belongs to the path if its centre falls inside the verge.
vec3 shape=texture2D(bounds,track).rgb;
bool inTown=abs(p.x+650.)<32. && abs(p.y-1148.)<48.;
float localGap=inTown?texture2D(streets18,(p-vec2(-682.,1100.))/vec2(64.,96.)).r*4.-2.:99.;
float spur=min(localGap,max(abs(ward.x),ward.z)-1.36);
float gap=min(abs(way.x)-way.z,spur);
float route=max(way.y,1.-smoothstep(.1,.58,spur));
float centreGap=gap;
if(abs(gap)<.75 && route>.0){
 // Evaluate the same trail equation as trail() at a stable world point,
 // even when the stone straddles two triangles in a bend.
 vec2 anchor=track*3.24+(shape.gb*255.-128.)*(3.24/1024.);
 float u=anchor.y-guide.y;
 float curve=guide.z*dot(vec3(2.1,.47,3.3),sin(u*vec3(.126,.323,.047)));
 vec2 normal2=normalize(vec2(-ward.y,1.));
 float other=max(abs(ward.x+dot(anchor-p,normal2)),ward.z)-1.36;
 if(inTown)other=min(other,texture2D(streets18,(anchor-vec2(-682.,1100.))/vec2(64.,96.)).r*4.-2.);
 centreGap=min(way.y>0.?abs(anchor.x-guide.x-curve)-way.z:99.,other);
}
float aa=clamp(fwidth(shape.r)*.55,.045,.26);
float footprint=smoothstep(.5-aa,.5+aa,shape.r);
float whole=1.-step(.0,centreGap);
float core=1.-smoothstep(-.53,-.24,gap);
float face=whole*footprint;
float road=route*max(core,face);
float edgeZone=smoothstep(-.54,-.30,gap);
float edgeFace=face*edgeZone*route;
float rim=whole*(1.-smoothstep(.49,.83,shape.r))*edgeZone*route;
float joint=rim*smoothstep(.04,.43,shape.r);
float side=smoothstep(-1.0,.26,margin)*(1.-smoothstep(.24,1.25,margin))*way.y;
float stone=smoothstep(-.29,.27,scatter+.08-turf*.34);
float loss=smoothstep(.0,.56,scatter+(lh-.4)*2.25);
float broken=mix(.42,1.,loss);
float cobble=clamp(road*broken+paved*.72*smoothstep(.14,.68,patchiness+lh-.39),0.,1.);
cobble=max(cobble,edgeFace*.54);

float grain=clamp((mh-.29)*3.8+.46,0.,1.);
vec3 veld=mix(vec3(.15,.102,.081),vec3(.248,.315,.212),grain);
veld=mix(veld,vec3(.099,.161,.118)+vec3(.136,.135,.058)*grain,bog*.89);
veld+=vec3(.11,.18,.11)*grass.g-.087*grass.r;
vec3 shale=vec3(.093,.083,.079)+vec3(.62,.6,.53)*rh;
vec3 clay=mix(vec3(.104,.077,.069),vec3(.335,.263,.17),grain);
vec3 soil=mix(clay,veld,turf);
soil=mix(soil,shale,stone);
soil=mix(soil,vec3(.254,.241,.211)*(.54+grain*.79),road*.85);
vec3 slab=mix(vec3(.115,.111,.114),vec3(.414,.404,.399),smoothstep(.275,.55,lh));
// Preserve mottling on exposed stones, including the darker ones.
vec3 outer=vec3(.313,.304,.294)+.69*(lh-.41)+.11*(rh-.24);
slab=mix(slab,outer,edgeFace*.76);
soil=mix(soil,slab,cobble);
soil*=1.-.14*joint;
vec3 localTint=clamp(sqrt(max(vColor.rgb,vec3(.001)))*2.56,vec3(.39),vec3(1.43));
soil*=mix(vec3(1.),localTint,.50);
soil*=mix(vec3(1.),vec3(.80,.93,1.12),turf);
// Warm, broken dirt across the western peat. Positive w still denotes salt.
float wear=smoothstep(.24,.81,-way.w+.25*(grass.r-.45));
soil=mix(soil,clay*(.64+.62*grain)+vec3(.066,.042,.018)*rh,wear*.91);
float salt=max(0.,way.w)*smoothstep(.21,.79,rh+mh+scatter*.64-road*.4);
soil=mix(soil,vec3(.56,.50,.42)*(1.18-rh),salt*.86);
soil=mix(soil,vec3(.23,.201,.175)*(.72+mh),paved*clamp(.5-rh,.0,.37));
float snow=smoothstep(.18,.94,frost*1.25+.25*scatter-.47*road-.34*stone-.21*cobble);
vec3 cold=mix(vec3(.137,.19,.247),vec3(.53,.623,.696),clamp(mh*1.9+rh*.6,0.,1.));
soil=mix(soil,cold,frost*(1.-snow)*.72);
soil=mix(soil,vec3(.61,.69,.764)+.36*(mh-.29)+.18*(rh-.23),snow);
float wet=bog*smoothstep(.12,.77,1.-patchiness+warp.g);
soil*=1.-.21*wet;
soil*=.90+.20*patchiness-.16*side;
soil*=1.-ward.w*(.73+.31*grass.r);
soil+=max(0.,-ward.w)*vec3(.21,.092,.022);
vec2 fine=mat2(.96,.28,-.28,.96)*(a.rg-.5);
fine=mix(fine,mat2(.8,-.6,.6,.8)*(b.rg-.5),stone);
fine=mix(fine,c.rg-.5,cobble);
fine*=1.66-.88*snow-.79*wet;
float mist=smoothstep(10.,31.,length(p-uPlayer));
diffuseColor.rgb*=pow(max(soil,vec3(.018)),vec3(2.18));
`;
export async function terrainPaint(material, moor, hearth) {
  if (new URLSearchParams(location.search).get('materials') === '0') return false;
  const loader = new T.TextureLoader();
  const maps = {
    sward: 'meadow-color.jpg',
    swardN: 'meadow-detail.jpg',
    rocks: 'outcrop-color.jpg',
    rocksN: 'outcrop-detail.jpg',
    pavers: 'lane-color.jpg',
    bounds: 'lane-bounds.png',
    paversN: 'lane-detail.jpg',
    brush: 'strokes.png',
  };
  const textures = {};
  try {
    await Promise.all(
      Object.entries(maps).map(async ([k, f]) => {
        const url = './assets/field07/' + f;
        const tex = k === 'bounds'
          ? await loader.loadAsync(url).then((t) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.NoColorSpace; t.anisotropy = 2; return t; })
          : await loadWorldTexture(url, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, colorSpace: T.NoColorSpace, anisotropy: 2 });
        textures[k] = { value: tex };
      }),
    );
  } catch (e) {
    console.warn('Ground materials unavailable', e);
    return false;
  }
  const lanes=new T.DataTexture(roadBytes(),160,240,T.RedFormat,T.UnsignedByteType);
  lanes.minFilter=lanes.magFilter=T.LinearFilter;
  lanes.needsUpdate=true;
  textures.streets18={value:lanes};
  const prev = material.onBeforeCompile;
  material.customProgramCacheKey = () => hearth ? 'hearth-ground-2' : moor ? 'land10-moor' : 'land10-border';
  material.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    Object.assign(shader.uniforms, textures, moor, hearth);
    const groundVary = hearth ? 'varying float groundLevel;\n' : '';
    shader.vertexShader =
      groundVary + vary +
      'attribute vec4 district;attribute vec4 landClimate;attribute vec4 landTrail;attribute vec3 landGuide;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
   ${hearth?'groundLevel=(modelMatrix*vec4(position,1.)).y;':''}
   ward=district;fieldXZ=(modelMatrix*vec4(position,1.)).xz;climate=landClimate;way=landTrail;guide=landGuide;`,
      );
    shader.fragmentShader =
      groundVary + vary +
      (hearth ? readShadow : '') +
      (moor ? 'uniform float moorWeight, daylight; uniform vec2 shadeCentre; uniform sampler2D shadeMap;\n' : '') +
      'uniform vec2 uPlayer;uniform sampler2D ' +
      Object.keys(textures).join(',') +
      ';\n' +
      shader.fragmentShader
        .replace('#include <map_fragment>', layers)
        .replace('#include <color_fragment>', '')
        .replace(
          '#include <roughnessmap_fragment>',
          `
    float roughnessFactor=clamp(mix(mix(a.b,b.b,stone),c.b,cobble)-.40*wet-.08*frost,.41,.99);
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    normal=normalize(normal+mat3(viewMatrix)*vec3(fine.x,0.,fine.y));
   `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    outgoingLight=totalDiffuse+min(totalSpecular,vec3(.048))*(.19+.36*wet);
    outgoingLight+=max(0.,-ward.w)*vec3(.173,.062,.014)*(.79+.41*grain);
    ${moor ? `
    if(moorWeight>0.){
      vec2 delta=p-uPlayer;
      float radius=length(delta);
      vec3 mask=texture2D(shadeMap,.5+(p-shadeCentre)/48.).rgb;
      mask*=1.-smoothstep(14.,19.,radius);
      // Break up damp flagstones and moss with broad washes of lichen and exposed peat.
      float drift=smoothstep(.17,.79,patchiness*.54+grain*.24+.26*sin(p.x*.84+p.y*.47+4.*mh));
      float openTurf=(1.-cobble)*(1.-.67*stone);
      vec3 light=outgoingLight;
      vec3 peat=mix(vec3(1.04,.89,.91),vec3(2.38,1.83,.90),drift);
      vec3 stoneHue=mix(vec3(.92,1.02,1.17),vec3(1.53,1.36,1.12),smoothstep(.26,.55,lh));
      light*=mix(stoneHue,peat,openTurf);
      // Keep existing pools of lamplight. Pick out facets on the lit side of each stone.
      light+=vec3(.024,.024,.025)*smoothstep(.27,.6,lh)*cobble*(.6+.4*daylight);
      light+=vec3(.016,.019,.012)*openTurf*(.1+grain)*(.5+.5*daylight);
      ${hearth ? `
      float blocked=shelter(vec3(p.x,groundLevel,p.y),vec3(0.,1.,0.));
      // Preserve the lantern pools when a roof eclipses the key light.
      light*=mix(vec3(1.),vec3(.39,.49,.66),max(mask.r*.83,blocked*(.64+.36*daylight))*(1.-.68*mask.g));
      ` : 'light*=mix(vec3(1.),vec3(.46,.56,.71),mask.r);'}
      ${hearth?.moorPolish ? `
      float wick=mask.g*mask.g;
      light+=vec3(.215,.075,.012)*mix(mask.g,wick,.46)*(.55+.78*grain)*(1.-.78*daylight);
      ` : 'light+=mask.g*vec3(.16,.061,.009)*(.64+.56*grain)*(1.-.45*daylight);'}
      ${hearth?.moorPolish ? `
      // Eroded earth at the root, patchy lichen along the damp outer edge.
      float fringe=smoothstep(.025,.41,mask.b)*(1.-smoothstep(.48,.91,mask.b));
      float moss=smoothstep(.26,.61,grain*.39+patchiness*.47+mh*.26);
      vec3 rim=mix(vec3(1.32,.77,.57),vec3(.88,1.34,.64),moss);
      light*=mix(vec3(1.),rim,fringe*(1.-cobble*.81));
      light*=1.-.73*mask.b;` : 'light*=1.-mask.b*.68;'}
      vec2 contact=delta/vec2(.42,.27);
      light*=1.-.71*exp(-dot(contact,contact));
      light*=1.-.31*smoothstep(5.,12.,radius);
      outgoingLight=mix(outgoingLight,light,moorWeight);
    }
    outgoingLight=mix(outgoingLight,fogColor,mix(.37,.74,moorWeight)*mist);
    ` : 'outgoingLight=mix(outgoingLight,fogColor,.37*mist);'}
    #include <opaque_fragment>`,
        );
  };
  material.needsUpdate = true;
  return true;
}

// One small follow patch. Roots stay in world space across streamed tile
// boundaries. Only exposed turf receives strokes, never a road or the ice.
export function drawSedge(gfx, height) {
  const cap = 6600,
    geo = new T.BufferGeometry(),
    coords = new Float32Array(cap * 9),
    colors = new Float32Array(cap * 9);
  const attrib = (name, array) =>
    geo.setAttribute(name, new T.BufferAttribute(array, 3).setUsage(T.DynamicDrawUsage));
  const roots = new Float32Array(cap * 9);
  attrib('rootPoint', roots);
  attrib('position', coords);
  attrib('color', colors);
  const mat = gfx.basic(0xffffff, { vertexColors: true, side: T.DoubleSide });
  const clock = { value: 0 },
    tone = { value: 1 },
    base = mat.onBeforeCompile;
  const crest={value:0};
  mat.customProgramCacheKey = () => 'sedgeHorizon';
  mat.onBeforeCompile = (sh, renderer) => {
    base(sh, renderer);
    sh.uniforms.ripple = clock;
    sh.uniforms.crest=crest;
    sh.uniforms.grassLight = tone;
    sh.vertexShader =
      'attribute vec3 rootPoint;uniform float ripple,crest;uniform float grassLight;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    float dist=distance(rootPoint.xz,uPlayer);
    float heightScale=1.-mix(smoothstep(6.4,11.25,dist),${grassFade},crest);
    transformed=mix(rootPoint,position,heightScale);
    if(gl_VertexID%3==1){
     transformed.x+=heightScale*.035*(sin(position.z*1.6+ripple)+.35*sin(position.x*3.1-ripple*2.));
     
    }
    vColor.rgb*=grassLight;
   `,
      );
  };
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.name = 'Moor sedge';
  gfx.scene.add(mesh);
  let lastX, lastZ;
  const batch=grassBatch(mesh);
  return (dt, x, z, field, sight) => {
    clock.value += dt * 1.38;
    tone.value =
      0.29 + gfx.lights.hemi.intensity * 0.21 + gfx.lights.moon.color.r * gfx.lights.moon.intensity * 0.16;
    let n = 0,
      seed = 0;
    const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296;
    function cell(i,j){
        const zone = zoneAt(i, j),
          type = regions[zone.id] ?? regions.Z1;
        if (type[0] < 0.23) return;
        seed = Math.imul(i, 73856093) ^ Math.imul(j, 19349663);
        const wave = 0.5 + 0.27 * Math.sin(i * 0.62 + j * 0.87) + 0.18 * Math.cos(j * 1.61 - i * 0.9);
        for (let cl = 0; cl < 2; cl++) {
          const px = i + rand(),
            pz = j + rand();
          const [d, fade] = trail(px, pz, zone);
          const edge = Math.abs(d) - type[5];
          if ((fade > 0.2 && edge < 0.17)||verge(px,pz,zone)<.15) continue;
          if (Math.abs(px+635.97)<3.12 && Math.abs(pz-1154.37)<2.5) continue; // Smithy floor
          if (rand() > (0.23 + wave * 0.89) * type[0] + (fade > 0.2 && edge < 0.82 ? 0.4 : 0)) continue;
          const y = height(px, pz),
            h = 0.105 + 0.13 * rand() + 0.12 * type[2] + 0.08 * wave;
          const tint = rand(),
            glow = 0.042 + rand() * 0.131;
          const blades = 4 + Math.floor(4 * rand());
          for (let k = 0; k < blades && n < cap; k++) {
            const lean = rand() * 2 - 1,
              sx = px + lean * 0.145,
              sz = pz + (rand() - 0.5) * 0.28,
              w = 0.011 + 0.018 * rand(),
              tall = h * (0.58 + 0.64 * rand()),
              shade = glow * (0.5 + 0.61 * rand());
            roots.set([sx, y - 0.054, sz, sx, y - 0.054, sz, sx, y - 0.054, sz], 9 * n);
            coords.set(
              [
                sx - w,
                y - 0.054,
                sz,
                sx + (0.23 + lean * 0.76) * tall,
                y + tall,
                sz - tall * 0.38,
                sx + w,
                y - 0.054,
                sz,
              ],
              9 * n,
            );
            colors.set(
              [
                0.01,
                0.012,
                0.008,
                shade * (0.58 + 0.57 * tint),
                shade * (0.94 + 0.14 * tint),
                shade * (0.38 + 0.24 * type[2]),
                0.013,
                0.016,
                0.009,
              ],
              9 * n++,
            );
          }
        }
      }
    crest.value=field?1:0;
    if(field){
      lastX=lastZ=undefined;
      for(const p of field.tiles.values()){
        if(!p.visible)continue;
        if(!p.sedge){
          n=0;
          const ends=[];
          for(let i=p.i;i<p.i+4;i++)for(let j=p.j;j<p.j+4;j++){
            cell(i,j);
            if(j&1)ends.push(n*3);
          }
          p.sedge=batch.capture(n*3,ends);
        }
        batch.include(p.sedge,sight);
      }
      batch.draw();
      mesh.visible=mesh.geometry.drawRange.count>0;
      return;
    }
    mesh.geometry=geo;
    const cx = Math.floor(x / 3) * 3,
      cz = Math.floor(z / 3) * 3;
    if (lastX === cx && lastZ === cz) return;
    lastX = cx;
    lastZ = cz;
    // Stable disc about the centre of this 3 m cell. Include the half
    // diagonal and blade lean so the outer, invisible cells can roll over.
    for (let i=cx-13;i<=cx+15;i++)
      for(let j=cz-13;j<=cz+15;j++){
        if ((i-cx-1)**2+(j-cz-1)**2>14.4**2) continue;
        cell(i,j);
      }
    geo.setDrawRange(0, n * 3);
    mesh.visible = n > 0;
    for (const attr of Object.values(geo.attributes)) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, n * 9);
      attr.needsUpdate = true;
    }
  };
}
