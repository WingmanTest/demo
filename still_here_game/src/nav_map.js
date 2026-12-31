import {NPCS} from 'sh/corrick_fill';
import {entrances,caveAt,caves,ledge} from './caveRoutes.js?v=32';
import { sites, mouth } from './westmarch.js?v=31';
import { bearing, condition } from './partyGuide.js?v=3stand';
import {atlas,regionAt} from './atlas20.js?v=2';
import {STOPS} from 'sh/road_stops';
// Still Here: top-left town compass arrow + zoomable travel map (open world only).
// Self-contained in nav_map.js so Astra's Phase 20 HUD can reskin it later without touching ui.js or the prologue.
//
// Top-left button (replaces the placeholder portrait circle in the open world only):
//   - not tracking: 3D arrow points to the nearby town (within NEAR_TOWN_RADIUS); 2+ nearby towns -> largest first (tie: nearest);
//     no nearby town -> small map icon instead.
//   - tracking: always the 3D arrow, bright green, pointing at the tracked destination, with a distance badge.
//   - tracking ends automatically within ARRIVE_RADIUS (40 m) of the destination.
// Tap the button -> map centred on the player, default regional view, zoom steps, pan + recenter, tap to select, Track / Clear Track.
import { ZONES, WORLD_BOUNDS, SEALED_PASSES, EDGE_INSET, sealedAt, zoneAt } from 'sh/openworld_data';

export const NEAR_TOWN_RADIUS = 500;   // m: a town within this distance counts as "near"
export const ARRIVE_RADIUS = 40;      // m: tracking switches off within this distance of the destination
export const ZOOM_SPANS = [200, 600, 1500, 0];   // metres across the map's shorter side; 0 = full world
export const ZOOM_LABELS = ['200 m view', '600 m view', '1500 m view', 'Full world'];

// Towns / settlements from the approved Rev 4 layout, placed at their real POI coordinates in openworld_data.js.
// tier: 5 capital/city, 4 hub town, 3 settlement, 2 camp/outpost. Larger tier wins when two towns are near.
function poi(name) {
  for (const z of ZONES) for (const p of z.pois) if (p.name === name) return p;
  return null;
}
// Only applied when loading a previously tracked, non-party destination.
const legacyNames = {
  "Pye’s Bend": "Aulder’s Crook",
  "Quest-giver homestead": "Aulder House",
  "Homestead yard": "Aulder Yard",
  "Pear Garth": "Aulder Yard",
  "Trail downhill": "South Trail",
  "Lower Ruts": "South Trail",
  "Carrier cairn": "First Rest",
  "Lichen-lit guide post": "Ashpost",
  "Pocket A": "Hollow Gap",
  "Ewe Gap": "Hollow Gap",
  "Pocket B": "Briar Steps",
  "Nettle Steps": "Briar Steps",
  "Enemy house": "Ruin House",
  "old house": "Ruin House",
  "Nettle House": "Ruin House",
  "Pocket C": "Iron Gate",
  "Latchgate": "Iron Gate",
  "West spur": "West Spur",
  "Drover’s Thumb": "West Spur",
  "East spur": "East Spur",
  "Crooked Finger": "East Spur",
  "West pass wall": "Fold Wall",
  "East pass wall": "High Pens",
  "Arena lip": "Listening Edge",
  "Distant Waiting": "Far Manyfold",
  "Vessmoor Hearth & Southern Vessmoor": "Southern Orlain",
  "Vessmoor Bog-Beds & Colony Garrison": "Dessel Fens",
  "The Burned Capital": "Talaver in Ruin",
  "Hobble & The North Pass": "Kirin Pass",
  "The Outer Hush & Outstare": "Uthral",
  "Melt-Tunnels & Outer Vaelmyr": "Eaves of Iskavel",
  "The Salt Pass": "Morkar",
  "Ruined Ostrand & The Sealed Works": "Vereu and the Shut Forges",
  "Cullow & The Sea-Cliffs": "Cliffs of Arroch",
  "The Vessmoor Under Siege": "Orlain Besieged",
  "The Ice-Break Road & Melting Hush": "Uthral in Thaw",
  "The Drowned Halls of Vaelmyr": "Iskavel Below",
  "Ulgrath Mountain Pass": "Kaross Gate",
  "The Sea Road": "Road of Sails",
  "Vessmoor Hearth": "Bellorn",
  "Grain Terraces": "Southfields",
  "Loafstrips": "Southfields",
  "Stone Ring Overlook": "Ord Circle",
  "Cairn Hollow": "Ithval",
  "Brazen Marker": "Brass Hand",
  "Sodden Flats": "Leth Mere",
  "Broken Manor": "Veyren Hall",
  "Hearth Terrace": "Last Acre",
  "Half-Mile Causeway": "Long Trestle",
  "Vessmoor Bog-Beds": "Dessel Fens",
  "Silt-Cradle": "Orris Cradle",
  "The Bog-Bed Raid": "Raid at Reed Landing",
  "Old Colony Garrison": "Fort Arven",
  "Brass Cistern": "Bronze Throat",
  "Reed-Lantern Spit": "Wick Point",
  "Ash-Market": "Scales Court",
  "Cinder-Steps": "Steps of Appeal",
  "Charred Aqueduct": "Ninewell Arch",
  "Turn-Back Cairn": "Pardon Stone",
  "Soot-Garden": "Ashen Court",
  "Royal Pear Garth": "Ashen Court",
  "Kiln-Cellars": "Underkilns",
  "Black-Spire Watch": "Widow’s Watch",
  "Hobble Camp": "Kirin",
  "North Pass Gate": "Kirin Toll",
  "Granite Steps": "Ox Stair",
  "The Waiting Threshold": "Manyfold Gate",
  "Summit Cairn": "Porters’ Rest",
  "Outstare Ridge": "Far Brow",
  "Glacier Shelf": "Blue Table",
  "Frozen Choir": "Singing Teeth",
  "Rime-Steps": "Glass Stair",
  "Hush Watch": "Wind Seat",
  "Melt-Tunnel Mouth": "Water Door",
  "Marble Causeway": "White Mile",
  "Outer Vaelmyr Spire": "West Crown",
  "Shattered Rotunda": "Court of Arcs",
  "Salt-Cut Approach": "Salt Pens",
  "Limestone Narrows": "Chalk Throat",
  "Sheer Overlook": "Drovers’ Leap",
  "Ostrand Verdigris Dome": "Green Bell of Vereu",
  "The Sealed Works": "Shut Forges",
  "Tide-Steps": "Ebb Stair",
  "Harbor Basilica": "Hall of Oars",
  "Cullow Headland": "Arroch Horn",
  "Sea-Stack Overlook": "Three Widows",
  "Cliffside Ledges": "Gull Walk",
  "Siege Bastion": "Bellward",
  "Signal Pyre": "Red Summons",
  "Breach Steps": "Splinter Stair",
  "Ice-Break Mouth": "Calving Gate",
  "Glacial Narrows": "Uthral Narrows",
  "Thaw Cairn": "Weeping Mile",
  "Vaelmyr Colonnade": "Black Mile",
  "The Crown Spire": "Blackwater Cathedral",
  "The Empty Throne Dais": "Aldaroth’s Seat",
  "Othren’s Seat": "Aldaroth’s Seat",
  "Corrick": "Bellorn",
  "Vessmoor": "Orlain",
  "Southern Vessmoor": "Southern Orlain",
  "Pine-Hush Hollow": "Ithval",
  "Old Threshing Floor": "Ord Circle",
  "Salt-Post": "Brass Hand",
  "Peat-Rack Cut": "Leth Mere",
  "Marrow-Sill": "Last Acre",
  "Marrow-Sill Crossing": "Last Acre",
  "The Farmlands": "Southfields",
  "The Ruined Estate": "Veyren Hall",
  "Burned Capital": "Talaver",
  "Hobble": "Kirin",
  "The Hush": "Uthral",
  "Ostrand": "Vereu",
  "Ruined Ostrand": "Vereu",
  "Cullow": "Arroch",
  "Vaelmyr": "Iskavel",
  "Ulgrath": "Kaross",
  "Open World": "Aderren",
  "Homesteader": "Edren Aulder",
  "Otis Pye": "Edren Aulder",
  "Dog in the basket": "Moss",
  "Mabry Tull": "Merren Sedge",
  "Rusk": "Tovin Rill",
  "Nesta Quill": "Dessa Orrel",
  "Stall Keeper": "Nelyra",
  "Aunt Nel": "Nelyra",
  "Besset Hurn": "Hessa Dorn",
  "Farm Elder": "Tamyr",
  "Tam Brindle": "Tamyr",
  "Field Hand": "Sella",
  "Sella Brindle": "Sella",
  "Farm Peddler": "Jorath",
  "Jory Kett": "Jorath",
  "Overlook Scout": "Linn Ord",
  "Roadside Guard": "Garran Rook",
  "Estate Scout": "Arlen Veyren",
  "Wagon Guard": "Dovar",
  "Dobb Rill": "Dovar",
  "Town Mill Hand": "Otta",
  "Otta March": "Otta",
  "Town Smith": "Osgar Senn",
  "Town Watchman": "Ral Kest",
  "Stirred pilgrim": "Waylost Pilgrim",
  "The Crowned Corpse": "Morveth, Ashbound Herald",
  "Morveth, King Beneath": "Morveth, Ashbound Herald",
  "Pulled Hound": "Tracehound",
  "Moor Stray": "Fell Cur",
  "Brush Prowler": "Thorn Prowler",
  "Silt Hound": "Dredgehound",
  "Mire Stalker": "Reed Lurker",
  "Cullane Grist": "Hadran Voss, the Whistler",
  "Darragh Pell": "Berric Pell, Warden of the Sluice",
  "Berric Pell, Last Miller of Ninewheel": "Berric Pell, Warden of the Sluice",
  "Grist’s Dominion crown": "Voss’s Bidding Iron",
  "Gorseback": "Dromm, Breaker of Furrows",
  "Siltjaw": "Gorrach, Maw of the Sluice",
  "Gorrach, Mouth of the Millrace": "Gorrach, Maw of the Sluice",
  "Cragstalker": "Sivren, Mirror of the Falls",
  "Sivren, Singer in Glass": "Sivren, Mirror of the Falls",
  "Skarn": "Bram Vard, Voice of Iron",
  "Veyl": "Iven Vard, Blade of the Far Bank",
  "Iven Vard, Keeper of the Far Bank": "Iven Vard, Blade of the Far Bank",
  "Ashmane": "Ravel, Red in the Heather",
  "Barrowhand": "Caldran, Knight of the Spade",
  "Giltback": "Nim, Thief of Little Suns",
  "Bracken Rise duo": "Brothers Vard",
  "Southwest Overlook": "Burr Seat",
  "Millrun Approach": "Sluice Road",
  "Mill Lane": "Sluice Road",
  "Northwest Falls": "Oren’s Veil",
  "Bracken Rise": "Briar Hill",
  "Millrun": "Sluicegate",
  "Ninewheel": "Sluicegate",
  "A \"Killed\" Dog": "When Moss Lay Sleeping",
  "Curtain-Herb": "Five Sprigs for the Dead",
  "Dropped Spools": "Four Turns of Wire",
  "Racks Without Cutters": "Six Went Down",
  "Grist at Cairn Hollow": "Whistle Across the Mere",
  "Hearth Terrace Crossing": "Beyond Last Acre",
  "Causeway Watch": "A Letter in the Rain",
  "Into the Bog-Beds": "East to Fort Arven",
  "The road to Corrick": "Road to Bellorn",
  "Clear the Farm Pack": "Teeth at the Fence",
  "Gather Lost Grain Sacks": "Lost Provisions",
  "A Loaf Short": "Lost Provisions",
  "Inspect the High Stone": "What Linn Saw",
  "Scout the Cave Entrance": "Under Veyren Hall",
  "Check the East Farm": "Silence on the East Road",
  "Why the Cart Is Late": "Silence on the East Road",
  "Salvage from Broken Manor": "Iron for Osgar",
  "Patrol the North Moor Road": "No Word from Ral",
  "Darragh Pell at Millrun": "Warden of the Sluice",
  "One Last Turn at Ninewheel": "Warden of the Sluice",
  "Defend the Roadside Stop": "Stand at Brass Hand",
  "Defend the Supply Camp": "Stand at Stoneway Halt",
  "A Wheel in the Mud": "Stand at Stoneway Halt",
  "Clear the Sodden Flats Waves": "Stirring at Leth Mere",
  "Movement on the Racks": "Stirring at Leth Mere",
  "Hold the South Road": "Ambush on South Road",
  "Ambush on Crook Road": "Ambush on South Road",
  "Clear the Ridge Overlook": "Strife on the Ridge",
  "Hold the Falls Clearing": "Hold Oren’s Veil",
  "Family’s satchel": "Aulder’s Satchel",
  "Fen-Rime": "Widow’s Mint",
  "Binding wire": "Vereu Wire",
  "Tally-stick": "Sixfold Ward Chain",
  "Six-Notch Tally": "Sixfold Ward Chain",
  "Torn garrison strip": "Reed Guard Colours",
  "VESSMOOR WATCH": "ORLAIN WARD",
  "Farm Pack": "Fence Pack",
  "Lost Grain Sack": "Outer March Grain Sack",
  "Brindle Grain Sack": "Outer March Grain Sack",
  "High Stone Overlook": "Ord Circle",
  "High Stone Steps": "Ord’s Stair",
  "Cave Entrance": "Cellar Mouth",
  "Farm Hamlet": "Outer March",
  "Barley End": "Outer March",
  "Broken Manor Iron": "Veyren Iron",
  "Ruined Estate Iron": "Veyren Iron",
  "North Watchtower": "Ral’s Tower",
  "Darragh Pell · Millrun": "Pell · Sluicegate",
  "Pell · Ninewheel": "Pell · Sluicegate",
  "Ironbloom Shrine": "Smith’s Vow",
  "Windward Cairn": "Running Stone",
  "Mossheart Stone": "Green Heart",
  "Gilded Waystone": "Wayfarer’s Cairn",
  "Beggar’s Bell": "Wayfarer’s Cairn",
  "Millrun Trail Camp": "Sluicegate Fire",
  "Ninewheel Fire": "Sluicegate Fire",
  "Overlook Watchfire": "Ord’s Watchfire",
  "Falls Ridge Camp": "Veil Camp",
  "Ironbloom Fury": "Smith’s Wrath",
  "Gale Stride": "Wind at Heel",
  "Mossheart Vigor": "Green Vigour",
  "Wayfarer Fortune": "Wayfarer’s Fortune",
  "Beggar’s Luck": "Wayfarer’s Fortune",
  "Hearth Warmth": "A Place by the Fire",
  "Stone Ring Ledge": "Ord’s Shelf",
  "Cairn Hollow Bend": "Ithval Bend",
  "Brazen Marker Wall": "Brass Hand Wall",
  "Sodden Flats Rise": "Leth Bank",
  "Grain Terrace Hedge": "Southfields Hedge",
  "Bakers’ Hedge": "Southfields Hedge",
  "Broken Manor West Ruin": "Veyren West Wing",
  "the southern road": "South Road",
  "Crook Road": "South Road",
  "the road by Mabry Tull": "Watch Road",
  "Sedge Lane": "Watch Road",
  "the road by Rusk's cart": "Stoneway",
  "Cart Ruts": "Stoneway",
  "the road south of Vessmoor Hearth": "Bellorn Approach",
  "the east farm hamlet": "Outer March",
  "the overlook camp": "Ord’s Camp",
  "the roadside watch stop": "Brass Hand",
  "the mid-route camp": "Stoneway Halt",
  "Wheelwright’s Halt": "Stoneway Halt",
  "Hearth Terrace verge": "Acre Verge",
  "Portal": "Foldway",
  "Garrison Dispatch": "Letter from Fort Arven",
  "Fen-Rime Bundle": "Widow’s Mint Bundle",
  "Binding Wire Spool": "Vereu Wire Spool"
};
export function restoredDestination(name) {
  const [base] = name.split(' (');
  const key = Object.hasOwn(legacyNames, name) ? name : base;
  return Object.hasOwn(legacyNames, key) ? legacyNames[key] + name.slice(key.length) : name;
}
const TOWN_DEFS = [
  { name: 'Bellorn', poi: 'Bellorn', tier: 4, kind: 'Hub town' },
  { name: 'Fort Arven', poi: 'Fort Arven', tier: 3, kind: 'Garrison' },
  { name: 'Talaver', poi: 'Scales Court', tier: 5, kind: 'Ruined capital' },
  { name: 'Kirin', poi: 'Kirin', tier: 2, kind: 'Settlement' },
  { name: 'Vereu', poi: 'Green Bell of Vereu', tier: 4, kind: 'Ruined city' },
  { name: 'Arroch', poi: 'Arroch Horn', tier: 3, kind: 'Cliff settlement' },
];
export const TOWNS = TOWN_DEFS.flatMap(t=>{
  const p=poi(t.poi);
  return p?[{...t,x:p.x,z:p.z,zone:zoneAt(p.x,p.z).id,type:'town'}]:[];
});

