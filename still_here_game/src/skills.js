// Still Here Skills & Combat Math Engine (open world only). PURE MATH, DATA AND HOOKS.
// No 3D, no animation, no VFX, no camera, no HUD: Astra owns Phase 15 (enemy models / animations / combat VFX) and
// Phase 20 (HUD / action bar). This module computes damage, crits, mitigation, heals, damage/heal over time, enemy debuffs,
// ally buffs, shields, cooldowns and the global cooldown, and announces everything on the event bus so Astra's phases can
// subscribe (see /workspace/still_here/docs/skills_engine_api.md).
//
// Canon anchors:
// - Classes (canon_overrides.md, user Dec 13): Remnant, Pursuer, Burden, Resonant, Siphon, Bonded, Keeper (+1 open slot).
//   The bible's six-class list (Bonded/Debtor/Embalmer/Remnant/Resonant/Keeper) is overridden.
// - Weapons (Weapon Bible, approved): Swords, Greatswords, Hammers, Spears, Cleavers, Spine Whips, Tenet, Puppets, Seam, Bannerspear.
// - Each equipped weapon has exactly ONE weapon skill (bible 8.8). The catalog therefore holds ONE signature weapon skill
//   per weapon family; every family also lists follow-up strikes inside that one skill's description/sequence where useful.
// - HUD: 1 weapon skill + 3 class skills + ultimate. Each class lists 5 class skills (3 equipped, rest reserves) + 1 ultimate (long cd).
// - Cooldown tiers short / medium / long (canon_overrides). Class-specific Last Stand skills cut the 20 s timer by 5 s.
// - Attributes STR, CON, Precision, Accuracy, INT, WIS are planned but not built in rpg.js yet; crit uses rpg's critChance.
// - All skill names, numbers and effects are PROPOSALS: the full weapon and class skill sheet is reviewed with the user later.
import { bus } from 'sh/events';
import { aggregateEquippedPerks } from 'sh/gear_perks';

export const SAVE_KEY = 'sh_skills_v1';
export const GCD_SEC = 0.6;
export const BASE_CRIT_MULT = 1.5;
export const MAX_CRIT_CHANCE = 0.75;
export const VARIANCE = 0.05;            // +/-5% damage roll
export const DEFENSE_K = 100;            // mitigation = def / (def + 100): 10 def ~ 9%, 50 def ~ 33%, 100 def = 50%
export const MAX_MITIGATION = 0.75;
export const COOLDOWN_TIERS = { short: [0, 8], medium: [8.01, 20], long: [20.01, Infinity] };

// ---------- classes & weapons ----------
export const CLASSES = {
  burden: { id: 'burden', name: 'Stonebearer', role: 'Heavy bruiser / front line', weapon: 'hammer',
    blurb: 'Granted the heaviest share. It settles into the shoulders like a load they can never put down; the heavier it sits, the harder they hit.' },
  resonant: { id: 'resonant', name: 'Cantor', role: 'Shield and armor-breaking shock', weapon: null,
    blurb: 'Their grant listens back. They feel what is inside it and shape it into a shield, or a shock that splits armor.' },
  bonded: { id: 'bonded', name: 'Oathwright', role: 'Bonds the living, raises them after death', weapon: null,
    blurb: 'Bonds one living target at a time. When a bonded target dies, Bonded briefly controls it.' },
  keeper: { id: 'keeper', name: 'Hearthward', role: 'Dedicated healer and support', weapon: null,
    blurb: 'The dedicated support and healing class: keeps allies standing and puts them back on their feet.' },
  remnant: { id: 'remnant', name: 'Refrain', role: 'Skirmisher (identity in development)', weapon: null,
    blurb: 'Class identity still in development; these skills are a proposal built around what is left behind after a fight.' },
  pursuer: { id: 'pursuer', name: 'Harrier', role: 'Hunter (identity in development)', weapon: null,
    blurb: 'Class identity still in development; these skills are a proposal built around tracking and running quarry down.' },
  siphon: { id: 'siphon', name: 'Tithehand', role: 'Drain and sustain (identity in development)', weapon: null,
    blurb: 'Class identity still in development; these skills are a proposal built around drawing strength out of enemies and into allies.' },
};
export const CLASS_IDS = Object.keys(CLASSES);
export const OPEN_CLASS_SLOT = ['debtor', 'embalmer', 'wayfinder'];   // candidates for the 8th slot, not built

export const WEAPONS = {
  sword: { id: 'sword', name: 'Riding Blade', group: 'foundational' },
  greatsword: { id: 'greatsword', name: 'Houseblade', group: 'foundational' },
  hammer: { id: 'hammer', name: 'Ward Hammer', group: 'foundational' },
  spear: { id: 'spear', name: 'Longpoint', group: 'foundational' },
  cleaver: { id: 'cleaver', name: 'Hewing Pair', group: 'foundational' },
  spine_whip: { id: 'spine_whip', name: 'Knucklelash', group: 'foundational' },
  tenet: { id: 'tenet', name: 'Witnesses', group: 'exotic' },
  puppets: { id: 'puppets', name: 'Mummers', group: 'exotic' },
  seam: { id: 'seam', name: 'Widow’s Needle', group: 'exotic' },
  bannerspear: { id: 'bannerspear', name: 'Oathstandard', group: 'exotic' },
};
export const WEAPON_IDS = Object.keys(WEAPONS);
// RPG item id -> weapon family, so the equipped weapon decides which weapon skill is available.
export const WEAPON_ITEM_TYPES = {
  otis_sword:'sword', grist_iron_knife:'sword', peatcutter_axe:'cleaver', cairnbreaker_maul:'hammer',
  houndbane_pike:'spear', mirefang_spear:'spear', barrowhand_pike:'spear'
};

// ---------- status effect library ----------
// kind: dot | hot | debuff | buff | shield | control.  on: who it lands on relative to the skill.
// mods are per stack unless noted. pct values are fractions (0.2 = 20%).
export const EFFECTS = {
  bleed: { id: 'bleed', name: 'Open Wound', kind: 'dot', on: 'enemy', duration: 9, tickInterval: 3, tickScale: 0.18, stackRule: 'stack', maxStacks: 3,
    desc: 'Bleeding wound: damage every 3 s for 9 s, scales with Attack, stacks up to 3 times.' },
  ember_burn: { id: 'ember_burn', name: 'Coal Burn', kind: 'dot', on: 'enemy', duration: 8, tickInterval: 2, tickScale: 0.14, stackRule: 'refresh', maxStacks: 1,
    desc: 'Smouldering burn: damage every 2 s for 8 s, scales with Attack. Reapplying refreshes it.' },
  blight: { id: 'blight', name: 'Fen Blight', kind: 'dot', on: 'enemy', duration: 12, tickInterval: 3, tickScale: 0.12, stackRule: 'stack', maxStacks: 5, mods: { healingTakenPct: -0.06 },
    desc: 'Rotting sickness: damage every 3 s for 12 s, stacks up to 5; each stack cuts healing received by 6%.' },
  sunder: { id: 'sunder', name: 'Split Armour', kind: 'debuff', on: 'enemy', duration: 10, stackRule: 'stack', maxStacks: 3, mods: { defensePct: -0.15 },
    desc: 'Armor cracked: -15% Defense per stack, up to 3 stacks, for 10 s.' },
  hamstring: { id: 'hamstring', name: 'Cut Tendon', kind: 'debuff', on: 'enemy', duration: 6, stackRule: 'refresh', maxStacks: 1, mods: { moveSpeedPct: -0.4 },
    desc: 'Legs cut: -40% move speed for 6 s.' },
  stagger: { id: 'stagger', name: 'Off Balance', kind: 'control', on: 'enemy', duration: 1.5, stackRule: 'refresh', maxStacks: 1, mods: { staggered: 1 },
    desc: 'Knocked off balance: interrupted and unable to act for 1.5 s.' },
  exposed: { id: 'exposed', name: 'Guard Down', kind: 'debuff', on: 'enemy', duration: 8, stackRule: 'refresh', maxStacks: 1, mods: { damageTakenPct: 0.15 },
    desc: 'Guard opened: takes 15% more damage for 8 s.' },
  weaken: { id: 'weaken', name: 'Strength Sapped', kind: 'debuff', on: 'enemy', duration: 10, stackRule: 'refresh', maxStacks: 1, mods: { attackPct: -0.2 },
    desc: 'Strength drained: -20% Attack for 10 s.' },
  iron_ward: { id: 'iron_ward', name: 'Ward of Iron', kind: 'buff', on: 'ally', duration: 12, stackRule: 'refresh', maxStacks: 1, mods: { defensePct: 0.3, damageTakenFlatPct: 0.05 },
    desc: '+30% Defense and 5% less damage taken for 12 s.' },
  war_cry: { id: 'war_cry', name: 'Battle Call', kind: 'buff', on: 'ally', duration: 15, stackRule: 'refresh', maxStacks: 1, mods: { attackPct: 0.15 },
    desc: '+15% Attack for 15 s.' },
  steadfast: { id: 'steadfast', name: 'Firm Footing', kind: 'buff', on: 'ally', duration: 15, stackRule: 'refresh', maxStacks: 1, mods: { attackPct: 0.1, defensePct: 0.1 },
    desc: '+10% Attack and +10% Defense for 15 s.' },
  hearth_mend: { id: 'hearth_mend', name: 'Kindled', kind: 'hot', on: 'ally', duration: 12, tickInterval: 3, tickScale: 0.3, stackRule: 'refresh', maxStacks: 1,
    desc: 'Heals every 3 s for 12 s (30% of Attack per tick).' },
  keen_edge: { id: 'keen_edge', name: 'True Edge', kind: 'buff', on: 'ally', duration: 12, stackRule: 'refresh', maxStacks: 1, mods: { critChance: 0.1 },
    desc: '+10% crit chance for 12 s.' },
  fleetstep: { id: 'fleetstep', name: 'Swift Foot', kind: 'buff', on: 'ally', duration: 8, stackRule: 'refresh', maxStacks: 1, mods: { moveSpeedPct: 0.25 },
    desc: '+25% move speed for 8 s.' },
  bulwark: { id: 'bulwark', name: 'Shield Wall', kind: 'shield', on: 'ally', duration: 10, stackRule: 'refresh', maxStacks: 1, absorbScale: 1.6,
    desc: 'Absorb shield worth 160% of the caster\'s Attack for 10 s; damage hits the shield first.' },
  second_draught: { id:'second_draught', name:'Second Cup', kind:'buff', on:'ally', duration:10, stackRule:'refresh', maxStacks:1,
    mods:{skillDrain:.2}, desc:'Skill damage restores 20% of the damage dealt for 10 s.' },
  bonded_mark: { id: 'bonded_mark', name: 'Oathbound', kind: 'debuff', on: 'enemy', duration: 30, stackRule: 'refresh', maxStacks: 1, mods: {},
    desc: 'Oathbound to you for 30 s. If this target dies, an Oathwright can briefly control it.' },
  marked_quarry: { id: 'marked_quarry', name: 'Hunter’s Mark', kind: 'debuff', on: 'enemy', duration: 12, stackRule: 'refresh', maxStacks: 1, mods: { damageTakenPct: 0.08, moveSpeedPct: -0.1 },
    desc: 'Tracked: takes 8% more damage and moves 10% slower for 12 s.' },
};

