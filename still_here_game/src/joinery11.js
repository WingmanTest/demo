import {markPiece, finishTown, houseTrim} from './hearthPaint.js?v=2moor';
import {mill,flour,forge} from './trades18.js?v=1';
// Reusable, metre-scale façades. One baked draw per design, including fittings.
import * as T from 'three';
import { loadWorldTextureUniform } from 'sh/world_tex';
import { paint } from './homestead.js?v=23';
import { rng } from 'sh/util';
const pi = Math.PI,
  ink = 0x201b20,
  oak = 0x50352d,
  lit = 0xff7819,
  ash = 0x80573b,
  brass = 0xb98a48;
const pick = (R, a) => a[Math.floor(R() * a.length)];
const slate = [0x313342, 0x3c3c48, 0x3d3644, 0x51414a, 0x433943, 0x493f4b];
const wine = [0x592733, 0x6b3036, 0x60303a, 0x7a3c3a, 0x512937];
const stone = [0x625650, 0x696466, 0x625e59, 0x595356, 0x494447, 0x797067];

export function townMaterial(gfx, clock) {
  const m = gfx.lambertFade(0xffffff, { vertexColors: true, side: T.DoubleSide });
  const base = m.onBeforeCompile;
  const grain = loadWorldTextureUniform('./assets/grove08/wood.jpg', { flipY: false, anisotropy: 2 });
  m.defaultAttributeValues={hearthTag:[0,0,0,0]};
  m.customProgramCacheKey = () => gfx.hearth ? 'hearth-gables2' : 'paintedGables12';
  m.onBeforeCompile = (s) => {
    base(s);
    s.uniforms.oakSheet = grain;
    s.uniforms.tick = clock;
    s.vertexShader =
      'uniform float tick;varying vec3 houseP;varying vec3 houseN;varying float clearance;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       houseP=position;houseN=normal;
       // Clear the roof nearest the eye from any bearing. Use the same
       // origin for each part, so a wall cannot float above a faded roof.
       vec4 center=vec4(0.,0.,0.,1.);
       #ifdef USE_INSTANCING
        center=instanceMatrix[3];
       #endif
       vec2 towardEye=normalize(cameraPosition.xz-uPlayer);
       vec2 offset=(modelMatrix*center).xz-uPlayer;
       float along=dot(offset,towardEye);
       float across=abs(dot(offset,vec2(-towardEye.y,towardEye.x)));
       clearance=1.-smoothstep(1.3,2.94,along)*(1.-smoothstep(1.75,3.42,across));
       // Only the suspended discs and links extend this far past the porch.
       if(position.z>3.23 && position.z<3.72 && position.x<-.5 && position.x> -1.51 &&
          position.y<2.97 && position.y>1.73) {
         float swing=.084*sin(1.91*tick)+.033*sin(3.27*tick+.28);
         vec2 pivot=vec2(2.94,3.48);
         transformed.yz=pivot+mat2(cos(swing),sin(swing),-sin(swing),cos(swing))*(position.yz-pivot);
       }`,
      );
    s.fragmentShader =
      'uniform sampler2D oakSheet;uniform float tick;varying vec3 houseP;varying vec3 houseN;varying float clearance;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
 #include <color_fragment>
 vec3 n=abs(houseN);
 vec2 st=n.y>.75?houseP.xz:vec2(n.z>n.x?houseP.x:houseP.z,houseP.y);
 vec2 a=st*vec2(.54,.37);
 vec3 grain=textureGrad(oakSheet,vec2(.007,.507)+fract(a)*.486,dFdx(a)*.486,dFdy(a)*.486).rgb;
 float pigment=clamp(.9+2.65*(grain.r-.32),.43,1.46);
 diffuseColor.rgb*=pigment*mix(.57,1.,smoothstep(-.1,1.,houseP.y));
 // Only the glass and flame vertices have a saturated red channel.
 if(vColor.r>.99) {
   float fire=.67+.22*sin(houseP.x*2.2+houseP.z*1.7+houseP.y*2.5)+.03*sin(tick*3.+houseP.x)+.02*sin(tick*7.2+houseP.y);
   totalEmissiveRadiance+=vec3(2.15,.58,.063)*fire;
   diffuseColor.rgb*=.19;
 }
 float cover=smoothstep(3.2,8.6,vFadeZ)*mix(clearance,1.,smoothstep(8.85,11.92,vFadeZ));
 if(cover<1. && fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>cover)discard;
 `,
        )
        .replace(
          '#include <fog_fragment>',
          '#include <fog_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.47*smoothstep(16.,46.,vFadeZ));',
        );
    if(gfx.hearth) finishTown(s,gfx.hearth);
  };
  return m;
}

