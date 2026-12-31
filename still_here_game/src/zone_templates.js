import {caveCamps} from './caveRoutes.js?v=32';
import { westCamps } from './westmarch.js?v=31';
// Still Here reusable Zone, Quest & Boss Template Registry (open world).
// Declarative data-driven definitions so Z1 (Corrick), Z2 (Vessmoor Bog-Beds & Colony Garrison), and future zones (Z3+)
// live in one clean place without touching Astra's visual art phases (Phases 12.5-22).
// Enemy kinds reuse the existing 'hound' / 'prowler' shapes and registerRenderer hooks so Phase 15 art drops straight in.
import { ZONES } from 'sh/openworld_data';

function poi(name) {
  for (const z of ZONES) for (const p of z.pois) if (p.name === name) return p;
  return null;
}

const PINE = poi('Ithval') || { x: -980, z: 960 };
const PEAT = poi('Leth Mere') || { x: -580, z: 780 };
const MARROW = poi('Last Acre') || { x: -460, z: 680 };
const CAUSEWAY = poi('Long Trestle') || { x: 380, z: 1080 };
const GARRISON = poi('Fort Arven') || { x: 1120, z: 920 };

export const ZONE_TEMPLATES = new Map();

export function registerZoneTemplate(tpl) {
  if (!tpl || !tpl.id) throw new Error('Zone template requires an id');
  ZONE_TEMPLATES.set(tpl.id, tpl);
  return tpl;
}

export function getZoneTemplate(id) {
  return ZONE_TEMPLATES.get(id) || null;
}

export function allZoneTemplates() {
  return [...ZONE_TEMPLATES.values()];
}

