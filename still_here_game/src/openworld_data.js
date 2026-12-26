// Approved Rev 4 Open World Geography (6,400 m W-E x 7,600 m S-N, Levels 1-60, 12 Zones + Prologue Pye's Bend).
// Open travel: NO level gates. North Pass (Z4), The Salt Pass (Z7), and The Ice-Break Road (Z11) are always traversable.
// Post-60 sealed routes only: Ulgrath Mountain Pass (west of Z1) and The Sea Road (northeast of Z9).
// Animals included per user's Dec 18 2:20 AM PT request.

export const WORLD_BOUNDS = { minX: -3200, maxX: 3200, minZ: -5400, maxZ: 2200 };

// The map and movement share the same playable fringe. Checking a destination
// must not set the level's sealedHit flag (only a player collision does).
export const EDGE_INSET = 12;
export function insideWorld(x,z,b=WORLD_BOUNDS){
  return x>=b.minX+EDGE_INSET && x<=b.maxX-EDGE_INSET && z>=b.minZ+EDGE_INSET && z<=b.maxZ-EDGE_INSET;
}
export function sealedAt(x,z){
  return SEALED_PASSES.find(p=>Math.hypot(x-p.x,z-p.z)<p.radius);
}

// 12 open-world zones arranged according to the approved Rev 4 overview map (North = -Z, East = +X)
export const ZONES = [
  {
    id: 'Z1', name: 'Vessmoor Hearth & Southern Vessmoor', act: 'Act I', levels: [1, 10],
    cx: -650, cz: 1100, hw: 650, hd: 550,
    spawn: [-650, 1180], baseElev: 4, hillAmp: 5.5,
    groundCol: 0x4b543b, accentCol: 0x6b6352, fogTint: 0x8a9280, fogBoost: 0.10,
    trees: ['tree_twisted_moor_lod0', 'tree_black_pine_lod0'],
    rocks: ['rock_boulder_mossy', 'ph_mossy_boulder_cluster'],
    ruins: ['ruin_wall_broken', 'poi_corrick_lantern_post', 'stairs_stone_flight', 'climbable_rock_lichen'],
    animals: ['horse', 'cow', 'hound', 'deer'],
    pois: [
      { name: 'Vessmoor Hearth', x: -650, z: 1150, model: 'poi_corrick_lantern_post', scale: 1.15 },
      { name: 'Grain Terraces', x: -420, z: 1280, model: 'ruin_wall_broken', scale: 1.2 },
      { name: 'Stone Ring Overlook', x: -880, z: 1320, model: 'stairs_stone_flight', scale: 1.1, climbable: { w: 4.6, d: 7.2, h: 3.0 } },
      { name: 'Cairn Hollow', x: -980, z: 960, model: 'poi_speaking_stones', scale: 1.1 },
      { name: 'Brazen Marker', x: -320, z: 940, model: 'poi_corrick_lantern_post', scale: 1.1 },
      { name: 'Sodden Flats', x: -580, z: 780, model: 'climbable_rock_lichen', scale: 1.1, climbable: { w: 5.8, d: 5.4, h: 2.7 } },
      { name: 'Broken Manor', x: -860, z: 820, model: 'ruin_cathedral_nave', scale: 0.85 },
      { name: 'Hearth Terrace', x: -460, z: 680, model: 'poi_turnback_cairn', scale: 1.1 }
    ]
  },
  {
    id: 'Z2', name: 'Vessmoor Bog-Beds & Colony Garrison', act: 'Act I', levels: [10, 20],
    cx: 750, cz: 1050, hw: 700, hd: 550,
    spawn: [650, 1080], baseElev: 1.5, hillAmp: 3.2,
    groundCol: 0x3b4436, accentCol: 0x524b3d, fogTint: 0x6f7d6e, fogBoost: 0.35,
    trees: ['tree_dead_gnarled_lod0', 'tree_twisted_moor_lod0'],
    rocks: ['rock_boulder_mossy', 'ph_mossy_boulder_cluster'],
    ruins: ['causeway_boardwalk', 'ruin_wall_broken', 'poi_corrick_lantern_post', 'climbable_rock_lichen'],
    animals: ['stag', 'deer', 'hound'],
    pois: [
      { name: 'Half-Mile Causeway', x: 380, z: 1080, model: 'causeway_boardwalk', scale: 1.3, climbable: { w: 4.5, d: 12, h: 1.4 } },
      { name: 'Vessmoor Bog-Beds', x: 720, z: 1120, model: 'causeway_boardwalk', scale: 1.2 },
      { name: 'Silt-Cradle', x: 960, z: 1320, model: 'ph_dead_tree_trunk', scale: 1.4 },
      { name: 'The Bog-Bed Raid', x: 820, z: 960, model: 'ruin_wall_broken', scale: 1.3 },
      { name: 'Old Colony Garrison', x: 1120, z: 920, model: 'ruin_cathedral_nave', scale: 0.9 },
      { name: 'Brass Cistern', x: 540, z: 820, model: 'poi_brazen_beacon', scale: 1.1 },
      { name: 'Reed-Lantern Spit', x: 980, z: 720, model: 'poi_corrick_lantern_post', scale: 1.15 }
    ]
  },
  {
    id: 'Z3', name: 'The Burned Capital', act: 'Act II', levels: [11, 14],
    cx: -550, cz: -50, hw: 700, hd: 600,
    spawn: [-550, 120], baseElev: 9, hillAmp: 7.5,
    groundCol: 0x3b3532, accentCol: 0x574840, fogTint: 0x73635c, fogBoost: 0.25,
    trees: ['tree_dead_gnarled_lod0', 'ph_dead_tree_trunk'],
    rocks: ['rock_boulder_dark', 'cliff_outcrop_basalt'],
    ruins: ['ruin_brick_kiln_wall', 'ruin_aqueduct_arch', 'ruin_cathedral_nave', 'stairs_stone_flight'],
    animals: ['wolf', 'hound'],
    pois: [
      { name: 'Ash-Market', x: -550, z: 100, model: 'ruin_brick_kiln_wall', scale: 1.25 },
      { name: 'Cinder-Steps', x: -420, z: -20, model: 'stairs_stone_flight', scale: 1.2, climbable: { w: 4.8, d: 7.5, h: 3.2 } },
      { name: 'Charred Aqueduct', x: -780, z: -120, model: 'ruin_aqueduct_arch', scale: 1.3 },
      { name: 'Turn-Back Cairn', x: -520, z: -280, model: 'poi_turnback_cairn', scale: 1.2 },
      { name: 'Soot-Garden', x: -260, z: -180, model: 'ruin_wall_broken', scale: 1.15 },
      { name: 'Kiln-Cellars', x: -920, z: 140, model: 'ruin_brick_kiln_wall', scale: 1.2 },
      { name: 'Black-Spire Watch', x: -560, z: -460, model: 'poi_brazen_beacon', scale: 1.2 }
    ]
  },
  {
    id: 'Z4', name: 'Hobble & The North Pass', act: 'Act II', levels: [15, 20],
    cx: -550, cz: -1400, hw: 550, hd: 750,
    spawn: [-550, -960], baseElev: 22, hillAmp: 12,
    groundCol: 0x4f504a, accentCol: 0x6c6a62, fogTint: 0x87909c, fogBoost: 0.18,
    trees: ['tree_black_pine_lod0', 'tree_dead_gnarled_lod0'],
    rocks: ['cliff_outcrop_basalt', 'ph_rock_face_cliff', 'rock_boulder_dark'],
    ruins: ['poi_brazen_beacon', 'stairs_stone_flight', 'climbable_rock_lichen', 'poi_turnback_cairn'],
    animals: ['stag', 'wolf', 'deer'],
    passCorridor: { x: -550, zStart: -850, zEnd: -1950, halfWidth: 16, wallModel: 'pass_wall_north_granite', altWall: 'ph_rock_face_cliff' },
    pois: [
      { name: 'Hobble Camp', x: -550, z: -920, model: 'poi_corrick_lantern_post', scale: 1.15 },
      { name: 'North Pass Gate', x: -550, z: -1160, model: 'poi_brazen_beacon', scale: 1.2 },
      { name: 'Granite Steps', x: -545, z: -1380, model: 'stairs_stone_flight', scale: 1.15, climbable: { w: 4.8, d: 7.5, h: 3.1 } },
      { name: 'The Waiting Threshold', x: -550, z: -1620, model: 'poi_turnback_cairn', scale: 1.25 },
      { name: 'Summit Cairn', x: -550, z: -1880, model: 'poi_speaking_stones', scale: 1.15 }
    ]
  },
  {
    id: 'Z5', name: 'The Outer Hush & Outstare', act: 'Act III', levels: [21, 28],
    cx: -550, cz: -2850, hw: 800, hd: 700,
    spawn: [-550, -2450], baseElev: 30, hillAmp: 10,
    groundCol: 0x9aa8b8, accentCol: 0x76899e, fogTint: 0x9db4cc, fogBoost: 0.25,
    trees: ['tree_black_pine_lod0', 'tree_dead_gnarled_lod0'],
    rocks: ['glacier_ice_spire', 'climbable_ice_shelf', 'rock_boulder_dark'],
    ruins: ['stairs_ice_carved', 'poi_speaking_stones', 'poi_brazen_beacon'],
    animals: ['wolf', 'stag'],
    pois: [
      { name: 'Outstare Ridge', x: -550, z: -2420, model: 'poi_brazen_beacon', scale: 1.2 },
      { name: 'Glacier Shelf', x: -340, z: -2700, model: 'climbable_ice_shelf', scale: 1.2, climbable: { w: 6.2, d: 5.0, h: 2.4 } },
      { name: 'Frozen Choir', x: -780, z: -2880, model: 'poi_speaking_stones', scale: 1.25 },
      { name: 'Rime-Steps', x: -520, z: -3120, model: 'stairs_ice_carved', scale: 1.15, climbable: { w: 4.5, d: 7.2, h: 3.0 } },
      { name: 'Hush Watch', x: -240, z: -3280, model: 'glacier_ice_spire', scale: 1.4 }
    ]
  },
  {
    id: 'Z6', name: 'Melt-Tunnels & Outer Vaelmyr', act: 'Act III', levels: [29, 35],
    cx: -450, cz: -4200, hw: 750, hd: 650,
    spawn: [-450, -3850], baseElev: 34, hillAmp: 11,
    groundCol: 0x8ea3b5, accentCol: 0xbec7cf, fogTint: 0x8faac2, fogBoost: 0.22,
    trees: ['tree_dead_gnarled_lod0'],
    rocks: ['glacier_ice_spire', 'climbable_ice_shelf'],
    ruins: ['vaelmyr_marble_colonnade', 'stairs_ice_carved', 'poi_vaelmyr_crown_spire'],
    animals: ['wolf'],
    pois: [
      { name: 'Melt-Tunnel Mouth', x: -450, z: -3820, model: 'stairs_ice_carved', scale: 1.2, climbable: { w: 4.8, d: 7.4, h: 3.0 } },
      { name: 'Marble Causeway', x: -450, z: -4140, model: 'vaelmyr_marble_colonnade', scale: 1.25 },
      { name: 'Outer Vaelmyr Spire', x: -450, z: -4460, model: 'poi_vaelmyr_crown_spire', scale: 1.2 },
      { name: 'Shattered Rotunda', x: -820, z: -4280, model: 'ruin_cathedral_nave', scale: 1.0 }
    ]
  },
  {
    id: 'Z7', name: 'The Salt Pass', act: 'Act IV', levels: [36, 39],
    cx: 1350, cz: -50, hw: 500, hd: 650,
    spawn: [1350, 320], baseElev: 16, hillAmp: 11,
    groundCol: 0x999282, accentCol: 0x7a7365, fogTint: 0xb0a998, fogBoost: 0.14,
    trees: ['tree_twisted_moor_lod0', 'tree_dead_gnarled_lod0'],
    rocks: ['ph_coastal_cliff', 'ph_stratified_cliff', 'rock_boulder_dark'],
    ruins: ['stairs_stone_flight', 'climbable_rock_lichen', 'poi_turnback_cairn'],
    animals: ['stag', 'wolf'],
    passCorridor: { x: 1350, zStart: 420, zEnd: -580, halfWidth: 15, wallModel: 'pass_wall_salt_sheer', altWall: 'ph_coastal_cliff' },
    pois: [
      { name: 'Salt-Cut Approach', x: 1350, z: 280, model: 'poi_turnback_cairn', scale: 1.15 },
      { name: 'Limestone Narrows', x: 1350, z: -40, model: 'stairs_stone_flight', scale: 1.15, climbable: { w: 4.8, d: 7.4, h: 3.1 } },
      { name: 'Sheer Overlook', x: 1350, z: -380, model: 'poi_brazen_beacon', scale: 1.2 }
    ]
  },
  {
    id: 'Z8', name: 'Ruined Ostrand & The Sealed Works', act: 'Act IV', levels: [40, 45],
    cx: 1600, cz: -1350, hw: 750, hd: 650,
    spawn: [1520, -1050], baseElev: 8, hillAmp: 7,
    groundCol: 0x626b62, accentCol: 0x4b7068, fogTint: 0x899e9b, fogBoost: 0.18,
    trees: ['tree_twisted_moor_lod0', 'tree_black_pine_lod0'],
    rocks: ['ph_coastal_cliff', 'sea_stack_coastal', 'rock_boulder_mossy'],
    ruins: ['ostrand_verdigris_dome', 'ruin_aqueduct_arch', 'ruin_cathedral_nave', 'stairs_stone_flight'],
    animals: ['horse', 'deer', 'hound'],
    pois: [
      { name: 'Ostrand Verdigris Dome', x: 1560, z: -1180, model: 'ostrand_verdigris_dome', scale: 1.25 },
      { name: 'The Sealed Works', x: 1920, z: -1380, model: 'ruin_aqueduct_arch', scale: 1.3 },
      { name: 'Tide-Steps', x: 1360, z: -1480, model: 'stairs_stone_flight', scale: 1.15, climbable: { w: 4.8, d: 7.4, h: 3.0 } },
      { name: 'Harbor Basilica', x: 1680, z: -1680, model: 'ruin_cathedral_nave', scale: 1.05 }
    ]
  },
  {
    id: 'Z9', name: 'Cullow & The Sea-Cliffs', act: 'Act IV', levels: [46, 48],
    cx: 2150, cz: -2500, hw: 600, hd: 500,
    spawn: [2050, -2350], baseElev: 18, hillAmp: 12,
    groundCol: 0x5c6954, accentCol: 0x737066, fogTint: 0x94a8b3, fogBoost: 0.15,
    trees: ['tree_twisted_moor_lod0', 'tree_black_pine_lod0'],
    rocks: ['sea_stack_coastal', 'ph_coastal_cliff', 'ph_stratified_cliff'],
    ruins: ['poi_brazen_beacon', 'climbable_rock_lichen', 'ruin_wall_broken'],
    animals: ['stag', 'horse', 'deer'],
    pois: [
      { name: 'Cullow Headland', x: 2080, z: -2420, model: 'poi_brazen_beacon', scale: 1.25 },
      { name: 'Sea-Stack Overlook', x: 2380, z: -2620, model: 'sea_stack_coastal', scale: 1.3 },
      { name: 'Cliffside Ledges', x: 1920, z: -2680, model: 'climbable_rock_lichen', scale: 1.2, climbable: { w: 6.0, d: 5.5, h: 2.8 } }
    ]
  },
  {
    id: 'Z10', name: 'The Vessmoor Under Siege', act: 'Act V', levels: [49, 53],
    cx: -2100, cz: -550, hw: 800, hd: 700,
    spawn: [-1950, -350], baseElev: 11, hillAmp: 8,
    groundCol: 0x423d38, accentCol: 0x5e4a3e, fogTint: 0x6e5f58, fogBoost: 0.30,
    trees: ['tree_dead_gnarled_lod0', 'tree_twisted_moor_lod0'],
    rocks: ['rock_boulder_dark', 'cliff_outcrop_basalt'],
    ruins: ['ruin_wall_broken', 'ruin_brick_kiln_wall', 'poi_brazen_beacon', 'stairs_stone_flight'],
    animals: ['wolf', 'hound'],
    pois: [
      { name: 'Siege Bastion', x: -1950, z: -420, model: 'ruin_brick_kiln_wall', scale: 1.3 },
      { name: 'Signal Pyre', x: -2240, z: -640, model: 'poi_brazen_beacon', scale: 1.25 },
      { name: 'Breach Steps', x: -1760, z: -780, model: 'stairs_stone_flight', scale: 1.2, climbable: { w: 4.8, d: 7.4, h: 3.1 } }
    ]
  },
  {
    id: 'Z11', name: 'The Ice-Break Road & Melting Hush', act: 'Act V', levels: [54, 58],
    cx: 850, cz: -3050, hw: 750, hd: 700,
    spawn: [850, -2550], baseElev: 28, hillAmp: 12,
    groundCol: 0x8ea1b3, accentCol: 0x5d6e7d, fogTint: 0x8da4ba, fogBoost: 0.24,
    trees: ['tree_black_pine_lod0', 'tree_dead_gnarled_lod0'],
    rocks: ['glacier_ice_spire', 'climbable_ice_shelf', 'cliff_outcrop_basalt'],
    ruins: ['stairs_ice_carved', 'poi_turnback_cairn', 'poi_brazen_beacon'],
    animals: ['wolf', 'stag'],
    passCorridor: { x: 850, zStart: -2450, zEnd: -3650, halfWidth: 16, wallModel: 'pass_wall_ice_break', altWall: 'glacier_ice_spire' },
    pois: [
      { name: 'Ice-Break Mouth', x: 850, z: -2580, model: 'poi_brazen_beacon', scale: 1.2 },
      { name: 'Glacial Narrows', x: 850, z: -2950, model: 'stairs_ice_carved', scale: 1.2, climbable: { w: 4.8, d: 7.4, h: 3.0 } },
      { name: 'Thaw Cairn', x: 850, z: -3380, model: 'poi_turnback_cairn', scale: 1.2 }
    ]
  },
  {
    id: 'Z12', name: 'The Drowned Halls of Vaelmyr', act: 'Act V', levels: [59, 60],
    cx: 850, cz: -4450, hw: 650, hd: 600,
    spawn: [850, -4120], baseElev: 36, hillAmp: 9,
    groundCol: 0xa6b2bd, accentCol: 0xc8d0d6, fogTint: 0x8b9eb0, fogBoost: 0.20,
    trees: ['tree_dead_gnarled_lod0'],
    rocks: ['glacier_ice_spire', 'cliff_outcrop_basalt'],
    ruins: ['vaelmyr_marble_colonnade', 'ruin_cathedral_nave', 'poi_vaelmyr_crown_spire', 'poi_empty_throne_dais'],
    animals: ['stag'],
    pois: [
      { name: 'Vaelmyr Colonnade', x: 850, z: -4180, model: 'vaelmyr_marble_colonnade', scale: 1.3 },
      { name: 'The Crown Spire', x: 850, z: -4450, model: 'poi_vaelmyr_crown_spire', scale: 1.3 },
      { name: 'The Empty Throne Dais', x: 850, z: -4720, model: 'poi_empty_throne_dais', scale: 1.25 }
    ]
  }
];

// Only these two routes stay sealed until after level 60
export const SEALED_PASSES = [
  { name: 'Ulgrath Mountain Pass', x: -1290, z: 1100, rot: Math.PI / 2, radius: 14, note: 'Ulgrath Mountain Pass is sealed until after Level 60.' },
  { name: 'The Sea Road', x: 2680, z: -2920, rot: -Math.PI / 4, radius: 14, note: 'The Sea Road is sealed until after Level 60.' }
];

export function zoneById(id) {
  return ZONES.find((z) => z.id === id) || ZONES[0];
}

export function zoneAt(x, z) {
  let best = ZONES[0], bestD = 1e12;
  for (const zDef of ZONES) {
    const dx = Math.max(0, Math.abs(x - zDef.cx) - zDef.hw);
    const dz = Math.max(0, Math.abs(z - zDef.cz) - zDef.hd);
    const d = dx * dx + dz * dz;
    if (d < bestD) { bestD = d; best = zDef; }
  }
  return best;
}
