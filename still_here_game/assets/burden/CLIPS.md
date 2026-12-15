# Burden animation set v7 (anim/burden_anim_v7_ktx2.glb · jpg fallback; v1-v6 files kept)

**v7 (Dec 15 2026)** changes three clips on top of v6; every other clip is identical to v6 (checked on the GLB: all non-hammer channels equal to float noise, max 4.4e-6). Mesh, textures and tris (8,848) unchanged. **The skeleton now has 54 joints: the 53 body bones plus a "hammer" bone (child of hand_r, same rest frame)**; the Hammer mesh is skinned to it so Death can release it. Every other clip leaves it at rest, so the hammer rides hand_r exactly as in v6. Other races: ignore or add a matching bone at the hand; the clips are keyed by bone name.

| Clip | Dur (s) | Loop | Source | Notes |
|---|---|---|---|---|
| Walk | 0.58 | loop | Walking.fbx (masked) | authored 2.1 m/s, stride 1.218 m, cadence 3.4 steps/s |
| LastStand_Idle | 4.26 | loop | Kneeling Idle.fbx | kneeling on both knees, in place, hammer on the floor |
| Death | 2.40 | once | Two Handed Sword Death.fbx | hammer released at frame 8 (0.16 s), drops and lies on the floor |

## Walk: Walking.fbx vs Sad Walk.fbx, choice = Walking
Both were retargeted with the same mask. **Sad Walk is not usable at 2.1 m/s**: its source stance speed is only 0.53 m/s, so reaching 2.1 m/s needs a x4.0 time scale (0.36 s loop = 5.6 steps/s), feet drift 14-17 cm in mid stance (Walking: 6-7), peak head acceleration 51 m/s2 (Walking 18), head yaw residual 8.5 deg, and the hunch (pelvis-to-head lean 37 deg) puts the head/face forward of the carried haft. Walking is a normal gait at x2.12 (0.58 s loop), calm head and steady torso. It reads as a brisk, slightly forward-leaning walk rather than a sad shuffle; for the tired-man feel the forward lean (12 deg added over the spine) and the heavy torso twist are used. A truly slow, tired walk would need a lower game walk speed (Sad Walk at its native 0.5 m/s) or a different clip.

### Walk mask
- From Walking.fbx: pelvis, spine_01-03, neck, head, both legs/feet/balls, and the LEFT arm (clavicle, upper arm, forearm, hand, fingers).
- Left arm tamed: measured relative to the chest, the swing deviation from its mean pose is scaled by 0.72 (raw half-range 21 deg -> about 15 deg), so it swings freely but does not flail.
- RIGHT arm (clavicle, upper arm, forearm, hand, fingers) = the v4 locked shoulder-carry pose, expressed relative to spine_03 so it rides the torso rotation. (v6 Run/Idle hold the hammer as a two-handed great sword, so neither gives a shoulder carry.) The haft lies across the shoulder, head behind, butt beside the chin: never upright in front of the face.
- Neck/head: mocap dynamics (head stabilised, yaw residual 0.8 deg) around the v4 neck/head rest relation to the chest, so the face clears the haft exactly as in the locked carry.
- Added on top of the mocap (not re-keyed): pelvis lateral offset x1.35, spine_01-03 rotation deviation x1.8 (chest counter-twist), 12 deg extra forward lean spread over the spine.
- Root motion stripped (pelvis XY mean removed, sway kept); timing: time-scaled so the stance foot moves at 2.1 m/s.