// ---------- Z1: Corrick & Southern Vessmoor (Levels 1-10, pacing approved Dec 23 2026) ----------
registerZoneTemplate({
  id: 'Z1',
  name: 'Southern Orlain',
  act: 'Six Went Down',
  levels: [1, 10],
  safeSpots: [
    { x: -650, z: 1580, name: 'South Road', zoneId: 'Z1' },
    { x: -650, z: 1470, name: 'Watch Road', zoneId: 'Z1' },
    { x: -650, z: 1330, name: 'Stoneway', zoneId: 'Z1' },
    { x: -650, z: 1232, name: 'Bellorn Approach', zoneId: 'Z1' },
    { x: -420, z: 1282, name: 'Outer March', zoneId: 'Z1' },
    { x: -873, z: 1325, name: 'Ord’s Camp', zoneId: 'Z1' },
    { x: -320, z: 945, name: 'Brass Hand', zoneId: 'Z1' },
    { x: -740, z: 842, name: 'Stoneway Halt', zoneId: 'Z1' },
  ],
  enemyKinds: {
    pulled_hound: {
      kind: 'pulled_hound', name: 'Tracehound', shape: 'hound', hp: 50, hpPerLv: 22, attack: 7, atkPerLv: 2.2, defense: 3, defPerLv: 2,
      xp: 16, xpPerLv: 6, speed: 3.5, radius: 0.55, height: 1.05, scale: 1.3,
      loot: [
        { id: 'hound_pelt', chance: 0.55 }, { id: 'cracked_fang', chance: 0.30 }, { id: 'salve', chance: 0.12 },
        { id: 'peatcutter_axe', chance: 0.02 }, { id: 'corded_girdle', chance: 0.02 },
      ],
    },
    moor_stray: {
      kind: 'moor_stray', name: 'Fell Cur', shape: 'hound', hp: 42, hpPerLv: 19, attack: 6, atkPerLv: 2, defense: 2, defPerLv: 2,
      xp: 14, xpPerLv: 5, speed: 3.8, radius: 0.5, height: 0.95, scale: 1.15,
      loot: [
        { id: 'hound_pelt', chance: 0.40 }, { id: 'bog_sinew', chance: 0.35 }, { id: 'broth', chance: 0.12 },
        { id: 'corded_girdle', chance: 0.015 }, { id: 'lantern_charm', chance: 0.015 },
      ],
    },
    brush_prowler: {
      kind: 'brush_prowler', name: 'Thorn Prowler', shape: 'prowler', hp: 66, hpPerLv: 26, attack: 9, atkPerLv: 2.6, defense: 5, defPerLv: 2.5,
      xp: 22, xpPerLv: 7, speed: 3.3, radius: 0.62, height: 1.2, scale: 1.4,
      loot: [
        { id: 'bog_sinew', chance: 0.45 }, { id: 'cracked_fang', chance: 0.40 }, { id: 'wire_scrap', chance: 0.25 }, { id: 'salve', chance: 0.15 },
        { id: 'peatcutter_axe', chance: 0.03 }, { id: 'lantern_charm', chance: 0.03 },
      ],
    },
    // Z1 mini bosses (pill-shape placeholders, bigger & stronger than nearby packs, normal enemy respawn)
    mini_gorseback: {
      kind: 'mini_gorseback', name: 'Dromm, Breaker of Furrows', signatureDrop: 'sporehide_jerkin', shape: 'pill', miniBoss: true, pillColor: 0x7c4f38,
      hp: 230, hpPerLv: 20, attack: 13, atkPerLv: 2.2, defense: 6, defPerLv: 1.5,
      xp: 90, xpPerLv: 9, speed: 3.3, radius: 0.72, height: 2.05, scale: 1.55, respawnDelay: 45,
      loot: [
        { id: 'hound_pelt', chance: 0.85 }, { id: 'cracked_fang', chance: 0.70 }, { id: 'salve', chance: 0.45 },
        { id: 'corded_girdle', chance: 0.12 }, { id: 'peatcutter_axe', chance: 0.10 },
      ],
    },
    mini_siltjaw: {
      kind: 'mini_siltjaw', name: 'Gorrach, Maw of the Sluice', signatureDrop: 'mirefang_spear', shape: 'pill', miniBoss: true, pillColor: 0x5c475e,
      hp: 260, hpPerLv: 24, attack: 15, atkPerLv: 2.4, defense: 7, defPerLv: 1.8,
      xp: 105, xpPerLv: 10, speed: 3.2, radius: 0.76, height: 2.15, scale: 1.62, respawnDelay: 45,
      loot: [
        { id: 'bog_sinew', chance: 0.85 }, { id: 'wire_scrap', chance: 0.65 }, { id: 'salve', chance: 0.45 },
        { id: 'lantern_charm', chance: 0.12 }, { id: 'corded_girdle', chance: 0.10 },
      ],
    },
    mini_cragstalker: {
      kind: 'mini_cragstalker', name: 'Sivren, Mirror of the Falls', signatureDrop: 'rimeglass_boots', shape: 'pill', miniBoss: true, pillColor: 0x3f4e5c,
      hp: 380, hpPerLv: 30, attack: 20, atkPerLv: 2.8, defense: 10, defPerLv: 2.2,
      xp: 150, xpPerLv: 12, speed: 3.35, radius: 0.82, height: 2.35, scale: 1.75, respawnDelay: 55,
      loot: [
        { id: 'bog_sinew', chance: 0.90 }, { id: 'cracked_fang', chance: 0.80 }, { id: 'salve', chance: 0.55 },
        { id: 'peatcutter_axe', chance: 0.15 }, { id: 'lantern_charm', chance: 0.15 },
      ],
    },
    mini_skarn: {
      kind: 'mini_skarn', name: 'Bram Vard, Voice of Iron', signatureDrop: 'twinbound_grips', shape: 'pill', miniBoss: true, duoGroup: 'bracken_duo', duoRole: 'bruiser', pillColor: 0x8c5338,
      hp: 255, hpPerLv: 22, attack: 14, atkPerLv: 2.3, defense: 7, defPerLv: 1.7,
      xp: 95, xpPerLv: 9, speed: 3.15, radius: 0.76, height: 2.15, scale: 1.6, respawnDelay: 50,
      loot: [
        { id: 'hound_pelt', chance: 0.85 }, { id: 'cracked_fang', chance: 0.75 }, { id: 'salve', chance: 0.45 },
        { id: 'peatcutter_axe', chance: 0.14 }, { id: 'corded_girdle', chance: 0.12 },
      ],
    },
    mini_veyl: {
      kind: 'mini_veyl', name: 'Iven Vard, Blade of the Far Bank', signatureDrop: 'twinbound_grips', shape: 'pill', miniBoss: true, duoGroup: 'bracken_duo', duoRole: 'harrier', pillColor: 0x435675,
      hp: 235, hpPerLv: 20, attack: 15, atkPerLv: 2.4, defense: 5, defPerLv: 1.5,
      xp: 95, xpPerLv: 9, speed: 3.65, radius: 0.70, height: 2.02, scale: 1.52, respawnDelay: 50,
      loot: [
        { id: 'bog_sinew', chance: 0.85 }, { id: 'wire_scrap', chance: 0.70 }, { id: 'salve', chance: 0.45 },
        { id: 'lantern_charm', chance: 0.14 }, { id: 'corded_girdle', chance: 0.12 },
      ],
    },
  },
  // All Corrick packs, preserving exact coordinates. Enemy levels spread Lv 1-10 (Dec 23 2026 pacing): arrival road Lv 1-2, farms/Rusk Lv 3-4,
  // Corrick town and east/west stretches Lv 5-7, Pine-Hush / Salt-Post Lv 7-8, estate / Peat-Rack / Marrow-Sill end of zone Lv 9-10.
  camps: [
    { id: 'ditch_south', name: 'South Drain', x: -632.5, z: 1531, members: [['pulled_hound', 1, 0, 0], ['moor_stray', 1, 3.2, 2.4]] },
    { id: 'west_verge', name: 'Hazel Verge', x: -668.5, z: 1496, members: [['moor_stray', 1, 0, 0], ['pulled_hound', 2, -3, 2.6]] },
    { id: 'peat_cut', name: 'Leth Verge', x: -631.5, z: 1384, members: [['pulled_hound', 3, 0, 0], ['brush_prowler', 4, 3.4, -2.2]] },
    { id: 'west_hollow', name: 'Hollow Dip', x: -670.5, z: 1356, members: [['moor_stray', 4, 0, 0], ['brush_prowler', 4, -3.2, -2.6]] },
    { id: 'north_scrub', name: 'Thorn Verge', x: -632, z: 1236, members: [['brush_prowler', 6, 0, 0], ['pulled_hound', 5, 3.4, 2.2], ['moor_stray', 6, -2.8, 3]] },
    { id: 'arrival_east', name: 'First Reeds', x: -631, z: 1562, members: [['moor_stray', 1, 0, 0], ['pulled_hound', 1, 3, 2.2]] },
    { id: 'arrival_west', name: 'South Brush', x: -670, z: 1552, members: [['pulled_hound', 1, 0, 0], ['moor_stray', 1, -3, -2]] },
    { id: 'mabry_east', name: 'Mint Bank', x: -629, z: 1470, members: [['pulled_hound', 2, 0, 0], ['moor_stray', 1, 3.2, -2.4]] },
    { id: 'lane_west', name: 'Close Hedge', x: -672, z: 1418, members: [['moor_stray', 3, 0, 0], ['pulled_hound', 3, -3, 2.4]] },
    { id: 'rusk_east', name: 'Stone Ditch', x: -630, z: 1322, members: [['pulled_hound', 3, 0, 0], ['brush_prowler', 4, 3, 2.4]] },
    { id: 'rusk_north_west', name: 'Tovin’s Rise', x: -673, z: 1272, members: [['moor_stray', 4, 0, 0], ['pulled_hound', 3, -3.2, -2.2]] },
    { id: 'south_gate_east', name: 'East of Bellorn', x: -630, z: 1258, members: [['brush_prowler', 5, 0, 0], ['moor_stray', 5, 3, -2.4]] },
    { id: 'pine_trail_1', name: 'Needle Path', x: -724, z: 1102, members: [['pulled_hound', 6, 0, 0], ['moor_stray', 6, -2.8, 2.6]] },
    { id: 'pine_trail_2', name: 'Black Pines', x: -806, z: 1118, members: [['brush_prowler', 7, 0, 0], ['pulled_hound', 8, 3.2, 2]] },
    { id: 'pine_trail_3', name: 'Ithval Road', x: -872, z: 1016, members: [['pulled_hound', 8, 0, 0], ['brush_prowler', 8, -3, -2.4], ['moor_stray', 7, 2.6, -2.8]] },
    { id: 'hollow_flank', name: 'Stone Shoulder', x: -944, z: 922, members: [['brush_prowler', 8, 0, 0], ['pulled_hound', 8, -3.2, 2.2]] },
    // Corrick life & gap fill packs (all reuse Pulled Hound, Moor Stray, Brush Prowler — existing models)
    { id: 'farm_hamlet_east', name: 'Tamyr’s East Field', x: -394, z: 1274, members: [['pulled_hound', 3, 0, 0], ['moor_stray', 3, 3.0, 2.2], ['brush_prowler', 4, -2.6, 3.0]] },
    { id: 'farm_hamlet_south', name: 'Short Furrows', x: -432, z: 1310, members: [['moor_stray', 3, 0, 0], ['pulled_hound', 4, 3.2, -2.2]] },
    { id: 'thresh_camp_pack', name: 'Ord Thorns', x: -898, z: 1304, members: [['pulled_hound', 5, 0, 0], ['brush_prowler', 5, -3.0, 2.4], ['moor_stray', 5, 2.8, -2.6]] },
    { id: 'estate_courtyard', name: 'Veyren Court', x: -852, z: 804, members: [['brush_prowler', 9, 0, 0], ['pulled_hound', 9, 3.2, 2.0], ['moor_stray', 9, -3.0, -2.2]] },
    { id: 'estate_west', name: 'Old Orchard Wall', x: -882, z: 816, members: [['pulled_hound', 9, 0, 0], ['brush_prowler', 9, -3.0, 2.6]] },
    { id: 'mid_route_verge', name: 'Stoneway Verge', x: -722, z: 826, members: [['pulled_hound', 9, 0, 0], ['brush_prowler', 10, 3.2, -2.4]] },
    // Sparse open-area packs (east road, far west, north-west corner, north moor road, south-east mill)
    { id: 'east_road_pack', name: 'Rook Hedge', x: -310, z: 1162, members: [['moor_stray', 6, 0, 0], ['pulled_hound', 6, 3.2, 2.0]] },
    { id: 'east_edge_pack', name: 'Far Briars', x: -160, z: 1105, members: [['brush_prowler', 8, 0, 0], ['moor_stray', 8, -3.0, 2.4]] },
    { id: 'far_west_pack', name: 'Axe Groves', x: -1135, z: 1088, members: [['pulled_hound', 7, 0, 0], ['brush_prowler', 8, 3.0, -2.2]] },
    { id: 'nw_corner_pack', name: 'Spray Bank', x: -1065, z: 765, members: [['brush_prowler', 9, 0, 0], ['pulled_hound', 9, -3.0, 2.4]] },
    { id: 'north_moor_pack', name: 'Tower Pack', x: -605, z: 938, members: [['pulled_hound', 7, 0, 0], ['moor_stray', 7, 3.0, -2.4]] },
    { id: 'se_mill_pack', name: 'Sluice Pack', x: -258, z: 1425, members: [['moor_stray', 3, 0, 0], ['pulled_hound', 3, 3.0, 2.2]] },
    // Side-quest route packs from Corrick town (playtest: the Town Smith route to the Ruined Estate had no enemies on the way).
    // Small packs of the existing Pulled Hound, Moor Stray and Brush Prowler placed on the walking lines themselves.
    { id: 'smith_route_1', name: 'Smith’s Walk', x: -711, z: 1043, members: [['pulled_hound', 6, 0, 0], ['moor_stray', 6, 3.0, 2.2]] },
    { id: 'smith_route_2', name: 'Briar Gate', x: -783, z: 936, members: [['brush_prowler', 8, 0, 0], ['pulled_hound', 8, -3.0, 2.4]] },
    { id: 'mill_route_east', name: 'March Road', x: -548, z: 1214, members: [['moor_stray', 3, 0, 0], ['pulled_hound', 4, 3.2, -2.0]] },
    { id: 'watch_route_north', name: 'Watch Ditch', x: -635, z: 1040, members: [['pulled_hound', 6, 0, 0], ['moor_stray', 6, -3.0, 2.2]] },
    // Open-stretch packs around Corrick (playtest: long empty runs east/west of Corrick and between the east/NE points of interest).
    // Small packs of existing Pulled Hound, Moor Stray and Brush Prowler (Silt Hound / Mire Stalker only near Marrow-Sill), set ~15-20 m
    // on the walking lines, because the camera turns to face the direction the player runs. Same respawn as every other camp.
    { id: 'east_stretch_1', name: 'East Ridge', x: -552, z: 1149, members: [['moor_stray', 5, 0, 0], ['pulled_hound', 6, 3.0, 2.2]] },
    { id: 'east_stretch_2', name: 'East Furrow', x: -468, z: 1151, members: [['pulled_hound', 6, 0, 0], ['brush_prowler', 6, -3.0, 2.0]] },
    { id: 'east_stretch_3', name: 'Aulder Bend', x: -390, z: 1149, members: [['moor_stray', 6, 0, 0], ['pulled_hound', 6, 3.2, -2.0], ['brush_prowler', 6, -2.6, 2.6]] },
    { id: 'chapel_north', name: 'Chapel Yew', x: -316, z: 1129, members: [['moor_stray', 6, 0, 0], ['pulled_hound', 6, 3.2, 2.0]] },
    { id: 'chapel_south', name: 'Low Graves', x: -291, z: 1157, members: [['pulled_hound', 6, 0, 0], ['moor_stray', 6, -3.0, 2.2]] },
    { id: 'chapel_vista_stretch', name: 'Chapel Road', x: -226, z: 1094, members: [['brush_prowler', 8, 0, 0], ['moor_stray', 7, 3.0, 2.2]] },
    { id: 'vista_north', name: 'Kite Field', x: -141, z: 1060, members: [['brush_prowler', 8, 0, 0], ['moor_stray', 8, -3.0, 2.0], ['pulled_hound', 8, 3.0, 2.4]] },
    { id: 'west_stretch_1', name: 'First Pines', x: -758, z: 1151, members: [['pulled_hound', 6, 0, 0], ['moor_stray', 6, 3.0, 2.2]] },
    { id: 'west_stretch_2', name: 'Resin Cut', x: -850, z: 1149, members: [['moor_stray', 6, 0, 0], ['brush_prowler', 6, -3.0, 2.0]] },
    { id: 'west_stretch_3', name: 'Charcoal Ring', x: -938, z: 1151, members: [['pulled_hound', 6, 0, 0], ['moor_stray', 6, 3.0, -2.2], ['brush_prowler', 7, -2.6, 2.4]] },
    { id: 'salt_road_1', name: 'Salt Rut', x: -556, z: 1074, members: [['pulled_hound', 6, 0, 0], ['moor_stray', 6, 3.0, 2.2]] },
    { id: 'salt_road_2', name: 'Toll Hedge', x: -452, z: 1002, members: [['brush_prowler', 6, 0, 0], ['pulled_hound', 6, -3.0, 2.0]] },
    { id: 'salt_marrow_1', name: 'Bent Mile', x: -352, z: 872, members: [['pulled_hound', 7, 0, 0], ['moor_stray', 7, 3.0, 2.2]] },
    { id: 'salt_marrow_2', name: 'Reed Dike', x: -392, z: 792, members: [['moor_stray', 8, 0, 0], ['brush_prowler', 8, -3.0, 2.0], ['pulled_hound', 7, 3.0, 2.4]] },
    { id: 'salt_marrow_3', name: 'Turf Steps', x: -428, z: 728, members: [['pulled_hound', 9, 0, 0], ['moor_stray', 9, 3.0, 2.2]] },
    { id: 'marrow_sill_north', name: 'Furrow’s End', x: -446, z: 697, members: [['silt_hound', 10, 0, 0], ['mire_stalker', 10, 3.0, -2.2]] },
    { id: 'chapel_east', name: 'Bell Rope', x: -258, z: 1143, members: [['moor_stray', 6, 0, 0], ['pulled_hound', 6, 2.8, 2.4]] },
    { id: 'salt_road_3', name: 'White Rut', x: -505, z: 1036, members: [['moor_stray', 6, 0, 0], ['pulled_hound', 6, -3.0, 2.2]] },
    { id: 'north_stretch_1', name: 'North Ridge', x: -652, z: 1102, members: [['pulled_hound', 6, 0, 0], ['moor_stray', 6, 3.0, -2.2]] },
    // Z1 mini bosses (pill placeholders; normal respawn; off the east-west town line)
    { id: 'mini_sw_overlook', name: 'Burr Seat', x: -1148, z: 1272, miniBoss: true, place: 'Burr Seat', members: [['mini_gorseback', 4, 0, 0]] },
    { id: 'mini_se_mill', name: 'Sluice Road', x: -296, z: 1456, miniBoss: true, place: 'Sluice Road', members: [['mini_siltjaw', 5, 0, 0]] },
    { id: 'mini_nw_falls', name: 'Oren’s Veil', x: -1076, z: 756, miniBoss: true, place: 'Oren’s Veil', members: [['mini_cragstalker', 9, 0, 0]] },
    { id: 'mini_bracken_duo', name: 'Briar Hill', x: -260, z: 820, miniBoss: true, duoGroup: 'bracken_duo', place: 'Briar Hill', members: [['mini_skarn', 6, -4, 0], ['mini_veyl', 6, 4, 0]] },
  ],
  boss: {
    config: {
      id: 'ow_boss_cullane_grist', name: 'Hadran Voss, the Whistler', signatureDrop: 'cairnbreaker_maul', level: 8, hpSolo: 650, perExtra: 0.6, maxPlayers: 4,
      scaleRange: 35, engageRange: 28, aggroRadius: 13, leashRadius: 46, creditRange: 40,
      defense: 14, radius: 0.95, height: 2.45, speed: 3.1, bodyScale: 1.3,
      sweepArcDeg: 110, sweepReach: 4.8, sweepTele: 0.8, sweepDmg: 40,
      mireTele: 1.0, mireRadius: 2.7, mireDmg: 58, mireEvery: 11,
      whistleAt: [0.70, 0.35], houndLevel: 8,
      meleeRange: 3.0, meleeDmg: 24, meleeTele: 0.6, meleeCd: 2.3,
      xp: 255, coinMin: 400, coinMax: 650, respawn: 105, timedRespawn: 600, place: 'Ithval',
    },
    lootRoll: [
      { id: 'corded_girdle', chance: 0.25 },
      { id: 'lantern_charm', chance: 0.25 },
      { id: 'grist_iron_knife', chance: 0.20 },
    ],
    castNames: { sweep: 'Reaping Wave', whistle: 'Kennel Call', mire: 'Peat Drag', uproot: 'Hurl Pine', cairn: 'Wake the Stones', mark: 'Stone Mark', rollers: 'Log Rush', ambush: 'Mist Lunge', melee: '' },
    spot: { x: PINE.x + 9, z: PINE.z + 7, name: 'Ithval' },
  },
  extraBosses: [
    {
      config: {
        id: 'ow_boss_darragh_pell', name: 'Berric Pell, Warden of the Sluice', signatureDrop: 'houndbane_pike', place: 'Sluicegate', x: -230, z: 1418,
        level: 6, hpSolo: 520, perExtra: 0.6, maxPlayers: 4,
        scaleRange: 35, engageRange: 28, aggroRadius: 13, leashRadius: 46, creditRange: 40,
        defense: 11, radius: 0.95, height: 2.55, speed: 3.1, bodyScale: 1.35,
        sweepArcDeg: 110, sweepReach: 4.8, sweepTele: 0.85, sweepDmg: 32,
        mireTele: 1.0, mireRadius: 2.7, mireDmg: 46, mireEvery: 12,
        whistleAt: [0.70, 0.35], invulnWaves: true, houndLevel: 6, addKind: 'moor_stray',
        meleeRange: 3.0, meleeDmg: 20, meleeTele: 0.6, meleeCd: 2.3,
        xp: 220, coinMin: 320, coinMax: 520, respawn: 105, timedRespawn: 600,
        pillPlaceholder: true, pillColor: 0x6b3a3a, netPrefix: 'ow_b2_', questId: 'mill_boss',
      },
      lootRoll: [
        { id: 'corded_girdle', chance: 0.25 },
        { id: 'lantern_charm', chance: 0.25 },
        { id: 'peatcutter_axe', chance: 0.25 },
      ],
      castNames: { sweep: 'Sluice Wave', whistle: 'Shielded — Kill the Hounds!', mire: 'Floodgate Pull', rally: 'Sluice Cry', mark: 'Gate Mark', melee: '' },
      spot: { x: -230, z: 1418, name: 'Sluicegate' },
    },
  ],
});