// The directory uses the same coordinates as interaction and the cave transitions.
const PORTALS=caves.map(c=>({...c.portal,type:'cave',detail:'Lv '+c.levels.join('–'),landing:ledge(c)}));
const SHOPS=Object.values(NPCS).filter(n=>n.trader||n.id==='barber')
  .map(n=>({name:n.name,x:n.x,z:n.z,type:'shop',detail:n.trade||(n.id==='barber'?'Barber':n.role.split(' · ')[0])}))
  .concat({...STOPS.rusk,type:'shop',detail:'Road wagon'});
const samePlace=(a,b)=>a.x===b.x&&a.z===b.z;
const portalAt=t=>PORTALS.find(c=>samePlace(c,t));

// Selectable travel areas: every zone POI that is not itself a town, plus the two Corrick south road stops.
const TOWN_POIS = new Set(TOWN_DEFS.map((t) => t.poi));
export const AREAS = [...entrances,...sites.filter(s=>s!==mouth)].map(s=>({...s,zone:s.zone||'Z1',type:'area'}));
for (const z of ZONES) for (const p of z.pois) if (!TOWN_POIS.has(p.name)) AREAS.push({ name: p.name, x: p.x, z: p.z, zone: z.id, type: 'area' });
for(const [list,type] of [[SEALED_PASSES,'sealed'],[Object.values(STOPS),'stop']]){
  for(const {name,x,z} of list)AREAS.push({name,x,z,zone:zoneAt(x,z).id,type});
}

// Long-distance travel links, distinct from the paths painted onto terrain.
// Resolve every endpoint from its world marker, including the ends of passes.
function link(...names){
  const path=names.map(name=>{
    const marker=poi(name)||SEALED_PASSES.find(p=>p.name===name);
    if(marker)return [marker.x,marker.z];
    const [id,end]=name.split('/');
    const pass=ZONES.find(q=>q.id===id)?.passCorridor;
    return pass?[pass.x,pass[end]]:null;
  });
  return path.every(Boolean)?path:[];
}
export const ROUTES=[
  link('Bellorn','Long Trestle','Dessel Fens','Fort Arven'),
  link('Bellorn','Scales Court','Z4/zStart','Z4/zEnd','Far Brow','Water Door','West Crown'),
  link('Fort Arven','Z7/zStart','Z7/zEnd','Green Bell of Vereu','Hall of Oars','Arroch Horn'),
  link('Z11/zStart','Z11/zEnd','Black Mile','Blackwater Cathedral','Aldaroth’s Seat'),
  link('Bellorn','Kaross Gate'),link('Arroch Horn','Road of Sails')
].filter(path=>path.length);

const dist2 = (ax, az, bx, bz) => {
  const a=caveAt(ax,az),b=caveAt(bx,bz);
  if(a!==b){
    if(a){ax=a.portal.x;az=a.portal.z;}
    else {bx=b.portal.x;bz=b.portal.z;}
  }
  return Math.hypot(ax-bx,az-bz);
};
const SAVE_KEY = 'sh_nav_track_v1';

export function pickNearbyTown(x, z, radius = NEAR_TOWN_RADIUS) {
  const near = TOWNS.map((t) => ({ ...t, dist: dist2(x, z, t.x, t.z) })).filter((t) => t.dist <= radius);
  near.sort((a, b) => (b.tier - a.tier) || (a.dist - b.dist));
  return { town: near[0] || null, candidates: near };
}