### Walk metrics v6 -> v7
| Metric | v6 | v7 |
|---|---|---|
| Pelvis sway lateral, peak-to-peak (cm) | 9.4 | 9.2 |
| Pelvis yaw, peak-to-peak (deg) | 17.5 | 15.6 |
| Pelvis roll, peak-to-peak (deg) | 4.6 | 8.7 |
| Chest (spine_03) yaw, peak-to-peak (deg) | 3.2 | 11.5 |
| Head yaw, peak-to-peak (deg) | 1.9 | 1.3 |
| Left shoulder swing, peak-to-peak (deg) | 9.1 | 30.0 |
| Left shoulder swing range (deg, chest frame) | [8.2, 17.3] | [-13.6, 16.4] |
| Left hand lateral range (cm) | 4.3 | 7.7 |
| Left elbow flexion range (deg) | [54.1, 65.5] | [16.1, 33.8] |
| Pelvis bob (cm) | 5.15 | 5.05 |
| Head peak vertical accel (m/s2) | 19.1 | 17.7 |
| Mid-stance foot drift ankle, worst foot (cm) | 5.67 | 6.67 |

Read: pelvis sway is as big as v6 (9.2 vs 9.4 cm), yaw similar, chest twist is 3.6x v6 (11.5 vs 3.2 deg) and visible, the left arm swings +/-15 deg (v6: nearly pinned to the haft). The chest twist is modest next to the run; Sad Walk would have given 21 deg but fails the speed. Foot drift is 6-7 cm in mid stance because a 1.0 m/s source gait is stretched x2.1 to the game speed (v6 Great Sword Walk: same method). Honest weak spot.

### Walk: hammer clipping (same test as v6)
Deepest hammer vertex inside the test meshes: Gorget 5.3 cm, Pauldron_R 0.9 cm (identical to the locked v5 shoulder-carry baseline: Gorget 5.3 cm). The "Sleeve_R 19.8 cm" reading is a test artefact of the open sleeve mesh and is the same for the v5 clip; the render shows the haft resting on the shoulder and beside the neck. Lowest hammer point 148 cm (well above the floor).

## LastStand_Idle: Kneeling Idle.fbx
- Source 129 frames @30 (4.3 s). A search for the best start/end pair found frames 0 and 128 already match (pose cost 0.0004); the last 20% of the loop is additionally blended toward frame 0, so the loop seam is 0.000 deg / 0 cm.
- Root and horizontal pelvis drift removed (pelvis XY range [0.0, 0.1] cm over the loop). Pelvis height [52.6, 52.7] cm. Kneeling on both knees (knee joints on the floor line, 0.2 cm floor offset).
- Hammer: grounded in front of the right hand (cheapest option): the right hand is re-aimed per frame so the haft points forward/out and the head rests flat on the floor; hammer lowest point 0.4 cm, i.e. on the floor, not through it.
- Flags: body lowest vertex -3.2 cm (the baseline model sits about -3 cm because boots/cloth are slightly under z=0; knees/greaves add ~0 more); hammer butt/haft passes 9.6 cm into the Body mesh (right thigh) in the worst frame, 99% of frames over 2 cm; the right hand wraps the haft only loosely (fingers are the mocap pose).

## Death: hammer release (done)
- A "hammer" bone (child of hand_r) carries the Hammer mesh. Keys on it cancel the hand motion from frame 8 (0.16 s, when the pelvis has dropped 3 cm) and replace it with a baked fall: the hammer is a two-particle rod (heavy head, light butt) with gravity, floor contact, restitution 0.18 and friction; it keeps 35% of the hand velocity (1.4 m/s at release).
- Result: the hammer falls to the floor and lies there from about frame 49 (0.98 s); lowest hammer point stays at floor level ([-0.0, 62.52] cm range after release) instead of sinking 65 cm; it ends about 1.4 m to the character's right (hammer centre [-133.6, -42.5] cm, pelvis [-0.3, -55.0] cm).
- Weak spots: no hammer-vs-body collision (it can pass through the falling body: deepest 19.8 cm in 13% of frames); no spin carry-over around the haft axis; the rest of the Death clip is unchanged from v6 (body still about 12 cm below the floor line when lying, as in v6).
- For other races: the hammer bone is only keyed in Death.


---
# Previous document (v6) follows; Walk, LastStand_Idle and Death entries below are superseded by the v7 sections above

