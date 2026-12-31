import {protectedItem} from './gear20/locks.js?v=35market';
// Corrick site definitions are shared with the illustrated map.
import {siteKit} from './siteKit.js?v=1';
import {corrickSite,questProps} from './corrickSites.js?v=1';
import { corrickFolk } from './corrickFolk.js?v=44cast';
import * as THREE from 'three';
import { bus } from 'sh/events';
import { ITEMS, formatCoin as coinPlain, formatCoinHtml } from 'sh/rpg';

export const SAVE_KEY = 'sh_corrick_fill_v1';

export const BLOCKS = [
  // Spot 1: Farm hamlet at The Farmlands (-420, 1280)
  { id: 'farm_house', label: 'Brindle House', x: -416, z: 1276, w: 6.0, h: 3.6, d: 4.8, ry: 0.25, col: 0x6e6253 },
  { id: 'farm_barn', label: 'Long Barn', x: -428, z: 1274, w: 7.4, h: 4.2, d: 5.2, ry: -0.15, col: 0x5d4b3b },
  { id: 'farm_silo', label: 'Oat Tower', x: -426, z: 1286, w: 2.8, h: 5.0, d: 2.8, ry: 0, col: 0x736b5e },
  { id: 'farm_well', label: 'Brindle Well', x: -420, z: 1283, w: 1.8, h: 1.3, d: 1.8, ry: 0, col: 0x66686b },

  // Spot 2: Camp at Old Threshing Floor (-880, 1320) — keeps climbable at (-880, 1320) clear
  { id: 'thresh_tent', label: 'Ord’s Canvas', x: -874, z: 1324, w: 3.4, h: 2.3, d: 3.0, ry: 0.6, col: 0x786d58 },
  { id: 'thresh_crates', label: 'Scout Stores', x: -871, z: 1320, w: 2.0, h: 1.4, d: 1.8, ry: 0.2, col: 0x5b4634 },
  { id: 'thresh_fire', label: 'Ord’s Coals', x: -874, z: 1320, w: 1.3, h: 0.6, d: 1.3, ry: 0, col: 0x8f4e2b },

  // Spot 3: Roadside stop at Salt-Post (-320, 940)
  { id: 'salt_post', label: 'Brass Watch', x: -315, z: 936, w: 4.2, h: 3.6, d: 4.2, ry: -0.3, col: 0x63615d },
  { id: 'salt_stall', label: 'Salt Counter', x: -325, z: 942, w: 3.2, h: 2.4, d: 2.0, ry: 0.4, col: 0x6b563e },
  { id: 'salt_barrels', label: 'Salt Casks', x: -317, z: 943, w: 1.8, h: 1.2, d: 1.8, ry: 0, col: 0x594433 },

  // Spot 4: Ruined Estate (-860, 820) — Cave entrance candidate
  { id: 'estate_cave', label: 'Cellar Mouth', x: -848, z: 814, w: 5.2, h: 4.0, d: 4.6, ry: -0.5, col: 0x3b3d40 },
  { id: 'estate_gate', label: 'Veyren Gate', x: -866, z: 826, w: 4.8, h: 3.8, d: 3.2, ry: 0.3, col: 0x5d5b59 },
  { id: 'estate_wall', label: 'Broken Course', x: -854, z: 828, w: 4.4, h: 2.0, d: 1.2, ry: 0.1, col: 0x595755 },

  // Spot 5: Mid-route camp on Grist -> Marrow-Sill walk (-740, 837)
  { id: 'mid_tent', label: 'Supply Tent', x: -736, z: 834, w: 3.4, h: 2.3, d: 3.0, ry: -0.4, col: 0x766b56 },
  { id: 'mid_wagon', label: 'Stranded Wagon', x: -744, z: 840, w: 2.6, h: 2.1, d: 4.4, ry: 0.5, col: 0x5e4936 },
  { id: 'mid_fire', label: 'Watch Coals', x: -740, z: 837, w: 1.3, h: 0.6, d: 1.3, ry: 0, col: 0x8f4e2b },

  // Spot 6: Peat-Rack Cut (-580, 780) — keeps climbable at (-580, 780) clear
  { id: 'peat_racks', label: 'Iron Racks', x: -573, z: 776, w: 4.6, h: 2.2, d: 2.0, ry: 0.2, col: 0x5e4a38 },
  { id: 'peat_shed', label: 'Ford Watchpost', x: -587, z: 784, w: 3.8, h: 2.8, d: 3.2, ry: -0.25, col: 0x5c5347 },

  // Spot 8: Sparse open-area structures and vistas (east road, far west, NW corner, north moor, SE/SW)
  { id: 'east_chapel', label: 'Chapel of First Answer', x: -290, z: 1145, w: 5.8, h: 4.8, d: 8.0, ry: 0.1, col: 0x676561 },
  { id: 'east_shrine', label: 'Listening Stone', x: -283, z: 1150, w: 1.8, h: 2.4, d: 1.8, ry: 0, col: 0x6e6d68 },
  { id: 'east_vista', label: 'Chapel Brow', x: -140, z: 1080, w: 4.2, h: 1.8, d: 4.2, ry: 0.3, col: 0x636b5e },
  { id: 'west_hut', label: 'Timber Hold', x: -1120, z: 1110, w: 4.4, h: 3.0, d: 3.8, ry: 0.4, col: 0x5b4837 },
  { id: 'west_woodpile', label: 'Winter Stack', x: -1114, z: 1113, w: 2.2, h: 1.2, d: 1.5, ry: 0.2, col: 0x6a5036 },
  { id: 'sw_vista', label: 'Burr Seat', x: -1160, z: 1280, w: 4.2, h: 1.8, d: 4.2, ry: -0.2, col: 0x636b5e },
  { id: 'nw_waterfall', label: 'Oren’s Veil', x: -1090, z: 740, w: 5.6, h: 6.4, d: 3.0, ry: 0.45, col: 0x4b6a7a },
  { id: 'nw_cairn', label: 'Moss Cairn', x: -1082, z: 748, w: 1.6, h: 2.0, d: 1.6, ry: 0, col: 0x5a635a },
  { id: 'north_tower', label: 'Ral’s Tower', x: -618, z: 920, w: 3.8, h: 6.8, d: 3.8, ry: 0, col: 0x605e5b },
  { id: 'north_marker', label: 'North Finger', x: -612, z: 922, w: 1.0, h: 2.0, d: 1.0, ry: 0, col: 0x6e6a60 },
  { id: 'north_bridge', label: 'Old Span', x: -610, z: 650, w: 4.8, h: 1.6, d: 7.4, ry: 0.08, col: 0x64625e },
  { id: 'se_mill', label: 'Sluicegate', x: -240, z: 1440, w: 5.4, h: 5.2, d: 5.4, ry: -0.35, col: 0x665c4e },
  { id: 'sw_ridge_vista', label: 'Long View', x: -980, z: 1500, w: 4.2, h: 1.8, d: 4.2, ry: 0.2, col: 0x636b5e },
];