function kit(gfx, seed, far) {
  const P = paint(gfx),
    R = rng(seed),
    { box: B, beam: L, tri: T, oval: O } = P;
  const timber = (a, b, w, c = oak) => L(a, b, w, w, c, 5);
  function glass(x, y, z, s = 1) {
    B(x, y, z, 0.23 * s, 0.34 * s, 0.23 * s, lit);
    for (const u of [-1, 1])
      for (const v of [-1, 1]) B(x + 0.117 * u * s, y, z + 0.117 * v * s, 0.028 * s, 0.37 * s, 0.028 * s, ink);
    B(x, y - 0.194 * s, z, 0.32 * s, 0.06 * s, 0.32 * s, ink);
    B(x, y + 0.186 * s, z, 0.34 * s, 0.06 * s, 0.34 * s, brass);
    L([x, y + 0.21 * s, z], [x, y + 0.35 * s, z], 0.264 * s, 0.055 * s, ink, 4);
  }
  function banner(x, y, z, w, h) {
    B(x, y, z, w, h, 0.05, 0x712234);
    for (const a of [-0.47, 0.47]) B(x + w * a, y, z + 0.03, 0.035, h, 0.04, brass);
    for (const a of [-1, 1]) {
      T(
        [x, y - h * 0.37, z + 0.031],
        [x + a * w * 0.48, y - h * 0.5, z + 0.031],
        [x + a * w * 0.43, y - h * 0.79, z + 0.04],
        0x732036,
      );
      timber([x, y - h * 0.2, z + 0.04], [x + a * w * 0.27, y, z + 0.04], 0.024, brass);
      timber([x + a * w * 0.27, y, z + 0.04], [x, y + h * 0.2, z + 0.04], 0.024, brass);
    }
    timber([x, y - h * 0.3, z + 0.046], [x, y + h * 0.31, z + 0.046], 0.027, brass);
    B(x, y + h * 0.5, z, w + 0.24, 0.06, 0.08, ash);
  }
  const panes=[],cladding=[],shingles=[];
  function window(x, y, z, w, h, angle = 0, shutters = false) {
    const f = (i, j, k, a, b, d, c) =>
      B(
        x + Math.cos(angle) * i + Math.sin(angle) * k,
        y + j,
        z - Math.sin(angle) * i + Math.cos(angle) * k,
        a,
        b,
        d,
        c,
        [0, angle, 0],
      );
    f(0, 0, 0, w + 0.23, h + 0.21, 0.12, ink);
    const start=P.count();
    f(0, 0, 0.065, w, h, 0.055, lit);
    panes.push([start,P.count()]);
    if (far) {
      f(0, 0, 0.14, 0.066, h + 0.06, 0.066, ink);
      f(0, 0, 0.16, w, 0.068, 0.065, ink);
      return;
    }
    for (let i = -1; i <= 1; i++) f(i * w * 0.5, 0, 0.107, i ? 0.067 : 0.043, h + 0.12, 0.068, oak);
    for (const i of [-0.19, 0.17]) f(0, i * h, 0.113, w, 0.045, 0.06, ink);
    f(0, -h * 0.5 - 0.09, 0.108, w + 0.36, 0.11, 0.26, ash);
    f(0, h * 0.5 + 0.084, 0.09, w + 0.26, 0.1, 0.22, oak);
    if (shutters)
      for (const dir of [-1, 1]) {
        const u = dir * (w * 0.68 + 0.13);
        f(u, 0, 0.044, w * 0.34, h + 0.11, 0.09, 0x3e504d);
        for (const j of [-0.36, 0.36]) f(u, j * h, 0.103, w * 0.38, 0.077, 0.044, ink);
      }
  }
  function base(w, d, h) {
    B(0, (h - 0.86) / 2, 0, w, h + 0.86, d, 0x393339);
    if (!far)
      for (let j = 0; j < Math.ceil(h / 0.29) + 1; j++)
        for (let face = 0; face < 4; face++) {
          const length = face % 2 ? d : w;
          let u = -length * 0.5;
          while (u < length * 0.5 - 0.05) {
            const l = Math.min(length * 0.5 - u, 0.34 + R() * 0.65),
              x = u + l / 2,
              y = h - 0.155 - j * 0.29;
            const c = pick(R, stone);
            if (face % 2)
              B(((face - 2) * w) / 2, y, x, 0.1 + R() * 0.09, 0.271, l - 0.023, c, [R() * 0.05, 0, 0]);
            else
              B(x, y, ((face - 1) * d) / 2, l - 0.024, 0.275, 0.1 + R() * 0.09, c, [0, 0, 0.03 - R() * 0.06]);
            u += l;
          }
        }
  }
  function gable(w, d, e, r, colors) {
    // Overlapping, individually pitched slate courses and raised ridge caps.
    const span = w / 2 + 0.44,
      run = d / 2 + 0.46,
      rise = r + 0.24;
    const length = Math.hypot(span, rise),
      pitch = Math.atan2(rise, span),
      rows = Math.ceil(length / 0.37);
    for (const a of [-1, 1]) {
      const root = [a * span, e - 0.24, 0],
        tip = [0, e + r, 0];
      B(a * span * 0.5, e + r * 0.5 - 0.16, 0, length + 0.09, 0.16, run * 2, far ? colors[1] : ink, [
        0,
        0,
        -a * pitch,
      ]);
      if (!far)
        for (let j = 0; j < rows; j++) {
          const t = (j + 0.5) / rows,
            x = a * span * (1 - t),
            y = e - 0.24 + rise * t;
          let z = -run;
          while (z < run - 0.02) {
            const step = Math.min(run - z, 0.34 + 0.38 * R());
            const first=P.count();
            B(
              x + a * 0.06,
              y + 0.068 + 0.022 * R(),
              z + 0.5 * step,
              length / rows + 0.075,
              0.073,
              step - 0.012,
              pick(R, colors),
              [0, 0, -a * (pitch + 0.102 + R() * 0.05)],
            );
            shingles.push([first,P.count(),a]);
            z += step;
          }
        }
      for (const dir of [-run, run]) {
        timber([root[0] * 1.035, root[1] - 0.07, dir], [0, tip[1] + 0.08, dir], 0.142, oak);
        timber([root[0] * 1.045, root[1] - 0.03, dir + 0.057], [0, tip[1] + 0.12, dir + 0.057], 0.05, ash);
      }
      B(a * span, e - 0.28, 0, 0.21, 0.22, 2 * run + 0.21, oak);
    }
    for (let z = -run; z < run; z += 0.6)
      B(0, e + r + 0.1, z + 0.27, 0.36, 0.19, 0.62, pick(R, colors), [0, 0, 0.16]);
  }
  return { P, R, B, L, T, O, far, panes, cladding, shingles, glass, banner, window, base, gable, timber };
}