# Burden animation set v6 (anim/burden_anim_v6_ktx2.glb · jpg fallback; v1-v5 files kept)

**v6 (Dec 15 2026): all clips except LastStand_Idle are Mixamo mocap** (X Bot, 30 fps, Without Skin) retargeted onto the 53-bone Burden rig, keyed by bone name, resampled to 50 fps. Same v4 mesh (8,848 tris, 53 joints, 8 morphs, hammer skinned to hand_r) and textures as v5. The previous keyed clips (v5) are in burden_anim_v5_*.glb; the full v5 document is in CLIPS_v5.md.

## Clips
| Clip | Dur (s) | Frames @50 | Loop | Source (Mixamo) / trim | Authored speed | Hit time | Game timeScale |
|---|---|---|---|---|---|---|---|
| Idle_ShoulderHammer | 2.00 | 100 | loop | Great Sword Idle.fbx / full cycle (60 frames @30) | in place | - | 1.0 |
| Walk | 0.66 | 33 | loop | Great Sword Walk.fbx / full cycle (41 frames @30), in place | **2.1 m/s** | - | 1.0 (Walk/Run: actual_speed / 2.1) |
| Run | 0.56 | 28 | loop | Great Sword Run.fbx / full cycle (18 frames @30), in place | **4.2 m/s** | - | 1.0 (Walk/Run: actual_speed / 4.2) |
| Dodge_Roll | 0.30 | 15 | once | Sprinting Forward Roll.fbx / frames 8-32 (dive-to-roll, 0.8 s) squeezed to 0.30 s | in place | - | 1.0 |
| Attack_1 | 0.42 | 21 | once | Great Sword Slash - Low Slash.fbx / frames 16-31 (swing-down + follow-through) | in place | **0.14 s** (f7) | 1.0 |
| Attack_2 | 0.42 | 21 | once | Great Sword Slash - Power Slash.fbx / frames 17-31 | in place | **0.14 s** (f7) | 1.0 |
| Attack_3 | 0.60 | 30 | once | Great Sword Jump Attack.fbx / frames 24-42 (jump apex, slam, recover; run-up cut) | in place | **0.22 s** (f11) | 1.0 |
| Hit_React | 0.40 | 20 | once | Great Sword Impact.fbx / frames 0-24 (flinch, 0.8 s) squeezed to 0.40 s | in place | - | 1.0 |
| LastStand_Idle | 2.00 | 100 | loop | (v5 keyed clip kept as placeholder; Injured Idle.fbx is standing) / n/a (v5) | in place | - | 1.0 |
| Death | 2.40 | 120 | once | Two Handed Sword Death.fbx / full clip (73 frames @30), pelvis travel kept | in place | - | 1.0 |

Hit times equal the game config hitAt (0.14 / 0.14 / 0.22 s): the source clip is retimed in two pieces (wind-up before the hit, follow-through after) so the peak hand speed lands on hitAt. Walk and Run were retimed so the stance-foot speed equals 2.1 / 4.2 m/s (measured on the source after the X Bot -> Burden height ratio 0.984: Walk 1.01 m/s -> x2.08, Run 3.88 m/s -> x1.08); durations are therefore 0.66 s and 0.56 s and the game timeScale at the authored speed is 1.0.

