// Still Here — Phase 4.3 Southern Road Runtime Controller (Scenes 01-03: Last of the Ward & Five Sprigs Watch-Post)
// Zero visual/CSS/HUD layout edits; uses placeholder actor primitive (swappable via actors.tareth.setVisual) and reuses #dlg / owCombat / ow_event_sync.
import * as THREE from 'three';
import { bus } from 'sh/events';

const ARRIVAL_POS = { x: -650, z: 1580 };
const MERREN_POS = { x: -646.7, z: 1450 };
const WATCHPOST_TARETH_POS = { x: -645.2, z: 1451.4 };
const ESCORT_REF_Z = 1560;
const TRIGGER_DELAY_SEC = 3.0;
const TRIGGER_RADIUS = 30;
const HOUNDS_CREDIT_RADIUS = 45;
const RECOVERY_WINDOW_SEC = 45;
const ESCORT_DEST_RADIUS = 8;
const ESCORT_CREDIT_RADIUS = 35;
const FELL_CUR_TRIGGER_Z = 1505;
const SATCHEL_REMARK_DIST = 40;
const WHOLE_LINE_DIST = 60;

export const HOUND_SPAWNS = [
  { id: 'z1_tareth_hound_1', kind: 'pulled_hound', level: 1, x: -653, z: 1570, tag: 'branded_tracehound' },
  { id: 'z1_tareth_hound_2', kind: 'pulled_hound', level: 1, x: -647, z: 1566, tag: 'branded_tracehound' },
];
export const FELL_CUR_SPAWN = {
  id: 'z1_fell_cur_1', kind: 'moor_stray', level: 1, x: -654, z: 1505, tag: 'fell_cur',
};