// ---------- 2. Corrick residents and fallback colours ----------
export const NPCS = {
  // Spot 1: Farm hamlet
  farm_elder: {
    id: 'farm_elder', name: 'Tamyr', role: 'Outer March · Quest', x: -418, z: 1282, yaw: -0.3, color: 0x8f7a53,
    questId: 'farm_pack', greeting: 'The fields out here used to be quiet. Since the hounds moved into the east ditch, nobody wants to walk the fence line.',
  },
  field_hand: {
    id: 'field_hand', name: 'Sella', role: 'Outer March · Quest', x: -423.2, z: 1283.9, yaw: 0.78, color: 0x7e8759,
    questId: 'farm_grain', greeting: 'We dropped three grain sacks when the dogs chased us off the terrace. They are still sitting just outside the yard.',
  },
  farm_peddler: {
    id: 'farm_peddler', name: 'Jorath', role: 'Outer March · Trader', x: -414, z: 1284, yaw: -2.2, color: 0x5c768a,
    trader: true, stock: ['salve', 'broth', 'kit'],
    greeting: 'Salves, salted rations, and repair kits for anyone holding the east fields. I buy pelts and salvage too.',
  },

  // Spot 2: Camp at Old Threshing Floor
  overlook_scout: {
    id: 'overlook_scout', name: 'Linn Ord', role: 'Ord’s Camp · Quest', x: -871.25, z: 1323.8, yaw: -0.56, color: 0x8a7550,
    questId: 'thresh_scout', greeting: 'Climb the stone steps behind me if you want a clear look over the west hills. Watch the brush pack north of the steps.',
  },

  // Spot 3: Roadside stop at Salt-Post
  roadside_guard: {
    id: 'roadside_guard', name: 'Garran Rook', role: 'Brass Hand · Trader', x: -322, z: 941, yaw: -1.2, color: 0x5a7387,
    trader: true, stock: ['salve', 'broth', 'kit', 'boots'],
    greeting: 'Packs hit this post every few minutes. Stick around if you want a fight, or stock up from the stall before heading east.',
  },

  // Spot 4: Ruined Estate
  estate_scout: {
    id: 'estate_scout', name: 'Arlen Veyren', role: 'Veyren Hall · Quest', x: -865, z: 828, yaw: 0.7, color: 0x876f52,
    questId: 'estate_cave', greeting: 'There is a dark cave opening on the east side of the ruins. Too many prowlers in the yard for me to check it alone.',
  },

  // Spot 5: Mid-route camp
  wagon_guard: {
    id: 'wagon_guard', name: 'Dovar', role: 'Stoneway Halt', x: -741, z: 839, yaw: 1.8, color: 0x627885,
    greeting: 'Our supply wagon threw a wheel halfway between the hollow and the north turnback stone. Help hold off the packs if they rush the camp.',
  },

  town_outfitter: {
    id:'town_outfitter', name:'Bran Tarrow', role:'Bellorn · Outfitter', trade:'Outfitter',
    x:-652.8, z:1146.5, yaw:1.48, color:0x415779, trader:true, stock:['jerkin','boots','corded_girdle','lantern_charm'],
    greeting:'Try the seams before you pay. Every mile north will find a weak stitch.',
  },
  town_apothecary: {
    id:'town_apothecary', name:'Ilva Renn', role:'Bellorn · Apothecary', trade:'Apothecary',
    x:-647.15, z:1160.3, yaw:-1.52, color:0x52755a, trader:true, stock:['salve','broth','kit'],
    greeting:'Balm for a cut, rations for the road. Keep the green jar out of the sun.',
  },
  barber: {
    id:'barber', name:'Maren Vale', role:'Bellorn · Barber', x:-652.7, z:1164.6, yaw:-1.43, color:0x496b6d,
    greeting:'Take a seat. I’ll turn the glass when you’re ready.',
  },
  market_factor: {
    id: 'market_factor', name: 'Nelyra', role: 'Bellorn · Quartermaster', trade:'Quartermaster', x: -652.39, z: 1185.47, yaw: 1.42, color: 0x793d46,
    trader: true, stock: ['broth','salve'],
    greeting: 'Take what rations you need for the road. My hands are stiff from the frost—pack them tight before the cold gets in.',
  },
  // Corrick town
  town_mill_hand: {
    id: 'town_mill_hand', name: 'Otta', role: 'Bellorn · Quest', x: -653.5, z: 1159.5, yaw: 1.4, color: 0x917c54,
    questId: 'town_farm_check', greeting: 'No supply wagon came in from the east fields this morning. Head out to Outer March and check on Tamyr.',
  },
  town_smith: {
    id: 'town_smith', name: 'Osgar Senn', trade:'Weaponsmith', trader:true, stock:['peatcutter_axe','grist_iron_knife','kit'], role: 'Bellorn · Weaponsmith', x: -634.64, z: 1156.26, yaw: -1.5, color: 0x87684f,
    questId: 'town_estate_salvage', greeting: 'Running low on decent iron. Veyren Hall north-west of here still has loose iron fittings lying around the yard.',
  },
  town_watchman: {
    id: 'town_watchman', name: 'Ral Kest', role: 'Town Resident · Quest', x: -648.0, z: 1134.0, yaw: -0.63, color: 0x7b8058,
    questId: 'town_north_patrol', greeting: 'Watch Road has been quiet since dusk—too quiet. Walk up to Ral’s Tower and thin out whatever is prowling the verge.',
  },
  // Millrun Watch (second Z1 group boss quest)
  mill_watch: {
    id: 'mill_watch', name: 'Hessa Dorn', role: 'Sluicegate Watch · Quest', x: -398, z: 1302, yaw: 0.72, color: 0x7d6552,
    questId: 'mill_boss',
    greeting: 'Berric Pell kept the Sluicegate wheels oiled for half of Bellorn. Check the dry-shed for Edda’s things before you face him.',
  },
};

// ---------- 3. Short Quests (<= 10 min each, plain descriptive titles) ----------
export const QUESTS = {
  farm_pack: {
    id: 'farm_pack', title: 'Teeth at the Fence', giver: 'farm_elder', estMin: '5 min',
    type: 'kill', need: 4, area: { x: -415, z: 1290, r: 95 },
    targetLabel: 'Farm area enemies', track: { name: 'Fence Pack', x: -394, z: 1274 },
    offer: 'A pack of hounds and prowlers has settled along the east and south edges of the farm. Clear out 4 of them so we can work the fields again.',
    remind: 'Still hearing hounds along the east and south fence lines.',
    turnIn: 'That should keep the fence line clear for a few days. Take this coin and salve.',
    done: 'Appreciate the help out here. The fields are breathing easier.',
    reward: { xp: 70, coin: 45, items: [{ id: 'salve', qty: 1 }] },
  },
  farm_grain: {
    id: 'farm_grain', title: 'Lost Provisions', giver: 'field_hand', estMin: '5 min',
    type: 'collect', need: 3, itemLabel: 'Grain Sack',
    pickups: [
      { x: -406, z: 1292 }, { x: -434, z: 1294 }, { x: -412, z: 1262 },
    ],
    track: { name: 'Outer March Grain Sack', x: -406, z: 1292 },
    offer: 'Three grain sacks fell off our wagon just outside the outer walls. Recover all 3 before the rain ruins them.',
    remind: 'The dropped grain sacks are just outside the farmhouse and barn.',
    turnIn: 'Dry enough to store. Here is your coin and rations for the road.',
    done: 'Thanks again for saving those sacks.',
    reward: { xp: 65, coin: 40, items: [{ id: 'broth', qty: 1 }] },
  },
  thresh_scout: {
    id: 'thresh_scout', title: 'What Linn Saw', giver: 'overlook_scout', estMin: '5–8 min',
    type: 'inspect_kill', needKills: 3, area: { x: -890, z: 1310, r: 85 },
    inspect: { x: -880, z: 1320, label: 'Ord Circle', radius: 5.5 },
    track: { name: 'Ord’s Stair', x: -880, z: 1320 },
    offer: 'Climb the stone flight here to check Ord Circle, and drive back 3 enemies from the brush pack just north-west of camp.',
    remind: 'Check the top of the stone steps and clear 3 enemies from the brush pack.',
    turnIn: 'Good eyes and a steady swing. That keeps Ord’s Camp safe.',
    done: 'The view from those steps is still clear.',
    reward: { xp: 90, coin: 65, items: [] },
  },
  estate_cave: {
    id: 'estate_cave', title: 'Under Veyren Hall', giver: 'estate_scout', estMin: '5–10 min',
    type: 'inspect_kill', needKills: 4, area: { x: -862, z: 814, r: 80 },
    inspect: { x: -848, z: 817, label: 'Cellar Mouth', radius: 6.0 },
    track: { name: 'Cellar Mouth', x: -848, z: 814 },
    offer: 'Walk up to Cellar Mouth on the east side of the ruins to see if tracks lead inside, and clear 4 enemies prowling Veyren Court.',
    remind: 'Check Cellar Mouth on the east side and clear 4 enemies in the yard.',
    turnIn: 'Tracks going both ways—good to know before anyone goes deeper. Take your pay.',
    done: 'We are keeping watch on that cave mouth now.',
    reward: { xp: 125, coin: 90, items: [{ id: 'salve', qty: 1 }] },
  },
  town_farm_check: {
    id: 'town_farm_check', title: 'Silence on the East Road', giver: 'town_mill_hand', estMin: '5–6 min',
    type: 'visit_npc', targetNpc: 'farm_elder', targetLabel: 'Tamyr (Outer March)',
    track: { name: 'Outer March', x: -420, z: 1280 },
    offer: 'Head east out of Bellorn to Outer March and check on Tamyr. Come back and let me know if the road is open.',
    remind: 'Outer March is about 260 m east-southeast of Bellorn. Speak with Tamyr.',
    turnIn: 'Good to hear they are still holding out. Here is coin for the run.',
    done: 'Once the east road settles down we will send a wagon out.',
    reward: { xp: 75, coin: 50, items: [] },
  },
  town_estate_salvage: {
    id: 'town_estate_salvage', title: 'Iron for Osgar', giver: 'town_smith', estMin: '7–9 min',
    type: 'collect', need: 3, itemLabel: 'Iron Scrap',
    pickups: [
      { x: -856, z: 824 }, { x: -864, z: 815 }, { x: -850, z: 829 },
    ],
    track: { name: 'Veyren Iron', x: -856, z: 824 },
    offer: 'Bring me 3 pieces of usable iron scrap from Veyren Court north-west of town. Plenty of fittings still sit by the fallen walls.',
    remind: 'Look around Veyren Court north-west of town for 3 pieces of iron scrap.',
    turnIn: 'Solid iron—beats smelting bog ore. Here is your coin and a repair kit.',
    done: 'That scrap will keep my anvil ringing all week.',
    reward: { xp: 110, coin: 75, items: [{ id: 'kit', qty: 1 }] },
  },
  town_north_patrol: {
    id: 'town_north_patrol', title: 'No Word from Ral', giver: 'town_watchman', estMin: '6–8 min',
    type: 'inspect_kill', needKills: 3, area: { x: -612, z: 930, r: 95 },
    inspect: { x: -618, z: 924, label: 'Ral’s Tower', radius: 6.5 },
    track: { name: 'Ral’s Tower', x: -618, z: 920 },
    offer: 'Walk north along the moor road to check Ral’s Tower, and clear 3 enemies loitering near the road.',
    remind: 'Inspect Ral’s Tower on Watch Road and clear 3 enemies nearby.',
    turnIn: 'Road is clearer already. Good work, Errant.',
    done: 'Keep an eye out if you head farther north.',
    reward: { xp: 100, coin: 70, items: [] },
  },
  mill_boss: {
    id: 'mill_boss', title: 'Warden of the Sluice', giver: 'mill_watch', estMin: '5–8 min',
    type: 'boss', bossId: 'ow_boss_darragh_pell', targetLabel: 'Berric Pell (Group Boss)',
    track: { name: 'Pell · Sluicegate', x: -230, z: 1418 },
    offer: 'Berric Pell bolted his wife Edda inside the stone sluice-tower and drove branded iron through his own war-hounds’ ribs. Check the dry-shed for Edda’s things before you put him down.',
    remind: 'Berric Pell holds the yard by the ruined sluicehouse at Sluicegate, southeast of here.',
    turnIn: 'Sluicegate is clear, at least for now. Keep an eye on the yard—things like him do not stay down for long.',
    done: 'Berric Pell returns to Sluicegate every ten minutes or so. Watch the map if you want another crack at him.',
    reward: { xp: 220, coin: 350, items: [{ id: 'salve', qty: 1 }] },
  },
};

