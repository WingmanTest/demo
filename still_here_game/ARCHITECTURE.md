# Still Here: prologue skeleton (v0.5.0)

A solo, grey-block prologue for iPhone Safari (portrait 9:16, Three.js r170). The goal is systems, not art: every character is a capsule, every prop a box, but the layout, camera and controls are the real ones.

- **Static site, no build step.** `index.html` + ES modules + an import map. Three.js is vendored in `vendor/three/`.
- **Cache busting:** the version lives in one place, the import map in `index.html` (`?v=5` on every module URL). Bump it there (and in the script tag) and in the URL you test with.
- **Level data:** `levels/prologue.json` is a copy of Cartographer's /workspace/still_here/levels/prologue.json (the single source for layout, encounters, triggers, NPCs, backdrop). Re-copy it to pick up layout changes.
- **Debug flags:** `?fps=1` subtle FPS / draw-call / pixel-ratio readout. `?god=1` player takes no damage (the scripted pile collapse still kills you). `?at=pocket_a|pocket_b|pocket_c|arena` start at that point with the quest accepted. `?safe=1` fake notch insets. `?nofade=1` disable the see-through fade. `?dpr=N` cap pixel ratio.
- **All tunable numbers** (HP, damage, speeds, cooldowns, windups, Last Stand time, collapse timing) are in `src/config.js` (one object, `CFG`). Quartermaster will balance there. The camera numbers are LOCKED.

## Modules (src/)
| module | job |
|---|---|
| config.js | the one config object |
| util.js, events.js | math helpers; tiny event bus (`bus.on/emit`) so systems stay decoupled |
| level.js | loads prologue.json; terrain height (visual only), walkable corridor, box colliders, circle-vs-box movement. Gameplay is flat 2D. |
| gfx.js | renderer, lights, the world-bend material factory (`gfx.lambert/basic`), sky, faded far-pile backdrop |
| camera.js | locked rig (pitch 50, FOV 47, 13.5 m, character in the lower third), shake, world-to-screen (bend-aware), horizon solve |
| world.js | builds the static world from JSON with instanced meshes (ground, draped path/pockets/arena/pools, blocks, rocks, pines, pile mounds) |
| actor.js | placeholder capsule actor + flat sector/rect geometry. Replace with rigged models later, keep the interface (`place`, `setLying`, `setFlash`) |
| input.js | **v2 controls, all bottom-right.** Fixed analog joystick inside the big circle (`#jhit/#jbase/#jknob`), 4 small buttons on an arc around it (hammer attack + 3 class slots), small ultimate button just above the cluster. **Dodge is gesture-only:** a quick flick anywhere outside stick and buttons (`#zoneS` full-screen zone) rolls in the flick direction; a fast full-deflection flick-and-release on the stick also rolls (`CFG.player.dodge.flickMs/flickMin`). No dodge button. Emits `attack, skill{id}, dodge{dx,dz}, tap`. Keyboard fallback (WASD, J, 1-4, Space). |
| targeting.js | **Auto-targeting.** Score = `wDist*dist/range + wAngle*angle/PI`, angle measured from the stick direction (else facing). Auto target has hysteresis (`switchMargin`). Tap an enemy to lock (sticky until it dies or leaves `lockRange`, then auto-retarget). `snapForAction(player, reach, gapClose, input)` is the single hook used by the attack and by every skill slot: instant turn to the target, small gap-close lunge if slightly out of reach. Draws the ground marker (amber ring = auto, red = locked). |
| burden.js, burden_loader.js | **Burden, the player's animated model (v5, anim set v4).** `burden_loader.js` is Sculptor's file, unchanged (drop updated copies in). `burden.js` loads `assets/burden/burden_anim_v4_ktx2.glb` (JPG twin as fallback; KTX2 transcoder in `vendor/three/addons/libs/basis_v4/`), merges the 27 skinned part meshes into one SkinnedMesh per material (6 draw calls), swaps in bend-aware Lambert materials (`CFG.player.look` brightens him to stay readable at night), scales him to `CFG.player.modelHeight` (1.75 m) and exposes `pickClip(player)`, the pure state -> clip decision: Idle_ShoulderHammer, Walk/Run by actual ground speed with timeScale = speed / authored speed (2.1 / 4.2) and hysteresis, Dodge_Roll, Attack_1..3, Hit_React, LastStand_Idle (the whole time you are downed: you stay on the ground, input is ignored), Death (holds the last pose). Crossfades 0.1 to 0.15 s. Swing damage is resolved by the gameplay timeline, which runs on the same clock as the clip and matches its hit frame (0.14 / 0.14 / 0.22 s); `animator.onHit` fires in the same frame (tested). If loading fails the capsule stays (`?nomodel=1` forces that, `?jpg=1` forces JPG textures, `?burdenbase=URL` for failure tests). |
| player.js | movement (walk/run by stick distance), 3-hit melee combo that snaps to the target (hit leniency on the snapped target), `useSkill(id)` (cooldown, snap, optional `CFG.skills[id].run` plug-in), dodge roll with i-frames and cooldown, hit/knockback, Last Stand (stay down) |
| enemies.js | `Foe` state machine (dormant, waking, rising, chase, windup, strike, recover, stagger, dead) used by both the easy dead and the boss; `FoeManager` |
| combat.js | hit-test shapes (sector, circle, rect), ground telegraphs, swing-arc flash |
| quest.js | quest giver + dog, dialogue, tracker objectives, compass target, satchel pickup, encounter triggers, checkpoints, quest gate |
| deathflow.js | 0 HP -> Last Stand -> death -> fade -> respawn restored at checkpoint. The scripted pile-collapse death skips Last Stand: pile lands -> Death clip (`CFG.player.scriptedDeathHold`) -> fade -> Reprieve -> hub end card |
| collapse.js | boss-death pile collapse (slumping pile + falling blocks + camera shake) which triggers the scripted death |
| ui.js | all DOM HUD: vitals, tracker, compass, boss bar, toasts, dialogue, floating numbers, fades, Reprieve and end card |
| debug.js | query flags + error capture (`window.__errors`) |
| main.js | wiring and the frame loop. Exposes `window.__game` for tests. |

