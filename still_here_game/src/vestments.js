// Stirred pilgrims and the Crowned Corpse. Dimensions in the common bind pose.
import { sculpt, TAU } from './sculpt.js?v=20';
const { sin, cos, abs } = Math;
const ink = 0x130f19,
  leather = 0x4b302b,
  hide = 0x744839,
  metal = 0x474458,
  steel = 0x888394,
  brass = 0xa97339,
  gilt = 0xd5a75e,
  under = 0x32202a,
  pale = 0xe4cdab,
  skin = 0x968777,
  ash = 0xbdb299,
  tendon = 0x70565a,
  silk = 0x8f2237,
  ruby = 0x961632;
export function vestments(style) {
  const boss = style === 3,
    hood = style === 0,
    blind = style === 2;
  const paints = new Map();
  for (const color of [metal, steel, brass, gilt]) paints.set(color, [193, 79, 0, 132]);
  for (const color of [leather, hide]) paints.set(color, [6, 149, 0, 0]);
  paints.set(ruby, [28, 54, 116, 187]);
  const s = sculpt(paints),
    { joint, use, shape, oval, sweep, strip } = s;
  const coat = [0x3e5156, 0x6e4238, 0x514158, 0x3d3648][style],
    border = [0x859184, 0xb58359, 0x8c7779, gilt][style];
  const rag = boss ? 0x861a32 : coat,
    band = boss ? brass : 0xaa8661;
  const hip = joint('Pelvis', null, 0, 0.84, 0),
    spine = joint('Spine', hip, 0, 0.93, 0),
    cervical = joint('Neck', spine, 0, 1.326, .049),
    neck = joint('Head', cervical, 0, 1.405, 0.103),
    jaw = joint('Mandible', neck, 0, 1.505, 0.205),
    hem = joint('Mantle', spine, 0, 1.365, -0.125);
  const width = boss ? 0.325 : 0.222;
  const side = {};
  for (const k of [-1, 1]) {
    const suffix = k < 0 ? 'R' : 'L';
    const thigh = joint('Thigh' + suffix, hip, 0.115 * k, 0.844, 0),
      leg = joint('Shin' + suffix, thigh, 0.135 * k, 0.482, 0.05),
      foot = joint('Foot' + suffix, leg, 0.14 * k, 0.108, 0);
    const shoulder = joint('Clavicle' + suffix, spine, k * width * .47, 1.293, 0.013),
      arm = joint('UpperArm' + suffix, shoulder, k * width, 1.328, 0.035),
      fore = joint('Forearm' + suffix, arm, k * (width + 0.077), 1.01, 0.043);
    const hand = joint('Hand' + suffix, fore, k * (width + 0.097), 0.696, 0.13);
    side[k] = { thigh, leg, foot, arm, fore, hand };
  }
  // Boots and worn puttees. Reinforced greaves for the monarch.
  for (const k of [-1, 1]) {
    const { thigh, leg, foot } = side[k],
      x = k * 0.14;
    use(foot);
    shape(
      boss ? metal : leather,
      [
        [0.014, 0.081, 0.158, 0.074, x, 0.42],
        [0.039, 0.089, 0.166, 0.074, x],
        [0.086, 0.087, 0.157, 0.07, x],
        [0.128, 0.077, 0.113, 0.031, x],
        [0.171, 0.068, 0.075, 0.006, x],
      ],
      10,
    );
    shape(
      ink,
      [
        [0.008, 0.085, 0.165, 0.075, x],
        [0.034, 0.091, 0.17, 0.075, x],
      ],
      10,
    );
    for (let i = 0; i < 3; i++)
      sweep(boss ? brass : hide, [
        [x - 0.069, 0.079 + i * 0.014, 0.178 - i * 0.044, 0.009],
        [x, 0.112 + i * 0.015, 0.186 - i * 0.044, 0.014],
        [x + 0.07, 0.077 + i * 0.014, 0.178 - i * 0.044, 0.008],
      ]);
    use(leg);
    shape(
      boss ? metal : 0x393039,
      [
        [0.1, 0.064, 0.062, 0, x],
        [0.19, 0.053, 0.059, 0.004, x],
        [0.356, 0.085, 0.087, 0.027, x],
        [0.437, 0.076, 0.081, 0.038, x],
        [0.493, 0.07, 0.075, 0.048, x, 1, 0.55],
      ],
      9,
    );
    for (let i = 0; i < 4; i++) {
      const y = 0.154 + i * 0.068,
        r = 0.071 + i * 0.006;
      shape(
        boss ? (i === 0 || i === 3 ? brass : 0x635d6b) : [hide, 0x907760, 0x766250, leather][i],
        [
          [y, r, r, 0.01 + i * 0.006, x, 0.64],
          [y + (boss ? 0.025 : 0.053), r + 0.005, r + 0.006, 0.012 + i * 0.007, x],
        ],
        9,
        (v, t) => {
          v.p[1] += sin(t) * (0.024 * (i % 2 ? 1 : -1));
        },
      );
    }
    oval(boss ? metal : hide, x, 0.478, 0.112, 0.086, 0.099, 0.06);
    if (boss)
      sweep(gilt, [
        [x, 0.572, 0.13, 0.009],
        [x, 0.477, 0.177, 0.023],
        [x, 0.233, 0.086, 0.004],
      ]);
    use(thigh);
    shape(
      boss ? 0x3d313a : 0x483942,
      [
        [0.443, 0.069, 0.07, 0.045, x],
        [0.548, 0.084, 0.097, 0.038, x],
        [0.704, 0.104, 0.116, 0.013, x],
        [0.84, 0.119, 0.122, 0, 0.106 * k, 1, 0.4],
      ],
      10,
    );
  }
  use(hip);
  shape(under, [
    [0.728, 0.194, 0.135],
    [0.855, 0.208, 0.164],
    [0.967, 0.158, 0.125],
  ]);
  // Uneven panels, deep broken folds, a narrow worn hem.
  function skirt(j, col, top, bottom, w0, w1, d0, d1, z, back = false) {
    use(j);
    const rows = [0, 0.18, 0.64, 0.935, 0.975, 1].map((p, i) => [
      top + (bottom - top) * p,
      w0 + (w1 - w0) * p,
      d0 + (d1 - d0) * p,
      z - (back ? 0.18 * p : 0),
      0,
      [0.54, 1, 0.8, 0.95, 0.82, 0.42][i],
    ]);
    shape(
      col,
      rows.reverse(),
      36,
      (v, t, i, j) => {
        const f = 1 - j / 5,
          flute = 0.022 * sin(9 * t + 0.54) + 0.014 * sin(15 * t);
        v.p[0] += sin(t) * flute;
        v.p[2] += cos(t) * flute;
        v.p[1] +=
          f *
          f *
          (0.109 * sin(t * 3 + 0.5) + 0.059 * cos(t * 5) + 0.078 * sin(17 * t) + 0.105 * Math.max(cos(t), 0));
        v.gain *= 0.83 + flute * 13;
        if (j === 1) v.color = border;
        if (back) {
          v.p[2] -= 0.07;
          v.p[0] += 0.053 * f;
        }
      },
      false,
    );
  }
  skirt(hip, coat, 0.932, boss ? 0.478 : 0.58, 0.186, boss ? 0.386 : 0.308, 0.15, 0.219, -0.012);
  use(spine);
  const w = boss ? 0.332 : 0.218,
    d = boss ? 0.226 : 0.164;
  shape(
    boss ? metal : 0x46363b,
    [
      [0.88, 0.163, 0.131, 0, 0, 0.67, 0.75],
      [0.971, 0.161, 0.131],
      [1.09, 0.176, 0.145, 0.008],
      [1.19, w * 0.9, d * 0.93, 0.019],
      [1.295, w, d, 0.038],
      [1.386, w * 0.95, d * 0.79, 0.044],
      [1.464, 0.096, 0.091, 0.083],
    ],
    16,
  );
  shape(
    tendon,
    [
      [1.319, 0.097, 0.092, 0.065],
      [1.477, 0.088, 0.084, 0.127],
      [1.567, 0.088, 0.076, 0.156],
    ],
    11,
  );
  if (!boss) {
    // Shrunken chest visible beneath a coat thrown open in front.
    for (const k of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const y = 1.31 - i * 0.047;
        sweep(i % 2 ? ash : skin, [
          [0.012 * k, y, 0.192 - i * 0.009, 0.013],
          [0.067 * k, y - 0.01, 0.198 - i * 0.01, 0.021],
          [0.136 * k, y - 0.058, 0.135 - i * 0.006, 0.008],
        ]);
      }
      strip(coat, [
        [
          [0.059 * k, 1.406, 0.178],
          [0.214 * k, 1.36, 0.07],
        ],
        [
          [0.091 * k, 1.29, 0.211],
          [0.225 * k, 1.29, 0.061],
        ],
        [
          [0.072 * k, 1.135, 0.184],
          [0.181 * k, 1.118, 0.035],
        ],
        [
          [0.019 * k, 0.95, 0.146],
          [0.174 * k, 0.98, 0],
        ],
      ]);
      sweep(border, [
        [0.07 * k, 1.375, 0.207, 0.02],
        [0.095 * k, 1.275, 0.22, 0.016],
        [0.07 * k, 1.13, 0.194, 0.014],
        [0.019 * k, 0.94, 0.14, 0.008],
      ]);
    }
    sweep(ash, [
      [0, 1.34, 0.204, 0.02],
      [0, 1.209, 0.191, 0.017],
      [0, 1.106, 0.161, 0.006],
    ]);
  } else {
    // Gorget and overlapping fluted steel belly plates.
    for (let i = 0; i < 4; i++) {
      const y = 0.956 + i * 0.084,
        r = 0.186 + i * 0.036;
      shape(
        metal,
        [
          [y, r, 0.154 + i * 0.028, 0.015, 0, 0.5],
          [y + 0.018, r + 0.015, 0.166 + i * 0.028, 0.015],
          [y + 0.078, r + 0.007, 0.171 + i * 0.028, 0.015],
        ],
        16,
        (v, t, a, j) => {
          v.p[1] += 0.08 * abs(sin(t));
          v.gain *= 1 + 0.27 * cos(8 * t);
          if (j === 1) v.color = brass;
        },
      );
    }
    sweep(
      brass,
      [
        [0, 0.97, 0.188, 0.006],
        [0, 1.13, 0.255, 0.028],
        [0, 1.26, 0.29, 0.042],
        [0, 1.37, 0.274, 0.012],
      ],
      5,
    );
    for (const k of [-1, 1])
      sweep(gilt, [
        [0, 1.144, 0.264, 0.005],
        [0.11 * k, 1.252, 0.288, 0.02],
        [0.231 * k, 1.316, 0.222, 0.004],
      ]);
  }
  use(hip);
  shape(
    leather,
    [
      [0.867, 0.212, 0.178],
      [0.96, 0.208, 0.17],
    ],
    16,
    (v, t) => (v.p[1] += 0.027 * sin(t)),
  );
  for (const y of [0.879, 0.945])
    shape(
      hide,
      [
        [y, 0.215, 0.181],
        [y + 0.01, 0.215, 0.18],
      ],
      16,
      (v, t) => (v.p[1] += 0.027 * sin(t)),
    );
  oval(brass, 0, 0.913, 0.18, 0.065, 0.062, 0.021, 0, 8);
  oval(ink, 0, 0.915, 0.199, 0.039, 0.038, 0.012, 0, 8);
  for (const k of [-1, 1]) {
    if (k < 0 && !boss) continue;
    oval(leather, 0.201 * k, 0.797, 0.092, 0.084, 0.105, 0.082, -0.2 * k);
    oval(hide, 0.205 * k, 0.831, 0.132, 0.081, 0.059, 0.059);
    oval(brass, 0.206 * k, 0.809, 0.192, 0.013, 0.015, 0.009);
  }
  // Split cloak with individually cut, tapering tails.
  use(hem);
  for (let i = 0; i < 10; i++) {
    const a = (i - 4.5) / 5,
      f = 0.5 + 0.5 * sin(i * 7.34),
      len = (boss ? 0.96 : 0.65) + f * 0.19 - 0.19 * abs(a);
    const ribbon = (u, h, b) => [
      u * ((boss ? 0.36 : 0.25) + 0.16 * h) + 0.07 * h,
      1.375 - len * h,
      -0.14 - (boss ? 0.28 : 0.214) * h + u * u * 0.12 + b * 0.024 - 0.07 * sin(h * 3),
    ];
    for (const k of [-1, 1]) {
      const path = [0, 0.22, 0.61, 0.925, 0.96, 1].map((h) => {
        const q = ribbon(a, h, -1),
          r = ribbon(a + 0.112 * k, h * (h === 1 ? 0.87 + 0.08 * f : 1), 1);
        return k > 0 ? [q, r, 1] : [r, q, 0.64];
      });
      strip(i % 3 === 0 ? coat : rag, path);
      if (i === 0 || i === 9) sweep(band, [...path.slice(0, 5).map(([p]) => [...p, 0.008])]);
    }
  }
  use(spine);
  // Cowl and windblown length of knotted cloth.
  for (let i = 0; i < 3; i++)
    shape(
      i === 1 ? rag : coat,
      [
        [1.3 + i * 0.047, w + 0.064 - i * 0.041, d + 0.06, 0.058, 0, 0.53],
        [1.38 + i * 0.038, w + 0.046 - i * 0.054, d + 0.044, 0.057],
      ],
      18,
      (v, t) => {
        v.p[1] += 0.043 * sin(t + 0.2 * i) - 0.077 * Math.max(cos(t), 0);
        v.p[2] += 0.015 * cos(5 * t);
      },
    );
  for (let i = 0; i < (boss ? 2 : 1); i++) {
    const radius = w + 0.018;
    sweep(
      0x573528,
      Array.from({ length: 15 }, (_, j) => {
        const a = (j - 7) / 7;
        return [radius * a, 1.162 + 0.2 * a * a + i * 0.075, 0.082 + d * (1.16 - 0.5 * a * a), 0.008];
      }),
      5,
    );
    for (let j = 0; j < 15; j++) {
      const a = (j - 7) / 7,
        y = 1.162 + 0.2 * a * a + i * 0.075;
      oval(
        j % 2 ? 0x946732 : band,
        radius * a,
        y,
        0.082 + d * (1.16 - 0.5 * a * a),
        0.022,
        0.024,
        j % 2 ? 0.014 : 0.022,
        0,
        6,
      );
    }
  }
  const z = d * 1.16 + 0.095;
  sweep(
    brass,
    [
      [0, 1.17, z, 0.023],
      [0, 1.111, z, 0.047],
      [0, 1.041, z - 0.032, 0.001],
    ],
    5,
  );
  oval(boss ? ruby : gilt, 0, 1.115, z + 0.042, 0.018, 0.025, 0.012);
  for (const k of [-1, 1]) {
    const { arm, fore, hand } = side[k],
      x = k * width,
      el = x + 0.077 * k,
      hx = x + 0.097 * k;
    const thick = boss ? 1.38 : 1;
    use(arm);
    shape(
      tendon,
      [
        [0.994, 0.054, 0.055, 0.043, el],
        [1.099, 0.063, 0.075, 0.054, el - k * 0.022],
        [1.217, 0.082, 0.089, 0.047, x + k * 0.032],
        [1.337, 0.078, 0.085, 0.032, x],
      ],
      9,
      (v) => {
        v.p[0] = x + (v.p[0] - x) * thick;
        v.p[2] *= thick;
      },
    );
    shape(
      boss ? metal : coat,
      [
        [1.108, 0.087 * thick, 0.087 * thick, 0.056, el - 0.029 * k],
        [1.209, 0.104 * thick, 0.108 * thick, 0.041, x + 0.034 * k],
        [1.339, 0.116 * thick, 0.113 * thick, 0.045, x],
        [1.412, 0.082 * thick, 0.086 * thick, 0.035, x],
      ],
      13,
      (v, t, i, j) => {
        if (!j) {
          v.p[1] += 0.064 * sin(5 * t);
          v.color = border;
        }
      },
    );
    if (boss) {
      const f = k < 0 ? 1.22 : 0.95;
      for (let i = 0; i < 3; i++) {
        const a = 0.163 * f - i * 0.011,
          y = 1.184 + i * 0.081;
        shape(
          metal,
          [
            [y, a, a * 1.24, 0.036, x + k * 0.052, 0.6],
            [y + 0.017, a + 0.01, a * 1.24, 0.036, x + k * 0.052],
            [y + 0.037, a, a * 1.21, 0.036, x + k * 0.05],
            [y + 0.127, a * 0.72, a * 0.794, 0.035, x + k * 0.017],
            [y + 0.157, a * 0.15, 0.039, 0.035, x],
          ],
          12,
          (v, t, m, j) => {
            v.p[1] += 0.04 * k * sin(t);
            if (j === 1) v.color = brass;
            v.gain *= 0.95 + 0.26 * cos(6 * t);
          },
        );
      }
      for (let i = -1; i <= 1; i++) {
        const a = x + 0.097 * k,
          b = 0.046 + i * 0.11;
        sweep(
          brass,
          [
            [a, 1.464, b, 0.079],
            [a + 0.034 * k, 1.511, b, 0.064],
            [a + 0.094 * k, 1.551, b + i * 0.021, 0.035],
            [a + (0.13 + (i === 0 ? 0.062 : 0)) * k, 1.602 + (i === 0 ? 0.089 : 0), b + i * 0.06, 0.001],
          ],
          6,
        );
      }
      for (let i = 0; i < 10; i++) {
        const a = i * 0.37;
        sweep(
          i % 3 ? 0xb8a28a : pale,
          [
            [x * 0.69, 1.402, 0.071, 0.048],
            [x * 0.81, 1.461, 0.061 + 0.157 * cos(a), 0.061],
            [x * 0.951, 1.408 + 0.053 * sin(i * 9), 0.052 + 0.221 * cos(a), 0.022],
            [x * 0.91, 1.367 + 0.067 * sin(i * 6), 0.055 + 0.264 * cos(a), 0.001],
          ],
          5,
        );
      }
    } else {
      for (let i = 0; i < 3; i++)
        sweep(i === 1 ? border : leather, [
          [x - 0.061 * k, 1.215 - i * 0.032, 0.077, 0.009],
          [x + 0.035 * k, 1.186 - i * 0.031, 0.15, 0.013],
          [x + 0.133 * k, 1.21 - i * 0.035, 0.052, 0.01],
        ]);
    }
    use(fore);
    const f = boss ? 1.54 : 1;
    shape(
      skin,
      [
        [0.677, 0.044 * f, 0.044 * f, 0.13, hx],
        [0.825, 0.051 * f, 0.056 * f, 0.102, hx],
        [0.925, 0.072 * f, 0.074 * f, 0.064, el],
        [1.015, 0.058 * f, 0.061 * f, 0.043, el, 1, 0.4],
      ],
      10,
    );
    for (let i = 0; i < 3; i++) {
      const y = 0.708 + i * 0.077,
        r = (0.063 + i * 0.012) * f,
        x0 = hx - k * i * 0.008,
        z0 = 0.127 - i * 0.02;
      if (k < 0 && i === 1 && !boss) continue;
      shape(
        boss ? metal : i === 2 ? leather : 0x96826a,
        [
          [y, r, r, z0, x0, 0.68],
          [y + 0.027, r * 1.04, r * 1.04, z0, x0],
          [y + 0.071, r * 1.07, r * 1.13, z0 - 0.012, x0],
        ],
        10,
        (v, t, j, b) => {
          v.p[1] += 0.024 * sin(t);
          if (b === 1 && boss) v.color = brass;
        },
      );
    }
    if (boss)
      sweep(
        steel,
        [
          [hx, 0.705, 0.226, 0.018],
          [hx, 0.86, 0.251, 0.071],
          [el, 1.052, 0.191, 0.003],
        ],
        5,
      );
    use(hand);
    const h = boss ? 1.35 : 1;
    shape(
      skin,
      [
        [0.571, 0.066 * h, 0.046 * h, 0.164, hx],
        [0.627, 0.075 * h, 0.049 * h, 0.15, hx],
        [0.696, 0.045 * h, 0.045 * h, 0.13, hx, 1, 0.29],
      ],
      9,
    );
    for (let i = 0; i < 4; i++) {
      const a = i - 1.5,
        xx = hx + a * 0.036 * h,
        l = (0.152 - 0.02 * abs(a)) * h;
      sweep(
        ash,
        [
          [hx + a * 0.025, 0.677, 0.178, 0.009],
          [xx, 0.588, 0.191, 0.016 * h],
          [xx + 0.011 * a, 0.569, 0.184, 0.019 * h],
          [xx + 0.018 * a, 0.565 - l * 0.47, 0.198, 0.014 * h],
          [xx + 0.017 * a, 0.565 - l * 0.73, 0.225, 0.012 * h],
        ],
        6,
      );
      sweep(
        boss ? gilt : 0x392431,
        [
          [xx + 0.017 * a, 0.565 - l * 0.71, 0.225, 0.013 * h],
          [xx + 0.016 * a, 0.561 - l * 0.88, 0.255, 0.009 * h],
          [xx + 0.015 * a, 0.575 - l, 0.309, 0.0008],
        ],
        5,
      );
    }
    sweep(ash, [
      [hx - 0.05 * k, 0.659, 0.151, 0.031],
      [hx - 0.105 * k, 0.606, 0.174, 0.022],
      [hx - 0.119 * k, 0.574, 0.219, 0.015],
      [hx - 0.104 * k, 0.551, 0.26, 0.002],
    ]);
  }
  // Skull. Eyelids, brow planes and zygomatic arches are separate ridges;
  // the jaw is hinged at the ear, independent of the head.
  use(neck);
  const z0 = 0.222;
  shape(
    skin,
    [
      [1.472, 0.065, 0.087, z0 + 0.018],
      [1.511, 0.089, 0.111, z0 + 0.012],
      [1.546, 0.126, 0.116, z0],
      [1.586, 0.122, 0.112, z0],
      [1.632, 0.127, 0.133, z0 - 0.008],
      [1.694, 0.113, 0.12, z0 - 0.015],
      [1.741, 0.052, 0.073, z0 - 0.026],
      [1.748, 0.018, 0.023, z0 - 0.028],
    ],
    16,
    (v, t) => {
      v.gain *= 0.84 + 0.14 * cos(8 * t);
    },
  );
  shape(
    ash,
    [
      [1.482, 0.063, 0.051, 0.306],
      [1.517, 0.073, 0.054, 0.299],
      [1.554, 0.063, 0.041, 0.298],
    ],
    12,
  );
  oval(ink, 0, 1.463, 0.316, 0.078, 0.055, 0.044);
  for (const k of [-1, 1]) {
    oval(under, k * 0.108, 1.535, 0.238, 0.03, 0.049, 0.033);
    oval(ink, k * 0.058, 1.576, 0.323, 0.054, 0.041, 0.021, 0.25 * k, 11);
    oval(0x9e3120, k * 0.054, 1.573, 0.343, 0.021, 0.009, 0.008, 0.31 * k);
    oval(0xffb541, k * 0.054, 1.574, 0.35, 0.008, 0.007, 0.005, 0.27 * k, 7);
    sweep(
      pale,
      [
        [0.003 * k, 1.594, 0.354, 0.013],
        [0.039 * k, 1.609, 0.355, 0.021],
        [0.101 * k, 1.63, 0.308, 0.022],
        [0.128 * k, 1.601, 0.247, 0.005],
      ],
      7,
    );
    sweep(ash, [
      [0.028 * k, 1.545, 0.341, 0.005],
      [0.096 * k, 1.55, 0.322, 0.02],
      [0.123 * k, 1.537, 0.269, 0.023],
      [0.077 * k, 1.487, 0.325, 0.008],
    ]);
    sweep(ink, [
      [0.006 * k, 1.557, 0.349, 0.004],
      [0.012 * k, 1.522, 0.358, 0.013],
      [0.023 * k, 1.514, 0.357, 0.005],
    ]);
    sweep(tendon, [
      [0.115 * k, 1.526, 0.265, 0.011],
      [0.079 * k, 1.458, 0.313, 0.006],
      [0.061 * k, 1.435, 0.348, 0.003],
    ]);
    for (let i = 0; i < 4; i++) {
      if (i === 2 && k > 0 && !boss) continue;
      const xx = (i + 0.5) * 0.016 * k;
      sweep(
        pale,
        [
          [xx, 1.49, 0.353 - 0.002 * i * i, 0.01],
          [xx, 1.471, 0.357 - 0.002 * i * i, 0.008],
          [xx + 0.002, 1.461 - (i === 3 ? 0.017 : 0), 0.355 - 0.002 * i * i, 0.002],
        ],
        5,
      );
    }
  }
  use(jaw);
  shape(
    skin,
    [
      [1.398, 0.041, 0.035, 0.307],
      [1.414, 0.075, 0.053, 0.306],
      [1.44, 0.08, 0.06, 0.304],
      [1.447, 0.057, 0.046, 0.308],
    ],
    10,
  );
  for (const k of [-1, 1]) {
    sweep(ash, [
      [0.104 * k, 1.53, 0.246, 0.018],
      [0.092 * k, 1.436, 0.27, 0.023],
      [0.057 * k, 1.418, 0.332, 0.014],
    ]);
    for (let i = 0; i < 3; i++)
      sweep(
        ash,
        [
          [k * (0.01 + i * 0.019), 1.439, 0.355 - i * i * 0.003, 0.009],
          [k * (0.01 + i * 0.019), 1.458 + 0.006 * sin(i), 0.36 - i * i * 0.003, 0.003],
        ],
        5,
      );
  }
  use(neck);
  if (hood || blind) {
    // Seam over the crown of the hood, turned edge framing the face.
    const ring = (i, j) => {
      const a = (i / 20 - 0.5) * 4.96,
        x = sin(a),
        y = cos(a);
      return [
        x * [0.096, 0.188, 0.192, 0.188, 0.176][j],
        1.568 + y * [0.155, 0.235, 0.233, 0.234, 0.22][j] - 0.075 * (j === 0 ? 1 : 0),
        [-0.005, 0.105, 0.247, 0.331, 0.334][j] + 0.055 * y + 0.01 * cos(a * 5),
      ];
    };
    for (let i = 0; i < 20; i++) {
      strip(
        coat,
        [0, 1, 2, 3].map((j) => [ring(i, j), ring(i + 1, j), 0.77 + 0.21 * cos(i * 1.7)]),
      );
      strip(
        border,
        [3, 4].map((j) => [ring(i, j), ring(i + 1, j)]),
      );
      sweep(
        under,
        [
          [...ring(i, 4), 0.009],
          [...ring(i + 1, 4), 0.01],
        ],
        4,
      );
    }
    for (const k of [-1, 1])
      sweep(
        coat,
        [
          [0.158 * k, 1.609, 0.246, 0.047],
          [0.137 * k, 1.425, 0.247, 0.072],
          [0.181 * k, 1.29, 0.151, 0.026],
          [0.115 * k, 1.14, 0.199, 0.001],
        ],
        6,
      );
    if (blind)
      for (let i = 0; i < 3; i++)
        sweep(i === 1 ? hide : 0x987459, [
          [-0.127, 1.566 + i * 0.026, 0.241, 0.018],
          [-0.093, 1.561 + i * 0.019, 0.344, 0.016],
          [0.068, 1.55 + i * 0.022, 0.363, 0.018],
          [0.136, 1.567 + i * 0.021, 0.232, 0.014],
        ]);
  } else {
    for (let i = 0; i < 23; i++) {
      const a = (TAU * i) / 23,
        c = cos(a),
        u = sin(a),
        x = 0.134 * u,
        z = 0.209 + 0.134 * c;
      if (c > 0.45 && !boss) continue;
      const L = 0.27 + 0.104 * sin(i * 7.2) - 0.245 * Math.max(0, c);
      sweep(
        i % 3 ? under : 0x674746,
        [
          [0.055 * u, 1.724, 0.189 + 0.09 * c, 0.015],
          [x, 1.658, z, 0.038],
          [x * 1.1, 1.593, z - 0.009, 0.023],
          [x * 1.27, 1.58 - L, z - 0.077, 0.001],
        ],
        5,
      );
    }
  }
  if (boss) {
    // An open iron diadem with chipped gold flanges and split spear points.
    shape(
      0x73502c,
      [
        [1.621, 0.156, 0.152, 0.211],
        [1.638, 0.168, 0.158, 0.21],
        [1.677, 0.18, 0.166, 0.207],
        [1.697, 0.19, 0.178, 0.204],
      ],
      22,
      (v, t, i, j) => {
        if (j === 0 || j === 3) v.color = gilt;
        v.p[1] += 0.014 * sin(t + 0.4);
      },
      false,
    );
    for (let i = 0; i < 11; i++) {
      const a = (i * TAU) / 11,
        x = sin(a),
        z = cos(a);
      const L =
        i === 0 ? 0.329 : i === 2 ? 0.285 : i === 9 ? 0.268 : i === 7 ? 0.088 : 0.17 + 0.062 * sin(i * 5);
      const tip = [x * 0.264, 1.663 + L, 0.21 + z * 0.253];
      sweep(
        i % 2 ? brass : 0xb98942,
        [
          [x * 0.15, 1.619, 0.21 + z * 0.151, 0.018],
          [x * 0.178, 1.704, 0.21 + z * 0.172, 0.059],
          [x * 0.206, 1.724, 0.21 + z * 0.196, 0.034],
          [x * 0.239, 1.673 + L * 0.69, 0.21 + z * 0.228, 0.021],
          [...tip, 0.001],
        ],
        5,
      );
      sweep(
        gilt,
        [
          [x * 0.202, 1.675, 0.21 + z * 0.204, 0.012],
          [x * 0.245, 1.7 + L * 0.54, 0.21 + z * 0.244, 0.008],
          [...tip, 0.0005],
        ],
        4,
      );
      oval(i % 2 ? ink : ruby, 0.176 * x, 1.666, 0.21 + z * 0.183, 0.018, 0.025, 0.017, 0, 6);
    }
    sweep(
      brass,
      [
        [0, 1.578, 0.36, 0.002],
        [0, 1.659, 0.391, 0.029],
        [0, 1.753, 0.42, 0.002],
      ],
      5,
    );
  }
  return s.finish();
}
