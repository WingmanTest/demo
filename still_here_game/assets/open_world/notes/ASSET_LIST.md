# Still Here — Open-World Environment Asset List (Zones Z1–Z12)

This document catalogs the environment assets needed across all **12 approved open-world zones** (Levels 1–60, Rev 4 layout in `/workspace/still_here/levels/open_world/OPEN_WORLD_LAYOUT.md`), giving **every zone its own distinct surface palette** so adjacent zones never look like reused surfaces.

**Status Legend:**
- **Batch 1 (Included in `glbs/`):** Ready for user visual review now (46 GLBs total).
- **Existing Pack:** Available on disk in `game/assets/env/kit.glb`, `quaternius_stylized_nature_megakit.zip`, or `quaternius_fantasy_props_megakit.zip`.
- **Batch 2 (Remaining):** Unique hero structures or zone-specific props queued for after Batch 1 visual approval.

---

## Act I: *Shelfside* (Levels 1–10)

### Z1: Corrick & Southern Vessmoor (Lvl 1–5)
- **Zone Surface Palette:** `forest_ground_04` (moorland), `grassy_cobblestone` (Corrick road/plaza), `mossy_stone_wall` (Ruined Estate), `mossy_rock` (boulders)
- **Batch 1 GLBs:**
  - `terrain_vessmoor_moor.glb` *(New mesh + Poly Haven `forest_ground_04`)*
  - `terrain_corrick_cobble.glb` *(New mesh + Poly Haven `grassy_cobblestone`)*
  - `rock_boulder_mossy.glb` *(Existing pack: Quaternius `Rock_Medium_1.gltf` + Poly Haven `mossy_rock`)*
  - `ph_mossy_boulder_cluster.glb` *(Downloaded CC0 model: Poly Haven `rock_moss_set_01`)*
  - `cliff_outcrop_basalt.glb` *(New — western Farmlands / Estate bluff)*
  - `climbable_rock_lichen.glb` *(New — Shale Scramble `+2 → +12 m UP`)*
  - `sealed_pass_barrier.glb` *(New — Post-60 sealed Ulgrath Pass west gate)*
  - `tree_black_pine_lod0.glb` & `tree_black_pine_lod1.glb` *(Quaternius `Pine_5.gltf` + New 3D distant LOD1 — Pine-Hush Hollow)*
  - `tree_twisted_moor_lod0.glb` & `tree_twisted_moor_lod1.glb` *(Quaternius `TwistedTree_1.gltf` + New 3D distant LOD1)*
  - `ruin_wall_broken.glb` *(New — Ruined Estate broken mossy walls)*
  - `poi_corrick_lantern_post.glb` *(New — Corrick hub & road lanterns)*
  - `poi_turnback_cairn.glb` *(New — Pine-Hush Hollow carrier cairns)*
- **Existing Pack Reuse:** `kit.glb` (`m_farmhouse`, `x_building_home_A/B_red`, `x_building_tavern_red`, `x_well`, `x_fence_wood_straight`, `n_grass_short/wispy`, `n_fern`); Quaternius Fantasy Props (`Stall_Empty`, `Barrel`, `Crate_Wooden`, `Workbench`, `Cart`).
- **Batch 2 Remaining:** Peat-Rack Cut wool/peat drying racks, Old Threshing Floor circular stone grain ring, Salt-Post Brazen road-marker obelisk.

### Z2: Vessmoor Bog-Beds & Colony Garrison (Lvl 6–10)
- **Zone Surface Palette:** `brown_mud_03` (wet glossy peat mire), `castle_wall_slates` (Garrison slate masonry), `weathered_planks` (Half-Mile Causeway), `rocky_terrain_02` (bluff scree)
- **Batch 1 GLBs:**
  - `terrain_bog_mud.glb` *(New mesh + Poly Haven `brown_mud_03`)*
  - `terrain_highland_scree.glb` *(New mesh + Poly Haven `rocky_terrain_02`)*
  - `stairs_stone_flight.glb` *(New — Garrison Steps `+10 → +26 m UP`)*
  - `climbable_rock_lichen.glb` *(New — Bluff Scree `+6 → +24 m UP`)*
  - `causeway_boardwalk.glb` *(New — Half-Mile Causeway bog boardwalk)*
  - `tree_dead_gnarled_lod0.glb` & `tree_dead_gnarled_lod1.glb` *(Quaternius `DeadTree_2.gltf` + New 3D distant LOD1)*
  - `ph_dead_tree_trunk.glb` *(Downloaded CC0 model: Poly Haven `dead_tree_trunk`)*
  - `poi_brazen_beacon.glb` *(New — Brass Cistern / garrison tower silhouette)*