## Retarget method (scripts/mx_sample.py, mx_retarget.py)
- Source rig sampled in world space; for each of the 52 non-root bones the world-space rotation delta from the Mixamo T-pose is applied to Burden's rest bone after a per-bone shortest-arc swing that aligns Burden's rest bone direction to the T-pose direction (arms 49-65 deg, fingers 60-97 deg), plus a 24 deg hand roll fix. So Burden's rest pose vs the T-pose does not leak into the animation.
- Pelvis position = Burden pelvis rest + (Hips - T-pose Hips) x 0.984; a per-frame floor fix (clamped +-7 cm, 5-frame box) keeps the lowest sole proxy at the same height as the source (not applied to Dodge_Roll, Attack_3, Death).
- Root bone and the Rig node are constant in every clip (verified on the GLB: Root translation has 2 keys at 0.0008 m (rest offset), the Rig node has no animation channel). Travel is removed: Walk/Run/Idle pelvis xy has its mean removed (sway kept); Dodge_Roll, Attacks and Hit_React pin pelvis xy at the rest position (the game moves the root: 3.3 m roll, 0.7/0.7/1.0 m lunge); Death keeps the pelvis falling back 0.87 m (it is the body falling; the root still does not move).
- Hammer grip: the hammer is rigid on hand_r. Per frame, hand_r (and its fingers) get an extra rotation, iterated so the haft line passes through the left hand's grip point; hammer head beyond the RIGHT hand, left hand on the butt (this matches how the Mixamo fist wraps the hilt: 34 deg correction vs 146 deg the other way round). Mean correction 34 / 37 / 9 deg (Idle / Walk / Run); the left hand sits 0.0-0.5 cm off the haft line in Idle/Walk/Run/Attack_1/2 (max 1.5 cm). The correction is blended out when the hands are more than 32-42 cm apart (Dodge_Roll, Death: the hammer follows the right hand only).

## Walk v5 -> v6 (user complaint: stiff back, no sway, flailing arm)
| Metric | v5 (keyed) | v6 (Mixamo) |
|---|---|---|
| Pelvis lateral sway peak (cm) | 4.0 | 4.72 |
| Pelvis yaw peak (deg) | 7.0 | 9.13 |
| Pelvis roll peak (deg) | 3.0 | 2.61 |
| Chest yaw peak-to-peak (deg) | 12.9 | 3.2 |
| Chest roll peak (deg) | 1.59 | 3.92 |
| Head yaw residual (deg) | 0.33 | 1.21 |
| Head roll residual (deg) | 0.53 | 1.88 |
| Forward lean pelvis->head (deg) | 7.4 | 14.2 |
| Left shoulder swing (deg) | [-17.0, 17.0] | [8.2, 17.3] |
| Left elbow flex (deg) | [5.4, 21.2] | [54.1, 65.5] |
| Left elbow max rate (deg/frame) | 1.45 | 1.98 |
| Left hand lateral range, chest frame (cm) | 0.0 | 4.3 |
| Pelvis bob (cm) | 3.46 | 5.15 |
| Head peak vertical accel (m/s2) any / at contact | 123.2 / 123.2 | 19.1 / 10.5 |
| Head peak jerk (m/s3) | 9624.0 | 843.0 |
| Mid-stance foot drift ankle / ball (cm, worst foot) | 0.0 / 0.1 | 5.7 / 7.7 |

Read: the Great Sword Walk has real hip sway (4.7 cm, yaw 9 deg) and a quiet two-handed arm (the left hand is tied to the haft: no flailing, hand lateral range 4.3 cm), but the great-sword hold locks the torso: chest yaw is only 3.2 deg peak-to-peak (v5 had 12.9), so the back is stiffer than the v5 walk. Not re-authored.

## Run v5 -> v6 (user complaints: lean, loose back, soft landings, no shake)
| Metric | v5 (keyed) | v6 (Mixamo) |
|---|---|---|
| Pelvis lateral sway peak (cm) | 3.0 | 2.48 |
| Pelvis yaw peak (deg) | 9.0 | 14.25 |
| Pelvis roll peak (deg) | 3.99 | 7.03 |
| Chest yaw peak (deg) | 15.77 | 24.67 |
| Chest yaw peak-to-peak (deg) | 31.5 | 46.8 |
| Clavicle yaw peak (deg) | 22.62 | 25.26 |
| Head yaw residual (deg) | 0.94 | 5.29 |
| Head roll residual (deg) | 2.81 | 2.17 |
| Forward lean pelvis->head (deg) | 14.6 | 29.5 |
| Forward lean pelvis->chest (deg) | 1.4 | 28.2 |
| Left elbow max rate (deg/frame) | 6.15 | 6.11 |
| Pelvis vertical range / bob (cm) | 3.48 | 7.43 |
| Pelvis peak vertical accel (m/s2) any / at contact | 8.6 / 8.6 | 27.9 / 27.9 |
| Pelvis peak vertical jerk (m/s3) any / at contact | 192.0 / 192.0 | 1670.0 / 1670.0 |
| Head vertical range / bob (cm) | 3.69 | 6.1 |
| Head peak vertical accel (m/s2) any / at contact | 9.2 / 9.2 | 24.8 / 24.8 |
| Head peak vertical jerk (m/s3) any / at contact | 207.0 / 207.0 | 1748.0 / 1748.0 |
| Mid-stance foot drift ankle / ball (cm, worst foot) | 1.7 / 0.6 | 5.5 / 7.7 |

