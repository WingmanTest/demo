# STILL HERE — Open World Level Design Draft (Levels 1–60)

**Status:** LAYOUT DRAFT (Rev 4 — Open Travel Across Level Zones) for user review and approval (Dec 18, 2026). Nothing is built into the game or deployed.
**Scope:** Full main-story open world (Levels 1–60), structured as gigantic Guild Wars 2–style level-banded zones with wide-open roaming, branching side trails and loops, rich organic terrain, real elevation/altitude traversal, towering mountain passes, and a full day/night cycle (while keeping the locked prologue at night and untouched).
**Canon & Story Sources:** `canon_overrides.md`, `story/campaign_1_to_60_v1_draft.md` (draft pending user approval), `story/main_cast_v1_draft.md`, `story/main_arcs_v3_final.md`, `story/race_lore_v3_final.md`, `story/what_death_is_now_v1.md`, and existing prologue/hub reference `levels/LAYOUT.md`.
**Conventions:**
- Coordinates: right-handed, Y-up, `-Z` = North (screen up), `+X` = East (screen right). Units are metres.
- Scale anchor: Burden character = **1.92 m** tall.
- Movement speeds (from `levels/LAYOUT.md`): Run = **4.2 m/s** (`252 m/min`). Laden carry walk (carrying Deathless/bundles during pass-clearing) = **1.7 m/s** (`102 m/min`).
- Naming rule: Every newly invented POI or landmark name is marked with an asterisk (**`*`**) and is **swappable**. All existing campaign/lore names (including *The Bog-Bed Raid*, *The Surging Pile*, *The Listening Vault*, *The Night of No Stars*, *The Salt Pass*, *The Ice-Break Road*, *Kethari*, and *Vaelori*) are preserved verbatim.
- **No animals** appear anywhere in this open-world layout, enemy roster, art notes, or set dressing.

---

## 1. World Scale & GW2-Style Zone Table (Levels 1–60)

