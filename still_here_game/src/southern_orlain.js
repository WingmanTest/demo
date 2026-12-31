// Phase 4.5 — Southern Orlain runtime:
// - Dunwold Deep (3 braziers: Lamp Gallery, Split Seam, Cold Hearth)
// - Orven, Keeper of Embers (dun_hearth guardian encounter)
// - Persistent Vaulgor drag-mark inspection with individual per-player credit
// - Ithval & the Roll of Stones (ithval_cairn)
// - Hadran Voss, the Whistler (ow_boss_cullane_grist: hound ambush & Bidding Iron)
// - Save compatibility, real-Net multiplayer sync, reconnect recovery, duplicate-reward prevention
//
// Boundary: Stops strictly after Hadran Voss's defeat. Tareth's rescue, the six split shields,
// chapel theft, and later story progression belong to Phase 4.6.
// Ownership: Gameplay, encounters, sync, and saves only. Zero meshes, art, or CSS.
import * as THREE from 'three';
import { bus } from 'sh/events';
import { chambers as DUNWOLD_CHAMBERS, atDepth as dunwoldAtDepth, mouth as DUNWOLD_MOUTH, exitPoint as DUNWOLD_EXIT } from './westmarch.js?v=31';

export const ORLAIN_ANCHORS = {
  dunwold: {
    mouth: { x: DUNWOLD_MOUTH.x, z: DUNWOLD_MOUTH.z },
    exit: { x: DUNWOLD_EXIT.x, z: DUNWOLD_EXIT.z },
    insideEntry: { x: +dunwoldAtDepth(6).x.toFixed(2), z: +dunwoldAtDepth(6).z.toFixed(2) },
    braziers: DUNWOLD_CHAMBERS.map((c, i) => ({
      index: i,
      chamberId: c.id,
      name: c.name,
      chamberX: +c.x.toFixed(2),
      chamberZ: +c.z.toFixed(2),
      x: +(c.x + (i === 1 ? -2 : 2)).toFixed(2),
      z: +(c.z - 3.2).toFixed(2),
      radius: 4.0,
    })),
    orven: {
      x: +DUNWOLD_CHAMBERS[2].x.toFixed(2),
      z: +DUNWOLD_CHAMBERS[2].z.toFixed(2),
      chamberId: 'dun_hearth',
    },
    dragMarks: {
      x: +dunwoldAtDepth(84).x.toFixed(2),
      z: +dunwoldAtDepth(84).z.toFixed(2),
      radius: 4.4,
    },
  },
  ithval: {
    cairn: { x: -980.0, z: 960.0, radius: 4.4 },
    voss: {
      x: -971.0,
      z: 967.0,
      creditRadius: 55,
      recoveryRadius: 45,
      recoveryWindowSec: 45,
    },
  },
};

export const ORLAIN_TIMINGS = {
  dunwoldOrven: {
    encounterId: 'dunwold_orven',
    title: 'Orven, Keeper of Embers',
    chamberId: 'dun_hearth',
    kilnfallRadius: 5.4,
    kilnfallHole: 2.05,
    kilnfallDurSec: 1.58,
    respawnSec: 180,
  },
  ithvalVoss: {
    encounterId: 'ithval_voss',
    owBossId: 'ow_boss_cullane_grist',
    title: 'Hadran Voss, the Whistler',
    whistleAt: [0.70, 0.35],
    whistleCastSec: 1.0,
    phase2Threshold: 0.50,
    ambushCastSec: 0.65,
    biddingIronCastSec: 4.2,
    biddingIronStaggerSec: 3.2,
    creditRadius: 55,
    recoveryRadius: 45,
    recoveryWindowSec: 45,
  },
};