- **Existing Pack Reuse:** `kit.glb` (`h_lantern_standing`, `h_gravemarker_A/B`, `h_bone_A/B/C`, `n_bush`, `n_plant_1/7`, `d_wall_broken`).
- **Batch 2 Remaining:** Starlit bog water plane shader, reed clump clusters for Reed-Lantern Spit, Old Colony Garrison fortified gatehouse & barracks shell, Brass Cistern riveted water tank.

---

## Act II: *Hobble* (Levels 11–20)

### Z3: The Burned Capital (Lvl 11–14)
- **Zone Surface Palette:** `burned_ground_01` (charred ash & scorched earth), `dark_rock` (scorched stone), `castle_brick_broken_06` (burnt brick Kiln-Cellars), `broken_wall` (ruined Ennar masonry)
- **Batch 1 GLBs:**
  - `terrain_burned_ash.glb` *(New mesh + Poly Haven `burned_ground_01`)*
  - `rock_boulder_dark.glb` *(Existing pack: Quaternius `Rock_Medium_3.gltf` + Poly Haven `dark_rock`)*
  - `ruin_aqueduct_arch.glb` *(New — Charred Aqueduct `+22 m` span)*
  - `ruin_brick_kiln_wall.glb` *(New — Kiln-Cellars & Ash-Market burnt brick ruins)*
  - `poi_turnback_cairn.glb` *(New — Turn-Back Cairn landmark)*
  - `tree_dead_gnarled_lod0.glb` & `tree_dead_gnarled_lod1.glb` *(Charred pine verges)*
- **Existing Pack Reuse:** `kit.glb` (`d_wall_cracked`, `d_rubble_large`, `x_building_destroyed`, `d_column`, `d_pillar`); Quaternius Fantasy Props (`Vase_Rubble_Medium`, `Cauldron`, `Barrel_Holder`).
- **Batch 2 Remaining:** Cinder-Steps curved amphitheater tiers, Black-Spire Watch charred watchtower, Soot-Garden standing star-stones, Kiln-Cellars sunken ash-jar props.

### Z4: Hobble & The North Pass (Lvl 15–20)
- **Zone Surface Palette:** `rocky_terrain_02` (foothill scree), `dark_rock` & `rock_face_03` (North Pass `+160–240 m` granite massifs), `castle_wall_slates` (Switchbacks & Six-Penny House)
- **Batch 1 GLBs:**
  - `pass_wall_north_granite.glb` *(New — 18 m modular flanking granite massif wall for 9:16 portrait pass framing)*
  - `ph_rock_face_cliff.glb` *(Downloaded CC0 model: Poly Haven `rock_face_01` — Pinch-Rock & crag flanks)*
  - `stairs_stone_flight.glb` *(New — Switchbacks `+52 → +74 m UP`)*
  - `climbable_rock_lichen.glb` *(New — Scree Climb `+36 → +64 m UP`)*
  - `tree_black_pine_lod0.glb` & `tree_black_pine_lod1.glb` *(Foothill treeline)*
- **Existing Pack Reuse:** `kit.glb` (`h_bone_A/B/C`, `h_ribcage`, `h_skull`, `m_corpse_pile`, `x_tent`, `x_wheelbarrow`, `x_sack`).
- **Batch 2 Remaining:** Six-Penny House 6-player dungeon exterior facade, Bier-Hollow carrier stretcher/cart camp props, Pass Crest Kethari bone-marker arch.

---

## Act III: *Behind the Ice* (Levels 21–35)

### Z5: The Outer Hush & Outstare (Lvl 21–28)
- **Zone Surface Palette:** `ice002` (ambientCG cracked pale blue glacier ice), `snow_02` (wind-scoured glacier snow)
- **Batch 1 GLBs:**
  - `terrain_hush_glacier.glb` *(New mesh + ambientCG `Ice002`)*
  - `glacier_ice_spire.glb` *(New — Wind-Glass Shelf & Rime-Shelves blue-ice outcrops)*
  - `stairs_ice_carved.glb` *(New — Pale Steps `+118 → +154 m UP`)*
  - `climbable_ice_shelf.glb` *(New — Ice Scramble `+108 → +136 m UP`)*
- **Batch 2 Remaining:** Frost-Braid Arch natural ice bridge span, Outstare circular ice-wall amphitheater & Kethari sentinel totems, Still-Basin wind-carved snow depression.