export function createNavMap({ player, camera, ui, west=null }) {
  // ---------- DOM ----------
  const css = document.createElement('style');
  css.textContent = [
    '#tl.nmOn #portrait{display:none}',
    '#nmBtn{pointer-events:auto;position:relative;flex:none;width:48px;height:48px;border-radius:50%;padding:0;border:2px solid var(--amber);background:radial-gradient(circle at 40% 32%,#2b2d35,#0d0e12 75%);box-shadow:0 2px 6px #000,inset 0 1px 0 rgba(255,255,255,.08);display:flex;align-items:center;justify-content:center;touch-action:manipulation;cursor:pointer;transition:border-color .25s,box-shadow .25s}',
    '#nmBtn.track{border-color:#4ade80;box-shadow:0 0 12px rgba(74,222,128,.55),0 2px 6px #000,inset 0 0 8px rgba(74,222,128,.18)}',
    '#nmBtn canvas{width:40px;height:40px;display:block}',
    '#nmBtn .nmMapIco{width:26px;height:26px;display:none}',
    '#nmBtn.map canvas{display:none}#nmBtn.map .nmMapIco{display:block}',
    '#nmDist{position:absolute;left:50%;top:47px;transform:translateX(-50%);display:none;padding:1px 6px;border-radius:7px;background:rgba(6,20,12,.85);border:1px solid rgba(74,222,128,.7);color:#86efac;font:700 9px/12px inherit;letter-spacing:.04em;white-space:nowrap;text-shadow:0 1px 2px #000}',
    '#nmBtn.track #nmDist{display:block}',
    'body.nmWorld #rsHud{top:calc(var(--sat) + 84px)!important}',
    '#nmMap{position:fixed;inset:0;z-index:34;display:none;background:rgba(4,5,8,.72);touch-action:none}',
    '#nmMap.on{display:flex;flex-direction:column;padding:calc(var(--sat) + 8px) 8px calc(var(--sab) + 8px)}',
    '#nmMap .hd{display:flex;align-items:center;gap:8px;padding:2px 4px 8px}',
    '#nmMap .hd h3{margin:0;flex:1;font-size:13px;letter-spacing:.18em;text-transform:uppercase;color:var(--amber);font-weight:600}',
    '#nmMap .hd .zl{font-size:11px;color:var(--bone);letter-spacing:.06em}',
    '#nmMap .x{width:38px;height:38px;border-radius:50%;border:1px solid rgba(201,154,74,.7);background:rgba(20,16,11,.9);color:var(--bone);font-size:20px;line-height:1;touch-action:manipulation}',
    '#nmMap .wrap{position:relative;flex:1;min-height:0;border-radius:12px;overflow:hidden;border:1px solid rgba(201,154,74,.55);box-shadow:0 6px 24px #000}',
    '#nmMap canvas.mc{display:block;width:100%;height:100%;touch-action:none}',
    '#nmMap .zc{position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:6px}',
    '#nmMap .zc button{width:42px;height:42px;border-radius:50%;border:1px solid rgba(201,154,74,.75);background:rgba(12,12,16,.85);color:var(--bone);font-size:22px;line-height:1;touch-action:manipulation;box-shadow:0 2px 8px #000}',
    '#nmMap .zc button.rc{font-size:16px}',
    '#nmMap .zc button:disabled{opacity:.35}',
    '#nmMap .north{position:absolute;left:10px;top:8px;font-size:11px;color:var(--bone);letter-spacing:.1em;text-shadow:0 1px 2px #000;pointer-events:none}',
    '#nmMap .ft{padding:8px 2px 0}',
    '#nmMap .sel{min-height:34px;padding:6px 10px;border-radius:10px;background:rgba(12,13,18,.9);border:1px solid rgba(201,154,74,.4);font-size:12px;color:var(--bone);display:flex;align-items:center;gap:8px}',
    '#nmMap .sel .d{margin-left:auto;color:#f0c46a;white-space:nowrap}',
    '#nmMap .sel small{color:var(--dim);font-size:10px}',
    '#nmMap .btns{display:flex;gap:8px;margin-top:8px}',
    '#nmMap .btns button{flex:1;min-height:42px;border-radius:12px;border:1px solid rgba(201,154,74,.7);background:rgba(28,24,16,.92);color:var(--bone);font:600 13px/1 inherit;letter-spacing:.06em;touch-action:manipulation}',
    '#nmMap .btns button.go{border-color:#4ade80;background:rgba(20,60,36,.92);color:#bbf7d0}',
    '#nmMap .btns button:disabled{opacity:.4}',
    '#nmMap .chips{display:flex;flex-wrap:wrap;gap:6px;max-height:78px;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;margin-top:8px;padding-bottom:2px;touch-action:pan-y}',
    '#nmMap .chips button{flex:none;min-height:32px;padding:5px 10px;border-radius:10px;border:1px solid rgba(201,154,74,.4);background:rgba(28,30,38,.85);color:var(--ink);font-size:11px;text-align:left;touch-action:manipulation}',
    '#nmMap .chips button b{display:block;color:var(--bone);font-weight:600}',
    '#nmMap .chips button span{font-size:9.5px;color:var(--dim)}',
    '#nmMap .chips button.town{border-color:rgba(240,196,106,.75)}',
    '#nmMap .chips button.side{border-color:rgba(168,224,112,.7)}',
    '#nmMap .chips button.party{border-color:#4cc9ff;background:rgba(16,50,80,.85)}#nmMap .chips button.party b{color:#bfeeff}',
    '#nmMap .browsers{display:grid;grid-template-columns:repeat(4,1fr);margin:6px 0 4px;border-block:1px solid #92754b66}',
    '#nmMap .browsers button{height:37px;font:14px Georgia;color:#c3c0bc;background:none;border:none;touch-action:manipulation;padding:0}',
    '#nmMap .browsers button[aria-pressed=true]{color:#f3d89e;background:linear-gradient(transparent,#af80412b);box-shadow:inset 0 -2px #d2a663}',
    '#nmMap .ft .chips{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;max-height:min(142px,20dvh);touch-action:pan-y;overscroll-behavior:contain}',
    '#nmMap .ft .chips button{min-height:43px;padding:4px 7px;text-align:left;white-space:normal;line-height:1.15}',
    '#nmMap .ft .chips button span{font-size:10.5px}#nmMap .ft .chips button.shop b{color:#9cdbc9}',
    '#nmMap .ft .chips button.cave b{color:#ecc892}#nmMap .ft .btns .ftr{border-color:#dfb773;color:#fff1c9;background:#574128}',
    '#nmMap .chips button.act{background:rgba(201,154,74,.25);border-color:var(--amber)}',
    // map fast travel (town + party pins): self-contained popover, party row and hint
    '#nmMap .nmFtPop{position:absolute;z-index:3;display:none;min-width:150px;max-width:210px;padding:8px 9px 9px;border-radius:12px;background:rgba(12,13,18,.96);border:1px solid rgba(240,196,106,.8);box-shadow:0 6px 18px #000;color:var(--bone);pointer-events:auto;touch-action:manipulation}',
    '#nmMap .nmFtPop.on{display:block}',
    '#nmMap .nmFtPop .pn{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;padding-right:22px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#nmMap .nmFtPop.party .pn{color:#bfeeff}',
    '#nmMap .nmFtPop .pd{font-size:10.5px;color:#f0c46a;margin:1px 0 7px}',
    '#nmMap .nmFtPop .px{position:absolute;right:5px;top:5px;width:22px;height:22px;border-radius:50%;border:1px solid rgba(201,154,74,.6);background:rgba(20,16,11,.9);color:var(--bone);font-size:14px;line-height:1;padding:0;touch-action:manipulation}',
    '#nmMap .nmFtPop .pg{display:block;width:100%;min-height:40px;border-radius:10px;border:1px solid #f0c46a;background:linear-gradient(180deg,rgba(120,86,28,.95),rgba(70,48,14,.95));color:#fff3d0;font:700 13px/1 inherit;letter-spacing:.06em;touch-action:manipulation}',
    '#nmMap .nmFtPop.party .pg{border-color:#4cc9ff;background:linear-gradient(180deg,rgba(20,80,120,.95),rgba(12,46,72,.95));color:#e6f9ff}',
    '#nmMap .nmFtPop .pg:disabled{opacity:.45}',
    '#nmMap .nmFtRow{display:flex;gap:6px;overflow-x:auto;-webkit-overflow-scrolling:touch;padding:6px 2px 0;touch-action:pan-x}',
    '#nmMap .nmFtRow:empty{display:none}',
    '#nmMap .nmFtRow button{flex:none;min-height:30px;padding:4px 10px;border-radius:15px;border:1px solid #4cc9ff;background:rgba(16,50,80,.9);color:#bfeeff;font:600 11px/1.2 inherit;white-space:nowrap;touch-action:manipulation}',
    '#nmMap .nmFtRow button small{color:#8fd8f5;font-size:9.5px;margin-left:4px}',
    '#nmMap .nmFtHint{padding:5px 2px 0;text-align:center;font-size:10.5px;color:rgba(240,196,106,.85);letter-spacing:.03em;pointer-events:none}',
    '#nmFtFade{position:fixed;inset:0;z-index:61;background:#000;opacity:0;pointer-events:none;transition:opacity .3s}',
    '#nmFtFade.on{opacity:1}',
    '#nmMap{background:linear-gradient(#0b1016,#151719 68%,#0c0f13);color:#f5e6c9}',
    '#nmMap .wrap,#nmMap .sel,#nmMap .chips button,#nmMap .btns button,#nmMap .zc button{border-radius:3px}',
    '#nmMap .wrap:after{content:"";position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 42px #07091382,inset 0 0 0 2px #12131599,inset 0 0 0 3px #e4b56a64}',
    '#nmMap .region{color:#e3c99a;text-align:center;background:#1b1b20;border-block:1px solid #6b5940;font:13px/1.2 Georgia,serif;padding:6px 0;margin-bottom:6px}',
    '#nmMap .hd h3{font:17px Georgia,serif;color:#f5dfb4;letter-spacing:.1em}',
    '#nmMap .zl{color:#edd4a5}#nmMap .north{background:#0e1319bb;border:1px solid #bd996e;padding:5px;color:#ffdd99}',
    '#nmMap .btns button.go{border-color:#cfa36d;background:linear-gradient(#503925,#31251d);color:#ffe6bd}',
    '#nmMap .sel,#nmMap .chips button{background:#171b20;border-color:#645440}',
    '#nmMap .zc button{background:#111316de;border-color:#b2905b;color:#f3d49d}',
  ].join('\n');
  document.head.appendChild(css);
  document.body.classList.add('nmWorld');

  const mk = (tag, id, parent, cls) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; (parent || document.body).appendChild(e); return e; };
  const tl = document.getElementById('tl');
  const btn = document.createElement('button'); btn.id = 'nmBtn'; btn.type = 'button'; btn.setAttribute('aria-label', 'Compass and map');
  btn.innerHTML = '<canvas width="120" height="120"></canvas>' +
    '<svg class="nmMapIco" viewBox="0 0 24 24" fill="none" stroke="#e8dfc8" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>' +
    '<span id="nmDist"></span>';
  if (tl) { tl.classList.add('nmOn'); tl.insertBefore(btn, tl.firstChild); } else document.body.appendChild(btn);
  const arrowCv = btn.querySelector('canvas'), distEl = btn.querySelector('#nmDist');
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend']) btn.addEventListener(ev, (e) => e.stopPropagation());
  btn.addEventListener('click', (e) => { e.stopPropagation(); openMap(); });

  const modal = mk('div', 'nmMap');
  modal.innerHTML =
    '<div class="hd"><h3>Aderren</h3><span class="zl"></span><button class="x" type="button" aria-label="Close map">×</button></div>' +
    '<div class="region"></div>'+
    '<div class="wrap"><canvas class="mc"></canvas><div class="north">▲ N</div>' +
    '<div class="zc"><button type="button" class="zi" aria-label="Zoom in">+</button><button type="button" class="zo" aria-label="Zoom out">−</button><button type="button" class="rc" aria-label="Recenter">◎</button></div></div>' +
    '<div class="nmFtRow"></div>' +
    '<div class="ft"><div class="sel"></div><div class="btns"><button type="button" class="go">Track</button><button type="button" class="ftr" style="display:none">Fast Travel</button><button type="button" class="clr">Clear Track</button></div><div class="browsers"><button>Nearby</button><button>Towns</button><button>Caves</button><button>Shops</button></div><div class="chips"></div></div>' +
    '<div class="nmFtHint">Choose a town or cave to fast travel</div>';
  for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'touchend']) modal.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  const region=modal.querySelector('.region');
  const mapCv = modal.querySelector('canvas.mc'), zlEl = modal.querySelector('.zl'), selEl = modal.querySelector('.sel'), chipsEl = modal.querySelector('.chips');
  const btnIn = modal.querySelector('.zi'), btnOut = modal.querySelector('.zo'), btnRec = modal.querySelector('.rc');
  const pop = document.createElement('div'); pop.className = 'nmFtPop';
  pop.innerHTML = '<button type="button" class="px" aria-label="Close">\u00d7</button><div class="pn"></div><div class="pd"></div><button type="button" class="pg">Fast Travel</button>';
  modal.querySelector('.wrap').appendChild(pop);
  for (const ev of ['pointerdown', 'pointerup', 'pointermove']) pop.addEventListener(ev, (e) => e.stopPropagation());
  const ftRow = modal.querySelector('.nmFtRow');
  let popTarget = null;   // { kind: 'town'|'party', name, x, z, partyNr?, away?: {id,name,map,x,z,room} }
  const btnTrack = modal.querySelector('.go'), btnClear = modal.querySelector('.clr'), btnFt = modal.querySelector('.ftr');
  let partyTravel = null;   // mmo_social.js: { can: (nr) => bool, go: (nr) => void } fast travel to a far / other-zone party member
  modal.querySelector('.x').addEventListener('click', () => closeMap());

  // ---------- state ----------
  let track = null;          // { name, x, z }
  let selected = null;       // { name, x, z, type }
  let mapOpen = false, zoom = 0;
  let viewX = player.x, viewZ = player.z, panned = false;
  let lastAngle = 0, mode = 'map', lastTargetName = '';
  // MMO social hook (mmo_social.js): () => [{ nr, name, level, x, z, party }]. Null = no multiplayer layer.
  let playerSource = null;
  // Corrick side-quest hook (corrick_fill.js): () => [{ name, x, z, side, sidePhase, ready }] for active / ready side quests.
  let sideSource = null;
  let bossSource = null;
  // Wild shrine / field campfire hook (ow_shrines.js): () => [{ id, kind, name, x, z, buff }].
  let shrineSource = null;
  // co-op rally ping hook (ow_coop.js): () => [{ id, name, place, x, z, rem }]
  let rallySource = null;
  const mapRallies = () => { try { return rallySource ? (rallySource() || []) : []; } catch (e) { return []; } };
  const sideQuests = () => { try { return sideSource ? (sideSource() || []) : []; } catch (e) { return []; } };
  const mapPlayers = () => { try { return playerSource ? (playerSource() || []) : []; } catch (e) { return []; } };
  const mapBosses = () => { try { return bossSource ? (bossSource() || []) : []; } catch (e) { return []; } };
  const mapShrines = () => { try { return shrineSource ? (shrineSource() || []) : []; } catch (e) { return []; } };
  const fmtTimer = (sec) => { const s = Math.max(0, Math.ceil(sec || 0)); const m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; };
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s && s.partyNr == null && isFinite(s.x) && isFinite(s.z)) { track = { name: String(s.name || 'Destination'), x: +s.x, z: +s.z }; if (s.story) track.story = true; if (s.side) { track.side = String(s.side); track.sidePhase = s.sidePhase === 'return' ? 'return' : 'go'; } } else if (s && s.hold) { track = { hold: true }; if (s.side) track.side = String(s.side); } } catch (e) {}
  if (track?.name) track.name = restoredDestination(track.name);
  // Actor numbers are assigned per room. Never restore one in a later session.
  const saveTrack = () => { try { if (track && track.partyNr == null) localStorage.setItem(SAVE_KEY, JSON.stringify(track)); else localStorage.removeItem(SAVE_KEY); } catch (e) {} };

  const camYaw = () => (camera && isFinite(camera.yaw)) ? camera.yaw : 0;
  // Screen-relative bearing: 0 = straight up (screen forward). Camera forward at yaw y is (sin y, -cos y); screen right is (cos y, sin y).
  function screenAngle(dx, dz) {
    return bearing(dx, dz, camYaw());
  }

  const arrivalRange=t=>SHOPS.some(n=>samePlace(n,t))?3.5:entrances.some(s=>t.x===s.x&&t.z===s.z)?7:ARRIVE_RADIUS;
  function currentTarget() {
    if(west?.inside && west.room){
      const dest=west.guidance(player);
      return {...dest,kind:'deep',dist:dist2(player.x,player.z,dest.x,dest.z)};
    }
    const cave=track&&!track.hold&&caveAt(track.x,track.z);
    if(cave)return {...cave.portal,kind:'track',dist:dist2(player.x,player.z,cave.portal.x,cave.portal.z)};
    if (track && !track.hold) return { ...track, kind: 'track', dist: dist2(player.x, player.z, track.x, track.z) };
    const n = pickNearbyTown(player.x, player.z);
    return n.town ? { ...n.town, kind: 'town' } : null;
  }

  // ---------- 3D arrow drawing ----------
  function drawArrow(angle, green) {
    const g = arrowCv.getContext('2d'), S = arrowCv.width, R = S / 2;
    g.clearRect(0, 0, S, S);
    // compass dial ticks
    g.save(); g.translate(R, R);
    g.strokeStyle = green ? 'rgba(74,222,128,.35)' : 'rgba(201,154,74,.35)'; g.lineWidth = 2;
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(Math.sin(a) * (R - 9), -Math.cos(a) * (R - 9)); g.lineTo(Math.sin(a) * (R - 4), -Math.cos(a) * (R - 4)); g.stroke(); }
    g.rotate(angle);
    const P = green
      ? { hiL: '#d9ffe6', litL: '#86efac', midL: '#4ade80', midR: '#22c55e', darkR: '#15803d', deepR: '#0b4a26', tailL: '#166534', tailR: '#052e16', edge: '#eafff1' }
      : { hiL: '#fff4d6', litL: '#f6d58a', midL: '#e0b25c', midR: '#b9853a', darkR: '#7a5320', deepR: '#4a3010', tailL: '#6b4a1e', tailR: '#2e1f0b', edge: '#fff1cf' };
    const tip = [0, -44], lW = [-25, 8], rW = [25, 8], notch = [0, 22], lT = [-13, 40], rT = [13, 40], ridgeTop = [0, -44];
    const poly = (pts, fill) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); g.fillStyle = fill; g.fill(); };
    // drop shadow on the dial (depth)
    g.save(); g.translate(3, 5); poly([tip, rW, rT, lT, lW], 'rgba(0,0,0,.55)'); g.restore();
    // extruded side walls (thickness), drawn offset down-right
    g.save(); g.translate(2.5, 3.5);
    poly([lW, tip, rW, rT, notch, lT], green ? '#0a3d20' : '#3a260c');
    g.restore();
    // top faces, lit from upper-left
    let grd = g.createLinearGradient(-25, 0, 0, 0); grd.addColorStop(0, P.litL); grd.addColorStop(1, P.hiL);
    poly([tip, lW, notch], grd);                                   // left head facet (bright)
    grd = g.createLinearGradient(0, 0, 25, 0); grd.addColorStop(0, P.midR); grd.addColorStop(1, P.darkR);
    poly([tip, rW, notch], grd);                                   // right head facet (shaded)
    grd = g.createLinearGradient(-13, 0, 0, 0); grd.addColorStop(0, P.midL); grd.addColorStop(1, P.litL);
    poly([lW, notch, lT], grd);                                    // left tail facet
    grd = g.createLinearGradient(0, 0, 13, 0); grd.addColorStop(0, P.darkR); grd.addColorStop(1, P.deepR);
    poly([rW, notch, rT], grd);                                    // right tail facet
    // ridge highlight + outline
    g.strokeStyle = P.edge; g.lineWidth = 1.4; g.globalAlpha = .85; g.beginPath(); g.moveTo(ridgeTop[0], ridgeTop[1]); g.lineTo(notch[0], notch[1]); g.stroke(); g.globalAlpha = 1;
    g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(tip[0], tip[1]); g.lineTo(rW[0], rW[1]); g.lineTo(rT[0], rT[1]); g.lineTo(notch[0], notch[1]); g.lineTo(lT[0], lT[1]); g.lineTo(lW[0], lW[1]); g.closePath(); g.stroke();
    // specular dot near the tip on the lit side
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(-4, -30, 2.2, 5, -0.35, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  function refreshButton() {
    const t = currentTarget();
    const on = t?.kind==='deep' || !!(track && !track.hold);
    if (on) mode = 'track'; else mode = t ? 'town' : 'map';
    btn.classList.toggle('track', on);
    btn.classList.toggle('map', mode === 'map');
    if (t) {
      lastAngle = screenAngle(t.x - player.x, t.z - player.z);
      drawArrow(lastAngle, on);
      lastTargetName = t.name;
    }
    if (on) { const d = t.dist; distEl.textContent = d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'; }
    btn.setAttribute('aria-label', on ? 'Tracking ' + t.name + ', open map' : (t ? 'Toward ' + t.name + ', open map' : 'Open map'));
  }

  // ---------- tracking ----------
  function setTrack(dest) {
    if (!dest || !isFinite(dest.x) || !isFinite(dest.z)) return false;
    if (dest.partyNr != null && !mapPlayers().some(q=>q.party && q.nr===dest.partyNr)) return false;
    track = { name: String(dest.name || 'Destination'), x: +dest.x, z: +dest.z };
    if (dest.partyNr != null) track.partyNr = dest.partyNr;
    if (dest.story) track.story = true;   // main-story vein target (story_vein.js): stays pointed even inside ARRIVE_RADIUS
    if (dest.side) { track.side = String(dest.side); track.sidePhase = dest.sidePhase === 'return' ? 'return' : 'go'; }   // Corrick side quest (corrick_fill.js)
    saveTrack();
    // party tracking stays locked on the member (even when standing close) until you clear it or they leave
    if (track.partyNr == null && !track.story && track.sidePhase !== 'return' && dist2(player.x, player.z, track.x, track.z) <= arrivalRange(track)) { arrive(); return true; }
    refreshButton();
    return true;
  }
  function clearTrack(silent) { if (!track) return; track = null; saveTrack(); if (!silent && ui && ui.toast) ui.toast('Tracking off'); refreshButton(); if (mapOpen) { renderFooter(); drawMap(); } }
  function arrive() {
    const name = track ? track.name : '';
    // Side-quest objective reached: stop tracking (hold) instead of letting the main-story arrow take over.
    // corrick_fill.js points the arrow back at the giver once that side quest is ready to turn in.
    if (track && track.side && track.sidePhase !== 'return') { track = { hold: true, side: track.side }; saveTrack(); if (ui && ui.toast) ui.toast(name ? 'Reached ' + name : 'Destination reached'); refreshButton(); if (mapOpen) renderFooter(); return; }
    track = null; saveTrack();
    if (ui && ui.toast) ui.toast(name && name !== 'Waypoint' ? 'Arrived at ' + name : 'Destination reached');
    refreshButton(); if (mapOpen) { renderFooter(); }
  }

  // ---------- map ----------
  const dpr = () => Math.min(2, window.devicePixelRatio || 1);
  function mapSize() { const r = mapCv.getBoundingClientRect(); return { w: Math.max(1, r.width), h: Math.max(1, r.height) }; }
  function metresPerPx() {
    const { w, h } = mapSize();
    const span = ZOOM_SPANS[zoom];
    if (span) return span / Math.min(w, h);
    return Math.max((WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) / w, (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ) / h) * 1.02;
  }
  const toScreen = (x, z, w, h, mpp) => {
    const cave=caveAt(x,z);
    if (cave) { x=cave.portal.x; z=cave.portal.z; }
    return [w / 2 + (x - viewX) / mpp, h / 2 + (z - viewZ) / mpp];
  };
  const toWorld = (sx, sy, w, h, mpp) => [viewX + (sx - w / 2) * mpp, viewZ + (sy - h / 2) * mpp];
  const paper=atlas(TOWNS,AREAS);
  const visibleArea=a=>zoom!==3||a.type==='sealed'||a.form==='mine';

  function drawMap() {
    if (!mapOpen) return;
    const { w, h } = mapSize(), d = dpr();
    if (mapCv.width !== Math.round(w * d) || mapCv.height !== Math.round(h * d)) { mapCv.width = Math.round(w * d); mapCv.height = Math.round(h * d); }
    const g = mapCv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
    const mpp = metresPerPx();
    if (!panned) {
      const centre=caveAt(player.x,player.z)?.portal||player;
      viewX=centre.x;viewZ=centre.z;
    }
    if (!panned && !ZOOM_SPANS[zoom]) { viewX = (WORLD_BOUNDS.minX + WORLD_BOUNDS.maxX) / 2; viewZ = (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) / 2; }
    g.fillStyle = '#0c0e12'; g.fillRect(0, 0, w, h);
    paper.draw(g,w,h,viewX,viewZ,mpp,zoom,d);
    const current=zoneAt(player.x,player.z);
    const focus=panned&&zoom!==3?zoneAt(viewX,viewZ):current;
    const title=west?.inside&&!panned ? west.zone.name+' · '+west.lit.size+'/'+west.active.chambers.length+' · '+west.guidance(player).name
      : (panned&&zoom!==3?'Viewing ':'')+focus.id+' · '+focus.name;
    if(region.textContent!==title)region.textContent=title;
    g.lineCap='round';g.lineJoin='round';
    if(zoom===3){
      g.save();g.setLineDash([3,4]);
      for(const path of ROUTES){
        g.beginPath();
        path.forEach(([x,z],i)=>{
          const [sx,sy]=toScreen(x,z,w,h,mpp);
          if(i)g.lineTo(sx,sy);else g.moveTo(sx,sy);
        });
        g.strokeStyle='#291d1cbb';g.lineWidth=2.6;g.stroke();
        g.strokeStyle='#f3d593';g.lineWidth=1.1;g.stroke();
      }
      g.restore();
      g.textAlign='center';g.font='bold 10px Georgia, serif';
      for(const q of ZONES){
        const [sx,sy]=toScreen(q.cx,q.cz-q.hd*.6,w,h,mpp);
        const active=q===current;
        g.fillStyle=active?'#ebc275':'#171b21ec';g.strokeStyle=active?'#ffedaf':'#bf9b64';
        g.lineWidth=1;
        g.fillRect(sx-12,sy-8,24,16);g.strokeRect(sx-12,sy-8,24,16);
        g.fillStyle=active?'#1b1310':'#ffeece';g.fillText(q.id,sx,sy+3);
      }
      g.font='11px Georgia,serif';g.fillStyle='#ecd4a4';g.fillText('Dashed lines · Travel routes',w/2,h-17);
    }
    // areas
    const bosses=mapBosses(),shrines=mapShrines();
    // Reserve space for the live markers before labeling the local landmarks.
    const reserved=[];
    if(zoom!==3){
      for(const t of TOWNS){
        const [x,y]=toScreen(t.x,t.z,w,h,mpp);
        reserved.push([x,y-[45,46,51][zoom]-4,t.name.length*3.9,9],[x,y,16,12]);
      }
      for(const b of bosses){
        const [x,y]=toScreen(b.x,b.z,w,h,mpp);
        reserved.push([x,y,b.kind==='group'?14:8,12]);
        if(zoom<=1||b.kind==='group')reserved.push([x,y+15,53,9]);
      }
      for(const sh of shrines){
        const [x,y]=toScreen(sh.x,sh.z,w,h,mpp);
        reserved.push([x,y,6,6]);
      }
      for(const marker of [player,track,selected])if(marker){
        const [x,y]=toScreen(marker.x,marker.z,w,h,mpp);
        reserved.push([x,y-6,15,19]);
      }
    }
    g.textAlign = 'center';
    for (const a of AREAS) {
      if(!visibleArea(a))continue;
      const [sx, sy] = toScreen(a.x, a.z, w, h, mpp); if (sx < -20 || sy < -20 || sx > w + 20 || sy > h + 20) continue;
      if (a.form==='mine') {
        g.save();g.translate(sx,sy);g.fillStyle='#211918';g.strokeStyle='#f6d598';g.lineWidth=1.6;
        g.beginPath();g.moveTo(-7,4);g.lineTo(-3,-5);g.lineTo(1,-7);g.lineTo(7,4);g.closePath();g.fill();g.stroke();
        g.fillStyle='#f7c47e';g.beginPath();g.arc(0,3,2.4,Math.PI,2*Math.PI);g.fill();g.restore();
      }
      else if (a.type === 'stop') { g.fillStyle = '#c9a0ff'; g.beginPath(); g.arc(sx, sy, 3.5, 0, Math.PI * 2); g.fill(); }
      else if (a.type === 'sealed') { g.strokeStyle = '#a8483a'; g.lineWidth = 2; g.beginPath(); g.moveTo(sx - 4, sy - 4); g.lineTo(sx + 4, sy + 4); g.moveTo(sx + 4, sy - 4); g.lineTo(sx - 4, sy + 4); g.stroke(); }
      else { g.fillStyle='#f1dba9';g.strokeStyle='#2d241c';g.lineWidth=1.2;g.beginPath();g.arc(sx,sy,2.6,0,Math.PI*2);g.fill();g.stroke(); }
      if(zoom<=1 || zoom===2&&a.zone===focus.id){
        g.font='600 11px Georgia, serif';g.strokeStyle='#191716df';g.lineWidth=3;g.fillStyle='#f6e9c6';
        const half=g.measureText(a.name).width/2+3;
        for(const ly of [sy+15,sy-11]){
          // Slide a cave name clear of the zoom buttons while keeping the pin fixed.
          const right=w-half-(a.form==='mine' && ly<153 ? 56 : 4);
          const lx=Math.max(half+4,Math.min(right,sx));
          if(ly<15||ly>h-10||Math.abs(sx-lx)>(a.form==='mine' ? half+9 : half*.78)||(lx+half>w-55&&ly<153))continue;
          if(reserved.some(([x,y,rx,ry])=>Math.abs(lx-x)<rx+half&&Math.abs(ly-4-y)<ry+7))continue;
          g.strokeText(a.name,lx,ly);g.fillText(a.name,lx,ly);
          reserved.push([lx,ly-4,half,7]);break;
        }
      }
    }
    // At town zoom, show a hanging shop sign. The directory can still
    // select individual services when adjacent signs overlap.
    if(zoom===0)for(const shop of SHOPS){
      const [x,y]=toScreen(shop.x,shop.z,w,h,mpp);
      g.save();g.translate(x,y);g.fillStyle='#182326';g.strokeStyle='#9cdbc9';g.lineWidth=1.35;
      g.fillRect(-5,-3,10,8);g.strokeRect(-5,-3,10,8);
      g.beginPath();g.moveTo(-7,-3);g.lineTo(-5,-7);g.lineTo(5,-7);g.lineTo(7,-3);g.closePath();g.fill();g.stroke();g.restore();
    }
    // towns sized by tier
    for (const t of TOWNS) {
      const [sx, sy] = toScreen(t.x, t.z, w, h, mpp);
      const r = zoom===3?3:5;
      g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(sx + 1, sy + 1.5, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = t.tier >= 4 ? '#f0c46a' : '#d9b36a'; g.beginPath(); g.arc(sx, sy, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#3a2a10'; g.lineWidth = 1.5; g.stroke();
      if (t.tier >= 5) { g.strokeStyle = '#f0c46a'; g.lineWidth = 1.2; g.beginPath(); g.arc(sx, sy, r + 3, 0, Math.PI * 2); g.stroke(); }
      g.font='bold '+(zoom===3?10:14)+'px Georgia, serif';
      g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.8)';
      const ty=zoom===3?sy+(t.zone==='Z1'?39:t.zone==='Z4'?-19:16):sy-[45,46,51][zoom];
      const half=g.measureText(t.name).width/2+4;
      if(sx<0||sx>w||sy<0||sy>h)continue;
      const tx=Math.max(half,Math.min(w-half,sx));
      g.strokeText(t.name,tx,ty);
      g.fillStyle = '#f6e7c1'; g.fillText(t.name,tx,ty);
    }
    // bosses (timed group bosses show UP / waiting countdown; mini bosses show amber diamond)
    for (const bs of bosses) {
      const [sx, sy] = toScreen(bs.x, bs.z, w, h, mpp);
      if (sx < -28 || sy < -28 || sx > w + 28 || sy > h + 28) continue;
      g.save();
      if (bs.kind === 'group') {
        const up = !!bs.alive;
        const r = zoom===3?4:7.5;
        // outer shadow
        g.fillStyle = 'rgba(0,0,0,.6)';
        g.beginPath(); g.moveTo(sx, sy - r + 1.5); g.lineTo(sx + r, sy + 1.5); g.lineTo(sx, sy + r + 1.5); g.lineTo(sx - r, sy + 1.5); g.closePath(); g.fill();
        // diamond badge
        g.fillStyle = up ? '#d8453a' : '#4a4f59';
        g.strokeStyle = up ? '#f5d07a' : '#c99a4a';
        g.lineWidth = 1.8;
        if (!up) g.setLineDash([2.5, 2]);
        g.beginPath(); g.moveTo(sx, sy - r); g.lineTo(sx + r, sy); g.lineTo(sx, sy + r); g.lineTo(sx - r, sy); g.closePath();
        g.fill(); g.stroke();
        g.setLineDash([]);
        // crown pip above diamond
        g.fillStyle = up ? '#ffd978' : '#b8a98a';
        g.beginPath(); g.moveTo(sx - 4, sy - r - 1); g.lineTo(sx - 2, sy - r - 4.5); g.lineTo(sx, sy - r - 2); g.lineTo(sx + 2, sy - r - 4.5); g.lineTo(sx + 4, sy - r - 1); g.closePath(); g.fill();
        // label + up/waiting status
        if (zoom <= 2) {
          const statusTxt = up ? 'UP' : (bs.respawnInSec > 0 ? fmtTimer(bs.respawnInSec) : 'WAIT');
          const lbl = bs.name.split(',')[0] + ' · ' + statusTxt;
          g.textAlign = 'center';
          g.font = '700 10px -apple-system, sans-serif';
          g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.85)'; const tx=Math.max(g.measureText(lbl).width/2+5,Math.min(w-g.measureText(lbl).width/2-5,sx));
          const ty=sy+r+(zoom===2?14:11);
          g.strokeText(lbl,tx,ty);
          g.fillStyle = up ? '#ffcf86' : '#bfc4cf';
          g.fillText(lbl,tx,ty);
        }
      } else {
        const up = !!bs.alive;
        const r = zoom===3?3.5:5.5;
        g.fillStyle = up ? '#e59b3c' : '#55524c';
        g.strokeStyle = up ? '#2b1a08' : '#8a8275';
        g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(sx, sy - r); g.lineTo(sx + r, sy); g.lineTo(sx, sy + r); g.lineTo(sx - r, sy); g.closePath();
        g.fill(); g.stroke();
        if (zoom <= 1) {
          g.textAlign = 'center';
          g.font = '600 9.5px -apple-system, sans-serif';
          const paired=bosses.some(other=>other!==bs&&other.x>bs.x&&Math.hypot(other.x-bs.x,other.z-bs.z)<36*mpp);
          const ty=paired?sy-r-5:sy+r+10;
          g.lineWidth=2.8;g.strokeStyle='rgba(0,0,0,.85)';g.strokeText(bs.name.split(',')[0],sx,ty);
          g.fillStyle=up?'#f5cf88':'#a9a49a';g.fillText(bs.name.split(',')[0],sx,ty);
        }
      }
      g.restore();
    }
    // wild shrines + field campfires (subtle markers so players can spot and explore them)
    for (const sh of shrines) {
      const [sx, sy] = toScreen(sh.x, sh.z, w, h, mpp);
      if (sx < -20 || sy < -20 || sx > w + 20 || sy > h + 20) continue;
      g.save();
      if (sh.kind === 'campfire') {
        g.fillStyle = 'rgba(255,150,70,.22)'; g.beginPath(); g.arc(sx, sy, 7, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ff9a45'; g.beginPath(); g.moveTo(sx, sy - 4.5); g.quadraticCurveTo(sx + 4, sy, sx, sy + 4); g.quadraticCurveTo(sx - 4, sy, sx, sy - 4.5); g.fill();
        g.strokeStyle = 'rgba(40,18,6,.8)'; g.lineWidth = 1; g.stroke();
      } else {
        g.fillStyle = 'rgba(150,235,170,.2)'; g.beginPath(); g.arc(sx, sy, 7.5, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#8fe0a4'; g.strokeStyle = '#f0d58a'; g.lineWidth = 1.3;
        g.beginPath(); g.moveTo(sx, sy - 5); g.lineTo(sx + 4, sy); g.lineTo(sx, sy + 5); g.lineTo(sx - 4, sy); g.closePath(); g.fill(); g.stroke();
      }
      if (zoom <= 2) {
        g.textAlign = 'center'; g.font = '600 9px -apple-system, sans-serif';
        const half=g.measureText(sh.name).width/2+3;
        for(const y of [sy-14,sy+14]){
          if(sx<half||sx>w-half||y<7||y>h-7||(sx+half>w-55&&y<153))continue;
          if(reserved.some(([cx,cy,rx,ry])=>Math.abs(sx-cx)<half+rx&&Math.abs(y-cy)<ry+6))continue;
          g.lineWidth=2.6;g.strokeStyle='rgba(0,0,0,.8)';g.strokeText(sh.name,sx,y+3);
          g.fillStyle=sh.kind==='campfire'?'#ffc08a':'#c8f2d0';g.fillText(sh.name,sx,y+3);
          reserved.push([sx,y,half,6]);break;
        }
      }
      g.restore();
    }
    // tracked destination + dashed line
    if (track && !track.hold) {
      const [px, py] = toScreen(player.x, player.z, w, h, mpp), [tx, ty] = toScreen(track.x, track.z, w, h, mpp);
      g.save(); g.setLineDash([7, 5]); g.strokeStyle = '#4ade80'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(px, py); g.lineTo(tx, ty); g.stroke(); g.restore();
      drawPin(g, tx, ty, '#4ade80');
    }
    // selected pin
    if (selected && !(track && track.x === selected.x && track.z === selected.z)) { const [sx, sy] = toScreen(selected.x, selected.z, w, h, mpp); drawPin(g, sx, sy, '#ffd98a'); }
    // other players in the room: party diamonds are drawn after the player, visitors are pale dots
    const others = mapPlayers();
    g.textAlign = 'center';
    for (const q of others.filter((q) => !q.party)) {
      const [sx, sy] = toScreen(q.x, q.z, w, h, mpp); if (sx < -10 || sy < -10 || sx > w + 10 || sy > h + 10) continue;
      g.fillStyle = 'rgba(226,232,240,.6)'; g.beginPath(); g.arc(sx, sy, 3.5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.stroke();
    }
    // co-op rally pings (pulsing Rally marker, ow_coop.js)
    for (const rp of mapRallies()) {
      const [rx, ry] = toScreen(rp.x, rp.z, w, h, mpp);
      if (rx < -30 || ry < -30 || rx > w + 30 || ry > h + 30) continue;
      const ph = (performance.now() / 1000) % 1.2 / 1.2;
      g.save();
      g.strokeStyle = 'rgba(127,227,255,' + (0.9 * (1 - ph)).toFixed(3) + ')'; g.lineWidth = 2;
      g.beginPath(); g.arc(rx, ry, 6 + ph * 12, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(127,227,255,.28)'; g.beginPath(); g.arc(rx, ry, 8, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#7fe3ff'; g.strokeStyle = 'rgba(10,30,40,.9)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(rx, ry - 6); g.lineTo(rx + 6, ry); g.lineTo(rx, ry + 6); g.lineTo(rx - 6, ry); g.closePath(); g.fill(); g.stroke();
      g.font = '700 10px -apple-system, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.85)';
      g.strokeText('Rally', rx, ry + 19); g.fillStyle = '#bff4ff'; g.fillText('Rally', rx, ry + 19);
      g.restore();
    }
    // player marker (centre unless panned), pointing where the player faces
    const [px, py] = toScreen(player.x, player.z, w, h, mpp);
    g.save(); g.translate(px, py);
    g.fillStyle = 'rgba(18,28,43,.58)'; g.beginPath(); g.arc(0, 0, 16, 0, Math.PI * 2); g.fill();
    const fy = player.yaw || 0; g.rotate(Math.atan2(Math.sin(fy), -Math.cos(fy)));
    g.beginPath(); g.moveTo(0, -11); g.lineTo(7.5, 8); g.lineTo(0, 4); g.lineTo(-7.5, 8); g.closePath();
    g.fillStyle = '#7cc4ff'; g.fill(); g.strokeStyle = '#06121f'; g.lineWidth = 1.6; g.stroke();
    g.restore();
    // Keep exact coordinates. Offset only the names when allies converge.
    g.save();
    const labels = [{x:px,y:py,half:12}];
    for (const q of others.filter(q=>q.party).sort((a,b)=>Number(a.state==='downed')-Number(b.state==='downed'))) {
      const [x,y] = toScreen(q.x,q.z,w,h,mpp);
      if (x<0 || x>w || y<0 || y>h) continue;
      const status = condition(q.state);
      const tint = status==='Downed' ? '#ff9879' : status ? '#c7b6d5' : '#85ddf5';
      g.save(); g.translate(x,y); g.fillStyle='#0c1722'; g.strokeStyle=tint; g.lineWidth=2;
      g.beginPath(); g.moveTo(0,-8); g.lineTo(8,0); g.lineTo(0,8); g.lineTo(-8,0); g.closePath();
      if (Math.hypot(x-px,y-py)<13 && !status) {
        g.beginPath(); g.arc(0,0,9,0,Math.PI*2); g.stroke();
      } else {
        g.fill(); g.stroke(); g.fillStyle=tint;
        if (status) {
          g.fillRect(-1,-4,2,8); g.fillRect(-4,status==='Downed'?-1:-2,8,2);
        } else {g.beginPath(); g.arc(0,0,3,0,Math.PI*2); g.fill();}
      }
      g.restore();
      const text = q.name + (status ? ' · '+status : '');
      g.font='bold 11px system-ui,sans-serif';
      const half = Math.min(w/2, g.measureText(text).width/2+5);
      const cx = Math.max(half,Math.min(w-half,x));
      let cy=y+18;
      for (const dy of [18,-17,33,-32,48,-47]) {
        const v=y+dy;
        if (v>7 && v<h-7 && !labels.some(l=>Math.abs(l.x-cx)<l.half+half && Math.abs(l.y-v)<14)) {cy=v;break;}
      }
      labels.push({x:cx,y:cy,half});
      g.fillStyle='#0b1019ed'; g.fillRect(cx-half,cy-7,half*2,14);
      g.fillStyle=tint; g.textAlign='center'; g.textBaseline='middle';
      g.fillText(text,cx,cy,w-8);
    }
    g.restore();
    // scale bar
    const barM = mpp * 80 < 60 ? 50 : mpp * 80 < 160 ? 100 : mpp * 80 < 400 ? 250 : mpp * 80 < 900 ? 500 : 1000;
    const bw = barM / mpp; g.fillStyle='#151822ad';g.fillRect(6,h-36,bw+13,30);g.strokeStyle = 'rgba(232,223,200,.85)'; g.lineWidth = 2; g.beginPath(); g.moveTo(12, h - 14); g.lineTo(12 + bw, h - 14); g.moveTo(12, h - 18); g.lineTo(12, h - 10); g.moveTo(12 + bw, h - 18); g.lineTo(12 + bw, h - 10); g.stroke();
    g.font = '10px -apple-system, sans-serif'; g.textAlign = 'left'; g.fillStyle = 'rgba(232,223,200,.9)'; g.fillText(barM >= 1000 ? (barM / 1000) + ' km' : barM + ' m', 12, h - 22);
    if (popTarget) placePop();
  }
  function drawPin(g, x, y, col) {
    g.save(); g.translate(x, y);
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-9, -12, -8, -22, 0, -22); g.bezierCurveTo(8, -22, 9, -12, 0, 0); g.closePath();
    g.fillStyle = col; g.fill(); g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 1.4; g.stroke();
    g.fillStyle = '#0c0e12'; g.beginPath(); g.arc(0, -15, 3, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  let section='Nearby';
  const sections=modal.querySelector('.browsers');
  sections.onclick=e=>{
    const button=e.target.closest('button');if(!button)return;
    section=button.textContent;selected=null;closePop();chipsEl.scrollTop=0;
    renderFooter();drawMap();
  };
  function renderFooter() {
    for(const b of sections.children)b.setAttribute('aria-pressed',b.textContent===section);
    modal.querySelector('.nmFtHint').textContent=section==='Shops'?'Track a service · Scroll for more':section==='Caves'?'Travel ends outside the entrance':'Choose a town or cave to fast travel';
    zlEl.textContent = ZOOM_LABELS[zoom];
    btnIn.disabled = zoom === 0; btnOut.disabled = zoom === ZOOM_SPANS.length - 1;
    btnRec.style.visibility = panned ? 'visible' : 'hidden';
    if (selected?.partyNr != null) {
      const q = mapPlayers().find(m => m.party && m.nr === selected.partyNr);
      if (q) Object.assign(selected,{x:q.x,z:q.z,name:q.name,state:q.state});
      else selected = null;
    }
    if (selected) {
      const d = dist2(player.x, player.z, selected.x, selected.z);
      selEl.innerHTML = '<span><b></b> <small></small></span><span class="d"></span>';
      selEl.querySelector('b').textContent = selected.name;
      selEl.querySelector('small').textContent = selected.type==='shop'||selected.type==='cave'?'· '+selected.detail:selected.type === 'sealed' ? '· Sealed' : selected.type === 'side' ? '· side quest' : selected.type === 'town' ? '· town' : selected.type === 'waypoint' ? '· waypoint' : selected.partyNr != null ? '· ' + (condition(selected.state) || 'party member') : '';
      selEl.querySelector('.d').textContent = Math.round(d) + ' m';
    } else {
      selEl.innerHTML = '<small></small>';
      selEl.querySelector('small').textContent = track && !track.hold ? 'Tracking ' + track.name + ' · ' + Math.round(dist2(player.x, player.z, track.x, track.z)) + ' m' : 'Tap a town, a place, or anywhere to pick a destination';
    }
    const isSelTracked = !!(track && selected && ((selected.partyNr != null && track.partyNr === selected.partyNr) || (selected.partyNr == null && track.partyNr == null && track.x === selected.x && track.z === selected.z)));
    btnTrack.disabled = !selected || selected.type==='sealed' || isSelTracked;
    btnTrack.textContent = selected?.type==='sealed'?'Sealed':isSelTracked ? 'Tracking' : (selected && selected.partyNr != null ? 'Track ' + selected.name : 'Track');
    btnClear.disabled = !track || !!track.hold;
    if (btnFt) {
      const canFt = !!(partyTravel && selected && selected.partyNr != null && partyTravel.can(selected.partyNr));
      const travel=selected?.type==='town'||selected?.type==='cave';
      const here=travel&&dist2(player.x,player.z,selected.x,selected.z)<(selected.type==='town'?12:4);
      btnFt.style.display = canFt||travel ? '' : 'none';
      btnFt.disabled=!!here;btnFt.textContent=here?'Here':'Fast Travel';
    }
    // The separate travel row already lists every party member.
    const sideItems = sideQuests().map((q) => ({ ...q, type: 'side' }));
    const ordered=rows=>rows.map(it=>({...it,dist:dist2(player.x,player.z,it.x,it.z)})).sort((a,b)=>a.dist-b.dist);
    const nearby=ordered([...TOWNS,...AREAS.map(a=>portalAt(a)||a)]).slice(0,10);
    const rows=section==='Nearby'?[...ordered(sideItems),...nearby]:
      ordered(section==='Towns'?TOWNS:section==='Caves'?PORTALS:SHOPS);
    const top=chipsEl.scrollTop;
    chipsEl.replaceChildren();
    for (const it of rows) {
      const b=document.createElement('button');b.type='button';b.className=it.type;
      if (selected && selected.partyNr == null && samePlace(selected,it)) b.classList.add('act');
      const bb = document.createElement('b'); bb.textContent = it.name; const ss = document.createElement('span');
      ss.textContent = (it.detail ? it.detail+' · ':it.type === 'side' ? (it.ready ? 'side quest · ready, return · ' : 'side quest · ') : it.type === 'town' ? it.kind + ' · ' : it.type === 'stop' ? 'road stop · ' : '') + (it.dist >= 1000 ? (it.dist / 1000).toFixed(1) + ' km' : Math.round(it.dist) + ' m');
      b.append(bb, ss);
      b.addEventListener('click', () => {
        selected={...it};closePop();
        if(['shop','town','cave'].includes(it.type)){
          viewX=it.x;viewZ=it.z;panned=true;zoom=it.type==='shop'?0:1;
        }
        renderFooter();drawMap();
      });
      chipsEl.appendChild(b);
    }
    chipsEl.scrollTop=top;
  }

  // ---------- map fast travel (town pins + party pins) ----------
  const fmtD = (d) => (d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m');
  const awayParty = () => { try { return partyTravel && partyTravel.away ? (partyTravel.away() || []) : []; } catch (e) { return []; } };
  function closePop() { popTarget = null; pop.classList.remove('on'); }
  function openPop(t) { popTarget = t; pop.classList.add('on'); placePop(); }
  function popAnchor() {
    // screen position of the tapped pin inside the map canvas; null when it is a docked (off-map / other-map) target
    if (!popTarget || popTarget.away) return null;
    if (popTarget.partyNr != null) { const m = mapPlayers().find((q) => q.nr === popTarget.partyNr && q.party); if (!m) return null; popTarget.x = m.x; popTarget.z = m.z; popTarget.name = m.name; popTarget.state = m.state; }
    const { w, h } = mapSize(), mpp = metresPerPx();
    const [sx, sy] = toScreen(popTarget.x, popTarget.z, w, h, mpp);
    if (sx < 0 || sy < 0 || sx > w || sy > h) return null;
    return { sx, sy, w, h };
  }
  function placePop() {
    if (!popTarget) { pop.classList.remove('on'); return; }
    const a = popAnchor(), { w, h } = mapSize();
    const party = popTarget.kind === 'party';
    pop.classList.add('on'); pop.classList.toggle('party', party);
    pop.querySelector('.pn').textContent = (party ? '\u2605 ' : '') + popTarget.name;
    let sub;
    if (popTarget.away) sub = 'Party \u00b7 ' + (popTarget.away.map === 'prologue' ? 'Aulder’s Crook' : 'Aderren') + (popTarget.away.zone ? ' \u00b7 ' + popTarget.away.zone : '');
    else sub = (popTarget.kind==='cave'?popTarget.detail+' · Entrance · ':'')+fmtD(dist2(player.x, player.z, popTarget.x, popTarget.z)) + ' away' + (party ? ' · '+(condition(popTarget.state) || 'party') : '');
    pop.querySelector('.pd').textContent = sub;
    const go = pop.querySelector('.pg');
    const here = !party && !popTarget.away && dist2(player.x, player.z, popTarget.x, popTarget.z) < (popTarget.kind==='cave'?4:12);
    go.disabled = !!here; go.textContent = here ? 'You are here' : 'Fast Travel';
    const pw = pop.offsetWidth || 160, ph = pop.offsetHeight || 96;
    let left, top;
    if (a) {
      left = a.sx + 18; if (left + pw > w - 6) left = a.sx - 18 - pw;
      top = a.sy - ph / 2;
    } else { left = (w - pw) / 2; top = h - ph - 34; }
    left = Math.max(6, Math.min(w - pw - 6, left));
    top = Math.max(6, Math.min(h - ph - 6, top));
    pop.style.left = Math.round(left) + 'px'; pop.style.top = Math.round(top) + 'px';
  }
  pop.querySelector('.px').addEventListener('click', (e) => { e.stopPropagation(); closePop(); });

  // safe, grounded, obstacle-free arrival spot near a town centre
  function safeSpot(tx, tz, portal=null) {
    const L = (typeof window !== 'undefined' && window.__game && window.__game.level) || null;
    const foes = [];
    try { const g = window.__game; if (g && g.owCombat && g.owCombat.enemies) for (const e of g.owCombat.enemies) if (e.alive) foes.push(e); if (g && g.owBoss && g.owBoss.home) foes.push({ x: g.owBoss.home.x, z: g.owBoss.home.z, big: true }); } catch (e) {}
    const clear = (x, z) => {
      if(portal && z < portal.z+4)return false;
      if (!L) return true;
      if (L.walkable && !L.walkable(x, z)) return false;
      if (L.resolve) { const q = L.resolve(x, z, 0.9); if (Math.hypot(q.x - x, q.z - z) > 0.02) return false; }
      if (L.terrainY) {
        const y = L.terrainY(x, z);
        for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (Math.abs(L.terrainY(x + dx, z + dz) - y) > 1.1) return false;
      }
      for (const e of foes) if (Math.hypot(e.x - x, e.z - z) < (e.big ? 30 : 14)) return false;
      return true;
    };
    if (clear(tx, tz)) return { x: tx, z: tz };
    for (let rad = 3; rad <= 60; rad += 3) {
      const n = Math.max(12, Math.round(rad * 2));
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const x = tx + Math.cos(a) * rad, z = tz + Math.sin(a) * rad; if (clear(x, z)) return { x, z }; }
    }
    return { x: tx, z: tz };
  }
  // once the destination chunks stream in, nudge the player out of any prop/building collider that was not loaded at teleport time
  function settleSpot(x, z) {
    let tries = 0;
    const tick = () => {
      tries++;
      const g = window.__game, L = g && g.level;
      if (L && L.resolve && Math.hypot(player.x - x, player.z - z) < 3) {
        const q = L.resolve(player.x, player.z, 0.6);
        if (Math.hypot(q.x - player.x, q.z - player.z) > 0.02) { const s = safeSpot(q.x, q.z); player.teleport(s.x, s.z); x = s.x; z = s.z; if (g.camera) g.camera.y = L.terrainY(s.x, s.z); }
      }
      if (tries < 8) setTimeout(tick, 350);
    };
    setTimeout(tick, 350);
  }
  function townFastTravel(t) {
    if(!mapOpen)return;
    const cave=portalAt(t),dest=cave?.landing||t;
    closeMap();
    if (!player.alive) return;
    let f = document.getElementById('nmFtFade');
    if (!f) { f = document.createElement('div'); f.id = 'nmFtFade'; document.body.appendChild(f); }
    f.classList.add('on');
    setTimeout(() => {
      if (!player.alive) { f.classList.remove('on'); return; }
      const s = safeSpot(dest.x,dest.z,cave), g = window.__game;
      try { if (g && g.foes && g.foes.dropAggro) g.foes.dropAggro(); } catch (e) {}
      player.teleport(s.x, s.z, Math.PI);
      if (g && g.camera && g.level) g.camera.y = g.level.terrainY(s.x, s.z);
      if (ui && ui.toast) ui.toast('Fast traveled to ' + t.name);
      settleSpot(s.x, s.z);
      setTimeout(() => f.classList.remove('on'), 140);
    }, 320);
  }
  pop.querySelector('.pg').addEventListener('click', (e) => {
    e.stopPropagation();
    const t = popTarget; if (!t) return;
    closePop();
    if (t.kind === 'town'||t.kind==='cave') { townFastTravel(t); return; }
    if (!partyTravel) return;
    closeMap();
    if (t.away) { if (partyTravel.goAway) partyTravel.goAway(t.away.id); return; }
    partyTravel.go(t.partyNr);   // existing mmo_social.js party fast travel (same map fade teleport / cross-map reload beside them)
  });
  function renderFtRow() {
    const same = mapPlayers().filter((q) => q.party);
    const away = awayParty();
    const sig = same.map((q) => 'S' + q.nr + ':' + q.name + ':' + q.state + ':' + q.level).join('|') + '#' + away.map((m) => 'A' + m.id + ':' + m.name + ':' + m.map).join('|');
    const subtitle = q => (condition(q.state) ? condition(q.state)+' · ' : '') + fmtD(dist2(player.x, player.z, q.x, q.z));
    if (ftRow.dataset.sig === sig) {
      // Preserve the actual button under a finger as a teammate moves.
      same.forEach((q,i) => {
        const sm = ftRow.children[i].querySelector('small'), next = subtitle(q);
        if (sm.textContent !== next) sm.textContent = next;
      });
      return;
    }
    const scroll = ftRow.scrollLeft;
    ftRow.dataset.sig = sig; ftRow.innerHTML = '';
    for (const q of same) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.nr = q.nr;
      const state = condition(q.state);
      b.dataset.state = state;
      b.title = q.name + (q.level ? ' · Lv ' + q.level : '');
      b.append((state === 'Downed' ? '✚ ' : state === 'Dead' ? '† ' : '★ ') + q.name);
      const sm = document.createElement('small'); sm.textContent = subtitle(q); b.appendChild(sm);
      b.addEventListener('click', () => { selected = { name: q.name, x: q.x, z: q.z, type: 'party', partyNr: q.nr }; renderFooter(); openPop({ kind: 'party', name: q.name, x: q.x, z: q.z, partyNr: q.nr }); drawMap(); });
      ftRow.appendChild(b);
    }
    for (const m of away) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.away = m.id;
      b.append('\u2605 ' + m.name); const sm = document.createElement('small'); sm.textContent = m.map === 'prologue' ? 'Aulder’s Crook' : 'Aderren'; b.appendChild(sm);
      b.addEventListener('click', () => { openPop({ kind: 'party', name: m.name, x: m.x, z: m.z, away: { ...m } }); });
      ftRow.appendChild(b);
    }
    ftRow.scrollLeft = scroll;
  }

  // pan / tap
  let ptr = null;
  mapCv.addEventListener('pointerdown', (e) => { ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: viewX, vz: viewZ, moved: false }; try { mapCv.setPointerCapture(e.pointerId); } catch (er) {} });
  mapCv.addEventListener('pointermove', (e) => {
    if (!ptr || e.pointerId !== ptr.id) return;
    const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    if (!ptr.moved && Math.hypot(dx, dy) < 7) return;
    ptr.moved = true; panned = true;
    const mpp = metresPerPx(); viewX = Math.max(WORLD_BOUNDS.minX+EDGE_INSET,Math.min(WORLD_BOUNDS.maxX-EDGE_INSET,ptr.vx-dx*mpp));
    viewZ = Math.max(WORLD_BOUNDS.minZ+EDGE_INSET,Math.min(WORLD_BOUNDS.maxZ-EDGE_INSET,ptr.vz-dy*mpp));
    btnRec.style.visibility = 'visible'; drawMap();
  });
  mapCv.addEventListener('pointerup', (e) => {
    if (!ptr || e.pointerId !== ptr.id) return;
    const wasTap = !ptr.moved; ptr = null;
    if (wasTap) selectAt(e.clientX, e.clientY);
  });
  mapCv.addEventListener('pointercancel', () => { ptr = null; });

  function selectAt(cx, cy) {
    const r = mapCv.getBoundingClientRect(), { w, h } = mapSize(), mpp = metresPerPx();
    const sx = cx - r.left, sy = cy - r.top;
    const [wx,wz]=toWorld(sx,sy,w,h,mpp);
    if(!regionAt(wx,wz)){closePop();selected=null;renderFooter();drawMap();return}
    // generous iPhone touch hitboxes (~30 px) for party pins and town pins
    let ft = null, ftD = 31;
    for (const q of mapPlayers().filter((q) => q.party)) {
      const [mx, my] = toScreen(q.x, q.z, w, h, mpp);
      const d = Math.hypot(mx - sx, my - sy);
      if (d < ftD) { ftD = d; ft = { kind: 'party', name: q.name, x: q.x, z: q.z, partyNr: q.nr }; }
    }
    for (const t of TOWNS) {
      const [mx, my] = toScreen(t.x, t.z, w, h, mpp);
      const d = Math.hypot(mx - sx, my - sy) - 2;
      if (d < ftD) { ftD = d; ft = { kind: 'town', name: t.name, x: t.x, z: t.z }; }
    }
    if(zoom===0 && ft?.kind!=='party'){
      let shop=null,d=Math.min(14,ftD+2);
      for(const n of SHOPS){
        const [x,y]=toScreen(n.x,n.z,w,h,mpp),r=Math.hypot(sx-x,sy-y);
        if(r<d){shop=n;d=r}
      }
      if(shop){selected={...shop};section='Shops';closePop();renderFooter();drawMap();return}
    }
    // Give the closest visible landmark priority inside a town's large touch radius.
    const targets=mapBosses();
    if(ft&&ft.kind==='town'){
      const closer=p=>Math.hypot(p.x-wx,p.z-wz)/mpp<Math.min(26,ftD+2);
      if(targets.some(closer)||AREAS.some(p=>visibleArea(p)&&closer(p)))ft=null;
    }
    if (ft) {
      selected = ft.kind === 'party' ? { name: ft.name, x: ft.x, z: ft.z, type: 'party', partyNr: ft.partyNr } : { name: ft.name, x: ft.x, z: ft.z, type: 'town' };
      renderFooter(); openPop(ft); drawMap(); return;
    }
    if (popTarget) { closePop(); return; }   // tapping empty map space dismisses the Fast Travel popover
    let best = null, bestD = 26;
    for (const bs of targets) {
      const [mx, my] = toScreen(bs.x, bs.z, w, h, mpp);
      const d = Math.hypot(mx - sx, my - sy);
      if (d < bestD) {
        bestD = d;
        const status = bs.kind === 'group' ? (bs.alive ? 'Group Boss · Up' : ('Group Boss · Returns in ' + fmtTimer(bs.respawnInSec))) : ('Mini Boss · Lv ' + bs.level + (bs.alive ? ' · Up' : ' · Respawning'));
        best = { name: bs.name + ' (' + status + ')', x: bs.x, z: bs.z, type: 'boss' };
      }
    }
    for (const it of AREAS) {
      if(!visibleArea(it))continue;
      const [mx, my] = toScreen(it.x, it.z, w, h, mpp);
      const d = Math.hypot(mx - sx, my - sy);
      if (d < bestD) { bestD = d; best = it; }
    }
    const seal=sealedAt(Math.round(wx),Math.round(wz));
    if(seal)best={...seal,type:'sealed'};
    if(best&&best.type==='area'&&portalAt(best)){
      selected={...portalAt(best)};renderFooter();openPop({...selected,kind:'cave'});drawMap();return;
    }
    if (best) { selected = { name: best.name, x: best.x, z: best.z, type: best.type }; }
    else { selected = { name: 'Waypoint', x: Math.round(wx), z: Math.round(wz), type: 'waypoint' }; }
    renderFooter(); drawMap();
  }

  function setZoom(level) {
    const n = Math.max(0, Math.min(ZOOM_SPANS.length - 1, level | 0));
    zoom = n; renderFooter(); drawMap(); return zoom;
  }
  btnIn.addEventListener('click', () => setZoom(zoom - 1));
  btnOut.addEventListener('click', () => setZoom(zoom + 1));
  btnRec.addEventListener('click', () => { panned = false; viewX = player.x; viewZ = player.z; renderFooter(); drawMap(); });
  btnTrack.addEventListener('click', () => { if (!selected) return; setTrack(selected); closeMap(); });
  btnClear.addEventListener('click', () => { clearTrack(true); });
  if (btnFt) btnFt.addEventListener('click', () => {
    if(selected?.type==='town'||selected?.type==='cave'){townFastTravel(selected);return}
    if (partyTravel && selected && selected.partyNr != null) { closeMap(); partyTravel.go(selected.partyNr); } });

  function openMap() {
    mapOpen = true; zoom = 2; panned = false; viewX = player.x; viewZ = player.z;
    if (track && !track.hold && (!selected || track.partyNr != null)) selected = { ...track, type: track.name === 'Waypoint' ? 'waypoint' : 'dest' };
    modal.classList.add('on');
    closePop(); renderFtRow();
    renderFooter(); drawMap();
  }
  function closeMap() { paper.clear(); mapOpen = false; closePop(); modal.classList.remove('on'); }

  function update() {
    if (track?.partyNr != null) {
      const m = mapPlayers().find(q => q.party && q.nr === track.partyNr);
      if (m) { track.x = m.x; track.z = m.z; track.name = m.name; }
      else clearTrack(true);
    }
    if (track && !track.hold && track.partyNr == null && !track.story && track.sidePhase !== 'return' && dist2(player.x, player.z, track.x, track.z) <= arrivalRange(track)) arrive();
    refreshButton();
    if (mapOpen) {
      if (selected?.partyNr != null) {
        const current = mapPlayers().find(q=>q.party && q.nr===selected.partyNr);
        if (!current) { selected=null; closePop(); renderFooter(); }
        else {
          selected.x=current.x; selected.z=current.z;
          if (selected.name!==current.name || selected.state!==current.state) renderFooter();
          const value = fmtD(dist2(player.x,player.z,current.x,current.z));
          const distance = selEl.querySelector('.d');
          if (distance.textContent !== value) distance.textContent = value;
        }
      }
      renderFtRow(); drawMap();
    }
    else if (popTarget) closePop();
  }

  function getState() {
    const n = pickNearbyTown(player.x, player.z);
    const t = currentTarget();
    return {
      mode, tracking: track ? { ...track } : null, mapOpen, zoom, zoomLabel: ZOOM_LABELS[zoom], panned,
      selected: selected ? { ...selected } : null, fastTravelPop: popTarget ? { ...popTarget } : null,
      players: mapPlayers().map((q) => ({ nr: q.nr, name: q.name, party: !!q.party, x: Math.round(q.x), z: Math.round(q.z) })),
      partyDots: mapPlayers().filter((q) => q.party).map((q) => { const { w, h } = mapSize(); const [sx, sy] = toScreen(q.x, q.z, w, h, metresPerPx()); return { nr: q.nr, name: q.name, sx: Math.round(sx), sy: Math.round(sy), inView: sx >= 0 && sy >= 0 && sx <= w && sy <= h }; }),
      bosses: mapBosses().map((bs) => { const { w, h } = mapSize(); const [sx, sy] = toScreen(bs.x, bs.z, w, h, metresPerPx()); return { id: bs.id, name: bs.name, place: bs.place, kind: bs.kind, level: bs.level, alive: !!bs.alive, timed: !!bs.timed, respawnInSec: bs.respawnInSec || 0, x: bs.x, z: bs.z, sx: Math.round(sx), sy: Math.round(sy), inView: sx >= 0 && sy >= 0 && sx <= w && sy <= h }; }),
      target: t ? { name: t.name, x: t.x, z: t.z, kind: t.kind, dist: Math.round(dist2(player.x, player.z, t.x, t.z)) } : null,
      arrowAngleDeg: Math.round(lastAngle * 180 / Math.PI * 10) / 10,
      cameraYawDeg: Math.round(camYaw() * 180 / Math.PI * 10) / 10,
      nearbyTowns: n.candidates.map((c) => ({ name: c.name, tier: c.tier, dist: Math.round(c.dist) })),
      player: { x: Math.round(player.x * 10) / 10, z: Math.round(player.z * 10) / 10 },
      zone: zoneAt(player.x, player.z).id,
    };
  }

  update();
  return {
    isOpen: () => mapOpen, trackedParty: () => track?.partyNr ?? null,
    update, getState, setTrack, setPlayerSource: (fn) => { playerSource = typeof fn === 'function' ? fn : null; }, setSideQuestSource: (fn) => { sideSource = typeof fn === 'function' ? fn : null; }, setBossSource: (fn) => { bossSource = typeof fn === 'function' ? fn : null; }, setShrineSource: (fn) => { shrineSource = typeof fn === 'function' ? fn : null; }, setRallySource: (fn) => { rallySource = typeof fn === 'function' ? fn : null; }, setPartyTravel: (h) => { partyTravel = h || null; }, clearTrack: () => clearTrack(true), openMap, closeMap, setZoom,
    getNearestTown: (x = player.x, z = player.z, radius = NEAR_TOWN_RADIUS) => { const n = pickNearbyTown(x, z, radius); return n.town ? { ...n.town, dist: Math.round(n.town.dist), candidates: n.candidates.map((c) => c.name) } : null; },
    safeSpot, towns: TOWNS, areas: AREAS, NEAR_TOWN_RADIUS, ARRIVE_RADIUS,
  };
}