// ---------- skill catalog ----------
const W = (weaponType, o) => Object.assign({ category: 'weapon', weaponType, slot: 'weapon', targetType: 'enemy', critBonus: 0, armorPen: 0, flatBonus: 0, effects: [], hits: 1 }, o);
const C = (classId, o) => Object.assign({ category: 'class', classId, slot: 'class', targetType: 'enemy', critBonus: 0, armorPen: 0, flatBonus: 0, effects: [], hits: 1 }, o);
const E = (id, target, extra) => Object.assign({ effect: id, target: target || 'target' }, extra || {});

export const SKILLS = [
  // ===== WEAPON TECHNIQUES (catalog per approved weapon family) =====
  // Bible 8.8: each equipped weapon has exactly ONE weapon skill. So per family the level-1 technique is the weapon skill
  // (slot 'weapon'); the later techniques (slot 'weapon_variant') are catalog proposals shown in the Skills tab for the
  // skill-sheet review, and cannot be cast unless opts.allowVariants is passed (testing / future review).
  W('sword', { id: 'w_sword', name: 'Crossed Steel', unlockLevel: 1, cooldownSec: 6, powerMult: 1.6, critBonus: 0.1, effects: [E('exposed')],
    description: 'Two quick cuts that cross on the target\'s guard and knock it wide, leaving them open to the next blow from anyone.' }),
  W('sword', { id: 'wv_sword_riposte', name: 'Inside the Guard', slot: 'weapon_variant', unlockLevel: 4, cooldownSec: 8, powerMult: 1.8, critBonus: 0.15,
    description: 'Turn the enemy\'s swing aside with the flat and step inside their reach, driving the point home where the armor is thinnest.' }),
  W('sword', { id: 'wv_sword_redline', name: 'Red Thread', slot: 'weapon_variant', unlockLevel: 7, cooldownSec: 9, powerMult: 1.4, effects: [E('bleed', 'target', { stacks: 2 })],
    description: 'A long drawing cut across the thigh or forearm. It looks shallow until the blood starts running and won\'t stop.' }),
  W('sword', { id: 'wv_sword_pommel', name: 'Hilt Blow', slot: 'weapon_variant', unlockLevel: 10, cooldownSec: 14, powerMult: 1.5, effects: [E('stagger'), E('sunder')],
    description: 'Reverse the grip and hammer the pommel into helm or breastplate. The wearer reels, and the plate comes away dented.' }),

  W('greatsword', { id: 'w_greatsword', name: 'Rafterfall', unlockLevel: 1, cooldownSec: 8, powerMult: 2.3, targetType: 'enemies_aoe', effects: [E('sunder', 'targets')],
    description: 'Raise the blade overhead and bring it down like a collapsing roof beam, splitting the ground and the armor of everything in front of you.' }),
  W('greatsword', { id: 'wv_greatsword_millstone', name: 'Turn of the Wheel', slot: 'weapon_variant', unlockLevel: 4, cooldownSec: 10, powerMult: 1.6, targetType: 'enemies_aoe', effects: [E('weaken', 'targets')],
    description: 'Swing the greatsword in one full circle around you, a turning millstone that batters everyone close and knocks the strength out of their arms.' }),
  W('greatsword', { id: 'wv_greatsword_shoulder', name: 'Break the Brace', slot: 'weapon_variant', unlockLevel: 7, cooldownSec: 12, powerMult: 2.0, effects: [E('stagger')],
    description: 'Drive the crossguard and shoulder into the target, then bring the blade down across them. They go down to one knee.' }),
  W('greatsword', { id: 'wv_greatsword_gravecut', name: 'Long Hew', slot: 'weapon_variant', unlockLevel: 10, cooldownSec: 16, powerMult: 2.8, armorPen: 0.25, effects: [E('bleed')],
    description: 'A slow, committed diagonal cut with your whole weight behind it. It bites through mail and leaves a wound that keeps bleeding.' }),

  W('hammer', { id: 'w_hammer', name: 'Stone Drop', unlockLevel: 1, cooldownSec: 8, powerMult: 2.1, effects: [E('stagger')],
    description: 'The hammer comes off the shoulder in one heavy arc and lands square. Whatever it hits stops moving for a heartbeat.' }),
  W('hammer', { id: 'wv_hammer_bell', name: 'Sound the Helm', slot: 'weapon_variant', unlockLevel: 4, cooldownSec: 9, powerMult: 1.7, effects: [E('sunder', 'target', { stacks: 2 })],
    description: 'Strike armor like a bell. The shock travels through plate and mail and cracks it in two places.' }),
  W('hammer', { id: 'wv_hammer_quake', name: 'Quarry Tremor', slot: 'weapon_variant', unlockLevel: 7, cooldownSec: 12, powerMult: 1.4, targetType: 'enemies_aoe', effects: [E('hamstring', 'targets')],
    description: 'Slam the hammer head into the ground. The jolt runs out through the stone and leaves nearby enemies stumbling.' }),
  W('hammer', { id: 'wv_hammer_return', name: 'Backswing', slot: 'weapon_variant', unlockLevel: 10, cooldownSec: 14, powerMult: 1.2, hits: 2, effects: [E('weaken')],
    description: 'Swing through the target and let the hammer\'s weight carry it back around for a second blow. The target\'s arms go numb.' }),

  W('spear', { id: 'w_spear', name: 'Pierce the Line', unlockLevel: 1, cooldownSec: 7, powerMult: 2.0, armorPen: 0.35, critBonus: 0.05, effects: [E('bleed')],
    description: 'Set your back foot, drive the spear straight down its own line and punch through armor into the body behind it. Pull it free and the wound keeps bleeding. Reach is the spear\'s promise: it hits first, and it hits deep.' }),
  W('spear', { id: 'wv_spear_braced', name: 'Receive the Charge', slot: 'weapon_variant', unlockLevel: 4, cooldownSec: 9, powerMult: 2.2, bonusVsEffect: { effect: 'hamstring', mult: 1.2 }, effects: [E('exposed')],
    description: 'Plant the butt of the spear against your hip and let the charging enemy run onto the point. The harder they come, the deeper it goes; a slowed or pinned target takes 20% more.' }),
  W('spear', { id: 'wv_spear_haft', name: 'Low Sweep', slot: 'weapon_variant', unlockLevel: 7, cooldownSec: 10, powerMult: 1.2, targetType: 'enemies_aoe', effects: [E('hamstring', 'targets')],
    description: 'Spin the spear low and sweep the iron-shod butt of the haft across shins and knees. Everything around you goes down or limps away Hamstrung.' }),
  W('spear', { id: 'wv_spear_pin', name: 'Boar’s Due', slot: 'weapon_variant', unlockLevel: 10, cooldownSec: 14, powerMult: 1.1, hits: 2, armorPen: 0.2, effects: [E('stagger'), E('bleed')],
    description: 'Thrust twice in the same breath, like pinning a boar to the ground: the first strike staggers, the second goes through and leaves the target bleeding. Named for the old boar hunts, where a hunter who flinched did not come home.' }),
  W('spear', { id: 'wv_spear_cast', name: 'Far Throw', slot: 'weapon_variant', unlockLevel: 13, cooldownSec: 16, powerMult: 2.6, critBonus: 0.1, effects: [E('exposed')],
    description: 'Hurl the spear the full length of the road and follow it in. A clean cast opens the target\'s guard for everyone who closes the distance after you.' }),

  W('cleaver', { id: 'w_cleaver', name: 'Third Cut', unlockLevel: 1, cooldownSec: 6, powerMult: 0.75, hits: 3, effects: [E('bleed', 'target', { stacks: 2 })],
    description: 'Three chopping cuts from the paired cleavers, left, right, left, each one opening the last. Leaves deep bleeding.' }),
  W('cleaver', { id: 'wv_cleaver_cross', name: 'Scissor Bite', slot: 'weapon_variant', unlockLevel: 4, cooldownSec: 8, powerMult: 1.7, critBonus: 0.1, effects: [E('bleed')],
    description: 'Bring both cleavers in together from opposite sides so the edges cross on the target. Leaves them bleeding.' }),
  W('cleaver', { id: 'wv_cleaver_hook', name: 'Catch and Haul', slot: 'weapon_variant', unlockLevel: 7, cooldownSec: 11, powerMult: 1.5, effects: [E('hamstring'), E('exposed')],
    description: 'Catch the target with the hooked back of one cleaver and drag them off balance, then open them up with the other.' }),
  W('cleaver', { id: 'wv_cleaver_twin', name: 'Both Blades', slot: 'weapon_variant', unlockLevel: 10, cooldownSec: 14, powerMult: 2.4, bonusVsEffect: { effect: 'bleed', mult: 1.25 }, effects: [],
    description: 'Both cleavers fall at once on a bleeding target. 25% more damage if the target is already bleeding.' }),

  W('spine_whip', { id: 'w_spine_whip', name: 'Dry Crack', unlockLevel: 1, cooldownSec: 7, powerMult: 1.5, effects: [E('hamstring'), E('weaken')],
    description: 'The segmented lash whips out and snaps back with a crack like knuckles breaking, cutting the legs and numbing the arm that tries to answer.' }),
  W('spine_whip', { id: 'wv_whip_coil', name: 'Viper’s Turn', slot: 'weapon_variant', unlockLevel: 4, cooldownSec: 9, powerMult: 1.8, effects: [E('sunder')],
    description: 'Let the whip coil around a shield arm or weapon haft, then snap it taut. Straps tear and armor joints split.' }),
  W('spine_whip', { id: 'wv_whip_rake', name: 'Rake the Hide', slot: 'weapon_variant', unlockLevel: 7, cooldownSec: 10, powerMult: 1.2, targetType: 'enemies_aoe', effects: [E('bleed', 'targets')],
    description: 'Drag the ridged length of the whip across a line of enemies. Every ridge catches and tears, leaving them bleeding.' }),
  W('spine_whip', { id: 'wv_whip_bind', name: 'Lash Bind', slot: 'weapon_variant', unlockLevel: 10, cooldownSec: 15, powerMult: 1.3, effects: [E('stagger'), E('hamstring')],
    description: 'Wrap the whip around the target\'s legs and wrench. They are yanked off balance and left hobbled.' }),

  W('tenet', { id: 'w_tenet', name: 'Four Hands Close', unlockLevel: 1, cooldownSec: 9, powerMult: 0.55, hits: 4, effects: [E('exposed')],
    description: 'The detached hands close in from four sides and strike together, twisting the target\'s guard apart for whoever follows.' }),
  W('tenet', { id: 'wv_tenet_palm', name: 'Palm of Judgment', slot: 'weapon_variant', unlockLevel: 4, cooldownSec: 7, powerMult: 1.6, effects: [E('stagger')],
    description: 'One floating hand snaps forward palm-first into the target\'s chest and knocks them back a step, stunned.' }),
  W('tenet', { id: 'wv_tenet_ward', name: 'Hands Above Us', slot: 'weapon_variant', unlockLevel: 7, cooldownSec: 18, targetType: 'ally', powerMult: 0, effects: [E('bulwark', 'target')],
    description: 'The hands turn outward and hover around yourself or an ally, catching blows meant for them. Grants Shield Wall.' }),
  W('tenet', { id: 'wv_tenet_clench', name: 'Close the Fist', slot: 'weapon_variant', unlockLevel: 10, cooldownSec: 14, powerMult: 2.2, effects: [E('weaken'), E('hamstring')],
    description: 'All the hands seize the target at once, crushing arms and legs. They come away weaker and slower.' }),

  W('puppets', { id: 'w_puppets', name: 'Two in Concert', unlockLevel: 1, cooldownSec: 8, powerMult: 1.7, effects: [E('ember_burn')],
    description: 'The elegant puppet casts a precise bolt while the broken one hurls a crooked, sputtering blast. The burn from the second lingers.' }),
  W('puppets', { id: 'wv_puppets_elegant', name: 'A Courtly Step', slot: 'weapon_variant', unlockLevel: 4, cooldownSec: 7, powerMult: 1.6, critBonus: 0.15, armorPen: 0.15,
    description: 'The tall, graceful puppet makes one deliberate gesture, and a precise lance of force finds the gap in the target\'s armor.' }),
  W('puppets', { id: 'wv_puppets_broken', name: 'Crooked Measure', slot: 'weapon_variant', unlockLevel: 7, cooldownSec: 10, powerMult: 1.3, targetType: 'enemies_aoe', effects: [E('ember_burn', 'targets')],
    description: 'The short, crooked puppet jerks and thrashes, throwing wild fire across nearby enemies and setting them burning.' }),
  W('puppets', { id: 'wv_puppets_strings', name: 'Tangle the Lines', slot: 'weapon_variant', unlockLevel: 10, cooldownSec: 16, powerMult: 1.1, effects: [E('stagger'), E('exposed')],
    description: 'Both puppets cast at once, their spells crossing through the target. It is caught between them, staggered with Guard Down.' }),

  W('seam', { id: 'w_seam', name: 'Crossed Hem', unlockLevel: 1, cooldownSec: 7, powerMult: 1.6, armorPen: 0.2, effects: [E('bleed'), E('hamstring')],
    description: 'The floating needle darts through the target twice, crossing its own path, and draws the thread tight so the wound bleeds and the legs tangle.' }),
  W('seam', { id: 'wv_seam_shut', name: 'Close the Wound', slot: 'weapon_variant', unlockLevel: 4, cooldownSec: 11, powerMult: 1.3, effects: [E('weaken'), E('blight')],
    description: 'The needle sews a line of black thread across the target\'s mouth and chest. Their strength fades and a creeping Fen Blight sets in.' }),
  W('seam', { id: 'wv_seam_pull', name: 'Draw the Thread', slot: 'weapon_variant', unlockLevel: 7, cooldownSec: 9, powerMult: 1.5, effects: [E('exposed')],
    description: 'Hook the thread through the target\'s guard and yank, pulling armor and stance apart. Applies Guard Down.' }),
  W('seam', { id: 'wv_seam_run', name: 'Long Stitch', slot: 'weapon_variant', unlockLevel: 10, cooldownSec: 14, powerMult: 1.0, hits: 2, targetType: 'enemies_aoe', effects: [E('bleed', 'targets')],
    description: 'The needle runs a single long stitch through every enemy in a line, in and out, twice. All of them start bleeding.' }),

  W('bannerspear', { id: 'w_bannerspear', name: 'Plant the Oath', unlockLevel: 1, cooldownSec: 10, powerMult: 1.5, targetType: 'enemies_aoe',
    effects: [E('weaken', 'targets'), E('steadfast', 'allies')],
    description: 'Drive the banner pole into the ground. The shock hits every enemy nearby and rattles their nerve, while the raised colors steady your allies.' }),
  W('bannerspear', { id: 'wv_banner_thrust', name: 'Pennon Thrust', slot: 'weapon_variant', unlockLevel: 4, cooldownSec: 7, powerMult: 1.9, armorPen: 0.2, effects: [E('bleed')],
    description: 'A straight spear thrust with the banner streaming behind the point. It bites through armor and leaves a bleeding wound.' }),
  W('bannerspear', { id: 'wv_banner_rally', name: 'Raise the Colours', slot: 'weapon_variant', unlockLevel: 7, cooldownSec: 24, targetType: 'allies_aoe', powerMult: 0, effects: [E('war_cry', 'allies'), E('fleetstep', 'allies')],
    description: 'Lift the banner high and snap it open. Nearby allies take heart, gaining Battle Call and Swift Foot.' }),
  W('bannerspear', { id: 'wv_banner_dip', name: 'Lower the Sign', slot: 'weapon_variant', unlockLevel: 10, cooldownSec: 14, powerMult: 1.2, targetType: 'enemies_aoe', effects: [E('exposed', 'targets'), E('iron_ward', 'allies')],
    description: 'Dip the banner sharply toward the enemy line. Nearby enemies are marked Guard Down, and allies brace behind Ward of Iron.' }),

  // ===== BURDEN (hammer bruiser / front line) =====
  C('burden', { id: 'c_burden_brace', name: 'Take the Strain', unlockLevel: 1, cooldownSec: 12, targetType: 'self', powerMult: 0, effects: [E('iron_ward', 'self'), E('bulwark', 'self')],
    description: 'Settle the grant deeper into your shoulders and take the blow. Gain Ward of Iron and Shield Wall.' }),
  C('burden', { id: 'c_burden_slam', name: 'Stone Ripple', unlockLevel: 2, cooldownSec: 10, powerMult: 1.3, targetType: 'enemies_aoe', effects: [E('hamstring', 'targets')],
    description: 'Slam the haft down so the ground jumps. Nearby enemies are slowed as they fight to keep their footing.' }),
  C('burden', { id: 'c_burden_cry', name: 'Shoulders High', unlockLevel: 4, cooldownSec: 30, targetType: 'allies_aoe', powerMult: 0, effects: [E('war_cry', 'allies')],
    description: 'A low, steady call to everyone still standing: keep carrying it. Allies gain Battle Call.' }),
  C('burden', { id: 'c_burden_heave', name: 'Great Lift', unlockLevel: 6, cooldownSec: 9, powerMult: 2.2, effects: [E('stagger')],
    description: 'Put the whole weight of the grant behind one swing. Heavy damage, and the target is staggered.' }),
  C('burden', { id: 'c_burden_share', name: 'Bear Another', unlockLevel: 8, cooldownSec: 20, targetType: 'ally', powerMult: 0, effects: [E('bulwark', 'target'), E('steadfast', 'target')],
    description: 'Take part of an ally\'s burden onto your own back. They gain Shield Wall and Firm Footing.' }),
  C('burden', { id: 'u_burden', name: 'Lay Down the Mountain', unlockLevel: 10, cooldownSec: 90, slot: 'ultimate', powerMult: 3.6, targetType: 'enemies_aoe', effects: [E('stagger', 'targets'), E('sunder', 'targets', { stacks: 2 })],
    description: 'Let the whole weight go at once. The blow craters the ground, staggering every enemy caught in it and cracking their armor twice over.' }),
  C('burden', { id: 'ls_burden', name: 'Still I Stand', unlockLevel: 1, cooldownSec: 0, slot: 'last_stand', targetType: 'self', powerMult: 0, lastStandCutSec: 5, effects: [],
    returnEffect: 'bulwark', description: 'While downed, spend 5 seconds once to gain '+EFFECTS.bulwark.name+' on revival or respawn. '+EFFECTS.bulwark.desc }),

  // ===== RESONANT (shield / armor-splitting shock) =====
  C('resonant', { id: 'c_resonant_shock', name: 'Rending Pitch', unlockLevel: 1, cooldownSec: 7, powerMult: 1.5, armorPen: 0.2, effects: [E('sunder')],
    description: 'Send a sharp shock through the target. It rings inside their armor and splits it.' }),
  C('resonant', { id: 'c_resonant_shield', name: 'Listening Wall', unlockLevel: 2, cooldownSec: 16, targetType: 'ally', powerMult: 0, effects: [E('bulwark', 'target')],
    description: 'Shape the grant into a shield around yourself or an ally. Absorbs damage for 10 s.' }),
  C('resonant', { id: 'c_resonant_chord', name: 'A Note Sustained', unlockLevel: 4, cooldownSec: 25, targetType: 'allies_aoe', powerMult: 0, effects: [E('iron_ward', 'allies')],
    description: 'Hold a low tone that settles over nearby allies like a wall. Allies gain Ward of Iron.' }),
  C('resonant', { id: 'c_resonant_ring', name: 'Bronze Reply', unlockLevel: 6, cooldownSec: 14, powerMult: 1.2, targetType: 'enemies_aoe', effects: [E('stagger', 'targets')],
    description: 'Loose a sudden ringing burst that staggers every enemy around you.' }),
  C('resonant', { id: 'c_resonant_words', name: 'Words of Courage', unlockLevel: 8, cooldownSec: 30, targetType: 'allies_aoe', powerMult: 0, effects: [E('keen_edge', 'allies')],
    description: 'The best Cantors swear they hear words in the grant. Share what you heard: allies gain True Edge.' }),
  C('resonant', { id: 'u_resonant', name: 'Earth Answers', unlockLevel: 10, cooldownSec: 90, slot: 'ultimate', powerMult: 2.8, targetType: 'enemies_aoe', armorPen: 0.5, effects: [E('sunder', 'targets', { stacks: 3 })],
    description: 'The grant answers back all at once. A deep shock rolls through nearby enemies, ignoring half their armor and sundering it fully.' }),
  C('resonant', { id: 'ls_resonant', name: 'A Voice Remains', unlockLevel: 1, cooldownSec: 0, slot: 'last_stand', targetType: 'self', powerMult: 0, lastStandCutSec: 5, effects: [],
    returnEffect: 'iron_ward', description: 'While downed, spend 5 seconds once to gain '+EFFECTS.iron_ward.name+' on revival or respawn. '+EFFECTS.iron_ward.desc }),

  // ===== BONDED =====
  C('bonded', { id: 'c_bonded_bond', name: 'Speak the Vow', unlockLevel: 1, cooldownSec: 20, powerMult: 0.6, effects: [E('bonded_mark')],
    description: 'Bind yourself to one living target. While bonded it is marked; if it dies, you can briefly control it. One bond at a time; bosses are exempt.' }),
  C('bonded', { id: 'c_bonded_pull', name: 'Draw the Knot', unlockLevel: 2, cooldownSec: 8, powerMult: 1.6, effects: [E('weaken')],
    description: 'Pull hard on the bond. The target is hurt and its strength drains away toward you.' }),
  C('bonded', { id: 'c_bonded_ally', name: 'Kinward', unlockLevel: 4, cooldownSec: 25, targetType: 'ally', powerMult: 0, effects: [E('steadfast', 'target'), E('hearth_mend', 'target')],
    description: 'Bond an ally and hold them close to life. They gain Firm Footing and mend over time. (If a bonded ally dies they skip One More Breath and rise with a strong respawn buff.)' }),
  C('bonded', { id: 'c_bonded_grief', name: 'Another’s Sorrow', unlockLevel: 6, cooldownSec: 12, powerMult: 1.4, effects: [E('blight', 'target', { stacks: 2 })],
    description: 'Push the weight of the bond back into the target. Two stacks of Fen Blight eat at them and spoil their healing.' }),
  C('bonded', { id: 'c_bonded_sever', name: 'Break the Vow', unlockLevel: 8, cooldownSec: 15, powerMult: 2.4, bonusVsEffect: { effect: 'bonded_mark', mult: 1.35 }, effects: [],
    description: 'Cut the bond in one stroke. Heavy damage, 35% more if the target is bonded to you.' }),
  C('bonded', { id: 'u_bonded', name: 'Oaths Outlive Us', unlockLevel: 10, cooldownSec: 120, slot: 'ultimate', powerMult: 1.0, targetType: 'allies_aoe', effects: [E('war_cry', 'allies')],
    description: 'Call up what is owed. Allies gain Battle Call; if your bonded target has fallen, weaker short-lived copies of it rise to fight beside you (copy behavior comes with the enemy systems).' }),
  C('bonded', { id: 'ls_bonded', name: 'Bound Yet', unlockLevel: 1, cooldownSec: 0, slot: 'last_stand', targetType: 'self', powerMult: 0, lastStandCutSec: 5, effects: [],
    returnEffect: 'steadfast', description: 'While downed, spend 5 seconds once to gain '+EFFECTS.steadfast.name+' on revival or respawn. '+EFFECTS.steadfast.desc }),

  // ===== KEEPER (healer / support) =====
  C('keeper', { id: 'c_keeper_mend', name: 'Kindle', unlockLevel: 1, cooldownSec: 6, targetType: 'ally', powerMult: 0, heal: { powerMult: 1.2, flat: 10 }, effects: [E('hearth_mend', 'target')],
    description: 'A warm, steady mending for yourself or an ally: an immediate heal, then healing every 3 s for 12 s.' }),
  C('keeper', { id: 'c_keeper_ward', name: 'Ward of Iron', unlockLevel: 2, cooldownSec: 14, targetType: 'ally', powerMult: 0, effects: [E('iron_ward', 'target')],
    description: 'Wrap yourself or an ally in a warding of old iron resolve: +30% Defense and less damage taken.' }),
  C('keeper', { id: 'c_keeper_circle', name: 'Fireside', unlockLevel: 4, cooldownSec: 18, targetType: 'allies_aoe', powerMult: 0, heal: { powerMult: 0.9, flat: 6 }, effects: [E('hearth_mend', 'allies')],
    description: 'Draw a circle of warmth around your party. Nearby allies are healed now and keep mending.' }),
  C('keeper', { id: 'c_keeper_rebuke', name: 'Censure', unlockLevel: 6, cooldownSec: 8, powerMult: 1.4, effects: [E('weaken')],
    description: 'Strike an enemy with a keeper\'s hard authority. It hits back weaker.' }),
  C('keeper', { id: 'c_keeper_vigil', name: 'Watch by Night', unlockLevel: 8, cooldownSec: 30, targetType: 'allies_aoe', powerMult: 0, effects: [E('steadfast', 'allies'), E('bulwark', 'allies')],
    description: 'Stand watch over the party through the worst of it. Allies gain Firm Footing and Shield Wall.' }),
  C('keeper', { id: 'u_keeper', name: 'All Come Home', unlockLevel: 10, cooldownSec: 120, slot: 'ultimate', targetType: 'allies_aoe', powerMult: 0, heal: { powerMult: 2.5, flat: 20 }, effects: [E('hearth_mend', 'allies'), E('iron_ward', 'allies')],
    description: 'Build the fire high. Every ally nearby is healed strongly, keeps mending, and stands behind Ward of Iron.' }),
  C('keeper', { id: 'ls_keeper', name: 'Bank the Flame', unlockLevel: 1, cooldownSec: 0, slot: 'last_stand', targetType: 'self', powerMult: 0, lastStandCutSec: 5, effects: [],
    returnEffect: 'hearth_mend', description: 'While downed, spend 5 seconds once to gain '+EFFECTS.hearth_mend.name+' on revival or respawn. '+EFFECTS.hearth_mend.desc }),

  // ===== REMNANT (proposal) =====
  C('remnant', { id: 'c_remnant_cut', name: 'Second Edge', unlockLevel: 1, cooldownSec: 6, powerMult: 1.5, critBonus: 0.1, effects: [E('bleed')],
    description: 'A jagged strike with whatever is still sharp. Leaves a bleeding cut.' }),
  C('remnant', { id: 'c_remnant_ash', name: 'Cinder Sign', unlockLevel: 2, cooldownSec: 10, powerMult: 1.0, effects: [E('exposed'), E('blight')],
    description: 'Press ash from the last fight into the target\'s wounds. Applies Guard Down and Fen Blight.' }),
  C('remnant', { id: 'c_remnant_stays', name: 'What Remains', unlockLevel: 4, cooldownSec: 20, targetType: 'self', powerMult: 0, effects: [E('steadfast', 'self'), E('keen_edge', 'self')],
    description: 'Hold on to what the fight left you. Gain Firm Footing and True Edge.' }),
  C('remnant', { id: 'c_remnant_beside', name: 'Another at Your Side', unlockLevel: 6, cooldownSec: 22, targetType: 'ally', powerMult: 0, effects: [E('fleetstep', 'target'), E('keen_edge', 'target')],
    description: 'Step in beside an ally and keep them moving. They gain Swift Foot and True Edge.' }),
  C('remnant', { id: 'c_remnant_scatter', name: 'Splintered Echo', unlockLevel: 8, cooldownSec: 12, powerMult: 1.1, targetType: 'enemies_aoe', effects: [E('bleed', 'targets')],
    description: 'Fling broken shards outward. Nearby enemies are cut and start bleeding.' }),
  C('remnant', { id: 'u_remnant', name: 'Once More, As Before', unlockLevel: 10, cooldownSec: 90, slot: 'ultimate', powerMult: 3.0, effects: [E('bleed', 'target', { stacks: 3 }), E('exposed')],
    description: 'Everything left in you, spent on one target. Massive damage, full bleeding, and applies Guard Down.' }),
  C('remnant', { id: 'ls_remnant', name: 'Again I Rise', unlockLevel: 1, cooldownSec: 0, slot: 'last_stand', targetType: 'self', powerMult: 0, lastStandCutSec: 5, effects: [],
    returnEffect: 'war_cry', description: 'While downed, spend 5 seconds once to gain '+EFFECTS.war_cry.name+' on revival or respawn. '+EFFECTS.war_cry.desc }),

  // ===== PURSUER (proposal) =====
  C('pursuer', { id: 'c_pursuer_mark', name: 'Name the Quarry', unlockLevel: 1, cooldownSec: 10, powerMult: 0.8, effects: [E('marked_quarry')],
    description: 'Mark your quarry. It takes more damage and cannot shake you off as easily.' }),
  C('pursuer', { id: 'c_pursuer_stride', name: 'Shorten the Step', unlockLevel: 2, cooldownSec: 8, powerMult: 1.4, effects: [E('hamstring')],
    description: 'A low strike at the legs that cuts the target\'s stride. Applies Cut Tendon.' }),
  C('pursuer', { id: 'c_pursuer_gap', name: 'Gain Ground', unlockLevel: 4, cooldownSec: 12, powerMult: 1.7, bonusVsEffect: { effect: 'marked_quarry', mult: 1.25 }, effects: [],
    description: 'Rush the distance down and strike. 25% more damage against Hunter’s Mark.' }),
  C('pursuer', { id: 'c_pursuer_pace', name: 'Sound the Hunt', unlockLevel: 6, cooldownSec: 24, targetType: 'allies_aoe', powerMult: 0, effects: [E('fleetstep', 'allies')],
    description: 'Set the pace for the hunt. Nearby allies gain Swift Foot.' }),
  C('pursuer', { id: 'c_pursuer_run', name: 'At Their Heels', unlockLevel: 8, cooldownSec: 14, powerMult: 2.0, critBonus: 0.15, effects: [E('bleed')],
    description: 'Chase the wounded quarry down and finish the run with a bleeding strike. Higher crit chance.' }),
  C('pursuer', { id: 'u_pursuer', name: 'Run to Ground', unlockLevel: 10, cooldownSec: 90, slot: 'ultimate', powerMult: 3.2, critBonus: 0.2, effects: [E('hamstring'), E('exposed')],
    description: 'Run the quarry to where there is nowhere left to go. Heavy damage, Cut Tendon and Guard Down.' }),
  C('pursuer', { id: 'ls_pursuer', name: 'Scent on the Wind', unlockLevel: 1, cooldownSec: 0, slot: 'last_stand', targetType: 'self', powerMult: 0, lastStandCutSec: 5, effects: [],
    returnEffect: 'keen_edge', description: 'While downed, spend 5 seconds once to gain '+EFFECTS.keen_edge.name+' on revival or respawn. '+EFFECTS.keen_edge.desc }),

  // ===== SIPHON (proposal) =====
  C('siphon', { id: 'c_siphon_draw', name: 'Take a Share', unlockLevel: 1, cooldownSec: 6, powerMult: 1.4, lifesteal: 0.3, effects: [],
    description: 'Draw strength out of the target. You heal for 30% of the damage dealt.' }),
  C('siphon', { id: 'c_siphon_thin', name: 'Blood Arrears', unlockLevel: 2, cooldownSec: 9, powerMult: 1.0, effects: [E('weaken'), E('blight')],
    description: 'Thin the target\'s strength. Applies Strength Sapped and Fen Blight.' }),
  C('siphon', { id: 'c_siphon_share', name: 'Pass the Cup', unlockLevel: 4, cooldownSec: 12, targetType: 'ally', powerMult: 0, heal: { powerMult: 1.4, flat: 8 }, effects: [],
    description: 'Pass what you have drawn to an ally, or keep it. Heals the target.' }),
  C('siphon', { id: 'c_siphon_hollow', name: 'Levy the Field', unlockLevel: 6, cooldownSec: 12, powerMult: 1.2, targetType: 'enemies_aoe', lifesteal: 0.2, effects: [E('blight', 'targets', { stacks: 2 })],
    description: 'Open a hollow pull around you. Nearby enemies take two stacks of Fen Blight, and part of what drains returns to you.' }),
  C('siphon', { id: 'c_siphon_pour', name: 'Return the Due', unlockLevel: 8, cooldownSec: 24, targetType: 'allies_aoe', powerMult: 0, effects: [E('hearth_mend', 'allies'), E('war_cry', 'allies')],
    description: 'Pour stolen strength back into your allies. They mend over time and gain Battle Call.' }),
  C('siphon', { id: 'u_siphon', name: 'Payment in Full', unlockLevel: 10, cooldownSec: 100, slot: 'ultimate', powerMult: 2.6, lifesteal: 0.5, effects: [E('weaken'), E('blight', 'target', { stacks: 3 })],
    description: 'Drain the target dry. Heavy damage, half of it returned to you as healing, plus Strength Sapped and heavy Fen Blight.' }),
  C('siphon', { id: 'ls_siphon', name: 'One Drop Owed', unlockLevel: 1, cooldownSec: 0, slot: 'last_stand', targetType: 'self', powerMult: 0, lastStandCutSec: 5, effects: [],
    returnEffect: 'second_draught', description: 'While downed, spend 5 seconds once to gain '+EFFECTS.second_draught.name+' on revival or respawn. '+EFFECTS.second_draught.desc }),
];
export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