### Z6: Melt-Tunnels & Outer Vaelmyr (Lvl 29–35)
- **Zone Surface Palette:** `ice003` (ambientCG deep slate-blue cavern ice), `marble012` (ambientCG luminous veined white Vaelmyr marble)
- **Batch 1 GLBs:**
  - `terrain_hush_deep_ice.glb` *(New mesh + ambientCG `Ice003`)*
  - `terrain_vaelmyr_marble.glb` *(New mesh + ambientCG `Marble012`)*
  - `vaelmyr_marble_colonnade.glb` *(New — Outer Vaelmyr fractured white-marble colonnades)*
  - `poi_vaelmyr_crown_spire.glb` *(New — Amber-Spire Basin & Crown-Shadow Terrace glowing spire landmark)*
  - `stairs_ice_carved.glb` & `climbable_ice_shelf.glb` *(Tunnel Stairs & Crevasse Climb)*
- **Batch 2 Remaining:** Translucent Melt-Tunnel cavern ribs & icicle clusters, The Listening Vault 6-player dungeon portal, Throne Ice-Wall towering translucent barrier.

---

## Act IV: *Empty Seat* (Levels 36–48)

### Z7: The Salt Pass (Lvl 36–39)
- **Zone Surface Palette:** `marble_rock_01` (pale fractured salt-limestone sheer wall), `sandstone_cracks` (brine-crusted salt pans), `namaqualand_cliff_01` (stratified gorge rock)
- **Batch 1 GLBs:**
  - `terrain_salt_limestone.glb` *(New mesh + Poly Haven `sandstone_cracks`)*
  - `pass_wall_salt_sheer.glb` *(New — 16 m North Salt Wall sheer face, paired with terraced coastal south side for 9:16 camera)*
  - `ph_stratified_cliff.glb` *(Downloaded CC0 model: Poly Haven `namaqualand_cliff_01` — Brine-Cut & Salt-Pan Ledge)*
- **Batch 2 Remaining:** Salt-crust mineral crystal clusters, Carrier's Niche overhanging limestone shelter, Tide-Stairs wet sea-sprayed coastal steps.

### Z8: Ruined Ostrand & The Sealed Works (Lvl 40–45)
- **Zone Surface Palette:** `coast_land_rocks_01` (dark wet coastal bedrock), `green_metal_rust` (verdigris imperial brass domes & throne), `medieval_blocks_05` (senate masonry), `castle_brick_broken_06` (Cold Foundries)
- **Batch 1 GLBs:**
  - `terrain_ostrand_coast.glb` *(New mesh + Poly Haven `coast_land_rocks_01`)*
  - `ostrand_verdigris_dome.glb` *(New — collapsed green-patina imperial dome)*
  - `poi_empty_throne_dais.glb` *(New — Verdigris Square Empty Throne landmark)*
  - `ruin_brick_kiln_wall.glb` *(New — Cold Foundries brick shell)*
  - `causeway_boardwalk.glb` *(New — Drowned Piers half-submerged timber piers)*
- **Existing Pack Reuse:** `kit.glb` (`d_column`, `d_wall_arched`, `d_barrier`); Quaternius Fantasy Props (`Anvil`, `Chain_Coil`, `Crate_Metal`, `Torch_Metal`).
- **Batch 2 Remaining:** The Sealed Works sunken foundry dungeon gate, Weighing Ridge open-sky dawn stone balance monument, Grant-Hall grand broken senate staircase.

### Z9: Cullow & The Sea-Cliffs (Lvl 46–48)
- **Zone Surface Palette:** `coast_sand_rocks_02` (mossy coastal headland turf), `cliff_side` (iron-rust stratified sea-cliffs), `coastal_cliff_01` (photogrammetry sea-cliff rock)
- **Batch 1 GLBs:**
  - `terrain_cullow_headland.glb` *(New mesh + Poly Haven `coast_sand_rocks_02`)*
  - `sea_stack_coastal.glb` *(New — Low-Tide Stacks weathered sea-stack)*
  - `ph_coastal_cliff.glb` *(Downloaded CC0 model: Poly Haven `coastal_cliff_01`)*
  - `poi_brazen_beacon.glb` *(New — Brazen Beacon coastal signal tower)*
  - `sealed_pass_barrier.glb` *(New — Choked Arch gateway to Post-60 sealed Sea Road)*
  - `ruin_aqueduct_arch.glb` *(New — Choked Arch masonry span)*