export function createSouthernOrlain({
  gfx = null,
  level = null,
  player = null,
  ui = null,
  rpg = null,
  questEngine = null,
  owCombat = null,
  owBoss = null,
  westernReach = null,
  storyVein = null,
  corrickFill = null,
  mp = null,
} = {}) {
  const scene = gfx?.scene || null;
  const gy = (x, z) => (level && typeof level.terrainY === 'function' ? level.terrainY(x, z) : 0);

  // ---------- Actor Handle Groups (empty placeholders; Astra attaches via setVisual) ----------
  const rootGroup = new THREE.Group();
  rootGroup.name = 'southern_orlain_actors';
  if (scene) scene.add(rootGroup);

  function makeActorGroup(name, x, y, z) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    rootGroup.add(g);
    return g;
  }

  const brazierGroups = ORLAIN_ANCHORS.dunwold.braziers.map((b) =>
    makeActorGroup('dunwold_brazier_' + b.index, b.x, 0, b.z)
  );
  const brazierVisuals = [null, null, null];

  const orvenGroup = makeActorGroup('boss_orven', ORLAIN_ANCHORS.dunwold.orven.x, 0, ORLAIN_ANCHORS.dunwold.orven.z);
  let orvenVisual = null;

  const dragMarksGroup = makeActorGroup('dunwold_vaulgor_drag_marks', ORLAIN_ANCHORS.dunwold.dragMarks.x, 0, ORLAIN_ANCHORS.dunwold.dragMarks.z);
  let dragMarksVisual = null;

  const cairnGroup = makeActorGroup(
    'ithval_cairn',
    ORLAIN_ANCHORS.ithval.cairn.x,
    gy(ORLAIN_ANCHORS.ithval.cairn.x, ORLAIN_ANCHORS.ithval.cairn.z),
    ORLAIN_ANCHORS.ithval.cairn.z
  );
  let cairnVisual = null;

  const vossGroup = makeActorGroup(
    'boss_hadran_voss',
    ORLAIN_ANCHORS.ithval.voss.x,
    gy(ORLAIN_ANCHORS.ithval.voss.x, ORLAIN_ANCHORS.ithval.voss.z),
    ORLAIN_ANCHORS.ithval.voss.z
  );
  let vossVisual = null;

  const biddingIronGroup = makeActorGroup(
    'voss_bidding_iron',
    ORLAIN_ANCHORS.ithval.voss.x,
    gy(ORLAIN_ANCHORS.ithval.voss.x, ORLAIN_ANCHORS.ithval.voss.z),
    ORLAIN_ANCHORS.ithval.voss.z
  );
  let biddingIronVisual = null;

  // ---------- Local & Synced State ----------
  let disposed = false;
  let dialogueOpen = false;
  let clockSec = 0;
  let broadcastAccum = 0;
  let netSeq = 0;
  let vossEncounterSeq = 0;
  let wasBossAlive = Boolean(owBoss?.boss?.alive);
  const seenPackets = new Set();
  const closedVossEncounters = new Set();

  const dunwold = {
    encounterId: 'dunwold_' + Math.random().toString(36).slice(2, 8),
    lit: new Set(),
    orvenAlive: true,
    orvenAwake: false,
    orvenDefeated: false,
    orvenDefeatedAt: 0,
    orvenAggroFired: false,
    orvenHp: 0,
    orvenMaxHp: 0,
    lastSeq: 0,
  };

  function makeVossEncounterId() {
    vossEncounterSeq += 1;
    return 'voss_' + myNr() + '_' + vossEncounterSeq + '_' + Math.random().toString(36).slice(2, 6);
  }
  function closeVossEncounter(eid) {
    if (!eid) return;
    closedVossEncounters.add(eid);
    if (closedVossEncounters.size > 120) {
      const first = closedVossEncounters.values().next().value;
      closedVossEncounters.delete(first);
    }
  }
  const voss = {
    encounterId: '',
    engaged: false,
    phase2: false,
    aggroCueFired: false,
    phase2CueFired: false,
    whistleWavesFired: 0,
    biddingIronActive: false,
    biddingIronChannelLeft: 0,
    biddingIronShattered: false,
    biddingIronHasPos: false,
    biddingIronPos: {
      x: ORLAIN_ANCHORS.ithval.voss.x,
      y: gy(ORLAIN_ANCHORS.ithval.voss.x, ORLAIN_ANCHORS.ithval.voss.z),
      z: ORLAIN_ANCHORS.ithval.voss.z,
    },
    defeated: false,
    defeatedAt: 0,
    recoveryDeadline: 0,
    defeatedPos: { x: ORLAIN_ANCHORS.ithval.voss.x, z: ORLAIN_ANCHORS.ithval.voss.z },
    defeatedBy: [],
    lastSeq: 0,
  };
  function resetVossEncounter(newEid) {
    if (voss.encounterId && voss.encounterId !== newEid && (voss.defeated || voss.engaged)) {
      closeVossEncounter(voss.encounterId);
    }
    voss.encounterId = newEid || makeVossEncounterId();
    voss.engaged = false;
    voss.phase2 = false;
    voss.aggroCueFired = false;
    voss.phase2CueFired = false;
    voss.whistleWavesFired = 0;
    voss.biddingIronActive = false;
    voss.biddingIronChannelLeft = 0;
    voss.biddingIronShattered = false;
    voss.biddingIronHasPos = false;
    voss.defeated = false;
    voss.defeatedAt = 0;
    voss.recoveryDeadline = 0;
    voss.defeatedPos = { x: ORLAIN_ANCHORS.ithval.voss.x, z: ORLAIN_ANCHORS.ithval.voss.z };
    voss.defeatedBy = [];
  }
  function setBiddingIronPos(x, z) {
    const sx = Number(x);
    const sz = Number(z);
    if (!Number.isFinite(sx) || !Number.isFinite(sz)) return voss.biddingIronPos;
    const sy = gy(sx, sz);
    voss.biddingIronPos = { x: +sx.toFixed(2), y: +sy.toFixed(2), z: +sz.toFixed(2) };
    voss.biddingIronHasPos = true;
    biddingIronGroup.position.set(sx, sy, sz);
    return voss.biddingIronPos;
  }
  function resolveBiddingIronPos(ev = {}) {
    if (ev && ev.cairnX != null && ev.cairnZ != null) return setBiddingIronPos(ev.cairnX, ev.cairnZ);
    if (ev && ev.cairn && ev.cairn.x != null && ev.cairn.z != null) return setBiddingIronPos(ev.cairn.x, ev.cairn.z);
    const liveCairn = owBoss?.cairn || owBoss?.state?.()?.cairn;
    if (liveCairn && liveCairn.active && liveCairn.x != null && liveCairn.z != null) {
      return setBiddingIronPos(liveCairn.x, liveCairn.z);
    }
    if (voss.biddingIronHasPos) return voss.biddingIronPos;
    const fx = ev?.x ?? owBoss?.boss?.x ?? ORLAIN_ANCHORS.ithval.voss.x;
    const fz = ev?.z ?? owBoss?.boss?.z ?? ORLAIN_ANCHORS.ithval.voss.z;
    return setBiddingIronPos(fx, fz);
  }

  // ---------- Real Net Helpers (NEVER call mp.net.online as a function!) ----------
  function isNetOnline() {
    return Boolean(mp && mp.net && mp.net.online);
  }
  function isAuthority() {
    if (!mp) return true;
    if (!isNetOnline()) return true;
    if (typeof mp.authority === 'boolean') return mp.authority;
    if (typeof mp.isMaster === 'function') return Boolean(mp.isMaster());
    if (typeof mp.net?.isMaster === 'function') return Boolean(mp.net.isMaster());
    return true;
  }
  function myNr() {
    if (mp && mp.net && typeof mp.net.myNr === 'number' && mp.net.myNr > 0) return mp.net.myNr;
    if (mp && mp.net && typeof mp.net.myNr === 'function') return mp.net.myNr();
    if (mp && typeof mp.myNr === 'number' && mp.myNr > 0) return mp.myNr;
    if (mp && typeof mp.myNr === 'function') return mp.myNr();
    return 1;
  }
  function sendNet(payload, toNr) {
    if (!isNetOnline()) return false;
    if (typeof mp.net.send !== 'function') return false;
    try {
      mp.net.send(3, payload, toNr);
      return true;
    } catch {
      return false;
    }
  }
  function nextSeq() {
    netSeq += 1;
    return netSeq;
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

  // ---------- Helpers ----------
  function emitCue(cueId, payload = {}) {
    if (questEngine && typeof questEngine.emitCue === 'function') {
      questEngine.emitCue(cueId, payload);
    } else {
      try { bus.emit('quest:cue', { cueId, ...payload }); } catch {}
    }
  }

  function hasDunwoldPrereq() {
    if (!questEngine) return false;
    return Boolean(questEngine.getFlag('flag_z1_dunwold_unlocked'));
  }

  function hasIthvalPrereq() {
    if (!questEngine) return false;
    return Boolean(
      questEngine.getFlag('flag_cav1_dunwold_clue') &&
      questEngine.getFlag('flag_z1_chain_delivered')
    );
  }

  function isPlayerInDunwold() {
    if (!player) return false;
    if (westernReach && westernReach.inside && westernReach.active?.id === 'dunwold') return true;
    return player.z > 2380 && player.z < 2520 && Math.abs(player.x - ORLAIN_ANCHORS.dunwold.mouth.x) < 40;
  }

  function getOrvenEnemy() {
    const list = owCombat?.enemies;
    if (!Array.isArray(list)) return null;
    return list.find((e) => e && e.camp === 'dun_hearth' && e.guardian) || null;
  }

  function isChamberCleared(chamberIdx) {
    const c = DUNWOLD_CHAMBERS[chamberIdx];
    if (!c) return false;
    // Cold Hearth (index 2): campaign orders all 3 braziers before defeating Orven,
    // so a living guardian (e.guardian) does NOT block igniting Cold Hearth.
    if (chamberIdx === 2) {
      if (dunwold.orvenDefeated) return true;
      const list = owCombat?.enemies;
      if (!Array.isArray(list) || list.length === 0) return true;
      const nonGuardians = list.filter((e) => e && e.camp === c.id && !e.guardian);
      return nonGuardians.every((e) => !e.alive);
    }
    const list = owCombat?.enemies;
    if (!Array.isArray(list) || list.length === 0) return true;
    const pack = list.filter((e) => e && e.camp === c.id);
    if (pack.length === 0) return true;
    return pack.every((e) => !e.alive);
  }

  function computeSnapshot(restored = false) {
    const flags = questEngine?.state?.flags || {};
    const qDun = questEngine?.state?.quests?.['q_z1_dunwold_deep'] || null;
    const qVoss = questEngine?.state?.quests?.['q_z1_whistle_across_the_mere'] || null;
    const bossObj = owBoss?.boss || null;
    const mods = bossObj && owCombat?.conditions?.modsFor ? owCombat.conditions.modsFor(bossObj.id) : null;
    return {
      restored: Boolean(restored),
      dunwold: {
        encounterId: dunwold.encounterId,
        unlocked: hasDunwoldPrereq(),
        lit: [...dunwold.lit].sort((a, b) => a - b),
        litCount: dunwold.lit.size,
        orvenDefeated: Boolean(dunwold.orvenDefeated || qDun?.orvenDefeated),
        dragMarksAvailable: Boolean(
          hasDunwoldPrereq() &&
          (dunwold.orvenDefeated || qDun?.orvenDefeated) &&
          dunwold.lit.size >= 3
        ),
        dragMarksInspected: Boolean(flags.flag_cav1_dunwold_clue),
        questStatus: qDun?.status || 'locked',
      },
      ithval: {
        unlocked: hasIthvalPrereq(),
        cairnRead: Boolean(flags.flag_z1_ithval_cairn_read),
        vossEncounterId: voss.encounterId,
        vossEngaged: Boolean(voss.engaged),
        vossPhase2: Boolean(voss.phase2),
        vossStaggered: Boolean(mods?.staggered),
        whistleWavesFired: voss.whistleWavesFired,
        biddingIronActive: Boolean(voss.biddingIronActive),
        biddingIronShattered: Boolean(voss.biddingIronShattered || flags.flag_z1_voss_defeated),
        biddingIronPos: { ...voss.biddingIronPos },
        vossDefeated: Boolean(flags.flag_z1_voss_defeated),
        vossLiveDefeated: Boolean(voss.defeated),
        vossDefeatedAt: voss.defeatedAt,
        vossRecoveryDeadline: voss.recoveryDeadline,
        vossRecoveryActive: Boolean(voss.defeated && voss.recoveryDeadline > 0 && Date.now() <= voss.recoveryDeadline),
        phase45StopReached: Boolean(flags.flag_z1_voss_defeated && !flags.flag_z1_tareth_freed),
        questStatus: qVoss?.status || 'locked',
      },
      flags: {
        flag_z1_dunwold_unlocked: hasDunwoldPrereq(),
        flag_cav1_dunwold_clue: Boolean(flags.flag_cav1_dunwold_clue),
        flag_z1_ithval_cairn_read: Boolean(flags.flag_z1_ithval_cairn_read),
        flag_z1_voss_defeated: Boolean(flags.flag_z1_voss_defeated),
        flag_z1_tareth_freed: Boolean(flags.flag_z1_tareth_freed),
        flag_z1_six_shields_inspected: Boolean(flags.flag_z1_six_shields_inspected),
        flag_z1_tareth_sworn_chronicler: Boolean(flags.flag_z1_tareth_sworn_chronicler),
      },
    };
  }

  function emitState(reason = 'update', restored = false) {
    const snap = computeSnapshot(restored);
    try { bus.emit('southernOrlain:state', { ...snap, reason }); } catch {}
    return snap;
  }

  // ---------- Dialogue Helper (Cursor-persisting wrapper around ui.dialogueGraph) ----------
  function saveCursor(sceneId, nodeId, extra = {}) {
    if (!questEngine?.state) return;
    questEngine.state.activeDialogueCursor = { scene: sceneId, nodeId, ...extra, at: Date.now() };
    questEngine.save();
  }
  function clearCursor(sceneId) {
    if (!questEngine?.state?.activeDialogueCursor) return;
    if (!sceneId || questEngine.state.activeDialogueCursor.scene === sceneId) {
      questEngine.state.activeDialogueCursor = null;
      questEngine.save();
    }
  }
  function getResumeNode(sceneId, allowedNodes) {
    const cur = questEngine?.state?.activeDialogueCursor;
    if (cur && cur.scene === sceneId && allowedNodes.includes(cur.nodeId)) {
      return cur.nodeId;
    }
    return null;
  }

  async function runGraph(sceneId, nodes, startId) {
    if (dialogueOpen || !ui || typeof ui.dialogueGraph !== 'function') return null;
    dialogueOpen = true;
    const resolvedNodes = {};
    for (const [k, v] of Object.entries(nodes)) {
      resolvedNodes[k] = { ...v };
      if (typeof v.choices === 'function') {
        resolvedNodes[k]._choicesFn = v.choices;
        resolvedNodes[k].choices = v.choices();
      }
    }
    try {
      return await ui.dialogueGraph(resolvedNodes, startId, {
        onEnterNode(id, node) {
          if (typeof node.onEnter === 'function') node.onEnter();
          if (typeof node._choicesFn === 'function') node.choices = node._choicesFn();
        },
        onChoice(id, idx, ch) {
          if (typeof ch.onSelect === 'function') ch.onSelect();
          for (const n of Object.values(resolvedNodes)) {
            if (typeof n._choicesFn === 'function') n.choices = n._choicesFn();
          }
        },
      });
    } finally {
      dialogueOpen = false;
    }
  }

  // ---------- Dunwold Deep: Braziers ----------
  function syncCaveStorage() {
    const litArr = [...dunwold.lit].sort((a, b) => a - b);
    const personallyInspected = Boolean(questEngine?.getFlag('flag_cav1_dunwold_clue'));
    const orvenDone = Boolean(dunwold.orvenDefeated || personallyInspected);
    const done = personallyInspected;
    const clue = personallyInspected ? 'dunwold_vaulgor_drag_marks' : null;
    if (westernReach && typeof westernReach.syncDunwoldBraziers === 'function') {
      westernReach.syncDunwoldBraziers(litArr, { done, clue, orvenDefeated: orvenDone, schema: 'p45_shared' });
    } else {
      const ls = questEngine?.storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (ls) try {
        const raw = ls.getItem('sh_caves_v1');
        const parsed = raw ? JSON.parse(raw) : { caves: {} };
        if (!parsed.caves) parsed.caves = {};
        const prev = parsed.caves.dunwold || {};
        parsed.caves.dunwold = {
          lit: litArr,
          orvenDefeated: Boolean(orvenDone || prev.orvenDefeated),
          done: Boolean(done || (prev.schema !== 'p45_shared' && prev.done)),
          clue: done ? clue : (prev.schema !== 'p45_shared' ? (prev.clue || null) : null),
          schema: 'p45_shared',
        };
        ls.setItem('sh_caves_v1', JSON.stringify(parsed));
      } catch {}
    }
  }

  function lightBrazier(chamberIdx, { fromNet = false } = {}) {
    const idx = Number(chamberIdx);
    if (!Number.isInteger(idx) || idx < 0 || idx >= 3) return { ok: false, reason: 'invalid_index' };
    if (!fromNet && !hasDunwoldPrereq()) return { ok: false, reason: 'prereq_missing' };
    if (!fromNet && !isChamberCleared(idx)) {
      ui?.toast?.('Clear ' + ORLAIN_ANCHORS.dunwold.braziers[idx].name + ' first');
      return { ok: false, reason: 'chamber_not_cleared' };
    }
    if (dunwold.lit.has(idx)) {
      return { ok: true, alreadyLit: true, litCount: dunwold.lit.size };
    }

    dunwold.lit.add(idx);
    if (hasDunwoldPrereq()) {
      questEngine?.recordDunwoldBrazierLit?.(idx);
    }
    syncCaveStorage();

    const anchor = ORLAIN_ANCHORS.dunwold.braziers[idx];
    emitCue('cue_cav1_brazier_lit', {
      scene: 'sc_z1_06_dunwold_orven',
      chamberIdx: idx,
      chamberId: anchor.chamberId,
      name: anchor.name,
      litCount: dunwold.lit.size,
      total: 3,
      x: anchor.x,
      z: anchor.z,
    });

    if (!fromNet) {
      ui?.toast?.(anchor.name + ' lit (' + dunwold.lit.size + '/3)');
      sendNet({
        k: 'soc_so_dun_brazier',
        eid: dunwold.encounterId,
        i: idx,
        lit: [...dunwold.lit].sort((a, b) => a - b),
        seq: nextSeq(),
      });
    }

    emitState('brazier_lit_' + idx, false);
    return { ok: true, alreadyLit: false, litCount: dunwold.lit.size, chamberIdx: idx };
  }

  // ---------- Dunwold Deep: Orven, Keeper of Embers ----------
  function onOrvenAggro(enemy = null, { fromNet = false } = {}) {
    dunwold.orvenAwake = true;
    if (dunwold.orvenAggroFired) return false;
    dunwold.orvenAggroFired = true;
    const x = enemy?.x ?? ORLAIN_ANCHORS.dunwold.orven.x;
    const z = enemy?.z ?? ORLAIN_ANCHORS.dunwold.orven.z;
    emitCue('cue_cav1_orven_aggro', {
      scene: 'sc_z1_06_dunwold_orven',
      nodeId: 'z1_06_orven_aggro',
      actorId: 'boss_orven',
      x,
      z,
    });
    ui?.toast?.('Orven, Keeper of Embers: "Put out those lamps! The iron cold follows warmth through the seam—let the dark keep what walks under us!"');
    if (!fromNet) {
      sendNet({
        k: 'soc_so_dun_orven',
        eid: dunwold.encounterId,
        ev: 'aggro',
        x,
        z,
        seq: nextSeq(),
      });
    }
    emitState('orven_aggro', false);
    return true;
  }

  function onOrvenDefeated(enemy = null, { fromNet = false, at = null } = {}) {
    if (dunwold.orvenDefeated) return { ok: true, alreadyDefeated: true };
    dunwold.orvenAlive = false;
    dunwold.orvenAwake = false;
    dunwold.orvenDefeated = true;
    dunwold.orvenDefeatedAt = Number(at) || Date.now();
    if (hasDunwoldPrereq()) {
      questEngine?.recordOrvenDefeated?.();
    }
    syncCaveStorage();

    const x = enemy?.x ?? ORLAIN_ANCHORS.dunwold.orven.x;
    const z = enemy?.z ?? ORLAIN_ANCHORS.dunwold.orven.z;
    emitCue('cue_cav1_orven_defeated', {
      scene: 'sc_z1_06_dunwold_orven',
      actorId: 'boss_orven',
      x,
      z,
      dragMarksReady: true,
    });
    ui?.toast?.('Orven, Keeper of Embers defeated · Inspect the Vaulgor drag marks in Cold Hearth');
    if (!fromNet) {
      sendNet({
        k: 'soc_so_dun_orven',
        eid: dunwold.encounterId,
        ev: 'defeated',
        at: dunwold.orvenDefeatedAt,
        x,
        z,
        seq: nextSeq(),
      });
    }
    emitState('orven_defeated', false);
    return { ok: true, alreadyDefeated: false, dragMarksReady: true };
  }

  // ---------- Dunwold Deep: Persistent Vaulgor Drag Marks ----------
  function canInspectDragMarks() {
    if (!hasDunwoldPrereq()) return false;
    const qDun = questEngine?.state?.quests?.['q_z1_dunwold_deep'];
    const orvenDone = Boolean(dunwold.orvenDefeated || qDun?.orvenDefeated || questEngine?.getFlag('flag_cav1_dunwold_clue'));
    const allLit = dunwold.lit.size >= 3 || Boolean(questEngine?.getFlag('flag_cav1_dunwold_clue'));
    return orvenDone && allLit;
  }

  async function runDragMarksDialogue() {
    if (!canInspectDragMarks()) {
      ui?.toast?.('Relight all three braziers and defeat Orven first');
      return { ok: false, reason: 'not_ready' };
    }
    const alreadyCredited = Boolean(questEngine?.getFlag('flag_cav1_dunwold_clue'));
    const sceneId = 'sc_z1_06_dunwold_orven';
    const startNode = getResumeNode(sceneId, ['z1_06_drag_marks']) || 'z1_06_drag_marks';

    const nodes = {
      z1_06_drag_marks: {
        speaker: 'Vaulgor Tunnel Seam',
        text: "Fresh chisel-work cuts through Vaulgor stone—too clean for miners. Iron boot-prints and chain-grooves run west toward Ithval. Bellorn's dead are being marched underground.",
        onEnter: () => saveCursor(sceneId, 'z1_06_drag_marks'),
        choices: [
          {
            label: alreadyCredited ? 'Step back from the seam' : 'Follow the Track West toward Ithval',
            onSelect: () => {
              clearCursor(sceneId);
              if (!alreadyCredited) {
                const res = questEngine?.completeDunwoldDragMarks?.();
                if (res && res.completed && !res.alreadyCompleted) {
                  syncCaveStorage();
                  ui?.toast?.('Embers Beneath Dunwold · +240 XP · +220c · Next: Ithval');
                  emitState('drag_marks_credited', false);
                }
              }
            },
            next: null,
          },
        ],
      },
    };

    if (!ui || typeof ui.dialogueGraph !== 'function') {
      // Headless fallback only when no UI exists
      if (!alreadyCredited) {
        const res = questEngine?.completeDunwoldDragMarks?.();
        syncCaveStorage();
        emitState('drag_marks_credited', false);
        return { ok: true, result: res };
      }
      return { ok: true, alreadyCredited: true };
    }

    await runGraph(sceneId, nodes, startNode);
    return { ok: true, credited: Boolean(questEngine?.getFlag('flag_cav1_dunwold_clue')) };
  }

  // ---------- Ithval: Roll of Stones ----------
  async function runIthvalCairnDialogue() {
    if (!hasIthvalPrereq()) {
      ui?.toast?.('Uncover the Vaulgor drag marks in Dunwold Deep first');
      return { ok: false, reason: 'prereq_missing' };
    }
    const alreadyRead = Boolean(questEngine?.getFlag('flag_z1_ithval_cairn_read'));
    const sceneId = 'sc_z1_07_ithval_voss';
    const startNode = getResumeNode(sceneId, ['z1_07_cairn']) || 'z1_07_cairn';

    const nodes = {
      z1_07_cairn: {
        speaker: 'Roll of Stones · Ithval',
        text: 'Fresh wheel-ruts and iron-shod prints score the pine mud around the cairn. Behind the far boulder, a bound boot scrapes gravel—and a flat brass whistle flashes in the trees.',
        onEnter: () => saveCursor(sceneId, 'z1_07_cairn'),
        choices: [
          {
            label: alreadyRead ? 'Leave the cairn' : 'Follow the Trail',
            onSelect: () => {
              clearCursor(sceneId);
              if (!alreadyRead) {
                const res = questEngine?.completeIthvalCairn?.();
                storyVein?.finalizePine?.();
                if (res && res.completed && !res.alreadyCompleted) {
                  ui?.toast?.('Roll of Stones · +195 XP · +200c · Hadran Voss is in the hollow');
                  emitState('ithval_cairn_read', false);
                }
              }
            },
            next: null,
          },
        ],
      },
    };

    if (!ui || typeof ui.dialogueGraph !== 'function') {
      if (!alreadyRead) {
        const res = questEngine?.completeIthvalCairn?.();
        storyVein?.finalizePine?.();
        emitState('ithval_cairn_read', false);
        return { ok: true, result: res };
      }
      return { ok: true, alreadyRead: true };
    }

    await runGraph(sceneId, nodes, startNode);
    return { ok: true, read: Boolean(questEngine?.getFlag('flag_z1_ithval_cairn_read')) };
  }

  // ---------- Ithval: Hadran Voss, the Whistler ----------
  function onVossAggro(ev = {}, { fromNet = false } = {}) {
    if (disposed) return;
    if (!fromNet) {
      if (!voss.engaged) {
        const nextEid = (ev.eid && !closedVossEncounters.has(ev.eid)) ? ev.eid : makeVossEncounterId();
        resetVossEncounter(nextEid);
      } else if (!voss.encounterId) {
        voss.encounterId = makeVossEncounterId();
      }
    } else if (ev.eid && ev.eid !== voss.encounterId && !closedVossEncounters.has(ev.eid)) {
      resetVossEncounter(ev.eid);
    }
    voss.engaged = true;
    if (!voss.aggroCueFired) {
      voss.aggroCueFired = true;
      const x = ev.x ?? ORLAIN_ANCHORS.ithval.voss.x;
      const z = ev.z ?? ORLAIN_ANCHORS.ithval.voss.z;
      emitCue('cue_z1_voss_whistle_sfx', {
        scene: 'sc_z1_07_ithval_voss',
        nodeId: 'z1_07_voss_aggro',
        actorId: 'boss_hadran_voss',
        encounterId: voss.encounterId,
        x,
        z,
      });
      ui?.toast?.(`Hadran Voss, the Whistler: "You missed them, Errant. It's only a brass whistle—they obey the eye stamped into their ribs."`);
    }
    if (!fromNet) broadcastVossState();
    emitState('voss_aggro', false);
  }

  function onVossCast(ev = {}, { fromNet = false } = {}) {
    const cast = ev.cast || '';
    const x = ev.x ?? owBoss?.boss?.x ?? ORLAIN_ANCHORS.ithval.voss.x;
    const z = ev.z ?? owBoss?.boss?.z ?? ORLAIN_ANCHORS.ithval.voss.z;
    const hpFrac = typeof ev.hpFrac === 'number' ? ev.hpFrac : 1;

    if (cast === 'whistle') {
      voss.whistleWavesFired = Math.max(voss.whistleWavesFired + 1, Number(ev.whistleN) || 1);
      emitCue('cue_z1_voss_ambush_hounds', {
        scene: 'sc_z1_07_ithval_voss',
        nodeId: 'z1_07_voss_50pct',
        actorId: 'boss_hadran_voss',
        hpFrac: +hpFrac.toFixed(3),
        waveIdx: voss.whistleWavesFired,
        x,
        z,
      });
    } else if (cast === 'ambush') {
      voss.phase2 = true;
      if (!voss.phase2CueFired) {
        voss.phase2CueFired = true;
        emitCue('cue_z1_voss_ambush_hounds', {
          scene: 'sc_z1_07_ithval_voss',
          nodeId: 'z1_07_voss_50pct',
          actorId: 'boss_hadran_voss',
          hpFrac: +hpFrac.toFixed(3),
          waveIdx: voss.whistleWavesFired,
          phase2: true,
          x,
          z,
        });
        ui?.toast?.(`Hadran Voss, the Whistler: "Still swinging. You think you're fighting a hound-driver—you're standing inside the Frozen Sovereign's sight."`);
      }
    } else if (cast === 'cairn') {
      voss.biddingIronActive = true;
      voss.biddingIronChannelLeft = Number(ev.castDur) || ORLAIN_TIMINGS.ithvalVoss.biddingIronCastSec;
      const stonePos = resolveBiddingIronPos(ev);
      emitCue('cue_z1_voss_bidding_iron_active', {
        scene: 'sc_z1_07_ithval_voss',
        actorId: 'boss_hadran_voss',
        cast: 'cairn',
        durationSec: voss.biddingIronChannelLeft,
        x: stonePos.x,
        y: stonePos.y,
        z: stonePos.z,
        bossX: x,
        bossZ: z,
      });
    }
    if (!fromNet) broadcastVossState();
    emitState('voss_cast_' + cast, false);
  }

  function onVossInterrupt(ev = {}, { fromNet = false } = {}) {
    if (disposed) return;
    if (ev.prev && ev.prev !== 'cairn') return;
    const stonePos = resolveBiddingIronPos(ev);
    voss.biddingIronActive = false;
    voss.biddingIronChannelLeft = 0;
    const durationSec = Number(ev.durationSec) || ORLAIN_TIMINGS.ithvalVoss.biddingIronStaggerSec;
    emitCue('cue_z1_voss_bidding_iron_stagger', {
      scene: 'sc_z1_07_ithval_voss',
      actorId: 'boss_hadran_voss',
      condition: 'staggered',
      durationSec,
      source: ev.source || 'interrupt',
      x: stonePos.x,
      y: stonePos.y,
      z: stonePos.z,
    });
    if (!fromNet) broadcastVossState();
    emitState('voss_bidding_iron_stagger', false);
  }

  function tryGrantVossCredit({ x, z, by = [], nowMs = Date.now(), isRecovery = false } = {}) {
    if (!hasIthvalPrereq()) return { credited: false, reason: 'prereq_missing' };
    if (questEngine?.getFlag('flag_z1_voss_defeated')) return { credited: false, reason: 'already_credited' };
    if (!voss.defeated) return { credited: false, reason: 'not_defeated' };

    // Time check: never grant after original recoveryDeadline
    if (voss.recoveryDeadline > 0 && nowMs > voss.recoveryDeadline) {
      return { credited: false, reason: 'recovery_expired' };
    }

    // Distance / contributor check
    const px = player?.x ?? 0;
    const pz = player?.z ?? 0;
    const distToKill = Math.hypot(px - (x ?? ORLAIN_ANCHORS.ithval.voss.x), pz - (z ?? ORLAIN_ANCHORS.ithval.voss.z));
    const distToArena = Math.hypot(px - ORLAIN_ANCHORS.ithval.voss.x, pz - ORLAIN_ANCHORS.ithval.voss.z);
    const dist = Math.min(distToKill, distToArena);
    const maxRadius = isRecovery
      ? ORLAIN_ANCHORS.ithval.voss.recoveryRadius
      : ORLAIN_ANCHORS.ithval.voss.creditRadius;
    const contributed = Array.isArray(by) && by.includes(myNr());

    if (!contributed && dist > maxRadius) {
      return { credited: false, reason: 'out_of_range', dist: +dist.toFixed(2), maxRadius };
    }

    // Grant Phase 4.5 Voss defeat credit (STOP before Phase 4.6 Tareth rescue / six shields!)
    const res = questEngine?.completeVossDefeatP45?.();
    storyVein?.finalizeGrist?.();
    const cx = x ?? ORLAIN_ANCHORS.ithval.voss.x;
    const cz = z ?? ORLAIN_ANCHORS.ithval.voss.z;
    const shatterPos = voss.biddingIronHasPos
      ? voss.biddingIronPos
      : setBiddingIronPos(cx, cz);
    emitCue('cue_z1_voss_bidding_iron_shatter', {
      scene: 'sc_z1_07_ithval_voss',
      actorId: 'boss_hadran_voss',
      encounterId: voss.encounterId,
      x: shatterPos.x,
      y: shatterPos.y,
      z: shatterPos.z,
    });
    emitCue('cue_z1_voss_defeated', {
      scene: 'sc_z1_07_ithval_voss',
      actorId: 'boss_hadran_voss',
      encounterId: voss.encounterId,
      x: cx,
      z: cz,
      phaseStop: '4.5',
    });
    ui?.toast?.('Hadran Voss defeated · Bidding Iron shattered · +345 XP · +500c');
    emitState('voss_defeated_credited', false);
    return { credited: true, result: res };
  }

  function onVossDefeated(ev = {}, { fromNet = false, nowMs = Date.now(), isRecovery = false } = {}) {
    if (disposed) return { ok: false, credited: false, reason: 'disposed' };
    const x = ev.x ?? owBoss?.boss?.x ?? ORLAIN_ANCHORS.ithval.voss.x;
    const z = ev.z ?? owBoss?.boss?.z ?? ORLAIN_ANCHORS.ithval.voss.z;
    const by = Array.isArray(ev.by) ? ev.by.slice() : [];

    // Validate live encounter evidence for network packets — never synthesize a window from at=0 / dl=0
    if (fromNet) {
      const evEid = typeof ev.eid === 'string' ? ev.eid : '';
      const evAt = Number(ev.at);
      const evDl = Number(ev.dl);
      if (!evEid || !(evAt > 0) || !(evDl > evAt)) {
        return { ok: false, credited: false, reason: 'invalid_encounter_evidence' };
      }
      if (closedVossEncounters.has(evEid)) {
        return { ok: false, credited: false, reason: 'stale_encounter' };
      }
    }

    if (ev.cairnX != null && ev.cairnZ != null) {
      setBiddingIronPos(ev.cairnX, ev.cairnZ);
    } else if (ev.bix != null && ev.biz != null) {
      setBiddingIronPos(ev.bix, ev.biz);
    }

    let incomingEid = typeof ev.eid === 'string' && ev.eid.length > 0 ? ev.eid : voss.encounterId;
    if (!fromNet) {
      // If a brand-new local kill happens after a previous fight's recovery window expired without an aggro event, start a fresh encounter
      if (!incomingEid || (voss.defeated && (!ev.eid || ev.eid === voss.encounterId) && voss.recoveryDeadline > 0 && nowMs > voss.recoveryDeadline)) {
        if (voss.encounterId && voss.defeated) closeVossEncounter(voss.encounterId);
        incomingEid = makeVossEncounterId();
      }
    }

    const alreadyThisEncounter = voss.defeated && voss.encounterId === incomingEid;
    if (!alreadyThisEncounter) {
      if (voss.defeated && voss.encounterId && voss.encounterId !== incomingEid) {
        closeVossEncounter(voss.encounterId);
      }
      voss.encounterId = incomingEid;
      voss.engaged = false;
      voss.biddingIronActive = false;
      voss.biddingIronChannelLeft = 0;
      voss.biddingIronShattered = true;
      voss.defeated = true;
      // Preserve original authoritative timestamp & deadline; rebroadcasts MUST NOT extend it
      const defAt = fromNet ? Number(ev.at) : (Number(ev.at) > 0 ? Number(ev.at) : nowMs);
      const incomingDeadline = fromNet
        ? Number(ev.dl)
        : (Number(ev.dl) > defAt ? Number(ev.dl) : (defAt + ORLAIN_ANCHORS.ithval.voss.recoveryWindowSec * 1000));
      voss.defeatedAt = defAt;
      voss.recoveryDeadline = incomingDeadline;
      voss.defeatedPos = { x, z };
      voss.defeatedBy = by;
    } else if (Number(ev.dl) > 0 && Number(ev.dl) < voss.recoveryDeadline) {
      // Never extend; only tighten if an earlier authoritative deadline arrives
      voss.recoveryDeadline = Number(ev.dl);
    }

    const creditRes = tryGrantVossCredit({
      x: voss.defeatedPos.x,
      z: voss.defeatedPos.z,
      by: voss.defeatedBy,
      nowMs,
      isRecovery,
    });

    if (!fromNet) {
      sendNet({
        k: 'soc_so_voss_defeated',
        eid: voss.encounterId,
        x: +voss.defeatedPos.x.toFixed(2),
        z: +voss.defeatedPos.z.toFixed(2),
        ...(voss.biddingIronHasPos ? { bix: voss.biddingIronPos.x, biz: voss.biddingIronPos.z } : {}),
        by: voss.defeatedBy,
        at: voss.defeatedAt,
        dl: voss.recoveryDeadline,
        seq: nextSeq(),
      });
    }
    emitState('voss_defeated', false);
    return {
      ok: true,
      ...creditRes,
      encounterId: voss.encounterId,
      defeatedAt: voss.defeatedAt,
      recoveryDeadline: voss.recoveryDeadline,
    };
  }

  // ---------- Network Sync Broadcast & Inbound Handler ----------
  function broadcastDunwoldState() {
    if (!isAuthority() || !isNetOnline()) return false;
    return sendNet({
      k: 'soc_so_dun_state',
      eid: dunwold.encounterId,
      lit: [...dunwold.lit].sort((a, b) => a - b),
      orvenDefeated: dunwold.orvenDefeated,
      orvenDefeatedAt: dunwold.orvenDefeatedAt,
      seq: nextSeq(),
    });
  }

  function broadcastVossState() {
    if (disposed || !isAuthority() || !isNetOnline()) return false;
    const hasLiveDefeat = Boolean(voss.defeated && voss.encounterId && voss.defeatedAt > 0 && voss.recoveryDeadline > voss.defeatedAt);
    if (!voss.engaged && !hasLiveDefeat) return false;
    return sendNet({
      k: 'soc_so_voss_state',
      eid: voss.encounterId,
      engaged: voss.engaged,
      phase2: voss.phase2,
      whistleWavesFired: voss.whistleWavesFired,
      biddingIronActive: voss.biddingIronActive,
      ...(voss.biddingIronHasPos ? { bix: voss.biddingIronPos.x, biz: voss.biddingIronPos.z } : {}),
      defeated: hasLiveDefeat,
      at: hasLiveDefeat ? voss.defeatedAt : 0,
      dl: hasLiveDefeat ? voss.recoveryDeadline : 0,
      x: +voss.defeatedPos.x.toFixed(2),
      z: +voss.defeatedPos.z.toFixed(2),
      by: hasLiveDefeat ? voss.defeatedBy : [],
      seq: nextSeq(),
    });
  }

  function handleNetMessage(msg, fromNr = 0, nowMs = Date.now()) {
    if (disposed) return false;
    if (!msg || typeof msg !== 'object' || typeof msg.k !== 'string') return false;
    if (!msg.k.startsWith('soc_so_')) return false;
    const pktKey = msg.k + ':' + (msg.eid || '') + ':' + (msg.seq ?? '') + ':' + fromNr;
    if (msg.seq != null && !rememberPacket(pktKey)) return true; // Duplicate packet ignored idempotently

    if (msg.k === 'soc_so_dun_brazier') {
      if (msg.eid) dunwold.encounterId = msg.eid;
      if (Array.isArray(msg.lit)) {
        for (const i of msg.lit) lightBrazier(i, { fromNet: true });
      } else if (Number.isInteger(msg.i)) {
        lightBrazier(msg.i, { fromNet: true });
      }
      return true;
    }

    if (msg.k === 'soc_so_dun_orven') {
      if (msg.eid) dunwold.encounterId = msg.eid;
      if (msg.ev === 'aggro') onOrvenAggro({ x: msg.x, z: msg.z }, { fromNet: true });
      else if (msg.ev === 'defeated') onOrvenDefeated({ x: msg.x, z: msg.z }, { fromNet: true, at: msg.at });
      return true;
    }

    if (msg.k === 'soc_so_dun_state') {
      if (msg.eid) dunwold.encounterId = msg.eid;
      if (Array.isArray(msg.lit)) {
        for (const i of msg.lit) {
          if (Number.isInteger(i) && i >= 0 && i < 3 && !dunwold.lit.has(i)) {
            lightBrazier(i, { fromNet: true });
          }
        }
      }
      if (msg.orvenDefeated && !dunwold.orvenDefeated) {
        onOrvenDefeated(null, { fromNet: true, at: msg.orvenDefeatedAt });
      }
      return true;
    }

    if (msg.k === 'soc_so_voss_defeated') {
      onVossDefeated(msg, { fromNet: true, nowMs, isRecovery: false });
      return true;
    }

    if (msg.k === 'soc_so_voss_state') {
      const msgEid = typeof msg.eid === 'string' ? msg.eid : '';
      if (msgEid && closedVossEncounters.has(msgEid)) return true; // Ignore stale encounter packet
      // New pull started on host: close previous encounter and reset one-shot state
      if (msg.engaged && !msg.defeated && msgEid && msgEid !== voss.encounterId) {
        resetVossEncounter(msgEid);
        voss.engaged = true;
      } else if (msgEid && (!voss.encounterId || (!voss.defeated && voss.encounterId === msgEid))) {
        voss.encounterId = msgEid;
      }
      if (msg.engaged && !msg.defeated && !voss.engaged) voss.engaged = true;
      if (msg.phase2 && !voss.phase2) voss.phase2 = true;
      if (Number(msg.whistleWavesFired) > voss.whistleWavesFired) {
        voss.whistleWavesFired = Number(msg.whistleWavesFired);
      }
      voss.biddingIronActive = Boolean(msg.biddingIronActive);
      if (msg.bix != null && msg.biz != null) {
        setBiddingIronPos(msg.bix, msg.biz);
      }
      if (msg.defeated) {
        // Snapshot recovery uses the narrower 45m recoveryRadius and never extends original recoveryDeadline
        onVossDefeated(msg, { fromNet: true, nowMs, isRecovery: true });
      }
      return true;
    }

    return false;
  }

  // ---------- Save Restore ----------
  function restoreFromSave() {
    const qDun = questEngine?.state?.quests?.['q_z1_dunwold_deep'];
    const flags = questEngine?.state?.flags || {};

    dunwold.lit.clear();
    if (Array.isArray(qDun?.braziersLit)) {
      for (const idx of qDun.braziersLit) {
        if (Number.isInteger(idx) && idx >= 0 && idx < 3) dunwold.lit.add(idx);
      }
    }
    if (flags.flag_cav1_dunwold_clue) {
      dunwold.lit.add(0); dunwold.lit.add(1); dunwold.lit.add(2);
      dunwold.orvenDefeated = true;
      dunwold.orvenAlive = false;
    } else if (qDun?.orvenDefeated) {
      dunwold.orvenDefeated = true;
      dunwold.orvenAlive = false;
    }

    // Also mirror legacy sh_caves_v1.caves.dunwold if present
    try {
      const ls = questEngine?.storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      const raw = ls ? ls.getItem('sh_caves_v1') : null;
      const parsed = raw ? JSON.parse(raw) : null;
      const rec = parsed?.caves?.dunwold;
      if (rec && Array.isArray(rec.lit)) {
        for (const idx of rec.lit) {
          if (Number.isInteger(idx) && idx >= 0 && idx < 3) dunwold.lit.add(idx);
        }
      }
      if (rec && (rec.orvenDefeated || rec.done)) {
        dunwold.orvenDefeated = true;
        dunwold.orvenAlive = false;
      }
    } catch {}

    // Personal saved completion (flag_z1_voss_defeated) MUST stay separate from live encounter state (voss.defeated).
    // Never mark a live encounter defeated or open a recovery window from saved flags!
    voss.defeated = false;
    voss.defeatedAt = 0;
    voss.recoveryDeadline = 0;
    voss.biddingIronActive = false;
    if (flags.flag_z1_voss_defeated) {
      voss.biddingIronShattered = true;
    }

    syncCaveStorage();
    return emitState('restoreFromSave', true);
  }

  function resumePendingDialogue() {
    const cur = questEngine?.state?.activeDialogueCursor;
    if (!cur) return false;
    if (cur.scene === 'sc_z1_06_dunwold_orven') {
      runDragMarksDialogue();
      return true;
    }
    if (cur.scene === 'sc_z1_07_ithval_voss') {
      runIthvalCairnDialogue();
      return true;
    }
    return false;
  }

  // ---------- Event Bus Subscriptions ----------
  function onCombatAggro(d) {
    if (disposed) return;
    const e = d?.enemy;
    if (e && e.camp === 'dun_hearth' && e.guardian) {
      onOrvenAggro(e, { fromNet: false });
    }
  }
  function onCombatDeath(d) {
    if (disposed) return;
    const e = d?.enemy;
    if (e && e.camp === 'dun_hearth' && e.guardian) {
      onOrvenDefeated(e, { fromNet: false });
    }
  }
  function onBossAggro(d) {
    if (disposed) return;
    if (d && d.id === ORLAIN_TIMINGS.ithvalVoss.owBossId) onVossAggro(d, { fromNet: false });
  }
  function onBossCast(d) {
    if (disposed) return;
    if (d && d.id === ORLAIN_TIMINGS.ithvalVoss.owBossId) onVossCast(d, { fromNet: false });
  }
  function onBossInterrupt(d) {
    if (disposed) return;
    if (d && d.id === ORLAIN_TIMINGS.ithvalVoss.owBossId) onVossInterrupt(d, { fromNet: false });
  }
  function onBossDead(d) {
    if (disposed) return;
    if (d && d.id === ORLAIN_TIMINGS.ithvalVoss.owBossId) onVossDefeated(d, { fromNet: false });
  }

  bus.on('owCombat:aggro', onCombatAggro);
  bus.on('owCombat:death', onCombatDeath);
  bus.on('owBoss:aggro', onBossAggro);
  bus.on('owBoss:cast', onBossCast);
  bus.on('owBoss:interrupt', onBossInterrupt);
  bus.on('owBoss:dead', onBossDead);

  // ---------- Chain mp.socialOut for real Net packet routing (with safe detach on cleanup) ----------
  let prevSocial = null;
  let socialWrapper = null;
  if (mp) {
    prevSocial = mp.socialOut;
    socialWrapper = (d, nr) => {
      if (!disposed && d && typeof d.k === 'string' && d.k.startsWith('soc_so_')) {
        handleNetMessage(d, nr);
      }
      if (typeof prevSocial === 'function') prevSocial(d, nr);
    };
    mp.socialOut = socialWrapper;
  }

  // ---------- Wire WesternReach, StoryVein, and CorrickFill #cfAct Interactables ----------
  if (westernReach) {
    westernReach.dunwoldExternalInteract = true;
  }

  storyVein?.setPineHandler?.(() => runIthvalCairnDialogue());
  storyVein?.setGristHandler?.(() => {
    const res = onVossDefeated({
      x: owBoss?.boss?.x ?? ORLAIN_ANCHORS.ithval.voss.x,
      z: owBoss?.boss?.z ?? ORLAIN_ANCHORS.ithval.voss.z,
      by: [myNr()],
    }, { fromNet: false });
    return res.credited ? { xp: 345, coin: 500, phase45Stop: true } : null;
  });

  const registeredIds = [];
  if (corrickFill?.registerInteractable) {
    for (const b of ORLAIN_ANCHORS.dunwold.braziers) {
      const id = 'dunwold_brazier_' + b.index;
      registeredIds.push(id);
      corrickFill.registerInteractable({
        id,
        x: b.x,
        z: b.z,
        radius: b.radius,
        getLabel: () => 'Light · ' + b.name + ' Brazier',
        isActive: () =>
          isPlayerInDunwold() &&
          hasDunwoldPrereq() &&
          !dunwold.lit.has(b.index) &&
          isChamberCleared(b.index),
        onTrigger: () => lightBrazier(b.index, { fromNet: false }),
      });
    }

    registeredIds.push('dunwold_vaulgor_drag_marks');
    corrickFill.registerInteractable({
      id: 'dunwold_vaulgor_drag_marks',
      x: ORLAIN_ANCHORS.dunwold.dragMarks.x,
      z: ORLAIN_ANCHORS.dunwold.dragMarks.z,
      radius: ORLAIN_ANCHORS.dunwold.dragMarks.radius,
      getLabel: () => 'Inspect · Vaulgor Drag Marks',
      isActive: () => isPlayerInDunwold() && canInspectDragMarks(),
      onTrigger: () => runDragMarksDialogue(),
    });

    registeredIds.push('ithval_cairn');
    corrickFill.registerInteractable({
      id: 'ithval_cairn',
      x: ORLAIN_ANCHORS.ithval.cairn.x,
      z: ORLAIN_ANCHORS.ithval.cairn.z,
      radius: ORLAIN_ANCHORS.ithval.cairn.radius,
      getLabel: () => 'Inspect · Roll of Stones',
      isActive: () => !isPlayerInDunwold() && hasIthvalPrereq(),
      onTrigger: () => runIthvalCairnDialogue(),
    });
  }

  // ---------- Frame Update ----------
  function update(dt = 0, time = 0, nowMs = Date.now()) {
    if (disposed) return;
    clockSec += dt;

    // Track Orven live enemy position/state
    const orv = getOrvenEnemy();
    if (orv) {
      dunwold.orvenAlive = Boolean(orv.alive);
      dunwold.orvenAwake = Boolean(orv.awake);
      dunwold.orvenHp = orv.hp || 0;
      dunwold.orvenMaxHp = orv.maxHp || 0;
      orvenGroup.position.set(orv.x, 0, orv.z);
      orvenGroup.rotation.y = orv.yaw || 0;
    }

    // Track Voss live boss position/state & Bidding Iron stone position
    const b = owBoss?.boss;
    if (b) {
      // Detect boss respawn (false -> true) so previous encounter is closed cleanly
      if (b.alive && !wasBossAlive && voss.defeated) {
        resetVossEncounter('');
      }
      wasBossAlive = Boolean(b.alive);
      vossGroup.position.set(b.x, gy(b.x, b.z), b.z);
      vossGroup.rotation.y = b.yaw || 0;
      const liveCairn = owBoss?.cairn;
      if (liveCairn && liveCairn.active) {
        voss.biddingIronActive = true;
        setBiddingIronPos(liveCairn.x, liveCairn.z);
      } else if (voss.biddingIronActive) {
        voss.biddingIronChannelLeft = Math.max(0, voss.biddingIronChannelLeft - dt);
        if (b.cast !== 'cairn') {
          voss.biddingIronActive = false;
          voss.biddingIronChannelLeft = 0;
        }
      }
    }

    // Reconnect / late-join recovery check for Voss defeat within original 45s window & 45m radius
    if (voss.defeated && !questEngine?.getFlag('flag_z1_voss_defeated') && hasIthvalPrereq()) {
      if (voss.recoveryDeadline > 0 && nowMs <= voss.recoveryDeadline) {
        tryGrantVossCredit({
          x: voss.defeatedPos.x,
          z: voss.defeatedPos.z,
          by: voss.defeatedBy,
          nowMs,
          isRecovery: true,
        });
      }
    }

    // Periodic authoritative state broadcast (~2 Hz when online)
    broadcastAccum += dt;
    if (broadcastAccum >= 0.5) {
      broadcastAccum = 0;
      if (isAuthority() && isNetOnline()) {
        if (dunwold.lit.size > 0 || dunwold.orvenDefeated) broadcastDunwoldState();
        if (voss.engaged || (voss.defeated && voss.defeatedAt > 0 && voss.recoveryDeadline > voss.defeatedAt)) broadcastVossState();
      }
    }
  }

  // ---------- Cleanup & Listeners ----------
  function cleanup(reason = 'manual') {
    if (disposed) return;
    disposed = true;
    for (const id of registeredIds) {
      corrickFill?.unregisterInteractable?.(id);
    }
    bus.off('owCombat:aggro', onCombatAggro);
    bus.off('owCombat:death', onCombatDeath);
    bus.off('owBoss:aggro', onBossAggro);
    bus.off('owBoss:cast', onBossCast);
    bus.off('owBoss:interrupt', onBossInterrupt);
    bus.off('owBoss:dead', onBossDead);
    if (mp && mp.socialOut === socialWrapper) {
      mp.socialOut = prevSocial;
    }
    if (rootGroup.parent) {
      rootGroup.parent.remove(rootGroup);
    }
    if (westernReach) westernReach.dunwoldExternalInteract = false;
    storyVein?.setPineHandler?.(null);
    storyVein?.setGristHandler?.(null);
    try {
      bus.emit('southernOrlain:cleanup', {
        reason,
        actors: ['dunwold_brazier_0', 'dunwold_brazier_1', 'dunwold_brazier_2', 'boss_orven', 'dunwold_vaulgor_drag_marks', 'ithval_cairn', 'boss_hadran_voss', 'voss_bidding_iron'],
      });
    } catch {}
  }

  function onStateChange(fn) {
    if (typeof fn !== 'function') return () => {};
    bus.on('southernOrlain:state', fn);
    return () => { try { bus.off?.('southernOrlain:state', fn); } catch {} };
  }

  // ---------- Actor Handle API ----------
  const actors = {
    braziers: ORLAIN_ANCHORS.dunwold.braziers.map((b) => ({
      id: 'dunwold_brazier_' + b.index,
      index: b.index,
      chamberId: b.chamberId,
      name: b.name,
      group: brazierGroups[b.index],
      getState() {
        const lit = dunwold.lit.has(b.index);
        const campCleared = isChamberCleared(b.index);
        return {
          index: b.index,
          chamberId: b.chamberId,
          name: b.name,
          lit,
          campCleared,
          interactable: hasDunwoldPrereq() && !lit && campCleared,
          x: b.x,
          y: 0,
          z: b.z,
        };
      },
      setVisual(threeObject) {
        if (brazierVisuals[b.index]) brazierGroups[b.index].remove(brazierVisuals[b.index]);
        brazierVisuals[b.index] = threeObject || null;
        if (brazierVisuals[b.index]) brazierGroups[b.index].add(brazierVisuals[b.index]);
      },
    })),
    orven: {
      id: 'boss_orven',
      title: ORLAIN_TIMINGS.dunwoldOrven.title,
      group: orvenGroup,
      getState() {
        const e = getOrvenEnemy();
        return {
          alive: e ? Boolean(e.alive) : !dunwold.orvenDefeated,
          awake: e ? Boolean(e.awake) : dunwold.orvenAwake,
          defeated: dunwold.orvenDefeated,
          aggroLineFired: dunwold.orvenAggroFired,
          hp: e ? e.hp : dunwold.orvenHp,
          maxHp: e ? e.maxHp : dunwold.orvenMaxHp,
          x: e ? e.x : orvenGroup.position.x,
          y: 0,
          z: e ? e.z : orvenGroup.position.z,
          yaw: e ? e.yaw : orvenGroup.rotation.y,
        };
      },
      setVisual(threeObject) {
        if (orvenVisual) orvenGroup.remove(orvenVisual);
        orvenVisual = threeObject || null;
        if (orvenVisual) orvenGroup.add(orvenVisual);
      },
    },
    dragMarks: {
      id: 'dunwold_vaulgor_drag_marks',
      group: dragMarksGroup,
      getState() {
        return {
          available: canInspectDragMarks(),
          inspectedByLocal: Boolean(questEngine?.getFlag('flag_cav1_dunwold_clue')),
          orvenDefeated: dunwold.orvenDefeated,
          braziersLit: dunwold.lit.size,
          x: ORLAIN_ANCHORS.dunwold.dragMarks.x,
          y: 0,
          z: ORLAIN_ANCHORS.dunwold.dragMarks.z,
        };
      },
      setVisual(threeObject) {
        if (dragMarksVisual) dragMarksGroup.remove(dragMarksVisual);
        dragMarksVisual = threeObject || null;
        if (dragMarksVisual) dragMarksGroup.add(dragMarksVisual);
      },
    },
    ithvalCairn: {
      id: 'ithval_cairn',
      group: cairnGroup,
      getState() {
        const a = ORLAIN_ANCHORS.ithval.cairn;
        return {
          unlocked: hasIthvalPrereq(),
          readByLocal: Boolean(questEngine?.getFlag('flag_z1_ithval_cairn_read')),
          x: a.x,
          y: gy(a.x, a.z),
          z: a.z,
        };
      },
      setVisual(threeObject) {
        if (cairnVisual) cairnGroup.remove(cairnVisual);
        cairnVisual = threeObject || null;
        if (cairnVisual) cairnGroup.add(cairnVisual);
      },
    },
    voss: {
      id: 'boss_hadran_voss',
      owBossId: ORLAIN_TIMINGS.ithvalVoss.owBossId,
      title: ORLAIN_TIMINGS.ithvalVoss.title,
      group: vossGroup,
      getState() {
        const b = owBoss?.boss;
        const mods = b && owCombat?.conditions?.modsFor ? owCombat.conditions.modsFor(b.id) : null;
        const adds = Array.isArray(owBoss?.adds) ? owBoss.adds : [];
        return {
          alive: b ? Boolean(b.alive) : !voss.defeated,
          engaged: voss.engaged,
          phase2: voss.phase2,
          hp: b ? b.hp : 0,
          maxHp: b ? b.maxHp : 650,
          cast: b ? (b.cast || '') : '',
          staggered: Boolean(mods?.staggered),
          houndsAlive: adds.filter((e) => e && e.active && e.alive).length,
          whistleWavesFired: voss.whistleWavesFired,
          biddingIronActive: voss.biddingIronActive,
          biddingIronShattered: voss.biddingIronShattered,
          defeated: voss.defeated,
          x: b ? b.x : vossGroup.position.x,
          y: b ? gy(b.x, b.z) : vossGroup.position.y,
          z: b ? b.z : vossGroup.position.z,
          yaw: b ? b.yaw : vossGroup.rotation.y,
        };
      },
      setVisual(threeObject) {
        if (vossVisual) vossGroup.remove(vossVisual);
        vossVisual = threeObject || null;
        if (vossVisual) vossGroup.add(vossVisual);
      },
    },
    biddingIron: {
      id: 'voss_bidding_iron',
      group: biddingIronGroup,
      getState() {
        return {
          active: voss.biddingIronActive,
          shattered: voss.biddingIronShattered,
          channelRemainingSec: +voss.biddingIronChannelLeft.toFixed(2),
          x: biddingIronGroup.position.x,
          y: biddingIronGroup.position.y,
          z: biddingIronGroup.position.z,
        };
      },
      setVisual(threeObject) {
        if (biddingIronVisual) biddingIronGroup.remove(biddingIronVisual);
        biddingIronVisual = threeObject || null;
        if (biddingIronVisual) biddingIronGroup.add(biddingIronVisual);
      },
    },
  };

  restoreFromSave();

  return {
    update,
    restoreFromSave,
    resumePendingDialogue,
    getState: () => computeSnapshot(false),
    lightBrazier,
    onOrvenAggro,
    onOrvenDefeated,
    runDragMarksDialogue,
    runIthvalCairnDialogue,
    onVossAggro,
    onVossCast,
    onVossInterrupt,
    onVossDefeated,
    broadcastDunwoldState,
    broadcastVossState,
    handleNetMessage,
    cleanup,
    onStateChange,
    actors,
    anchors: ORLAIN_ANCHORS,
    timings: ORLAIN_TIMINGS,
  };
}