function house(k, tall, blue, moss=false) {
  const { R, B, L, T, O, base, gable, glass, timber, window, banner } = k;
  const w = tall ? 5.1 : 4.45,
    d = tall ? 4.6 : 3.9,
    h = tall ? 5.37 : 3.35,
    r = tall ? 2.94 : 2.56;
  const wall = moss ? 0xb59775 : blue ? 0x8d8270 : tall ? 0xb29670 : 0x967555;
  const z = d * 0.5;
  base(w, d, 0.79);
  const first=k.P.count();
  B(0, (h + 0.73) / 2, 0, w, h - 0.73, d, wall);
  k.cladding.push([first,k.P.count()]);
  for (const a of [-1, 1]) {
    const f = z * a;
    const gableStart=k.P.count();
    T([-w / 2, h, f], [w / 2, h, f], [0, h + r, f], wall);
    k.cladding.push([gableStart,k.P.count()]);
    for (const u of [-1, 1]) {
      B((u * w) / 2, (h + 0.5) / 2, f, 0.24, h - 0.4, 0.24, oak);
      for (const y of tall ? [0.84, 3.12] : [0.84]) {
        timber([u * (w / 2 - 0.1), y + 0.15, f], [u * (w / 2 - 0.47), y + 0.54, f], 0.096, oak);
        timber([a * w * 0.5, y + 0.04, u * (z - 0.18)], [a * w * 0.5, y + 1, u * (z - 1.23)], 0.096, oak);
      }
      timber([0, h + 0.12, f], [u * 1.31, h + 1.17, f], 0.094, oak);
      B(u * 1.09, h + 0.59, f, 0.121, 1.3, 0.15, oak);
    }
    for (const y of tall ? [0.78, 2.96, h] : [0.78, h]) {
      B(0, y, f, w + 0.22, 0.22, 0.2, oak);
      B((a * w) / 2, y, 0, 0.21, 0.22, d + 0.18, oak);
      B(0, y + 0.093, f * 1.038, w + 0.15, 0.04, 0.06, ash);
    }
    B((a * w) / 2, (h + 0.7) / 2, 0, 0.19, h - 0.65, 0.19, oak);
    for (const u of [-0.49, 0.49]) {
      window(a * w * 0.5, 1.85, u * z, 0.65, 0.94, (a * pi) / 2, true);
      if (tall) window(a * w * 0.5, 4.02, u * z, 0.75, 1.18, (a * pi) / 2);
    }
    for (const u of [-0.74, 0.74]) B(u, (h + 0.6) / 2, f, 0.17, h - 0.62, 0.18, oak);
    B(0, h + r * 0.45, f, 0.13, r, 0.18, ink);
    window(0, h + 0.85, f, 0.51, 0.7, a < 0 ? pi : 0);
  }
  // Oak door with inset hinges, ring and a shingled porch.
  B(0, 1.28, z + 0.01, 1.54, 2.4, 0.19, ink);
  for (let j = -3; j <= 3; j++)
    B(j * 0.175, 1.24, z + 0.117, 0.163, 2.14, 0.13, pick(R, [0x5e3a28, 0x764431, 0x623926]));
  for (const y of [0.72, 1.85]) {
    B(-0.15, y, z + 0.201, 0.95, 0.087, 0.075, ink);
    O(0.305, y, z + 0.252, 0.057, 0.059, 0.04, brass);
  }
  O(0.41, 1.31, z + 0.23, 0.077, 0.088, 0.059, brass);
  for (let j = 0; j < 3; j++)
    B(0, 0.22 - j * 0.121, z + 0.185 + j * 0.26, 1.73 + j * 0.14, 0.235, 0.39, pick(R, stone));
  for (let i = -3; i <= 3; i++)
    B(i * 0.31, 2.59, z + 0.43, 0.3, 0.087, 1.08, slate[i + 3 === 6 ? 1 : i + 3], [0.27, 0, 0]);
  for (const a of [-1, 1]) {
    window(a * w * 0.31, 1.75, z, 0.74, 1.02, 0, true);
    if (tall) window(a * w * 0.31, 4.07, z, 0.93, 1.27, 0, true);
    timber([a * 0.82, 2.02, z], [a * 0.82, 2.55, z + 0.75], 0.069);
  }
  if (tall) {
    banner(0, 4.29, z + 0.15, 1.05, 1.73);
    if (!k.far) {
      // Wrought hook and the hanging, brass-rimmed sign of the grain sheaf.
      const x = -1.01;
      timber([x, 3.03, z], [x, 3.03, z + 1.58], 0.069, ink);
      timber([x, 3.55, z], [x, 3.03, z + 0.96], 0.045, ink);
      O(x, 3.03, z + 1.6, 0.109, 0.12, 0.117, brass);
      for (const a of [-1, 1])
        timber([x + a * 0.225, 2.94, z + 1.18], [x + a * 0.225, 2.56, z + 1.18], 0.017, ink);
      for (const [r, t, c] of [
        [0.47, 0.074, ink],
        [0.438, 0.082, brass],
        [0.396, 0.098, 0x36232a],
      ]) {
        L([x, 2.24, z + 1.18 - t], [x, 2.24, z + 1.18 + t], r, r, c, 12);
      }
      for (let i = -1; i <= 1; i++) {
        timber([x, 2.016, z + 1.3], [x + 0.133 * i, 2.44, z + 1.3], 0.015, brass);
        for (let j = 0; j < 3; j++)
          for (const a of [-1, 1]) {
            const u = x + 0.033 * i * (j + 2),
              y = 2.265 + j * 0.068;
            L([u, y, z + 1.306], [u + 0.049 * a + 0.026 * i, y + 0.069, z + 1.306], 0.026, 0.004, 0xe6b659, 4);
          }
      }
      B(x, 2.14, z + 1.31, 0.2, 0.042, 0.022, brass);
    }
  }
  glass(0.84, 2.06, z + 0.72, 0.98);
  if(moss){
    B(0,2.984,z+.18,4.46,.192,.32,oak);
    for(const side of [-1,1]){
      B(side*1.381,1.116,z+.175,1.04,.326,.315,ash);
      for(let i=0;i<7;i++){
        const u=side*1.381+(i-3)*.137;
        O(u,1.296+.05*R(),z+.221,.142,.114,.132,i%2?0x49512e:0x556243);
        O(u+.03,1.386+.078*R(),z+.261,.064,.07,.073,i%2?0xaa6338:0x883c46);
      }
    }
  }
  gable(w, d, h, r, moss?[0x30413c,0x36433f,0x3a4c46,0x48564b,0x44524c]:blue ? slate : wine);
  const x = (blue ? -1 : 1) * w * 0.296,
    top = h + r + 0.01;
  B(x, top - 1.51, -1.08, 0.77, 3.29, 0.81, 0x544744);
  for (let i = 0; i < 10; i++)
    B(x, top + 0.08 - i * 0.279, -1.08, 0.78 + 0.16 * R(), 0.264, 0.84 + 0.1 * R(), pick(R, stone));
  B(x, top + 0.24, -1.08, 1.05, 0.19, 1.05, ink);
  for (const u of [-0.19, 0.19]) L([x + u, top + 0.31, -1.08], [x + u, top + 0.72, -1.08], 0.145, 0.18, oak, 8);
}

