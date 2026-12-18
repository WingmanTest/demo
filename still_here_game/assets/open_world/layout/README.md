# Still Here — Open World Layout Draft (Levels 1–60)

This folder holds the **layout draft** for Still Here's full Level 1–60 open world, pending user review and approval.

**Rev 3 (Dec 18, 2026):** POI naming pass — the peat-cut POI in Z1 is renamed *Peat-Rack Cut* `*`, "The" is dropped from the new POI names, and generic-sounding new names are replaced (all still marked `*` swappable; story and lore names unchanged). The day/night section now records the user's requirement for beautiful sunrises and sunsets with gradual transitions, and the notes record the future request that distant trees and landmarks be real in-world objects rather than fixed sky silhouettes. Nothing here has been built into the game or deployed, and the existing prologue/hub files in `/workspace/still_here/levels/` remain untouched.

**Rev 4 (Dec 18, 2026, 1:53 AM PT):** Open travel added at the user's request. There are no level gates between level-banded zones, so a low-level player can walk into a much higher-level zone, where enemies keep that zone's level and can kill an underleveled player. The North Pass, The Salt Pass and The Ice-Break Road stay traversable regardless of story progress; the pass-clearing events remain story events, not access locks. Story phasing, if used, changes story state or appearance only and never blocks entry. The post-60 sealed Ulgrath Pass and The Sea Road are unchanged and flagged as an open question. See Section 1a of `OPEN_WORLD_LAYOUT.md`. The map images needed no change.

## Files
- **`OPEN_WORLD_LAYOUT.md`** — Full written level-design specification: GW2-style zone table (Levels 1–60, zero gaps), world/region dimensions in metres, travel distances & walking times (`4.2 m/s` run, `1.7 m/s` laden carry), altitude & traversal system, 9:16 portrait camera & mountain pass visibility analysis, day/night cycle & fixed-time story beats, Act I–V breakdowns, iPhone Safari streaming/performance notes, swappable POI list, and open questions.
- **`world_layout.json`** — Machine-readable summary of all 13 zones, bounds, elevation/camera/day-night settings, connections, and POIs.
- **`overview_world_map.png`** — Portrait iPhone-readable top-down overview of the entire main-story world (~6,400 × 7,600 m), showing all 13 zones, level bands, passes, travel distances, and sealed post-60 passes.
- **`act1_vessmoor_map.png`** — Act I (*Shelfside* `*`, Lvl 1–10): Z1 Corrick & Southern Vessmoor + Z2 Vessmoor Bog-Beds & Colony Garrison.
- **`act2_north_pass_map.png`** — Act II (*Hobble* `*`, Lvl 11–20): Z3 The Burned Capital + Z4 Hobble & The North Pass.
- **`act3_the_hush_map.png`** — Act III (*Behind the Ice* `*`, Lvl 21–35): Z5 The Outer Hush & Outstare + Z6 Melt-Tunnels & Outer Vaelmyr.
- **`act4_ostrand_map.png`** — Act IV (*Empty Seat* `*`, Lvl 36–48): Z7 The Salt Pass + Z8 Ruined Ostrand & The Sealed Works + Z9 Cullow & The Sea-Cliffs.
- **`act5_quiet_morning_map.png`** — Act V (*Quiet Morning* `*`, Lvl 49–60): Z10 The Vessmoor Under Siege + Z11 The Ice-Break Road & Melting Hush + Z12 The Drowned Halls of Vaelmyr.

## Conventions
- `-Z` = North (up on maps), `+X` = East (right), `+Y` = elevation in metres above Bog/Sea Datum (`+0 m`).
- `*` marks newly invented POI names that are **swappable**.
- Zero animals appear anywhere in the open-world design.
