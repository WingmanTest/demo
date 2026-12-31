// Phase 4.6 — The Six runtime:
// - Tareth Hald's rescue behind the Ithval cairn & personal save progression
// - Six split Ward shields reveal, Tareth's oath, and optional Ward roll inspection
// - Bellorn chapel theft & Dessa Orrel's report (via existing dessa_orrel interaction)
// - Last Acre Parting Stone (+275 XP / +250c) & Watch Dispatch (Human / Eryndor variants)
// - Foldway landing fix (Long Trestle (364.0, 1080.0)) & on-foot / Foldway arrival tracking
// - First meeting with Kivo and Sergeant Hester Gallow at Long Trestle (+370 XP / +350c)
//
// Boundary: Stops strictly at the first Long Trestle meeting with Kivo & Sergeant Hester Gallow.
// Phase 4.7 / Zone 2 quests (q_z2_drowned_truce) are NOT started here.
// Ownership: Gameplay, dialogue, saves, multiplayer presence, and empty THREE.Group actor hooks.
// Zero meshes, art, or CSS.
import * as THREE from 'three';
import { bus } from 'sh/events';
import { WATCH_DISPATCH, PORTAL, PORTAL_ARRIVAL, PORTAL_ARRIVAL_YAW } from 'sh/story_vein';

export const SIX_WARD_NAMES = [
  'Commander Vaelor Ord',
  'Serael Vey',
  'Bramor Kest',
  'Ilyra Dorn',
  'Maldric Rook',
  'Torvath Senn',
];

export const SIX_ANCHORS = {
  ithval: {
    cairn: { x: -980.0, z: 960.0, radius: 4.4 },
    rescueMount: {
      x: -980.0,
      z: 952.55,
      yaw: Math.PI,
      radius: 4.6,
      approachX: -977.5,
      approachZ: 953.8,
      approachYaw: -2.0344,
      visibleRadius: 65,
    },
    sixShields: {
      x: -980.0,
      z: 952.55,
      yaw: Math.PI,
      radius: 4.6,
    },
  },
  bellorn: {
    dessa: { x: -650.41, z: 1175.07, radius: 4.5 },
  },
  lastAcre: {
    partingStone: { x: -460.0, z: 680.0, radius: 4.6 },
    watchDispatch: { x: WATCH_DISPATCH.x, z: WATCH_DISPATCH.z, radius: 4.6 },
    foldway: { x: PORTAL.x, z: PORTAL.z, radius: 4.6 },
    foldwayArrival: { x: PORTAL_ARRIVAL.x, z: PORTAL_ARRIVAL.z, yaw: PORTAL_ARRIVAL_YAW },
  },
  longTrestle: {
    center: { x: 380.0, z: 1080.0 },
    kivo: { x: 374.5, z: 1077.8, yaw: 0.45, radius: 4.5 },
    hesterGallow: { x: 376.5, z: 1082.2, yaw: -0.45, radius: 4.5 },
  },
};

// Inline replayable checkpoints (mirrors evidence/4.6-the-six/fixtures/the_six_profiles.json)
export const SIX_CHECKPOINTS = {
  voss_defeated_p45_stop: { x: -977.5, z: 953.8, yaw: -2.0344, stage: 'post_voss' },
  voss_defeated_p45_stop_eryndor: { x: -977.5, z: 953.8, yaw: -2.0344, stage: 'post_voss', race: 'eryndor' },
  ithval_tareth_freed_mid_oath: { x: -977.5, z: 953.8, yaw: -2.0344, stage: 'mid_oath' },
  ithval_after_oath_skip_shields: { x: -650.41, z: 1179.0, yaw: Math.PI, stage: 'after_oath_skip' },
  ithval_after_oath_with_shields: { x: -650.41, z: 1179.0, yaw: Math.PI, stage: 'after_oath_shields' },
  chapel_report_done_last_acre: { x: -460.0, z: 684.0, yaw: Math.PI, stage: 'last_acre' },
  dispatch_read_foldway_ready: { x: -409.5, z: 704.0, yaw: Math.PI / 2, stage: 'foldway_ready' },
  long_trestle_stop_complete: { x: 372.0, z: 1080.0, yaw: PORTAL_ARRIVAL_YAW, stage: 'long_trestle_done' },
};