function belfry(k) {
  const { R, B, L, O, base, timber, banner, window } = k;
  base(3.54, 3.54, 4.4);
  for (const y of [0.66, 3.92, 4.36, 6.8]) {
    B(0, y, 0, 3.98, 0.21, 3.98, ink);
    B(0, y + 0.134, 0, 3.82, 0.12, 3.82, ash);
  }
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      B(x * 1.52, 5.55, z * 1.52, 0.34, 2.52, 0.34, oak);
      for (const y of [4.8, 6.41]) B(x * 1.52, y, z * 1.52, 0.4, 0.15, 0.4, ink);
      for (const b of [0, 1])
        timber([x * 1.52, 5.61, z * 1.52], [x * (b ? 0.59 : 1.52), 6.7, z * (b ? 1.52 : 0.59)], 0.146, oak);
    }
  B(0, 6.36, 0, 3.18, 0.24, 0.26, oak);
  L([0, 5.02, 0], [0, 6.25, 0], 0.77, 0.39, 0x957245, 12);
  L([0, 4.96, 0], [0, 5.3, 0], 0.96, 0.644, brass, 12);
  O(0, 4.88, 0, 0.19, 0.24, 0.19, ink);
  for (let i = 0; i < 9; i++) {
    const w = 3.13 * (1 - i / 9) ** 1.55 + 0.29;
    L([0, 6.93 + i * 0.43, 0], [0, 7.48 + i * 0.43, 0], w, w * 0.64, pick(R, slate), 4);
  }
  L([0, 10.4, 0], [0, 12.31, 0], 0.145, 0.035, ink, 6);
  O(0, 11.32, 0, 0.21, 0.2, 0.21, brass);
  B(-0.48, 11.79, 0, 1, 0.37, 0.045, 0x7e2837, [0, 0, 0.09]);
  window(0, 2.54, 1.8, 0.63, 1.52);
  for (const a of [-1, 1]) banner(a * 1.08, 2.79, 1.944, 0.68, 1.82);
}
function counter(k,style) {
  const loaves=style==='stallBread',cloth=style==='stallCloth';
  const stripe=loaves?[0xa38d65,0x55604b,0x48503a]:cloth?[0xa98d71,0x323244,0x484c5d]:[0xae885a,0x732737,0x913847];
  const { B, R, glass, timber, O } = k;
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      B(1.4 * a, 1.1, 0.74 * b, 0.11, 3.12, 0.11, oak);
      timber([1.4 * a, 1.69, 0.74 * b], [0.7 * a, 2.45, 0.74 * b], 0.065, oak);
    }
  for (const b of [-1, 1]) {
    B(0, 2.39, b * 0.74, 3.12, 0.16, 0.16, oak);
    for (let i = -5; i <= 5; i++) {
      const color = stripe[i%4===0?0:i%2?1:2];
      B(i * 0.29, 2.61, b * 0.48, 0.293, 0.07, 1.16, color, [b * 0.45, 0, 0]);
      B(i * 0.29, 2.23, b * 1.01, 0.28, 0.25 + 0.13 * R(), 0.045, color);
    }
  }
  B(0, 0.3, 0.39, 2.71, 1.1, 0.66, ink);
  for (let j = -7; j <= 7; j++) B(j * 0.18, 0.43, 0.731, 0.17, 0.86, 0.09, pick(R, [ash, 0x674636, oak]));
  B(0, 0.92, 0.36, 2.95, 0.16, 0.98, ash);
  for (let j = -1; j <= 1; j++) {
    B(j * 0.83, 1.06, 0.36, 0.8, 0.22, 0.71, oak);
    if (loaves) {
      for(let row=0;row<2;row++)for(let col=0;col<2;col++){
        const x=j*.83+(col-.5)*.364,z=.204+row*.3;
        O(x,1.205,z,.184,.108,.134,col===row?0xb37b43:0x9c5829,null,!k.far);
        if(!k.far)for(let n=-1;n<=1;n++)B(x+n*.069,1.302-.01*Math.abs(n),z,.019,.014,.091,0xdab778,[0,-.41,0]);
      }
      continue;
    }
    if (cloth) {
      const yarn=[0x5a3445,0x4a6562,0xab8154,0x41455d,0x875943];
      for(let i=0;i<3;i++){
        const x=j*.83+(i-1)*.234,y=1.274+.053*(i%2),color=yarn[(i+2*j+2)%5];
        k.L([x,y,.06],[x,y,.698],.12,.12,color,10);
        k.L([x,y,.69],[x,y,.715],.058,.058,oak,9);
        k.L([x,y,.438],[x,y,.489],.124,.124,0xb8a171,10);
      }
      if(!k.far){
        B(j*.83,1.949,-.54,.55,.913,.043,yarn[j+2]);
        B(j*.83,1.573,-.509,.55,.052,.032,brass);
      }
      continue;
    }
    for (let i = 0; i < (k.far ? 4 : 21); i++)
      O(
        j * 0.83 + 0.64 * (R() - 0.5),
        1.19 + 0.1 * R(),
        0.36 + 0.47 * (R() - 0.5),
        0.095,
        0.098,
        0.09,
        pick(
          R,
          [
            [0x943d2b, 0x631d27],
            [0xaa7539, 0xb49745],
            [0x697035, 0x536038],
          ][j + 1],
        ),
      );
  }
  glass(1.31, 1.79, 0.82, 0.85);
}
export function makePiece(name, gfx, mat, far = false, decorate = false) {
  const k = kit(gfx, 561 + name.length, far),
    { B, L, O, R, glass, timber, banner } = k;
  if (name === 'mill') mill(k);
  else if (name === 'flour') flour(k);
  else if (name === 'forge') forge(k);
  else if (name === 'bell') belfry(k);
  else if (name.startsWith('stall')) counter(k,name);
  else if (name === 'lamp') {
    B(0, 1.22, 0, 0.185, 3.35, 0.203, oak, [0, 0, 0.015]);
    B(0.389, 2.71, 0, 1.15, 0.137, 0.152, ash);
    timber([0, 2.03, 0], [0.64, 2.72, 0], 0.066, oak);
    for (const y of [0.38, 2.18, 2.57, 2.83]) B(0, y, 0, 0.243, 0.086, 0.252, ink);
    B(0, 0.15, 0, 0.37, 0.59, 0.37, 0x554f49);
    B(0.83, 2.44, 0, 0.034, 0.46, 0.037, ink);
    glass(0.83, 1.99, 0, 1.2);
    O(0, 2.98, 0, 0.117, 0.16, 0.117, brass);
  } else if (name === 'rail') {
    for (let i = -1; i <= 1; i++) {
      const x = i * 1.72;
      B(x, 0.41, 0, 0.15, 1.74, 0.18, oak, [0.02, 0, 0.08 * R()]);
      B(x, 1.145, 0, 0.19, 0.12, 0.21, ink);
      if (i < 1)
        for (const y of [0.44, 0.89]) B(x + 0.86, y, 0, 1.82, 0.159, 0.132, ash, [0, 0, (R() - 0.5) * 0.121]);
    }
  } else if (name === 'barrels') {
    for (const [x, z, s] of [
      [-0.353, 0, 1],
      [0.38, -0.169, 0.82],
      [0.157, 0.512, 0.61],
    ]) {
      for (const a of [-1, 1]) {
        L([x, 0.48 * s, z], [x, (0.48 + a * 0.538) * s, z], 0.427 * s, 0.331 * s, ash, 12);
        for (const i of [0.19, 0.423]) {
          const rad = (0.45 - i * 0.174) * s;
          L([x, (0.45 + a * i) * s, z], [x, (0.525 + a * i) * s, z], rad, rad, ink, 12);
        }
      }
      for (let j = 0; j < 5; j++)
        B(
          x + (j - 2) * 0.112 * s,
          1.021 * s,
          z,
          0.105 * s,
          0.028 * s,
          (0.61 - 0.047 * (j - 2) ** 2) * s,
          j % 2 ? ash : 0x734831,
        );
    }
  } else if (name === 'pile') {
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 6 - j; i++) {
        const x = (i + j * 0.5 - 2.5) * 0.275,
          y = j * 0.236 + 0.095,
          z = R() * 0.17 + 0.515;
        L([x, y, -0.66], [x, y, z], 0.139, 0.138, pick(R, [oak, ink, 0x40322b]), 8);
        L([x, y, z], [x, y, z + 0.01], 0.107, 0.107, pick(R, [0xb28557, 0x8d6341, ash]), 8);
      }
  } else house(k, name.startsWith('inn'), name.endsWith('blue'),name==='housemoss');
  if(decorate && !far) {
    const inn=name.startsWith('inn');
    houseTrim(k,name,inn?5.1:4.45,inn?4.6:3.9,inn?5.37:3.35);
  }
  const geo = k.P.mesh(mat).geometry;
  if(gfx.hearth) markPiece(geo,name,k);
  if (!far && /^(inn|house|bell|stall|mill|forge)/.test(name)) geo.userData.distant = makePiece(name, gfx, mat, true);
  return geo;
}