Read: lean is about double (30 deg), the torso twists hard (chest yaw 47 deg peak-to-peak, v5 31) with a loose back, and there is no touchdown spike (head accel at contact 25 m/s2; the v4 spike was 228). But the Mixamo run bobs 7.4 cm (v5: 3.5), so head acceleration/jerk are higher than the v5 keyed run (24.8 m/s2, jerk 1748 vs 9.2 / 207), and the head is not stabilised (yaw residual 5.3 deg). Feet drift 4-8 cm in mid stance (v5 ~0-2). Not re-authored.

## Hammer: grip and body / floor clipping
Approximate: hammer vertices more than 13 cm from either hand are tested against Body/Head/Cuirass/Pauldron/Gorget/Sleeve/Trousers/Belt, every 3rd frame; cloth flaps and mantle are not tested.

| Clip | deepest hammer vertex inside the body (cm) | mean (cm) | frames >2 cm | v5 deepest / mean | hammer lowest point (cm, <0 = through floor) | body lowest vertex (cm) |
|---|---|---|---|---|---|---|
| Idle_ShoulderHammer | 9.2 | 8.8 | 97% | 2.3 / 2.3 | 80.1 | -3.0 |
| Walk | 4.4 | 2.8 | 75% | 4.1 / 2.6 | 78.5 | -3.0 |
| Run | 10.7 | 2.5 | 30% | 4.1 / 2.1 | 112.3 | -3.0 |
| Dodge_Roll | 19.4 | 14.8 | 100% | - | -14.4 | -8.6 |
| Attack_1 | 19.4 | 5.5 | 50% | - | -22.1 | -3.2 |
| Attack_2 | 15.3 | 5.2 | 38% | - | 58.7 | -3.1 |
| Attack_3 | 19.0 | 6.1 | 64% | - | -12.7 | -8.1 |
| Hit_React | 5.2 | 1.2 | 14% | - | 37.7 | -3.0 |
| Death | 19.7 | 11.0 | 66% | - | -65.5 | -12.2 |

(The v5 carry already measures 2.3-4.1 cm because the haft rests on the pauldron/gorget; the baseline body lowest vertex is about -3 cm because boots/cloth sit slightly under z=0.)