export function createSouthernRoad({
  gfx, level, player, ui, camera, rpg, questEngine, owCombat, eventSync, roadStops, mp = null,
}) {
  const gy = (x, z) => (level && typeof level.terrainY === 'function' ? level.terrainY(x, z) : 0);
  const dist2D = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
  const isNetOnline = () => Boolean(mp && mp.net && mp.net.online);
  const isAuthority = () => (!isNetOnline() || !!mp.authority);

  // ---------- Singleton Tareth Hald 3D Placeholder Actor (Astra swaps via actors.tareth.setVisual) ----------
  const tarethGroup = new THREE.Group();
  tarethGroup.name = 'tareth_hald';
  let customVisual = null;
  const placeholderGroup = new THREE.Group();
  if (gfx && typeof gfx.lambertFade === 'function') {
    const M = {
      cloak: gfx.lambertFade(0x3a463d),
      tunic: gfx.lambertFade(0x4c4033),
      skin: gfx.lambertFade(0xb89376),
      iron: gfx.lambertFade(0x6c7178),
    };
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      placeholderGroup.add(m);
      return m;
    };
    add(new THREE.CylinderGeometry(0.2, 0.28, 0.96, 8), M.cloak, 0, 0.48, 0);
    add(new THREE.CylinderGeometry(0.18, 0.21, 0.48, 8), M.tunic, 0, 1.16, 0);
    add(new THREE.SphereGeometry(0.16, 10, 8), M.skin, 0, 1.54, 0.02);
    add(new THREE.BoxGeometry(0.12, 0.08, 0.26), M.iron, 0.22, 1.02, 0.08);
  }
  tarethGroup.add(placeholderGroup);
  tarethGroup.visible = false;
  if (gfx && gfx.scene) gfx.scene.add(tarethGroup);

  // ---------- Runtime State ----------
  let phase = 'idle'; // idle | sprinting | hounds_active | recovery_talk | escorting | fell_cur_ambush | watch_post | went_west
  let triggerElapsed = 0;
  let triggerStartWallMs = 0;
  let houndsKilled = new Set();
  let midfightSpoken = false;
  let currentHoundsRunId = null;
  let houndsClearedEvaluated = false;
  let recoveryRunId = null;
  let recoveryWindowEndsAt = 0;
  let recoveryActive = false;

  const isRecoveryWindowOpen = () => recoveryActive && recoveryWindowEndsAt > 0 && Date.now() <= recoveryWindowEndsAt;
  const isWithinHoundsRecoveryArea = () => Boolean(player && dist2D(player.x, player.z, ARRIVAL_POS.x, ARRIVAL_POS.z) <= HOUNDS_CREDIT_RADIUS);
  const isEligibleForHoundsCredit = () => Boolean(questEngine && !questEngine.isSouthernRoadCompletedOrMigrated?.());
  const canClaimHoundsRecovery = () => isEligibleForHoundsCredit() && isRecoveryWindowOpen() && isWithinHoundsRecoveryArea();
  let fellCurSpawned = false;
  let dialogueOpen = false;
  let netSyncT = 0;
  let lastPlayerX = player ? player.x : ARRIVAL_POS.x;
  let lastPlayerZ = player ? player.z : ARRIVAL_POS.z;

  const tareth = {
    x: ARRIVAL_POS.x,
    y: gy(ARRIVAL_POS.x, ARRIVAL_POS.z),
    z: ARRIVAL_POS.z + 18,
    yaw: Math.PI,
    moving: false,
    wounded: true,
    kneeling: false,
    showingChain: false,
    atWatchPost: false,
    facingWest: false,
  };

  function getChainState() {
    const f = questEngine?.state?.flags || {};
    const rsChain = !!roadStops?.state?.().chainAwarded;
    const rpgChain = !!rpg?.owns?.('sixfold_ward_chain');
    const chainReceived = !!(f.flag_z1_chain_received || rsChain || rpgChain);
    return {
      chainReceived,
      flag_z1_chain_received: chainReceived,
      showingChain: !!tareth.showingChain,
      chainVisualOnly: !!tareth.showingChain && !chainReceived,
      flag_z1_tareth_saved: !!f.flag_z1_tareth_saved,
      flag_z1_tareth_went_west: !!f.flag_z1_tareth_went_west,
    };
  }

  function getTarethState() {
    const cs = getChainState();
    return {
      visible: !!tarethGroup.visible,
      phase,
      x: Math.round(tareth.x * 100) / 100,
      y: Math.round(tareth.y * 100) / 100,
      z: Math.round(tareth.z * 100) / 100,
      yaw: Math.round(tareth.yaw * 1000) / 1000,
      moving: !!tareth.moving,
      wounded: !!tareth.wounded,
      kneeling: !!tareth.kneeling,
      showingChain: cs.showingChain,
      chainReceived: cs.chainReceived,
      chainVisualOnly: cs.chainVisualOnly,
      atWatchPost: !!tareth.atWatchPost,
      facingWest: !!tareth.facingWest,
    };
  }

  function syncTarethTransform() {
    tareth.y = gy(tareth.x, tareth.z);
    tarethGroup.position.set(tareth.x, tareth.y, tareth.z);
    tarethGroup.rotation.y = tareth.yaw;
  }

  function emitTarethState() {
    try { bus.emit('southernRoad:tarethState', getTarethState()); } catch {}
  }

  function setPhase(nextPhase, encounterId = null) {
    if (phase === nextPhase) return;
    const prevPhase = phase;
    phase = nextPhase;
    try {
      bus.emit('southernRoad:phase', {
        phase,
        prevPhase,
        x: player ? Math.round(player.x * 100) / 100 : 0,
        z: player ? Math.round(player.z * 100) / 100 : 0,
        tarethX: Math.round(tareth.x * 100) / 100,
        tarethZ: Math.round(tareth.z * 100) / 100,
        encounterId,
      });
    } catch {}
    emitTarethState();
  }

  function getActiveEncounterActors(encounterId = null) {
    if (!owCombat || !Array.isArray(owCombat.enemies)) return [];
    return owCombat.enemies.filter((e) => e && e.encounterId && (!encounterId || e.encounterId === encounterId));
  }

  function cleanupEncounterActors(encounterId, reason = 'cleanup') {
    const actors = getActiveEncounterActors(encounterId);
    const removed = [];
    for (const e of actors) {
      if (owCombat && typeof owCombat.removeDynamicEnemy === 'function') {
        if (owCombat.removeDynamicEnemy(e.id)) removed.push(e.id);
      }
    }
    if (removed.length) {
      try { bus.emit('southernRoad:cleanup', { reason, encounterId, removedEnemyIds: removed }); } catch {}
    }
    return removed;
  }

  // ---------- Restore Initial Phase From Persisted QuestEngine State ----------
  function restoreFromSave() {
    const f = questEngine?.state?.flags || {};
    const ts = questEngine?.state?.tarethState || {};
    if (f.flag_z1_tareth_went_west) {
      tarethGroup.visible = false;
      tareth.showingChain = false;
      tareth.atWatchPost = false;
      tareth.facingWest = true;
      setPhase('went_west');
      return;
    }
    if (questEngine?.isSouthernRoadCompletedOrMigrated?.()) {
      tareth.x = WATCHPOST_TARETH_POS.x;
      tareth.z = WATCHPOST_TARETH_POS.z;
      tareth.yaw = -Math.PI / 2;
      tareth.wounded = true;
      tareth.kneeling = true;
      tareth.atWatchPost = true;
      tareth.showingChain = !getChainState().chainReceived;
      tarethGroup.visible = true;
      syncTarethTransform();
      setPhase('watch_post');
      return;
    }
    if (f.flag_z1_tareth_escort_active || ts.escortAccepted) {
      const cz = typeof ts.checkpointZ === 'number' ? Math.max(1456, Math.min(1580, ts.checkpointZ)) : 1560;
      tareth.x = -648.6;
      tareth.z = cz;
      tareth.yaw = Math.PI;
      tareth.wounded = true;
      tareth.kneeling = false;
      tarethGroup.visible = true;
      syncTarethTransform();
      if (ts.fellCurStarted && !ts.fellCurDefeated) {
        setPhase('fell_cur_ambush', 'enc_z1_fell_cur');
        spawnFellCurEncounter();
      } else {
        setPhase('escorting');
      }
      return;
    }
    if (f.flag_z1_tareth_hounds_slain) {
      tareth.x = ARRIVAL_POS.x + 1.8;
      tareth.z = ARRIVAL_POS.z - 1.2;
      tareth.yaw = Math.PI;
      tareth.wounded = true;
      tareth.kneeling = true;
      tarethGroup.visible = true;
      syncTarethTransform();
      recoveryActive = true;
      recoveryWindowEndsAt = Date.now() + RECOVERY_WINDOW_SEC * 1000;
      setPhase('recovery_talk');
      return;
    }
    tarethGroup.visible = false;
    phase = 'idle';
  }

  // ---------- Encounter 1: Shared Branded Tracehounds (enc_z1_tareth_hounds) ----------
  function spawnHoundsEncounter() {
    if (phase === 'hounds_active' || phase === 'recovery_talk' || phase === 'escorting' || phase === 'watch_post' || phase === 'went_west') return false;
    if (questEngine?.isSouthernRoadCompletedOrMigrated?.()) return false;
    const existing = getActiveEncounterActors('enc_z1_tareth_hounds');
    if (existing.some((e) => e.alive)) return false;

    questEngine?.ensureLastOfTheWardActive?.();
    houndsKilled.clear();
    midfightSpoken = false;

    const evRes = eventSync?.startEvent?.('enc_z1_tareth_hounds', {
      maxStage: 2,
      radius: HOUNDS_CREDIT_RADIUS,
      lateJoinRecovery: true,
      x: ARRIVAL_POS.x,
      z: 1568,
    });
    const runId = evRes?.event?.runId || ('enc_z1_tareth_hounds:' + Date.now());
    currentHoundsRunId = runId;
    houndsClearedEvaluated = false;
    recoveryRunId = null;
    recoveryWindowEndsAt = 0;
    recoveryActive = false;

    // Position Tareth sprinting down the road into view within 10s
    tareth.x = ARRIVAL_POS.x - 1.2;
    tareth.z = ARRIVAL_POS.z - 10;
    tareth.yaw = 0;
    tareth.moving = true;
    tareth.wounded = true;
    tareth.kneeling = false;
    tarethGroup.visible = true;
    syncTarethTransform();

    const spawned = [];
    if (owCombat && typeof owCombat.spawnDynamicEnemy === 'function') {
      for (const sp of HOUND_SPAWNS) {
        if (owCombat.enemies.some((e) => e.id === sp.id && e.alive)) continue;
        const e = owCombat.spawnDynamicEnemy({
          id: sp.id,
          kind: sp.kind,
          level: sp.level,
          x: sp.x,
          z: sp.z,
          camp: 'enc_z1_tareth_hounds',
          aggroRadius: 36,
          leashRadius: 65,
          noRespawn: true,
        });
        if (e) {
          e.encounterId = 'enc_z1_tareth_hounds';
          e.questTag = sp.tag;
          e.runId = runId;
          spawned.push({ id: e.id, kind: sp.kind, tag: sp.tag, x: sp.x, z: sp.z });
        }
      }
    }

    setPhase('hounds_active', 'enc_z1_tareth_hounds');
    questEngine?.emitCue?.('cue_z1_tareth_sprint_in', {
      scene: 'sc_z1_01_tareth_collision',
      nodeId: 'z1_01_sprint',
      actorId: 'tareth_hald',
      encounterId: 'enc_z1_tareth_hounds',
      x: tareth.x,
      z: tareth.z,
    });
    questEngine?.emitCue?.('cue_z1_branded_hound_ribs', {
      scene: 'sc_z1_01_tareth_collision',
      nodeId: 'z1_01_sprint',
      encounterId: 'enc_z1_tareth_hounds',
      enemyIds: spawned.map((s) => s.id),
      tag: 'branded_tracehound',
    });
    questEngine?.recordEvent?.('z1:tareth_collision_started', {
      runId,
      tarethPos: { x: tareth.x, z: tareth.z },
      enemies: spawned,
    });
    try { bus.emit('southernRoad:encounterSpawn', { encounterId: 'enc_z1_tareth_hounds', runId, enemies: spawned }); } catch {}
    ui?.toast?.('Tareth Hald: "You—with the blade! Stand your ground—hounds on my heels!"');
    broadcastState();
    return true;
  }

  // ---------- Encounter 2: Left-Verge Fell Cur Ambush (enc_z1_fell_cur at z=1505) ----------
  function spawnFellCurEncounter() {
    if (questEngine?.state?.tarethState?.fellCurDefeated) return false;
    const existing = getActiveEncounterActors('enc_z1_fell_cur');
    if (existing.some((e) => e.alive)) return false;

    fellCurSpawned = true;
    questEngine?.recordFellCurAmbushStarted?.();
    const evRes = eventSync?.startEvent?.('enc_z1_fell_cur', {
      maxStage: 1,
      radius: ESCORT_CREDIT_RADIUS,
      lateJoinRecovery: true,
      x: FELL_CUR_SPAWN.x,
      z: FELL_CUR_SPAWN.z,
    });
    const runId = evRes?.event?.runId || ('enc_z1_fell_cur:' + Date.now());

    const spawned = [];
    if (owCombat && typeof owCombat.spawnDynamicEnemy === 'function') {
      const e = owCombat.spawnDynamicEnemy({
        id: FELL_CUR_SPAWN.id,
        kind: FELL_CUR_SPAWN.kind,
        level: FELL_CUR_SPAWN.level,
        x: FELL_CUR_SPAWN.x,
        z: FELL_CUR_SPAWN.z,
        camp: 'enc_z1_fell_cur',
        aggroRadius: 34,
        leashRadius: 55,
        noRespawn: true,
      });
      if (e) {
        e.encounterId = 'enc_z1_fell_cur';
        e.questTag = FELL_CUR_SPAWN.tag;
        e.runId = runId;
        spawned.push({ id: e.id, kind: FELL_CUR_SPAWN.kind, tag: FELL_CUR_SPAWN.tag, x: FELL_CUR_SPAWN.x, z: FELL_CUR_SPAWN.z });
      }
    }

    setPhase('fell_cur_ambush', 'enc_z1_fell_cur');
    questEngine?.emitCue?.('cue_z1_fell_cur_lunge', {
      scene: 'sc_z1_02_tareth_escort',
      nodeId: 'z1_02_fell_cur',
      encounterId: 'enc_z1_fell_cur',
      enemyIds: spawned.map((s) => s.id),
      tag: 'fell_cur',
      x: FELL_CUR_SPAWN.x,
      z: FELL_CUR_SPAWN.z,
    });
    try { bus.emit('southernRoad:encounterSpawn', { encounterId: 'enc_z1_fell_cur', runId, enemies: spawned }); } catch {}
    ui?.toast?.("Tareth Hald: \"Left verge! Bracken's moving—keep it off my bad leg!\"");
    broadcastState();
    return true;
  }

  // ---------- Combat Listeners (Strictly Tagged Encounter Enemies Only) ----------
  bus.on('owCombat:hit', (d) => {
    const e = d && d.enemy;
    if (!e || e.encounterId !== 'enc_z1_tareth_hounds' || e.questTag !== 'branded_tracehound') return;
    if (!midfightSpoken) {
      midfightSpoken = true;
      questEngine?.recordEvent?.('z1:tareth_midfight_line', {
        nodeId: 'z1_01_midfight',
        enemyId: e.id,
        line: "Look at their ribs—branded iron! They don't feel steel—sever the necks!",
      });
      ui?.toast?.("Tareth Hald: \"Look at their ribs—branded iron! They don't feel steel—sever the necks!\"");
    }
  });

  bus.on('owCombat:death', (d) => {
    const e = d && d.enemy;
    if (!e || !e.encounterId) return; // Ordinary road kills CANNOT count

    if (e.encounterId === 'enc_z1_tareth_hounds' && e.questTag === 'branded_tracehound') {
      houndsKilled.add(e.id);
      const nearKill = player && dist2D(player.x, player.z, e.x, e.z) <= HOUNDS_CREDIT_RADIUS;
      if (nearKill) eventSync?.joinStage?.('enc_z1_tareth_hounds');
      eventSync?.advanceStage?.('enc_z1_tareth_hounds');
      questEngine?.recordEvent?.('z1:branded_hound_slain', {
        enemyId: e.id,
        count: houndsKilled.size,
        nearKill,
      });

      const allHounds = getActiveEncounterActors('enc_z1_tareth_hounds');
      const remaining = allHounds.filter((x) => x.alive);
      if (houndsKilled.size >= 2 || (allHounds.length > 0 && remaining.length === 0)) {
        onHoundsEncounterCleared(nearKill);
      }
      return;
    }

    if (e.encounterId === 'enc_z1_fell_cur' && e.questTag === 'fell_cur') {
      const nearKill = player && dist2D(player.x, player.z, e.x, e.z) <= ESCORT_CREDIT_RADIUS;
      if (nearKill) eventSync?.joinStage?.('enc_z1_fell_cur');
      eventSync?.advanceStage?.('enc_z1_fell_cur');
      questEngine?.recordFellCurDefeated?.();
      try { bus.emit('southernRoad:encounterCleared', { encounterId: 'enc_z1_fell_cur', runId: e.runId || null, credited: !!nearKill }); } catch {}
      setPhase('escorting');
      checkEscortMilestones();
      broadcastState();
    }
  });

  function onHoundsEncounterCleared(nearKill = true) {
    if (houndsClearedEvaluated || phase === 'escorting' || phase === 'watch_post' || phase === 'went_west') return;
    houndsClearedEvaluated = true;
    const withinRadius = Boolean(nearKill || isWithinHoundsRecoveryArea());
    recoveryRunId = currentHoundsRunId || ('enc_z1_tareth_hounds:' + Date.now());
    recoveryActive = true;
    recoveryWindowEndsAt = Date.now() + RECOVERY_WINDOW_SEC * 1000;
    tareth.moving = false;
    tareth.kneeling = true;
    if (player && withinRadius) {
      tareth.x = player.x + 1.7;
      tareth.z = player.z - 1.0;
      tareth.yaw = Math.atan2(player.x - tareth.x, player.z - tareth.z);
    } else {
      tareth.x = ARRIVAL_POS.x + 1.7;
      tareth.z = ARRIVAL_POS.z - 1.0;
      tareth.yaw = Math.PI;
    }
    syncTarethTransform();
    if (withinRadius && isEligibleForHoundsCredit()) {
      questEngine?.recordTarethHoundsSlain?.({ lateRecovery: false });
    }
    setPhase('recovery_talk');
    try { bus.emit('southernRoad:encounterCleared', { encounterId: 'enc_z1_tareth_hounds', credited: withinRadius && isEligibleForHoundsCredit() }); } catch {}
    broadcastState();
    // Auto-open post-fight recovery talk if player is eligible and within 45 m
    if (withinRadius && isEligibleForHoundsCredit() && !dialogueOpen && !ui?.dialogueOpen) {
      openPostHoundsDialogue();
    }
  }

  // ---------- Scene 01 Post-Fight Dialogue (sc_z1_01_tareth_collision via ui.dialogueGraph) ----------
  function openPostHoundsDialogue(resumeNodeId = null) {
    if (dialogueOpen || !ui || typeof ui.dialogueGraph !== 'function') return Promise.resolve(null);
    if (questEngine?.isSouthernRoadCompletedOrMigrated?.()) return Promise.resolve({ veteran: true });

    // Already-credited players can always resume an interrupted conversation;
    // uncredited arrivals must satisfy eligibility, 45s deadline, and 45m start-point proximity.
    const alreadyCredited = Boolean(questEngine?.state?.flags?.flag_z1_tareth_hounds_slain);
    if (!alreadyCredited) {
      if (!canClaimHoundsRecovery()) {
        return Promise.resolve({
          credited: false,
          reason: !isRecoveryWindowOpen() ? 'recovery_expired' : 'out_of_range',
        });
      }
      questEngine?.recordTarethHoundsSlain?.({ lateRecovery: true });
    }

    const race = player?.race === 'eryndor' ? 'eryndor' : 'human';
    const raceLine = race === 'eryndor'
      ? "An Eryndor stepping in for an Orlain runner... I'll remember that when Bellorn forgets its manners."
      : "Good iron in your hand, too. Looks like old Orlain watch-steel.";

    const startNode = resumeNodeId || questEngine?.state?.activeDialogueCursor?.heldNode || 'z1_01_after';
    const nodes = {
      z1_01_after: {
        speaker: 'Tareth Hald',
        text: "You held the line. Half the road fled when the hounds broke the pines. " + raceLine,
        next: 'z1_01_six_1',
        buttonLabel: 'Continue',
      },
      z1_01_six_1: {
        speaker: 'Tareth Hald',
        text: "I'm Tareth Hald, runner for the Orlain Ward. Nine nights back, six sworn veterans held Leth Mere ford so the outer families could reach Bellorn.",
        next: 'z1_01_six_2',
        buttonLabel: 'Continue',
      },
      z1_01_six_2: {
        speaker: 'Tareth Hald',
        text: "Serael Vey. Bramor Kest. Ilyra Dorn. Maldric Rook. Torvath Senn.",
        next: 'z1_01_six_3',
        buttonLabel: 'Continue',
      },
      z1_01_six_3: {
        speaker: 'Tareth Hald',
        text: "...And my uncle, Commander Vaelor Ord. I was their seventh.",
        next: 'z1_01_voss_1',
        buttonLabel: 'Continue',
      },
      z1_01_voss_1: {
        speaker: 'Tareth Hald',
        text: "Uncle threw me off the causeway with their oath-chain so I'd run. Eight nights I waited in the timber to drag them home.",
        next: 'z1_01_voss_2',
        buttonLabel: 'Continue',
      },
      z1_01_voss_2: {
        speaker: 'Tareth Hald',
        text: "Last night they stood up in the mist—hammered with branded iron—marching behind a hunter with a brass whistle. Hadran Voss.",
        choices: [
          { id: 'escort_direct', label: "Can you walk? I'll get you to the watch-post.", next: 'z1_01_escort_start' },
          { id: 'ask_why_stand', label: "Why didn't they stay down?", next: 'z1_01_why_stand' },
        ],
      },
      z1_01_why_stand: {
        speaker: 'Tareth Hald',
        text: "Nine nights cold. Their knees should have locked three days back. Something in that iron dragged them upright in step.",
        next: 'z1_01_escort_start',
        buttonLabel: 'Continue',
      },
      z1_01_escort_start: {
        speaker: 'Tareth Hald',
        text: "Walk me north to Merren's watch-post past the ditch. If another pack scents this blood, I won't make Bellorn alone.",
        buttonLabel: 'Escort Tareth north',
      },
    };

    const validStart = nodes[startNode] ? startNode : 'z1_01_after';
    dialogueOpen = true;
    let currentNode = validStart;
    questEngine?.recordEvent?.('z1:tareth_dialogue_start', { startNode: validStart, race });

    return ui.dialogueGraph(nodes, validStart, {
      onEnterNode: (nodeId) => {
        currentNode = nodeId;
        questEngine?.saveDialogueCursor?.({ scene: 'sc_z1_01_tareth_collision', heldNode: nodeId, reason: 'in_progress' });
        questEngine?.recordEvent?.('z1:tareth_dialogue_node', { nodeId, race });
        if (nodeId === 'z1_01_after') {
          tareth.kneeling = true;
          emitTarethState();
          questEngine?.emitCue?.('cue_z1_tareth_kneel_chain', { scene: 'sc_z1_01_tareth_collision', nodeId, actorId: 'tareth_hald', race, x: tareth.x, z: tareth.z });
        } else if (nodeId === 'z1_01_six_1') {
          tareth.showingChain = true;
          emitTarethState();
          questEngine?.emitCue?.('cue_z1_chain_closeup', { scene: 'sc_z1_01_tareth_collision', nodeId, actorId: 'tareth_hald', visualOnly: true });
        } else if (nodeId === 'z1_01_six_2') {
          questEngine?.emitCue?.('cue_z1_turn_rings_pause', { scene: 'sc_z1_01_tareth_collision', nodeId, actorId: 'tareth_hald' });
        } else if (nodeId === 'z1_01_six_3') {
          const names = questEngine?.recordSixWardensLogged?.() || [];
          questEngine?.emitCue?.('cue_z1_journal_six_wardens', { scene: 'sc_z1_01_tareth_collision', nodeId, actorId: 'tareth_hald', names });
        }
      },
      onChoice: (nodeId, idx, ch) => {
        questEngine?.recordEvent?.('z1:tareth_dialogue_choice', { nodeId, choiceIndex: idx, choiceId: ch.id });
      },
    }).then((res) => {
      dialogueOpen = false;
      tareth.showingChain = false;
      if (res === 'done' && currentNode === 'z1_01_escort_start') {
        // Escort begins STRICTLY after explicit acceptance
        tareth.kneeling = false;
        questEngine?.recordTarethEscortAccepted?.();
        setPhase('escorting');
        roadStops?.refreshHud?.();
        broadcastState();
      } else {
        const leftNode = (typeof res === 'string' && res.startsWith('left:')) ? res.slice(5) : currentNode;
        questEngine?.saveDialogueCursor?.({
          scene: 'sc_z1_01_tareth_collision',
          heldNode: leftNode,
          reason: leftNode === 'z1_01_why_stand' ? 'paused_on_dead_question' : 'interrupted',
        });
        questEngine?.recordEvent?.('z1:tareth_dialogue_interrupted', { heldNode: leftNode });
        emitTarethState();
      }
      return res;
    });
  }

  // ---------- Scene 02 Escort Milestones & Delivery ----------
  function checkEscortMilestones() {
    if (!questEngine || questEngine.isSouthernRoadCompletedOrMigrated()) return;
    if (!questEngine.state.flags.flag_z1_tareth_escort_active) return;

    const ts = questEngine.state.tarethState || {};
    const distFromRef = Math.max(0, ESCORT_REF_Z - Math.min(tareth.z, player ? player.z : tareth.z));

    // 40m satchel remark (z <= 1520 from ref z=1560)
    if (!ts.satchelRemarkDone && distFromRef >= SATCHEL_REMARK_DIST) {
      questEngine.recordEscortSatchelRemark();
      ui?.toast?.("Tareth Hald: \"Wait—that oak mark on your belt. That's Edren Aulder's satchel. From the Crook.\"");
    }

    // Left-verge Fell Cur ambush at z <= 1505 (55m north of z=1560)
    if (!fellCurSpawned && !ts.fellCurDefeated && (tareth.z <= FELL_CUR_TRIGGER_Z || (player && player.z <= FELL_CUR_TRIGGER_Z))) {
      spawnFellCurEncounter();
    }

    // Hold z1_02_whole until Fell Cur is defeated AND 60m reached (z <= 1500)
    if (ts.fellCurDefeated && !questEngine.state.flags.flag_z1_tareth_clocked_return && distFromRef >= WHOLE_LINE_DIST) {
      const resumed = questEngine.tryResumeWholeLine(distFromRef);
      if (resumed && resumed.fired) {
        ui?.toast?.('Tareth Hald: "' + resumed.line + '"');
      }
    }

    // Delivery to Merren Sedge (-646.7, 1450): 8m destination radius for Tareth, 35m credit radius for player
    const tarethDistMerren = dist2D(tareth.x, tareth.z, MERREN_POS.x, MERREN_POS.z);
    const playerDistMerren = player ? dist2D(player.x, player.z, MERREN_POS.x, MERREN_POS.z) : Infinity;
    if (tarethDistMerren <= ESCORT_DEST_RADIUS && playerDistMerren <= ESCORT_CREDIT_RADIUS && !questEngine.inCombat) {
      completeEscortDelivery();
    }
  }

  function completeEscortDelivery() {
    if (questEngine?.isSouthernRoadCompletedOrMigrated?.()) return;
    tareth.x = WATCHPOST_TARETH_POS.x;
    tareth.z = WATCHPOST_TARETH_POS.z;
    tareth.yaw = -Math.PI / 2;
    tareth.moving = false;
    tareth.kneeling = true;
    tareth.atWatchPost = true;
    tareth.showingChain = !getChainState().chainReceived;
    syncTarethTransform();

    questEngine?.recordTarethDeliveredToMerren?.(rpg);
    questEngine?.emitCue?.('cue_z1_merren_handoff', {
      scene: 'sc_z1_02_tareth_escort',
      nodeId: 'z1_02_arrive_merren',
      actorId: 'merren_sedge',
      x: MERREN_POS.x,
      z: MERREN_POS.z,
    });
    ui?.toast?.("Merren Sedge: \"Tareth! Sit down before you bleed out on the stone. Errant—cut five stalks of Widow's Mint from the north ditch so I can staunch this leg.\"");
    setPhase('watch_post');
    roadStops?.refreshHud?.();
    broadcastState();
  }

  // ---------- Scene 03 Watch-Post Turn-In Dialogue (sc_z1_03_five_sprigs) ----------
  function runFiveSprigsTurnInDialogue(resumeNodeId = null) {
    if (questEngine?.state?.flags?.flag_z1_tareth_went_west) {
      return Promise.resolve({ alreadyCompleted: true });
    }
    if (dialogueOpen || !ui || typeof ui.dialogueGraph !== 'function') {
      const turnRes = questEngine?.recordFiveSprigsTurnIn?.(rpg);
      roadStops?.markMabryRewardsClaimed?.(turnRes);
      questEngine?.recordTarethWentWest?.();
      questEngine?.clearDialogueCursor?.();
      roadStops?.finalizeMabryTurnIn?.();
      tareth.showingChain = false;
      tarethGroup.visible = false;
      setPhase('went_west');
      return Promise.resolve({ fallback: true });
    }

    const nodes = {
      z1_03_turnin_merren: {
        speaker: 'Merren Sedge',
        text: "Good roots. Hold still, Tareth—this bites. Errant, take this wool mantle. Leth Mere mist gets into the bone before noon.",
        next: 'z1_03_turnin_tareth',
        buttonLabel: 'Continue',
      },
      z1_03_turnin_tareth: {
        speaker: 'Tareth Hald',
        text: "Carry this chain to Dessa Orrel in Bellorn. Tell her Voss took the Six—and give her Edren's satchel for the Roll.",
        choices: [
          { id: 'tareth_refuse', label: "Come with me. You can't run on that leg.", next: 'z1_03_tareth_refuse' },
          { id: 'tareth_west', label: "I'll tell Dessa. Where are you going?", next: 'z1_03_tareth_west' },
        ],
      },
      z1_03_tareth_refuse: {
        speaker: 'Tareth Hald',
        text: "I ran once because my uncle threw me off the stones. I'm not sitting behind Bellorn's palisade while Voss marches him off Orlain.",
        next: 'z1_03_tareth_west',
        buttonLabel: 'Continue',
      },
      z1_03_tareth_west: {
        speaker: 'Tareth Hald',
        text: "Soon as Merren knots this, I'm cutting west into Ithval on Voss's track. Tell Dessa—then come find me if you can.",
        buttonLabel: 'Farewell',
      },
    };

    const cursor = questEngine?.state?.activeDialogueCursor;
    const cursorNode = cursor && cursor.scene === 'sc_z1_03_five_sprigs' ? cursor.heldNode : null;
    const requestedStart = resumeNodeId || cursorNode || 'z1_03_turnin_merren';
    const validStart = nodes[requestedStart] ? requestedStart : 'z1_03_turnin_merren';

    dialogueOpen = true;
    let currentNode = validStart;
    return ui.dialogueGraph(nodes, validStart, {
      onEnterNode: (nodeId) => {
        currentNode = nodeId;
        questEngine?.saveDialogueCursor?.({
          scene: 'sc_z1_03_five_sprigs',
          heldNode: nodeId,
          reason: 'turnin_in_progress',
        });
        questEngine?.recordEvent?.('z1:five_sprigs_dialogue_node', { nodeId });
        const ts = questEngine?._ensureTarethState?.() || (questEngine?.state?.tarethState || {});
        if (nodeId === 'z1_03_turnin_merren') {
          tareth.showingChain = !getChainState().chainReceived;
          emitTarethState();
          questEngine?.emitCue?.('cue_z1_merren_bind_wound', {
            scene: 'sc_z1_03_five_sprigs',
            nodeId,
            actorId: 'merren_sedge',
            targetActorId: 'tareth_hald',
          });
        } else if (nodeId === 'z1_03_turnin_tareth') {
          if (!ts.chainTransferred && !questEngine?.state?.flags?.flag_z1_chain_received) {
            const turnRes = questEngine?.recordFiveSprigsTurnIn?.(rpg);
            ts.chainTransferred = true;
            questEngine?.save?.();
            tareth.showingChain = false;
            emitTarethState();
            roadStops?.markMabryRewardsClaimed?.(turnRes);
            questEngine?.emitCue?.('cue_z1_chain_transfer', {
              scene: 'sc_z1_03_five_sprigs',
              nodeId,
              actorId: 'tareth_hald',
              itemId: 'sixfold_ward_chain',
            });
          } else {
            tareth.showingChain = false;
            emitTarethState();
          }
        } else if (nodeId === 'z1_03_tareth_refuse') {
          tareth.showingChain = false;
          emitTarethState();
        } else if (nodeId === 'z1_03_tareth_west') {
          tareth.showingChain = false;
          tareth.facingWest = true;
          tareth.yaw = -Math.PI / 2;
          syncTarethTransform();
          emitTarethState();
          if (!ts.westCueEmitted) {
            ts.westCueEmitted = true;
            questEngine?.save?.();
            questEngine?.emitCue?.('cue_z1_tareth_look_west', {
              scene: 'sc_z1_03_five_sprigs',
              nodeId,
              actorId: 'tareth_hald',
              heading: 'west',
            });
          }
        }
      },
      onChoice: (nodeId, idx, ch) => {
        questEngine?.recordEvent?.('z1:five_sprigs_choice', { nodeId, choiceIndex: idx, choiceId: ch.id });
      },
    }).then((res) => {
      dialogueOpen = false;
      if (res === 'done' && currentNode === 'z1_03_tareth_west') {
        questEngine?.recordTarethWentWest?.();
        questEngine?.clearDialogueCursor?.();
        roadStops?.finalizeMabryTurnIn?.();
        tarethGroup.visible = false;
        tareth.atWatchPost = false;
        setPhase('went_west');
        broadcastState();
      } else {
        const leftNode = (typeof res === 'string' && res.startsWith('left:')) ? res.slice(5) : currentNode;
        questEngine?.saveDialogueCursor?.({
          scene: 'sc_z1_03_five_sprigs',
          heldNode: leftNode,
          reason: 'turnin_interrupted',
        });
        emitTarethState();
      }
      return res;
    });
  }

  // ---------- Multiplayer Social Sync (soc_sr_state) ----------
  function broadcastState(toNr) {
    if (!isNetOnline() || !isAuthority()) return;
    try {
      const recOpen = isRecoveryWindowOpen();
      const msg = {
        k: 'soc_sr_state',
        phase,
        tx: Math.round(tareth.x * 100) / 100,
        tz: Math.round(tareth.z * 100) / 100,
        tyaw: Math.round(tareth.yaw * 1000) / 1000,
        vis: !!tarethGroup.visible,
        recovery: recOpen,
        recoveryEndsAt: recOpen ? recoveryWindowEndsAt : 0,
        recoveryRunId: recOpen ? (recoveryRunId || null) : null,
        kills: houndsKilled.size,
      };
      mp.net.send(3, msg, toNr);
    } catch {}
  }

  if (mp) {
    const prevSocial = mp.socialOut;
    mp.socialOut = (d, nr) => {
      try { if (prevSocial) prevSocial(d, nr); } catch {}
      if (!d || d.k !== 'soc_sr_state' || isAuthority()) return;
      // Returning veterans keep their own completed progression and are never regressed by encounter broadcasts.
      if (questEngine?.state?.flags?.flag_z1_tareth_went_west || questEngine?.isSouthernRoadCompletedOrMigrated?.()) {
        return;
      }
      // A veteran host's personal completion phase must never prematurely advance an eligible newcomer.
      if (d.phase === 'watch_post' || d.phase === 'went_west') {
        return;
      }
      if (typeof d.tx === 'number' && typeof d.tz === 'number') {
        tareth.x = d.tx;
        tareth.z = d.tz;
        if (typeof d.tyaw === 'number') tareth.yaw = d.tyaw;
        tarethGroup.visible = !!d.vis;
        syncTarethTransform();
      }
      if (d.phase && d.phase !== phase) setPhase(d.phase);
      if (d.recovery && typeof d.recoveryEndsAt === 'number' && d.recoveryEndsAt > 0 && isEligibleForHoundsCredit()) {
        const incomingRunId = d.recoveryRunId || 'synced';
        if (recoveryRunId !== incomingRunId || recoveryWindowEndsAt === 0) {
          recoveryRunId = incomingRunId;
          recoveryWindowEndsAt = Math.min(d.recoveryEndsAt, Date.now() + RECOVERY_WINDOW_SEC * 1000);
        } else {
          // Repeated broadcasts must never extend the original recovery deadline.
          recoveryWindowEndsAt = Math.min(recoveryWindowEndsAt, d.recoveryEndsAt);
        }
        recoveryActive = Date.now() <= recoveryWindowEndsAt;
      } else if (!d.recovery) {
        recoveryActive = false;
      }
    };
  }

  // ---------- Tap Interaction on Tareth Hald ----------
  const _proj = new THREE.Vector3();
  function onTap(sx, sy) {
    if (!tarethGroup.visible || dialogueOpen || ui?.dialogueOpen || !player?.alive) return false;
    const isResumingTurnIn =
      phase === 'watch_post' &&
      questEngine?.state?.activeDialogueCursor?.scene === 'sc_z1_03_five_sprigs' &&
      !questEngine?.state?.flags?.flag_z1_tareth_went_west;
    if (phase !== 'recovery_talk' && !isResumingTurnIn) return false;
    if (phase === 'recovery_talk') {
      if (questEngine?.isSouthernRoadCompletedOrMigrated?.()) return false;
      const alreadyCredited = Boolean(questEngine?.state?.flags?.flag_z1_tareth_hounds_slain);
      if (!alreadyCredited && !canClaimHoundsRecovery()) return false;
    }
    if (dist2D(player.x, player.z, tareth.x, tareth.z) > 8.5) return false;
    if (!camera || typeof camera.worldToScreen !== 'function') return false;
    camera.worldToScreen(tareth.x, tareth.y + 1.1, tareth.z, _proj);
    if (!_proj.vis) return false;
    if (Math.hypot(_proj.x - sx, _proj.y - sy) <= 72) {
      if (isResumingTurnIn) runFiveSprigsTurnInDialogue();
      else openPostHoundsDialogue();
      return true;
    }
    return false;
  }

  // ---------- Frame Update ----------
  function update(dt, time) {
    if (!player || !questEngine) return;
    const clampedDt = Math.min(Math.max(dt || 0, 0), 0.25);
    const pSpeed = clampedDt > 0 ? Math.hypot(player.x - lastPlayerX, player.z - lastPlayerZ) / clampedDt : 0;
    lastPlayerX = player.x;
    lastPlayerZ = player.z;

    if (phase === 'idle') {
      if (!questEngine.isSouthernRoadCompletedOrMigrated() && !player.locked && player.alive) {
        const dArrival = dist2D(player.x, player.z, ARRIVAL_POS.x, ARRIVAL_POS.z);
        if (dArrival <= TRIGGER_RADIUS) {
          if (!triggerStartWallMs) triggerStartWallMs = Date.now();
          triggerElapsed += clampedDt;
          const wallElapsed = (Date.now() - triggerStartWallMs) / 1000;
          if (Math.max(triggerElapsed, wallElapsed) >= TRIGGER_DELAY_SEC) {
            spawnHoundsEncounter();
          }
        }
      }
    } else if (phase === 'hounds_active') {
      // Tareth sprints toward an in-range player until within ~4.5m, or holds near the arrival point if player moved away
      const anchorX = isWithinHoundsRecoveryArea() ? player.x : (ARRIVAL_POS.x - 1.2);
      const anchorZ = isWithinHoundsRecoveryArea() ? (player.z - 2.0) : (ARRIVAL_POS.z - 2.0);
      const dx = anchorX - tareth.x, dz = anchorZ - tareth.z;
      const d = Math.hypot(dx, dz);
      if (d > 4.2) {
        const step = Math.min(d - 4.0, 5.2 * clampedDt);
        tareth.x += (dx / d) * step;
        tareth.z += (dz / d) * step;
        tareth.yaw = Math.atan2(dx, dz);
        tareth.moving = true;
      } else {
        tareth.moving = false;
      }
      syncTarethTransform();
    } else if (phase === 'recovery_talk') {
      // Expire the 45s recovery window cleanly for everyone once the deadline passes
      tareth.moving = false;
      if (recoveryActive && Date.now() > recoveryWindowEndsAt) {
        recoveryActive = false;
      }
      syncTarethTransform();
    } else if (phase === 'escorting' || phase === 'fell_cur_ambush') {
      // Escort movement: match player speed (maxSpeedMatch = 1.0), stop if player stops or doubles back south
      const targetX = player.x + 1.5;
      const targetZ = Math.max(MERREN_POS.z + 1.4, player.z + 1.6);
      const dx = targetX - tareth.x;
      const dz = targetZ - tareth.z;
      const d = Math.hypot(dx, dz);
      // Only advance north when player is north of Tareth or within follow band; hold position during combat or when player stops
      const playerMoving = pSpeed > 0.15;
      const shouldFollow = d > 2.2 && (player.z <= tareth.z + 2.5);
      if (shouldFollow && !dialogueOpen && !ui?.dialogueOpen) {
        const matchSpeed = d > 10 ? 6.5 : (playerMoving ? Math.min(6.2, Math.max(3.2, pSpeed)) : 4.2);
        const step = Math.min(d - 1.8, matchSpeed * clampedDt);
        if (step > 0) {
          tareth.x += (dx / d) * step;
          tareth.z += (dz / d) * step;
          tareth.yaw = Math.atan2(dx, dz);
          tareth.moving = true;
        } else {
          tareth.moving = false;
        }
      } else {
        tareth.moving = false;
      }
      // Persist escort checkpoint monotonically northward
      const ts = questEngine.state.tarethState;
      if (ts && typeof tareth.z === 'number' && (!ts.checkpointZ || tareth.z < ts.checkpointZ - 5)) {
        ts.checkpointZ = Math.round(tareth.z * 10) / 10;
        questEngine.save();
      }
      syncTarethTransform();
      checkEscortMilestones();
    }

    netSyncT += clampedDt;
    if (netSyncT >= 0.5) {
      netSyncT = 0;
      broadcastState();
    }
  }

  // Initialize from persisted save immediately
  restoreFromSave();

  const api = {
    update,
    onTap,
    openPostHoundsDialogue,
    runFiveSprigsTurnInDialogue,
    spawnHoundsEncounter,
    spawnFellCurEncounter,
    completeEscortDelivery,
    cleanupEncounterActors,
    restoreFromSave,
    getPhase: () => phase,
    getState: () => ({ phase, ...getChainState(), tareth: getTarethState() }),
    getChainState,
    getRecoveryActive: () => isRecoveryWindowOpen(),
    actors: {
      tareth: {
        id: 'tareth_hald',
        group: tarethGroup,
        getState: getTarethState,
        setVisual(threeObject) {
          if (customVisual) tarethGroup.remove(customVisual);
          customVisual = threeObject || null;
          placeholderGroup.visible = !customVisual;
          if (customVisual) tarethGroup.add(customVisual);
          emitTarethState();
        },
      },
      merren: {
        id: 'merren_sedge',
        group: roadStops?.groups?.mabry || null,
        pos: { ...MERREN_POS },
      },
      encounters: {
        getActiveActors: getActiveEncounterActors,
      },
    },
    constants: {
      ARRIVAL_POS,
      MERREN_POS,
      ESCORT_REF_Z,
      TRIGGER_DELAY_SEC,
      TRIGGER_RADIUS,
      HOUNDS_CREDIT_RADIUS,
      RECOVERY_WINDOW_SEC,
      ESCORT_DEST_RADIUS,
      ESCORT_CREDIT_RADIUS,
      FELL_CUR_TRIGGER_Z,
      SATCHEL_REMARK_DIST,
      WHOLE_LINE_DIST,
    },
  };
  return api;
}
