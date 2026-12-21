import {sideRoad} from './streets18.js?v=1';
// Eastbound streets, tied to the original lamp landmarks. The run-in at
// each end is level in plan so that the cobbles meet the old lane cleanly.
const streets = {
  Z1: [-652, 1146, -320, 941.4, 12],
  Z2: [650, 960, 980, 721.4, -14],
};
export function street(x, zone) {
  const r = streets[zone.id];
  if (!r || x < r[0] - 4 || x > r[2] + 13) return null;
  const [a, b, c, d, w] = r,
    t = Math.max(0, Math.min(1, (x - a) / (c - a)));
  const u = Math.PI * t;
  const y = b + (d - b) * t * t * (3 - 2 * t) + w * Math.sin(4 * u) * Math.sin(u) ** 2;
  const slope =
    ((d - b) * 6 * t * (1 - t) +
      w * Math.PI * (4 * Math.cos(4 * u) * Math.sin(u) ** 2 + Math.sin(4 * u) * Math.sin(2 * u))) /
    (c - a);
  return [y, slope, Math.max(0, a - x, x - c - 9)];
}
export function verge(x, z, zone) {
  const s = street(x, zone);
  const spur=sideRoad(x,z);
  if (!s) return spur;
  return Math.min(spur, Math.max(Math.abs(z - s[0]) / Math.hypot(1, s[1]), s[2]) - 1.36);
}

// Reserve room for the low eaves, yards and timber fence lines.
export function reserved(x, z, r = 0) {
  return (
    (x > -679-r && x < -620+r && z > 1110-r && z < 1196+r) ||
    (Math.abs(x + 320) < 13 + r && Math.abs(z - 941) < 13 + r) ||
    (Math.abs(x - 980) < 10 + r && Math.abs(z - 722) < 10 + r)
  );
}