## Frame order
input poll -> events (attack/skill/dodge/tap) -> player -> foes (+ separation) -> targeting -> telegraphs -> collapse -> quest -> death flow -> camera -> HUD -> render.
Hit-stop is a brief dt slow-down; dialogue freezes the simulation.

## Rendering notes
- **See-through props:** static props (blocks, rocks, pines, mounds; not the ground) use `gfx.lambertFade`, a screen-door dither hole drawn only where the prop is between the camera and the player or one of the 3 nearest awake foes (`uHoles[4]`, filled each frame by `updateFadeHoles()` in main.js; tunables in `CFG.fade`). `?nofade=1` turns it off for comparison.
- Shader world curvature `y -= 0.0205*(d-3)^2` is injected into every material via `onBeforeCompile` (visual only). Fog 14.5 to 41 m. No shadow maps (blob shadows); one warm point light follows the player.
- About 50 draw calls (static world is about 10). Pixel ratio is capped at 2 and drops automatically (down to 1.25) if the frame rate stays under 48.
- The far Waiting backdrop (level `backdrop_waiting_far`) is a screen-space soft silhouette at 22% opacity drawn at the far depth, unfogged and unbent.

## Where the later work plugs in
- **Multiplayer:** player/foe state already lives in plain objects updated by systems; add a net layer that replaces `Player` input with server snapshots and spawns remote `makeActor` instances.
- **Real assets/animation:** swap `makeActor` internals (Sculptor's rig, retargeted by bone name) and the instanced props in world.js.
- **Skills:** the 3 class slots and the ultimate are greyed placeholders. Pressing one already runs the targeting snap + gap-close + cooldown (no damage). A real skill plugs in by adding `run(player, ctx, snap)` to `CFG.skills[id]` (reach/gapClose/cooldown are already there).

## Assets
- assets/burden/: Sculptor animation set v4 (CLIPS.md + clips.json describe the 11 clips and authored speeds). vendor/three/addons/: GLTFLoader, KTX2Loader and their helpers, copied from the viewer (r170).

## Tests
`tests/` has Playwright scripts (Chrome/WebKit, touch emulation, 390x844). They drive the game through `window.__game` and CDP touch events.


## Multiplayer (v10, Photon Realtime)
- Official Photon Realtime JS SDK 4.4.0 (npm `photon-realtime`) vendored as an ES module in `vendor/photon/photon-realtime.js`; three's SkeletonUtils vendored for cloning remote Burdens. App ID + tuning live in `CFG.net`.
- `net.js` transport (connect via wss:443, region `usw`, room `prologue-N`, rolls to the next shard when full, auto-reconnect), `mp.js` glue, `remote.js` remote players (+ the clock-offset `Stream`). Enemies got an authority flag (`enemies.js`): the Photon master client simulates, everyone else renders interpolated replicas and sends hit/wake requests to the master.
- Flags: `?mp=0` single player, `?name=`, `?room=` (private room base), `?maxp=`, `?region=`, `?fps=1` also shows ping/host in the status chip.
- Tests: `tests/mp_t*.py` (Playwright, real Photon cloud; always use a unique `?room=`).