## Per-clip retarget notes
- **Idle_ShoulderHammer**: Great Sword Idle, 2.0 s loop. The hammer is held as a two-handed great sword (head forward-up), no longer on the shoulder; hands 22 cm apart, left hand on the butt. The haft butt passes about 9 cm into the lower body/belt line (worst vertex).
- **Walk / Run**: see tables. Seamless loops (the last source frame equals the first).
- **Dodge_Roll**: frames 8-32 of the roll squeezed 2.7x to 0.30 s: fast, starts already low (hips 0.68 m), hammer follows the right hand only and dips up to 14 cm through the floor; the body goes about 5 cm below the usual floor line mid-tumble (no floor fix on this clip).
- **Attack_1 / Attack_2**: Low Slash and Power Slash trimmed to swing + follow-through, retimed to 0.42 s with the hit (peak hand speed) at 0.14 s. They start mid wind-up (hammer already raised), so the usual 0.05-0.1 s crossfade from Idle is needed. Attack_1 drives the hammer 22 cm through the floor at the low point.
- **Attack_3**: the Jump Attack trim worked: frames 24-42 (apex, slam at f31 = 0.22 s, recovery); the run-up is cut, so it starts airborne (pelvis +22 cm, feet 36 cm up) and lands on the slam; the hammer dips 13 cm through the floor at the slam and the body is about 5 cm low at the landing. The fallback (Downward Slash) was not needed.
- **Hit_React**: Great Sword Impact frames 0-24 squeezed 2x to 0.40 s (the game stagger is 0.35 s); it ends bent over, so cross-fade back to Idle.
- **LastStand_Idle**: Mixamo Injured Idle is a STANDING limp (hips z 0.97 m for the whole clip), so it was NOT used: the v5 keyed kneeling clip is kept bit-identical as a placeholder (verified on the GLB). A real downed mocap clip is needed (e.g. a sitting or kneeling idle).
- **Death**: Two Handed Sword Death, 2.4 s one-shot (the v4/v5 ragdoll was 1.6 s). Knees buckle, falls back, ends sitting-then-lying. The hammer drops with the right hand and goes up to 65 cm through the floor; the body goes up to about 9 cm below the floor line when lying (no floor fix: ground contact is the back, not the feet).

## Known tradeoffs
- Mixamo timing vs game timing: attacks, roll and hit are retimed 1.0-2.7x (limbs move faster than the source); Walk is 2.1x faster than the source.
- Feet slide 4-8 cm in mid stance on Walk/Run (FK retarget, no foot IK; v5 was planted).
- Run bob 7.4 cm and head jerk are higher than v5 (see table); the Walk torso is stiffer than v5.
- The hammer is rigid on hand_r: it passes through the ground in Roll/Attack_1/Attack_3/Death and through the body in Idle/Run (see table).
- Finger curls come from the mocap (the right fist wraps the haft well; the left hand is whatever the mocap does, not a grip solve).
- Idle/Hit/Attack/Walk no longer carry the hammer over the shoulder; the elevated portrait camera now sees the hammer pointing forward in Walk/Idle.

---

# Earlier versions (v1-v5, superseded; copy kept in CLIPS_v5.md)

# Burden animation set v5 (anim/burden_anim_v5_ktx2.glb · jpg fallback; v1-v4 files kept)

**v5 (Dec 15 2026): only Run changed**: soft heel-to-forefoot landings, a sine-like 3.5 cm pelvis bob with no contact spike (head vertical acceleration at contact 228 -> 9.2 m/s2), chest counter-yaw 10 -> 15.8 deg plus clavicle girdle rotation spread over spine_01-03 with a lag. Same 0.56 s loop, 4.2 m/s, 2.352 m stride, v3 lean (7 / 14 deg). The other 9 clips are bit-identical to v4 (verified on the exported GLB accessors).

**v4 (Dec 15 2026): only Death changed**: it is now a baked ragdoll collapse (custom Verlet particle sim, 1.6 s, one-shot) instead of a keyed lie-down. All other 9 clips are bit-identical to v3 (verified on the solved data).

**v3 (Dec 15 2026): Run reworked (lean 14 deg, loose back), LastStand_Crawl removed (10 clips).** Walk, Idle, Dodge, Attacks, Hit, LastStand_Idle and Death are bit-identical to v2 (verified on the solved data).

**v2 (Dec 15 2026): only Walk changed** (full-body sway, hip yaw, chest counter-twist, calm left arm, bob 9.5 -> 3.5 cm). All other clips are bit-identical to v1. Same 0.72 s loop, 1.512 m stride, 2.1 m/s, same feet (flat-foot drift 0.00 cm).

