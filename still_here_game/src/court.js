// A worn radial pavement. Keep the original arena ellipse and sample the
// existing terrain at each vertex, including through the slope changes.
import * as T from 'three';
import { rng } from 'sh/util';
export function court(gfx, level, s) {
  const R = rng(1781),
    c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.translate(512, 512);
  const tau = Math.PI * 2;
  g.fillStyle = '#121118';
  g.fillRect(-512, -512, 1024, 1024);
  for (let row = 0; row < 16; row++) {
    const count = 1 + row * 4,
      step = tau / count,
      offset = R() * step;
    for (let i = 0; i < count; i++) {
      const a = i * step + offset,
        b = a + step,
        r0 = row * 32 + 1,
        r1 = r0 + 30;
      const l = 44 + Math.floor(R() * 21);
      g.beginPath();
      g.arc(0, 0, r1, a, b);
      g.arc(0, 0, r0, b, a, true);
      g.closePath();
      g.fillStyle = 'rgb(' + l + ',' + (l - 3) + ',' + (l + 1) + ')';
      g.fill();
      g.lineWidth = 1.4;
      g.strokeStyle = '#151419';
      g.stroke();
      g.beginPath();
      g.arc(0, 0, r0 + 2, a + 0.01, b - 0.01);
      g.strokeStyle = 'rgba(194,160,126,.25)';
      g.stroke();
    }
  }
  for (const r of [62, 72, 217, 224, 382, 389, 478]) {
    g.beginPath();
    g.arc(0, 0, r, 0, tau);
    g.strokeStyle = '#786045';
    g.lineWidth = 1.9;
    g.stroke();
  }
  for (let j = 0; j < 53; j++) {
    let x = R() * 1024 - 512,
      y = R() * 1024 - 512;
    g.beginPath();
    g.moveTo(x, y);
    const d = R() * tau;
    for (let i = 0; i < 9; i++) {
      x += 12 * Math.sin(d + 2 * R());
      y += 10 * Math.cos(d + 2 * R());
      g.lineTo(x, y);
    }
    g.lineWidth = 0.65 + R() * 2;
    g.strokeStyle = '#1c171c';
    g.stroke();
  }
  for (let i = 0; i < 13000; i++) {
    g.fillStyle = i % 3 ? 'rgba(8,4,11,.145)' : 'rgba(136,107,77,.107)';
    g.fillRect(R() * 1024 - 512, R() * 1024 - 512, 1 + R() * 9, 1 + R() * 3);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 2;
  const geo = new T.BufferGeometry();
  // Concentric tessellation avoids a long planar fan crossing the curved horizon.
  const p = [s.x, level.terrainY(s.x, s.z) + 0.043, s.z],
    uv = [0.5, 0.5],
    idx = [];
  for (let j = 1; j <= 16; j++)
    for (let i = 0; i < 80; i++) {
      const a = (i * tau) / 80,
        x = (Math.cos(a) * j) / 16,
        z = (Math.sin(a) * j) / 16;
      const u = s.x + s.rx * x,
        v = s.z + s.rz * z;
      p.push(u, level.terrainY(u, v) + 0.043, v);
      uv.push(0.5 + 0.5 * x, 0.5 + 0.5 * z);
      const a0 = 1 + (j - 1) * 80 + i,
        b0 = 1 + (j - 1) * 80 + ((i + 1) % 80);
      if (j === 1) idx.push(0, b0, a0);
      else idx.push(a0 - 80, b0, a0, a0 - 80, b0 - 80, b0);
    }
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.deleteAttribute('normal');
  geo.computeVertexNormals();
  const m = new T.Mesh(geo, gfx.lambert(0xc4c7d6, { map: t, flatShading: false }));
  m.frustumCulled = false;
  gfx.scene.add(m);
}
