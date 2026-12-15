# Burden animation set v4 (anim/burden_anim_v4_ktx2.glb · jpg fallback; v1-v3 files kept)

**v4 (Dec 15 2026): only Death changed**: it is now a baked ragdoll collapse (custom Verlet particle sim, 1.6 s, one-shot) instead of a keyed lie-down. All other 9 clips are bit-identical to v3 (verified on the solved data).

**v3 (Dec 15 2026): Run reworked (lean 14 deg, loose back), LastStand_Crawl removed (10 clips).** Walk, Idle, Dodge, Attacks, Hit, LastStand_Idle and Death are bit-identical to v2 (verified on the solved data).

**v2 (Dec 15 2026): only Walk changed** (full-body sway, hip yaw, chest counter-twist, calm left arm, bob 9.5 -> 3.5 cm). All other clips are bit-identical to v1. Same 0.72 s loop, 1.512 m stride, 2.1 m/s, same feet (flat-foot drift 0.00 cm).

Same v4 mesh (8,848 tris, 53 joints, 8 morphs, hammer skinned to hand_r) + 11 clips on the existing rig. 50 fps, every clip keys all 53 bones by bone name (constant tracks = 2 keys) so any race built on the same joint names retargets and crossfades cleanly. Locomotion is **in place**; the game applies root motion. Speeds/timings follow game/src/config.js exactly (walk 2.1, run 4.2, dodge 0.3 s / 11 m/s, combo 0.42/0.42/0.60 hit 0.14/0.14/0.22, crawl 0.9) — no disagreements with the brief.

| Clip | Dur (s) | Frames | Loop | Authored root / displacement | Hit time |
|---|---|---|---|---|---|
| Idle_ShoulderHammer | 2.40 | 120 | loop | none (v4 carry, breathing) | – |
| Walk (v2) | 0.72 | 36 | loop | **2.1 m/s** (stride 1.512 m, stance 60 %, step 0.756 m, 2.78 steps/s) | – |
| Run (v3) | 0.56 | 28 | loop | **4.2 m/s** (stride 2.352 m, stance 34 %, 3.57 steps/s, flight phase) | – |
| Dodge_Roll | 0.30 | 15 | once | in place; game moves **3.3 m** (11 m/s) | – |
| Attack_1 | 0.42 | 21 | once | in place; game lunge 0.7 m | 0.14 s (f7) |
| Attack_2 | 0.42 | 21 | once | in place; game lunge 0.7 m | 0.14 s (f7) |
| Attack_3 | 0.60 | 30 | once | in place; game lunge 1.0 m | 0.22 s (f11) |
| Hit_React | 0.36 | 18 | once | none (small recoil) | – |
| LastStand_Idle | 2.00 | 100 | loop | none (stays down on the ground, kneeling, hand on knee) | – |
| Death (v4) | 1.60 | 80 | once | none; limp from frame 0, knees buckle, torso folds forward-right, head lolls, bounce + settle into an uneven sprawl on the ground | – |

## Using it
- `timeScale = actualGroundSpeed / authoredSpeed` for Walk/Run keeps the planted foot fixed (e.g. player at 1.05 m/s -> Walk timeScale 0.5). Loader: `makeAnimator`, `loadBurdenAnim`, `ANIM_AUTHORED_SPEED`, `ANIM_HIT_TIME` in burden_loader.js (existing API untouched).
- Clip times are 0-based; loops include a closing key equal to the first, so duration = period.
- Attack hit frames are the moment of full extension/contact (A1/A2 head furthest forward on frame 7, A3 hammer head lowest on frame 11 — verified on the evaluated Hammer mesh). Windup before it, follow-through after.
- Attack_1 starts from the shoulder carry; A1 ends and A2 starts on the same guard pose; A2 ends on the guard; A3 starts on the guard and returns the hammer to the shoulder carry.
- Do not blend Walk/Run with Idle using additive weights; use crossfade 0.1-0.2 s.

## Foot / hand contact drift (world space, root moving at the authored speed; measured from the solved bones, in cm)
| Clip | Planted point | Drift |
|---|---|---|
| Walk | foot (ankle) + ball, flat-foot window (12-70 % of stance, 13 frames) | **0.00 cm** |
| Walk | ball during heel raise (70-100 %) | 0.29 cm (ankle pivots about the ball, 3.4 cm by design) |
| Walk | full stance incl. heel-strike roll | ball 1.2 cm horizontal, ankle 3.5 cm |
| Run | foot + ball, flat-foot window (15-55 %, 4 frames) | **0.00 cm** |
| Run | ball during heel raise (55-100 %) | 0.45 cm (ankle pivots 6.5 cm by design) |
| Run | full stance | ball 0.8 cm horizontal, ankle 6.9 cm |

