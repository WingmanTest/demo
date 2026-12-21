// Corrick's two deceased residents. All marks are in millimetres on the
// 17-joint cast's bind pose. Painting once keeps the close-up detail stable.
import * as T from 'three';
const maps = new Map();
function portrait(older) {
  if (maps.has(older)) return maps.get(older);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d');
  c.setTransform(2, 0, 0, -2, 256, 3424);
  let seed = older ? 121 : 721;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  function path(col, p, w = 0) {
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    if (w) {
      c.lineWidth = w;
      c.strokeStyle = col;
      c.stroke();
    } else {
      c.fillStyle = col;
      c.closePath();
      c.fill();
    }
  }
  function wash(x, y, w, h, col) {
    c.save();
    c.translate(x, y);
    c.scale(w, h);
    const f = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    f.addColorStop(0, col);
    f.addColorStop(0.55, col + '88');
    f.addColorStop(1, col + '00');
    c.fillStyle = f;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  function crack(x, y, angle, len, n = 5) {
    const line = [x, y];
    for (let i = 1; i <= n; i++) {
      const a = angle + rand() - 0.5;
      x += (Math.cos(a) * len) / n;
      y += (Math.sin(a) * len) / n;
      line.push(x, y);
      if (i === 2 && n > 3) crack(x, y, angle + 0.87, len * 0.46, 3);
    }
    path('#38252c90', line, 0.84);
    path(
      '#c1a88457',
      line.map((a, i) => a + (i % 2 ? 0.75 : 0)),
      0.46,
    );
  }
  for (const s of [-1, 1]) {
    wash(32 * s, 1594, 39, 30, '#3d3039');
    wash(52 * s, 1538, 30, 25, older ? '#392e32' : '#655359');
    wash(54 * s, 1564, 21, 9, '#d8cab0');
    wash(13 * s, 1541, 8, 5, '#624048');
    for (let i = 0; i < 6; i++)
      crack(s * (28 + rand() * 18), 1586 - rand() * 5, -1.57 + s * rand() * 1.4, 8 + rand() * 24);
    path('#25192296', [
      13 * s,
      1587,
      24 * s,
      1580,
      41 * s,
      1580,
      52 * s,
      1588,
      39 * s,
      1582,
      26 * s,
      1582,
    ]);
    path('#50363ca6', [13 * s, 1539, 24 * s, 1533, 32 * s, 1515, 22 * s, 1531]);
    path('#2d232bb0', [
      9 * s,
      1611,
      18 * s,
      1619,
      37 * s,
      1623,
      53 * s,
      1616,
      36 * s,
      1625,
      16 * s,
      1621,
    ]);
  }
  for (let i = 0; i < 260; i++) {
    let x = rand() * 158 - 79,
      y = 1475 + rand() * 198;
    if (Math.abs(x) < 22 && rand() < 0.84) continue;
    c.fillStyle = rand() > 0.5 ? '#36152252' : '#e2dbaf47';
    c.fillRect(x, y, rand() * 1.7, rand() * 1.4);
  }
  if (!older) {
    // A healed split held together with small, dull brass catches.
    wash(57, 1565, 25, 37, '#704e4b');
    const seam = [
      72, 1629, 66, 1614, 68, 1606, 56, 1587, 56, 1579, 40, 1557, 42, 1550, 32, 1538, 37, 1520,
    ];
    path('#291922', seam, 2.2);
    path(
      '#d5bda192',
      seam.map((q, i) => q + (i % 2 ? 0 : 1.8)),
      1,
    );
    for (const [x, y] of [
      [62, 1597],
      [56, 1583],
      [50, 1570],
      [43, 1560],
      [40, 1547],
      [34, 1533],
    ]) {
      path('#201419', [x - 5, y + 1, x + 5, y - 4], 3.1);
      path('#ad7341', [x - 5, y + 2, x + 5, y - 3], 2.3);
      path('#f8cb83', [x - 4, y + 2.8, x + 2, y], 0.85);
    }
    crack(35, 1526, -0.7, 22);
    crack(52, 1573, 0.54, 23);
    wash(-28, 1573, 21, 10, '#64525f');
  } else {
    // The left zygoma and jaw are dry bone. Keep the other lip, brow and
    // eye intact so his expression still reads when he looks up from the bill.
    wash(-47, 1534, 53, 57, '#30262c');
    path(
      '#3b2a30',
      [
        -78, 1566, -62, 1579, -46, 1570, -29, 1571, -20, 1552, -17, 1538, -7, 1524, 0, 1511, -14, 1491,
        -32, 1484, -55, 1491, -71, 1510, -64, 1527, -75, 1541,
      ],
    );
    path(
      '#a08a70',
      [
        -73, 1561, -55, 1572, -44, 1568, -28, 1570, -22, 1553, -27, 1544, -45, 1550, -55, 1541, -69,
        1544,
      ],
    );
    path('#d3bc94', [-70, 1560, -55, 1569, -36, 1562, -28, 1567, -23, 1558, -39, 1559, -55, 1554]);
    path(
      '#19161d',
      [-59, 1543, -42, 1547, -21, 1536, -9, 1521, 1, 1514, -9, 1500, -26, 1492, -55, 1504, -48, 1519],
    );
    path(
      '#846e5b',
      [
        -64, 1543, -53, 1537, -50, 1515, -43, 1504, -19, 1492, -11, 1496, -6, 1490, -27, 1479, -48,
        1490, -63, 1505,
      ],
    );
    path(
      '#beaa85',
      [-58, 1534, -54, 1513, -49, 1502, -24, 1489, -12, 1491, -24, 1484, -46, 1494, -58, 1507],
    );
    for (let i = 0; i < 6; i++) {
      const x = -3 - i * 7.1,
        y = 1512 + i * 1.5 + rand() * 1.3,
        w = 2.9 + rand() * 0.5,
        h = 7 + rand() * 4;
      if (i !== 4) {
        path('#998370', [x - w, y + h, x + w, y + h - 2, x + w, y + 1, x - w + 0.8, y + 1.8]);
        path('#d8c49e', [
          x - w + 0.7,
          y + h * 0.75,
          x + w - 0.3,
          y + h * 0.54,
          x + w - 0.5,
          y + 1.3,
          x - w + 0.8,
          y + 2.3,
        ]);
      }
      if (i !== 2) path('#b39e7e', [x - w, y - 2, x + w - 1, y - 1, x + w, y - 8, x - w, y - 9]);
    }
    path('#2a2025', [-19, 1558, -11, 1550, -3, 1542, -12, 1539, -17, 1541]);
    for (const [x, y, a] of [
      [-42, 1568, 2.3],
      [-62, 1516, -2],
      [-31, 1568, 0.8],
      [18, 1520, -0.9],
      [45, 1598, 0.43],
      [-34, 1610, 2],
    ])
      crack(x, y, a, 24);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 2;
  maps.set(older, map);
  return map;
}

export function kept(m, role, base) {
  const older = role === 'miller';
  if (!older && role !== 'courier') return base;
  const g = m.geometry,
    { position: p, color: c, skinIndex: j } = g.attributes;
  // Fall back to the original costume if the source mesh has been replaced.
  if (p.count !== (older ? 4041 : 4051) || j.getX(1706) !== 4) return base;
  const tag = new T.BufferAttribute(new Float32Array(p.count), 1);
  g.setAttribute('part17', tag);
  const col = new T.Color();
  function dye(i, color, k = 1) {
    col.setHex(color).multiplyScalar(k);
    c.setXYZ(i, col.r, col.g, col.b);
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      bone = j.getX(i);
    const k = 0.94 + 0.07 * Math.cos(37 * x + 21 * z + y * 41);
    if (i >= 1706 && i <= 2763) {
      tag.setX(i, 1);
      const cheek =
        T.MathUtils.smoothstep(0.04 - Math.abs(y - 1.537), 0, 0.04) *
        T.MathUtils.smoothstep(Math.abs(x), 0.02, 0.066);
      const hollow = older && x < 0 ? 0.013 : 0.005;
      p.setX(i, x - Math.sign(x) * cheek * hollow);
      p.setZ(i, z - cheek * hollow);
      if (y > 1.658) dye(i, older ? 0x706359 : 0x453939, k);
      else {
        const light = T.MathUtils.clamp(c.getX(i) * 2.42 + 0.24, 0.29, 1.25);
        dye(i, older ? 0x938574 : 0xa4a69e, light * k * (1 - cheek * 0.23));
      }
    } else if ((i >= 2892 && i <= 2903) || (i >= 3032 && i <= 3043)) {
      // Recess the old matching cheek stripes beneath the painted surface.
      p.setZ(i, z - 0.056);
    } else if ((i >= 2764 && i <= 2803) || (i >= 2904 && i <= 2943)) {
      dye(i, 0x271e25, 0.68);
      p.setZ(i, z + 0.001);
    } else if ((i >= 2804 && i <= 2858) || (i >= 2944 && i <= 2998)) {
      const blind = x > 0 && !older;
      const glint = i >= 2944 ? i >= 2974 : i >= 2834;
      tag.setX(i, blind ? 2 : 3);
      dye(i, glint ? 0xefe3bf : blind ? 0xa1ada8 : 0x645643);
      const a = x > 0 ? 0.03 : -0.03;
      p.setXYZ(i, a + (x - a) * 1.18, 1.594 + (y - 1.594) * 0.89, z + 0.004);
    } else if (i >= 3044 && i <= 3124) {
      dye(i, older ? 0x81766b : 0x413737, k);
      if (i >= 3074 && i <= 3088) p.setXYZ(i, x * 1.21, y + 0.012, z * 1.36);
    } else if (bone === 12 || bone === 15 || bone === 13 || bone === 16 || bone === 3) {
      if (
        ((z < 0.4 && y < 1.094 && Math.abs(x) > 0.13) || bone === 3 || bone === 16) &&
        c.getX(i) > 0.22
      )
        dye(i, older ? 0x9e927f : 0x9e9c8e, k);
    }
    if (i >= 1616 && i <= 1705) tag.setX(i, 4);
    const bill = older ? 3615 : 3625;
    if (i >= bill && i < bill + 4) tag.setX(i, 7);
    if (i >= bill + 4 && i < bill + 44) p.setZ(i, z - 0.022);
    if (i >= 678 && i <= 713) tag.setX(i, 8);
    if (bone === 3 && y < 1.474) dye(i, older ? 0x56433c : 0x5e5750, k);
    if (!older && i >= 3195 && i <= 3242) tag.setX(i, 5);
    if (older && i >= 3173 && i <= 3196) tag.setX(i, 6);
  }
  c.needsUpdate = p.needsUpdate = true;
  const mat = base.clone(),
    old = base.onBeforeCompile,
    paint = portrait(older);
  mat.customProgramCacheKey = () => 'still17-resident';
  mat.onBeforeCompile = (sh) => {
    old(sh);
    sh.uniforms.paint17 = { value: paint };
    sh.vertexShader =
      'attribute float part17;varying float field17;\n' +
      sh.vertexShader.replace('rest16=position;', 'rest16=position;field17=part17;');
    sh.fragmentShader =
      'varying float field17;uniform sampler2D paint17;\n' +
      sh.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
   #include <color_fragment>
   if(field17>.5 && field17<1.5){
    vec4 brush=texture2D(paint17,(rest16.xy-vec2(-.128,1.456))/.256);
    diffuseColor.rgb=mix(diffuseColor.rgb,brush.rgb,brush.a*smoothstep(.037,.087,rest16.z));
   }
  `,
        )
        .replace(
          'float edgeInk=',
          `
   if(field17>1.5&&field17<3.5){
    outgoingLight+=field17<2.5?vec3(.149,.168,.145):vec3(.04,.032,.011);
   }else if(field17>3.5&&field17<4.5){
    vec2 d=(rest16.xy-vec2(.099,1.385))*vec2(1.,.86);
    float q=length(d);
    float metal=1.-smoothstep(.0009,.002,min(abs(q-.016),min(abs(abs(d.x)+abs(d.y)-.011),q)));
    outgoingLight+=vec3(.19,.099,.034)*metal;
   }else if(field17>7.5){
    float stripe=rest16.y*430.+cos(24.*rest16.x);
    outgoingLight*=.77+.22*abs(cos(stripe));
    outgoingLight+=vec3(.066,.042,.018)*smoothstep(.941,.987,cos(stripe*.31));
   }else if(field17>6.5){
    vec2 paper=(rest16.xy-vec2(-.224,.96))/vec2(.252,.305);
    vec2 ink17=paper*vec2(67.,19.);
    ink17.y+=.058*sin(ink17.x*3.2)+.022*sin(ink17.x*6.);
    float line=1.-smoothstep(.047,.186,abs(fract(ink17.y)-.5));
    float gap=fract(.13*ink17.x+floor(ink17.y)*.3);
    if(paper.x>.11&&paper.x<.87-.23*fract(floor(ink17.y)*.7)&&paper.y>.22&&paper.y<.8&&gap>.11)
      outgoingLight*=1.-.71*line;
    float border=min(.475-abs(paper.x-.5),.465-abs(paper.y-.5));
    outgoingLight*=1.-.62*(1.-smoothstep(.001,.008,abs(border-.024)));
    if(paper.y>.82 && abs(paper.x-.46)<.18)outgoingLight*=1.-.72*line;
   }else if(field17>4.5){
    float line=field17>5.5?rest16.y*219.:rest16.y*260.+abs(rest16.x)*172.;
    outgoingLight+=vec3(.121,.073,.032)*smoothstep(.80,.955,cos(line));
   }
   float edgeInk=`,
        );
  };
  return mat;
}