export function applyPhase46Checkpoint(profileId, race = null, storage = null) {
  const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  const meta = SIX_CHECKPOINTS[profileId];
  if (!meta || !ls) return null;
  const resolvedRace = race || meta.race || 'human';
  const normRace = resolvedRace === 'eryndor' ? 'eryndor' : 'human';
  const flags = {
    flag_prologue_done: true,
    flag_first_reprieve_seen: true,
    flag_pro_sword_granted: true,
    flag_pro_satchel_granted: true,
    flag_z1_tareth_saved: true,
    flag_z1_chain_received: true,
    flag_z1_tareth_went_west: true,
    flag_z1_wire_track_found: true,
    flag_z1_chain_delivered: true,
    flag_z1_satchel_delivered: true,
    flag_faction_orlain_vigil_intro: true,
    flag_cav1_dunwold_clue: true,
    flag_z1_ithval_cairn_read: true,
    flag_z1_voss_defeated: true,
  };
  const quests = {
    q_pro_when_moss_lay_sleeping: { status: 'completed', stepIndex: 3 },
    q_z1_last_of_the_ward: { status: 'completed', stepIndex: 2 },
    q_z1_five_sprigs: { status: 'completed', stepIndex: 1 },
    q_z1_four_turns_of_wire: { status: 'completed', stepIndex: 1 },
    q_z1_six_went_down: { status: 'completed', stepIndex: 1 },
    q_z1_dunwold_deep: { status: 'completed', stepIndex: 1, braziersLit: [0, 1, 2], orvenDefeated: true, dragMarksInspected: true },
    q_z1_whistle_across_the_mere: { status: 'active', stepIndex: 1, cairnRead: true, vossDefeated: true, phase45Complete: true },
  };
  const rewardClaims = {
    rw_pro_complete: { at: 1735500000000, xp: 100, copper: 25 },
    rw_pro_sword: { at: 1735500000000, xp: 0, copper: 0, items: ['otis_sword'] },
    rw_pro_satchel: { at: 1735500000000, xp: 0, copper: 0, items: ['aulder_satchel'] },
    rw_q_z1_last_of_the_ward: { at: 1735500000000, xp: 65, copper: 35 },
    rw_q_z1_five_sprigs: { at: 1735500000000, xp: 80, copper: 40 },
    rw_q_z1_four_turns_of_wire: { at: 1735500000000, xp: 105, copper: 60 },
    rw_q_z1_six_went_down: { at: 1735500000000, xp: 175, copper: 150 },
    rw_q_z1_dunwold_deep: { at: 1735500100000, xp: 240, copper: 220 },
    rw_q_z1_pine: { at: 1735500200000, xp: 195, copper: 200 },
    rw_q_z1_grist: { at: 1735500300000, xp: 345, copper: 500 },
  };
  const standing = { orlain_vigil: 250, dominion: 100 };
  const journal = {};
  let xp = 1305;
  let copper = 1230;
  let activeDialogueCursor = null;
  const sv = { v: 1, nesta: 'done', pine: 'done', grist: 'done', marrow: 'new', causeway: 'new' };

  if (meta.stage !== 'post_voss') {
    flags.flag_z1_tareth_freed = true;
    quests.q_z1_whistle_across_the_mere.tarethFreed = true;
  }
  if (meta.stage === 'mid_oath') {
    activeDialogueCursor = { scene: 'sc_z1_07_tareth_rescue', nodeId: 'z1_07_tareth_shields' };
  }
  if (['after_oath_skip', 'after_oath_shields', 'last_acre', 'foldway_ready', 'long_trestle_done'].includes(meta.stage)) {
    flags.flag_z1_tareth_sworn_chronicler = true;
    quests.q_z1_whistle_across_the_mere.stepIndex = 2;
    quests.q_z1_whistle_across_the_mere.oathSworn = true;
  }
  if (['after_oath_shields', 'last_acre', 'foldway_ready', 'long_trestle_done'].includes(meta.stage)) {
    flags.flag_z1_six_shields_inspected = true;
    quests.q_z1_whistle_across_the_mere.shieldsInspected = true;
    journal.sixShields = SIX_WARD_NAMES.slice();
  }
  if (['last_acre', 'foldway_ready', 'long_trestle_done'].includes(meta.stage)) {
    flags.flag_z1_chapel_theft_seen = true;
    flags.flag_z1_nelyra_sister_stolen = true;
    quests.q_z1_whistle_across_the_mere.status = 'completed';
    quests.q_z1_whistle_across_the_mere.stepIndex = 3;
    quests.q_z1_whistle_across_the_mere.stepId = 'done';
    quests.q_z1_beyond_last_acre = { status: 'active', stepIndex: 0 };
  }
  if (['foldway_ready', 'long_trestle_done'].includes(meta.stage)) {
    flags.flag_z1_last_acre_read = true;
    flags.flag_z1_dispatch_read = true;
    quests.q_z1_beyond_last_acre = { status: 'completed', stepIndex: 1, stepId: 'done' };
    quests.q_z1_letter_in_the_rain = { status: 'active', stepIndex: 0, stepId: 'step_1_letter' };
    rewardClaims.rw_q_z1_marrow = { at: 1735500400000, xp: 275, copper: 250 };
    standing.orlain_vigil = 300;
    xp = 1580;
    copper = 1480;
    sv.marrow = 'done';
  }
  if (meta.stage === 'long_trestle_done') {
    flags.flag_z2_arrival_mode = 'foldway';
    flags.flag_z2_kivo_met = true;
    flags.flag_z2_hester_met = true;
    flags.flag_z2_handoff_open = true;
    quests.q_z1_letter_in_the_rain = { status: 'completed', stepIndex: 1, stepId: 'done' };
    rewardClaims.rw_q_z1_causeway = { at: 1735500500000, xp: 370, copper: 350 };
    standing.orlain_vigil = 350;
    xp = 1950;
    copper = 1830;
    sv.causeway = 'done';
  }

  ls.setItem('sh_quests_v1', JSON.stringify({
    version: 1,
    race: normRace,
    flags,
    quests,
    rewardClaims,
    inventory: { otis_sword: 1, sixfold_ward_chain: 1, aulder_satchel: 1 },
    standing,
    journal,
    xp,
    copper,
    activeDialogueCursor,
  }));
  ls.setItem('sh_caves_v1', JSON.stringify({
    v: 1,
    caves: {
      dunwold: { schema: 'p45_shared', lit: [0, 1, 2], orvenDefeated: true, done: true, clue: 'dunwold_vaulgor_drag_marks' },
    },
  }));
  ls.setItem('sh_story_vein_v1', JSON.stringify(sv));
  ls.setItem('sh_road_stops_v1', JSON.stringify({ v: 1, mabry: 'done', rusk: 'done', fen: [1, 1, 1, 1, 1], spool: [1, 1, 1, 1], wireTrack: true, discount: true, chainAwarded: true }));
  return { applied: true, profileId, race: normRace, position: { x: meta.x, z: meta.z, yaw: meta.yaw } };
}

const P46_CKPT_SESSION_KEY = 'sh_p46_ckpt_consumed_v1';

