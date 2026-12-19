// One skinned draw per nearby resident. Local poses only. No actors, AI,
// network identity, quest flags or combat hitboxes.
import * as T from 'three';
import { sculpt } from './sculpt.js?v=20';
const ink = 0x211920,
  brass = 0xe3af5e,
  hide = 0x68402c,
  boot = 0x39272a,
  flax = 0xe5c797;
const { sin, cos, PI } = Math;
const costumes = {
  keeper: [0x93343b, 0xc19868, 0xc3835e, 0x56372d],
  courier: [0x305058, 0x925335, 0xb5a48b, 0x676360],
  orchard: [0x415b50, 0xb4693a, 0x995838, 0x362326],
  baker: [0x344464, 0xd6ac7a, 0xdf9567, 0xaa512c],
  carter: [0x8a462d, 0x425358, 0xa57655, 0xb6a186],
  dyer: [0x684065, 0x4d7270, 0xb16f50, 0x39242b],
  miller: [0x526679, 0x702e35, 0xa78d7e, 0x989089],
};
export function neighbor(gfx, role) {
  const [coat, accent, skin, hair] = costumes[role],
    dead = role === 'courier' || role === 'miller',
    kerchief = ['baker', 'dyer', 'keeper'].includes(role),
    hood = role === 'courier',
    produce = role === 'orchard' || role === 'dyer',
    tankard = role === 'keeper' || role === 'carter';
  const { joint, use, shape: S, sweep: L, oval: O, strip, finish } = sculpt();
  const root = joint('root', null, 0, 0.89, 0),
    chest = joint('chest', root, 0, 0.956, 0),
    head = joint('head', chest, 0, 1.465, 0);
  use(root);
  for (const a of [-1, 1]) {
    const x = 0.132 * a,
      z = a * 0.049;
    S(
      0x353039,
      [
        [0.42, 0.077, 0.08, z, x],
        [0.66, 0.104, 0.113, z, x],
        [0.87, 0.108, 0.124, 0, 0.112 * a],
      ],
      8,
    );
    S(
      boot,
      [
        [0.058, 0.074, 0.09, z, x],
        [0.154, 0.071, 0.072, z, x],
        [0.34, 0.091, 0.1, z, x],
        [0.452, 0.095, 0.092, z, x],
      ],
      8,
    );
    S(
      hide,
      [
        [0.4, 0.1, 0.101, z, x],
        [0.47, 0.11, 0.105, z, x],
      ],
      8,
    );
    S(
      boot,
      [
        [0.012, 0.093, 0.157, z + 0.051, x],
        [0.063, 0.099, 0.163, z + 0.053, x],
        [0.124, 0.081, 0.114, z + 0.021, x],
      ],
      8,
    );
    S(
      ink,
      [
        [0, 0.095, 0.162, z + 0.052, x],
        [0.036, 0.1, 0.167, z + 0.052, x],
      ],
      8,
    );
  }
  const hem = kerchief ? 0.155 : 0.61,
    width = kerchief ? 0.35 : 0.278;
  S(
    coat,
    [
      [hem, width, width * 0.79, -0.02, 0, 0.47],
      [hem + 0.08, width - 0.005, width * 0.78, -0.02],
      [0.83, 0.234, 0.17],
      [1, 0.19, 0.135],
    ],
    16,
    (v, t) => {
      v.gain *= 0.89 + 0.16 * sin(6 * t);
    },
  );
  S(
    accent,
    [
      [hem + 0.044, width + 0.006, width * 0.79 + 0.004, -0.02],
      [hem + 0.068, width + 0.005, width * 0.79 + 0.003, -0.02],
    ],
    16,
  );
  use(chest);
  S(
    coat,
    [
      [0.899, 0.222, 0.16, 0, 0, 1, 0.86],
      [1, 0.2, 0.14],
      [1.225, 0.25, 0.164, 0.011],
      [1.35, 0.246, 0.126, 0],
      [1.403, 0.134, 0.092],
    ],
    12,
  );
  S(
    skin,
    [
      [1.348, 0.085, 0.078],
      [1.506, 0.075, 0.074, 0.018],
    ],
    8,
  );
  // Linen apron, tied at the back, or a courier's cross-body pouch.
  if (kerchief || produce) {
    const y = kerchief ? 0.375 : 0.656;
    use(root);
    for (let i = -4; i < 4; i++) {
      const point = (j, h, r, d) => [r * sin(j * 0.243), h, d * cos(j * 0.243)];
      strip(accent, [
        [point(i, y, 0.34, 0.264), point(i + 1, y, 0.34, 0.264), 0.75],
        [point(i, 0.82, 0.26, 0.208), point(i + 1, 0.82, 0.26, 0.208)],
        [point(i, 1, 0.211, 0.172), point(i + 1, 1, 0.211, 0.172)],
      ]);
    }
    use(chest);
    strip(accent, [
      [
        [-0.14, 0.98, 0.169],
        [0.14, 0.98, 0.169],
      ],
      [
        [-0.136, 1.2, 0.187],
        [0.136, 1.2, 0.187],
      ],
      [
        [-0.102, 1.31, 0.167],
        [0.102, 1.31, 0.167],
      ],
    ]);
    for (const a of [-1, 1])
      L(accent, [
        [0.094 * a, 1.29, 0.159, 0.022],
        [0.135 * a, 1.389, 0.05, 0.021],
        [0.135 * a, 1.38, -0.079, 0.02],
        [0.085 * a, 1.04, -0.144, 0.018],
      ]);
  } else {
    L(hide, [
      [-0.168, 1.338, -0.106, 0.036],
      [-0.193, 1.399, 0, 0.043],
      [-0.161, 1.32, 0.142, 0.042],
      [0, 1.163, 0.18, 0.042],
      [0.206, 0.97, 0.081, 0.04],
      [0.202, 0.994, -0.09, 0.05],
    ]);
    O(hide, 0.222, 0.878, 0.093, 0.122, 0.154, 0.085, -0.21);
    O(brass, 0.219, 0.898, 0.177, 0.019, 0.021, 0.008);
  }
  use(root);
  S(
    boot,
    [
      [0.93, 0.23, 0.18],
      [1.021, 0.218, 0.175],
    ],
    12,
  );
  O(brass, 0, 0.977, 0.182, 0.06, 0.047, 0.018);
  O(hide, 0, 0.977, 0.198, 0.033, 0.025, 0.007);
  use(chest);
  // Folded shoulder mantle and a small circular county clasp.
  const cape = hood || role === 'carter' || role === 'miller';
  if (cape) {
    S(
      coat,
      [
        [1.144, 0.361, 0.217, -0.015, 0, 0.65],
        [1.312, 0.339, 0.201],
        [1.431, 0.2, 0.154],
      ],
      14,
      (v, t) => {
        v.p[1] += 0.09 * cos(t) + 0.035 * sin(3 * t);
        v.gain *= 0.88 + 0.16 * cos(5 * t);
      },
    );
    S(
      accent,
      [
        [1.376, 0.214, 0.163],
        [1.436, 0.19, 0.154],
        [1.49, 0.143, 0.141],
      ],
      12,
    );
    O(brass, 0.105, 1.397, 0.138, 0.046, 0.05, 0.022);
  } else {
    S(
      flax,
      [
        [1.338, 0.139, 0.137, 0.021],
        [1.403, 0.157, 0.14],
        [1.46, 0.101, 0.096],
      ],
      10,
      (v, t) => (v.p[1] += 0.019 * sin(3 * t)),
    );
  }
  use(head);
  S(
    skin,
    [
      [1.458, 0.064, 0.071, 0.067],
      [1.518, 0.108, 0.113, 0.036],
      [1.598, 0.131, 0.136, 0.02],
      [1.695, 0.131, 0.14, 0.007],
      [1.773, 0.099, 0.1],
    ],
    12,
  );
  for (const a of [-1, 1]) {
    O(skin, 0.125 * a, 1.56, 0.017, 0.034, 0.049, 0.028);
    O(ink, 0.052 * a, 1.608, 0.147, dead ? 0.041 : 0.024, dead ? 0.04 : 0.014, 0.013, -a * 0.13, 7);
    if (!dead) O(flax, 0.046 * a, 1.609, 0.159, 0.006, 0.005, 0.003, 0, 5);
    L(dead ? skin : hair, [
      [0.012 * a, 1.632, 0.161, 0.012],
      [0.061 * a, 1.647, 0.147, 0.017],
      [0.102 * a, 1.641, 0.113, 0.006],
    ]);
  }
  S(
    dead ? ink : skin,
    [
      [1.553, 0.027, 0.019, 0.16],
      [1.576, 0.025, 0.03, 0.16],
      [1.645, 0.011, 0.012, 0.148],
    ],
    6,
  );
  if (dead) {
    O(ink, 0, 1.514, 0.14, 0.079, 0.022, 0.013);
    for (let j = -3; j <= 3; j++) O(flax, 0.017 * j, 1.519, 0.153, 0.007, 0.012, 0.006, 0, 5);
    for (const a of [-1, 1])
      L(skin, [
        [0.047 * a, 1.546, 0.138, 0.015],
        [0.102 * a, 1.565, 0.105, 0.031],
        [0.118 * a, 1.586, 0.071, 0.027],
      ]);
  } else
    L(0x75392f, [
      [-0.043, 1.516, 0.14, 0.004],
      [0, 1.508, 0.153, 0.009],
      [0.048, 1.519, 0.136, 0.004],
    ]);
  if (!kerchief && !dead) {
    S(
      hair,
      [
        [1.384, 0.043, 0.045, 0.114],
        [1.476, 0.119, 0.124, 0.049],
        [1.53, 0.126, 0.133, 0.024],
        [1.571, 0.124, 0.095, 0.008],
      ],
      10,
      (v, t) => {
        v.gain *= 0.81 + 0.18 * cos(5 * t);
        v.p[1] -= 0.024 * cos(t);
      },
    );
    for (const a of [-1, 1])
      L(hair, [
        [0, 1.548, 0.166, 0.025],
        [0.049 * a, 1.539, 0.163, 0.029],
        [0.102 * a, 1.49, 0.138, 0.012],
      ]);
  }
  S(
    hair,
    [
      [1.61, 0.143, 0.145],
      [1.726, 0.157, 0.162, -0.01],
      [1.748, 0.062, 0.092, -0.027],
    ],
    12,
    (v, t, i, j) => {
      if (!j) v.p[1] += 0.109 * cos(t);
    },
  );
  if (hood) {
    S(
      coat,
      [
        [1.405, 0.19, 0.173, -0.038],
        [1.6, 0.182, 0.182, -0.037],
        [1.761, 0.172, 0.18, -0.023],
        [1.85, 0.108, 0.112, -0.085],
        [1.837, 0.022, 0.039, -0.236],
      ],
      14,
      (v, t, i, j) => {
        if (j < 3) v.p[1] += (j === 0 ? 0.344 : j === 1 ? 0.168 : 0.04) * Math.max(0, cos(t));
        if (j < 3) v.p[2] += 0.091 * Math.max(0, cos(t));
      },
      false,
    );
    for (const a of [-1, 1])
      L(accent, [
        [0.12 * a, 1.408, 0.119, 0.026],
        [0.15 * a, 1.626, 0.115, 0.024],
        [0.119 * a, 1.742, 0.189, 0.02],
        [0, 1.756, 0.226, 0.018],
      ]);
    O(coat, 0, 1.811, -0.099, 0.136, 0.067, 0.162);
  } else if (kerchief) {
    const c = role === 'keeper' ? flax : coat;
    O(hair, 0, 1.64, -0.146, 0.099, 0.102, 0.098);
    S(
      c,
      [
        [1.632, 0.151, 0.152, -0.011],
        [1.742, 0.166, 0.173, -0.024],
        [1.802, 0.129, 0.149, -0.047],
        [1.831, 0.054, 0.098, -0.072],
      ],
      14,
      (v, t, i, j) => {
        if (!j) v.p[1] += 0.067 * cos(t) + 0.018 * sin(t * 2);
      },
    );
    L(c, [
      [0, 1.676, -0.142, 0.07],
      [0.048, 1.58, -0.217, 0.056],
      [0.088, 1.363, -0.185, 0.028],
    ]);
    for (const a of [-1, 1]) O(brass, 0.135 * a, 1.502, 0.021, 0.014, 0.025, 0.013);
  } else {
    S(
      accent,
      [
        [1.658, 0.157, 0.155],
        [1.714, 0.182, 0.186],
        [1.781, 0.182, 0.185, -0.03, 0.03],
        [1.827, 0.135, 0.13, -0.02, 0.049],
      ],
      12,
    );
    S(
      hide,
      [
        [1.666, 0.164, 0.176],
        [1.698, 0.176, 0.182],
      ],
      12,
    );
    O(brass, -0.109, 1.706, 0.132, 0.028, 0.03, 0.013);
  }
  const arms = [];
  for (const a of [-1, 1]) {
    const x = a * 0.249,
      arm = joint('sleeve' + a, chest, x, 1.306, 0),
      elbow = joint('elbow' + a, arm, a * 0.301, 1.018, 0.043);
    use(arm);
    L(
      coat,
      [
        [a * 0.301, 0.97, 0.041, 0.081],
        [a * 0.297, 1.11, 0.016, 0.098],
        [x, 1.284, 0, 0.114],
        [a * 0.225, 1.359, 0, 0.067],
      ],
      9,
    );
    use(elbow);
    const letter = role === 'miller';
    const held = a < 0 && (tankard || produce || letter);
    const z = held ? 0.308 : 0.171,
      y = held ? 1.033 : 0.801;
    L(
      coat,
      [
        [a * 0.3, 1.02, 0.041, 0.079],
        [a * 0.297, 0.996 + (y - 0.801) * 0.46, 0.073 + (z - 0.171) * 0.45, 0.089],
        [a * 0.239, y, z, 0.054],
      ],
      8,
    );
    L(
      flax,
      [
        [a * 0.285, 1.012 + (y - 1.01) * 0.56, 0.043 + (z - 0.04) * 0.56, 0.079],
        [a * 0.238, y, z, 0.057],
      ],
      8,
    );
    const X = 0.214 * a,
      Y = y + (held ? 0.005 : -0.044),
      Z = z + 0.04;
    O(dead ? flax : skin, X, Y, Z, 0.052, 0.074, 0.051, 0.23 * a, 7);
    O(dead ? flax : skin, X - 0.04 * a, Y + 0.015, Z, 0.033, 0.038, 0.031);
    if (held && letter) {
      const page = (u, v) => [X + u, Y + v, Z + 0.47 * v - 0.16 * u];
      strip(0xefcd91, [
        [page(-0.028, -0.078), page(0.244, -0.078)],
        [page(-0.028, 0.239), page(0.244, 0.239)],
      ]);
      for (let i = 0; i < 5; i++) {
        const h = 0.191 - i * 0.038;
        L(
          0x644635,
          [
            [...page(0.019, h), 0.006],
            [...page(0.186 - (i % 3) * 0.027, h), 0.006],
          ],
          4,
        );
      }
      O(0x983431, ...page(0.154, -0.031), 0.027, 0.029, 0.015);
    }
    if (held && tankard) {
      const mx = X + 0.102;
      S(
        hide,
        [
          [Y - 0.116, 0.083, 0.083, Z, mx],
          [Y + 0.109, 0.087, 0.087, Z, mx],
        ],
        9,
      );
      for (const h of [-0.099, 0.085])
        S(
          brass,
          [
            [Y + h, 0.092, 0.092, Z, mx],
            [Y + h + 0.021, 0.091, 0.091, Z, mx],
          ],
          9,
        );
      O(0xf0d6ac, mx, Y + 0.104, Z, 0.083, 0.033, 0.081);
    }
    if (held && produce) {
      O(0xb63d27, X + 0.039, Y + 0.104, Z, 0.081, 0.079, 0.08);
      L(hide, [
        [X + 0.039, Y + 0.153, Z, 0.01],
        [X + 0.021, Y + 0.212, Z, 0.005],
      ]);
      O(0x6c8735, X + 0.072, Y + 0.185, Z, 0.047, 0.014, 0.025, 0.3);
    }
    if (a > 0 && kerchief && role !== 'keeper') {
      const xx = X + 0.112;
      for (const side of [-1, 1])
        L(hide, [
          [X, Y, Z, 0.014],
          [xx, Y - 0.018, Z + side * 0.108, 0.016],
          [xx, Y - 0.127, Z + side * 0.137, 0.014],
        ]);
      S(
        0xb87e40,
        [
          [Y - 0.304, 0.118, 0.11, Z, xx],
          [Y - 0.123, 0.182, 0.15, Z, xx],
        ],
        12,
        (v, t, i) => {
          v.gain *= i % 2 ? 0.78 : 1.14;
        },
      );
      for (let j = 0; j < 4; j++)
        S(
          0x83512e,
          [
            [Y - 0.28 + j * 0.052, 0.139 + j * 0.017, 0.125 + j * 0.012, Z, xx],
            [Y - 0.268 + j * 0.052, 0.144 + j * 0.017, 0.13 + j * 0.012, Z, xx],
          ],
          12,
        );
      for (let j = 0; j < 4; j++)
        O(
          j % 2 ? 0xd39344 : 0x943e2f,
          xx + 0.075 * cos(j * 1.57),
          Y - 0.129,
          Z + 0.072 * sin(j * 1.57),
          0.068,
          0.069,
          0.069,
          0,
          6,
        );
    }
    arms.push([arm, elbow]);
  }
  const { geo, bones } = finish(),
    mat = gfx.lambertFade(0xffffff, { vertexColors: true, side: T.DoubleSide, flatShading: false });
  mat.emissive.setHex(0x100c10);
  const m = new T.SkinnedMesh(geo, mat);
  m.add(bones[0]);
  m.bind(new T.Skeleton(bones));
  m.frustumCulled = false;
  m.name = 'Corrick ' + role;
  function pose(t) {
    const breath = sin(2.18 * t),
      talk = Math.max(0, sin(1.07 * t)) ** 3,
      lift = Math.max(0, sin(0.87 * t + 0.46)) ** 4;
    bones[chest].rotation.set(
      0.045 + 0.021 * breath + 0.052 * talk,
      0.107 * sin(t * 0.99),
      0.029 * cos(0.94 * t),
    );
    bones[head].rotation.set(
      (role === 'miller' ? 0.3 : 0.063) + 0.091 * sin(1.45 * t) + 0.091 * talk * sin(6.1 * t),
      0.185 * sin(0.82 * t) + 0.089 * cos(0.47 * t),
      -0.055 * sin(1.32 * t),
    );
    for (let i = 0; i < 2; i++) {
      const [arm, elbow] = arms[i],
        letter = role === 'miller',
        held = (tankard || produce || letter) && !i;
      bones[arm].rotation.x = -0.055 + 0.047 * breath - (held ? 0.12 * lift : !i ? 0.22 * talk : 0.013);
      bones[elbow].rotation.x = held
        ? letter
          ? -0.48 - 0.095 * lift
          : -0.59 * lift
        : i
          ? -0.08 - 0.031 * breath
          : -0.34 - 1.21 * talk;
      bones[elbow].rotation.y = (i ? -1 : 1) * (0.14 + 0.19 * talk);
    }
  }
  return { m, pose };
}
