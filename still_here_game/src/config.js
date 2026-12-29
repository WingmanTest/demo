// Still Here skeleton: every placeholder number lives here (Quartermaster will balance later).
export const CFG = {
  version: '0.5.0-burden',

  // LOCKED camera + world (see canon_overrides.md). Do not tune casually.
  camera: { pitch: 50, fov: 47, dist: 13.5, k: 0.0205, ds: 3, cy: -0.38, fogNear: 14.5, fogFar: 41 },

  world: {
    corridor: 8.5,          // playable half-width around the path centre line (m)
    questGateZ: -10,        // invisible gate until the quest is accepted
    arenaRx: 10.2, arenaRz: 8.2, arenaCz: -106,
    maxDpr: 2, minDpr: 1.25
  },

  player: {
    hp: 120, radius: 0.4, height: 1.92,
    modelHeight: 1.75,      // Burden is scaled to this (m)
    look: { gain: 1.0, lift: 0.0 },     // Burden brightness vs the flat-lit world (albedo is dark; keeps him readable at night)
    anim: { idleExit: 0.25, idleEnter: 0.12, runEnter: 3.4, runExit: 2.9 },   // actual ground speed (m/s) thresholds for idle/walk/run clips
    walkSpeed: 2.1, runSpeed: 4.2,
    walkStick: 0.62,        // stick magnitude up to which you walk (analog), above it you blend to run
    runStick: 0.82,
    turnRate: 14,
    hitInvuln: 0.45,        // brief safety after taking a hit (s)
    hitKnock: 0.9,
    regen: { delay: 4, perSec: 6 },
    // dodge is gesture-only: a quick flick anywhere outside the joystick/buttons, or a quick flick-and-release on the joystick itself
    dodge: { time: 0.3, iframes: 0.24, speed: 11, cooldown: 0.9, swipePx: 46, swipeMs: 380, flickMs: 220, flickMin: 0.85 },
    attack: {
      assistRange: 4.2, assistArcDeg: 90, moveMul: 0.35, buffer: 0.3, comboReset: 0.7,
      combo: [
        { dmg: 10, range: 2.5, arcDeg: 120, time: 0.42, hitAt: 0.14, knock: 0.7, lunge: 0.7 },
        { dmg: 10, range: 2.5, arcDeg: 130, time: 0.42, hitAt: 0.14, knock: 0.7, lunge: 0.7 },
        { dmg: 16, range: 2.8, arcDeg: 150, time: 0.6,  hitAt: 0.22, knock: 1.6, lunge: 1.0 }
      ]
    },
    lastStand: { time: 20 },   // canon: 20 s; you stay down on the ground, no movement
    scriptedDeathHold: 2.2,                     // the collapse death skips Last Stand: seconds the Death clip plays before the fade
    hitStop: 0.045
  },

  enemy: {
    hp: 30, radius: 0.45, height: 1.75, speed: 2.3, turnRate: 6,
    wakeRadius: 7, riseTime: 0.9, wakeStagger: 0.25,
    interruptible: true, staggerTime: 0.35, knockMul: 1,
    attackRange: 1.9, attackStartRange: 1.7, cooldown: 1.2,
    attack: { label: 'Pilgrim’s Reach', shape: 'sector', radius: 1.9, arcDeg: 100, windup: 0.65, damage: 8, knock: 1.6, recover: 0.8, lunge: 0.7 },
    giveUpDist: 30
  },

  boss: {
    name: 'Morveth, Ashbound Herald',
    hp: 220, radius: 1.0, height: 2.6, speed: 2.0, turnRate: 3.2,
    riseTime: 1.9, interruptible: false, knockMul: 0.15, cooldown: 1.1, attackGap: 0.35,
    attacks: {
      slam:   { label: 'King’s Fist', shape: 'circle', radius: 3.4, windup: 1.0, damage: 18, knock: 3.2, recover: 0.9, minDist: 0, maxDist: 3.4 },
      cleave: { label: 'Royal Sweep', shape: 'sector', radius: 4.4, arcDeg: 110, windup: 0.8, damage: 14, knock: 2.4, recover: 0.8, minDist: 0, maxDist: 4.0 },
      charge: { label: 'Rush of Manyfold', shape: 'rect', width: 2.2, length: 8, windup: 1.15, damage: 16, knock: 3.0, recover: 1.5, minDist: 5, maxDist: 10, dashTime: 0.38 }
    }
  },

  // TORCH: warm glow around the player at night so the dark model separates from the dark map (a light, not a brighter character).
  // One shadowless PointLight that follows the player at hand/shoulder height, offset forward-left as if he carries a torch,
  // plus a very faint warm additive pool on the ground under him. Flicker = layered sines (smooth, organic), not random strobing.
  torch: {
    enabled: true,
    nightOnly: true,        // only at night. The game has no day/night cycle and is always moonlit night, so this means always on
    color: 0xffa955,
    intensity: 9,           // candela (physically based lights); tuned so he and the ground within ~2-3 m read warm
    distance: 8,            // cutoff radius (m)
    decay: 2,
    height: 1.45,           // light height above the feet (m), about hand/shoulder
    offset: { forward: 0.35, left: 0.45 },   // metres, in the player's facing frame
    flicker: {
      intensity: 0.10,      // +/- fraction of intensity
      position: 0.03,       // +/- metres of tiny position jitter
      speed: 1.0            // flicker speed multiplier
    },
    pool: { enabled: true, radius: 2.8, opacity: 0.14 }   // ground pool decal (additive, follows the flicker)
  },

  collapse: { delayAfterBossDeath: 1.4, rumble: 1.6, fall: 2.6, blocks: 70, shake: 0.55 },
  respawn: { fadeOut: 0.7, holdText: 1.4, fadeIn: 0.8 },

  // AUTO-TARGETING (core): attacks and every skill slot snap to the best enemy through targeting.snapForAction()
  targeting: {
    range: 7,          // acquire range (edge to edge, m)
    keepRange: 10,     // sticky target is dropped beyond this
    lockRange: 12,     // tap-to-lock range
    wDist: 1.0, wAngle: 0.8,   // score = wDist * dist/range + wAngle * angle/PI (lower is better)
    switchMargin: 0.2, // an auto target only switches if another scores this much better
    gapClose: 3.2,     // max extra distance covered by the snap lunge when slightly out of reach
    closeTo: 0.7,      // gap-close ends at this fraction of the reach
    hitLeniency: 0.7,  // extra reach on the snapped target so the lunge always connects
    tapRadiusPx: 56
  },
  // skill slots use the same hook. kits come later: set run(player, ctx, target) on a slot and it is called after the snap.
  skills: {
    c1: { reach: 3.0, gapClose: 3.4, cooldown: 0.7, placeholder: true },
    c2: { reach: 3.0, gapClose: 3.4, cooldown: 0.7, placeholder: true },
    c3: { reach: 3.0, gapClose: 3.4, cooldown: 0.7, placeholder: true },
    wpn: { reach: 3.0, gapClose: 3.4, cooldown: 0.7, placeholder: true },
    ult: { reach: 4.0, gapClose: 4.5, cooldown: 1.0, placeholder: true }
  },
  // props between the camera and the player/enemies turn see-through (screen-door fade)
  fade: { playerRadius: 0.22, foeRadius: 0.15, bossRadius: 0.3, minAlpha: 0.12, depthSlack: 0.25, maxFoes: 3 },

  // MULTIPLAYER (Photon Realtime, public cloud). The App ID is a public client identifier. Relay-only: the master client simulates enemies.
  net: {
    enabled: true,
    appId: '7910436e-dc8a-404c-9e66-7dd836477b8d',
    appVersion: 'still-here-mp1',       // clients only meet when this matches (bump when the wire format changes)
    region: 'usw',                      // fixed region so everyone lands in the same place (usw = US West / San Jose); override with ?region=
    nameServer: 'wss://ns.photonengine.io:443',   // 443 so it passes strict networks; Photon then hands out :443 master/game addresses
    room: 'prologue', maxPlayers: 4, openWorldMaxPlayers: 20,
    sendHz: 12.5,                       // local player state
    foeHz: 10,                          // enemy snapshots (master only)
    interpDelay: 0.12,                  // render remote things this far in the past (s)
    maxExtrap: 0.2,                     // remote players may be extrapolated by at most this much (s)
    build: 11
  },

  quest: { npcTalkRadius: 1.2, tapRadiusPx: 56, tapRangeM: 5, satchelRadius: 1.5 }
};
