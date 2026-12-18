# Still Here open-world assets, for Astra

On Dec 18, 2026 at 7:08 AM PT, the user said: "Push into game. I can have Astra fix"

These files are here so Astra can fix the open-world assets. The game code, the prologue, and the playable scenes were not changed by this upload. None of these files is loaded by the game yet.

## Folders

- `models/latest/`: the newest version of each of the 48 open-world models. `notes/LATEST_MODELS.md` says which version each one came from.
- `models/v1/`, `models/v2/`, `models/v3/`, `models/v4/`: every original version, kept for comparison.
- `animals/`: six animated animals: horse, cow, stag, deer, wolf and hound. The user asked on Dec 18 at 2:20 AM PT to include animals in the world. The layout files in `layout/` still say no animals, and the user's later request takes precedence.
- `textures/jpg/` and `textures/ktx2/`: 32 PBR texture sets sized for iPhone.
- `textures/raw/`: the original downloaded texture sets. Four 4K sets (broken_wall, grassy_cobblestone, rocky_terrain_02 and rocky_terrain_03) are not repeated here because they are already in `still_here_game/assets/materials/` as zip files.
- `previews/`: preview images for v1 through v4.
- `layout/`: the approved open-world map layout, Rev 4, with its maps and `world_layout.json`.
- `source_packs/`: the downloaded asset packs and the Poly Haven cliff and rock models, with `DOWNLOADS.md` listing sources and licenses.
- `notes/`: asset lists, texture sources and manifests.

## Problems still open in v4

- `pass_wall_north_granite` looks like a pile of rounded boulders.
- `pass_wall_salt_sheer` looks like two upright blocky masses with a gap between them.
- `pass_wall_ice_break` is a low, lumpy mound, about 12.4 m tall, while the other two pass walls are 16.4 m tall.
- `climbable_rock_lichen` reads as stacked horizontal slabs.
- `climbable_ice_shelf` is a low, flat, lumpy patch with straight cut edges.
- In the v4 day and night views down the pass, a lantern and a small structure at the bottom-left edge are cut off.
- The throne on `poi_empty_throne_dais` is nearly black and loses its shape, especially at night.
- `poi_vaelmyr_crown_spire` is still a simple, angular monument.

## Decisions to keep

- The user asked for mountain passes where huge walls come up on either side while passing through narrow mountains, and for elevation so the character can climb steps, rocks and stairs.
- Travel between the level zones is open. Ulgrath Pass and the Sea Road stay sealed until after level 60. `sealed_pass_barrier` is only for those two.
- The prologue stays at night. The rest of the game gets a day/night cycle with good-looking sunrises and sunsets and flowing transitions.
- Changing the distant skybox trees into real trees that come into the world as the player walks is on hold, as the user asked on Dec 18 at 2:29 AM PT.