// Private-test-only, one-shot checkpoint consumer:
// - Restricted to ?preview=1 (never runs on normal live URLs).
// - Strips p46_checkpoint from the URL via history.replaceState AND records a one-shot sessionStorage token
//   so reloads (even if the URL retains p46_checkpoint) never wipe personal progress (e.g. Tareth's oath).
export function consumePhase46CheckpointUrl(qs, opts = {}) {
  if (!qs || typeof qs.has !== 'function' || !qs.has('p46_checkpoint')) return null;
  const isPrivatePreview = qs.get('preview') === '1';
  if (!isPrivatePreview) return { applied: false, reason: 'preview_required' };
  const profileId = qs.get('p46_checkpoint');
  const meta = SIX_CHECKPOINTS[profileId];
  if (!meta) return { applied: false, reason: 'unknown_profile', profileId };
  const explicitRace = qs.get('race');
  const normRace = (explicitRace || meta.race || 'human') === 'eryndor' ? 'eryndor' : 'human';
  const token = profileId + ':' + normRace;
  const ss = opts.sessionStorage || (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
  const ls = opts.localStorage || (typeof localStorage !== 'undefined' ? localStorage : null);
  const loc = opts.location || (typeof location !== 'undefined' ? location : null);
  const hist = opts.history || (typeof history !== 'undefined' ? history : null);

  const stripParam = () => {
    try {
      if (loc && loc.href && hist && typeof hist.replaceState === 'function') {
        const u = new URL(loc.href);
        if (u.searchParams.has('p46_checkpoint')) {
          u.searchParams.delete('p46_checkpoint');
          hist.replaceState(null, '', u.toString());
        }
      }
    } catch { /* ignore */ }
  };

  let alreadyConsumed = false;
  try { alreadyConsumed = Boolean(ss && ss.getItem(P46_CKPT_SESSION_KEY) === token); } catch { /* ignore */ }
  if (alreadyConsumed) {
    stripParam();
    return { applied: false, reason: 'already_consumed', profileId, race: normRace };
  }

  const res = applyPhase46Checkpoint(profileId, normRace, ls);
  if (!res) return { applied: false, reason: 'apply_failed', profileId, race: normRace };
  try { if (ss) ss.setItem(P46_CKPT_SESSION_KEY, token); } catch { /* ignore */ }
  stripParam();
  return res;
}

export function createTheSix({
  gfx = null,
  level = null,
  player = null,
  ui = null,
  rpg = null,
  questEngine = null,
  storyVein = null,
  bellorn = null,
  southernOrlain = null,
  corrickFill = null,
  mp = null,
} = {}) {
  const scene = gfx?.scene || null;
  const gy = (x, z) => (level && typeof level.terrainY === 'function' ? level.terrainY(x, z) : 0);

  // ---------- Actor Handle Groups (empty placeholders; Astra attaches via setVisual) ----------
  const rootGroup = new THREE.Group();
  rootGroup.name = 'the_six_actors';
  if (scene) scene.add(rootGroup);

  function makeActorGroup(name, x, z, yaw = 0) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, gy(x, z), z);
    g.rotation.y = yaw;
    rootGroup.add(g);
    return g;
  }

  const ithvalSceneGroup = makeActorGroup(
    'ithval_rescue_scene',
    SIX_ANCHORS.ithval.rescueMount.x,
    SIX_ANCHORS.ithval.rescueMount.z,
    SIX_ANCHORS.ithval.rescueMount.yaw
  );
  let ithvalVisual = null;

  const sixShieldsGroup = makeActorGroup(
    'six_split_shields',
    SIX_ANCHORS.ithval.sixShields.x,
    SIX_ANCHORS.ithval.sixShields.z,
    SIX_ANCHORS.ithval.sixShields.yaw
  );
  let sixShieldsVisual = null;

  const dessaGroup = makeActorGroup('bellorn_dessa_p46', SIX_ANCHORS.bellorn.dessa.x, SIX_ANCHORS.bellorn.dessa.z);
  let dessaVisual = null;

  const partingStoneGroup = makeActorGroup('parting_stone', SIX_ANCHORS.lastAcre.partingStone.x, SIX_ANCHORS.lastAcre.partingStone.z);
  let partingStoneVisual = null;

  const watchDispatchGroup = makeActorGroup('watch_dispatch', SIX_ANCHORS.lastAcre.watchDispatch.x, SIX_ANCHORS.lastAcre.watchDispatch.z);
  let watchDispatchVisual = null;

  const foldwayGroup = makeActorGroup('foldway_last_acre', SIX_ANCHORS.lastAcre.foldway.x, SIX_ANCHORS.lastAcre.foldway.z);
  let foldwayVisual = null;

  const kivoGroup = makeActorGroup('npc_kivo', SIX_ANCHORS.longTrestle.kivo.x, SIX_ANCHORS.longTrestle.kivo.z, SIX_ANCHORS.longTrestle.kivo.yaw);
  let kivoVisual = null;

  const hesterGroup = makeActorGroup('npc_hester_gallow', SIX_ANCHORS.longTrestle.hesterGallow.x, SIX_ANCHORS.longTrestle.hesterGallow.z, SIX_ANCHORS.longTrestle.hesterGallow.yaw);
  let hesterVisual = null;

  // ---------- Local Runtime State ----------
  let disposed = false;
  let dialogueOpen = false;
  let handPauseActive = false;
  let wasIthvalVisible = false;
  let netSeq = 0;
  const sceneInstanceId = 'six_' + Math.random().toString(36).slice(2, 9);
  const seenPackets = new Set();
  const peerSessionMaxSeq = new Map();
  const peerStates = new Map();
  const stateListeners = new Set();

  function getRace() {
    const r = player?.race || questEngine?.state?.race || 'human';
    return r === 'eryndor' ? 'eryndor' : 'human';
  }

  function flags() {
    return questEngine?.state?.flags || {};
  }

  function distTo(x, z) {
    if (!player) return 0;
    return Math.hypot((player.x || 0) - x, (player.z || 0) - z);
  }

  // ---------- DEC-25 Ithval Visual State Snapshot (feeds ithval46.js directly) ----------
  function getIthvalVisualState() {
    const f = flags();
    const m = SIX_ANCHORS.ithval.rescueMount;
    const inRange = !player || distTo(m.x, m.z) <= m.visibleRadius;
    const visible = Boolean(f.flag_z1_voss_defeated) && inRange;
    const freed = Boolean(f.flag_z1_tareth_freed);
    const standing = freed;
    const handPause = Boolean(visible && freed && handPauseActive);
    return {
      visible,
      freed,
      standing,
      handPause,
      oathSworn: Boolean(f.flag_z1_tareth_sworn_chronicler),
      shieldsInspected: Boolean(f.flag_z1_six_shields_inspected),
      x: m.x,
      y: gy(m.x, m.z),
      z: m.z,
      yaw: m.yaw,
      approachX: m.approachX,
      approachZ: m.approachZ,
      radius: m.radius,
    };
  }

  function computeSnapshot(restored = false) {
    const f = flags();
    return {
      restored: Boolean(restored),
      sceneInstanceId,
      race: getRace(),
      ithval: getIthvalVisualState(),
      bellorn: {
        readyForChapelReport: Boolean(
          f.flag_z1_voss_defeated &&
          f.flag_z1_tareth_freed &&
          f.flag_z1_tareth_sworn_chronicler &&
          !f.flag_z1_chapel_theft_seen
        ),
        chapelTheftSeen: Boolean(f.flag_z1_chapel_theft_seen),
        nelyraSisterStolen: Boolean(f.flag_z1_nelyra_sister_stolen),
      },
      lastAcre: {
        partingStoneUnlocked: Boolean(f.flag_z1_chapel_theft_seen),
        partingStoneRead: Boolean(f.flag_z1_last_acre_read),
        dispatchUnlocked: Boolean(f.flag_z1_last_acre_read),
        dispatchRead: Boolean(f.flag_z1_dispatch_read),
        foldwayOpen: Boolean(f.flag_z1_dispatch_read || f.flag_z2_handoff_open),
        watchDispatchPos: { ...SIX_ANCHORS.lastAcre.watchDispatch },
        foldwayPos: { ...SIX_ANCHORS.lastAcre.foldway },
        foldwayArrivalPos: { ...SIX_ANCHORS.lastAcre.foldwayArrival },
      },
      longTrestle: {
        arrivalMode: f.flag_z2_arrival_mode || null,
        kivoMet: Boolean(f.flag_z2_kivo_met),
        hesterMet: Boolean(f.flag_z2_hester_met),
        handoffOpen: Boolean(f.flag_z2_handoff_open),
        z1Complete: Boolean(questEngine?.getFlag?.('flag_z1_complete')),
        phase46StopReached: Boolean(f.flag_z2_handoff_open && !questEngine?.state?.quests?.['q_z2_drowned_truce']),
      },
      journal: {
        sixShields: Array.isArray(questEngine?.state?.journal?.sixShields)
          ? questEngine.state.journal.sixShields.slice()
          : [],
      },
      peers: Object.fromEntries(peerStates.entries()),
    };
  }

  function emitState(reason = 'update', restored = false) {
    const snap = computeSnapshot(restored);
    try { bus.emit('theSix:state', { ...snap, reason }); } catch {}
    for (const fn of stateListeners) {
      try { fn(snap, reason); } catch {}
    }
    return snap;
  }

  // ---------- Real Net Helpers (soc_six_* prefix; personal progress never mutates peer) ----------
  function isNetOnline() {
    return Boolean(mp && mp.net && mp.net.online);
  }
  function myNr() {
    if (mp && mp.net && typeof mp.net.myNr === 'number' && mp.net.myNr > 0) return mp.net.myNr;
    if (mp && mp.net && typeof mp.net.myNr === 'function') return mp.net.myNr();
    if (mp && typeof mp.myNr === 'number' && mp.myNr > 0) return mp.myNr;
    if (mp && typeof mp.myNr === 'function') return mp.myNr();
    return 1;
  }
  function rememberPacket(key) {
    if (seenPackets.has(key)) return false;
    seenPackets.add(key);
    if (seenPackets.size > 400) {
      const first = seenPackets.values().next().value;
      seenPackets.delete(first);
    }
    return true;
  }
  function broadcastProgress(stage) {
    if (disposed || !isNetOnline() || typeof mp.net.send !== 'function') return false;
    const f = flags();
    netSeq += 1;
    const pkt = {
      k: 'soc_six_progress',
      sid: sceneInstanceId,
      seq: netSeq,
      nr: myNr(),
      stage,
      tarethFreed: Boolean(f.flag_z1_tareth_freed),
      oathSworn: Boolean(f.flag_z1_tareth_sworn_chronicler),
      shieldsInspected: Boolean(f.flag_z1_six_shields_inspected),
      chapelSeen: Boolean(f.flag_z1_chapel_theft_seen),
      lastAcreRead: Boolean(f.flag_z1_last_acre_read),
      dispatchRead: Boolean(f.flag_z1_dispatch_read),
      arrivalMode: f.flag_z2_arrival_mode || null,
      kivoMet: Boolean(f.flag_z2_kivo_met),
      hesterMet: Boolean(f.flag_z2_hester_met),
      handoffOpen: Boolean(f.flag_z2_handoff_open),
    };
    try {
      mp.net.send(3, pkt);
      return true;
    } catch {
      return false;
    }
  }
  function handleNetMessage(msg, fromNr) {
    if (disposed || !msg || typeof msg.k !== 'string' || !msg.k.startsWith('soc_six_')) return false;
    const sender = Number(msg.nr || fromNr || 0);
    if (sender === myNr()) return true;
    const sid = String(msg.sid || '');
    const seq = Number(msg.seq || 0);
    const sessKey = sender + ':' + sid;
    const maxSeen = peerSessionMaxSeq.get(sessKey);
    if (maxSeen !== undefined && seq <= maxSeen) return true;
    const key = sessKey + ':' + String(seq);
    if (!rememberPacket(key)) return true;
    peerSessionMaxSeq.set(sessKey, seq);

    // Peer progress is tracked purely as presence; personal flags & rewards are NEVER mutated by peer packets.
    peerStates.set(sender, {
      nr: sender,
      sid,
      seq,
      stage: msg.stage || 'unknown',
      tarethFreed: Boolean(msg.tarethFreed),
      oathSworn: Boolean(msg.oathSworn),
      shieldsInspected: Boolean(msg.shieldsInspected),
      chapelSeen: Boolean(msg.chapelSeen),
      lastAcreRead: Boolean(msg.lastAcreRead),
      dispatchRead: Boolean(msg.dispatchRead),
      arrivalMode: msg.arrivalMode || null,
      kivoMet: Boolean(msg.kivoMet),
      hesterMet: Boolean(msg.hesterMet),
      handoffOpen: Boolean(msg.handoffOpen),
      at: Date.now(),
    });
    emitState('peer_progress');
    return true;
  }

  // ---------- Dialogue Helper (Cursor-persisting wrapper around ui.dialogueGraph) ----------
  function saveCursor(sceneId, nodeId) {
    if (!questEngine?.state) return;
    questEngine.state.activeDialogueCursor = { scene: sceneId, nodeId, at: Date.now() };
    questEngine.save();
  }
  function clearCursor(sceneId) {
    if (!questEngine?.state?.activeDialogueCursor) return;
    if (!sceneId || questEngine.state.activeDialogueCursor.scene === sceneId) {
      questEngine.state.activeDialogueCursor = null;
      questEngine.save();
    }
  }
  function getResumeNode(sceneId, allowedIds) {
    const cur = questEngine?.state?.activeDialogueCursor;
    if (cur && cur.scene === sceneId && allowedIds.includes(cur.nodeId)) return cur.nodeId;
    return null;
  }

  async function runGraph(sceneId, nodes, startId) {
    if (disposed || dialogueOpen) return null;
    dialogueOpen = true;
    const prevLocked = player ? Boolean(player.locked) : false;
    if (player) player.locked = true;
    try {
      if (ui && typeof ui.dialogueGraph === 'function') {
        return await ui.dialogueGraph(nodes, startId, {
          onEnterNode(id, node) {
            if (node && typeof node.onEnter === 'function') node.onEnter();
          },
          onChoice(id, idx, ch) {
            if (ch && typeof ch.onSelect === 'function') ch.onSelect();
          },
        });
      }
      // Headless fallback: execute start node onEnter once
      nodes[startId]?.onEnter?.();
      return { endedAt: startId };
    } finally {
      handPauseActive = false;
      dialogueOpen = false;
      if (player) player.locked = prevLocked;
      emitState('dialogue_closed');
    }
  }

  // ---------- Beat 1: Tareth Rescue, Shield Reveal, Dent Pause & Oath (sc_z1_07_tareth_rescue) ----------
  async function runTarethRescueDialogue() {
    const f = flags();
    if (!f.flag_z1_voss_defeated) {
      return runGraph('sc_z1_07_tareth_rescue', {
        locked: {
          speaker: 'Tareth Hald',
          text: 'Voss still holds the hollow. Shatter his Bidding Iron first.',
          choices: [{ label: 'Leave', next: null }],
        },
      }, 'locked');
    }
    if (f.flag_z1_tareth_sworn_chronicler) {
      return runGraph('sc_z1_07_tareth_rescue', {
        sworn: {
          speaker: 'Tareth Hald',
          text: "I keep your tally, Errant. Back to Dessa in Bellorn—she needs to hear what Voss left in the ash.",
          choices: [{ label: 'Leave', next: null }],
        },
      }, 'sworn');
    }

    const nodes = {
      z1_07_tareth_freed: {
        speaker: 'Tareth Hald',
        text: "Cut the wrist-knot first—my fingers are numb. You shattered his iron. He's down. Wait... pull back that oilcloth by the ash.",
        onEnter: () => {
          handPauseActive = false;
          questEngine?.recordTarethFreed?.();
          saveCursor('sc_z1_07_tareth_rescue', 'z1_07_tareth_shields');
          broadcastProgress('tareth_freed');
          emitState('tareth_freed');
        },
        choices: [{ label: 'Pull back the oilcloth', next: 'z1_07_tareth_shields' }],
      },
      z1_07_tareth_shields: {
        speaker: 'Tareth Hald',
        text: "That's Uncle's dent. From the winter wolves at Mereward.",
        onEnter: () => {
          handPauseActive = true;
          saveCursor('sc_z1_07_tareth_rescue', 'z1_07_tareth_shields');
          questEngine?.emitCue?.('cue_z1_hold_tareth_hand', {
            scene: 'sc_z1_07_tareth_rescue',
            nodeId: 'z1_07_tareth_shields',
            handPause: true,
            x: SIX_ANCHORS.ithval.rescueMount.x,
            z: SIX_ANCHORS.ithval.rescueMount.z,
          });
          emitState('hand_pause_start');
        },
        choices: [
          {
            label: 'Continue',
            next: 'z1_07_tareth_shields_2',
            onSelect: () => {
              handPauseActive = false;
              emitState('hand_pause_clear');
            },
          },
        ],
      },
      z1_07_tareth_shields_2: {
        speaker: 'Tareth Hald',
        text: 'Six split shields. No bodies. Voss stripped their badges and marched them east past Last Acre before dawn.',
        onEnter: () => {
          handPauseActive = false;
          saveCursor('sc_z1_07_tareth_rescue', 'z1_07_tareth_shields_2');
          emitState('shields_explained');
        },
        choices: [{ label: 'Continue', next: 'z1_07_tareth_oath' }],
      },
      z1_07_tareth_oath: {
        speaker: 'Tareth Hald',
        text: 'I swear by these six names, Errant: wherever they dragged the Ward, I keep your tally. You walk north, I walk behind.',
        onEnter: () => {
          handPauseActive = false;
          saveCursor('sc_z1_07_tareth_rescue', 'z1_07_tareth_oath');
        },
        choices: [
          {
            label: 'Accept Tareth’s Oath',
            next: null,
            onSelect: () => {
              questEngine?.recordTarethOath?.();
              clearCursor('sc_z1_07_tareth_rescue');
              broadcastProgress('tareth_oath');
              emitState('tareth_oath');
              storyVein?.sync?.();
            },
          },
        ],
      },
    };

    const resumeId = getResumeNode('sc_z1_07_tareth_rescue', [
      'z1_07_tareth_freed',
      'z1_07_tareth_shields',
      'z1_07_tareth_shields_2',
      'z1_07_tareth_oath',
    ]);
    const startId = resumeId || (f.flag_z1_tareth_freed ? 'z1_07_tareth_shields' : 'z1_07_tareth_freed');
    return runGraph('sc_z1_07_tareth_rescue', nodes, startId);
  }

  // ---------- Beat 2: Optional Six Split Shields Inspection (obj_shields_inspect) ----------
  async function runSixShieldsInspectDialogue() {
    const f = flags();
    if (!f.flag_z1_tareth_freed) return null;
    const nodes = {
      z1_07_shields_inspect: {
        speaker: 'Six Split Shields · Ithval',
        text: 'Six Ward shields split down the iron boss: Commander Vaelor Ord, Serael Vey, Bramor Kest, Ilyra Dorn, Maldric Rook, and Torvath Senn.',
        onEnter: () => {
          saveCursor('sc_z1_07_shields_inspect', 'z1_07_shields_inspect');
        },
        choices: [
          {
            label: 'Record the Six Names',
            next: null,
            onSelect: () => {
              questEngine?.recordSixShieldsInspected?.();
              clearCursor('sc_z1_07_shields_inspect');
              broadcastProgress('shields_inspected');
              emitState('shields_inspected');
            },
          },
        ],
      },
    };
    return runGraph('sc_z1_07_shields_inspect', nodes, 'z1_07_shields_inspect');
  }

  // ---------- Beat 3: Bellorn Chapel Theft & Dessa's Report (sc_z1_08_chapel_theft) ----------
  async function runChapelTheftDialogue() {
    const f = flags();
    if (f.flag_z1_chapel_theft_seen) {
      return runGraph('sc_z1_08_chapel_theft', {
        z1_08_after: {
          speaker: 'Dessa Orrel · Bellorn Factor',
          text: "Go east to Last Acre and find those barges. Bellorn's doors stay barred until you return.",
          choices: [{ label: 'Leave', next: null }],
        },
      }, 'z1_08_after');
    }

    const nodes = {
      z1_08_maren_alarm: {
        speaker: 'Maren Vale',
        text: "Dessa—the chapel latch was pried before dawn. Three fresh biers are empty, including Nelyra's sister. The linen is still warm.",
        onEnter: () => {
          saveCursor('sc_z1_08_chapel_theft', 'z1_08_maren_alarm');
          questEngine?.emitCue?.('cue_z1_bellorn_dread_sting', {
            scene: 'sc_z1_08_chapel_theft',
            nodeId: 'z1_08_maren_alarm',
            x: SIX_ANCHORS.bellorn.dessa.x,
            z: SIX_ANCHORS.bellorn.dessa.z,
          });
        },
        choices: [{ label: 'Continue', next: 'z1_08_dessa_push' }],
      },
      z1_08_dessa_push: {
        speaker: 'Dessa Orrel · Bellorn Factor',
        text: "While we watched the west timber, they walked through our yard. Bellorn isn't a town anymore—it's a larder. Go east to Last Acre and find those barges.",
        onEnter: () => saveCursor('sc_z1_08_chapel_theft', 'z1_08_dessa_push'),
        choices: [
          {
            label: 'Head East to Last Acre',
            next: null,
            onSelect: () => {
              questEngine?.recordBellornChapelTheft?.();
              clearCursor('sc_z1_08_chapel_theft');
              broadcastProgress('chapel_theft_seen');
              emitState('chapel_theft_seen');
              storyVein?.sync?.();
            },
          },
        ],
      },
    };
    const startId = getResumeNode('sc_z1_08_chapel_theft', ['z1_08_maren_alarm', 'z1_08_dessa_push']) || 'z1_08_maren_alarm';
    return runGraph('sc_z1_08_chapel_theft', nodes, startId);
  }

  // ---------- Beat 4: Last Acre Parting Stone (q_z1_beyond_last_acre) ----------
  async function runPartingStoneDialogue() {
    const f = flags();
    if (!f.flag_z1_chapel_theft_seen) {
      return runGraph('sc_z1_09_last_acre_letter', {
        z1_09_marrow_locked: {
          speaker: 'Parting Stone · Last Acre',
          text: 'Return to Dessa Orrel in Bellorn after freeing Tareth Hald at Ithval before taking the fen road.',
          choices: [{ label: 'Leave', next: null }],
        },
      }, 'z1_09_marrow_locked');
    }
    if (f.flag_z1_last_acre_read) {
      return runGraph('sc_z1_09_last_acre_letter', {
        z1_09_marrow_done: {
          speaker: 'Parting Stone · Last Acre',
          text: 'The torn strip of Reed Guard Colors still flutters from the Parting Stone, pointing east toward Long Trestle.',
          choices: [{ label: 'Leave', next: null }],
        },
      }, 'z1_09_marrow_done');
    }

    const nodes = {
      z1_09_marrow: {
        speaker: 'Parting Stone · Last Acre',
        text: 'Iron boot-prints and drag-ruts cut east toward Long Trestle. Knotted to the Parting Stone is a torn strip of Reed Guard Colors stamped ORLAIN WARD.',
        onEnter: () => saveCursor('sc_z1_09_last_acre_letter', 'z1_09_marrow'),
        choices: [
          {
            label: 'Follow the East Trail',
            next: null,
            onSelect: () => {
              const res = questEngine?.completePartingStone?.(rpg);
              storyVein?.finalizeMarrow?.();
              clearCursor('sc_z1_09_last_acre_letter');
              if (res?.reward?.claimed && ui?.toast) {
                ui.toast('Beyond Last Acre · +275 XP · +250c · +50 Orlain Vigil');
              }
              broadcastProgress('parting_stone_read');
              emitState('parting_stone_read');
            },
          },
        ],
      },
    };
    return runGraph('sc_z1_09_last_acre_letter', nodes, 'z1_09_marrow');
  }

  // ---------- Beat 5: Watch Dispatch & Foldway Activation (Human & Eryndor variants) ----------
  async function runWatchDispatchDialogue() {
    const f = flags();
    if (!f.flag_z1_last_acre_read) {
      return runGraph('sc_z1_09_last_acre_letter', {
        z1_09_letter_locked: {
          speaker: 'Letter from Fort Arven',
          text: 'Inspect the Parting Stone at Last Acre first to pick up the Ward trail.',
          choices: [{ label: 'Leave', next: null }],
        },
      }, 'z1_09_letter_locked');
    }
    const race = getRace();
    const raceVariant = race === 'eryndor'
      ? "Those black pools below the pilings... that's Aeloryn ground, isn't it? If your kin are watching from the reeds, I'd rather have you walking point than me."
      : "Fort Arven's stranded legion holds that bridge. Half of them still think the Brazen Empire's coming back—keep your hand near your hilt.";

    const nodes = {
      z1_09_letter: {
        speaker: 'Tareth Hald',
        text: "'Three Ironbidden crossed the reeds before dusk. Hold the causeway until relief arrives.' That's Fort Arven's seal—and those colors are Orlain Ward. They're already across Long Trestle.",
        onEnter: () => saveCursor('sc_z1_09_last_acre_letter', 'z1_09_letter'),
        choices: [{ label: 'Continue', next: 'z1_09_letter_race' }],
      },
      z1_09_letter_race: {
        speaker: 'Tareth Hald',
        text: raceVariant,
        onEnter: () => saveCursor('sc_z1_09_last_acre_letter', 'z1_09_letter_race'),
        choices: [
          {
            label: 'Head to Long Trestle',
            next: null,
            onSelect: () => {
              questEngine?.recordWatchDispatchRead?.(race);
              clearCursor('sc_z1_09_last_acre_letter');
              broadcastProgress('dispatch_read');
              emitState('dispatch_read');
              storyVein?.sync?.();
            },
          },
        ],
      },
    };
    const startId = getResumeNode('sc_z1_09_last_acre_letter', ['z1_09_letter', 'z1_09_letter_race']) || 'z1_09_letter';
    return runGraph('sc_z1_09_last_acre_letter', nodes, startId);
  }

  function enterFoldway() {
    if (disposed || !flags().flag_z1_dispatch_read) return false;
    questEngine?.recordLongTrestleArrival?.('foldway');
    broadcastProgress('foldway_entered');
    if (storyVein?.portal?.enter) {
      storyVein.portal.enter();
    } else if (player?.teleport) {
      player.teleport(SIX_ANCHORS.lastAcre.foldwayArrival.x, SIX_ANCHORS.lastAcre.foldwayArrival.z, SIX_ANCHORS.lastAcre.foldwayArrival.yaw);
    }
    emitState('foldway_entered');
    return true;
  }

  // ---------- Beat 6: Long Trestle First Meeting — Kivo & Sergeant Hester Gallow (STOP BOUNDARY) ----------
  async function runKivoDialogue() {
    const f = flags();
    const race = getRace();
    if (!f.flag_z1_dispatch_read) {
      return runGraph('sc_z1_09_long_trestle', {
        kivo_early: {
          speaker: 'Kivo',
          text: 'Keep off the timber until you know whose seal brought you here.',
          choices: [{ label: 'Leave', next: null }],
        },
      }, 'kivo_early');
    }
    if (!f.flag_z2_arrival_mode) {
      questEngine?.recordLongTrestleArrival?.('on_foot');
    }
    const line = race === 'eryndor'
      ? "Why do you bear iron for the squatters of Orlain? You walk out of their marsh wearing an Errant's oath—speak fast, kinsman."
      : "Another Orlain boot on the timber. Your empire's heirs still march like the reeds belong to them—say what brought you past Last Acre before I loose.";

    const nodes = {
      z2_trestle_kivo: {
        speaker: 'Kivo',
        text: line,
        onEnter: () => saveCursor('sc_z1_09_long_trestle', 'z2_trestle_kivo'),
        choices: [
          {
            label: 'Tell Kivo about the Six and Voss',
            next: null,
            onSelect: () => {
              const res = questEngine?.recordKivoMeeting?.(rpg, race);
              clearCursor('sc_z1_09_long_trestle');
              if (res?.handoff?.finalized) {
                storyVein?.finalizeCauseway?.();
                if (res.handoff.reward?.claimed && ui?.toast) {
                  ui.toast('A Letter in the Rain · +370 XP · +350c · +50 Orlain Vigil');
                }
              }
              storyVein?.sync?.();
              broadcastProgress('kivo_met');
              emitState('kivo_met');
            },
          },
        ],
      },
    };
    return runGraph('sc_z1_09_long_trestle', nodes, 'z2_trestle_kivo');
  }

  async function runHesterDialogue() {
    const f = flags();
    const race = getRace();
    if (!f.flag_z1_dispatch_read) {
      return runGraph('sc_z1_09_long_trestle', {
        hester_early: {
          speaker: 'Sergeant Hester Gallow',
          text: "Hold there, traveler. Read the watch dispatch west of the bridge before crossing Fort Arven's line.",
          choices: [{ label: 'Leave', next: null }],
        },
      }, 'hester_early');
    }
    if (!f.flag_z2_arrival_mode) {
      questEngine?.recordLongTrestleArrival?.('on_foot');
    }
    const line = race === 'eryndor'
      ? "Easy, both of you. Fort Arven holds this trestle, not the Aeloryn reed-banks—if you carry Orlain's dispatch, I'll hear your tally before the rain washes the ink."
      : "Keep your steel low, Errant—Fort Arven holds this trestle on three days' salt and no relief. If you tracked Voss's iron across Last Acre, tell me how many crossed.";

    const nodes = {
      z2_trestle_hester: {
        speaker: 'Sergeant Hester Gallow',
        text: line,
        onEnter: () => saveCursor('sc_z1_09_long_trestle', 'z2_trestle_hester'),
        choices: [
          {
            label: 'Deliver the Dispatch to Sergeant Gallow',
            next: null,
            onSelect: () => {
              const res = questEngine?.recordHesterMeeting?.(rpg, race);
              clearCursor('sc_z1_09_long_trestle');
              if (res?.handoff?.finalized) {
                storyVein?.finalizeCauseway?.();
                if (res.handoff.reward?.claimed && ui?.toast) {
                  ui.toast('A Letter in the Rain · +370 XP · +350c · +50 Orlain Vigil');
                }
              }
              storyVein?.sync?.();
              broadcastProgress('hester_met');
              emitState('hester_met');
            },
          },
        ],
      },
    };
    return runGraph('sc_z1_09_long_trestle', nodes, 'z2_trestle_hester');
  }

  // ---------- Save Restore & Pending Dialogue Recovery ----------
  function restoreFromSave() {
    handPauseActive = false;
    wasIthvalVisible = false;
    const snap = getIthvalVisualState();
    if (ithvalVisual && typeof ithvalVisual.update === 'function') {
      try {
        ithvalVisual.update(0, {
          visible: snap.visible,
          freed: snap.freed,
          standing: snap.standing,
          handPause: snap.handPause,
        });
      } catch {}
    }
    return emitState('restoreFromSave', true);
  }

  function resumePendingDialogue() {
    const cur = questEngine?.state?.activeDialogueCursor;
    if (!cur) return false;
    if (cur.scene === 'sc_z1_07_tareth_rescue') { runTarethRescueDialogue(); return true; }
    if (cur.scene === 'sc_z1_07_shields_inspect') { runSixShieldsInspectDialogue(); return true; }
    if (cur.scene === 'sc_z1_08_chapel_theft') { runChapelTheftDialogue(); return true; }
    if (cur.scene === 'sc_z1_09_last_acre_letter') {
      if (cur.nodeId === 'z1_09_marrow') { runPartingStoneDialogue(); return true; }
      runWatchDispatchDialogue(); return true;
    }
    if (cur.scene === 'sc_z1_09_long_trestle') {
      if (cur.nodeId === 'z2_trestle_hester') { runHesterDialogue(); return true; }
      runKivoDialogue(); return true;
    }
    return false;
  }

  // ---------- Wire StoryVein, Bellorn, Event Bus & mp.socialOut ----------
  function onPortalEnter() {
    if (disposed) return;
    questEngine?.recordLongTrestleArrival?.('foldway');
    emitState('portal_enter');
  }
  bus.on('storyVein:portalEnter', onPortalEnter);

  let prevSocial = null;
  let socialWrapper = null;
  if (mp) {
    prevSocial = mp.socialOut;
    socialWrapper = (d, nr) => {
      if (!disposed && d && typeof d.k === 'string' && d.k.startsWith('soc_six_')) {
        handleNetMessage(d, nr);
      }
      if (typeof prevSocial === 'function') prevSocial(d, nr);
    };
    mp.socialOut = socialWrapper;
  }

  bellorn?.setDessaChapelHandler?.(() => runChapelTheftDialogue());
  storyVein?.setMarrowHandler?.(() => runPartingStoneDialogue());
  storyVein?.setCausewayHandler?.(() => runWatchDispatchDialogue());
  storyVein?.setPortalHandler?.(() => {
    questEngine?.recordLongTrestleArrival?.('foldway');
    emitState('portal_enter');
  });

  // Register real #cfAct interactables via corrickFill
  const registeredIds = [];
  if (corrickFill?.registerInteractable) {
    const reg = (spec) => {
      registeredIds.push(spec.id);
      corrickFill.registerInteractable(spec);
    };

    reg({
      id: 'ithval_tareth_rescue',
      x: SIX_ANCHORS.ithval.rescueMount.x,
      z: SIX_ANCHORS.ithval.rescueMount.z,
      radius: SIX_ANCHORS.ithval.rescueMount.radius,
      getLabel: () => (flags().flag_z1_tareth_freed ? 'Speak · Tareth Hald' : 'Cut Tareth Free · Ithval'),
      isActive: () => Boolean(flags().flag_z1_voss_defeated && !flags().flag_z1_tareth_sworn_chronicler),
      onTrigger: () => runTarethRescueDialogue(),
    });

    reg({
      id: 'six_split_shields',
      x: SIX_ANCHORS.ithval.sixShields.x,
      z: SIX_ANCHORS.ithval.sixShields.z,
      radius: SIX_ANCHORS.ithval.sixShields.radius,
      getLabel: () => 'Inspect · Six Split Shields',
      isActive: () => Boolean(
        flags().flag_z1_voss_defeated &&
        flags().flag_z1_tareth_freed &&
        flags().flag_z1_tareth_sworn_chronicler &&
        !flags().flag_z1_six_shields_inspected
      ),
      onTrigger: () => runSixShieldsInspectDialogue(),
    });

    reg({
      id: 'bellorn_dessa_chapel',
      x: SIX_ANCHORS.bellorn.dessa.x,
      z: SIX_ANCHORS.bellorn.dessa.z,
      radius: SIX_ANCHORS.bellorn.dessa.radius,
      getLabel: () => 'Talk · Dessa Orrel',
      isActive: () => Boolean(
        flags().flag_z1_voss_defeated &&
        flags().flag_z1_tareth_freed &&
        flags().flag_z1_tareth_sworn_chronicler &&
        !flags().flag_z1_chapel_theft_seen
      ),
      onTrigger: () => (bellorn?.runDessaDialogue ? bellorn.runDessaDialogue() : runChapelTheftDialogue()),
    });

    reg({
      id: 'parting_stone',
      x: SIX_ANCHORS.lastAcre.partingStone.x,
      z: SIX_ANCHORS.lastAcre.partingStone.z,
      radius: SIX_ANCHORS.lastAcre.partingStone.radius,
      getLabel: () => 'Inspect · Parting Stone',
      isActive: () => Boolean(flags().flag_z1_chapel_theft_seen && !flags().flag_z1_last_acre_read),
      onTrigger: () => runPartingStoneDialogue(),
    });

    reg({
      id: 'watch_dispatch',
      x: SIX_ANCHORS.lastAcre.watchDispatch.x,
      z: SIX_ANCHORS.lastAcre.watchDispatch.z,
      radius: SIX_ANCHORS.lastAcre.watchDispatch.radius,
      getLabel: () => 'Read · Letter from Fort Arven',
      isActive: () => Boolean(flags().flag_z1_last_acre_read && !flags().flag_z1_dispatch_read),
      onTrigger: () => runWatchDispatchDialogue(),
    });

    reg({
      id: 'foldway_last_acre',
      x: SIX_ANCHORS.lastAcre.foldway.x,
      z: SIX_ANCHORS.lastAcre.foldway.z,
      radius: SIX_ANCHORS.lastAcre.foldway.radius,
      getLabel: () => 'Enter · Foldway',
      isActive: () => Boolean(flags().flag_z1_dispatch_read),
      onTrigger: () => enterFoldway(),
    });

    reg({
      id: 'npc_kivo',
      x: SIX_ANCHORS.longTrestle.kivo.x,
      z: SIX_ANCHORS.longTrestle.kivo.z,
      radius: SIX_ANCHORS.longTrestle.kivo.radius,
      getLabel: () => 'Speak · Kivo',
      isActive: () => Boolean(flags().flag_z1_dispatch_read),
      onTrigger: () => runKivoDialogue(),
    });

    reg({
      id: 'npc_hester_gallow',
      x: SIX_ANCHORS.longTrestle.hesterGallow.x,
      z: SIX_ANCHORS.longTrestle.hesterGallow.z,
      radius: SIX_ANCHORS.longTrestle.hesterGallow.radius,
      getLabel: () => 'Speak · Sgt. Hester Gallow',
      isActive: () => Boolean(flags().flag_z1_dispatch_read),
      onTrigger: () => runHesterDialogue(),
    });
  }

  // ---------- Frame Update ----------
  function update(dt = 0) {
    if (disposed) return;
    const snap = getIthvalVisualState();
    // On re-entry, notify listeners with a complete snapshot
    if (snap.visible && !wasIthvalVisible) {
      emitState('ithval_reenter');
    }
    wasIthvalVisible = snap.visible;

    if (ithvalVisual && typeof ithvalVisual.update === 'function') {
      try {
        ithvalVisual.update(dt, {
          visible: snap.visible,
          freed: snap.freed,
          standing: snap.standing,
          handPause: snap.handPause,
        });
      } catch {}
    }

    // Track on-foot arrival at Long Trestle if player walked east after reading dispatch
    const f = flags();
    if (
      f.flag_z1_dispatch_read &&
      !f.flag_z2_arrival_mode &&
      player &&
      distTo(SIX_ANCHORS.longTrestle.center.x, SIX_ANCHORS.longTrestle.center.z) <= 40
    ) {
      questEngine?.recordLongTrestleArrival?.('on_foot');
      emitState('on_foot_arrival');
    }
  }

  // ---------- Actor Handle Helper ----------
  function attachVisual(group, current, next) {
    if (current) {
      const obj = current.root || current;
      if (obj && obj.parent === group) group.remove(obj);
    }
    if (next) {
      const obj = next.root || next;
      if (obj && typeof obj.isObject3D !== 'undefined') group.add(obj);
    }
    return next || null;
  }

  const actors = {
    ithvalScene: {
      id: 'ithval_rescue_scene',
      group: ithvalSceneGroup,
      setVisual(v) {
        ithvalVisual = attachVisual(ithvalSceneGroup, ithvalVisual, v);
        if (ithvalVisual && typeof ithvalVisual.update === 'function') {
          const snap = getIthvalVisualState();
          ithvalVisual.update(0, {
            visible: snap.visible,
            freed: snap.freed,
            standing: snap.standing,
            handPause: snap.handPause,
          });
        }
      },
      getVisual: () => ithvalVisual,
      getState: () => getIthvalVisualState(),
    },
    sixShields: {
      id: 'six_split_shields',
      group: sixShieldsGroup,
      setVisual(v) { sixShieldsVisual = attachVisual(sixShieldsGroup, sixShieldsVisual, v); },
      getVisual: () => sixShieldsVisual,
      getState: () => ({
        available: Boolean(flags().flag_z1_tareth_freed),
        inspected: Boolean(flags().flag_z1_six_shields_inspected),
        names: SIX_WARD_NAMES.slice(),
        x: SIX_ANCHORS.ithval.sixShields.x,
        y: gy(SIX_ANCHORS.ithval.sixShields.x, SIX_ANCHORS.ithval.sixShields.z),
        z: SIX_ANCHORS.ithval.sixShields.z,
      }),
    },
    bellornDessa: {
      id: 'dessa_orrel',
      group: dessaGroup,
      setVisual(v) { dessaVisual = attachVisual(dessaGroup, dessaVisual, v); },
      getVisual: () => dessaVisual,
      getState: () => ({
        readyForChapelReport: Boolean(
          flags().flag_z1_voss_defeated &&
          flags().flag_z1_tareth_freed &&
          flags().flag_z1_tareth_sworn_chronicler &&
          !flags().flag_z1_chapel_theft_seen
        ),
        chapelTheftSeen: Boolean(flags().flag_z1_chapel_theft_seen),
        nelyraSisterStolen: Boolean(flags().flag_z1_nelyra_sister_stolen),
        x: SIX_ANCHORS.bellorn.dessa.x,
        y: gy(SIX_ANCHORS.bellorn.dessa.x, SIX_ANCHORS.bellorn.dessa.z),
        z: SIX_ANCHORS.bellorn.dessa.z,
      }),
    },
    partingStone: {
      id: 'parting_stone',
      group: partingStoneGroup,
      setVisual(v) { partingStoneVisual = attachVisual(partingStoneGroup, partingStoneVisual, v); },
      getVisual: () => partingStoneVisual,
      getState: () => ({
        unlocked: Boolean(flags().flag_z1_chapel_theft_seen),
        read: Boolean(flags().flag_z1_last_acre_read),
        x: SIX_ANCHORS.lastAcre.partingStone.x,
        y: gy(SIX_ANCHORS.lastAcre.partingStone.x, SIX_ANCHORS.lastAcre.partingStone.z),
        z: SIX_ANCHORS.lastAcre.partingStone.z,
      }),
    },
    watchDispatch: {
      id: 'watch_dispatch',
      group: watchDispatchGroup,
      setVisual(v) { watchDispatchVisual = attachVisual(watchDispatchGroup, watchDispatchVisual, v); },
      getVisual: () => watchDispatchVisual,
      getState: () => ({
        unlocked: Boolean(flags().flag_z1_last_acre_read),
        read: Boolean(flags().flag_z1_dispatch_read),
        x: SIX_ANCHORS.lastAcre.watchDispatch.x,
        y: gy(SIX_ANCHORS.lastAcre.watchDispatch.x, SIX_ANCHORS.lastAcre.watchDispatch.z),
        z: SIX_ANCHORS.lastAcre.watchDispatch.z,
      }),
    },
    foldway: {
      id: 'foldway_last_acre',
      group: foldwayGroup,
      setVisual(v) { foldwayVisual = attachVisual(foldwayGroup, foldwayVisual, v); },
      getVisual: () => foldwayVisual,
      getState: () => ({
        open: Boolean(flags().flag_z1_dispatch_read || flags().flag_z2_handoff_open),
        x: SIX_ANCHORS.lastAcre.foldway.x,
        y: gy(SIX_ANCHORS.lastAcre.foldway.x, SIX_ANCHORS.lastAcre.foldway.z),
        z: SIX_ANCHORS.lastAcre.foldway.z,
        arrival: { ...SIX_ANCHORS.lastAcre.foldwayArrival },
      }),
    },
    kivo: {
      id: 'npc_kivo',
      group: kivoGroup,
      setVisual(v) { kivoVisual = attachVisual(kivoGroup, kivoVisual, v); },
      getVisual: () => kivoVisual,
      getState: () => ({
        unlocked: Boolean(flags().flag_z1_dispatch_read),
        met: Boolean(flags().flag_z2_kivo_met),
        race: getRace(),
        x: SIX_ANCHORS.longTrestle.kivo.x,
        y: gy(SIX_ANCHORS.longTrestle.kivo.x, SIX_ANCHORS.longTrestle.kivo.z),
        z: SIX_ANCHORS.longTrestle.kivo.z,
        yaw: SIX_ANCHORS.longTrestle.kivo.yaw,
      }),
    },
    hesterGallow: {
      id: 'npc_hester_gallow',
      group: hesterGroup,
      setVisual(v) { hesterVisual = attachVisual(hesterGroup, hesterVisual, v); },
      getVisual: () => hesterVisual,
      getState: () => ({
        unlocked: Boolean(flags().flag_z1_dispatch_read),
        met: Boolean(flags().flag_z2_hester_met),
        race: getRace(),
        x: SIX_ANCHORS.longTrestle.hesterGallow.x,
        y: gy(SIX_ANCHORS.longTrestle.hesterGallow.x, SIX_ANCHORS.longTrestle.hesterGallow.z),
        z: SIX_ANCHORS.longTrestle.hesterGallow.z,
        yaw: SIX_ANCHORS.longTrestle.hesterGallow.yaw,
      }),
    },
  };

  function cleanup() {
    if (disposed) return;
    disposed = true;
    handPauseActive = false;
    bus.off('storyVein:portalEnter', onPortalEnter);
    if (mp && mp.socialOut === socialWrapper) {
      mp.socialOut = prevSocial;
    }
    bellorn?.setDessaChapelHandler?.(null);
    storyVein?.setMarrowHandler?.(null);
    storyVein?.setCausewayHandler?.(null);
    storyVein?.setPortalHandler?.(null);
    if (corrickFill?.unregisterInteractable) {
      for (const id of registeredIds) {
        try { corrickFill.unregisterInteractable(id); } catch {}
      }
    }
    try { bus.emit('theSix:cleanup', {}); } catch {}
    if (ithvalVisual) {
      actors.ithvalScene.setVisual(null);
    }
    if (rootGroup.parent) rootGroup.parent.remove(rootGroup);
    seenPackets.clear();
    peerSessionMaxSeq.clear();
    peerStates.clear();
    stateListeners.clear();
  }

  restoreFromSave();

  const api = {
    anchors: SIX_ANCHORS,
    actors,
    update,
    cleanup,
    restoreFromSave,
    resumePendingDialogue,
    getState: () => computeSnapshot(false),
    getIthvalVisualState,
    onStateChange(fn) {
      if (typeof fn === 'function') stateListeners.add(fn);
      return () => stateListeners.delete(fn);
    },
    onNetEvent: handleNetMessage,
    runTarethRescueDialogue,
    runSixShieldsInspectDialogue,
    runChapelTheftDialogue,
    runPartingStoneDialogue,
    runWatchDispatchDialogue,
    enterFoldway,
    runKivoDialogue,
    runHesterDialogue,
    get disposed() { return disposed; },
    get isDisposed() { return disposed; },
    get registeredInteractables() { return registeredIds.slice(); },
  };

  if (typeof window !== 'undefined') {
    window.__SH_THE_SIX__ = api;
  }

  return api;
}
