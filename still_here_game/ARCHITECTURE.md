# Still Here: prologue skeleton (v0.1.0)

A solo, grey-block prologue for iPhone Safari (portrait 9:16, Three.js r170). The goal is systems, not art: every character is a capsule, every prop a box, but the layout, camera and controls are the real ones.

- **Static site, no build step.** `index.html` + ES modules + an import map. Three.js is vendored in `vendor/three/`.
- **Cache busting:** the version lives in one place, the import map in `index.html` (`?v=1` on every module URL). Bump it there (and in the script tag) and in the URL you test with.
- **Level data:** `levels/prologue.json` is a copy of Cartographer's /workspace/still_here/levels/prologue.json (the single source for layout, encounters, triggers, NPCs, backdrop). Re-copy it to pick up layout changes.
- **Debug flags:** `?fps=1` subtle FPS / draw-call / pixel-ratio readout. `?god=1` player takes no damage (the scripted pile collapse still kills you). `?at=pocket_a|pocket_b|pocket_c|arena` start at that point with the quest accepted. `?safe=1` fake notch insets. `?dpr=N` cap pixel ratio.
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
| input.js | right-side floating analog joystick, left-zone swipe-to-dodge, bottom-left HUD v3 button cluster (mirrored), dodge button, taps, keyboard fallback. Emits events: `attack, dodge, tap, locked` |
| player.js | movement (walk/run by stick distance), 3-hit melee combo with aim assist, dodge roll with i-frames and cooldown, hit/knockback, Last Stand crawl |
| enemies.js | `Foe` state machine (dormant, waking, rising, chase, windup, strike, recover, stagger, dead) used by both the easy dead and the boss; `FoeManager` |
| combat.js | hit-test shapes (sector, circle, rect), ground telegraphs, swing-arc flash |
| quest.js | quest giver + dog, dialogue, tracker objectives, compass target, satchel pickup, encounter triggers, checkpoints, quest gate |
| deathflow.js | 0 HP -> Last Stand -> death -> fade -> respawn restored at checkpoint; scripted variant -> Reprieve -> hub end card |
| collapse.js | boss-death pile collapse (slumping pile + falling blocks + camera shake) which triggers the scripted death |
| ui.js | all DOM HUD: vitals, tracker, compass, boss bar, toasts, dialogue, floating numbers, fades, Reprieve and end card |
| debug.js | query flags + error capture (`window.__errors`) |
| main.js | wiring and the frame loop. Exposes `window.__game` for tests. |

## Frame order
input poll -> events (attack/dodge/tap) -> player -> foes (+ separation) -> telegraphs -> collapse -> quest -> death flow -> camera -> HUD -> render.
Hit-stop is a brief dt slow-down; dialogue freezes the simulation.

## Rendering notes
- Shader world curvature `y -= 0.0205*(d-3)^2` is injected into every material via `onBeforeCompile` (visual only). Fog 14.5 to 41 m. No shadow maps (blob shadows); one warm point light follows the player.
- About 50 draw calls (static world is about 10). Pixel ratio is capped at 2 and drops automatically (down to 1.25) if the frame rate stays under 48.
- The far Waiting backdrop (level `backdrop_waiting_far`) is a screen-space soft silhouette at 22% opacity drawn at the far depth, unfogged and unbent.

## Where the later work plugs in
- **Multiplayer:** player/foe state already lives in plain objects updated by systems; add a net layer that replaces `Player` input with server snapshots and spawns remote `makeActor` instances.
- **Real assets/animation:** swap `makeActor` internals (Sculptor's rig, retargeted by bone name) and the instanced props in world.js.
- **Skills:** the 3 class slots and the ultimate are greyed placeholders that emit `locked` events; kits come after the skill-sheet review.

## Tests
`tests/` has Playwright scripts (Chrome/WebKit, touch emulation, 390x844). They drive the game through `window.__game` and CDP touch events.