// ---------- 4. Shared Open-World Dynamic Events (non-instanced, anyone nearby joins) ----------
export const EVENTS = [
  {
    id: 'salt_post_defense', name: 'Stand at Brass Hand', x: -320, z: 940,
    triggerRadius: 36, joinRadius: 48, cooldown: 90,
    reward: { xp: 110, coin: 80 },
    waves: [
      // Waves spawn on the open south side of the stop (was north, behind the buildings, where approaching players could not see them).
      // Kept within ~3 m of the stop's centre line: on a portrait phone the view is narrow, and the earlier +-8-12 m sideways offsets put them off screen.
      [['pulled_hound', 5, 2, 27], ['moor_stray', 5, -3, 29]],
      [['brush_prowler', 7, 3, 30], ['pulled_hound', 5, -2, 31], ['moor_stray', 5, 0, 33]],
    ],
  },
  {
    id: 'mid_camp_defense', name: 'Stand at Stoneway Halt', x: -740, z: 837,
    triggerRadius: 36, joinRadius: 48, cooldown: 90,
    reward: { xp: 140, coin: 100 },
    waves: [
      [['pulled_hound', 7, 12, -10], ['brush_prowler', 7, -12, -8]],
      [['brush_prowler', 9, 13, 9], ['pulled_hound', 7, -11, 11]],
    ],
  },
  {
    id: 'peat_rack_waves', name: 'Stirring at Leth Mere', x: -580, z: 780,
    triggerRadius: 38, joinRadius: 50, cooldown: 105,
    reward: { xp: 175, coin: 125 },
    waves: [
      [['pulled_hound', 8, 13, -9], ['moor_stray', 8, -12, -9]],
      [['brush_prowler', 8, 14, 8], ['pulled_hound', 9, -13, 8]],
      [['brush_prowler', 10, 0, -14], ['pulled_hound', 10, 11, 10], ['moor_stray', 10, -11, 10]],
    ],
  },
  // Three new events placed off the east-west town line (portrait-friendly narrow sideways offsets)
  {
    id: 'south_road_ambush', name: 'Ambush on South Road', x: -650, z: 1410,
    triggerRadius: 34, joinRadius: 46, cooldown: 90,
    reward: { xp: 75, coin: 55 },
    waves: [
      [['pulled_hound', 2, -2.5, -13], ['moor_stray', 2, 2.5, -15]],
      [['brush_prowler', 3, 0, -14], ['pulled_hound', 2, -3.2, -16], ['moor_stray', 2, 3.2, -16]],
    ],
  },
  {
    id: 'sw_ridge_clash', name: 'Strife on the Ridge', x: -980, z: 1495,
    triggerRadius: 36, joinRadius: 48, cooldown: 95,
    reward: { xp: 115, coin: 85 },
    waves: [
      [['moor_stray', 4, -3, -12], ['pulled_hound', 4, 3, -13]],
      [['brush_prowler', 5, 0, -13], ['pulled_hound', 4, -3.5, -15], ['moor_stray', 4, 3.5, -15]],
    ],
  },
  {
    id: 'nw_falls_surge', name: 'Hold Oren’s Veil', x: -1090, z: 748,
    triggerRadius: 36, joinRadius: 48, cooldown: 105,
    reward: { xp: 180, coin: 135 },
    waves: [
      [['pulled_hound', 8, -3, 12], ['brush_prowler', 8, 3, 13]],
      [['brush_prowler', 9, -2.5, 13], ['pulled_hound', 9, 2.5, 14]],
      [['brush_prowler', 9, 0, 12], ['pulled_hound', 9, -3.5, 15], ['moor_stray', 9, 3.5, 15]],
    ],
  },
];

// ---------- Label sprite helper for Astra blockouts ----------
function makeLabelSprite(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 112;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  // Dark rounded pill badge with amber border
  const pad = 12, r = 24;
  g.fillStyle = 'rgba(12, 14, 19, 0.88)';
  g.strokeStyle = 'rgba(225, 178, 92, 0.9)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(pad + r, pad); g.lineTo(c.width - pad - r, pad);
  g.quadraticCurveTo(c.width - pad, pad, c.width - pad, pad + r);
  g.lineTo(c.width - pad, c.height - pad - r);
  g.quadraticCurveTo(c.width - pad, c.height - pad, c.width - pad - r, c.height - pad);
  g.lineTo(pad + r, c.height - pad);
  g.quadraticCurveTo(pad, c.height - pad, pad, c.height - pad - r);
  g.lineTo(pad, pad + r);
  g.quadraticCurveTo(pad, pad, pad + r, pad);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#f5ecd9';
  g.font = '700 38px system-ui, -apple-system, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 48);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.6, 0.58, 1);
  sp.renderOrder = 10;
  return sp;
}

