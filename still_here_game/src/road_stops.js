import {protectedItem} from './gear20/locks.js?v=35market';
import { shortcut } from './shortcuts24.js';
// Corrick south road stops (open world only): Mabry Tull (Stop 1, east verge) and Rusk (Stop 2, west verge).
// Self-contained so Astra's Phase 18 (rigged NPC / stall replacement) and Phase 20 (HUD / inventory / vendor UI) can swap
// the placeholder props and the DOM panels here without touching gameplay code elsewhere.
// Placeholder props are plain primitives in the game's dark-fantasy palette, seated on level.terrainY and bent with gfx materials.
import { bus } from 'sh/events';
import { makeTrackerToggle } from 'sh/ui';
import { exportSaveCode, validateSaveCode, importSaveCode } from 'sh/save_sync';
import * as THREE from 'three';
import { formatCoinHtml, formatCoin as coinPlain, ITEMS as RPG_ITEMS } from 'sh/rpg';

const SAVE_KEY = 'sh_road_stops_v1';   // quest progress only; coin, bag and gear live in rpg.js (sh_rpg_v1)
// Coin display comes from the RPG engine (single source of truth): 12 -> 12c, 125 -> 1s 25c, 20510 -> 2g 5s 10c.
export const formatCoin = formatCoinHtml;
export function coinText(copper) { return coinPlain(copper); }
// XP + coin rewards for the roadside quests (approved Z1 Lv 1-5 sheet, Dec 21 2026).
// Corrick 1-10 pacing (Dec 23 2026): quest XP raised ~15% so doing the Corrick content lands near Lv 10.
export const QUEST_XP = { mabry: 80, rusk: 105 };
export const QUEST_COIN = { mabry: 40, rusk: 60 };
const ROAD_X = -650;
export const STOPS = {
  mabry: { x: -646.7, z: 1450, name: 'Merren Sedge' },
  rusk: { x: -653.3, z: 1310, name: 'Tovin Rill' },
};
export const FEN_RIME = [   // 5 bundles all NORTH of Mabry (z < 1450, "up the lane"), z 1444..1422, alternating east/west verges, ~3.3-3.8 m off the road
  { x: -646.6, z: 1444 }, { x: -653.6, z: 1439 }, { x: -646.4, z: 1433 }, { x: -653.8, z: 1428 }, { x: -646.7, z: 1422 },
];
export const SPOOLS = [     // 4 spools all NORTH of Rusk (z < 1310, "on your way up" toward Corrick), z 1304..1284, ~2.8-3.6 m off the road
  { x: -646.9, z: 1304 }, { x: -652.9, z: 1298 }, { x: -646.8, z: 1291 }, { x: -653.6, z: 1284 },
];
const ITEMS = RPG_ITEMS;   // item definitions live in the RPG engine registry (rpg.js)
// Rusk's cart: the approved Lv 2-5 upgrade ladder (prices in rpg.js ITEMS; 10% off after Dropped Spools).
export const CART_STOCK = ['salve', 'kit', 'boots', 'jerkin', 'peatcutter_axe', 'corded_girdle', 'lantern_charm', 'grist_iron_knife'];
const GEAR_SLOTS = ['weapon', 'shoulders', 'chest', 'wrists', 'feet', 'trinket'];
const LINES = {
  mabryBark: 'Mud\'s too deep for my knees today. Still needs cutting, though.',
  mabryHook: 'You\'ve got young knees and dry boots—well, drier than mine. I\'ve Tareth Hald, seventh runner of the Six Wardens, in my wagon with a hound bite and a worse fright. He swears he saw standing dead—Ironbidden—walking south off the moor in the grey before dawn, and branded hounds pulling after them. Three houses in Bellorn have new Kept behind the curtain this week, and I\'m short on Widow’s Mint. Pull five tufts from the ditch up the lane and bring \'em back. I\'ll pay you fair.',
  mabryRemind: 'Pale-green leaves, smells like crushed pine and vinegar. Look where the ditch stays wet—five bundles, and keep an eye on the moor side while you cut.',
  mabryTurn: 'Good roots on these—they\'ll keep Tareth\'s fever down. Take the shoulder-wrap, and take Tareth\'s Sixfold Ward Chain north with Aulder\'s satchel to Dessa Orrel in Bellorn. Whatever stood up on the moor is walking this road.',
  mabryDone: 'Tareth still won\'t sleep for thinking of those standing dead. Carry the Sixfold Ward Chain north to Dessa Orrel in Bellorn, and mind the moor side.',
  ruskBark: 'Need hide on your ribs, or wire for the shelf? Both keep things together.',
  ruskGreet: 'Walking out of Aulder’s Crook in plain cloth—bold, or broke. Look over the wagon. I don\'t ask whose grandfather fought who on this moor.',
  ruskHook: 'My axle snapped two hundred paces north and spilled Vereu wire into the mud. I wasn\'t drunk, Errant. I was running. An overseer in Brazen grey passed before dawn—brass whistle, six tall dead marching in step, iron through their ribs. Pull the lead wire taut in the ditch—it caught their tracks. Haul back the other three spools too and I\'ll cut my cart prices.',
  ruskRemind: 'Look in the deep wagon ruts north of here. Tarnished brass coils—mud hasn\'t swallowed them yet. And watch the verge.',
  ruskTurn: 'Still clean, barely bent. You\'ve got better eyes than half the garrison. See the drag marks beside them? Hound tracks, and bare bone feet, all heading north. That trail runs straight into Bellorn. Here—wrap your wrists before whatever\'s in the brush takes a piece of them.',
  ruskBye: 'Keep the straps tight. Mud takes anything you drop.',
};

const fresh = () => ({ v: 1, mabry: 'new', rusk: 'new', fen: [0, 0, 0, 0, 0], spool: [0, 0, 0, 0], wireTrack: false, discount: false, chainAwarded: false });