- **Batch 2 Remaining:** Bell-Drop unhung bronze warning bell frame on cliff lip, Cullow clifftop manor/settlement buildings, ocean surf foam plane.

---

## Act V: *Quiet Morning* (Levels 49–60)

### Z10: The Vessmoor Under Siege (Lvl 49–53)
- **Zone Surface Palette:** `brown_mud_02` (churned war-state trench mud — distinct from Z2's glossy `brown_mud_03`), `weathered_planks` (siege barricades), `broken_wall` (Vosk Break-Wall)
- **Batch 1 GLBs:**
  - Reuses Z1/Z2 moorland & cobble base with siege-state `ruin_wall_broken.glb`, `poi_corrick_lantern_post.glb`, and `tree_black_pine_lod0/lod1.glb`, plus `brown_mud_02` / `brown_mud_rocks_01` in `textures/`.
- **Existing Pack Reuse:** `kit.glb` (`d_barrier`, `x_tent`, `x_weaponrack`, `d_banner_red/brown`, `h_fence_broken`).
- **Batch 2 Remaining:** Mud-Line trench earthworks & spiked timber cheval-de-frise barricades, Sodwall Front earthen rampart, Bog-Torch Redoubt brazier bunker, South Gate fortified Liddie Pye checkpoint.

### Z11: The Ice-Break Road & Melting Hush (Lvl 54–58)
- **Zone Surface Palette:** `ice003` (deep cracked meltwater canyon walls), `rocky_terrain_03` (exposed dark stone under thaw)
- **Batch 1 GLBs:**
  - `pass_wall_ice_break.glb` *(New — 18 m cracked deep-blue ice canyon wall for 9:16 portrait flanking)*
  - `terrain_hush_deep_ice.glb` *(New mesh + ambientCG `Ice003`)*
  - `climbable_ice_shelf.glb` *(New — Ice Steps `+112 → +128 m UP` at Calving Shelf)*
  - `stairs_ice_carved.glb` *(New — Thawed Steps `+134 → +106 m DOWN`)*
- **Batch 2 Remaining:** Thaw-Gate Arch cracking glacial bridge, Black-Run meltwater cataract waterfall mesh & foam shader, floating calving ice-floe slabs.

### Z12: The Drowned Halls of Vaelmyr (Lvl 59–60)
- **Zone Surface Palette:** `marble012` (luminous veined white palace marble) + `marble_01` (flooded courtyard marble flagstones) + black mirror water
- **Batch 1 GLBs:**
  - `terrain_vaelmyr_marble.glb` *(New mesh + ambientCG `Marble012`)*
  - `vaelmyr_marble_colonnade.glb` *(New — Marble Colonnade broken cloister)*
  - `poi_vaelmyr_crown_spire.glb` *(New — Spire-Ring & Drowned Belfry landmark spire)*
  - `poi_empty_throne_dais.glb` *(New — Sunken Throne Hall dais base)*
  - `stairs_stone_flight.glb` *(Spire Stairs `+2 → +12 m UP`)*
- **Batch 2 Remaining:** Sunken Causeway half-flooded marble bridge, Drowned Belfry ruined bell-tower shell, Crown-Well Court flooded basin rim, Sunken Throne Hall (King Marveth 20p raid arena), Throne Sanctum (Reprieve 3) altar.

---

## V2 Quality-Pass Replacements (`v2/glbs/`, Review-Only)

All v1 files remain untouched in `glbs/` and `previews/`. The following **17 revised v2 GLBs** supersede their v1 counterparts:
- **Mountain-Pass Walls (Irregular Photogrammetry Cliffs & Overhangs, Modular):**
  - `v2/glbs/pass_wall_north_granite_v2.glb` (Z4 North Pass — layered Poly Haven `rock_face_01` + `rock_face_03`)
  - `v2/glbs/pass_wall_salt_sheer_v2.glb` (Z7 Salt Pass — layered Poly Haven `namaqualand_cliff_01` + `marble_rock_01`)
  - `v2/glbs/pass_wall_ice_break_v2.glb` (Z11 Ice-Break Road — jagged glacier canyon wall + `Ice003`/`Ice002`)
- **Natural Climbable Ledges (Zero Boxes, Zero White Strips):**
  - `v2/glbs/climbable_rock_lichen_v2.glb` (Z1, Z2, Z4, Z8 — natural stepped rock ledges from Poly Haven `rock_moss_set_01`)
  - `v2/glbs/climbable_ice_shelf_v2.glb` (Z5, Z6, Z11 — natural stepped blue-ice ledges from `rock_face_01` + `Ice002`/`Ice003`)
- **Trees (Matched Decimated LOD1s + Fixed Dark Gnarled Twisted Moor Tree):**
  - `v2/glbs/tree_black_pine_lod0_v2.glb` & `tree_black_pine_lod1_v2.glb` (279 tris)
  - `v2/glbs/tree_dead_gnarled_lod0_v2.glb` & `tree_dead_gnarled_lod1_v2.glb` (426 tris)
  - `v2/glbs/tree_twisted_moor_lod0_v2.glb` & `tree_twisted_moor_lod1_v2.glb` (312 tris — replaced red bush with dark gnarled `CommonTree_3`)
  - *Note (User 2:29 AM PT scope update):* Distant skybox-to-real-tree transition logic is intentionally deferred for later; LOD1s here are previewed purely for visual shape/color consistency.
- **Kitbashed Ruins & Landmarks (Built from `kit.glb` Professional CC0 Assets):**
  - `v2/glbs/ostrand_verdigris_dome_v2.glb` (Z8 — `kit.glb` stone drum + pillars + rubble + ribbed breached verdigris dome)
  - `v2/glbs/poi_brazen_beacon_v2.glb` (Z2, Z9 — `kit.glb` stone tower + rubble + ribbed verdigris brazier cage & glowing embers)
  - `v2/glbs/poi_empty_throne_dais_v2.glb` (Z8, Z12 — stepped dais + `kit.glb` broken pillars/rubble + carved Gothic verdigris imperial throne)
  - `v2/glbs/ruin_aqueduct_arch_v2.glb` (Z3, Z9 — `kit.glb` `h_arch` + `d_pillar` + `d_wall_broken` + `d_rubble_large`)
  - `v2/glbs/vaelmyr_marble_colonnade_v2.glb` (Z6, Z12 — `kit.glb` `d_wall_arched` + `h_pillar` + `d_rubble_half` in veined white `Marble012`)
  - `v2/glbs/poi_corrick_lantern_post_v2.glb` (Z1, Z2, Z10 — `kit.glb` `h_post_lantern`, zero bones/skulls, warm amber glow)

### Open-Travel & Sealed-Pass Verification
- `sealed_pass_barrier.glb` is assigned **ONLY** to **Ulgrath Pass (Z1)** and **The Sea Road / Choked Arch (Z9)**, which stay sealed until after level 60.
- **North Pass (Z4)**, **The Salt Pass (Z7)**, and **The Ice-Break Road (Z11)** stay **open to travel** and never use `sealed_pass_barrier.glb`.

---

## Animated Dark-Fantasy Animals (`animals/`)

> **Canon / Layout Note:** The approved open-world layout file (`/workspace/still_here/levels/open_world/OPEN_WORLD_LAYOUT.md`) still says "no animals" and has **not** been edited. These 6 animated animal species are included per the user's later request on **Dec 18, 2:20 AM PT** as relayed by Prime: *"I forgot about the animals! Make sure to include them into the world"*.

| Asset GLB | Species | Zones | Tris | Size | Scaled Height | Animations Preserved |
|---|---|---|---:|---:|---:|---|
| `animals/animal_horse.glb` | Horse | Z1, Z4, Z10 | 2,262 | 976.3 KB | 1.85 m | 13 clips (Idle, Walk, Gallop, Eating, Attack_Kick, Death, etc.) |
| `animals/animal_cow.glb` | Cow | Z1, Z10 | 2,530 | 891.5 KB | 1.55 m | 13 clips (Idle, Walk, Gallop, Eating, Attack_Headbutt, Death, etc.) |
| `animals/animal_stag.glb` | Stag | Z1, Z2, Z4 | 3,750 | 894.9 KB | 2.15 m | 13 clips (Idle, Walk, Gallop, Eating, Attack_Headbutt, Death, etc.) |
| `animals/animal_deer.glb` | Deer / Doe | Z1, Z2, Z9 | 2,178 | 923.6 KB | 1.45 m | 13 clips (Idle, Walk, Gallop, Eating, Attack_Headbutt, Death, etc.) |
| `animals/animal_wolf.glb` | Wolf | Z2, Z4, Z5 | 2,042 | 874.5 KB | 0.95 m | 12 clips (Idle, Walk, Gallop, Eating, Attack, Death, etc.) |
| `animals/animal_hound.glb` | Moorland Hound (Husky) | Z1, Z4, Z10 | 2,000 | 837.2 KB | 0.90 m | 12 clips (Idle, Walk, Gallop, Eating, Attack, Death, etc.) |