// ---------- Z2: Vessmoor Bog-Beds & Colony Garrison (Levels 10-20, Opening Beat) ----------
registerZoneTemplate({
  id: 'Z2',
  name: 'Dessel Fens',
  act: 'Six Went Down',
  levels: [10, 20],
  safeSpots: [
    { x: MARROW.x, z: MARROW.z + 10, name: 'Acre Verge', zoneId: 'Z2' },
    { x: CAUSEWAY.x - 16, z: CAUSEWAY.z, name: 'Long Trestle', zoneId: 'Z2' },
    { x: GARRISON.x, z: GARRISON.z + 14, name: 'Fort Arven', zoneId: 'Z2' },
  ],
  enemyKinds: {
    silt_hound: {
      kind: 'silt_hound', name: 'Dredgehound', shape: 'hound', hp: 56, hpPerLv: 24, attack: 8, atkPerLv: 2.4, defense: 4, defPerLv: 2.1,
      xp: 18, xpPerLv: 6.5, speed: 3.9, radius: 0.54, height: 1.02, scale: 1.25,
      loot: [
        { id: 'hound_pelt', chance: 0.45 }, { id: 'bog_sinew', chance: 0.40 }, { id: 'broth', chance: 0.14 },
        { id: 'corded_girdle', chance: 0.025 }, { id: 'lantern_charm', chance: 0.02 },
      ],
    },
    mire_stalker: {
      kind: 'mire_stalker', name: 'Reed Lurker', shape: 'prowler', hp: 74, hpPerLv: 28, attack: 10, atkPerLv: 2.8, defense: 6, defPerLv: 2.6,
      xp: 24, xpPerLv: 7.5, speed: 3.35, radius: 0.64, height: 1.26, scale: 1.44,
      loot: [
        { id: 'bog_sinew', chance: 0.50 }, { id: 'cracked_fang', chance: 0.42 }, { id: 'wire_scrap', chance: 0.28 }, { id: 'salve', chance: 0.16 },
        { id: 'peatcutter_axe', chance: 0.035 }, { id: 'lantern_charm', chance: 0.035 },
      ],
    },
  },
  // Opening Z2 handoff packs leading north-east out of Corrick (Peat-Rack Cut -> Marrow-Sill -> Half-Mile Causeway -> Bog-Beds).
  camps: [
    { id: 'peat_rack_north', name: 'Leth North Bank', x: -545, z: 735, members: [['pulled_hound', 10, 0, 0], ['mire_stalker', 10, 3.2, -2.2]] },
    { id: 'marrow_sill_approach', name: 'Last Furrow', x: -492, z: 706, members: [['silt_hound', 10, 0, 0], ['mire_stalker', 10, -3.0, 2.4]] },
    { id: 'causeway_west_apron', name: 'Trestle Foot', x: 332, z: 1072, members: [['silt_hound', 6, 0, 0], ['mire_stalker', 6, 3.4, 2.2]] },
    { id: 'causeway_east_reeds', name: 'Far Rushes', x: 432, z: 1094, members: [['mire_stalker', 6, 0, 0], ['silt_hound', 6, -3.2, -2.4], ['silt_hound', 5, 2.8, -2.6]] },
    { id: 'bog_bed_skirmish', name: 'Skirmish at Dessel', x: 685, z: 1110, members: [['mire_stalker', 6, 0, 0], ['silt_hound', 6, 3.0, 2.6]] },
  ],
  boss: null,
});