Same v4 mesh (8,848 tris, 53 joints, 8 morphs, hammer skinned to hand_r) + 11 clips on the existing rig. 50 fps, every clip keys all 53 bones by bone name (constant tracks = 2 keys) so any race built on the same joint names retargets and crossfades cleanly. Locomotion is **in place**; the game applies root motion. Speeds/timings follow game/src/config.js exactly (walk 2.1, run 4.2, dodge 0.3 s / 11 m/s, combo 0.42/0.42/0.60 hit 0.14/0.14/0.22, crawl 0.9) — no disagreements with the brief.

| Clip | Dur (s) | Frames | Loop | Authored root / displacement | Hit time |
|---|---|---|---|---|---|
| Idle_ShoulderHammer | 2.40 | 120 | loop | none (v4 carry, breathing) | – |
| Walk (v2) | 0.72 | 36 | loop | **2.1 m/s** (stride 1.512 m, stance 60 %, step 0.756 m, 2.78 steps/s) | – |
| Run (v5) | 0.56 | 28 | loop | **4.2 m/s** (stride 2.352 m, stance 34 %, 3.57 steps/s, flight phase) | – |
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
| Run | ankle + ball + heel, flat-foot window (35-55 % of stance, 2 frames) | **0.00 cm** |
| Run | heel strike roll (0-35 %, 3-4 frames): heel point / ball horizontal | heel 0.15 cm / ball 0.66 cm (ankle lifts 2.1 cm by design as the foot rolls onto the forefoot) |
| Run | ball during heel raise (55-100 %) | 0.56 cm (ankle pivots 8.9 cm by design) |
| Run | full stance | ball 1.0 cm horizontal (heel-roll rotation), ankle 10.3 cm |

## Honest weak spots
- Attacks/dodge are in place: when the game applies the 0.7/0.7/1.0 m lunge and 3.3 m roll, feet slide in the world (no footwork authored for a moving root).
- Hammer is rigid to hand_r: it dips below the ground during Dodge_Roll (up to ~0.75 m) and briefly in Death (to ~0.4 m) while the body is mid-fall; in LastStand_Idle it stands up above the body because the right arm keeps the shoulder carry.
- Attack_2 left hand misses the haft by ~8 cm on frame 1 (wrist flip), left-hand reach is 1-9 cm off on a few frames; Attack_3 stance feet lengthen up to 3.9 cm at the slam, Death legs up to 7.8 cm while falling.
- Fingers do not animate (the v4 grip curl; left hand copies the mirrored right curl while two-handed). Cloth flaps are skinned, not simulated.
- (Walk bob 3.5 cm, Run bob 3.5 cm since v5.)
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

## Run v5 numbers (v4 -> v5, per full cycle)
| Metric | v4 | v5 |
|---|---|---|
| Pelvis bob (vertical range) | 7.1 cm | **3.5 cm (sine, lowest mid-stance, highest mid-flight)** |
| Head vertical range | 7.7 cm | **3.7 cm** |
| Pelvis peak vertical accel (any frame / at contact +-2 frames) | 226 / 226 m/s2 | **8.6 / 8.6 m/s2** |
| Pelvis peak vertical jerk (any frame / at contact) | 18518 / 18518 m/s3 | **192 / 192 m/s3** |
| Head peak vertical accel (any frame / at contact +-2 frames) | 228 / 228 m/s2 | **9.2 / 9.2 m/s2** |
| Head peak vertical jerk (any frame / at contact) | 18567 / 18567 m/s3 | **207 / 207 m/s3** |
| Chest (spine_03) peak vertical accel (any frame / at contact +-2 frames) | 226 / 226 m/s2 | **8.7 / 8.7 m/s2** |
| Chest (spine_03) peak vertical jerk (any frame / at contact) | 18522 / 18522 m/s3 | **194 / 194 m/s3** |
| Hammer (centroid) peak vertical accel (any frame / at contact +-2 frames) | 223 / 223 m/s2 | **11.0 / 10.7 m/s2** |
| Hammer (centroid) peak vertical jerk (any frame / at contact) | 18489 / 18489 m/s3 | **246 / 235 m/s3** |
| Chest (spine_03) yaw peak / peak-to-peak | 10.3 / 20.6 deg | **15.8 / 31.5 deg (spine_01 3.1, spine_02 6.2 of it, lag 1-3 frames up the spine)** |
| Clavicle (shoulder-girdle) yaw peak / peak-to-peak | 10.3 / 20.6 deg (rigid with chest) | **22.6 / 45.2 deg (7.0 deg of it relative to the chest, ~0.14 cycle lag)** |
| Head yaw / roll residual peak | 0.85 / 2.07 deg | **0.94 / 2.81 deg** |
| Lean pelvis / chest (from vertical) | 7.0 / 14.0 deg | **7.0 / 14.0 deg (unchanged)** |
| Foot strike | heel pitch 6 deg, flat after 1.4 frames, foot arrived at zero speed and the heel sank 0.7 cm into the floor | **heel pitch 12 deg rolling flat over 35% of stance (3.3 frames) about the heel point (heel never below floor: -0.00 cm), foot arrives still moving back at 0.6x ground speed, vertical foot speed 0 at touchdown** |
| Left arm swing / elbow max rate | -42..42 deg / 6.2 deg per frame | **unchanged (-42..42 deg / 6.2 deg per frame)** |