export function createRoadStops({ gfx, level, player, ui, camera, rpg, skills = null, questEngine = null }) {
  let fiveSprigsTurnInHandler = null;
  let tovinHandler = null;
  const isMintGated = () => !!(questEngine && typeof questEngine.isFreshMintGated === 'function' && questEngine.isFreshMintGated(st));
  let st = fresh();
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { const p = JSON.parse(raw); if (p && p.v === 1) st = Object.assign(fresh(), p); } } catch (e) { /* storage blocked: session only */ }
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(st)); bus.emit('roadStops:save'); } catch (e) { /* ignore */ } };

  // Strip legacy economy fields from the quest save once rpg.js has migrated them (rpg is created first in main.js).
  if (rpg && (st.copper !== undefined || st.bag !== undefined || st.gear !== undefined || st.owned !== undefined)) { delete st.copper; delete st.bag; delete st.gear; delete st.owned; save(); }
  const copper = () => rpg.getCopper();
  let drawerOpen = false, lockedByDrawer = false;

  // ---------- 3D props ----------
  const root = new THREE.Group(); root.name = 'road_stops'; gfx.scene.add(root);
  const gy = (x, z) => level.terrainY(x, z);
  const M = {
    stone: gfx.lambertFade(0x5d5b58), stoneDark: gfx.lambertFade(0x3f3e3d),
    wood: gfx.lambertFade(0x4a3526), woodLight: gfx.lambertFade(0x6b4f34), canvas: gfx.lambertFade(0x6e6248),
    wicker: gfx.lambertFade(0x7a5c36), iron: gfx.lambertFade(0x2b2b2e),
    mabryShawl: gfx.lambertFade(0x5b5a3c), mabrySkirt: gfx.lambertFade(0x3e3428), skin: gfx.lambertFade(0xb08a6c), hair: gfx.lambertFade(0x9a948a),
    ruskSkin: gfx.lambertFade(0x23284a), ruskCoat: gfx.lambertFade(0x2e2a36), ruskHair: gfx.lambertFade(0x14121a),
    star: gfx.basic(0xe8eeff), glow: gfx.basic(0xffc36b),
    herb: gfx.lambert(0x9fbf86, { emissive: 0x4f7a3a, emissiveIntensity: 0.55 }), herbStem: gfx.lambert(0x4d6238),
    brass: gfx.lambert(0xb08a45, { emissive: 0x6a4a18, emissiveIntensity: 0.5 }),
  };
  const add = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };
  const lanterns = [];
  function lantern(parent, x, y, z) {
    add(parent, new THREE.BoxGeometry(0.22, 0.3, 0.22), M.glow, x, y, z);
    add(parent, new THREE.BoxGeometry(0.27, 0.05, 0.27), M.iron, x, y + 0.17, z);
    const l = add(parent, new THREE.SphereGeometry(0.55, 10, 8), gfx.basic(0xffb45a, { transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }), x, y, z);
    lanterns.push(l);
  }
  const cast = {};
  function person(parent, kind) {
    const g = new THREE.Group(); parent.add(g); cast[kind] = g;
    const coat = kind === 'mabry' ? M.mabryShawl : M.ruskCoat, skin = kind === 'mabry' ? M.skin : M.ruskSkin;
    const stoop = kind === 'mabry' ? 0.16 : 0;
    add(g, new THREE.CylinderGeometry(0.2, 0.3, 0.95, 8), kind === 'mabry' ? M.mabrySkirt : coat, 0, 0.48, 0);
    const torso = add(g, new THREE.CylinderGeometry(0.2, 0.24, 0.55, 8), coat, 0, 1.18, stoop * 0.6); torso.rotation.x = stoop;
    for (const s of [-1, 1]) { const a = add(g, new THREE.CylinderGeometry(0.055, 0.065, 0.55, 6), coat, s * 0.27, 1.12, 0.08); a.rotation.x = -0.35; }
    add(g, new THREE.SphereGeometry(0.15, 10, 8), skin, 0, 1.56, stoop * 1.4);
    if (kind === 'mabry') {   // shawl over head and shoulders, pinned
      add(g, new THREE.SphereGeometry(0.19, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), M.mabryShawl, 0, 1.58, stoop * 1.4 - 0.01);
      add(g, new THREE.ConeGeometry(0.34, 0.42, 8, 1, true), M.mabryShawl, 0, 1.3, 0.02);
    } else {                  // two worn braids + faint star-marks
      add(g, new THREE.SphereGeometry(0.165, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), M.ruskHair, 0, 1.58, -0.01);
      for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.03, 0.02, 0.42, 5), M.ruskHair, s * 0.15, 1.36, -0.08);
      for (const [sx, sy] of [[-0.05, 1.58], [0.04, 1.6], [0.0, 1.53]]) add(g, new THREE.SphereGeometry(0.012, 5, 4), M.star, sx, sy, 0.145);
    }
    return g;
  }

  // Stop 1: Mabry Tull, east verge, facing the road (west)
  const mabry = new THREE.Group(); mabry.position.set(STOPS.mabry.x, gy(STOPS.mabry.x, STOPS.mabry.z), STOPS.mabry.z); root.add(mabry);
  { const p = person(mabry, 'mabry'); p.rotation.y = -Math.PI / 2;
    // low dry-stone culvert along the ditch, north of her
    add(mabry, new THREE.BoxGeometry(1.3, 0.55, 0.45), M.stone, 0.2, 0.27, -1.6);
    add(mabry, new THREE.BoxGeometry(1.4, 0.18, 0.55), M.stoneDark, 0.2, 0.62, -1.6);
    add(mabry, new THREE.CylinderGeometry(0.2, 0.2, 0.5, 10), M.stoneDark, -0.5, 0.27, -1.6, Math.PI / 2, 0, 0);
    // wicker herb basket with pale bundles
    add(mabry, new THREE.CylinderGeometry(0.34, 0.26, 0.36, 10), M.wicker, -0.75, 0.18, 0.55);
    for (let i = 0; i < 4; i++) add(mabry, new THREE.ConeGeometry(0.08, 0.3, 5), M.herb, -0.86 + i * 0.08, 0.46, 0.5 + (i % 2) * 0.1, 0.2 * i, 0, 0.3 - i * 0.15);
    // warm lantern post, south side
    add(mabry, new THREE.CylinderGeometry(0.05, 0.07, 3.3, 6), M.wood, 0.3, 1.65, 1.7);
    add(mabry, new THREE.BoxGeometry(0.5, 0.05, 0.05), M.iron, 0.08, 3.25, 1.7);
    lantern(mabry, -0.15, 3.0, 1.7);
  }
  // Stop 2: Rusk, west verge, facing the road (east)
  const rusk = new THREE.Group(); rusk.position.set(STOPS.rusk.x, gy(STOPS.rusk.x, STOPS.rusk.z), STOPS.rusk.z); root.add(rusk);
  { const p = person(rusk, 'rusk'); p.position.set(0.9, 0, 0.2); p.rotation.y = Math.PI / 2;
    // plank-cart with waxed-canvas cover
    add(rusk, new THREE.BoxGeometry(1.5, 0.55, 2.4), M.wood, -0.5, 0.62, 0);
    add(rusk, new THREE.BoxGeometry(1.6, 0.08, 2.5), M.woodLight, -0.5, 0.92, 0);
    for (const s of [-1, 1]) add(rusk, new THREE.CylinderGeometry(0.42, 0.42, 0.08, 12), M.woodLight, -0.5 + s * 0.82, 0.42, 0.7, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) add(rusk, new THREE.BoxGeometry(0.08, 0.08, 1.1), M.wood, -0.5 + s * 0.5, 0.35, -1.7, -0.25, 0, 0);
    for (const s of [-1, 1]) { add(rusk, new THREE.CylinderGeometry(0.04, 0.04, 1.25, 5), M.wood, -0.5 + s * 0.7, 1.55, 0); }
    const roofL = add(rusk, new THREE.BoxGeometry(1.05, 0.05, 2.6), M.canvas, -1.0, 2.0, 0); roofL.rotation.z = 0.55;
    const roofR = add(rusk, new THREE.BoxGeometry(1.05, 0.05, 2.6), M.canvas, 0.0, 2.0, 0); roofR.rotation.z = -0.55;
    // snapped wheel leaning on the ground, crates and bundles, hanging lantern
    add(rusk, new THREE.TorusGeometry(0.42, 0.05, 6, 14), M.woodLight, -0.2, 0.44, 1.75, 0.25, 0.4, 0.1);
    add(rusk, new THREE.BoxGeometry(0.55, 0.45, 0.5), M.woodLight, 0.55, 0.22, -1.45);
    add(rusk, new THREE.BoxGeometry(0.45, 0.38, 0.42), M.wood, 0.5, 0.64, -1.5, 0, 0.3, 0);
    add(rusk, new THREE.CylinderGeometry(0.16, 0.16, 0.6, 8), M.canvas, -0.55, 1.1, -0.6, 0, 0, Math.PI / 2);
    add(rusk, new THREE.CylinderGeometry(0.14, 0.14, 0.5, 8), M.mabrySkirt, -0.35, 1.08, 0.5, Math.PI / 2, 0, 0);
    add(rusk, new THREE.CylinderGeometry(0.035, 0.035, 3.4, 6), M.iron, 0.75, 1.7, 1.55);
    add(rusk, new THREE.BoxGeometry(0.06, 0.06, 0.6), M.iron, 0.75, 3.36, 1.3);
    lantern(rusk, 0.75, 3.05, 1.05);
  }

  // pickups
  const fen = FEN_RIME.map((p, i) => {
    const g = new THREE.Group(); const y = gy(p.x, p.z); g.position.set(p.x, y, p.z); root.add(g);
    for (let k = 0; k < 5; k++) { const a = k * 1.26; add(g, new THREE.ConeGeometry(0.11, 0.62 + (k % 2) * 0.14, 5), M.herb, Math.cos(a) * 0.17, 0.32, Math.sin(a) * 0.17, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); }
    const halo = add(g, new THREE.SphereGeometry(0.62, 10, 8), gfx.basic(0xbfe89a, { transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.3, 0);
    return { ...p, i, g, halo, y, kind: 'fen' };
  });
  const spool = SPOOLS.map((p, i) => {
    const g = new THREE.Group(); const y = gy(p.x, p.z); g.position.set(p.x, y, p.z); root.add(g);
    add(g, new THREE.CylinderGeometry(0.24, 0.24, 0.22, 12), M.brass, 0, 0.08, 0);
    for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.3, 0.3, 0.03, 12), M.wood, 0, 0.11 + s * 0.115, 0);
    const halo = add(g, new THREE.SphereGeometry(0.4, 10, 8), gfx.basic(0xffd08a, { transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.15, 0);
    return { ...p, i, g, halo, y, kind: 'spool' };
  });
  // Quest pickups exist in the world only while their quest is accepted and not yet turned in (active / ready).
  const fenLive = () => st.mabry === 'active' || st.mabry === 'ready';
  const spoolLive = () => st.rusk === 'active' || st.rusk === 'ready';
  const syncPickups = () => { fen.forEach((f) => { f.g.visible = fenLive() && !st.fen[f.i]; }); spool.forEach((f) => { f.g.visible = spoolLive() && !st.spool[f.i]; }); };
  syncPickups();

  // ---------- DOM ----------
  const css = document.createElement('style');
  css.textContent = [
    '#rsAct{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--sab) + 150px);z-index:15;display:none;min-width:132px;padding:13px 22px;border-radius:26px;border:1.5px solid rgba(201,154,74,.85);background:linear-gradient(rgba(40,32,20,.92),rgba(16,13,9,.95));color:var(--bone);font:600 14px/1 inherit;letter-spacing:.08em;text-shadow:0 1px 2px #000;box-shadow:0 4px 18px #000;touch-action:manipulation}',
    '#rsAct small{display:block;margin-top:4px;font-size:9px;letter-spacing:.14em;color:var(--dim);text-transform:uppercase}',
    '#rsHud{position:fixed;left:calc(var(--sal) + 12px);top:calc(var(--sat) + 58px);z-index:8;display:flex;flex-direction:column;gap:5px;align-items:flex-start;max-width:200px;font-size:11px;line-height:1.35;color:var(--bone);text-shadow:0 1px 2px #000}',
    '#rsHud .rscoin{padding:3px 9px;border-radius:10px;background:rgba(8,9,12,.6);border:1px solid rgba(201,154,74,.45);pointer-events:none}',
    '#rsHud .rscoin b{color:#f0c46a}',
    '.coin b{font-weight:700;padding:0 4px;border-radius:6px;margin-right:2px}.coin .cc{color:#e8a06a;background:rgba(184,110,60,.18)}.coin .cs{color:#dfe4ea;background:rgba(190,198,210,.16)}.coin .cg{color:#f6cf5a;background:rgba(220,175,50,.18)}',
    '#rsHud .rsq{pointer-events:auto;padding:4px 9px 5px;border-left:2px solid var(--amber);background:linear-gradient(90deg,rgba(8,9,12,.62),rgba(8,9,12,0))}',
    '#rsHud .rsq h4{margin:0 0 2px;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:var(--amber);font-weight:600}',
    '#rsHud .rsq .done{color:#9fd39a}',
    '#rsxp{pointer-events:none;display:flex;align-items:center;gap:6px;padding:3px 9px 3px 7px;border-radius:10px;background:rgba(8,9,12,.6);border:1px solid rgba(201,154,74,.45)}',
    '.rslvl{font-size:11px;color:#f0c46a;letter-spacing:.04em;white-space:nowrap}',
    '.rsbar{display:inline-block;width:62px;height:6px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden}',
    '.rsbar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#8d6bd1,#c3a6ff);transition:width .35s}',
    '.rsxpt{font-size:9px;color:var(--dim);white-space:nowrap}',
    '#tl #rsxp{position:absolute;left:56px;top:calc(50% + 9px);width:138px;box-sizing:border-box;margin:0;padding:0;border:0;border-radius:0;background:none;gap:5px;text-shadow:0 1px 2px #000,0 0 4px #000}',
    '#tl #rsxp .rsxpt{color:#e8dfc8}',
    '#tl #rsxp .rsbar{flex:1;width:auto;min-width:30px}',
    '#rsDrawer{position:fixed;left:0;right:0;bottom:0;z-index:24;display:none;max-height:78vh;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;padding:10px 14px calc(var(--sab) + 16px);border-radius:16px 16px 0 0;background:linear-gradient(rgba(18,19,24,.98),rgba(9,10,13,.99));border-top:1px solid rgba(201,154,74,.6);box-shadow:0 -8px 30px #000;color:var(--ink);font-size:12px}',
    '#rsDrawer.gearOpen{inset:0;z-index:75;max-height:none;border:0;border-radius:0;overflow:hidden;touch-action:manipulation;background:#080a0f;padding:var(--sat,0px) var(--sar,0px) var(--sab,0px) var(--sal,0px)}',
    '#rsDrawer .hd{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}',
    '#rsDrawer .hd b{font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:var(--amber)}',
    '#rsDrawer h5{margin:10px 0 4px;font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--amber);font-weight:600}',
    '#rsDrawer .xp{display:flex;align-items:center;gap:8px;font-size:11px;color:var(--dim)}',
    '#rsDrawer .xp .rsbar{display:inline-block;flex:1;height:7px;border-radius:4px;background:rgba(255,255,255,.1);overflow:hidden}',
    '#rsDrawer .xp .rsbar i{display:block;height:100%;background:linear-gradient(90deg,#8d6bd1,#c3a6ff)}',
    '#rsDrawer .stats{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px}',
    '#rsDrawer .stats div{display:flex;justify-content:space-between;padding:5px 8px;border-radius:7px;background:rgba(255,255,255,.035)}',
    '#rsDrawer .stats span{color:var(--dim)}#rsDrawer .stats b{color:var(--bone)}',
    '#rsDrawer .rw{display:flex;gap:8px;align-items:center;padding:7px 8px;margin-top:4px;border-radius:8px;background:rgba(255,255,255,.035);border:1px solid rgba(232,223,200,.12)}',
    '#rsDrawer .rw .n{flex:1;min-width:0}#rsDrawer .rw .n b{display:block;font-size:12.5px;color:var(--bone)}#rsDrawer .rw .n span{display:block;font-size:10px;color:var(--dim)}',
    '#rsDrawer .rw .sl{width:66px;flex:none;font-size:9.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--dim)}',
    '#rsDrawer .rw .empty{color:var(--dim);font-style:italic}',
    '#rsDrawer button{min-height:36px;padding:8px 13px;border-radius:9px;border:1px solid rgba(201,154,74,.7);background:rgba(201,154,74,.18);color:var(--bone);font:600 12px/1 inherit;letter-spacing:.04em;touch-action:manipulation}',
    '#rsDrawer button.sec{background:rgba(255,255,255,.04);border-color:rgba(232,223,200,.3);color:var(--dim)}',
    '#rsDrawer button:disabled{opacity:.4}',
    '#rsDrawer .ft{font-size:9.5px;color:var(--dim);margin-top:10px;text-align:center}',
    '#rsDrawer .tabs{display:flex;gap:6px;margin:2px 0 6px}',
    '#rsDrawer .tabs button{flex:1;min-height:34px}',
    '#rsDrawer .tabs button.on{background:rgba(201,154,74,.38);border-color:rgba(240,196,106,.95);color:#f6e7c4}',
    '#rsDrawer .chips{display:flex;flex-wrap:wrap;gap:5px;overflow:visible;padding:2px 0 4px;touch-action:pan-y}',
    '#rsDrawer .chips button{flex:none;min-height:30px;padding:6px 10px;font-size:11px;background:rgba(255,255,255,.04);border-color:rgba(232,223,200,.28);color:var(--dim)}',
    '#rsDrawer .chips button.on{background:rgba(201,154,74,.3);border-color:rgba(240,196,106,.9);color:#f6e7c4}',
    '#rsDrawer .skcard{padding:8px 9px;margin-top:6px;border-radius:9px;background:rgba(255,255,255,.035);border:1px solid rgba(232,223,200,.12)}',
    '#rsDrawer .skcard.locked{opacity:.62}',
    '#rsDrawer .skcard .top{display:flex;justify-content:space-between;gap:8px;align-items:baseline}',
    '#rsDrawer .skcard .top b{font-size:13px;color:var(--bone)}#rsDrawer .skcard .top span{font-size:10px;color:var(--dim);white-space:nowrap}',
      '#rsDrawer .svbox{padding:10px;margin-top:8px;border-radius:10px;background:rgba(255,255,255,.035);border:1px solid rgba(232,223,200,.14)}',
      '#rsDrawer .svstat{font-size:11.5px;color:#a8e070;margin-bottom:4px;font-weight:600}',
      '#rsDrawer .svta{width:100%;min-height:66px;margin:6px 0;padding:8px;border-radius:8px;border:1px solid rgba(232,223,200,.24);background:rgba(6,8,12,.82);color:var(--bone);font:500 11px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace;-webkit-user-select:text;user-select:text;touch-action:manipulation;resize:none}',
      '#rsDrawer .svrow{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}#rsDrawer .svrow button{flex:1;min-width:110px}',
      '#rsDrawer .svmsg{font-size:11px;margin-top:6px;line-height:1.35;color:var(--dim)}#rsDrawer .svmsg.ok{color:#a8e070}#rsDrawer .svmsg.err{color:#e07b6a}',
    '#rsDrawer .skcard .tag{display:inline-block;font-size:9px;letter-spacing:.08em;text-transform:uppercase;padding:1px 5px;border-radius:5px;margin-left:5px;border:1px solid rgba(201,154,74,.5);color:var(--amber);vertical-align:1px}',
    '#rsDrawer .skcard .tag.ult{border-color:rgba(195,166,255,.6);color:#c3a6ff}#rsDrawer .skcard .tag.var{border-color:rgba(232,223,200,.3);color:var(--dim)}',
    '#rsDrawer .skcard p{margin:4px 0 0;font-size:11.5px;line-height:1.38;color:var(--ink)}',
    '#rsDrawer .skcard .m{margin-top:4px;font-size:10.5px;color:#f0c46a;line-height:1.35}',
    '#rsDrawer .skcard .ef{margin-top:3px;font-size:10.5px;line-height:1.35}',
    '#rsDrawer .skcard .ef.deb{color:#e39a8a}#rsDrawer .skcard .ef.buf{color:#9fd39a}',
    '#rsDrawer .note{font-size:10.5px;color:var(--dim);line-height:1.35;margin-top:4px}',
    '#rsDlg{touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;position:fixed;left:12px;right:12px;bottom:calc(var(--sab) + 14px);z-index:22;display:none;padding:12px 14px 12px;border-radius:12px;background:linear-gradient(rgba(16,17,21,.96),rgba(9,10,13,.98));border:1px solid rgba(201,154,74,.55);box-shadow:0 6px 26px #000;color:var(--ink);max-height:70vh;overflow-y:auto}',
    '#rsDlg .who{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--amber);margin-bottom:6px}',
    '#rsDlg .tx{font-size:14.5px;line-height:1.45;color:var(--bone)}',
    '#rsDlg .row{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:10px}',
    '#rsDlg button{padding:10px 16px;border-radius:9px;border:1px solid rgba(201,154,74,.7);background:rgba(201,154,74,.18);color:var(--bone);font:600 13px/1 inherit;letter-spacing:.05em;touch-action:manipulation}',
    '#rsDlg button.sec{background:rgba(255,255,255,.04);border-color:rgba(232,223,200,.3);color:var(--dim)}',
    '#rsDlg button:disabled{opacity:.4}',
    '#rsDlg .shop{margin-top:8px;display:flex;flex-direction:column;gap:6px}',
    '#rsDlg .it{display:flex;gap:8px;align-items:center;padding:7px 8px;border-radius:8px;background:rgba(255,255,255,.035);border:1px solid rgba(232,223,200,.12)}',
    '#rsDlg .it .n{flex:1}#rsDlg .it .n b{display:block;font-size:13px;color:var(--bone)}#rsDlg .it .n span{font-size:10.5px;color:var(--dim);font-style:italic}',
    '#rsDlg .it .p{font-size:12px;color:#f0c46a;white-space:nowrap}#rsDlg .it .p s{color:var(--dim);margin-right:4px}',
    '#rsDlg .purse{font-size:11px;color:var(--dim);margin-top:6px}#rsDlg .purse b{color:#f0c46a}',
    '.rsnp{position:absolute;left:0;top:0;transform:translate(-50%,-100%);text-align:center;white-space:nowrap;display:none;text-shadow:0 1px 3px #000,0 0 6px #000}',
    '.rsnp .mk{display:block;font-size:20px;font-weight:800;line-height:1;color:#f0c46a}',
    '.rsnp .mk.turn{color:#9fd39a}.rsnp .mk.prog{color:#b9b1a4;font-size:15px}',
    '#rsDlg .selltabs{display:flex;gap:6px;margin:2px 0 8px}#rsDlg .selltabs button{flex:1;padding:9px 10px}#rsDlg .selltabs button.on{background:rgba(201,154,74,.38);border-color:#f0c46a}',
    '#rsDlg .worn{font-size:10.5px;color:var(--dim);margin-top:6px;font-style:italic}',
    '.rsnp .nm{display:block;font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--bone)}',
  ].join('\n');
  document.head.appendChild(css);
  const mk = (tag, id, parent) => { const e = document.createElement(tag); if (id) e.id = id; (parent || document.body).appendChild(e); return e; };
  const act = mk('button', 'rsAct');
  const hud = mk('div', 'rsHud');
  // Progress and quests stay on the left. The shortcut column is fixed on the right.
  const tlEl = document.getElementById('tl');
  const xpRow = mk('div', 'rsxp', tlEl || hud);   // level + XP sit directly under the health bar (open world only), out of flow so the health bar stays put
  xpRow.innerHTML = '<b class="rslvl">Lv 1</b><span class="rsbar"><i></i></span><small class="rsxpt"></small>';
  const lvlEl = xpRow.querySelector('.rslvl'), xpFill = xpRow.querySelector('.rsbar i'), xpTxt = xpRow.querySelector('.rsxpt');
  const bagBtn = shortcut('rsBag', 'Bag and gear', 'rsDrawer');
  function updateBagButton({ used, capacity, encumbered }) {
    const state = encumbered ? 'over' : used === capacity ? 'full' : 'normal';
    if (bagBtn.dataset.load === state) return;
    const previous = bagBtn.dataset.load;
    bagBtn.dataset.load = state;
    const hint = document.getElementById('hint');
    if (hint) hint.hidden = encumbered;
    const label = encumbered ? 'Overburdened. Walk only. Open bag and gear' :
      state === 'full' ? 'Bag full. Open bag and gear' : 'Bag and gear';
    bagBtn.title = label;
    bagBtn.setAttribute('aria-label', label);
    if (!previous) return;
    if (encumbered) ui.toast('Free up bag space to run and dodge.', 'Overburdened');
    else if (previous === 'over') ui.toast('You can run and dodge again.');
  }
  updateBagButton(rpg.getBagLoad());
  const questEl = mk('div', 'rsq', hud);
  // Quest tracker minimized by default; tap toggles; auto-expands ~5 s when an objective is met / a stage advances (ui.js makeTrackerToggle).
  let questToggle = null, questKey = null;
  const drawer = mk('div', 'rsDrawer'); drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-label', 'Character and bag');
  const dlg = mk('div', 'rsDlg');
  const wui = document.getElementById('wui') || document.body;
  const plates = {};
  for (const k of ['mabry', 'rusk']) { const e = mk('div', null, wui); e.className = 'rsnp'; e.innerHTML = '<span class="mk"></span><span class="nm"></span>'; plates[k] = e; }
  plates.mabry.querySelector('.nm').textContent = 'Merren Sedge · Herb-Cutter';
  plates.rusk.querySelector('.nm').textContent = 'Tovin Rill · Salvager & Trader';

  let panel = null;   // null | 'mabry' | 'rusk' | 'shop'
  let lockedByPanel = false, panelFrom = null;   // walking ~7 m away from where the dialogue opened closes it
  const isOpen = () => panel !== null;
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  const btn = (label, fn, cls, dis) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; if (dis) b.disabled = true; b.addEventListener('pointerdown', stop); b.addEventListener('pointerup', (e) => { stop(e); if (!b.disabled) fn(); }); b.addEventListener('click', (e) => e.stopPropagation()); return b; };
  function closePanel() { panel = null; dlg.style.display = 'none'; if (lockedByPanel) { player.locked = false; lockedByPanel = false; } refreshHud(); }
  function openPanel(kind) {
    panel = kind; panelFrom = { x: player.x, z: player.z }; act.style.display = 'none'; dlg.style.display = 'block'; dlg.innerHTML = '';   // dialogue does not lock movement (Dec 15 backlog #3)
    const who = mk('div', null, dlg); who.className = 'who'; const tx = mk('div', null, dlg); tx.className = 'tx'; const row = mk('div', null, dlg); row.className = 'row';
    const fenN = st.fen.reduce((a, b) => a + b, 0), spN = st.spool.reduce((a, b) => a + b, 0);
    if (kind === 'mabry') {
      who.textContent = 'Merren Sedge · Herb-Cutter';
      if (st.mabry === 'new' && isMintGated()) {
        tx.textContent = LINES.mabryBark;
        row.append(btn('Leave', closePanel, 'sec'));
      } else if (st.mabry === 'new') {
        tx.textContent = 'Pale leaves, crushed pine and vinegar. Five tufts from the north ditch—and watch the pines while you bend.';
        row.append(btn('Accept Quest', () => { st.mabry = fenN >= 5 ? 'ready' : 'active'; save(); syncPickups(); questEngine?.recordFiveSprigsAccepted?.(); ui.toast(fenN ? 'Five Sprigs for the Dead accepted · Widow’s Mint ' + fenN + '/5' : 'Five Sprigs for the Dead accepted'); if (fenN >= 5) openPanel('mabry'); else closePanel(); }), btn('Leave', closePanel, 'sec'));
      } else if (st.mabry === 'active' && fenN < 5) { tx.textContent = LINES.mabryRemind + ' (' + fenN + '/5)'; row.append(btn('Leave', closePanel, 'sec')); }
      else if (st.mabry !== 'done') { tx.textContent = LINES.mabryTurn; row.append(btn(st.turnInInProgress && st.chainAwarded ? 'Continue' : 'Turn In', () => { turnInMabry(); }), btn('Leave', closePanel, 'sec')); }
      else { tx.textContent = LINES.mabryDone; row.append(btn('Leave', closePanel, 'sec')); }
    } else if (kind === 'rusk') {
      if (typeof tovinHandler === 'function') { closePanel(); tovinHandler(); return; }
      who.textContent = 'Tovin Rill · Salvager & Trader';
      if (st.rusk === 'new') {
        tx.textContent = LINES.ruskGreet + ' ' + LINES.ruskHook;
        row.append(btn('Accept Quest', () => { st.rusk = spN >= 4 ? 'ready' : 'active'; save(); syncPickups(); ui.toast(spN ? 'Four Turns of Wire accepted · Spools ' + spN + '/4' : 'Four Turns of Wire accepted'); if (spN >= 4) openPanel('rusk'); else closePanel(); }), btn('Browse Cart', () => openPanel('shop')), btn('Leave', closePanel, 'sec'));
      } else if (st.rusk === 'active' && spN < 4) { tx.textContent = LINES.ruskRemind + ' (' + spN + '/4)'; row.append(btn('Browse Cart', () => openPanel('shop')), btn('Leave', closePanel, 'sec')); }
      else if (st.rusk !== 'done') { tx.textContent = LINES.ruskTurn; row.append(btn('Turn In', () => { turnInRusk(); }), btn('Browse Cart', () => openPanel('shop')), btn('Leave', closePanel, 'sec')); }
      else { tx.textContent = LINES.ruskBye + (st.discount ? ' Your cut still stands—ten off the hundred, as promised.' : ''); row.append(btn('Browse Cart', () => openPanel('shop')), btn('Leave', closePanel, 'sec')); }
    } else if (kind === 'shop') {
      who.textContent = 'Tovin’s Cart' + (st.discount ? ' · 10% off' : '');
      tx.textContent = '';
      const shop = mk('div', null, dlg); shop.className = 'shop';
      for (const id of CART_STOCK) {
        const it = ITEMS[id], price = st.discount ? Math.round(it.price * 0.9) : it.price, owned = it.kind === 'equipment' && rpg.owns(id);
        const r = mk('div', null, shop); r.className = 'it'; r.dataset.item = id;
        const n = mk('div', null, r); n.className = 'n'; n.innerHTML = '<b></b><span></span>'; n.querySelector('b').textContent = it.name; n.querySelector('span').textContent = it.tip;
        const p = mk('div', null, r); p.className = 'p'; p.innerHTML = (st.discount ? '<s>' + coinText(it.price) + '</s>' : '') + formatCoin(price);
        r.append(btn(owned ? 'Owned' : 'Buy', () => buy(id), owned ? 'sec' : '', owned || !rpg.canAfford(price)));
      }
      const tabs = mk('div', null, dlg); tabs.className = 'selltabs'; dlg.insertBefore(tabs, shop);
      const tb = btn('Buy', () => { shopTab = 'buy'; openPanel('shop'); }, shopTab === 'buy' ? 'on' : 'sec');
      const ts = btn('Sell', () => { shopTab = 'sell'; openPanel('shop'); }, shopTab === 'sell' ? 'on' : 'sec');
      tabs.append(tb, ts);
      if (shopTab === 'sell') {
        who.textContent = 'Tovin’s Cart · Sell';
        tx.textContent = 'Tovin Rill pays fair coin for salvage, spare goods and gear you are not wearing.';
        shop.innerHTML = '';
        const bag = rpg.getInventory().filter((b) => !protectedItem(b.id) && sellValue(b.item) > 0);
        if (!bag.length) { const e = mk('div', null, shop); e.className = 'it'; e.innerHTML = '<div class="n"><b>Nothing to sell</b><span>Salvage from roadside kills and spare goods show up here.</span></div>'; }
        for (const b of bag) {
          const it = b.item, v = sellValue(it);
          const r = mk('div', null, shop); r.className = 'it'; r.dataset.sell = b.id; r.dataset.item = b.id;
          const n = mk('div', null, r); n.className = 'n'; n.innerHTML = '<b></b><span></span>';
          n.querySelector('b').textContent = it.name + (b.qty > 1 ? ' ×' + b.qty : '');
          n.querySelector('span').textContent = (it.kind === 'equipment' ? 'Spare gear · ' : '') + coinText(v) + ' each';
          const p = mk('div', null, r); p.className = 'p'; p.innerHTML = formatCoin(v);
          r.append(btn('Sell', () => sell(b.id, 1)));
          if (b.qty > 1) r.append(btn('All', () => sell(b.id, b.qty), 'sec'));
        }
        const worn = Object.values(rpg.getEquipment()).map((id) => ITEMS[id] && ITEMS[id].name).filter(Boolean);
        if (worn.length) { const w = mk('div', null, dlg); w.className = 'worn'; w.textContent = 'Worn and protected (take it off in Bag / Gear to sell): ' + worn.join(', '); }
      }
      const purse = mk('div', null, dlg); purse.className = 'purse'; purse.innerHTML = 'Your coin: ' + formatCoin(copper());
      row.append(btn('Back', () => openPanel('rusk'), 'sec'), btn('Leave', closePanel, 'sec'));
      dlg.append(row);   // keep Back / Leave under the Buy / Sell lists
    }
  }

  function markMabryRewardsClaimed(res) {
    const hadChain = st.chainAwarded;
    st.fen = [1, 1, 1, 1, 1];
    st.chainAwarded = true;
    save(); syncPickups();
    if (!hadChain && res && res.reward && res.reward.claimed) {
      const chainNote = rpg.owns('sixfold_ward_chain') ? ' · Sixfold Ward Chain received' : '';
      ui.toast('Five Sprigs for the Dead · +' + coinText(QUEST_COIN.mabry) + chainNote + ' · Fenn’s Wool Mantle');
      try { bus.emit('story:stage', { key: 'mabry', stage: 2, questId: 'five_sprigs', item: 'sixfold_ward_chain' }); } catch (e) {}
    }
    refreshHud();
  }
  function finalizeMabryTurnIn() {
    st.mabry = 'done';
    st.turnInInProgress = false;
    st.chainAwarded = true;
    st.fen = [1, 1, 1, 1, 1];
    save(); syncPickups();
    refreshHud();
  }
  function turnInMabry() {
    if (st.mabry === 'done') return;
    if (typeof fiveSprigsTurnInHandler === 'function') {
      st.fen = [1, 1, 1, 1, 1];
      st.turnInInProgress = true;
      save(); syncPickups();
      closePanel();
      fiveSprigsTurnInHandler();
      return;
    }
    st.mabry = 'done'; st.turnInInProgress = false; st.fen = [1, 1, 1, 1, 1];
    const hadChain = st.chainAwarded || rpg.owns('sixfold_ward_chain');
    let chainNote = '';
    if (questEngine && typeof questEngine.recordFiveSprigsTurnIn === 'function') {
      const res = questEngine.recordFiveSprigsTurnIn(rpg);
      st.chainAwarded = true;
      if (!hadChain && rpg.owns('sixfold_ward_chain')) chainNote = ' · Sixfold Ward Chain received';
      save(); syncPickups();
      if (res && res.reward && res.reward.claimed) {
        ui.toast('Five Sprigs for the Dead · +' + coinText(QUEST_COIN.mabry) + chainNote + ' · Fenn’s Wool Mantle');
      }
    } else {
      if (!hadChain) {
        rpg.addItem('sixfold_ward_chain', 1);
        st.chainAwarded = true;
        chainNote = ' · Sixfold Ward Chain received';
      }
      save(); syncPickups();
      rpg.addCoin(QUEST_COIN.mabry); const where = rpg.giveGear('shoulders');
      ui.toast('Five Sprigs for the Dead · +' + coinText(QUEST_COIN.mabry) + chainNote + (where === 'bag' ? ' · Fenn’s Wool Mantle added to bag' : ''));
      rpg.addXp(QUEST_XP.mabry);
    }
    try { bus.emit('story:stage', { key: 'mabry', stage: 2, questId: 'five_sprigs', item: 'sixfold_ward_chain' }); } catch (e) {}
    panel = 'mabry'; dlg.innerHTML = ''; const who = mk('div', null, dlg); who.className = 'who'; who.textContent = 'Merren Sedge · Herb-Cutter';
    const tx = mk('div', null, dlg); tx.className = 'tx'; tx.textContent = 'Five Sprigs for the Dead complete. ' + LINES.mabryDone; const row = mk('div', null, dlg); row.className = 'row'; row.append(btn('Leave', closePanel));
    refreshHud();
  }
  function acceptRusk() {
    if (st.rusk === 'new') {
      st.rusk = (st.wireTrack || st.spool[0]) ? 'ready' : 'active';
      save(); syncPickups(); refreshHud();
    }
  }
  function applyTovinDiscount() {
    if (!st.discount) { st.discount = true; save(); refreshHud(); }
  }
  function finalizeRuskTurnIn(optionalSpoolsCount = 0) {
    st.rusk = 'done';
    st.wireTrack = true;
    st.spool[0] = 1;
    if (optionalSpoolsCount >= 3) st.discount = true;
    save(); syncPickups();
    try { bus.emit('story:stage', { key: 'rusk', stage: 3 }); } catch (e) {}
    refreshHud();
  }
  function turnInRusk() {
    const optCount = (st.spool[1] ? 1 : 0) + (st.spool[2] ? 1 : 0) + (st.spool[3] ? 1 : 0);
    if (questEngine && typeof questEngine.recordTovinTurnIn === 'function') {
      questEngine.recordTovinTurnIn(rpg, optCount);
      finalizeRuskTurnIn(optCount);
      openPanel('rusk');
      return;
    }
    st.rusk = 'done'; st.wireTrack = true; st.spool[0] = 1; if (optCount >= 3) st.discount = true; save(); syncPickups();
    rpg.addCoin(QUEST_COIN.rusk); const where = rpg.giveGear('wrists');
    ui.toast('Four Turns of Wire · +' + coinText(QUEST_COIN.rusk) + (st.discount ? ' · 10% off at Tovin’s cart' : '') + (where === 'bag' ? ' · Tovin’s Wrist Wraps added to bag' : ''));
    rpg.addXp(QUEST_XP.rusk); try { bus.emit('story:stage', { key: 'rusk', stage: 3 }); } catch (e) {}
    openPanel('rusk');
  }
  // Rusk's Sell tab: only unequipped bag stacks are listed, so worn gear can never be sold from here.
  let shopTab = 'buy';
  function sellValue(it) {
    if (!it || it.kind === 'quest') return 0;
    if (it.sell > 0) return it.sell;
    if (it.price > 0) return Math.max(1, Math.round(it.price * 0.5));
    if (it.id === 'broth') return 4;
    return 0;
  }
  function sell(id, qty = 1) {
    const it = ITEMS[id], v = sellValue(it);
    const have = (rpg.getInventory().find((b) => b.id === id) || { qty: 0 }).qty;   // bag only, never worn gear
    qty = Math.min(qty, have);
    if (protectedItem(id) || !it || v <= 0 || qty <= 0) { ui.toast('Tovin Rill will not buy that'); return false; }
    if (!rpg.removeItem(id, qty)) return false;
    rpg.addCoin(v * qty);
    ui.toast('Sold ' + (qty > 1 ? qty + 'x ' : '') + it.name + ' · +' + coinText(v * qty));
    openPanel('shop');
    return true;
  }
  function buy(id) {
    const it = ITEMS[id]; if (it.kind === 'equipment' && rpg.owns(id)) return;
    const price = st.discount ? Math.round(it.price * 0.9) : it.price;
    if (!rpg.spendCoin(price)) { ui.toast('Not enough copper'); return; }
    if (it.kind === 'equipment') rpg.giveGear(id); else rpg.addItem(id, 1);
    ui.toast('Bought: ' + it.name); openPanel('shop');
  }
  const useItem = (id) => rpg.useItem(id);

  let storyHud = null;   // story_vein.js: () => html for the main-story vein tracker (replaces the roadside quest lines)
  let sideHud = null;    // corrick_fill.js: () => html for active / ready side quests (shown inside the same Quest tracker)
  function refreshHud() {
    const snap = rpg.getSnapshot();
    if (lvlEl.textContent !== String(snap.level)) {
      lvlEl.textContent = snap.level;
      lvlEl.setAttribute('aria-label', 'Level ' + snap.level);
    }
    const pct = snap.xpToNext ? Math.min(100, 100 * snap.xp / snap.xpToNext) : 100;
    const xp = snap.xpToNext ? snap.xp + ' / ' + snap.xpToNext + ' XP' : 'Max level';
    if (xpTxt.textContent !== xp) { xpFill.style.width = pct.toFixed(1) + '%'; xpTxt.textContent = xp; }
    const fenN = st.fen.reduce((a, b) => a + b, 0), spN = st.spool.reduce((a, b) => a + b, 0);
    const qs = [];
    if (st.mabry === 'active' || st.mabry === 'ready') qs.push('<h4>Five Sprigs for the Dead</h4><div class="' + (fenN >= 5 ? 'done' : '') + '">' + (fenN >= 5 ? 'Return to Merren Sedge' : 'Widow’s Mint bundles ' + fenN + '/5') + '</div>');
    if (st.rusk === 'active' || st.rusk === 'ready') qs.push('<h4>Four Turns of Wire</h4><div class="' + (spN >= 4 ? 'done' : '') + '">' + (spN >= 4 ? 'Return to Tovin Rill' : 'Vereu Wire spools ' + spN + '/4') + '</div>');
    let html = null;
    if (storyHud) { let h = ''; try { h = storyHud({ mabry: st.mabry, rusk: st.rusk, fenN, spN }) || ''; } catch (e) { h = ''; } if (h) html = h; }
    if (html === null) html = qs.join('');
    if (sideHud) {   // corrick_fill.js: active / ready side quests listed under the main quest content
      let sh = ''; try { sh = sideHud() || ''; } catch (e) { sh = ''; }
      if (sh) html = (html || '') + sh;
    }
    if (questEl.__qh !== html) {   // refreshHud runs twice a second: only rewrite when the text changed (keeps the toggle pill)
      questEl.__qh = html; questEl.innerHTML = html;
    }
    questEl.style.display = html ? 'block' : 'none';
    if (!questToggle) questToggle = makeTrackerToggle(questEl, () => questEl.querySelector('h4 + div b, h4 + div strong')?.textContent || questEl.querySelector('h4')?.textContent || 'Quest');
    // progress key ignores distances so walking never pops the tracker open; stage / count / state changes do
    const key = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    if (html) questToggle.update(questKey === null ? (questKey = key) : key);
    if (html && questKey === null) questKey = key;
    // A half-second quest refresh must never replace a focused input or scrollable skill list.
    if (drawerOpen && drawerTab === 'skills') updateSkillTimers();
  }
  refreshHud();

  // ---------- Bag / Stats drawer (temporary, self-contained; Astra's Phase 20 screens replace it via window.__game.rpg) ----------
  const SLOT_LABEL = { weapon: 'Weapon', chest: 'Chest', shoulders: 'Shoulders', wrists: 'Wrists', feet: 'Feet', trinket: 'Trinket' };
  const statText = (stt) => { if (!stt) return ''; return Object.keys(stt).filter((k) => stt[k]).map((k) => '+' + (k === 'critChance' ? Math.round(stt[k] * 100) + '%' : stt[k]) + ' ' + ({ maxHp: 'Max HP', attack: 'Attack', defense: 'Defense', critChance: 'Crit' }[k] || k)).join(', '); };
  let drawerTab = 'gear', skCat = 'class', skClass = null, skWeapon = null;
  const TARGET_LABEL = { enemy: 'Single enemy', enemies_aoe: 'All nearby enemies', ally: 'Self or one ally', allies_aoe: 'Self + nearby allies', self: 'Self' };
  function updateSkillTimers() {
    for (const el of drawer.querySelectorAll('[data-timer]')) {
      const seconds = Math.ceil(skills.getCooldown(el.dataset.timer));
      const text = seconds > 0 ? seconds + 's remaining' : '';
      if (el.textContent !== text) el.textContent = text;
    }
  }
  function renderLoadout(list) {
    const panel = mk('div', null, drawer); panel.className='classLoadout';
    const title = mk('h5', null, panel); title.textContent='Class skills';
    const slots=skills.getLoadout(),choices=list.filter(s=>s.slot==='class');
    const help=mk('div',null,panel);help.className='note';
    help.textContent='Slots run from the weapon toward the ultimate. Choosing a skill already on the bar swaps the two.';
    const selects=slots.map((id,index)=>{
      const row=mk('label',null,panel);
      mk('b',null,row).textContent=String(index+1);
      const select=mk('select',null,row);
      select.setAttribute('aria-label','Class skill '+(index+1));
      for(const s of choices) {
        const opt=mk('option',null,select);
        opt.value=s.id;
        opt.textContent=s.name+(s.unlocked?'':' · Lv '+s.unlockLevel);
        opt.disabled=!s.unlocked;
      }
      select.value=id;
      select.disabled=!skills.getSkill(id).unlocked;
      select.addEventListener('change',()=>{
        const ok=skills.assignClassSkill(index,select.value);
        const bar=skills.getLoadout();
        selects.forEach((field,i)=>field.value=bar[i]);
        if(ok) feedback.textContent='Slot '+(index+1)+' · '+skills.getSkill(bar[index]).name+' equipped';
      });
      return select;
    });
    const feedback=mk('small',null,panel);feedback.setAttribute('role','status');
  }
  function renderSkillsTab() {
    const lv = rpg.getLevel();
    if (!skClass) skClass = skills.getClass();
    if (!skWeapon) skWeapon = skills.getWeaponType();
    const cats = mk('div', null, drawer); cats.className = 'tabs';
    for (const [k, l] of [['class', 'Class Skills'], ['weapon', 'Weapon Skills']]) { const b = btn(l, () => { skCat = k; renderDrawer(); }, skCat === k ? 'on' : 'sec'); cats.append(b); }
    const chips = mk('div', null, drawer); chips.className = 'chips';
    const note = mk('div', null, drawer); note.className = 'note';
    let list;
    if (skCat === 'class') {
      for (const c of Object.values(skills.classes)) chips.append(btn(c.name + (c.id === skills.getClass() ? ' ●' : ''), () => { skClass = c.id; renderDrawer(); }, skClass === c.id ? 'on' : ''));
      const c = skills.classes[skClass];
      note.textContent = c.role + '. ' + c.blurb + (skClass === skills.getClass() ? '' : ' (Browsing only: tap "Play as" to test this class.)');
      if (skClass !== skills.getClass()) { const pb = btn('Play as ' + c.name, () => { skills.setClass(skClass); renderDrawer(); }); pb.style.marginTop = '6px'; drawer.append(pb); }
      list = skills.listSkills({ category: 'class', classId: skClass });
    } else {
      for (const w of Object.values(skills.weapons)) chips.append(btn(w.name + (w.id === skills.getWeaponType() ? ' ●' : ''), () => { skWeapon = w.id; renderDrawer(); }, skWeapon === w.id ? 'on' : ''));
      const w = skills.weapons[skWeapon];
      note.textContent = w.name + ' · ' + w.group + ' weapon. Each weapon grants one skill. Other techniques are previews.' + (skWeapon === skills.getWeaponType() ? '' : ' (Browsing only.)');
      list = skills.listSkills({ category: 'weapon', weaponType: skWeapon });
    }
    const order = { weapon: 0, class: 1, weapon_variant: 2, ultimate: 3, last_stand: 4 };
    list = list.slice().sort((a, b) => (order[a.slot] - order[b.slot]) || (a.unlockLevel - b.unlockLevel));
    if(skCat==='class'&&skClass===skills.getClass())renderLoadout(list);
    for (const s of list) {
      const card = mk('div', null, drawer); card.className = 'skcard' + (s.unlocked ? '' : ' locked');
      const tag = s.slot === 'ultimate' ? '<span class="tag ult">Ultimate</span>' : s.slot === 'last_stand' ? '<span class="tag ult">One More Breath</span>' : s.slot === 'weapon_variant' ? '<span class="tag var">Technique</span>' : s.category === 'weapon' ? '<span class="tag">Weapon skill</span>' : '';
      const top = mk('div', null, card); top.className = 'top';
      top.innerHTML = '<b></b><span></span>';
      top.querySelector('b').innerHTML = ''; top.querySelector('b').textContent = s.name; top.querySelector('b').insertAdjacentHTML('beforeend', tag);
      top.querySelector(':scope > span').textContent = (s.unlocked ? 'Lv ' + s.unlockLevel : 'Unlocks at ' + s.unlockLevel) + ' · ' + (TARGET_LABEL[s.targetType] || s.targetType);
      const p = mk('p', null, card); p.textContent = s.description;
      const m = mk('div', null, card); m.className = 'm'; m.textContent = s.mathSummary;
      s.effectText.forEach((t, i) => {
        const e = mk('div', null, card); const def = skills.effects[s.effects[i].effect] || {};
        const ally = ['buff', 'hot', 'shield'].includes(def.kind) || (s.effects[i].target !== 'target' && s.effects[i].target !== 'targets' && def.on === 'ally');
        e.className = 'ef ' + (ally ? 'buf' : 'deb'); e.textContent = (ally ? '✚ ' : '✖ ') + t;
      });
      if (s.unlocked) {
        const timer = mk('small', null, top); timer.dataset.timer = s.id;
      }
    }
    const ft = mk('div', null, drawer); ft.className = 'ft';
    ft.textContent = 'Level ' + lv + ' estimates assume zero enemy defense. Brackets show critical hits.';
    updateSkillTimers();
  }
  let svDraft = '', svPending = null, svMsg = '', svMsgCls = '';
  function fmtAgo(ts) {
    if (!ts) return 'Not yet';
    const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 10) return 'Just now';
    if (s < 60) return s + 's ago';
    const m = Math.round(s / 60);
    if (m < 60) return m + 'm ago';
    return Math.round(m / 60) + 'h ago';
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      ta.remove(); return ok;
    } catch (e) { return false; }
  }
  function refreshExport() {
    const sync = window.__game?.saveSync, stInfo = sync?.getStatus();
    const exp = sync ? sync.exportCode() : exportSaveCode();
    const status = drawer.querySelector('.svstat');
    const when = '● Auto-save active' + (stInfo ? ' · Saved ' + fmtAgo(stInfo.lastSavedAt) : '');
    if (status.textContent !== when) status.textContent = when;
    const info = drawer.querySelector('.svbox .note');
    const summary = exp.summary.name + ' · Lv ' + exp.summary.level + ' · ' + coinText(exp.summary.copper) + ' · Story stage ' + exp.summary.storyStage;
    if (info.textContent !== summary) info.textContent = summary;
    const out = drawer.querySelector('.svta[readonly]');
    if (out.value !== exp.code) out.value = exp.code;
    return exp.code;
  }
  function renderSaveTab() {
    const box1 = mk('div', null, drawer); box1.className = 'svbox';
    mk('div', null, box1).className = 'svstat';
    mk('div', null, box1).className = 'note';
    const outTa = mk('textarea', null, box1); outTa.className = 'svta'; outTa.readOnly = true;
    outTa.setAttribute('aria-label', 'Current save code');
    outTa.addEventListener('focus', () => { try { outTa.select(); } catch (e) {} });
    refreshExport();
    const row1 = mk('div', null, box1); row1.className = 'svrow';
    row1.append(btn('Copy Save Code', () => {
      copyText(refreshExport()).then((ok) => {
        svMsg = ok ? 'Save code copied! Paste it on any other phone or browser to restore.' : 'Tap the code box above and copy manually.';
        svMsgCls = ok ? 'ok' : '';
        ui.toast(ok ? 'Save code copied' : 'Select and copy the save code');
        renderDrawer();
      });
    }));

    const box2 = mk('div', null, drawer); box2.className = 'svbox';
    const h = mk('h5', null, box2); h.textContent = 'Load Save Code'; h.style.marginTop = '0';
    const note2 = mk('div', null, box2); note2.className = 'note';
    note2.textContent = 'Paste a Save Code from another device to restore your level, coin, gear, skills and story stage.';
    const inTa = mk('textarea', null, box2); inTa.className = 'svta'; inTa.placeholder = 'Paste SH1.... code here'; inTa.value = svDraft;
    inTa.setAttribute('aria-label', 'Save code to preview');
    inTa.readOnly = !!svPending;
    inTa.addEventListener('input', () => { svDraft = inTa.value; svPending = null; });
    const row2 = mk('div', null, box2); row2.className = 'svrow';
    if (!svPending) {
      row2.append(btn('Preview & Restore', () => {
        const v = validateSaveCode(inTa.value);
        if (!v.ok) { svMsg = v.error; svMsgCls = 'err'; svPending = null; renderDrawer(); return; }
        svPending = { code: inTa.value, summary: v.summary };
        svMsg = 'Ready to restore ' + v.summary.name + ' · Lv ' + v.summary.level + ' · ' + coinText(v.summary.copper) + ' · Stage ' + v.summary.storyStage + '. Tap Confirm Restore to apply.';
        svMsgCls = 'ok';
        renderDrawer();
      }));
    } else {
      row2.append(btn('Confirm Restore', () => {
        const res = importSaveCode(svPending.code);
        if (!res.ok) { svMsg = res.error; svMsgCls = 'err'; svPending = null; renderDrawer(); return; }
        svPending = null; svDraft = '';
        ui.toast('Save restored! Reloading…');
        setTimeout(() => location.reload(), 350);
      }));
      row2.append(btn('Cancel', () => { svPending = null; svMsg = ''; svMsgCls = ''; renderDrawer(); }, 'sec'));
    }
    if (svMsg) { const m = mk('div', null, box2); m.className = 'svmsg ' + svMsgCls; m.textContent = svMsg; }

    const sfx = window.__game && window.__game.sfx;
    if (sfx && sfx.enabled) {
      const box3 = mk('div', null, drawer); box3.className = 'svbox';
      drawer.insertBefore(box3, box2);
      const h3 = mk('h5', null, box3); h3.textContent = 'Audio & Ambience'; h3.style.marginTop = '0';
      const row3 = mk('div', null, box3); row3.className = 'svrow';
      row3.append(btn(sfx.muted ? 'Unmute Sound & Ambience' : 'Mute Sound & Ambience', () => {
        const m = sfx.toggleMute();
        ui.toast(m ? 'Audio muted' : 'Audio unmuted');
        renderDrawer();
      }, sfx.muted ? 'sec' : ''));
    }
    const ft = mk('div', null, drawer); ft.className = 'ft';
    ft.textContent = 'Progress auto-saves locally on every change. Copy your Save Code anytime to back up or switch devices.';
  }
  // Load the fitting room only on demand. Keep one renderer and pause it while hidden.
  let fittingRoom=null, loadingGear=false;
  function switchTab(next) {
    fittingRoom?.hide();
    drawer.classList.remove('gearOpen');
    if (next === 'skills' && skills) { skClass = skills.getClass(); skWeapon = skills.getWeaponType(); }
    drawerTab=next;
    drawer.scrollTop=0;
    renderDrawer();
  }
  function showGear() {
    if (fittingRoom) {
      drawer.classList.add('gearOpen');
      fittingRoom.show(drawer);
      return;
    }
    if (loadingGear) return;
    loadingGear=true;
    drawer.replaceChildren(btn('Close', closeDrawer, 'sec'),document.createTextNode('  Loading gear…'));
    import('./gear20/panel.js?v=22carry').then(({createGearPanel})=>{
      loadingGear=false;
      if(!drawerOpen || drawerTab!=='gear')return;
      fittingRoom=createGearPanel({rpg,skills,player,close:closeDrawer,openTab:switchTab});
      showGear();
    }).catch(error=>{
      loadingGear=false;
      console.warn('[Gear] using character sheet',error);
      if(drawerOpen && drawerTab==='gear')switchTab('character');
    });
  }
  function renderDrawer() {
    if(drawerTab==='gear'){showGear();return;}
    const sn = rpg.getSnapshot(), eq = sn.equipment;
    drawer.innerHTML = '';
    const hd = mk('div', null, drawer); hd.className = 'hd'; hd.innerHTML = '<b>Character &amp; Bag</b>';
    hd.append(btn('Close', closeDrawer, 'sec'));
    {
      const tabs = mk('div', null, drawer); tabs.className = 'tabs';
      tabs.append(btn('Gear', () => switchTab('gear'), 'sec'));
      tabs.append(btn('Character', () => switchTab('character'), drawerTab === 'character' ? 'on' : 'sec'));
      if (skills) tabs.append(btn('Skills', () => switchTab('skills'), drawerTab === 'skills' ? 'on' : 'sec'));
      tabs.append(btn('Save', () => switchTab('save'), drawerTab === 'save' ? 'on' : 'sec'));
      if (drawerTab === 'skills' && skills) { hd.querySelector('b').textContent = 'Skills'; renderSkillsTab(); return; }
      if (drawerTab === 'save') { hd.querySelector('b').textContent = 'Save & Audio'; renderSaveTab(); return; }
    }
    const xp = mk('div', null, drawer); xp.className = 'xp';
    xp.innerHTML = '<b style="color:#f0c46a">Level ' + sn.level + '</b><span class="rsbar"><i style="width:' + (sn.xpToNext ? Math.min(100, 100 * sn.xp / sn.xpToNext) : 100).toFixed(1) + '%"></i></span><span>' + (sn.xpToNext ? sn.xp + ' / ' + sn.xpToNext + ' XP' : 'Max level') + '</span><span>' + formatCoin(sn.copper) + '</span>';
    const h5s = mk('h5', null, drawer); h5s.textContent = 'Stats';
    const sg = mk('div', null, drawer); sg.className = 'stats';
    const S = sn.stats;
    sg.innerHTML = '<div><span>Health</span><b>' + Math.ceil(player.hp) + ' / ' + player.maxHp + '</b></div>'
      + '<div><span>Max HP</span><b>' + S.maxHp + '</b></div>'
      + '<div><span>Attack</span><b>' + S.attack + '</b></div>'
      + '<div><span>Defense</span><b>' + S.defense + '</b></div>'
      + '<div><span>Crit chance</span><b>' + Math.round(S.critChance * 1000) / 10 + '%</b></div>';
    const h5e = mk('h5', null, drawer); h5e.textContent = 'Equipment';
    for (const slot of GEAR_SLOTS) {
      const r = mk('div', null, drawer); r.className = 'rw';
      const sl = mk('div', null, r); sl.className = 'sl'; sl.textContent = SLOT_LABEL[slot];
      const n = mk('div', null, r); n.className = 'n';
      const id = eq[slot];
      if (id) { const it = ITEMS[id]; n.innerHTML = '<b></b><span></span>'; n.querySelector('b').textContent = it.name; const pk = it.perk; n.querySelector('span').textContent = (statText(it.stats) || 'No stat bonus') + (pk ? ' · Perk: ' + pk.title + ' — ' + pk.desc : ''); r.append(btn('Unequip', () => rpg.unequip(slot), 'sec')); }
      else { n.innerHTML = '<span class="empty">— empty —</span>'; }
    }
    const h5b = mk('h5', null, drawer); h5b.textContent = 'Bag';
    const bag = sn.inventory;
    if (!bag.length) { const e = mk('div', null, drawer); e.className = 'rw'; e.innerHTML = '<div class="n"><span class="empty">Your bag is empty.</span></div>'; }
    for (const b of bag) {
      const it = b.item, r = mk('div', null, drawer); r.className = 'rw';
      const n = mk('div', null, r); n.className = 'n'; n.innerHTML = '<b></b><span></span>';
      n.querySelector('b').textContent = it.name + (b.qty > 1 ? ' ×' + b.qty : '');
      n.querySelector('span').textContent = it.kind === 'equipment' ? (SLOT_LABEL[it.slot] + (statText(it.stats) ? ' · ' + statText(it.stats) : '') + (it.perk ? ' · Perk: ' + it.perk.title + ' — ' + it.perk.desc : '')) : (it.tip || it.kind);
      if (it.kind === 'equipment') r.append(btn(eq[it.slot] ? 'Swap' : 'Equip', () => rpg.equip(b.id)));
      else if (it.kind === 'consumable') r.append(btn('Use', () => rpg.useItem(b.id), '', it.heal ? player.hp >= player.maxHp : false));
    }

  }
  function openDrawer() {
    if (drawerOpen || isOpen() || !player.alive || player.hp <= 0) return;
    drawerTab='gear'; drawerOpen = true; drawer.style.display = 'block'; drawer.scrollTop = 0;
    if (!player.locked) { player.locked = true; lockedByDrawer = true; }
    act.style.display = 'none'; renderDrawer();
  }
  function closeDrawer() {
    if (!drawerOpen) return;
    fittingRoom?.hide(); drawer.classList.remove('gearOpen');
    drawerOpen = false; drawer.style.display = 'none';
    if (lockedByDrawer) { player.locked = false; lockedByDrawer = false; }
  }
  const toggleDrawer = () => (drawerOpen ? closeDrawer() : openDrawer());
  // A touch can generate a click with detail=0. Activate this native
  // button once, regardless of touch, keyboard or assistive input.
  for(const type of ['pointerdown','pointerup'])bagBtn.addEventListener(type,e=>e.stopPropagation());
  bagBtn.addEventListener('click',e=>{e.stopPropagation();toggleDrawer()});
  // Keep overlay touches away from the game's zone/joystick handlers, but never cancel them (cancelling freezes iOS scrolling).
  for (const el of [drawer, dlg]) for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend']) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  rpg.onChange(snap => {
    updateBagButton(snap.bag);
    refreshHud();
    if (!drawerOpen) return;
    if (snap.slot==='weapon' && skills) skWeapon=skills.getWeaponType();
    if (drawerTab === 'character' || drawerTab === 'skills') renderDrawer();
    else if (drawerTab === 'save' && !svPending) {
      const field = drawer.querySelector('.svta[readonly]');
      if (field && document.activeElement !== field) refreshExport();
    }
  });

  // ---------- interaction ----------
  const dist = (a, b) => Math.hypot(a.x - player.x, a.z - player.z);
  let target = null;
  function findTarget() {
    let best = null, bd = Infinity;
    for (const k of ['mabry', 'rusk']) { const d = dist(STOPS[k]); if (d < 3.8 && d < bd) { bd = d; best = { type: k }; } }
    for (const f of fen) if (f.g.visible) { const d = dist(f); if (d < 3.2 && d < bd) { bd = d; best = { type: 'fen', f }; } }
    for (const f of spool) if (f.g.visible) { const d = dist(f); if (d < 3.2 && d < bd) { bd = d; best = { type: 'spool', f }; } }
    return best;
  }
  function gather(t) {
    if (t.type === 'fen') {
      st.fen[t.f.i] = 1; const n = st.fen.reduce((a, b) => a + b, 0);
      if (st.mabry === 'active' && n >= 5) st.mabry = 'ready';
      ui.toast('Gathered Widow’s Mint' + (st.mabry === 'new' ? ' (' + n + '/5)' : ' · ' + n + '/5') + (n >= 5 && st.mabry !== 'new' && st.mabry !== 'done' ? ' · return to Merren Sedge' : ''));
    } else {
      st.spool[t.f.i] = 1;
      if (t.f.i === 0) {
        st.wireTrack = true;
        if (st.rusk === 'active') st.rusk = 'ready';
        questEngine?.recordWireTrackFound?.();
        ui.toast('Pulled lead Vereu wire taut · Iron-shod and bare-bone tracks revealed');
      } else {
        const optN = (st.spool[1] ? 1 : 0) + (st.spool[2] ? 1 : 0) + (st.spool[3] ? 1 : 0);
        ui.toast('Recovered spare Vereu Wire spool · ' + optN + '/3 (optional discount)');
      }
    }
    save(); syncPickups(); refreshHud();
  }
  function interact() {
    if (isOpen() || drawerOpen || !target || !player.alive) return;
    if (target.type === 'mabry' || target.type === 'rusk') openPanel(target.type); else gather(target);
  }
  act.addEventListener('pointerdown', stop);
  act.addEventListener('pointerup', (e) => {
    stop(e);
    const dlgWasOpen = !!document.getElementById('dlg')?.classList.contains('on');
    interact();
    // Arm only when this release opened a story dialogue (Tovin offer and turn-in both use #rsAct).
    if (!dlgWasOpen && document.getElementById('dlg')?.classList.contains('on')) armGhostClickGuard(e);
    else disarmGhostClickGuard();
  });
  act.addEventListener('click', (e) => e.stopPropagation());
  // 4.8 (Logan approved keeping the fix; revised for Astra review 1): a tap on #rsAct opens Tovin's
  // story dialogue on pointerup. The browser then sends that same tap's compatibility click, which
  // hit-tests again and lands on the dialogue choice now under the finger (e.g. "Browse Cart").
  // Swallow ONLY that compatibility click: same spot as the opening release, no new press in between.
  // No time window, so a deliberate later tap on a choice is always honored.
  let ghostGuard = null;
  const GHOST_CLICK_TOLERANCE_PX = 8;
  function disarmGhostClickGuard() {
    if (!ghostGuard) return;
    ghostGuard = null;
    window.removeEventListener('pointerdown', onPointerDownAfterGuard, true);
    window.removeEventListener('click', onClickAfterGuard, true);
  }
  function onPointerDownAfterGuard() {
    // Any new press starts a new gesture; the opening tap's compatibility click has already fired or never will.
    disarmGhostClickGuard();
  }
  function onClickAfterGuard(e) {
    const g = ghostGuard;
    disarmGhostClickGuard();   // one-shot: the first click after the opening release decides
    if (!g) return;
    const t = e.target;
    const inDlg = !!(t && t.closest && t.closest('#dlg'));
    const sameSpot = Math.abs(e.clientX - g.x) <= GHOST_CLICK_TOLERANCE_PX && Math.abs(e.clientY - g.y) <= GHOST_CLICK_TOLERANCE_PX;
    if (inDlg && sameSpot) {
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    }
  }
  function armGhostClickGuard(e) {
    disarmGhostClickGuard();
    ghostGuard = { x: e.clientX, y: e.clientY };
    window.addEventListener('pointerdown', onPointerDownAfterGuard, true);
    window.addEventListener('click', onClickAfterGuard, true);
  }

  const sc = { x: 0, y: 0, vis: false };
  function marker(k) {
    const s = k === 'mabry' ? st.mabry : st.rusk, n = k === 'mabry' ? st.fen.reduce((a, b) => a + b, 0) : st.spool.reduce((a, b) => a + b, 0), need = k === 'mabry' ? 5 : 4;
    if (k === 'mabry' && s === 'new' && isMintGated()) return ['', ''];
    if (s === 'new') return ['?', ''];
    if (s === 'done') return k === 'rusk' ? ['¤', ''] : ['', ''];
    if (s === 'ready' || n >= need) return ['!', 'turn'];
    return ['…', 'prog'];
  }
  let hudT = 0;
  function update(dt, time) {
    if (drawerOpen && (!player.alive || player.hp <= 0)) { lockedByDrawer=false; closeDrawer(); }
    if (panel && panelFrom && (!player.alive || Math.hypot(player.x - panelFrom.x, player.z - panelFrom.z) > 7)) closePanel();
    for (const f of fen) if (f.g.visible) { f.g.position.y = f.y + 0.06 + Math.sin(time * 2.1 + f.i) * 0.06; f.g.rotation.y = time * 0.6; }
    for (const f of spool) if (f.g.visible) { f.g.position.y = f.y + 0.02 + Math.sin(time * 2.6 + f.i) * 0.03; f.g.rotation.y = time * 0.9; }
    for (const l of lanterns) l.material.opacity = 0.14 + 0.05 * Math.sin(time * 6.3 + l.position.x);
    for (const k of ['mabry', 'rusk']) {
      const s = STOPS[k], d = dist(s), el = plates[k];
      if (d > 28 || isOpen() || drawerOpen) { el.style.display = 'none'; continue; }
      camera.worldToScreen(s.x, gy(s.x, s.z) + 3.9, s.z, sc);
      if (!sc.vis) { el.style.display = 'none'; continue; }
      const [m, cls] = marker(k); const mkEl = el.querySelector('.mk');
      if (mkEl.textContent !== m) mkEl.textContent = m; mkEl.className = 'mk ' + cls;
      el.style.display = 'block'; el.style.opacity = String(Math.min(1, (28 - d) / 6 + 0.15));
      const hw = el.offsetWidth / 2 + 6; const cx = Math.max(hw, Math.min(innerWidth - hw, sc.x));
      el.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + sc.y.toFixed(1) + 'px,0) translate(-50%,-100%)';
    }
    target = isOpen() || drawerOpen ? null : findTarget();
    if (target) {
      const label = target.type === 'mabry' || target.type === 'rusk' ? 'Talk · ' + STOPS[target.type].name : target.type === 'fen' ? 'Gather Widow’s Mint' : 'Pick Up Spool';
      if (act.dataset.l !== label) { act.dataset.l = label; act.innerHTML = ''; act.append(document.createTextNode(label)); const sm = document.createElement('small'); sm.textContent = 'E'; act.append(sm); }
      act.style.display = 'block';
    } else act.style.display = 'none';
    hudT += dt; if (hudT > 0.5) { hudT = 0; refreshHud(); }
  }

  const api = {
    cast,
    update, state: () => JSON.parse(JSON.stringify(st)), stops: STOPS, fen, spool, groups: { mabry, rusk },
    interact, open: openPanel, close: closePanel, buy, sell, sellValue, useItem,
    reset() { st = fresh(); save(); rpg.reset(); syncPickups(); closeDrawer(); closePanel(); refreshHud(); },
    giveCopper(n) { rpg.addCoin(n); },
    setStoryHud(fn) { storyHud = typeof fn === 'function' ? fn : null; refreshHud(); },
    setFiveSprigsTurnInHandler(fn) { fiveSprigsTurnInHandler = typeof fn === 'function' ? fn : null; },
    setTovinHandler(fn) { tovinHandler = typeof fn === 'function' ? fn : null; },
    acceptRusk,
    applyTovinDiscount,
    finalizeRuskTurnIn,
    markMabryRewardsClaimed,
    finalizeMabryTurnIn,
    setSideHud(fn) { sideHud = typeof fn === 'function' ? fn : null; refreshHud(); }, refreshHud, cartStock: CART_STOCK,
    dialogueOpen: () => isOpen() || drawerOpen,
    openDrawer, closeDrawer, rpg,
  };
  return api;
}