// ---------- Story Vein Template ("The Hunt for Death", Z1 + Z2 opening handoff) ----------
export const STORY_TEMPLATE = {
  veinTitle: 'Where Death Has Gone',
  spots: {
    nesta: { x: -650.41, z: 1175.07, name: 'Dessa Orrel', role: 'Market Keeper', zoneId: 'Z1', plateY: 2.5 },
    pine: { x: PINE.x, z: PINE.z, name: 'Ithval', role: 'Roll of Stones', zoneId: 'Z1', plateY: 1.6 },
    grist: { x: PINE.x + 9, z: PINE.z + 7, name: 'Ithval', role: 'Hadran Voss', zoneId: 'Z1', plateY: 2.6 },
    peat: { x: PEAT.x, z: PEAT.z, name: 'Leth Mere', role: '', zoneId: 'Z1', plateY: 1.6 },
    marrow: { x: MARROW.x, z: MARROW.z, name: 'Last Acre', role: 'Parting Stone', zoneId: 'Z1', plateY: 1.8 },
    causeway: { x: CAUSEWAY.x, z: CAUSEWAY.z, name: 'Long Trestle', role: 'Letter from Fort Arven', zoneId: 'Z2', plateY: 1.8 },
    garrison: { x: GARRISON.x, z: GARRISON.z, name: 'Fort Arven', role: 'Guard of the Reeds', zoneId: 'Z2', plateY: 2.0 },
  },
  rewards: {
    nesta: { xp: 175, coin: 150 },
    pine: { xp: 195, coin: 200 },
    grist: { xp: 345, coin: 500 },
    marrow: { xp: 275, coin: 250 },
    causeway: { xp: 370, coin: 350 },
  },
  lines: {
    nestaEarly: "Road dust still on you? Most Errant coming up from Aulder’s Crook stop at Merren Sedge’s watch-post first, then Tovin’s wagon. Whatever news you're carrying north, bring it to me once you've heard theirs.",
    nestaOffer: "You came up the south road? Then you've heard it too. Nine nights ago six sworn wardens held the ford at Leth Mere so Bellorn's outer families could reach the walls, and never came back up. Yesterday their hounds came home alone—torn, and pulling at nothing. And last night the watch saw dead standing at the ford, straight-backed, like someone had called them to their feet. Only the Ironbidden stand.",
    nestaAfter: "Tareth Hald—the seventh runner you pulled off the south road—pressed west toward Ithval after his wound closed, hunting the hounds' trail, and never came back. Errant keep cairns there. If anyone saw where the Six Wardens were driven, it's written in the stones. Go west through Dunwold and read them.",
    nestaDone: 'Ithval, west through the black pines. Find Tareth Hald and whatever is keeping those cairns.',
    pineLocked: 'Stacked Errant stones, each one scratched with a name. Nothing here means anything to you yet.',
    pineRead: "Six split, blood-blackened Ward shields lie stacked beside dead ash between the cairn stones. Carved above them, six names: Vaelor Ord. Serael Vey. Bramor Kest. Ilyra Dorn. Maldric Rook. Torvath Senn. Scratched beneath, in a hard overseer's hand: VOSS. Fresh hound tracks circle the cairn—Hadran Voss has Tareth bound here in the hollow.",
    pineDone: 'Six split Ward shields lie stacked beside dead ash, the overseer’s mark scratched deep: VOSS.',
    gristDone: "Voss’s Bidding Iron lies shattered among the cairn stones. You cut Tareth Hald free alive from behind the cairns—bruised, breathing, and staring at the six split Ward shields stacked in dead ash. Voss already marched their branded bodies east past Last Acre, toward Long Trestle.",
    marrowLocked: "The Parting Stone, a cairn marking the northern edge of Bellorn's marsh. You have unfinished business in Ithval before following the fen road.",
    marrowRead: 'Fresh iron-shod boot prints and dragged iron chains cut east from the edge of Bellorn toward Long Trestle. Tied to the turnback stone is a scrap of Reed Guard Colours stamped ORLAIN WARD. Whoever crowned Hadran Voss moved east across Dessel Fens.',
    marrowDone: 'The scrap of Reed Guard Colours still flutters from the Parting Stone at Last Acre, pointing east to Long Trestle.',
    causewayLocked: 'Planks slick with dark silt stretching out over Dessel Fens. Follow the trail from Last Acre first to read what the watch left behind.',
    causewayRead: 'Pinned beneath a rusted lantern spike on the causeway rail is a soaked dispatch from Fort Arven: "Three Ironbidden crossed the reeds before dusk. Hounds turned back at the cistern. Hold the causeway until relief arrives." Zone 2 opens ahead—Fort Arven lies east across Dessel Fens.',
    causewayDone: 'Fort Arven lies east across Dessel Fens. The road is open.',
  },
};