export function cooldownTier(sec) { return sec <= 0 ? 'none' : sec <= 8 ? 'short' : sec <= 20 ? 'medium' : 'long'; }

// ---------- helpers ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const round1 = (v) => Math.round(v * 10) / 10;
const pct = (v) => Math.round(v * 1000) / 10 + '%';
export function mulberry32(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hashSeed(s) { if (typeof s === 'number') return s >>> 0; let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

// Pure damage math. casterMods / targetMods come from getStatModifiers().
// Returns { raw, mitigated, final, isCrit, blocked, breakdown }.
export function computeDamage(o = {}) {
  const c = o.caster || {}, t = o.target || {}, cm = o.casterMods || {}, tm = o.targetMods || {};
  const skill = o.skill || {};
  const powerMult = num(o.powerMult, num(skill.powerMult, 1)), flatBonus = num(o.flatBonus, num(skill.flatBonus, 0));
  const hits = Math.max(1, Math.floor(num(o.hits, num(skill.hits, 1))));
  const armorPen = clamp(num(o.armorPen, num(skill.armorPen, 0)), 0, 1);
  const attack = Math.max(0, num(c.attack, 10) * (1 + num(cm.attackPct)) + num(cm.attackFlat));
  const base = (attack * powerMult + flatBonus) * num(o.bonusMult, 1) * hits;

  const critChance = clamp(num(c.critChance, 0.05) + num(o.critBonus, num(skill.critBonus, 0)) + num(o.bonusCrit) + num(cm.critChance), 0, MAX_CRIT_CHANCE);
  const critMult = Math.max(1, num(o.critMult, BASE_CRIT_MULT) + num(skill.critMultBonus) + num(cm.critMult));
  let roll = null, isCrit;
  if (typeof o.forceCrit === 'boolean') isCrit = o.forceCrit;
  else { roll = o.rng ? o.rng() : Math.random(); isCrit = roll < critChance; }

  const variance = clamp(num(o.variance, VARIANCE), 0, 0.5);
  let vRoll = 1;
  if (o.noVariance) vRoll = 1; else { const r = o.rng ? o.rng() : Math.random(); vRoll = 1 - variance + 2 * variance * r; }
  const raw = base * vRoll * (isCrit ? critMult : 1);

  const defenseRaw = Math.max(0, num(t.defense) * (1 + num(tm.defensePct)) + num(tm.defenseFlat));
  const defenseEff = defenseRaw * (1 - armorPen);
  const mitigation = clamp(defenseEff / (defenseEff + DEFENSE_K), 0, MAX_MITIGATION);
  const mitigated = raw * mitigation;
  let after = raw - mitigated;
  const takenPct = num(tm.damageTakenPct);
  after *= Math.max(0, 1 + takenPct);
  const takenFlatPct = clamp(num(tm.damageTakenFlatPct), 0, 0.9);
  after *= 1 - takenFlatPct;
  const beforeShield = after;
  const shield = Math.max(0, num(tm.absorb, num(t.shield)));
  const blocked = Math.min(shield, after);
  after -= blocked;
  const final = raw > 0 ? Math.max(blocked >= beforeShield && beforeShield > 0 ? 0 : 1, Math.round(after)) : 0;
  return {
    raw: round1(raw), mitigated: round1(mitigated), final, isCrit, blocked: round1(blocked),
    breakdown: { attack: round1(attack), powerMult, flatBonus, hits, bonusMult: num(o.bonusMult, 1), varianceRoll: Math.round(vRoll * 1000) / 1000, critChance: Math.round(critChance * 1000) / 1000, critRoll: roll, critMult, defense: round1(defenseRaw), armorPen, defenseAfterPen: round1(defenseEff), mitigation: Math.round(mitigation * 1000) / 1000, damageTakenPct: takenPct, damageTakenReductionPct: takenFlatPct, beforeShield: round1(beforeShield), shield: round1(shield) },
  };
}

export function computeHeal(o = {}) {
  const c = o.caster || {}, cm = o.casterMods || {}, tm = o.targetMods || {}, h = o.heal || {};
  const attack = Math.max(0, num(c.attack, 10) * (1 + num(cm.attackPct)) + num(cm.attackFlat));
  const base = attack * num(h.powerMult, 1) + num(h.flat);
  const critChance = clamp(num(c.critChance, 0.05) + num(cm.critChance), 0, MAX_CRIT_CHANCE);
  let isCrit;
  if (typeof o.forceCrit === 'boolean') isCrit = o.forceCrit; else isCrit = (o.rng ? o.rng() : Math.random()) < critChance;
  const healingTaken = Math.max(0, 1 + num(tm.healingTakenPct));
  const amount = Math.max(0, Math.round(base * (isCrit ? num(o.critMult, BASE_CRIT_MULT) : 1) * healingTaken));
  return { amount, isCrit, breakdown: { attack: round1(attack), powerMult: num(h.powerMult, 1), flat: num(h.flat), critChance, healingTaken } };
}

// ---------- engine ----------
export function createSkills({ rpg = null, player = null, storage = null, busOverride = null, gcd = GCD_SEC } = {}) {
  const ev = busOverride || bus;
  const store = storage || (() => { try { return typeof window !== 'undefined' ? window.localStorage : null; } catch (e) { return null; } })();
  const read = (k) => { try { const r = store && store.getItem(k); return r ? JSON.parse(r) : null; } catch (e) { return null; } };
  const write = (k, v) => { try { if (store) store.setItem(k, JSON.stringify(v)); } catch (e) { /* session only */ } };

  const saved = read(SAVE_KEY) || {};
  let classId = CLASS_IDS.includes(saved.classId) ? saved.classId : 'burden';
  // Old saves can contain a catalog test selection. Never let it override a real loadout.
  let weaponOverride = null;
  const loadouts = {};
  let revision = 0;
  const save = () => write(SAVE_KEY, { v: 1, classId, weaponType: weaponOverride, loadouts });
  // Retain the old three defaults (including their unlock gates) for legacy saves.
  // Validate persisted IDs against this class's ordinary skills before using them.
  const defaults = {};
  for (const cls of CLASS_IDS) {
    const pool = SKILLS.filter(s => s.classId === cls && s.slot === 'class').sort((a,b)=>a.unlockLevel-b.unlockLevel);
    defaults[cls] = pool.slice(0,3).map(s=>s.id);
    const ids = saved.loadouts?.[cls];
    loadouts[cls] = Array.isArray(ids) && ids.length === 3 && new Set(ids).size === 3 &&
      ids.every(id=>pool.some(s=>s.id===id)) ? ids.slice() : defaults[cls].slice();
  }

  const cooldowns = new Map();   // skillId -> remaining seconds
  let gcdLeft = 0;
  const targets = new Map();     // targetId -> [effect instances]
  let uid = 1, clock = 0;
  const bonds = new Map();       // casterId -> targetId (Bonded: one bond at a time)

  const level = () => (rpg && rpg.getLevel ? rpg.getLevel() : 1);
  function weaponFamily(id){
    // Stonebearers use the hammer model for the shared legacy starter ID.
    if(id && id!=='otis_sword' && WEAPON_ITEM_TYPES[id]) return WEAPON_ITEM_TYPES[id];
    return classId==='burden'?'hammer':'sword';
  }
  function equippedWeaponType() {
    return rpg?.getEquipment ? weaponFamily(rpg.getEquipment().weapon) : weaponOverride || weaponFamily();
  }
  rpg?.onChange?.(snap=>{
    if(snap.reason!=='reset' && (snap.slot!=='weapon'||!['equip','unequip'].includes(snap.reason)))return;
    ++revision;
    emit('skills:loadout',{classId,weaponType:equippedWeaponType(),slots:getLoadout()});
  });
  const emit = (name, data) => { try { ev.emit(name, data); } catch (e) { /* listener error */ } };

  // ----- effects -----
  function list(id) { if (!targets.has(id)) targets.set(id, []); return targets.get(id); }
  function resolveSpec(spec) {
    const base = typeof spec === 'string' ? EFFECTS[spec] : Object.assign({}, EFFECTS[spec.effect || spec.id] || {}, spec);
    return base ? Object.assign({}, base) : null;
  }
  function applyEffect(targetId, spec, casterStats = null, opts = {}) {
    const s = resolveSpec(spec); if (!s || !targetId) return null;
    const arr = list(targetId);
    const caster = casterStats || (rpg ? rpg.getStats() : { attack: 10 });
    const addStacks = Math.max(1, Math.floor(num(typeof spec === 'object' ? spec.stacks : 1, 1)));
    let inst = arr.find((e) => e.id === s.id && (!s.sourceKeyed || e.source === opts.source));
    const duration = num(typeof spec === 'object' && spec.duration != null ? spec.duration : s.duration, 10);
    let action = 'applied';
    if (inst) {
      action = s.stackRule === 'stack' ? 'stacked' : 'refreshed';
      if (s.stackRule === 'stack') inst.stacks = Math.min(s.maxStacks || 1, inst.stacks + addStacks);
      inst.remaining = duration; inst.casterAttack = num(caster.attack, 10); inst.casterId = opts.casterId || inst.casterId;
    } else {
      inst = { uid: uid++, id: s.id, name: s.name, kind: s.kind, targetId, stacks: Math.min(s.maxStacks || 1, addStacks), remaining: duration, duration,
        tickInterval: num(s.tickInterval), untilTick: num(s.tickInterval), tickScale: num(s.tickScale), tickFlat: num(s.tickFlat),
        mods: Object.assign({}, s.mods || {}), casterAttack: num(caster.attack, 10), casterId: opts.casterId || 'player', source: opts.source || null,
        absorb: 0, absorbMax: 0 };
      if (s.kind === 'shield') { inst.absorbMax = Math.round(num(s.absorb, num(caster.attack, 10) * num(s.absorbScale, 1))); inst.absorb = inst.absorbMax; }
      arr.push(inst);
    }
    if (s.kind === 'shield' && action !== 'applied') { inst.absorbMax = Math.round(num(s.absorb, num(caster.attack, 10) * num(s.absorbScale, 1))); inst.absorb = inst.absorbMax; }
    const out = snapshotEffect(inst);
    emit('skills:effect', { action, targetId, effect: out });
    return out;
  }
  function snapshotEffect(e) { return { uid: e.uid, id: e.id, name: e.name, kind: e.kind, targetId: e.targetId, stacks: e.stacks, remaining: round1(e.remaining), duration: e.duration, absorb: e.absorb, absorbMax: e.absorbMax, casterId: e.casterId }; }
  const getEffects = (targetId) => (targets.get(targetId) || []).map(snapshotEffect);
  function removeEffect(targetId, effectId) {
    const arr = targets.get(targetId); if (!arr) return false;
    const i = arr.findIndex((e) => e.id === effectId); if (i < 0) return false;
    const [e] = arr.splice(i, 1); emit('skills:effect', { action: 'removed', targetId, effect: snapshotEffect(e) }); return true;
  }
  function clearEffects(targetId) {
    if (targetId == null) { for (const k of [...targets.keys()]) clearEffects(k); return; }
    const arr = targets.get(targetId) || []; targets.delete(targetId);
    for (const e of arr) emit('skills:effect', { action: 'removed', targetId, effect: snapshotEffect(e) });
  }
  function getStatModifiers(targetId) {
    const m = { attackFlat: 0, attackPct: 0, defenseFlat: 0, defensePct: 0, critChance: 0, critMult: 0, moveSpeedPct: 0, damageTakenPct: 0, damageTakenFlatPct: 0, healingTakenPct: 0, absorb: 0, staggered: false };
    for (const e of targets.get(targetId) || []) {
      for (const [k, v] of Object.entries(e.mods || {})) {
        if (k === 'staggered') { m.staggered = true; continue; }
        m[k] = num(m[k]) + v * e.stacks;
      }
      if (e.kind === 'shield') m.absorb += e.absorb;
    }
    m.defensePct = Math.max(-0.9, m.defensePct); m.moveSpeedPct = Math.max(-0.9, m.moveSpeedPct); m.attackPct = Math.max(-0.9, m.attackPct);
    return m;
  }
  // Apply a shield to incoming damage on a target (used by callers resolving enemy hits on allies/player).
  function absorbDamage(targetId, dmg) {
    let left = Math.max(0, dmg), blocked = 0;
    for (const e of targets.get(targetId) || []) {
      if (e.kind !== 'shield' || e.absorb <= 0 || left <= 0) continue;
      const b = Math.min(e.absorb, left); e.absorb -= b; left -= b; blocked += b;
      if (e.absorb <= 0) removeEffect(targetId, e.id);
    }
    return { blocked: round1(blocked), remaining: round1(left) };
  }

  function tickEffects(dt) {
    const ticks = [];
    for (const [tid, arr] of [...targets.entries()]) {
      for (const e of [...arr]) {
        if (e.tickInterval > 0 && (e.kind === 'dot' || e.kind === 'hot')) {
          e.untilTick -= dt;
          while (e.untilTick <= 1e-9 && e.remaining - dt > -1e-9) {
            e.untilTick += e.tickInterval;
            const per = (e.tickFlat + e.tickScale * e.casterAttack) * e.stacks;
            const tmods = getStatModifiers(tid);
            let amount;
            if (e.kind === 'dot') amount = Math.max(1, Math.round(per * Math.max(0, 1 + tmods.damageTakenPct) * (1 - clamp(tmods.damageTakenFlatPct, 0, 0.9))));
            else amount = Math.max(0, Math.round(per * Math.max(0, 1 + tmods.healingTakenPct)));
            const t = { targetId: tid, effectId: e.id, name: e.name, kind: e.kind, stacks: e.stacks, amount, casterId: e.casterId, source: e.source };
            if (e.kind === 'hot' && tid === 'player' && player) { const before = player.hp; player.hp = Math.min(player.maxHp, player.hp + amount); t.applied = round1(player.hp - before); }
            ticks.push(t); emit('skills:tick', t);
          }
        }
        e.remaining -= dt;
        if (e.remaining <= 1e-9) { const i = arr.indexOf(e); if (i >= 0) arr.splice(i, 1); emit('skills:effect', { action: 'expired', targetId: tid, effect: snapshotEffect(e) }); }
      }
      if (!arr.length) targets.delete(tid);
    }
    return ticks;
  }

  // ----- cooldowns -----
  function tick(dt) {
    dt = Math.max(0, num(dt)); clock += dt;
    if (gcdLeft > 0) { const was = gcdLeft; gcdLeft = Math.max(0, gcdLeft - dt); if (was > 0 && gcdLeft === 0) emit('skills:cooldown', { skillId: null, gcd: true, ready: true }); }
    for (const [id, r] of [...cooldowns.entries()]) {
      const n = r - dt;
      if (n <= 1e-9) { cooldowns.delete(id); emit('skills:cooldown', { skillId: id, remaining: 0, ready: true }); } else cooldowns.set(id, n);
    }
    return tickEffects(dt);
  }
  const getCooldown = (id) => round1(cooldowns.get(id) || 0);
  const getGcd = () => round1(gcdLeft);
  function isReady(id) { const s = SKILL_BY_ID[id]; if (!s) return false; return canUse(id).ok; }
  function canUse(id, opts = {}) {
    const s = SKILL_BY_ID[id]; if (!s) return { ok: false, reason: 'unknown_skill' };
    const lv = level();
    if (lv < s.unlockLevel) return { ok: false, reason: 'locked_level', unlockLevel: s.unlockLevel };
    if (!opts.ignoreMatch) {
      if (s.category === 'weapon' && s.weaponType !== (opts.weaponType || equippedWeaponType())) return { ok: false, reason: 'wrong_weapon', weaponType: s.weaponType };
      if (s.slot === 'weapon_variant' && !opts.allowVariants) return { ok: false, reason: 'variant_not_equipped' };   // bible 8.8: one weapon skill per weapon
      if (s.category === 'class' && s.classId !== (opts.classId || classId)) return { ok: false, reason: 'wrong_class', classId: s.classId };
    }
    if (s.slot === 'last_stand' && !opts.lastStand) return { ok: false, reason: 'last_stand_only' };
    if ((cooldowns.get(id) || 0) > 0) return { ok: false, reason: 'cooldown', remaining: getCooldown(id) };
    if (gcdLeft > 0 && s.slot !== 'last_stand') return { ok: false, reason: 'gcd', remaining: getGcd() };
    return { ok: true };
  }

  // ----- targeting -----
  function resolveTargets(s, o) {
    switch (s.targetType) {
      case 'self': return { ids: [o.casterId || 'player'], side: 'ally' };
      case 'ally': return { ids: [o.targetId || o.casterId || 'player'], side: 'ally' };
      case 'allies_aoe': { const ids = Array.isArray(o.allies) && o.allies.length ? o.allies.slice() : [o.casterId || 'player']; if (!ids.includes(o.casterId || 'player')) ids.unshift(o.casterId || 'player'); return { ids, side: 'ally' }; }
      case 'enemy': return o.targetId ? { ids: [o.targetId], side: 'enemy' } : { ids: [], side: 'enemy', missing: true };
      case 'enemies_aoe': { const ids = Array.isArray(o.targets) && o.targets.length ? o.targets.slice() : (o.targetId ? [o.targetId] : []); return { ids, side: 'enemy', missing: !ids.length }; }
      default: return { ids: [], side: 'enemy', missing: true };
    }
  }

  function runSkill(skillId, o = {}, dry) {
    const s = SKILL_BY_ID[skillId];
    if (!s) return { ok: false, reason: 'unknown_skill', skillId };
    if (!dry) { const chk = canUse(skillId, o); if (!chk.ok) return Object.assign({ ok: false, skillId }, chk); }
    const casterId = o.casterId || 'player';
    const caster = o.casterStats || (casterId === 'player' && rpg ? rpg.getStats() : { attack: 10, critChance: 0.05, defense: 0 });
    const tg = resolveTargets(s, o);
    if (tg.missing && !dry) return { ok: false, reason: 'no_target', skillId };
    if (tg.missing && dry) tg.ids = [s.targetType === 'enemies_aoe' ? 'enemy' : 'enemy'];
    const rng = o.seed != null ? mulberry32(hashSeed(o.seed)) : null;
    const casterMods = getStatModifiers(casterId);
    const hits = [], heals = [], applied = [];
    for (const tid of tg.ids) {
      const tmods = getStatModifiers(tid);
      const tstats = (o.targetStatsById && o.targetStatsById[tid]) || o.targetStats || (tg.side === 'enemy' ? { defense: 0 } : {});
      if (tg.side === 'enemy' && s.powerMult > 0) {
        let bonusMult = 1;
        if (s.bonusVsEffect && (targets.get(tid) || []).some((e) => e.id === s.bonusVsEffect.effect)) bonusMult = s.bonusVsEffect.mult;
        const d = computeDamage({ caster, target: tstats, casterMods, targetMods: tmods, skill: s, bonusMult, rng, forceCrit: dry ? false : o.forceCrit, noVariance: dry || o.noVariance, critMult: o.critMult });
        const crit = dry ? computeDamage({ caster, target: tstats, casterMods, targetMods: tmods, skill: s, bonusMult, forceCrit: true, noVariance: true, critMult: o.critMult }) : null;
        hits.push(Object.assign({ targetId: tid }, d, dry ? { critFinal: crit.final } : {}));
        if (!dry && d.blocked > 0) absorbDamage(tid, d.blocked);
        const drain = (s.lifesteal || 0) + (casterMods.skillDrain || 0);
        if (!dry && drain) { const h = Math.round(d.final * drain); if (h > 0) { heals.push({ targetId: casterId, amount: h, lifesteal: true }); } }
      }
      if (s.heal) {
        const h = computeHeal({ caster, casterMods, targetMods: tmods, heal: s.heal, rng, forceCrit: dry ? false : o.forceCrit });
        const critH = dry ? computeHeal({ caster, casterMods, targetMods: tmods, heal: s.heal, forceCrit: true }) : null;
        heals.push(Object.assign({ targetId: tid }, h, dry ? { critAmount: critH.amount } : {}));
      }
    }
    // effects
    for (const es of s.effects || []) {
      const def = EFFECTS[es.effect]; if (!def) continue;
      let ids = [];
      if (es.target === 'self') ids = [casterId];
      else if (es.target === 'allies') ids = Array.isArray(o.allies) && o.allies.length ? [...new Set([casterId, ...o.allies])] : (tg.side === 'ally' ? tg.ids : [casterId]);
      else if (es.target === 'targets') ids = tg.ids;
      else ids = tg.ids;
      for (const tid of ids) {
        if (dry) { applied.push({ targetId: tid, effect: es.effect, name: def.name, kind: def.kind, preview: true }); continue; }
        const r = applyEffect(tid, { effect: es.effect, stacks: es.stacks }, caster, { casterId, source: s.id });
        if (r) applied.push(r);
        if (es.effect === 'bonded_mark') bonds.set(casterId, tid);
      }
    }
    if (!dry) {
      for (const h of heals) {
        if (h.targetId === 'player' && player) { const before = player.hp; player.hp = Math.min(player.maxHp, player.hp + h.amount); h.applied = round1(player.hp - before); }
        emit('skills:heal', { skillId: s.id, casterId, targetId: h.targetId, amount: h.amount, isCrit: !!h.isCrit, lifesteal: !!h.lifesteal });
      }
      for (const h of hits) emit('skills:hit', { skillId: s.id, casterId, targetId: h.targetId, final: h.final, isCrit: h.isCrit, blocked: h.blocked, result: h });
      const cdMul = rpg ? (aggregateEquippedPerks(rpg.getEquipment()).mods.cooldownMul || 1) : 1;
      const effCd = s.cooldownSec > 0 ? Math.max(0.5, Math.round(s.cooldownSec * cdMul * 10) / 10) : 0;
      if (effCd > 0) cooldowns.set(s.id, effCd);
      if (gcd > 0 && s.slot !== 'last_stand') gcdLeft = gcd;
      emit('skills:cooldown', { skillId: s.id, remaining: s.cooldownSec, gcd: gcdLeft });
    }
    const res = { ok: true, skillId: s.id, name: s.name, targetType: s.targetType, targets: tg.ids, hits, heals, effects: applied, dryRun: !!dry, cooldownSec: s.cooldownSec };
    if (s.slot === 'last_stand') res.lastStandCutSec = s.lastStandCutSec;
    if (!dry) emit('skills:cast', { skillId: s.id, name: s.name, casterId, category: s.category, targetType: s.targetType, targets: tg.ids, result: res });
    return res;
  }
  const cast = (skillId, o) => runSkill(skillId, o || {}, false);
  const simulateCast = (skillId, o) => runSkill(skillId, o || {}, true);

  // ----- class / weapon selection -----
  function getLoadout() {
    const bar=loadouts[classId];
    // A reduced level or restored save cannot expose a locked reserve early.
    return bar.some((id,i)=>SKILL_BY_ID[id].unlockLevel>level() && id!==defaults[classId][i])
      ? defaults[classId].slice() : bar.slice();
  }
  function assignClassSkill(index,id) {
    const next=getLoadout(), skill=SKILL_BY_ID[id];
    if(!Number.isInteger(index)||index<0||index>=next.length||!skill||skill.classId!==classId||
       skill.slot!=='class'||skill.unlockLevel>level()||SKILL_BY_ID[next[index]].unlockLevel>level())return false;
    const old=next.indexOf(id);
    if(old===index)return true;
    if(old>=0)next[old]=next[index];
    next[index]=id;
    loadouts[classId]=next;
    ++revision;
    save();
    emit('skills:loadout',{classId,weaponType:equippedWeaponType(),slots:next.slice()});
    return true;
  }
  function setClass(id) { if (!CLASS_IDS.includes(id)) return false; classId = id; save(); emit('skills:loadout', { classId, weaponType: equippedWeaponType() }); return true; }
  function setWeaponType(id) { if(rpg?.getEquipment && id!=null)return false; if (id == null) { weaponOverride = null; save(); emit('skills:loadout', { classId, weaponType: equippedWeaponType() }); return true; } if (!WEAPON_IDS.includes(id)) return false; weaponOverride = id; save(); emit('skills:loadout', { classId, weaponType: id }); return true; }

  // ----- catalog views -----
  function describeEffect(es) {
    const d = EFFECTS[es.effect]; if (!d) return '';
    const who = es.target === 'self' ? 'self' : es.target === 'allies' ? 'allies' : es.target === 'targets' ? 'all enemies hit' : 'target';
    return d.name + (es.stacks > 1 ? ' ×' + es.stacks : '') + ' (' + who + '): ' + d.desc;
  }
  function mathSummary(s, o = {}) {
    const sim = simulateCast(s.id, Object.assign({ targetId: 'dummy', targetStats: o.targetStats || { defense: 0 } }, o));
    const parts = [];
    if (sim.hits.length) { const h = sim.hits[0]; parts.push('Damage ' + h.final + (h.critFinal ? ' (crit ' + h.critFinal + ')' : '') + (s.hits > 1 ? ' over ' + s.hits + ' hits' : '') + ' · ' + Math.round(s.powerMult * 100) + '% Attack' + (s.hits > 1 ? ' ×' + s.hits : '') + (s.armorPen ? ' · ignores ' + pct(s.armorPen) + ' armor' : '') + (s.critBonus ? ' · +' + pct(s.critBonus) + ' crit' : '')); }
    if (s.heal && sim.heals.length) { const h = sim.heals[0]; parts.push('Heal ' + h.amount + ' (crit ' + h.critAmount + ') · ' + Math.round(s.heal.powerMult * 100) + '% Attack + ' + (s.heal.flat || 0)); }
    if (s.lifesteal) parts.push('Heals you for ' + pct(s.lifesteal) + ' of damage dealt');
    parts.push('Cooldown ' + s.cooldownSec + 's (' + cooldownTier(s.cooldownSec) + ')');
    parts.push('Unlocks at level ' + s.unlockLevel);
    return parts.join(' · ');
  }
  function view(s, o) {
    return Object.assign({}, s, { cooldownTier: cooldownTier(s.cooldownSec), effectText: (s.effects || []).map(describeEffect), mathSummary: mathSummary(s, o),
      unlocked: level() >= s.unlockLevel, cooldownRemaining: getCooldown(s.id),
      usable: s.category === 'weapon' ? s.weaponType === equippedWeaponType() : s.classId === classId });
  }
  const getSkill = (id, o) => (SKILL_BY_ID[id] ? view(SKILL_BY_ID[id], o) : null);
  function listSkills(filter = {}) {
    return SKILLS.filter((s) => (!filter.category || s.category === filter.category) && (!filter.weaponType || s.weaponType === filter.weaponType) && (!filter.classId || s.classId === filter.classId) && (!filter.slot || s.slot === filter.slot)).map((s) => view(s, filter));
  }
  const getWeaponSkill = (wt) => { const s = SKILLS.find((x) => x.category === 'weapon' && x.slot === 'weapon' && x.weaponType === (wt || equippedWeaponType())); return s ? view(s) : null; };

  function getSnapshot() {
    return { classId, weaponType: equippedWeaponType(), weaponOverride, level: level(), gcd: getGcd(),
      cooldowns: Object.fromEntries([...cooldowns.entries()].map(([k, v]) => [k, round1(v)])),
      effects: Object.fromEntries([...targets.keys()].map((k) => [k, getEffects(k)])), bonds: Object.fromEntries(bonds) };
  }
  function resetCooldowns() { cooldowns.clear(); gcdLeft = 0; }

  save();
  return {
    computeDamage, computeHeal, cast, simulateCast, tick, tickEffects,
    applyEffect, removeEffect, clearEffects, getEffects, getStatModifiers, absorbDamage,
    canUse, isReady, getCooldown, getGcd, resetCooldowns,
    getLoadout, assignClassSkill, loadoutRevision: () => revision,
    setClass, getClass: () => classId, setWeaponType, weaponFamily, getWeaponType: equippedWeaponType,
    listSkills, getSkill, getWeaponSkill, getSnapshot, mathSummary,
    skills: SKILLS, effects: EFFECTS, classes: CLASSES, weapons: WEAPONS, saveKey: SAVE_KEY, gcdSec: gcd,
  };
}