The world spans approximately **6,400 m (West–East) × 7,600 m (South–North)** (~**48.6 km²** total continental span including mountain barriers and coastal sea margins), containing **~20.84 km² of directly playable open-world terrain** divided into **12 gigantic Guild Wars 2–style level-banded zones** holding **84 POIs** (6–8 per zone, plus the existing untouched **Pye's Bend** solo prologue instance = **13 zones total**).

Every integer level from **1 to 60** is covered with **zero gaps**. Act-level ranges come directly from `campaign_1_to_60_v1_draft.md`; where an Act is split into 2–3 open-world zones for GW2-style progression and spacious roaming, the sub-zone level splits below were assigned to match the draft's chapter level bands.

Zone edges use **organic natural terrain** (deep sunken mire, shale ridges, moorland rivers, volcanic ash-cliffs, open sea, glacial drops, and mountain massifs) rather than artificial fences — except where story mountain passes (*North Pass*, *Salt Pass*, *Ice-Break Road*) are the intended bottleneck routes. Zone edges and passes are level bands and terrain only: they never gate travel (see Section 1a).

| ID | Zone Name | Act | Level Range | Size (W × D) | Playable Area | POIs | Connections |
|---|---|---|---|---|---|---|---|
| **P** | **Pye's Bend** *(existing solo prologue; untouched)* | Prologue | **Lvl 1** | 92 × 174 m | 0.016 km² | — | Exits north to **Z1** after Reprieve 1 |
| **Z1** | **Corrick & Southern Vessmoor** *(Hub, Farmlands, Ruined Estate)* | Act I | **Lvl 1–5** | 1,300 × 1,100 m | 1.43 km² | **8** | S: Pye's Bend; E: **Z2**; N: **Z3**; W: **Ulgrath Pass (SEALED Post-60)** |
| **Z2** | **Vessmoor Bog-Beds & Colony Garrison** | Act I | **Lvl 6–10** | 1,400 × 1,100 m | 1.54 km² | **7** | W: **Z1**; N: **Z3**; E: **Z7 (Salt Pass)** |
| **Z3** | **The Burned Capital** *(Old Ennar Ruins)* | Act II | **Lvl 11–14** | 1,400 × 1,200 m | 1.68 km² | **7** | S: **Z1 & Z2**; N: **Z4** |
| **Z4** | **Hobble & The North Pass** | Act II | **Lvl 15–20** | 1,100 × 1,500 m | 1.65 km² | **8** | S: **Z3**; N (via **North Pass**): **Z5** |
| **Z5** | **The Outer Hush & Outstare** | Act III | **Lvl 21–28** | 1,600 × 1,400 m | 2.24 km² | **7** | S (via **North Pass**): **Z4**; N: **Z6** |
| **Z6** | **Melt-Tunnels & Outer Vaelmyr** | Act III | **Lvl 29–35** | 1,500 × 1,300 m | 1.95 km² | **7** | S: **Z5**; Act V route east to **Z11** |
| **Z7** | **The Salt Pass** *(Coastal Mountain Pass)* | Act IV | **Lvl 36–39** | 1,000 × 1,300 m | 1.30 km² | **6** | W: **Z2**; E: **Z8** |
| **Z8** | **Ruined Ostrand & The Sealed Works** | Act IV | **Lvl 40–45** | 1,500 × 1,300 m | 1.95 km² | **7** | W (via **Salt Pass**): **Z7**; N: **Z9** |
| **Z9** | **Cullow & The Sea-Cliffs** | Act IV | **Lvl 46–48** | 1,200 × 1,000 m | 1.20 km² | **6** | S: **Z8**; NE: **The Sea Road (SEALED Post-60)** |
| **Z10** | **The Vessmoor Under Siege** *(Act V War-State Zone)* | Act V | **Lvl 49–53** | 1,600 × 1,400 m | 2.24 km² | **7** | Interior: **Corrick**; N (retaken **North Pass**): **Z11** |
| **Z11** | **The Ice-Break Road & Melting Hush** | Act V | **Lvl 54–58** | 1,500 × 1,400 m | 2.10 km² | **7** | S (retaken **North Pass**): **Z10**; N: **Z12** |
| **Z12** | **The Drowned Halls of Vaelmyr** | Act V | **Lvl 59–60** | 1,300 × 1,200 m | 1.56 km² | **7** | S: **Z11**; Epilogue return to **Corrick** (*Quiet Morning*) |

*Note on Chapter 2 (Lvl 5–7):* Starts at the eastern edge of **Z1** (Corrick, Lvl 5) and crosses seamlessly over *Half-Mile Causeway* `*` into **Z2** (Vessmoor Bog-Beds, Lvl 6–10).

### 1a. Open Travel Across Level Zones (User, Dec 18, 1:53 AM PT)

The user asked for this to be added to the draft: *"Yes add to draft. Don't include staying closed til cleared I want there to be the openness of the game."*

1. **No level gates.** The world is open to travel across level zones. A low-level player can walk into a much higher-level zone — for example, a level 10 player stumbling into level 40 territory. There are no level gates, level checks, or invisible walls between the level-banded zones. The level ranges in the zone table describe where a zone's content and enemies sit, not who may enter.
2. **Enemies keep their zone's level.** Enemies in a higher-level zone keep that zone's level, so an underleveled player who wanders in can be killed by them. The danger of high-level enemies is the only deterrent; nothing stops the player from going there.
3. **The three story passes are always traversable.** The **North Pass**, **The Salt Pass** and **The Ice-Break Road** stay traversable regardless of story progress. They do **not** stay closed until cleared. The pass-clearing events (Ch. 6 Pass-Clearing #1 at The Waiting, Ch. 11 Pass-Clearing #2 at *Brine-Cut* `*`, Ch. 16 Pass-Clearing #3 at *Rift-Walk* `*`) remain story events and shared MMO efforts, but they are **not access locks**. The Waiting and any crowned dead in the passes stay as story content; they may be dangerous to fight through, but they never stop a player from walking through the pass. A path through or around them is always walkable.
4. **Story phasing never blocks entry.** If Act V zones (**Z10–Z12**) or shared spaces such as Corrick and the North Pass are story-phased, phasing may change story state, appearance, NPCs, or events, but it never blocks a player from walking into those areas.
5. **Post-60 sealed routes.** **Ulgrath Pass** and **The Sea Road** remain marked sealed post-60, unchanged (see Open Question 6).

---

## 2. Travel Distances & Route Matrix

All walking times use the locked run speed of **4.2 m/s** (`252 m/min`). Laden carry times (during Pass-Clearing events) use **1.7 m/s** (`102 m/min`).

| Route | Via | Distance | Run Time (4.2 m/s) | Laden Carry (1.7 m/s) |
|---|---|---|---|---|
| **Pye's Bend → Corrick** | Southern Vessmoor road | ~450 m | ~1.8 min | ~4.4 min |
| **Corrick → Old Colony Garrison** | Half-Mile Causeway `*` & Bog-Beds | ~1,350 m | ~5.4 min | ~13.2 min |
| **Corrick → The Burned Capital (Ash-Market `*`)** | North moor road | ~1,250 m | ~5.0 min | ~12.3 min |
| **Corrick → Six-Penny House** | Burned Capital & Hobble switchbacks | ~2,200 m | ~8.7 min | ~21.6 min |
| **Corrick → North Pass Crest** | Burned Capital, Hobble & North Pass | ~2,900 m | ~11.5 min | ~28.4 min |
| **North Pass Crest → Outstare** | Wind-Glass Shelf `*` & Pale Steps `*` | ~1,100 m | ~4.4 min | ~10.8 min |
| **Outstare → The Listening Vault** | Melt-Tunnels & Crown-Shadow Terrace `*` | ~1,450 m | ~5.8 min | ~14.2 min |
| **Corrick → Ruined Ostrand (Verdigris Square `*`)** | Bog-Beds & **The Salt Pass** | ~3,100 m | ~12.3 min | ~30.4 min |
| **Ruined Ostrand → Cullow Overlook** | Brasswater Stair `*` steps | ~1,050 m | ~4.2 min | ~10.3 min |
| **Corrick → Cullow (Full Eastern Run)** | Bog-Beds, Salt Pass, Ostrand | ~4,150 m | ~16.5 min | ~40.7 min |
| **Corrick → Sunken Throne of Vaelmyr (Act V)** | Retaken North Pass & **Ice-Break Road** | ~5,400 m | ~21.4 min | ~52.9 min |
| **Full South-to-North Spine (Pye's Bend → Vaelmyr)** | Entire main-story spine | **~5,800 m** | **~23.0 min** | **~56.9 min** |

---

## 3. Altitude & Elevation System

Elevation is built around **five clear, mobile-friendly traversal rules** referenced to the **1.92 m Burden** character and **+0 m Bog / Sea Datum** (no jump button needed on iPhone portrait HUD):

1. **Walkable Slopes (0°–26°):** Continuous terrain movement at full `4.2 m/s` speed across rolling hills, Hobble's climb, and glacier shelves.
2. **Steps & Stairs (0.25–0.40 m rise per tread, up to 35°):** Full-speed (`4.2 m/s`) movement with `0.45 m` auto-step clearance, clearly marked with UP/DOWN direction on every Act map.
3. **Climbable Rocks & Ice-Blocks (0.6 m – 1.8 m per ledge, chained up to 6–12 m):** Marked by hand-painted pale lichen streaks (Vessmoor), chalky Vosk hand-faults (Hobble/Ostrand), or chipped blue-ice footholds (Hush). Walking into a marked face triggers an automatic **0.55 s mantle/scramble animation**, opening vertical flanking routes and high overlooks.
4. **One-Way Drop Ledges (2.0 m – 6.0 m drop):** Step or swipe-dodge cleanly off marked drop lips (`2–4 m` = stride landing; `4–6 m` = `0.4 s` roll recovery, **zero fall damage**; `>6 m` = impassable sheer-drop collider).
5. **Sheer Cliffs & Mountain Pass Walls (> 6 m vertical; up to +240 m):** Natural zone boundaries and the towering walls of the three mountain passes.

**Elevation Range:** `+0 m` (Vessmoor bog water / Coastal Sea / Drowned Vaelmyr black water) up to `+184 m` playable glacier ridges and `+240 m` sheer massif pass walls.

---

## 4. Portrait Camera (9:16) & Mountain Pass Visibility Notes

### Locked Camera Geometry (Unchanged)
- **Pitch:** `50°` downward | **FOV:** `47°` vertical | **Distance:** `13.5 m` (character in lower third)
- **Visible flat window:** ~`12.7 m` clear ahead, `4.6 m` wide beside character, `7.8 m` wide at `10 m` ahead, `2.5 m` behind.
- **Curvature:** `k = 0.0205` beyond `3 m` | **Prologue Fog:** `14.5–41 m` view depth.

### Honest Assessment of Tall Pass Walls & Raised Terrain
- Because the top edge of the camera looks down at `26.5°`, objects **directly ahead** taller than ~`4 m` at `8 m` away exit the top of the frame, and curvature `k = 0.0205` drops ground past `15 m`.
- **Why Mountain Passes Read as Huge in Portrait 9:16:** In **The North Pass** (`+160–240 m` walls) and **The Ice-Break Road** (`+150–210 m` ice walls), the narrow throats run **North–South (`-Z`)** so the towering walls flank the **left (`-X`) and right (`+X`) edges** of the tall 9:16 portrait screen, rising past the top edge on both sides and framing a narrow slot of sky ahead.
- **Handling East–West Passes (*The Salt Pass*):** Because the camera sits `8.7 m` south (`+Z`) and `10.3 m` above the character, a tall sheer south wall would hide the player. In **The Salt Pass**, the **North Wall** rises sheer to **`+180 m`** behind the road, while the **South Wall** is stepped back as a terraced coastal cliff (**`+45 m`** dropping toward the sea) so the camera stays completely unobstructed.
- **Proposals for User Review (locked settings unchanged):**
  1. **Dither/Alpha Occlusion Cutaway:** `2.5 m` cutaway cylinder around the player whenever foreground cliffs or arches cross the camera ray.
  2. **Open-Zone Daylight Fog & Distant Landmarks:** Test `22–65 m` daylight fog (`18–52 m` night) in open zones while keeping `14.5–41 m` in the locked-night prologue, plus distant landmarks (the Hush wall, Ostrand's domes, Vaelmyr's spires) and distant trees drawn as **real objects placed in the world** — low-poly at range if needed for performance — so they grow closer and move into the scene as the player walks toward them, instead of sitting fixed on the sky (see Section 7).
  3. **Dynamic Zoom-Out Clearance:** Keep pass combat pockets `10–14 m` wide (narrowing to `4–9 m` only in brief traversal throats like *Pinch-Rock* `*` and *Rift-Walk* `*`).

---

## 5. Day/Night Cycle & Fixed-Time Story Moments

- **Prologue (`Pye's Bend`):** Permanently locked to **Night** (untouched).
- **Open World (Acts I–V):** Full **Day/Night Cycle** — proposed **60-minute real-time cycle** (`30 min Day`, `6 min Dusk`, `18 min Night`, `6 min Dawn`).
- **User requirement (Dec 18, 1:19 AM PT):** The day/night cycle must have **beautiful sunrises and sunsets**, and **gradual, flowing transitions** between day, dusk, night and dawn, with **no sudden changes**. Sun and sky colour, light direction and intensity, fog colour, and shadow softness should blend continuously across each phase change, so dawn and dusk read as slow, good-looking sunrises and sunsets rather than switches. Fixed-time story moments ease into their locked look the same way, with no hard cuts.
- **Prologue:** stays locked to **Night**; the sunrise/sunset and transition requirement applies to the open world only.

### Daylight vs. Night Landmark Readability
- **Act I (Vessmoor & Corrick):** *Day* — overcast silver-slate sky, wet black pines, peat-brown bog, green moss, glinting brass on Corrick and Garrison. *Night* — starlit pools ignite like black mirrors, Eryndor Starcaller frame glows, glowing lichen (`#9fe8cc`) guides paths, warm orange lanterns line human stalls.
- **Act II (Burned Capital & North Pass):** *Day* — stark charcoal Ennar ruins against pale bone-lined Hobble; towering granite pass walls catch angled sunlight. *Night* — cold moonlight turns the Waiting silver-white; Six-Penny House glows with warm lamp-lit windows.
- **Act III (The Hush & Frozen Vaelmyr):** *Day* — crisp pale sky, turquoise crevasses, Vaelmyr's white spires ghosting inside translucent ice. *Night* — starlight refracts through glacier walls; Outstare's ice-wall dead are dimly backlit by pale-blue Kethari stillness-lamps.
- **Act IV (Salt Pass, Ostrand & Cullow):** *Day* — stark white salt-crusted cliffs, oxidized verdigris-green domes gleaming over cold foundries, grey ocean surf. *Night* — sea-mist coils through Brine-Cut `*`, green domes silhouette against moonlit surf, cold grey-white crackle around Sealed Works vents.
- **Act V (Siege, Melting Hush & Drowned Vaelmyr):** *Day* — broken storm light on black glacial floodwater and emerged white marble. *Night* — pale Dominion crown-light pulses beneath the flooded halls.

### Fixed-Time Story Moments
| Story Moment | Act / Ch. | Locked Time | Narrative Reason |
|---|---|---|---|
| **Prologue: Still Breathing** | Prologue | Clear Starlit **Night** | Locked canon; starlit pools, glowing lichen, fog |
| **The Bog-Bed Raid** | Act I, Ch. 3 | **Thick Overcast Night** | Clouds weaken Eryndor Starcalling; Kivo lights pitch-torches |
| **The Surging Pile** | Act II, Ch. 6 | **Late Dusk / Gloaming** | Long shadows in North Pass; Dominion pulse visible across the Waiting |
| **The Weight You Choose** (Lvl 40 Spec) | Act IV, Ch. 12 | **Clear Dawn** | Quiet solo rite on *Weighing Ridge* `*` overlooking Ostrand's domes |
| **The Night of No Stars** (Siege Raid) | Act V, Ch. 15 | **Storm-Black Night (Zero Stars)** | Storm clouds strip Starcalling to nothing; lightning flashes |
| **Meltwater** (*Breaking the Hush*) | Act V, Ch. 17 | **Overcast Storm-Day** | Harsh grey daylight on splitting blue ice and black meltwater |
| **Quiet Morning** (Epilogue) | Act V, Ch. 19 | **First Clear Morning / Pale Dawn** | Walking back into Corrick in quiet daylight after Death returns |

---

## 6. Act-by-Act & Zone-by-Zone Breakdown (84 POIs Total)

### Prologue (Level 1 — Existing, Untouched)
- **Pye's Bend** (southern Vessmoor, `92 × 174 m`, locked Night): Existing starting area only; players start with basic clothes and Otis Pye's gifted sword, recover Liddie's satchel, defeat the Two-Voiced Pilgrim, die in the scripted collapse (skipping Last Stand straight into **Reprieve 1**), and walk north into **Corrick**, where armour and loot begin.

### Act I: *Shelfside* `*` (Levels 1–10 | 6–8 hrs | 15 POIs) — Map: `act1_vessmoor_map.png`
- **Z1: Corrick & Southern Vessmoor (Lvl 1–5 | `1,300 × 1,100 m` | 8 POIs)**
  - **Terrain & Loops:** Organic western Farmlands contour hills (`+8–20 m`), black-pine groves, southern peat flats, and a full western roaming loop branching off the main south–north spine.
  - **POIs (8):** **Corrick** (Shared Hub, `+2 m`, 50p/ch, Ch. 1 Otis Pye turn-in), **The Farmlands** (`+8 m`, rolling grain terraces), *Old Threshing Floor* `*` (`+14 m`, stone grain-circle overlook), *Pine-Hush Hollow* `*` (`+6 m`, sunken black-pine clearing with carrier cairns), *Salt-Post* `*` (`+10 m`, old Brazen road-marker near the sealed **Ulgrath Pass**), *Peat-Rack Cut* `*` (`+4 m`, peat cuts & bone-wrapper wool racks), **The Ruined Estate** (`+18 m`, broken manor), *Marrow-Sill* `*` (`+20 m`, open-sky hearth-shelf terrace).
  - **Elevation Traversal:** *Estate Steps* (`+8 → +18 m UP`), *Shale Scramble* (climbable `+2 → +12 m UP`), *Quarry Drop* (one-way `-4 m DOWN`).
- **Z2: Vessmoor Bog-Beds & Colony Garrison (Lvl 6–10 | `1,400 × 1,100 m` | 7 POIs)**
  - **Terrain & Loops:** Irregular eastern starlit bog pools fringed with reeds, deep mire coastline, a full southern bog-bed roaming loop, and the terraced basalt Garrison bluff (`+26 m`).
  - **POIs (7):** *Half-Mile Causeway* `*` (`+1 m`, lantern-lit bog road), **Vessmoor Bog-Beds** (`+0 m`, Ch. 2 Kivo), *Silt-Cradle* `*` (`+0 m`, oldest Eryndor bone-bed basin), **The Bog-Bed Raid** (`+1 m`, Ch. 3 Set Piece — Overcast Night, Fore-Walker), **Old Colony Garrison** (`+26 m`, Ch. 3 Pellam Groat), *Brass Cistern* `*` (`+28 m`, high garrison water-tower terrace), *Reed-Lantern Spit* `*` (`+2 m`, eastern peninsula toward the Salt Pass).
  - **Elevation Traversal:** *Garrison Steps* (`+10 → +26 m UP`), *Bluff Scree* (climbable `+6 → +24 m UP`).

### Act II: *Hobble* `*` (Levels 11–20 | 8–11 hrs | 15 POIs) — Map: `act2_north_pass_map.png`
- **Z3: The Burned Capital (Lvl 11–14 | `1,400 × 1,200 m` | 7 POIs)**
  - **Terrain & Loops:** Moorland river along the south edge, sprawling ruined Ennar masonry blocks, charred pine verges, and twin east/west ruin roaming loops around *Ash-Market* `*`.
  - **POIs (7):** *Ash-Market* `*` (`+8 m`, Ch. 4 Meet Tolv), *Cinder-Steps* `*` (`+20 m`, melted stone amphitheater), *Charred Aqueduct* `*` (`+22 m`, broken high stone bridge), *Turn-Back Cairn* `*` (`+16 m`, pilgrim crutches & boots), *Soot-Garden* `*` (`+10 m`, blackened courtyard of standing star-stones), *Kiln-Cellars* `*` (`+4 m`, sunken ash-jar vaults), *Black-Spire Watch* `*` (`+24 m`, burnt watch-tower overlooking the river).
  - **Elevation Traversal:** *Cinder-Steps* (`+8 → +20 m UP`), *Aqueduct Climb* (climbable `+10 → +22 m UP`).
- **Z4: Hobble & The North Pass (Lvl 15–20 | `1,100 × 1,500 m` | 8 POIs)**
  - **Terrain & Loops:** Climbing moorland foothills (`+20–74 m`) with both a western climbable high scree flank and an eastern carrier camp loop before narrowing between sculpted `+160–240 m` granite massifs.
  - **POIs (8):** **Hobble** (`+26 m`, bone-lined road), *Dryditch Ledge* `*` (`+36 m`, carrier switchback rest ledge), **Six-Penny House** (`+52 m`, Ch. 5 Lvl 15 6-Player Dungeon), *Crutch-Shelf* `*` (`+64 m`, western high scree lookout), *Bier-Hollow* `*` (`+48 m`, eastern carrier staging camp), **The Waiting (North Pass)** (`+78 m`, Ch. 6 Pass-Clearing #1 — story event only; a walkable path through or around the pile keeps the pass open regardless of story progress), *Pinch-Rock* `*` (`+96 m`, 9 m throat — **The Surging Pile** climax in Dusk), **Pass Crest** (`+118 m`, Kethari bones discovery & `flag_north_pass_dead`).
  - **Elevation Traversal:** *Scree Climb* (`+36 → +64 m UP`), *Switchbacks* (stairs `+52 → +74 m UP`), *Ledge Drop* (`-5 m DOWN`).

### Act III: *Behind the Ice* `*` (Levels 21–35 | 10–14 hrs | 14 POIs) — Map: `act3_the_hush_map.png`
- **Z5: The Outer Hush & Outstare (Lvl 21–28 | `1,600 × 1,400 m` | 7 POIs)**
  - **Terrain & Loops:** Layered blue-ice glacier contours, jagged crevasses, sunken *Still-Basin* `*`, and dual west/east roaming loops climbing toward the ice-fall wall.
  - **POIs (7):** *Wind-Glass Shelf* `*` (`+118 m`, Ch. 7 Kethari Stillness ambush & Sela), **Outstare** (`+154 m`, Ch. 8 ice-wall amphitheater, Elder Veyra & Sister Wound), *Pale Steps* `*` (`+136 m`, carved Kethari ice stairs), *Still-Basin* `*` (`+108 m`, windless hollow where sound dies), *Frost-Braid Arch* `*` (`+140 m`, natural blue-ice bridge), *Watch-Cleft* `*` (`+162 m`, western Kethari sentinel ledge), *Rime-Shelves* `*` (`+124 m`, stepped eastern glacier terraces).
  - **Elevation Traversal:** *Pale Steps* `*` (`+118 → +154 m UP`), *Ice Scramble* (climbable `+108 → +136 m UP`).
- **Z6: Melt-Tunnels & Outer Vaelmyr (Lvl 29–35 | `1,500 × 1,300 m` | 7 POIs)**
  - **Terrain & Loops:** Translucent ice-fall caverns opening onto a wide glacier basin where Vaelmyr's white spires glow inside amber-clear ice, with western and eastern flank loops around the central vault.
  - **POIs (7):** **The Melt-Tunnels** (`+142 m`), *Drip-Galleries* `*` (`+158 m`, multi-tier ice caverns), *Crown-Shadow Terrace* `*` (`+172 m`, Outer Spires overlook), *Amber-Spire Basin* `*` (`+164 m`, western translucent ice-flat), *Kneeler's Alcove* `*` (`+178 m`, eastern Kneeler ledge), **The Listening Vault** (`+162 m`, Ch. 9 Lvl 30–32 6-Player Dungeon; King Marveth reveal), **Throne Ice-Wall** (`+166 m`, Ch. 10 **Reprieve 2** — Scripted Death).
  - **Elevation Traversal:** *Tunnel Stairs* (`+142 → +176 m UP`), *Crevasse Climb* (`+160 → +184 m UP`), *Melt-Chute* (`-6 m DOWN`).

### Act IV: *Empty Seat* `*` (Levels 36–48 | 9–13 hrs | 19 POIs) — Map: `act4_ostrand_map.png`
- **Z7: The Salt Pass (Lvl 36–39 | `1,000 × 1,300 m` | 6 POIs)**
  - **Terrain & Loops:** Winding coastal limestone gorge hugged by a **`+180 m` sheer north salt wall** and **`+45 m` terraced south coastal cliff**, with both a high northern climbable salt-pan shelf and a southern sea-spray overlook loop.
  - **POIs (6):** *Brine-Gate* `*` (`+24 m`), *Brine-Cut* `*` (`+34 m`, Ch. 11 Pass-Clearing #2 — story event only; the Salt Pass stays traversable regardless of story progress), *Salt-Pan Ledge* `*` (`+44 m`, climbable north rock shelf), *Spray-Drop* `*` (`+28 m`, south sea-cliff overlook), *Carrier's Niche* `*` (`+38 m`, sheltered overhang), *Tide-Stairs* `*` (`+34 → +22 m DOWN`, coastal steps into Ostrand).
- **Z8: Ruined Ostrand & The Sealed Works (Lvl 40–45 | `1,500 × 1,300 m` | 7 POIs)**
  - **Terrain & Loops:** Irregular coastal peninsula covered in Brazen Empire ruin footprints, collapsed green-patina brass domes, southern drowned piers, and full concentric roaming loops.
  - **POIs (7):** *Weighing Ridge* `*` (`+56 m`, Ch. 12 Lvl 40 Permanent Specialization — Clear Dawn), *Verdigris Square* `*` (`+22 m`, Empty Throne), **The Sealed Works** (`+4 m` below square, Ch. 13 Lvl 41–45 6-Player Dungeon; Magda Vetch), *Cold Foundries* `*` (`+26 m`), *Drowned Piers* `*` (`+2 m`, half-drowned southern stone piers), *Grant-Hall Steps* `*` (`+38 m`, broken northwest senate stairs), *Ash-Slag Terraces* `*` (`+30 m`, eastern foundry ridges).
  - **Elevation Traversal:** *Ridge Climb* (`+24 → +56 m UP`), *Slag Drop* (`-4 m DOWN`).
- **Z9: Cullow & The Sea-Cliffs (Lvl 46–48 | `1,200 × 1,000 m` | 6 POIs)**
  - **Terrain & Loops:** Sweeping `+54–68 m` ocean headland with eastern cliffside trails, climbable sea-stacks, and western watch-beacon ridge.
  - **POIs (6):** *Brasswater Stair* `*` (`+54 m`, stair climb from Ostrand), **Cullow** (`+64 m`, Ch. 14 Lady Vessara), *Bell-Drop* `*` (`+68 m`, sheer cliff & unhung warning bell), *Low-Tide Stacks* `*` (`+14 m`, eastern sea-stack ledges), *Brazen Beacon* `*` (`+58 m`, ruined Brazen watch-beacon), *Choked Arch* `*` (`+46 m`, gateway to **The Sea Road — SEALED Post-60**).
  - **Elevation Traversal:** *Brasswater Stair* (`+22 → +54 m UP`), *Sea-Stack* climb (`+38 → +64 m UP`).

### Act V: *Quiet Morning* `*` (Levels 49–60 | 9–14 hrs | 21 POIs) — Map: `act5_quiet_morning_map.png`
- **Z10: The Vessmoor Under Siege (Lvl 49–53 | `1,600 × 1,400 m` | 7 POIs)**
  - **Terrain & Loops:** Wide multi-front war-state moorland (NOT a corridor!) with western hill barricades, eastern bog redoubts, northern Vosk fault-line traps, and full flanking loops around Corrick's *Mud-Line* `*` trench ring.
  - **POIs (7):** **Corrick (Besieged Hub)** (`+2 m`, Ch. 19 *Quiet Morning* Epilogue), *Mud-Line* `*` (`+6 m`, Ch. 15 **The Night of No Stars** 20-Player Siege Raid — Storm-Black Night), **South Gate (Liddie Pye)** (`+4 m`, closes Prologue satchel arc), *Sodwall Front* `*` (`+10 m`, 50-Player World Boss front), *Bog-Torch Redoubt* `*` (`+3 m`, eastern Eryndor torch-line), *Vosk Break-Wall* `*` (`+14 m`, Tolv's north ridge trap), *Split Flank* `*` (`+28 m`, North Pass approach in the Act V story state; the pass is walkable in every story state).
  - **Elevation Traversal:** *Berm Mantle* (climbable `+2 → +6 m UP`).
- **Z11: The Ice-Break Road & Melting Hush (Lvl 54–58 | `1,500 × 1,400 m` | 7 POIs)**
  - **Terrain & Loops:** Towering `+150–210 m` cracked blue-ice canyon walls flanking *Rift-Walk* `*`, split by branching black meltwater cataracts and bypassed by western climbable ice-shelves and eastern ridge loops.
  - **POIs (7):** *Rift-Walk* `*` (`+112 m`, **The Ice-Break Road**, Ch. 16 Pass-Clearing #3 — story event only; the Ice-Break Road stays traversable regardless of story progress), *Calving Shelf* `*` (`+128 m`, western climbable ice-block flank), *Freed-Bone Flats* `*` (`+96 m`, western meltwater basin), *Shatter-Spur* `*` (`+136 m`, eastern ridge), *Thaw-Gate Arch* `*` (`+118 m`, cracking glacial bridge), *Black-Run* `*` (`+106 m`, Ch. 17 **Breaking the Hush** 6-Player Dungeon & **Meltwater**), *Sela's Overlook* `*` (`+130 m`, staging ledge above Vaelmyr).
  - **Elevation Traversal:** *Ice Steps* (climbable `+112 → +128 m UP`), *Thawed Steps* (stairs `+134 → +106 m DOWN`).
- **Z12: The Drowned Halls of Vaelmyr (Lvl 59–60 | `1,300 × 1,200 m` | 7 POIs)**
  - **Terrain & Loops:** Broad flooded black-water city basin with emerged dry white-marble islands, western cloister loops, eastern terraced rings, and multiple approaches to the sunken throne.
  - **POIs (7):** *Sunken Causeway* `*` (`+2 m`), *Spire-Ring* `*` (`+12 m`, dry eastern staging ring), *Marble Colonnade* `*` (`+8 m`, broken western colonnade), *Drowned Belfry* `*` (`+16 m`, northwest marble tower), *Crown-Well Court* `*` (`+0 m`, flooded outer courtyard), **Sunken Throne Hall** (`+0 m`, Ch. 18 Final 20-Player Raid vs. **King Marveth**), **Throne Sanctum — Reprieve 3** (`+2 m`, Scripted Death releasing Death → Return of Death).
  - **Elevation Traversal:** *Spire Stairs* (`+2 → +12 m UP`), *Court Drop* (`-5 m DOWN`).

---

## 7. iPhone Safari Performance Architecture

1. **Streamed Zone Channels (~50 Players/Channel):** Each of the 12 open-world zones (Z1–Z12) is its own asset bundle and ~50-player channel, never loading the full continent into Safari WebGL memory.
2. **`128 × 128 m` Terrain Chunks + Curvature Culling:** Curvature `k = 0.0205` + fog (`41–65 m`) keeps only **4–9 chunks** active on GPU at any time.
3. **Instanced Props:** Pines, reeds, ruins, and ice blocks use `THREE.InstancedMesh` + KTX2 textures.
4. **Distant Trees & Landmarks — Future Request (Dec 18, 1:20 AM PT):** The user noted that the current build's skybox shows trees on the horizon that don't move, and wants far-off trees to eventually move into frame and into the world as you walk, for immersion. So distant trees and landmarks (the Hush wall, Ostrand's domes, Vaelmyr's spires, treelines) should eventually be **real objects placed in the world**, not fixed sky-band or skybox silhouettes: they come closer, shift with parallax, and enter the scene as the player walks toward them. To stay practical on iPhone Safari, far objects can use low-poly (LOD) versions or instanced meshes, with more chunks streamed along the view direction beyond the usual fog range, and swap to full detail as they come near. This is a future request; nothing in the game is changed by this draft.

---

## 8. Complete List of New Swappable Names (`*` — 64 new POI names, plus the Act I title *Shelfside*, Rev 3 Naming Pass)

- **Act I (9 POIs, plus the Act I title *Shelfside*):** *Peat-Rack Cut* `*`, *Old Threshing Floor* `*`, *Marrow-Sill* `*`, *Pine-Hush Hollow* `*`, *Salt-Post* `*`, *Half-Mile Causeway* `*`, *Brass Cistern* `*`, *Silt-Cradle* `*`, *Reed-Lantern Spit* `*` (+ Act title *Shelfside* `*`)
- **Act II (11):** *Ash-Market* `*`, *Cinder-Steps* `*`, *Charred Aqueduct* `*`, *Turn-Back Cairn* `*`, *Soot-Garden* `*`, *Kiln-Cellars* `*`, *Black-Spire Watch* `*`, *Dryditch Ledge* `*`, *Crutch-Shelf* `*`, *Bier-Hollow* `*`, *Pinch-Rock* `*`
- **Act III (10):** *Wind-Glass Shelf* `*`, *Pale Steps* `*`, *Still-Basin* `*`, *Frost-Braid Arch* `*`, *Watch-Cleft* `*`, *Rime-Shelves* `*`, *Drip-Galleries* `*`, *Crown-Shadow Terrace* `*`, *Amber-Spire Basin* `*`, *Kneeler's Alcove* `*`
- **Act IV (17):** *Brine-Gate* `*`, *Brine-Cut* `*`, *Salt-Pan Ledge* `*`, *Spray-Drop* `*`, *Carrier's Niche* `*`, *Tide-Stairs* `*`, *Weighing Ridge* `*`, *Verdigris Square* `*`, *Cold Foundries* `*`, *Drowned Piers* `*`, *Grant-Hall Steps* `*`, *Ash-Slag Terraces* `*`, *Brasswater Stair* `*`, *Bell-Drop* `*`, *Low-Tide Stacks* `*`, *Brazen Beacon* `*`, *Choked Arch* `*`
- **Act V (17):** *Mud-Line* `*`, *Sodwall Front* `*`, *Bog-Torch Redoubt* `*`, *Vosk Break-Wall* `*`, *Split Flank* `*`, *Rift-Walk* `*`, *Calving Shelf* `*`, *Freed-Bone Flats* `*`, *Shatter-Spur* `*`, *Thaw-Gate Arch* `*`, *Black-Run* `*`, *Sela's Overlook* `*`, *Sunken Causeway* `*`, *Spire-Ring* `*`, *Marble Colonnade* `*`, *Drowned Belfry* `*`, *Crown-Well Court* `*`

*(Note: Campaign draft names tagged `[SWAPPABLE]` in Loremaster's draft — Pye's Bend, Corrick, Hobble, Six-Penny House, Outstare, Cullow — remain swappable per the story draft.)*

---

## 9. Source Conflicts Resolved & Open Questions for the User

### Conflicts Resolved
1. **No Animals Rule vs. Prologue / Lore:** Left the locked prologue untouched and excluded **all animals** from the entire open-world layout, POIs, enemies, art notes, and set dressing (0 animals in Acts I–V).
2. **Scripted Reprieve Deaths:** Followed locked `canon_overrides.md` (Dec 15, 9:02 AM) — scripted Reprieves skip Last Stand (without editing old `LAYOUT.md`).
3. **Burned Capital Compass Direction:** Corrected `LAYOUT.md`'s compass typo ("south at z -150") — placed Burned Capital, Hobble, North Pass, and The Hush cleanly **North (`-Z`)** of Corrick.

### Open Questions for the User
1. Approve testing longer open-zone daylight fog (`22–65 m`) while keeping `14.5–41 m` in the night prologue?
2. Does a **60-minute** day/night cycle feel right for iPhone sessions?
3. Should discovered hubs/carrier cairns support GW2-style **waypoints / fast travel** across the ~23-minute world spine?
4. Should Act V zones (**Z10–Z12**) be **story-phased** for Lvl 49–60 players so lower-level players still experience peaceful Corrick and frozen Hush? Any phasing would change story state or appearance only and would never block entry; players of any level can walk into those areas.
5. Any of the new `*` swappable POI names to keep, tweak, or rename?
6. **Post-60 sealed routes vs. openness:** **Ulgrath Pass** and **The Sea Road** are still marked sealed until post-60, as in earlier drafts. They lead out of the Level 1–60 world to later expansion content rather than between level zones, so they were left unchanged, but sealing them does limit how far players can roam. Keep them sealed post-60, or open them too?