## Honest weak spots
- Attacks/dodge are in place: when the game applies the 0.7/0.7/1.0 m lunge and 3.3 m roll, feet slide in the world (no footwork authored for a moving root).
- Hammer is rigid to hand_r: it dips below the ground during Dodge_Roll (up to ~0.75 m) and briefly in Death (to ~0.4 m) while the body is mid-fall; in LastStand_Idle it stands up above the body because the right arm keeps the shoulder carry.
- Attack_2 left hand misses the haft by ~8 cm on frame 1 (wrist flip), left-hand reach is 1-9 cm off on a few frames; Attack_3 stance feet lengthen up to 3.9 cm at the slam, Death legs up to 7.8 cm while falling.
- Fingers do not animate (the v4 grip curl; left hand copies the mirrored right curl while two-handed). Cloth flaps are skinned, not simulated.
- (v2: Walk bob is now 3.5 cm; Run bob 7.2 cm is unchanged.)
- Skills/ultimate not included, per brief.

## Walk v2 numbers (measured on the solved rig, per full cycle)
| Metric | v1 | v2 |
|---|---|---|
| Pelvis lateral sway (peak, over stance foot) | 2.0 cm | **4.0 cm** |
| Pelvis yaw (peak, each step) | 4.0 deg | **7.0 deg** |
| Pelvis roll (peak) | 0.0 deg | **3.0 deg** (+ 3.0 deg pitch tilt range, forward lean 5 deg) |
| Chest yaw (peak, counter to hips, spread over spine_01/02/03) | 3.0 deg | **6.4 deg** |
| Head yaw / roll residual (peak) | 0.75 / 0.13 deg | **0.33 / 0.53 deg** |
| Vertical bob (pelvis range) | 9.5 cm | **3.5 cm** |
| Left shoulder swing | -20.8..31.4 deg | **-17.0..17.0 deg** (symmetric, in chest frame) |
| Left elbow flexion (lags shoulder ~2 frames) | 14.9-27.7 deg | **5.4-21.2 deg**, max 1.45 deg/frame |
| Left hand lateral range vs chest | 1.4 cm | **0.0 cm** |

(v2 note, superseded by Run v3 below) Run was checked with the same measures (pelvis yaw 6 deg, chest yaw 6.0 deg, left elbow max 7 deg/frame, hand lateral 4.3 cm) and left unchanged: no stiff spine or arm flailing found; it is only sway-light (1.2 cm).
- Walk v2 weak spot: the lower bob is bought with permanently softer knees (mid-stance leg ~91% extended); pelvis roll/sway are authored, not physics.

## Run v3 numbers (v2 -> v3, per full cycle)
| Metric | v2 | v3 |
|---|---|---|
| Forward lean, pelvis / chest (from vertical) | 4.4 / 11.0 deg | **7.0 / 14.0 deg** (hip-driven: pelvis takes half, spine_01-03 the rest) |
| Pelvis yaw peak | 6.0 deg | **9.0 deg** |
| Pelvis roll peak | 0.0 deg | **4.0 deg** |
| Chest counter-yaw peak (spread over spine_01/02/03, ~2 frame lag) | 6.0 deg | **10.3 deg** |
| Pelvis lateral sway peak | 1.2 cm | **3.0 cm** |
| Bob (pelvis range) | 7.2 cm | **7.1 cm** |
| Head yaw / roll residual peak | 1.46 / 0.78 deg | **0.85 / 2.07 deg** |
| Left shoulder swing (chest frame) | -45.7..55.8 deg | **-42.0..42.0 deg** |
| Left elbow flex / max rate | 15-78 deg / 7.2 deg/frame | **27-82 deg / 6.2 deg/frame** |
Flat-foot drift (15-55% of stance): foot and ball **0.00 cm**; ball during toe-off pivot 0.56 cm; same 0.56 s loop, 4.2 m/s, 2.352 m stride.
LastStand_Crawl was removed from the GLB, loader constants, manifest and viewer. LastStand_Idle (stays down on the ground) is unchanged.
- Run v3 weak spots: the right-arm hammer carry bobs with the chest lean; head roll residual is 2 deg; bob stays 7 cm (stride length vs leg length).

## Death v4 (baked ragdoll) notes
- Method: simulated, not hand-keyed. 20 particles (pelvis and chest as rigid groups joined at the waist, knee/back hinge limits, arms/legs as chains, hammer head as a heavy particle triangulated to the right elbow/wrist) run through Verlet integration with ground contact, friction and a small bounce. Particle positions were converted to bone rotations and baked at 50 fps (81 keys). Deterministic: re-run scripts/anim_death_v4.py.
- Start pose is the standing carry (frame 0). Initial momentum is a forward/right topple; no controlled lie-down.
- Floor check on the evaluated meshes, every frame: body penetration before the correction -16.4 cm, after (bake lifts/lowers the pelvis so the lowest body vertex sits on the floor) **0.4 cm worst, 0 frames below -2 cm**; hammer worst -1.6 cm, ends 16 cm above the floor resting on the body.
- Weak spots: the hammer passes through the torso (no body-hammer collision); no self-collision of limbs; final sprawl is a compact crumple rather than a spread-out pose; the correction pins the body to the floor, so the bounce is flattened when the body is below 25 cm; ankle/foot twist comes from the start pose (no twist physics).