Flat-foot drift: ankle, ball and heel point 0.00 cm over the flat window (35-55 % of stance; v4 measured 15-55 %, but v5 spends the first 35 % on the heel-to-forefoot roll, so the planted point there is the heel, which moves 0.15 cm).
Root / camera: the Root bone and the Rig (armature) node carry no motion in Run (Root translation constant, Rig has no animation channel; Root has only the constant -90 deg X Blender-to-glTF axis rotation). All bob lives on pelvis (translation), spines and head. A camera that follows the player object / Root sees no shake; a camera parented to pelvis, spine, head or a hand bone inherits their motion (pelvis 3.5 cm bob, 3 cm sway, 9 deg yaw, 4 deg roll), so follow Root or a smoothed position, not a bone. The v4 shake was the pelvis/head vertical spike at each touchdown (about 228 m/s2); it is gone.
- Run v5 weak spots: knees are softer (mid-stance leg ~90 % extended; bob reduced by lowering the whole pelvis, not by a longer stride); head roll residual rose 2.07 -> 2.81 deg (still a small tilt, yaw residual 0.94 deg); the shoulder-girdle rotation (45 deg peak-to-peak, 7.0 deg beyond the chest) also swings the carried hammer more (hammer height range 5.2 cm vs 6.4 cm bob-driven in v4, but now a smooth sway, no spike); the flat-foot window is only 2 frames because 3.3 of the 9.5 stance frames are heel roll; heel point is a modeled sole point (there is no heel bone); the leg IK clamp is at most 0.4 cm short of target on any frame (outside the flat window).

## Death v4 (baked ragdoll) notes
- Method: simulated, not hand-keyed. 20 particles (pelvis and chest as rigid groups joined at the waist, knee/back hinge limits, arms/legs as chains, hammer head as a heavy particle triangulated to the right elbow/wrist) run through Verlet integration with ground contact, friction and a small bounce. Particle positions were converted to bone rotations and baked at 50 fps (81 keys). Deterministic: re-run scripts/anim_death_v4.py.
- Start pose is the standing carry (frame 0). Initial momentum is a forward/right topple; no controlled lie-down.
- Floor check on the evaluated meshes, every frame: body penetration before the correction -16.4 cm, after (bake lifts/lowers the pelvis so the lowest body vertex sits on the floor) **0.4 cm worst, 0 frames below -2 cm**; hammer worst -1.6 cm, ends 16 cm above the floor resting on the body.
- Weak spots: the hammer passes through the torso (no body-hammer collision); no self-collision of limbs; final sprawl is a compact crumple rather than a spread-out pose; the correction pins the body to the floor, so the bounce is flattened when the body is below 25 cm; ankle/foot twist comes from the start pose (no twist physics).