export function createCorrickFill({ world, roadCast, gfx, level, player, camera, ui, rpg, owCombat, navMap, mp = null }) {
  const gy = (x, z) => level.terrainY(x, z);
  const root = new THREE.Group();
  root.name = 'corrick_fill';
  gfx.scene.add(root);

  const sites=siteKit({gfx,world,level,root,definitions:BLOCKS,recipe:corrickSite});

  const pillGeo = new THREE.CapsuleGeometry(0.32, 1.05, 4, 10);
  const noseGeo = new THREE.BoxGeometry(0.28, 0.16, 0.22);
  const shadowGeo = new THREE.CircleGeometry(0.55, 14); shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = gfx.basic(0x0a0a0c, { transparent: true, opacity: 0.5, depthWrite: false });
  const npcEntries = new Map();
  for (const n of Object.values(NPCS)) {
    const g = new THREE.Group();
    const y0 = gy(n.x, n.z);
    g.position.set(n.x, y0, n.z);
    g.rotation.y = n.yaw || 0;
    const body = new THREE.Mesh(pillGeo, gfx.lambert(n.color || 0x8a7d65));
    body.position.y = 0.88;
    g.add(body);
    const nose = new THREE.Mesh(noseGeo, gfx.lambert(0xd8ccb4));
    nose.position.set(0, 1.24, 0.30);
    g.add(nose);
    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.position.y = 0.06;
    g.add(sh);
    root.add(g);
    npcEntries.set(n.id, { def: n, group: g });
  }

  const folkEntries = new Map([...npcEntries.entries()].filter(([, v]) => !v.def.pillOnly));
  const locals = gfx.locals = corrickFolk(gfx,world,level,root,folkEntries,roadCast);

  // ---------- Quest state (persisted in localStorage) ----------
  const freshState = () => {
    const q = {};
    for (const def of Object.values(QUESTS)) {
      q[def.id] = {
        status: 'new', // new | active | ready | done
        kills: 0,
        collected: def.pickups ? def.pickups.map(() => 0) : [],
        inspected: false,
        visited: false,
        bossKilled: false,
      };
    }
    return { v: 1, quests: q };
  };
  let st = freshState();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && p.v === 1 && p.quests) {
        for (const id of Object.keys(QUESTS)) {
          if (p.quests[id]) st.quests[id] = Object.assign(st.quests[id], p.quests[id]);
        }
      }
    }
  } catch (e) { /* storage blocked */ }
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch (e) {} };

  // ---------- Quest pickup & inspect world markers ----------
  const makePickup=questProps(gfx);
  const inspectMat = gfx.basic(0x7be0a8, { transparent: true, opacity: 0.72, depthWrite: false });
  const pickupNodes = [];
  const inspectNodes = [];
  for (const q of Object.values(QUESTS)) {
    if (q.pickups) {
      q.pickups.forEach((p, idx) => {
        const m = makePickup(q.id);
        m.position.set(p.x,gy(p.x,p.z)+.032,p.z);
        m.visible = false;
        root.add(m);
        pickupNodes.push({ questId: q.id, idx, x: p.x, z: p.z, mesh: m, label: q.itemLabel || 'Item' });
      });
    }
    if (q.inspect) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.05, 20), inspectMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(q.inspect.x, gy(q.inspect.x, q.inspect.z) + 0.14, q.inspect.z);
      ring.visible = false;
      root.add(ring);
      inspectNodes.push({ questId: q.id, x: q.inspect.x, z: q.inspect.z, radius: q.inspect.radius || 5.0, label: q.inspect.label, mesh: ring });
    }
  }

  function syncQuestMarkers() {
    for (const p of pickupNodes) {
      const qs = st.quests[p.questId];
      p.active = !!qs && qs.status === 'active' && !qs.collected[p.idx];
      p.mesh.visible = p.active && (p.x-player.x)**2+(p.z-player.z)**2<45**2;
    }
    for (const n of inspectNodes) {
      const qs = st.quests[n.questId];
      n.mesh.visible = qs && qs.status === 'active' && !qs.inspected;
    }
  }

  function checkQuestReady(qId) {
    const q = QUESTS[qId], qs = st.quests[qId];
    if (!q || !qs || qs.status !== 'active') return false;
    let done = false;
    if (q.type === 'kill') done = qs.kills >= q.need;
    else if (q.type === 'collect') done = qs.collected.reduce((a, b) => a + b, 0) >= q.need;
    else if (q.type === 'inspect_kill') done = qs.inspected && qs.kills >= q.needKills;
    else if (q.type === 'visit_npc') done = qs.visited;
    else if (q.type === 'boss') done = !!qs.bossKilled;
    if (done) {
      qs.status = 'ready';
      save();
      syncQuestMarkers();
      if (ui && ui.toast) ui.toast(q.title + ' ready · Return to ' + NPCS[q.giver].name);
      refreshHud();
    }
    return done;
  }

  function questProgressText(qId) {
    const q = QUESTS[qId], qs = st.quests[qId];
    if (qs.status === 'ready') return 'Return to ' + NPCS[q.giver].name;
    if (q.type === 'kill') return (q.targetLabel || 'Enemies') + ' ' + Math.min(qs.kills, q.need) + '/' + q.need;
    if (q.type === 'collect') return (q.itemLabel || 'Items') + ' ' + qs.collected.reduce((a, b) => a + b, 0) + '/' + q.need;
    if (q.type === 'inspect_kill') {
      const parts = [];
      parts.push((qs.inspected ? '✓ ' : '') + q.inspect.label);
      parts.push('Enemies ' + Math.min(qs.kills, q.needKills) + '/' + q.needKills);
      return parts.join(' · ');
    }
    if (q.type === 'visit_npc') return 'Talk to ' + q.targetLabel;
    if (q.type === 'boss') return 'Defeat ' + (q.targetLabel || 'Boss') + ' ' + (qs.bossKilled ? '1/1' : '0/1');
    return '';
  }

  // ---------- Kill tracking for active side quests & events ----------
  function onBossKilled(bossId) {
    let any = false;
    for (const q of Object.values(QUESTS)) {
      const qs = st.quests[q.id];
      if (!qs || q.type !== 'boss' || q.bossId !== bossId) continue;
      if (qs.status === 'active' && !qs.bossKilled) {
        qs.bossKilled = true;
        save();
        checkQuestReady(q.id);
        refreshHud();
        any = true;
      }
    }
    return any;
  }
  function isQuestDone(qId) {
    const qs = st.quests[qId];
    return !!(qs && (qs.status === 'done' || qs.status === 'ready'));
  }
  bus.on('owBoss:killed', ({ id }) => { if (id) onBossKilled(id); });

  bus.on('owCombat:death', ({ enemy }) => {
    if (!enemy) return;
    // 1. Side quests
    let changed = false;
    for (const q of Object.values(QUESTS)) {
      const qs = st.quests[q.id];
      if (!qs || qs.status !== 'active') continue;
      if (q.type !== 'kill' && q.type !== 'inspect_kill') continue;
      if (q.area && Math.hypot(enemy.x - q.area.x, enemy.z - q.area.z) > q.area.r) continue;
      const cap = q.type === 'kill' ? q.need : q.needKills;
      if (qs.kills < cap) {
        qs.kills++;
        changed = true;
        if (!checkQuestReady(q.id) && ui && ui.toast) {
          ui.toast(q.title + ' · ' + qs.kills + '/' + cap);
        }
      }
    }
    if (changed) { save(); refreshHud(); }

    // 2. Shared events
    for (const ev of evStates) {
      if (ev.status !== 'active') continue;
      const idx = ev.enemyIds.indexOf(enemy.id);
      if (idx >= 0) {
        ev.remaining = ev.enemyIds.filter((id) => {
          const e = owCombat.enemies.find((x) => x.id === id);
          return e && e.alive;
        }).length;
        if (ev.remaining <= 0) advanceEventWave(ev);
        refreshEventBar();
      }
    }
  });

  // ---------- Shared Open-World Events Runtime ----------
  const evStates = EVENTS.map((def) => ({
    def,
    status: 'idle', // idle | active | cooldown
    wave: 0,
    enemyIds: [],
    remaining: 0,
    cdLeft: 0,
    awayT: 0,
    cleanupIds: [],
    cleanupT: 0,
    joined: false,
  }));

  function spawnEventWave(ev) {
    // Clean previous wave corpses right away if any
    for (const id of ev.enemyIds) owCombat.removeDynamicEnemy(id);
    ev.enemyIds = [];
    const waveDef = ev.def.waves[ev.wave];
    if (!waveDef) return;
    waveDef.forEach(([kind, lv, ox, oz], i) => {
      const id = 'cf_ev_' + ev.def.id + '_w' + ev.wave + '_' + i + '_' + Date.now();
      const e = owCombat.spawnDynamicEnemy({
        id,
        camp: 'ev_' + ev.def.id,
        kind,
        level: lv,
        x: ev.def.x + ox,
        z: ev.def.z + oz,
        aggroRadius: 24,
        leashRadius: 42,
        noRespawn: true,
      });
      if (e) ev.enemyIds.push(e.id);
    });
    ev.remaining = ev.enemyIds.length;
    if (Math.hypot(player.x - ev.def.x, player.z - ev.def.z) <= ev.def.joinRadius && ui && ui.toast) {
      ui.toast(ev.def.name + ' · Wave ' + (ev.wave + 1) + '/' + ev.def.waves.length);
    }
    refreshEventBar();
  }

  function startEvent(evId) {
    const ev = evStates.find((x) => x.def.id === evId);
    if (!ev || ev.status === 'active') return false;
    ev.status = 'active';
    ev.wave = 0;
    ev.awayT = 0;
    ev.cdLeft = 0;
    ev.joined = Math.hypot(player.x - ev.def.x, player.z - ev.def.z) <= ev.def.joinRadius;
    spawnEventWave(ev);
    return true;
  }

  function advanceEventWave(ev) {
    if (ev.wave + 1 < ev.def.waves.length) {
      ev.wave++;
      spawnEventWave(ev);
      return;
    }
    // Event complete!
    ev.cleanupIds = ev.enemyIds.slice();
    ev.enemyIds = [];
    ev.cleanupT = 4.5;
    ev.status = 'cooldown';
    ev.cdLeft = ev.def.cooldown;
    const inRange = Math.hypot(player.x - ev.def.x, player.z - ev.def.z) <= ev.def.joinRadius + 10;
    if (ev.joined || inRange) {
      rpg.addCoin(ev.def.reward.coin);
      rpg.addXp(ev.def.reward.xp);
      if (ui && ui.toast) {
        ui.toast('Event complete: ' + ev.def.name + ' · +' + ev.def.reward.xp + ' XP · +' + coinPlain(ev.def.reward.coin));
      }
    }
    ev.joined = false;
    try { bus.emit('corrickFill:eventComplete', { id: ev.def.id }); } catch (e) {}
    refreshEventBar();
  }

  function resetEvent(ev) {
    for (const id of ev.enemyIds) owCombat.removeDynamicEnemy(id);
    for (const id of ev.cleanupIds) owCombat.removeDynamicEnemy(id);
    ev.enemyIds = [];
    ev.cleanupIds = [];
    ev.remaining = 0;
    ev.wave = 0;
    ev.status = 'idle';
    ev.joined = false;
    ev.awayT = 0;
    refreshEventBar();
  }

  // ---------- DOM UI (movement-safe touch panels, compact event banner, side-quest pill) ----------
  if (!document.getElementById('cfCss')) {
    const s = document.createElement('style'); s.id = 'cfCss';
    s.textContent = [
      '#cfAct{position:fixed;left:50%;bottom:calc(168px + var(--sab,0px));transform:translateX(-50%);z-index:24;display:none;',
      'min-height:44px;padding:10px 18px;border-radius:999px;border:1px solid rgba(201,154,74,.78);background:rgba(14,16,21,.92);',
      'color:var(--bone);font:600 13px/1 inherit;letter-spacing:.05em;box-shadow:0 6px 20px rgba(0,0,0,.45);touch-action:manipulation}',
      '#cfDlg{position:fixed;left:50%;bottom:calc(18px + var(--sab,0px));transform:translateX(-50%);z-index:45;display:none;',
      'width:min(368px,calc(100vw - 20px));max-height:calc(72vh - var(--sab,0px));overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 15px;',
      'border-radius:14px;background:rgba(12,14,19,.95);border:1px solid rgba(201,154,74,.48);color:var(--ink);box-shadow:0 16px 40px rgba(0,0,0,.6);touch-action:pan-y}',
      '#cfDlg h3{margin:0 0 6px;font:600 15px/1.2 inherit;color:var(--bone)}',
      '#cfDlg .role{font-size:11px;color:var(--amber);margin:-3px 0 8px}',
      '#cfDlg p{margin:0 0 11px;font:400 13px/1.45 inherit;color:#d6d0c4}',
      '#cfDlg .row{display:flex;gap:8px;flex-wrap:wrap}',
      '#cfDlg button{flex:1;min-width:96px;min-height:38px;padding:8px 10px;border-radius:10px;border:1px solid rgba(201,154,74,.7);background:rgba(48,36,16,.88);color:var(--bone);font:600 12px/1.1 inherit;touch-action:manipulation}',
      '#cfDlg button.sec{background:rgba(28,30,36,.85);border-color:rgba(232,223,200,.22)}',
      '#cfDlg button.on{background:rgba(76,54,20,.95);border-color:rgba(240,196,106,.9)}',
      '#cfDlg .shop{margin:8px 0 10px;display:flex;flex-direction:column;gap:6px}',
      '#cfDlg .it{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:9px;background:rgba(255,255,255,.04);border:1px solid rgba(232,223,200,.12)}',
      '#cfDlg .it .n b{display:block;font:600 12px/1.2 inherit;color:var(--bone)}',
      '#cfDlg .it .n span{display:block;font:400 11px/1.25 inherit;color:#b8b2a6}',
      '#cfDlg .it button{flex:0 0 auto;min-width:66px;min-height:34px;padding:6px 9px}',
      '.cfnp{position:fixed;top:0;left:0;z-index:11;pointer-events:none;display:none;text-align:center;white-space:nowrap;text-shadow:0 1px 4px #000}',
      '.cfnp .mk{display:block;font:800 14px/1 inherit;color:#f0c46a;margin-bottom:1px}',
      '.cfnp .mk.prog{color:#a9a49a}.cfnp .mk.turn{color:#a8e070}.cfnp .mk.shop{color:#9fd0ff;font-size:10px;letter-spacing:.08em}',

      '.cfnp .nm{display:inline-block;padding:2px 7px;border-radius:999px;background:rgba(10,12,16,.76);border:1px solid rgba(232,223,200,.22);font:600 10px/1.2 inherit;color:var(--bone)}',
      '#cfEvBar{position:fixed;left:50%;top:calc(var(--sat,0px) + 54px);transform:translateX(-50%);z-index:20;display:none;pointer-events:none;',
      'min-width:210px;max-width:calc(100vw - 110px);padding:6px 12px;border-radius:12px;background:rgba(16,13,10,.9);border:1px solid rgba(240,176,78,.8);color:var(--bone);text-align:center;box-shadow:0 4px 16px rgba(0,0,0,.5)}',
      '#cfEvBar b{display:block;font:700 12px/1.2 inherit;color:#f5c56b;letter-spacing:.03em}',
      '#cfEvBar span{display:block;font:500 11px/1.3 inherit;color:#e5dfd2}',
    ].join('\n');
    document.head.appendChild(s);
  }
  const mk = (tag, id, parent) => { const e = document.createElement(tag); if (id) e.id = id; (parent || document.body).appendChild(e); return e; };
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  const btn = (label, fn, cls, dis) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    if (cls) b.className = cls;
    if (dis) b.disabled = true;
    b.addEventListener('pointerdown', stop);
    b.addEventListener('pointerup', (e) => { stop(e); if (!b.disabled) fn(); });
    b.addEventListener('click', (e) => e.stopPropagation());
    return b;
  };

  const act = mk('button', 'cfAct'); act.type = 'button';
  const dlg = mk('div', 'cfDlg');
  const evBar = mk('div', 'cfEvBar');
  for (const el of [dlg]) {
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend']) {
      el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    }
  }
  const wui = document.getElementById('wui') || document.body;
  const plates = {};
  const shownName = n => npcEntries.get(n.id)?.group.userData.bellornName || n.name;
  for (const n of Object.values(NPCS)) {
    const el = document.createElement('div');
    el.className = 'cfnp';
    el.innerHTML = '<span class="mk"></span><span class="nm"></span>';
    el.querySelector('.nm').textContent = n.name;
    wui.appendChild(el);
    plates[n.id] = el;
  }
  // Side quests live inside the existing Quest tracker (#rsq in #rsHud, road_stops.js), under the main quest content.
  const escHtml = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function sideHudHtml() {
    const active = Object.values(QUESTS).filter((q) => st.quests[q.id].status === 'active' || st.quests[q.id].status === 'ready');
    if (!active.length) return '';
    let h = '<h4>Side Quests</h4>';
    for (const q of active) {
      const ready = st.quests[q.id].status === 'ready';
      h += '<div><b style="color:#f0c46a">' + escHtml(q.title + (ready ? ' (Ready)' : '')) + '</b></div><div class="' + (ready ? 'done' : '') + '">' + escHtml(questProgressText(q.id)) + '</div>';
    }
    return h;
  }
  function refreshHud() {
    const rs = window.__game && window.__game.roadStops;
    if (rs && rs.refreshHud) rs.refreshHud();
  }
  {
    const rs = window.__game && window.__game.roadStops;
    if (rs && rs.setSideHud) rs.setSideHud(sideHudHtml);
  }

  function refreshEventBar() {
    const near = evStates.find((ev) => ev.status === 'active' && Math.hypot(player.x - ev.def.x, player.z - ev.def.z) <= ev.def.joinRadius);
    if (!near) { evBar.style.display = 'none'; return; }
    evBar.style.display = 'block';
    evBar.innerHTML = '<b></b><span></span>';
    evBar.querySelector('b').textContent = 'Event · ' + near.def.name;
    evBar.querySelector('span').textContent = 'Wave ' + (near.wave + 1) + '/' + near.def.waves.length + ' · ' + near.remaining + ' left';
  }

  // ---------- Dialogue & Trader Panels (movement-safe) ----------
  let panel = null; // npcId | null
  let panelMode = 'talk'; // talk | shop
  let shopTab = 'buy';
  let panelFrom = null;

  function closePanel() {
    panel = null; panelFrom = null;
    dlg.style.display = 'none';
  }

  // ---------- Side-quest compass tracking ----------
  // Accepting a side quest tracks its objective. Reaching the objective stops the arrow (nav_map hold) instead of handing
  // it to the main story. Once the side quest is ready to turn in, the arrow tracks back to the giver.
  function objectiveTarget(q) {
    const qs = st.quests[q.id];
    if (q.type === 'collect' && q.pickups) {
      const i = qs.collected.findIndex((c) => !c);
      const pt = q.pickups[i >= 0 ? i : 0];
      return { name: q.track ? q.track.name : q.title, x: pt.x, z: pt.z };
    }
    if (q.type === 'inspect_kill' && q.inspect && !qs.inspected) return { name: q.inspect.label, x: q.inspect.x, z: q.inspect.z };
    if (q.type === 'inspect_kill' && q.area) return { name: q.track ? q.track.name : q.title, x: q.area.x, z: q.area.z };
    if (q.type === 'visit_npc') { const t = NPCS[q.targetNpc]; return { name: t.name, x: t.x, z: t.z }; }
    return q.track ? { name: q.track.name, x: q.track.x, z: q.track.z } : null;
  }
  function sideTarget(qId) {
    const q = QUESTS[qId], qs = st.quests[qId];
    if (!q || !qs) return null;
    if (qs.status === 'ready') { const g = NPCS[q.giver]; return { name: g.name, x: g.x, z: g.z, side: qId, sidePhase: 'return' }; }
    if (qs.status !== 'active') return null;
    const t = objectiveTarget(q);
    return t ? { ...t, side: qId, sidePhase: 'go' } : null;
  }
  function trackSide(qId) {
    const t = sideTarget(qId);
    if (!t || !navMap || !navMap.setTrack) return false;
    navMap.setTrack(t);
    return true;
  }
  const sideTrackSeen = {};

  function syncSideTracking() {
    if (!navMap || !navMap.getState) return;
    const tr = navMap.getState().tracking;
    for (const q of Object.values(QUESTS)) {
      const status = st.quests[q.id].status, prev = sideTrackSeen[q.id];
      sideTrackSeen[q.id] = status;
      if (prev === undefined || prev === status) continue;
      if (status === 'ready' && prev === 'active') {
        // point back to the giver if this quest was tracked, was reached (hold), or nothing else / only the story is tracked
        if (!tr || tr.hold || tr.side === q.id || tr.story) trackSide(q.id);
      } else if (status === 'done') {
        if (tr && (tr.side === q.id || (tr.hold && tr.side === q.id)) && navMap.clearTrack) navMap.clearTrack();
      }
    }
  }
  function sideQuestList() {
    const out = [];
    for (const q of Object.values(QUESTS)) {
      const qs = st.quests[q.id];
      if (qs.status !== 'active' && qs.status !== 'ready') continue;
      const t = sideTarget(q.id);
      if (t) out.push({ name: q.title, x: t.x, z: t.z, side: q.id, sidePhase: t.sidePhase, ready: qs.status === 'ready' });
    }
    return out;
  }
  if (navMap && navMap.setSideQuestSource) navMap.setSideQuestSource(sideQuestList);

  function acceptQuest(qId) {

    const q = QUESTS[qId], qs = st.quests[qId];
    if (!q || !qs || qs.status !== 'new') return false;
    qs.status = 'active';
    save();
    syncQuestMarkers();
    if (ui && ui.toast) ui.toast('Accepted: ' + q.title);
    trackSide(q.id);
    refreshHud();
    closePanel();
    return true;
  }

  function turnInQuest(qId) {
    const q = QUESTS[qId], qs = st.quests[qId];
    if (!q || !qs || qs.status !== 'ready') return false;
    qs.status = 'done';
    save();
    syncQuestMarkers();
    rpg.addCoin(q.reward.coin);
    for (const it of q.reward.items || []) if (rpg.addItem) rpg.addItem(it.id, it.qty || 1);
    rpg.addXp(q.reward.xp);
    if (ui && ui.toast) ui.toast('Completed: ' + q.title + ' · +' + q.reward.xp + ' XP · +' + coinPlain(q.reward.coin));
    try { bus.emit('corrickFill:questDone', { id: qId }); } catch (e) {}
    refreshHud();
    openNpc(q.giver);
    return true;
  }

  function openShop(npcId) {
    const npc = NPCS[npcId];
    if (!npc || !npc.trader) return;
    panel = npcId; panelMode = 'shop';
    if (!panelFrom) panelFrom = { x: player.x, z: player.z };
    act.style.display = 'none';
    dlg.style.display = 'block'; dlg.innerHTML = '';
    const h = mk('h3', null, dlg); h.textContent = shownName(npc) + ' · ' + (npc.trade||'Trade');
    const rl = mk('div', null, dlg); rl.className = 'role'; rl.innerHTML = 'Your coin: ' + formatCoinHtml(rpg.getCopper());
    const tabs = mk('div', null, dlg); tabs.className = 'row';
    tabs.append(
      btn('Buy', () => { shopTab = 'buy'; openShop(npcId); }, shopTab === 'buy' ? 'on' : 'sec'),
      btn('Sell', () => { shopTab = 'sell'; openShop(npcId); }, shopTab === 'sell' ? 'on' : 'sec'),
    );
    const list = mk('div', null, dlg); list.className = 'shop';
    if (shopTab === 'buy') {
      for (const id of npc.stock || []) {
        const it = ITEMS[id]; if (!it) continue;
        const price = it.price || 10;
        const r = mk('div', null, list); r.className = 'it';
        const info = mk('div', null, r); info.className = 'n';
        info.innerHTML = '<b></b><span></span>';
        info.querySelector('b').textContent = it.name;
        info.querySelector('span').textContent = coinPlain(price) + (it.tip ? ' · ' + it.tip : '');
        const full = it.stackable && rpg.getCount(id)>=(it.maxStack||99);
        const can = !full && rpg.getCopper() >= price && !(it.kind === 'equipment' && rpg.owns(id));
        r.append(btn(full ? 'Full' : it.kind === 'equipment' && rpg.owns(id) ? 'Owned' : 'Buy', () => {
          if(it.stackable ? rpg.getCount(id)>=(it.maxStack||99) : rpg.owns(id))return;
          if (rpg.spendCoin && !rpg.spendCoin(price)) return;
          if (!rpg.spendCoin) rpg.addCoin(-price);
          rpg.addItem(id, 1);
          if (ui && ui.toast) ui.toast('Bought: ' + it.name);
          openShop(npcId);
        }, '', !can));
      }
    } else {
      const bag = (rpg.getInventory ? rpg.getInventory() : []).filter((b) => {
        const it = ITEMS[b.id];
        return !protectedItem(b.id) && it && it.kind !== 'quest' && !it.starter && (it.sell || Math.floor((it.price || 0) * 0.4)) > 0;
      });
      if (!bag.length) {
        const r = mk('div', null, list); r.className = 'it';
        r.innerHTML = '<div class="n"><b>Nothing to sell</b><span>Protected items stay in your bag.</span></div>';
      } else {
        for (const b of bag) {
          const it = ITEMS[b.id];
          const val = it.sell || Math.max(1, Math.floor((it.price || 0) * 0.4));
          const r = mk('div', null, list); r.className = 'it';
          const info = mk('div', null, r); info.className = 'n';
          info.innerHTML = '<b></b><span></span>';
          info.querySelector('b').textContent = it.name + (b.qty > 1 ? ' ×' + b.qty : '');
          info.querySelector('span').textContent = 'Sell for ' + coinPlain(val);
          r.append(btn('Sell 1', () => {
            if (!protectedItem(b.id) && rpg.removeItem(b.id, 1)) {
              rpg.addCoin(val);
              if (ui && ui.toast) ui.toast('Sold ' + it.name + ' · +' + coinPlain(val));
              openShop(npcId);
            }
          }));
        }
      }
    }
    const foot = mk('div', null, dlg); foot.className = 'row';
    foot.append(btn('Back', () => openNpc(npcId), 'sec'), btn('Close', closePanel, 'sec'));
  }

  const npcHandlers = new Map();
  function setNpcHandler(npcId, fn) {
    if (typeof fn === 'function') npcHandlers.set(npcId, fn);
    else npcHandlers.delete(npcId);
  }
  function markQuestActiveSilent(qId) {
    if (st.quests[qId] && st.quests[qId].status === 'new') {
      st.quests[qId].status = 'active';
      save(); syncQuestMarkers(); refreshHud();
    }
  }
  function markQuestDoneSilent(qId) {
    if (st.quests[qId]) {
      st.quests[qId].status = 'done';
      save(); syncQuestMarkers(); refreshHud();
    }
  }
  function openNpc(npcId) {
    if (npcHandlers.has(npcId)) { closePanel(); npcHandlers.get(npcId)(); return true; }
    const npc = NPCS[npcId];
    if (!npc) return false;
    // Check if speaking with this NPC completes a visit_npc quest (e.g. Farm Elder for town_farm_check)
    for (const q of Object.values(QUESTS)) {
      const qs = st.quests[q.id];
      if (q.type === 'visit_npc' && q.targetNpc === npcId && qs.status === 'active' && !qs.visited) {
        qs.visited = true;
        save();
        checkQuestReady(q.id);
      }
    }
    panel = npcId; panelMode = 'talk';
    panelFrom = { x: player.x, z: player.z };
    act.style.display = 'none';
    dlg.style.display = 'block'; dlg.innerHTML = '';
    const h = mk('h3', null, dlg); h.textContent = npc.name;
    const rl = mk('div', null, dlg); rl.className = 'role'; rl.textContent = npc.role;
    const p = mk('p', null, dlg);
    const row = mk('div', null, dlg); row.className = 'row';

    if (npc.questId) {
      const q = QUESTS[npc.questId], qs = st.quests[npc.questId];
      if (qs.status === 'new') {
        p.textContent = q.offer + ' (' + q.estMin + ' · Reward: ' + q.reward.xp + ' XP, ' + coinPlain(q.reward.coin) + ')';
        row.append(btn('Accept Quest', () => acceptQuest(q.id)));
      } else if (qs.status === 'active') {
        p.textContent = q.remind + ' (' + questProgressText(q.id) + ')';
        if (navMap && navMap.setTrack && q.track) {
          row.append(btn('Track on Compass', () => { trackSide(q.id); closePanel(); }, 'sec'));
        }
      } else if (qs.status === 'ready') {
        p.textContent = q.turnIn;
        row.append(btn('Turn In (' + q.reward.xp + ' XP)', () => turnInQuest(q.id)));
      } else {
        p.textContent = q.done;
      }
    } else {
      p.textContent = npc.greeting;
    }
    if(npcId==='barber'){
      // Finish the tap before replacing the dialogue. A synthesized click
      // after pointerup can otherwise land on the editor's Cancel button.
      const chair=mk('button',null,row);
      chair.type='button';chair.textContent='Change appearance';
      for(const k of ['pointerdown','pointerup'])chair.addEventListener(k,e=>e.stopPropagation());
      chair.addEventListener('click',e=>{stop(e);closePanel();player.visitBarber?.()});
    }
    if (npc.trader) row.append(btn('Trade', () => { shopTab = 'buy'; openShop(npcId); }));
    row.append(btn('Leave', closePanel, 'sec'));
    return true;
  }

  function npcMarker(npc) {
    if (npc.questId) {
      const s = st.quests[npc.questId].status;
      if (s === 'new') return { text: '!', cls: '' };
      if (s === 'ready') return { text: '?', cls: 'turn' };
      if (s === 'active') return { text: '!', cls: 'prog' };   // accepted, still in progress: gray !
    }
    // Also show a ? on target NPC of an active visit_npc quest
    for (const q of Object.values(QUESTS)) {
      if (q.type === 'visit_npc' && q.targetNpc === npc.id && st.quests[q.id].status === 'active' && !st.quests[q.id].visited) {
        return { text: '?', cls: 'turn' };
      }
    }
    if(npc.id==='barber')return {text:'BARBER',cls:'shop'};
    if (npc.trader) return { text: (npc.trade || 'Trader').toUpperCase(), cls: 'shop' };
    return { text: '·', cls: '' };
  }

  // ---------- Action button (Talk / Collect / Inspect / Custom) ----------
  const customInteractables = [];
  function registerInteractable(entry) {
    if (!entry || !entry.id) return false;
    const idx = customInteractables.findIndex((x) => x.id === entry.id);
    if (idx >= 0) customInteractables[idx] = entry;
    else customInteractables.push(entry);
    return true;
  }
  function unregisterInteractable(id) {
    const idx = customInteractables.findIndex((x) => x.id === id);
    if (idx >= 0) { customInteractables.splice(idx, 1); return true; }
    return false;
  }

  let targetAct = null; // { kind: 'npc'|'pickup'|'inspect'|'custom', id/node/entry, label }
  function triggerAction() {
    if (!targetAct) return;
    if (targetAct.kind === 'custom') {
      if (typeof targetAct.entry?.onTrigger === 'function') targetAct.entry.onTrigger();
      return;
    }
    if (targetAct.kind === 'npc') {
      const n=NPCS[targetAct.id];
      if(n.trade&&!n.questId&&!npcHandlers.has(n.id)&&n.id!=='market_factor'){ shopTab='buy'; openShop(n.id); }
      else openNpc(n.id);
      return;
    }
    if (targetAct.kind === 'pickup') {
      const p = targetAct.node, qs = st.quests[p.questId];
      if (!qs || qs.status !== 'active' || qs.collected[p.idx]) return;
      qs.collected[p.idx] = 1;
      save();
      syncQuestMarkers();
      const got = qs.collected.reduce((a, b) => a + b, 0);
      if (!checkQuestReady(p.questId) && ui && ui.toast) {
        ui.toast(p.label + ' ' + got + '/' + QUESTS[p.questId].need);
      }
      refreshHud();
      return;
    }
    if (targetAct.kind === 'inspect') {
      const n = targetAct.node, qs = st.quests[n.questId];
      if (!qs || qs.status !== 'active' || qs.inspected) return;
      qs.inspected = true;
      save();
      syncQuestMarkers();
      if (!checkQuestReady(n.questId) && ui && ui.toast) {
        ui.toast('Inspected: ' + n.label);
      }
      refreshHud();
    }
  }
  act.addEventListener('pointerdown', stop);
  act.addEventListener('pointerup', (e) => { stop(e); triggerAction(); });
  act.addEventListener('click', (e) => e.stopPropagation());

  function otherDialogOpen() {
    const svDlg = document.getElementById('svDlg');
    const rsDlg = document.getElementById('rsDlg');
    const mainDlg = document.getElementById('dlg');
    return (svDlg && svDlg.style.display === 'block') || (rsDlg && rsDlg.style.display === 'block') || (mainDlg && mainDlg.classList.contains('on'));
  }
  function otherActionVisible() {
    const svAct = document.getElementById('svAct');
    const rsAct = document.getElementById('rsAct');
    return (svAct && svAct.style.display === 'block') || (rsAct && rsAct.style.display === 'block');
  }
  function mapIsOpen() {
    const nm = document.getElementById('nmMap');
    return Boolean(nm && nm.classList.contains('on'));
  }

  // ---------- Frame update ----------
  const sc = { x: 0, y: 0, vis: false };
  syncQuestMarkers();
  refreshHud();

  function update(dt, time = 0) {
    locals.update(time,player.x,player.z,panel);
    syncSideTracking();
    // Movement-safe auto-close when player walks > 7 m away
    if (panel && panelFrom && (!player.alive || Math.hypot(player.x - panelFrom.x, player.z - panelFrom.z) > 7)) {
      closePanel();
    }

    sites.update(time,player.x,player.z);
    for(const p of pickupNodes){
      p.mesh.visible=p.active && (p.x-player.x)**2+(p.z-player.z)**2<45**2;
      if(!p.mesh.visible)continue;
      const marker=p.mesh.children[0];
      marker.rotation.y=-camera.yaw;
      marker.position.y=(p.questId==='farm_grain' ? .99 : .81)+.066*Math.sin(time*3);
    }

    // Update shared open-world events
    for (const ev of evStates) {
      const d = Math.hypot(player.x - ev.def.x, player.z - ev.def.z);
      if (ev.cleanupT > 0) {
        ev.cleanupT -= dt;
        if (ev.cleanupT <= 0) {
          for (const id of ev.cleanupIds) owCombat.removeDynamicEnemy(id);
          ev.cleanupIds = [];
        }
      }
      if (ev.status === 'cooldown') {
        ev.cdLeft -= dt;
        if (ev.cdLeft <= 0) { ev.status = 'idle'; ev.cdLeft = 0; }
      } else if (ev.status === 'idle') {
        if (player.alive && d <= ev.def.triggerRadius) {
          startEvent(ev.def.id);
        }
      } else if (ev.status === 'active') {
        if (d <= ev.def.joinRadius) { ev.joined = true; ev.awayT = 0; }
        else {
          let anyoneNear = false;
          if (mp && mp.remotes) {
            for (const r of mp.remotes.values()) {
              if (r.have && Math.hypot(r.x - ev.def.x, r.z - ev.def.z) <= ev.def.joinRadius + 20) { anyoneNear = true; break; }
            }
          }
          if (!anyoneNear) {
            ev.awayT += dt;
            if (ev.awayT > 22) resetEvent(ev);
          } else ev.awayT = 0;
        }
      }
    }
    refreshEventBar();

    // Find nearest interactable (custom quest interactables, pickup, inspect, or NPC)
    const blocked = !!panel || otherDialogOpen() || mapIsOpen() || !player.alive || Boolean(player.locked);
    let best = null, bestD = Infinity;
    if (!blocked && !otherActionVisible()) {
      for (const ci of customInteractables) {
        if (typeof ci.isActive === 'function' && !ci.isActive()) continue;
        const pos = typeof ci.getPosition === 'function' ? ci.getPosition() : ci;
        const d = Math.hypot((pos.x || 0) - player.x, (pos.z || 0) - player.z);
        const rad = typeof ci.radius === 'function' ? ci.radius() : (ci.radius || 4.0);
        if (d < rad && d < bestD) {
          bestD = d;
          const label = typeof ci.getLabel === 'function' ? ci.getLabel() : (ci.label || 'Interact');
          best = { kind: 'custom', entry: ci, label };
        }
      }
      for (const p of pickupNodes) {
        if (!p.mesh.visible) continue;
        const d = Math.hypot(p.x - player.x, p.z - player.z);
        if (d < 3.8 && d < bestD) { bestD = d; best = { kind: 'pickup', node: p, label: 'Collect · ' + p.label }; }
      }
      for (const n of inspectNodes) {
        if (!n.mesh.visible) continue;
        const d = Math.hypot(n.x - player.x, n.z - player.z);
        if (d < n.radius && d < bestD) { bestD = d; best = { kind: 'inspect', node: n, label: 'Inspect · ' + n.label }; }
      }
      for (const n of Object.values(NPCS)) {
        const d = Math.hypot(n.x - player.x, n.z - player.z);
        if (d < 4.4 && d < bestD) { bestD = d; best = { kind: 'npc', id: n.id, label: (n.trade&&!n.questId&&!npcHandlers.has(n.id)&&n.id!=='market_factor' ? 'Trade · ' : 'Talk · ') + shownName(n) }; }
      }
    }
    targetAct = best;
    if (best) {
      if (act.dataset.l !== best.label) { act.dataset.l = best.label; act.textContent = best.label; }
      act.style.display = 'block';
    } else act.style.display = 'none';

    // Update NPC floating nameplates
    for (const n of Object.values(NPCS)) {
      const el = plates[n.id];
      const d = Math.hypot(n.x - player.x, n.z - player.z);
      if (d > (n.trader ? 33 : 23) || blocked) { el.style.display = 'none'; continue; }
      camera.worldToScreen(n.x, gy(n.x, n.z) + 2.1, n.z, sc);
      if (!sc.vis) { el.style.display = 'none'; continue; }
      if (n.id === 'market_factor') {
        const nm = el.querySelector('.nm');
        if (nm.textContent !== shownName(n)) nm.textContent = shownName(n);
      }
      const mkInfo = npcMarker(n);
      if(n.trader&&mkInfo.cls!=='shop')mkInfo.text+=' · '+(n.trade||'Trade').toUpperCase();
      const mkEl = el.querySelector('.mk');
      if (mkEl.textContent !== mkInfo.text) mkEl.textContent = mkInfo.text;
      mkEl.className = 'mk' + (mkInfo.cls ? ' ' + mkInfo.cls : '');
      el.style.display = 'block';
      el.style.opacity = String(Math.min(1, (38 - d) / 6 + 0.15));
      const hw = el.offsetWidth / 2 + 6;
      const cx = Math.max(hw, Math.min(innerWidth - hw, sc.x));
      el.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + sc.y.toFixed(1) + 'px,0) translate(-50%,-100%)';
    }
  }

  return {
    update,
    blocks: BLOCKS,
    npcs: NPCS,
    quests: QUESTS,
    events: EVENTS,
    openNpc,
    openShop: (npcId) => { shopTab = 'buy'; return openShop(npcId); },
    setNpcHandler,
    registerInteractable,
    unregisterInteractable,
    getNpcGroup: (npcId) => npcEntries.get(npcId)?.group || null,
    markQuestActiveSilent,
    markQuestDoneSilent,
    closePanel,
    acceptQuest,
    turnInQuest,
    onBossKilled,
    isQuestDone,
    startEvent,
    resetEvent: (id) => { const ev = evStates.find((x) => x.def.id === id); if (ev) resetEvent(ev); },
    triggerAction,
    state: () => ({
      quests: JSON.parse(JSON.stringify(st.quests)),
      events: evStates.map((e) => ({ id: e.def.id, status: e.status, wave: e.wave, remaining: e.remaining, enemyIds: e.enemyIds.slice() })),
      panel,
      blockCount: BLOCKS.length,
      npcCount: Object.keys(NPCS).length,
    }),
    reset() {
      st = freshState(); for (const k of Object.keys(sideTrackSeen)) delete sideTrackSeen[k]; save(); syncQuestMarkers(); refreshHud();
      for (const ev of evStates) resetEvent(ev);
    },
  };
}