// ---------- Merged accessors used by ow_combat.js, ow_boss.js, story_vein.js ----------
export function getMergedEnemyKinds() {
  const out = {};
  for (const tpl of ZONE_TEMPLATES.values()) {
    if (tpl.enemyKinds) Object.assign(out, tpl.enemyKinds);
  }
  return out;
}

export function getAllCamps() {
  const out = [];
  for (const tpl of ZONE_TEMPLATES.values()) {
    if (!tpl.camps) continue;
    for (const c of tpl.camps) out.push({ ...c, zoneId: tpl.id });
  }
  // Append after both original zones to preserve existing network slots.
  return out.concat(westCamps,caveCamps);
}

export function getAllSafeSpots() {
  const out = [];
  for (const tpl of ZONE_TEMPLATES.values()) {
    if (tpl.safeSpots) out.push(...tpl.safeSpots);
  }
  return out;
}

export function getZoneBoss(zoneId = 'Z1') {
  const tpl = ZONE_TEMPLATES.get(zoneId);
  return tpl ? tpl.boss : null;
}

export function getExtraZoneBosses(zoneId = 'Z1') {
  const tpl = ZONE_TEMPLATES.get(zoneId);
  return tpl && Array.isArray(tpl.extraBosses) ? tpl.extraBosses : [];
}

export function getStoryTemplate() {
  return STORY_TEMPLATE;
}
