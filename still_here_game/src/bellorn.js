// Phase 4.4 · Bellorn Runtime Controller (Scenes 04-05, 10-12)
// Non-visual gameplay controller: Road into Bellorn (Tovin & Dessa), Three Days of Iron
// (market_factor stall phasing & cues), The Vigil Glass (Maren Vale & Chapel of First Answer),
// and Warden of the Sluice (Hessa Dorn & shared Berric Pell encounter sync).
// Zero visual changes: Astra owns visible actors, props, lighting, CSS and portrait framing.

import * as THREE from 'three';
import { bus } from './events.js';

export const BELLORN_ANCHORS = {
  tovin: { x: -653.3, z: 1310, yaw: 0 },
  dessa: { x: -650.41, z: 1175.07, yaw: 0 },
  stall: {
    counter: { x: -652.39, z: 1185.47, yaw: 1.42, radius: 5.5 },
    nelyraPrimary: { x: -652.39, z: 1185.47, yaw: 1.42 },
    brynnaBeside: { x: -652.69, z: 1184.57, yaw: 1.42 },
    brynnaPrimary: { x: -652.39, z: 1185.47, yaw: 1.42 },
    saltLock: { x: -653.15, z: 1185.85, yaw: 1.42 },
    vigilLamp: { x: -651.95, z: 1185.15, yaw: 1.42 },
  },
  ordBraziers: [
    { idx: 0, x: -880, z: 1320, label: 'Sealed Warming-Brazier' },
    { idx: 1, x: -874, z: 1326, label: 'Sealed Warming-Brazier' },
  ],
  maren: { x: -652.7, z: 1164.6, yaw: -1.43 },
  briarChest: { x: -260, z: 820, radius: 6.0, label: 'Briar Hill Raid Chest' },
  chapel: { x: -290, z: 1145, radius: 7.0, label: 'Chapel of First Answer' },
  hessa: { x: -398, z: 1302, yaw: 0.72 },
  eddaLetters: { x: -255, z: 1405, radius: 6.0, label: 'Edda Pell’s Letters (Dry-Shed)' },
  sluiceBrazier: { x: -234, z: 1412, radius: 6.0, label: 'Sluicegate Brazier' },
  berric: { x: -230, z: 1418, creditRadius: 55 },
};

const MERCY_STAGGER_SEC = 10;

export function createBellorn({
  gfx = null,
  level = null,
  player = null,
  ui = null,
  camera = null,
  rpg = null,
  questEngine = null,
  owCombat = null,
  roadStops = null,
  storyVein = null,
  corrickFill = null,
  berricBoss = null,
  mp = null,
} = {}) {
  const gy = (x, z) => (level && typeof level.terrainY === 'function' ? level.terrainY(x, z) : 0);
  const dist2D = (ax, az, bx, bz) => Math.hypot((ax || 0) - (bx || 0), (az || 0) - (bz || 0));

  // Real Net.online boolean getter contract (never call mp.net.online as a function!)
  const isNetOnline = () => Boolean(mp && mp.net && mp.net.online);
  const isAuthority = () => !isNetOnline() || Boolean(mp && mp.authority);
  const myActorId = () => {
    if (mp && mp.net && typeof mp.net.myNr === 'number' && mp.net.myNr > 0) return 'nr:' + mp.net.myNr;
    if (mp && typeof mp.myNr === 'number' && mp.myNr > 0) return 'nr:' + mp.myNr;
    return 'local';
  };

  let dialogueOpen = false;
  let brynnaEnteredInScene = false;
  let nelyraGripping = false;

  // ---------- Actor Handles (Three Days of Iron stall · Astra First Handoff contract) ----------
  const nelyraGroup = corrickFill?.getNpcGroup?.('market_factor') || new THREE.Group();
  let nelyraCustomVisual = null;

  const brynnaGroup = new THREE.Group();
  brynnaGroup.name = 'bellorn_actor_brynna';
  brynnaGroup.visible = false;
  let brynnaCustomVisual = null;
  if (gfx && gfx.scene) {
    gfx.scene.add(brynnaGroup);
  }

  function computeStallState() {
    const f = questEngine?.state?.flags || {};
    const braziersCollected = questEngine?.getWarmingBrazierCount?.() || 0;
    const quiet = Boolean(f.flag_z1_nelyra_quiet_handoff);
    const dessaTold = Boolean(f.flag_z1_nelyra_dessa_told);
    const saltLock = Boolean(f.flag_z1_brynna_salt_lock);
    const ledgerDone = Boolean(f.flag_z1_brynna_ledger_done);
    const keysPassed = Boolean(f.flag_z1_nelyra_keys_passed);
    const quietMorning = Boolean(f.flag_quiet_morning);

    let path = 'none';
    let beat = 0;
    let stallState = 'default';

    if (quietMorning) {
      path = quiet ? 'quiet' : (dessaTold ? 'dessa_tonight' : 'none');
      beat = 3;
      stallState = 'post_z12_quiet_morning';
    } else if (dessaTold) {
      path = 'dessa_tonight';
      beat = 1;
      stallState = 'dessa_tonight_keys_passed';
    } else if (quiet) {
      path = 'quiet';
      if (keysPassed) {
        beat = 3;
        stallState = 'quiet_beat_3_keys_passed';
      } else if (ledgerDone) {
        beat = 2;
        stallState = 'quiet_beat_2_ledger';
      } else {
        beat = 1;
        stallState = 'quiet_beat_1_salt_lock';
      }
    } else if (f.flag_z1_nelyra_braziers_active || braziersCollected > 0) {
      stallState = 'braziers_active';
    }

    const nelyraVisible = !keysPassed && !quietMorning;
    const brynnaVisible = quietMorning || keysPassed || quiet || brynnaEnteredInScene;
    const vigilLampLit = keysPassed && !quietMorning;
    const memorialStoneVisible = quietMorning;
    const activeSpeakerName = (keysPassed || quietMorning) ? 'Brynna' : 'Nelyra';

    return {
      stallState,
      activeVendorId: 'market_factor',
      activeSpeakerName,
      shopOpen: true,
      stock: ['broth', 'salve'],
      path,
      beat,
      braziersCollected,
      nelyraVisible,
      brynnaVisible,
      vigilLampLit,
      memorialStoneVisible,
      handoffReplayedOnReload: false,
      flags: {
        flag_z1_nelyra_braziers_active: Boolean(f.flag_z1_nelyra_braziers_active),
        flag_z1_nelyra_secret_known: Boolean(f.flag_z1_nelyra_secret_known),
        flag_z1_nelyra_quiet_handoff: quiet,
        flag_z1_nelyra_dessa_told: dessaTold,
        flag_z1_brynna_salt_lock: saltLock,
        flag_z1_brynna_ledger_done: ledgerDone,
        flag_z1_nelyra_keys_passed: keysPassed,
        flag_z1_three_days_done: Boolean(f.flag_z1_three_days_done),
        flag_cav1_dunwold_clue: Boolean(f.flag_cav1_dunwold_clue),
        flag_z1_voss_defeated: Boolean(f.flag_z1_voss_defeated),
        flag_quiet_morning: quietMorning,
      },
    };
  }

  function syncStallActors(reason = 'sync', restored = false) {
    const st = computeStallState();
    const bAnchor = (st.flags.flag_z1_nelyra_keys_passed || st.flags.flag_quiet_morning)
      ? BELLORN_ANCHORS.stall.brynnaPrimary
      : BELLORN_ANCHORS.stall.brynnaBeside;
    if (nelyraGroup) {
      nelyraGroup.visible = st.nelyraVisible;
    }
    brynnaGroup.visible = st.brynnaVisible;
    brynnaGroup.position.set(bAnchor.x, gy(bAnchor.x, bAnchor.z), bAnchor.z);
    brynnaGroup.rotation.y = bAnchor.yaw;
    try {
      bus.emit('bellorn:stallState', { ...st, restored: Boolean(restored), reason });
    } catch {}
    return st;
  }

  function getNelyraState() {
    const st = computeStallState();
    const a = BELLORN_ANCHORS.stall.nelyraPrimary;
    return {
      visible: st.nelyraVisible,
      atCounter: st.nelyraVisible,
      grippingCounter: nelyraGripping,
      keysPassed: st.flags.flag_z1_nelyra_keys_passed,
      path: st.path,
      beat: st.beat,
      x: a.x,
      y: gy(a.x, a.z),
      z: a.z,
      yaw: a.yaw,
    };
  }

  function getBrynnaState() {
    const st = computeStallState();
    const tending = st.flags.flag_z1_nelyra_keys_passed || st.flags.flag_quiet_morning;
    const a = tending ? BELLORN_ANCHORS.stall.brynnaPrimary : BELLORN_ANCHORS.stall.brynnaBeside;
    return {
      visible: st.brynnaVisible,
      enteredCounter: st.brynnaVisible,
      tendingCounter: tending,
      atSaltLock: st.stallState === 'quiet_beat_1_salt_lock',
      atLedger: st.stallState === 'quiet_beat_2_ledger',
      holdingKeys: tending,
      path: st.path,
      beat: st.beat,
      x: a.x,
      y: gy(a.x, a.z),
      z: a.z,
      yaw: a.yaw,
    };
  }

  function cleanupStall(reason = 'manual') {
    brynnaEnteredInScene = false;
    nelyraGripping = false;
    syncStallActors('cleanup:' + reason, false);
    try {
      bus.emit('bellorn:stallCleanup', { reason, actors: ['market_factor', 'npc_brynna'] });
    } catch {}
  }

  function onStallStateChange(fn) {
    if (typeof fn !== 'function') return () => {};
    bus.on('bellorn:stallState', fn);
    return () => { try { bus.off?.('bellorn:stallState', fn); } catch {} };
  }

  // ---------- Dialogue Helper (Cursor-persisting wrapper around ui.dialogueGraph) ----------
  function saveCursor(scene, nodeId, extra = {}) {
    if (!questEngine?.state) return;
    questEngine.state.activeDialogueCursor = { scene, nodeId, ...extra, at: Date.now() };
    questEngine.save();
  }
  function clearCursor(scene) {
    if (!questEngine?.state?.activeDialogueCursor) return;
    if (!scene || questEngine.state.activeDialogueCursor.scene === scene) {
      questEngine.state.activeDialogueCursor = null;
      questEngine.save();
    }
  }
  function getResumeNode(scene, allowedNodes) {
    const cur = questEngine?.state?.activeDialogueCursor;
    if (cur && cur.scene === scene && allowedNodes.includes(cur.nodeId)) {
      return cur.nodeId;
    }
    return null;
  }

  async function runGraph(scene, nodes, startId) {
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

  // ============================================================================
  // 1. ROAD INTO BELLORN — TOVIN RILL (sc_z1_04_tovin_rill) & DESSA ORREL (sc_z1_05_dessa_orrel)
  // ============================================================================
  function getOptionalSpoolsCount() {
    const rs = roadStops?.state?.();
    if (!rs || !Array.isArray(rs.spool)) return 0;
    // spool[0] is the lead wire (z: 1304); spool[1..3] are the 3 optional spare spools
    return (rs.spool[1] ? 1 : 0) + (rs.spool[2] ? 1 : 0) + (rs.spool[3] ? 1 : 0);
  }

  function hasWireTrackFound() {
    const rs = roadStops?.state?.();
    return Boolean(questEngine?.state?.flags?.flag_z1_wire_track_found || rs?.wireTrack || rs?.spool?.[0]);
  }

  async function runTovinWireDiscover() {
    const res = questEngine?.recordWireTrackFound?.();
    if (!ui || typeof ui.dialogueGraph !== 'function') return res;
    await runGraph('sc_z1_04_tovin_rill', {
      z1_04_wire_discover: {
        speaker: 'Narrator',
        text: 'You haul the Vereu wire taut out of the mud. Beneath it: iron-shod boot prints and six pairs of bare bone heels cutting west.',
        choices: [{ label: 'Continue', next: null }],
      },
    }, 'z1_04_wire_discover');
    return res;
  }

  async function runTovinDialogue() {
    const rs = roadStops?.state?.() || {};
    const qDone = questEngine?.state?.quests?.['q_z1_four_turns_of_wire']?.status === 'completed' || rs.rusk === 'done';
    const fiveSprigsDone = questEngine?.state?.quests?.['q_z1_five_sprigs']?.status === 'completed' || rs.mabry === 'done';
    const race = player?.race || questEngine?.state?.race || 'human';
    const optCount = getOptionalSpoolsCount();

    if (!fiveSprigsDone && !qDone) {
      return runGraph('sc_z1_04_tovin_rill', {
        z1_04_prereq: {
          speaker: 'Tovin Rill · Salvager & Trader',
          text: 'Finish up with Merren at the south ditch first, Errant. My cart is open if you need hide or broth.',
          choices: [
            { label: 'Browse Cart', next: null, onSelect: () => roadStops?.open?.('shop') },
            { label: 'Leave', next: null },
          ],
        },
      }, 'z1_04_prereq');
    }

    if (qDone) {
      // Allow late optional 3-spool discount unlock without re-awarding quest reward
      if (optCount >= 3 && !questEngine?.state?.flags?.flag_z1_tovin_discount) {
        questEngine?.recordTovinOptionalDiscount?.();
        roadStops?.applyTovinDiscount?.();
        return runGraph('sc_z1_04_tovin_rill', {
          z1_04_turnin_bonus: {
            speaker: 'Tovin Rill · Salvager & Trader',
            text: 'And you hauled all three spare spools back unbent? Ten percent off my cart from here on.',
            choices: [
              { label: 'Browse Cart', next: null, onSelect: () => roadStops?.open?.('shop') },
              { label: 'Leave', next: null },
            ],
          },
        }, 'z1_04_turnin_bonus');
      }
      const hasDiscount = Boolean(questEngine?.state?.flags?.flag_z1_tovin_discount || rs.discount);
      return runGraph('sc_z1_04_tovin_rill', {
        z1_04_done: {
          speaker: 'Tovin Rill · Salvager & Trader',
          text: 'Keep the straps tight. Mud takes anything you drop.' + (hasDiscount ? ' Your cut still stands—ten off the hundred, as promised.' : ''),
          choices: [
            { label: 'Browse Cart', next: null, onSelect: () => roadStops?.open?.('shop') },
            { label: 'Leave', next: null },
          ],
        },
      }, 'z1_04_done');
    }

    // Turn-in ready (lead wire pulled taut)
    if (hasWireTrackFound()) {
      const nodes = {
        z1_04_turnin: {
          speaker: 'Tovin Rill · Salvager & Trader',
          text: 'Cutting west toward Ithval, just like I saw. Wrap your wrists tight, Errant. Whatever drives them knows the road.',
          onEnter: () => saveCursor('sc_z1_04_tovin_rill', 'z1_04_turnin'),
          choices: [
            {
              label: optCount >= 3 ? 'Continue' : 'Take Wrist Wraps',
              next: optCount >= 3 ? 'z1_04_turnin_bonus' : null,
              onSelect: () => {
                const res = questEngine?.recordTovinTurnIn?.(rpg, optCount);
                roadStops?.finalizeRuskTurnIn?.(optCount);
                if (optCount < 3) clearCursor('sc_z1_04_tovin_rill');
                if (res?.reward?.claimed && ui?.toast) {
                  ui.toast('Four Turns of Wire complete · +105 XP · +60c · Tovin’s Wrist Wraps');
                }
              },
            },
          ],
        },
        z1_04_turnin_bonus: {
          speaker: 'Tovin Rill · Salvager & Trader',
          text: 'And you hauled all three spare spools back unbent? Ten percent off my cart from here on.',
          onEnter: () => saveCursor('sc_z1_04_tovin_rill', 'z1_04_turnin_bonus'),
          choices: [
            {
              label: 'Browse Cart',
              next: null,
              onSelect: () => {
                questEngine?.recordTovinOptionalDiscount?.();
                roadStops?.applyTovinDiscount?.();
                clearCursor('sc_z1_04_tovin_rill');
                roadStops?.open?.('shop');
              },
            },
            {
              label: 'Leave',
              next: null,
              onSelect: () => {
                questEngine?.recordTovinOptionalDiscount?.();
                roadStops?.applyTovinDiscount?.();
                clearCursor('sc_z1_04_tovin_rill');
              },
            },
          ],
        },
      };
      const startId = getResumeNode('sc_z1_04_tovin_rill', ['z1_04_turnin', 'z1_04_turnin_bonus']) || 'z1_04_turnin';
      return runGraph('sc_z1_04_tovin_rill', nodes, startId);
    }

    // Active reminder
    if (rs.rusk === 'active') {
      return runGraph('sc_z1_04_tovin_rill', {
        z1_04_remind: {
          speaker: 'Tovin Rill · Salvager & Trader',
          text: `Pull the lead Vereu wire taut in the ditch north of here—it caught their tracks. Optional spare spools recovered: ${optCount}/3.`,
          choices: [
            { label: 'Browse Cart', next: null, onSelect: () => roadStops?.open?.('shop') },
            { label: 'Leave', next: null },
          ],
        },
      }, 'z1_04_remind');
    }

    // Fresh offer (CON-12 canon text, no "crowned figure")
    const raceLine = race === 'eryndor'
      ? 'Aeloryn stars south of the trestle. My copper spends the same if steel stays off my cart.'
      : 'No Brazen brass on your collar—good. Plain folk pay fair weight.';
    const offerNodes = {
      z1_04_offer: {
        speaker: 'Tovin Rill · Salvager & Trader',
        text: "My axle snapped two hundred paces north and spilled Vereu wire into the mud. I wasn't drunk, Errant. I was running. " + raceLine,
        onEnter: () => saveCursor('sc_z1_04_tovin_rill', 'z1_04_offer'),
        choices: [
          { label: 'What were you running from?', next: 'z1_04_voss_sighting' },
          { label: 'Browse Cart', next: null, onSelect: () => { clearCursor('sc_z1_04_tovin_rill'); roadStops?.open?.('shop'); } },
        ],
      },
      z1_04_voss_sighting: {
        speaker: 'Tovin Rill · Salvager & Trader',
        text: 'An overseer in Brazen grey passed before dawn—brass whistle, six tall dead marching in step, iron through their ribs.',
        onEnter: () => saveCursor('sc_z1_04_tovin_rill', 'z1_04_voss_sighting'),
        choices: [{ label: 'Continue', next: 'z1_04_wire_deal' }],
      },
      z1_04_wire_deal: {
        speaker: 'Tovin Rill · Salvager & Trader',
        text: "Pull the lead wire taut in the ditch—it caught their tracks. Haul back the other three spools too and I'll cut my cart prices.",
        onEnter: () => saveCursor('sc_z1_04_tovin_rill', 'z1_04_wire_deal'),
        choices: [
          {
            label: 'Accept Quest',
            next: null,
            onSelect: () => {
              roadStops?.acceptRusk?.();
              if (questEngine?.state) {
                questEngine.state.quests['q_z1_four_turns_of_wire'] = { status: 'active', stepIndex: 0, stepId: 'step_1_spools' };
                questEngine.save();
              }
              clearCursor('sc_z1_04_tovin_rill');
            },
          },
          { label: 'Leave', next: null, onSelect: () => clearCursor('sc_z1_04_tovin_rill') },
        ],
      },
    };
    const startId = getResumeNode('sc_z1_04_tovin_rill', ['z1_04_offer', 'z1_04_voss_sighting', 'z1_04_wire_deal']) || 'z1_04_offer';
    return runGraph('sc_z1_04_tovin_rill', offerNodes, startId);
  }

  let dessaChapelHandler = null;
  async function runDessaDialogue() {
    const wireDone = questEngine?.state?.quests?.['q_z1_four_turns_of_wire']?.status === 'completed' || roadStops?.state?.()?.rusk === 'done';
    const dessaDone = questEngine?.state?.quests?.['q_z1_six_went_down']?.status === 'completed' || storyVein?.state?.()?.nesta === 'done';
    const race = player?.race || questEngine?.state?.race || 'human';

    if (!wireDone && !dessaDone) {
      return runGraph('sc_z1_05_dessa_orrel', {
        z1_05_early: {
          speaker: 'Dessa Orrel · Bellorn Factor',
          text: 'Talk to Merren at the south ditch and Tovin by his cart first. Bellorn has enough ghosts without half-rumors.',
          choices: [{ label: 'Leave', next: null }],
        },
      }, 'z1_05_early');
    }

    if (dessaDone) {
      const f = questEngine?.state?.flags || {};
      if (typeof dessaChapelHandler === 'function' && f.flag_z1_voss_defeated && f.flag_z1_tareth_freed && f.flag_z1_tareth_sworn_chronicler) {
        return dessaChapelHandler();
      }
      return runGraph('sc_z1_05_dessa_orrel', {
        z1_05_done: {
          speaker: 'Dessa Orrel · Bellorn Factor',
          text: 'Check the workings beneath Dunwold Deep first—scouts found fresh iron scrapes underground. Trace our dead, then bring Tareth home.',
          choices: [{ label: 'Leave', next: null }],
        },
      }, 'z1_05_done');
    }

    const raceLine = race === 'eryndor'
      ? "You carried an Orlain oath-chain and a human farmer's satchel all the way to my stall. Whatever the old border tales say about us, you've earned a place on Bellorn's Roll."
      : "Half this town shares blood with the Six—Linn Ord, Osgar Senn, Ral Kest, Hessa Dorn, Garran Rook. Don't tell them their kin are walking in iron until we know where Voss drove them.";

    const nodes = {
      z1_05_offer: {
        speaker: 'Dessa Orrel · Bellorn Factor',
        text: 'Set that chain on the ledger, Errant. Slowly.',
        onEnter: () => {
          saveCursor('sc_z1_05_dessa_orrel', 'z1_05_offer');
          questEngine?.emitCue?.('cue_z1_dessa_inspect_chain', { scene: 'sc_z1_05_dessa_orrel', nodeId: 'z1_05_offer', actorId: 'dessa_orrel' });
        },
        choices: [{ label: 'Set the chain and satchel down', next: 'z1_05_satchel' }],
      },
      z1_05_satchel: {
        speaker: 'Dessa Orrel · Bellorn Factor',
        text: "Six rings. Commander Vaelor Ord's shackle. And... Edren Aulder's oak mark on that satchel. I wrote Lyra's name in charcoal three winters ago because I couldn't bear to ink it. Now I have to ink seven. " + raceLine,
        onEnter: () => saveCursor('sc_z1_05_dessa_orrel', 'z1_05_satchel'),
        choices: [
          { label: 'Tareth Hald went west into Ithval after Voss.', next: 'z1_05_tareth_missing' },
          { label: 'Why would Voss steal fresh dead instead of old bones from the pass?', next: 'z1_05_fresh_dead' },
        ],
      },
      z1_05_fresh_dead: {
        speaker: 'Dessa Orrel · Bellorn Factor',
        text: "Old bones in the Waiting forget their own names. Whoever Voss serves isn't scavenging—he's harvesting dead whose names are still spoken.",
        onEnter: () => saveCursor('sc_z1_05_dessa_orrel', 'z1_05_fresh_dead'),
        choices: [{ label: 'Continue', next: 'z1_05_tareth_missing' }],
      },
      z1_05_tareth_missing: {
        speaker: 'Dessa Orrel · Bellorn Factor',
        text: "Tareth never reached the west gate. If he limped into Ithval alone, Voss's hounds already have him.",
        onEnter: () => saveCursor('sc_z1_05_dessa_orrel', 'z1_05_tareth_missing'),
        choices: [{ label: 'Continue', next: 'z1_05_dunwold' }],
      },
      z1_05_dunwold: {
        speaker: 'Dessa Orrel · Bellorn Factor',
        text: 'Check the workings beneath Dunwold Deep first—scouts found fresh iron scrapes underground. Trace our dead, then bring Tareth home.',
        onEnter: () => saveCursor('sc_z1_05_dessa_orrel', 'z1_05_dunwold'),
        choices: [
          {
            label: 'Take the Lead',
            next: null,
            onSelect: () => {
              const res = questEngine?.recordDessaTurnIn?.(rpg);
              storyVein?.finalizeNestaTurnIn?.();
              clearCursor('sc_z1_05_dessa_orrel');
              if (res?.reward?.claimed && ui?.toast) {
                ui.toast('Six Went Down complete · +175 XP · +150c · +100 Orlain Vigil');
              }
            },
          },
        ],
      },
    };
    const startId = getResumeNode('sc_z1_05_dessa_orrel', ['z1_05_offer', 'z1_05_satchel', 'z1_05_fresh_dead', 'z1_05_tareth_missing', 'z1_05_dunwold']) || 'z1_05_offer';
    return runGraph('sc_z1_05_dessa_orrel', nodes, startId);
  }

  // ============================================================================
  // 2. THREE DAYS OF IRON — market_factor (Nelyra & Brynna)
  // ============================================================================
  function collectWarmingBrazier(idx) {
    const res = questEngine?.recordWarmingBrazierCollected?.(idx);
    if (res?.collected && ui?.toast) {
      ui.toast(`Sealed Warming-Brazier ${res.count}/2`);
    }
    syncStallActors('brazier_collected', false);
    return res;
  }

  async function runThreeDaysDialogue() {
    const st = computeStallState();
    const sixDone = questEngine?.state?.quests?.['q_z1_six_went_down']?.status === 'completed';
    const race = player?.race || questEngine?.state?.race || 'human';

    // Advance quiet beats if future flags are present (e.g., fixture-driven or later story)
    if (st.path === 'quiet' && !st.flags.flag_z1_nelyra_keys_passed) {
      const adv = questEngine?.advanceNelyraQuietBeats?.({ emitCues: false });
      const after = computeStallState();
      if (adv?.passedKeysNow || (after.flags.flag_z1_brynna_ledger_done && after.flags.flag_z1_voss_defeated && !st.flags.flag_z1_nelyra_keys_passed)) {
        return runGraph('sc_z1_11_three_days_of_iron', {
          z1_11_dirge: {
            speaker: 'Nelyra · Bellorn Quartermaster',
            text: "Take the keys, Brynna. 'Bind the wrist and bar the door, keep the iron out of sight.' Everything else is bookkeeping.",
            onEnter: () => {
              questEngine?.emitCue?.('cue_z1_vigil_lamp_lit', {
                scene: 'sc_z1_11_three_days_of_iron', nodeId: 'z1_11_dirge',
                actorId: 'npc_brynna', anchor: 'vigilLamp', x: -651.95, z: 1185.15, path: 'quiet', keysPassed: true,
              });
              syncStallActors('quiet_beat_3_keys_passed', false);
            },
            choices: [
              { label: 'Trade', next: null, onSelect: () => corrickFill?.openShop?.('market_factor') },
              { label: 'Leave', next: null },
            ],
          },
        }, 'z1_11_dirge');
      }
      if (adv?.progressed && after.flags.flag_z1_brynna_ledger_done) {
        syncStallActors('quiet_beat_2_ledger', false);
        return runGraph('sc_z1_11_three_days_of_iron', {
          z1_11_quiet_ledger: {
            speaker: 'Brynna · Bellorn Quartermaster',
            text: "Barley count's balanced, Nel. Even the widow's tally on the south row. Your hands can rest now.",
            choices: [
              { label: 'Trade', next: null, onSelect: () => corrickFill?.openShop?.('market_factor') },
              { label: 'Leave', next: null },
            ],
          },
        }, 'z1_11_quiet_ledger');
      }
    }

    // Already completed or path chosen
    if (st.flags.flag_z1_nelyra_keys_passed || st.flags.flag_quiet_morning) {
      return runGraph('sc_z1_11_three_days_of_iron', {
        z1_11_brynna_counter: {
          speaker: 'Brynna · Bellorn Quartermaster',
          text: st.flags.flag_quiet_morning
            ? 'Rations are dry and the salt-barrels are tallied. Nel taught me every latch before she went.'
            : 'The counter stays open, Errant. Same stock, same measure—just my hand on the keys now.',
          choices: [
            { label: 'Trade', next: null, onSelect: () => corrickFill?.openShop?.('market_factor') },
            { label: 'Leave', next: null },
          ],
        },
      }, 'z1_11_brynna_counter');
    }

    if (st.path === 'quiet') {
      const text = st.beat >= 2
        ? "Barley count's balanced, Nel. Even the widow's tally on the south row. Your hands can rest now."
        : 'Start with the salt-lock, Nel. Every latch, every widow’s mark—I won’t drop a single measure.';
      return runGraph('sc_z1_11_three_days_of_iron', {
        z1_11_quiet_progress: {
          speaker: 'Brynna · Bellorn Quartermaster',
          text,
          choices: [
            { label: 'Trade', next: null, onSelect: () => corrickFill?.openShop?.('market_factor') },
            { label: 'Leave', next: null },
          ],
        },
      }, 'z1_11_quiet_progress');
    }

    // Before Six Went Down (or skipped story): shop is always open!
    if (!sixDone) {
      return runGraph('sc_z1_11_three_days_of_iron', {
        z1_11_shop_only: {
          speaker: 'Nelyra · Bellorn Quartermaster',
          text: 'Take what rations you need for the road. My hands are stiff from the frost—pack them tight before the cold gets in.',
          choices: [
            { label: 'Trade', next: null, onSelect: () => corrickFill?.openShop?.('market_factor') },
            { label: 'Leave', next: null },
          ],
        },
      }, 'z1_11_shop_only');
    }

    // Quest active, braziers < 2
    const q = questEngine?.state?.quests?.['q_z1_three_days_of_iron'];
    if (q && q.status === 'active' && st.braziersCollected < 2) {
      return runGraph('sc_z1_11_three_days_of_iron', {
        z1_11_remind: {
          speaker: 'Nelyra · Bellorn Quartermaster',
          text: `Two sealed warming-braziers up by Ord Circle (${st.braziersCollected}/2). Take whatever rations you need while you're here.`,
          choices: [
            { label: 'Trade', next: null, onSelect: () => corrickFill?.openShop?.('market_factor') },
            { label: 'Leave', next: null },
          ],
        },
      }, 'z1_11_remind');
    }

    // Quest active & 2/2 braziers collected -> Full reveal & irreversible choice with exact 5 cues!
    if (q && q.status === 'active' && st.braziersCollected >= 2) {
      const confessRace = race === 'eryndor'
        ? "Your folk lay their dead under clear stars, don't they? I'll settle for a stone vault and Brynna's voice on the other side of the door."
        : "You've sat beside a family bier. You know how fast the knees go once the cold settles in.";

      const revealNodes = {
        z1_11_reveal: {
          speaker: 'Nelyra · Bellorn Quartermaster',
          text: "Set them down—no, close to the iron—ah. Don't look at my wrists.",
          onEnter: () => {
            saveCursor('sc_z1_11_three_days_of_iron', 'z1_11_reveal');
            nelyraGripping = true;
            questEngine?.emitCue?.('cue_z1_nelyra_grip_counter', {
              scene: 'sc_z1_11_three_days_of_iron', nodeId: 'z1_11_reveal',
              actorId: 'market_factor', anchor: 'counter', x: -652.39, z: 1185.47,
            });
            syncStallActors('cue_grip', false);
          },
          choices: [
            { label: "That's shroud-linen under your sleeves, Nelyra. When did it happen?", next: 'z1_11_reveal_linen' },
            { label: "Your hands aren't stiff from the frost. Your heart stopped.", next: 'z1_11_reveal_heart' },
          ],
        },
        z1_11_reveal_linen: {
          speaker: 'Nelyra · Bellorn Quartermaster',
          text: "Clean linen, double-knotted. I wasn't going to leave the salt-bins open to thieves.",
          onEnter: () => saveCursor('sc_z1_11_three_days_of_iron', 'z1_11_reveal_linen'),
          choices: [{ label: 'Continue', next: 'z1_11_confess' }],
        },
        z1_11_reveal_heart: {
          speaker: 'Nelyra · Bellorn Quartermaster',
          text: 'Sharp eyes on an Errant. Keep your voice below the rafters.',
          onEnter: () => saveCursor('sc_z1_11_three_days_of_iron', 'z1_11_reveal_heart'),
          choices: [{ label: 'Continue', next: 'z1_11_confess' }],
        },
        z1_11_confess: {
          speaker: 'Nelyra · Bellorn Quartermaster',
          text: "Don't make a sound. Brynna's just behind the grain-sacks. Three days ago, during the frost, I sat down to tally the salt-barrels and my heart simply stopped. " + confessRace,
          onEnter: () => {
            saveCursor('sc_z1_11_three_days_of_iron', 'z1_11_confess');
            questEngine?.setFlag?.('flag_z1_nelyra_secret_known', true);
          },
          choices: [{ label: 'Continue', next: 'z1_11_pain' }],
        },
        z1_11_pain: {
          speaker: 'Nelyra · Bellorn Quartermaster',
          text: 'Feels like gravel in every joint. Three days left in these knees, Errant. Help me pass Brynna the keys before the bier.',
          onEnter: () => {
            saveCursor('sc_z1_11_three_days_of_iron', 'z1_11_pain');
            brynnaEnteredInScene = true;
            questEngine?.emitCue?.('cue_z1_brynna_enter_counter', {
              scene: 'sc_z1_11_three_days_of_iron', nodeId: 'z1_11_pain',
              actorId: 'npc_brynna', anchor: 'brynnaBeside', x: -652.69, z: 1184.57,
            });
            syncStallActors('cue_brynna_enter', false);
          },
          choices: [{ label: 'Continue', next: 'z1_11_brynna_sees' }],
        },
        z1_11_brynna_sees: {
          speaker: 'Brynna',
          text: 'Nel... you wrapped them in shroud-linen. Your breath stopped fogging two mornings ago. I told myself the coals were warm.',
          onEnter: () => {
            saveCursor('sc_z1_11_three_days_of_iron', 'z1_11_brynna_sees');
            questEngine?.emitCue?.('cue_z1_brynna_pause_breath', {
              scene: 'sc_z1_11_three_days_of_iron', nodeId: 'z1_11_brynna_sees',
              actorId: 'npc_brynna', targetActorId: 'market_factor',
            });
          },
          choices: [{ label: 'Continue', next: 'z1_11_keys' }],
        },
        z1_11_keys: {
          speaker: 'Nelyra · Bellorn Quartermaster',
          text: "Set the inkwell down, Brynna. You don't need to be brave for me today. You just need to learn where the salt-lock sticks.",
          onEnter: () => saveCursor('sc_z1_11_three_days_of_iron', 'z1_11_keys'),
          choices: [
            {
              label: "Three days, Nelyra. I'll help you finish the ledgers and walk Brynna through every lock.",
              next: 'z1_11_quiet',
              onSelect: () => {
                nelyraGripping = false;
                const res = questEngine?.chooseNelyraPath?.('quiet', rpg);
                syncStallActors('choice_quiet', false);
                if (res?.reward?.claimed && ui?.toast) {
                  ui.toast('Three Days of Iron · +220 XP · +180c · 3x Salted Rations · +150 Orlain Vigil');
                }
              },
            },
            {
              label: "You're already in agony. I'm fetching Dessa tonight so Brynna can take the counter now.",
              next: 'z1_11_dessa',
              onSelect: () => {
                nelyraGripping = false;
                const res = questEngine?.chooseNelyraPath?.('dessa_tonight', rpg);
                syncStallActors('choice_dessa_tonight', false);
                if (res?.reward?.claimed && ui?.toast) {
                  ui.toast('Three Days of Iron · +220 XP · +180c · 3x Salted Rations · +150 Orlain Vigil');
                }
              },
            },
          ],
        },
        z1_11_quiet: {
          speaker: 'Brynna',
          text: "Start with the salt-lock, Nel. Every latch, every widow's mark—I won't drop a single measure.",
          onEnter: () => saveCursor('sc_z1_11_three_days_of_iron', 'z1_11_quiet'),
          choices: [
            { label: 'Trade', next: null, onSelect: () => { clearCursor('sc_z1_11_three_days_of_iron'); corrickFill?.openShop?.('market_factor'); } },
            { label: 'Leave', next: null, onSelect: () => clearCursor('sc_z1_11_three_days_of_iron') },
          ],
        },
        z1_11_dessa: {
          speaker: 'Nelyra · Bellorn Quartermaster',
          text: 'Hard mercy is still mercy, Errant. Tell Dessa to bring clean linen tonight. Brynna—take the iron ring. The counter is yours.',
          onEnter: () => saveCursor('sc_z1_11_three_days_of_iron', 'z1_11_dessa'),
          choices: [
            { label: 'Trade', next: null, onSelect: () => { clearCursor('sc_z1_11_three_days_of_iron'); corrickFill?.openShop?.('market_factor'); } },
            { label: 'Leave', next: null, onSelect: () => clearCursor('sc_z1_11_three_days_of_iron') },
          ],
        },
      };
      const startId = getResumeNode('sc_z1_11_three_days_of_iron', Object.keys(revealNodes)) || 'z1_11_reveal';
      return runGraph('sc_z1_11_three_days_of_iron', revealNodes, startId);
    }

    // Quest available -> Offer + Trade always accessible!
    const offerNodes = {
      z1_11_hook: {
        speaker: 'Nelyra · Bellorn Quartermaster',
        text: 'Steady shoulders, Errant. Fetch two sealed warming-braziers the watch left up by Ord Circle.',
        choices: [
          { label: 'Continue', next: 'z1_11_hook_2' },
          { label: 'Trade', next: null, onSelect: () => corrickFill?.openShop?.('market_factor') },
        ],
      },
      z1_11_hook_2: {
        speaker: 'Nelyra · Bellorn Quartermaster',
        text: "My fingers can't feel my own coals anymore, and frost is creeping into the grain-bins.",
        choices: [
          {
            label: 'Accept Quest',
            next: null,
            onSelect: () => {
              questEngine?.recordThreeDaysAccepted?.();
              syncStallActors('accepted', false);
              if (ui?.toast) ui.toast('Accepted: Three Days of Iron');
            },
          },
          { label: 'Trade', next: null, onSelect: () => corrickFill?.openShop?.('market_factor') },
          { label: 'Leave', next: null },
        ],
      },
    };
    return runGraph('sc_z1_11_three_days_of_iron', offerNodes, 'z1_11_hook');
  }

  // ============================================================================
  // 3. THE VIGIL GLASS — Maren Vale (barber), Briar Hill Chest & Chapel of First Answer
  // ============================================================================
  async function inspectVardChest() {
    const res = questEngine?.recordVardChestInspected?.();
    if (!ui || typeof ui.dialogueGraph !== 'function') return res;
    await runGraph('sc_z1_10_vigil_glass', {
      z1_10_chest: {
        speaker: 'Narrator',
        text: "Maren's silver comb lies in damp shroud-linen above a fresh parchment roster of Bellorn's dead—names and unbarred doors, in the chapel sexton's cramped hand.",
        choices: [{ label: 'Take Comb and Roster', next: null }],
      },
    }, 'z1_10_chest');
    return res;
  }

  function getChapelPersonalResponse() {
    const f = questEngine?.state?.flags || {};
    if (f.flag_z1_sexton_exposed) {
      return {
        outcome: 'expose',
        location: { ...BELLORN_ANCHORS.chapel },
        chapelTheftIncluded: false,
        text: 'Heavy iron bolts have been driven through the Chapel of First Answer doors. Bellorn knows Sexton Corven copied the roster, and no latch stands unbarred tonight.',
      };
    }
    if (f.flag_z1_sexton_lookout) {
      return {
        outcome: 'private',
        location: { ...BELLORN_ANCHORS.chapel },
        chapelTheftIncluded: false,
        text: 'The Chapel of First Answer is quiet below, but a shutter in the upper gable sits cracked an inch—Sexton Corven watching every boot on the moor for Maren Vale.',
      };
    }
    return {
      outcome: 'none',
      location: { ...BELLORN_ANCHORS.chapel },
      chapelTheftIncluded: false,
      text: 'The Chapel of First Answer stands silent along the east rise, its flagstones swept damp from the morning wash.',
    };
  }

  async function inspectChapel() {
    const resp = getChapelPersonalResponse();
    if (!ui || typeof ui.dialogueGraph !== 'function') return resp;
    await runGraph('sc_z1_10_chapel', {
      chapel_view: {
        speaker: 'Chapel of First Answer',
        text: resp.text,
        choices: [{ label: 'Leave', next: null }],
      },
    }, 'chapel_view');
    return resp;
  }

  async function runMarenDialogue() {
    const sixDone = questEngine?.state?.quests?.['q_z1_six_went_down']?.status === 'completed';
    const f = questEngine?.state?.flags || {};
    const q = questEngine?.state?.quests?.['q_z1_vigil_glass'];
    const barberChoice = { label: 'Change appearance', next: null, onSelect: () => player?.visitBarber?.() };

    if (!sixDone || f.flag_z1_vigil_glass_done) {
      const doneText = f.flag_z1_sexton_exposed
        ? 'Every latch in Bellorn is bolted tonight. Take a seat whenever you want the glass turned.'
        : f.flag_z1_sexton_lookout
          ? 'Corven keeps his eyes on the moor from the chapel gable. Take a seat whenever you want the glass turned.'
          : 'Take a seat. I’ll turn the glass when you’re ready.';
      return runGraph('sc_z1_10_vigil_glass', {
        z1_10_barber: {
          speaker: 'Maren Vale · Bellorn Barber',
          text: doneText,
          choices: [barberChoice, { label: 'Leave', next: null }],
        },
      }, 'z1_10_barber');
    }

    // Roster recovered -> Maren's return dialogue & irreversible choice
    if (f.flag_z1_vard_roster_found) {
      const turnInNodes = {
        z1_10_turnin: {
          speaker: 'Maren Vale · Bellorn Barber',
          text: "Sexton Corven... he washes the chapel flagstones every morning. Bram Vard must have threatened to drag his boy off the bier if he didn't copy the names.",
          onEnter: () => saveCursor('sc_z1_10_vigil_glass', 'z1_10_turnin'),
          choices: [{ label: 'Continue', next: 'z1_10_turnin_choice' }],
        },
        z1_10_turnin_choice: {
          speaker: 'Maren Vale · Bellorn Barber',
          text: "Lay this on Dessa's stall and Bellorn will tear the chapel doors off—though every latch gets bolted tonight. Or I walk into his vestry alone with my shears.",
          onEnter: () => saveCursor('sc_z1_10_vigil_glass', 'z1_10_turnin_choice'),
          choices: [
            {
              label: "Put it on Dessa's stall. Bellorn has a right to know who unlocked their doors.",
              next: 'z1_10_expose',
              onSelect: () => {
                const res = questEngine?.chooseMarenOutcome?.('expose', rpg);
                if (res?.reward?.claimed && ui?.toast) {
                  ui.toast('The Vigil Glass complete · +260 XP · +210c · Maren’s Silver Comb-Charm · +150 Orlain Vigil');
                }
              },
            },
            {
              label: 'Handle him yourself, Maren. A frightened man who owes you his neck makes a sharper lookout.',
              next: 'z1_10_private',
              onSelect: () => {
                const res = questEngine?.chooseMarenOutcome?.('private', rpg);
                if (res?.reward?.claimed && ui?.toast) {
                  ui.toast('The Vigil Glass complete · +260 XP · +210c · Maren’s Silver Comb-Charm · +150 Orlain Vigil');
                }
              },
            },
          ],
        },
        z1_10_expose: {
          speaker: 'Maren Vale · Bellorn Barber',
          text: "Harder truth, cleaner locks. Bellorn won't forgive him, but no harvester walks through an open latch again. Thank you, Errant.",
          onEnter: () => saveCursor('sc_z1_10_vigil_glass', 'z1_10_expose'),
          choices: [
            { label: 'Change appearance', next: null, onSelect: () => { clearCursor('sc_z1_10_vigil_glass'); player?.visitBarber?.(); } },
            { label: 'Leave', next: null, onSelect: () => clearCursor('sc_z1_10_vigil_glass') },
          ],
        },
        z1_10_private: {
          speaker: 'Maren Vale · Bellorn Barber',
          text: 'Good. Fear made him weak; shame will make him watchful. By morning Corven sits in the chapel gable counting every boot on the moor.',
          onEnter: () => saveCursor('sc_z1_10_vigil_glass', 'z1_10_private'),
          choices: [{ label: 'Continue', next: 'z1_10_private_2' }],
        },
        z1_10_private_2: {
          speaker: 'Maren Vale · Bellorn Barber',
          text: "Take this comb-charm. If you ever see a face out there you can't bear to forget, bring me its name.",
          onEnter: () => saveCursor('sc_z1_10_vigil_glass', 'z1_10_private_2'),
          choices: [
            { label: 'Change appearance', next: null, onSelect: () => { clearCursor('sc_z1_10_vigil_glass'); player?.visitBarber?.(); } },
            { label: 'Leave', next: null, onSelect: () => clearCursor('sc_z1_10_vigil_glass') },
          ],
        },
      };
      const startId = getResumeNode('sc_z1_10_vigil_glass', Object.keys(turnInNodes)) || 'z1_10_turnin';
      return runGraph('sc_z1_10_vigil_glass', turnInNodes, startId);
    }

    // Active reminder
    if (q && q.status === 'active') {
      return runGraph('sc_z1_10_vigil_glass', {
        z1_10_remind: {
          speaker: 'Maren Vale · Bellorn Barber',
          text: 'The Vard brothers took my silver comb up to Briar Hill. Check their raid chest—and see what they know about the Chapel of First Answer.',
          choices: [barberChoice, { label: 'Leave', next: null }],
        },
      }, 'z1_10_remind');
    }

    // Fresh offer
    const offerNodes = {
      z1_10_hook: {
        speaker: 'Maren Vale · Bellorn Barber',
        text: "Sit—no, you're not here for a trim. You saw me carrying clean water to the Chapel after dusk, didn't you?",
        onEnter: () => questEngine?.emitCue?.('cue_z1_maren_turn_glass', { scene: 'sc_z1_10_vigil_glass', nodeId: 'z1_10_hook', actorId: 'barber' }),
        choices: [
          { label: 'What were you doing there with shears?', next: 'z1_10_hook_shears' },
          { label: "I don't pry into Bellorn's dead.", next: 'z1_10_hook_pry' },
          barberChoice,
        ],
      },
      z1_10_hook_shears: {
        speaker: 'Maren Vale · Bellorn Barber',
        text: 'The same work I do in daylight, only quieter.',
        choices: [{ label: 'Continue', next: 'z1_10_explain' }],
      },
      z1_10_hook_pry: {
        speaker: 'Maren Vale · Bellorn Barber',
        text: "Then you're rarer than clean water in this town. Listen anyway.",
        choices: [{ label: 'Continue', next: 'z1_10_explain' }],
      },
      z1_10_explain: {
        speaker: 'Maren Vale · Bellorn Barber',
        text: "People think a mirror is for vanity. Half my trade is letting a daughter remember her mother's face one last night before the rot takes it.",
        choices: [{ label: 'Continue', next: 'z1_10_raid' }],
      },
      z1_10_raid: {
        speaker: 'Maren Vale · Bellorn Barber',
        text: "Last night the Vard brothers up on Briar Hill broke my shutter and stole my silver comb. Bring it back—and see what they're hiding at the chapel.",
        choices: [
          {
            label: 'Accept Quest',
            next: null,
            onSelect: () => {
              questEngine?.recordVigilGlassAccepted?.();
              if (ui?.toast) ui.toast('Accepted: The Vigil Glass');
            },
          },
          barberChoice,
          { label: 'Leave', next: null },
        ],
      },
    };
    return runGraph('sc_z1_10_vigil_glass', offerNodes, 'z1_10_hook');
  }

  // ============================================================================
  // 4. WARDEN OF THE SLUICE — Hessa Dorn & Shared Berric Pell Encounter Sync
  // ============================================================================
  let berricSeq = 1;
  const berricEnc = {
    encounterId: 'berric_1',
    alive: true,
    mercyStaggerUsed: false,
    mercyStaggerEndsAt: 0,
    mercyStaggerDurationSec: 0,
    mercyReaderId: null,
    readCount: 0,
    staggerCount: 0,
    staggerAppliedLocally: false,
  };

  function activeBerricBossId() {
    return berricBoss?.boss?.id || 'ow_boss_darragh_pell';
  }

  function activeBerricPos() {
    if (berricBoss?.boss && typeof berricBoss.boss.x === 'number' && typeof berricBoss.boss.z === 'number') {
      return { x: berricBoss.boss.x, z: berricBoss.boss.z };
    }
    return BELLORN_ANCHORS.berric;
  }

  function computeRemainingStaggerSec(endsAt, fallbackRem) {
    const now = Date.now();
    const fromEnds = endsAt ? (Number(endsAt) - now) / 1000 : NaN;
    const fromFallback = typeof fallbackRem === 'number' ? fallbackRem : NaN;
    const raw = Number.isFinite(fromEnds) ? fromEnds : (Number.isFinite(fromFallback) ? fromFallback : 0);
    return Math.max(0, Math.min(MERCY_STAGGER_SEC, raw));
  }

  function getBerricEncounterState() {
    const now = Date.now();
    const staggerActive = berricEnc.mercyStaggerUsed && now < berricEnc.mercyStaggerEndsAt;
    return {
      encounterId: berricEnc.encounterId,
      alive: berricEnc.alive,
      mercyStaggerUsed: berricEnc.mercyStaggerUsed,
      staggerActive,
      staggerRemainingSec: staggerActive ? Math.max(0, (berricEnc.mercyStaggerEndsAt - now) / 1000) : 0,
      mercyStaggerDurationSec: berricEnc.mercyStaggerDurationSec,
      mercyReaderId: berricEnc.mercyReaderId,
      readCount: berricEnc.readCount,
      staggerCount: berricEnc.staggerCount,
    };
  }

  function sendBerricMsg(msg, toNr) {
    if (!isNetOnline()) return false;
    try {
      mp.net.send(3, msg, toNr);
      return true;
    } catch {
      return false;
    }
  }

  function broadcastBerricState(toNr) {
    if (!isAuthority() || !isNetOnline()) return;
    const remainingSec = berricEnc.mercyStaggerUsed
      ? computeRemainingStaggerSec(berricEnc.mercyStaggerEndsAt, 0)
      : 0;
    sendBerricMsg({
      k: 'soc_berric_state',
      encounterId: berricEnc.encounterId,
      alive: berricEnc.alive,
      mercyStaggerUsed: berricEnc.mercyStaggerUsed,
      mercyStaggerEndsAt: berricEnc.mercyStaggerEndsAt,
      mercyStaggerRemainingSec: remainingSec,
      mercyStaggerDurationSec: berricEnc.mercyStaggerDurationSec,
      mercyReaderId: berricEnc.mercyReaderId,
      staggerCount: berricEnc.staggerCount,
    }, toNr);
  }

  function applyLocalBerricStagger(durationSec) {
    const dur = Math.max(0, Math.min(MERCY_STAGGER_SEC, Number(durationSec) || 0));
    const bossId = activeBerricBossId();
    if (dur <= 0) return { applied: false, bossId, durationSec: 0, interrupted: false };
    // Resolve any active cast interrupt FIRST so a shorter interrupt (3.0-3.2s)
    // cannot overwrite the remaining mercy stagger duration.
    let interrupted = false;
    if (berricBoss?.debug?.interrupt) {
      try { interrupted = Boolean(berricBoss.debug.interrupt('edda_letter')); } catch {}
    }
    // Apply the real 'staggered' condition ID on the active boss ID in owCombat.conditions.
    let entry = null;
    if (owCombat?.conditions?.apply) {
      try { entry = owCombat.conditions.apply(bossId, 'staggered', dur, { source: 'edda_letter' }); } catch {}
    }
    questEngine?.emitCue?.('cue_z1_berric_mercy_stagger', {
      scene: 'sc_z1_12_sluice_letters',
      nodeId: 'z1_12_mercy_phase',
      encounterId: berricEnc.encounterId,
      bossId,
      durationSec: dur,
      interrupted,
    });
    return { applied: Boolean(entry), bossId, durationSec: dur, interrupted };
  }

  function handleAuthorityReadRequest(readerId, encId) {
    if (!berricEnc.alive || (encId && encId !== berricEnc.encounterId)) {
      return { accepted: false, reason: 'encounter_ended', encounterId: berricEnc.encounterId, staggerTriggered: false, durationSec: 0 };
    }
    berricEnc.readCount++;
    let staggerTriggered = false;
    let durationSec = 0;
    if (!berricEnc.mercyStaggerUsed) {
      berricEnc.mercyStaggerUsed = true;
      berricEnc.mercyStaggerDurationSec = MERCY_STAGGER_SEC;
      berricEnc.mercyStaggerEndsAt = Date.now() + MERCY_STAGGER_SEC * 1000;
      berricEnc.mercyReaderId = readerId;
      berricEnc.staggerCount = 1;
      berricEnc.staggerAppliedLocally = true;
      staggerTriggered = true;
      durationSec = MERCY_STAGGER_SEC;
      applyLocalBerricStagger(MERCY_STAGGER_SEC);
    }
    const payload = {
      k: 'soc_berric_mercy',
      encounterId: berricEnc.encounterId,
      readerId,
      staggerTriggered,
      durationSec,
      mercyStaggerEndsAt: berricEnc.mercyStaggerEndsAt,
      mercyStaggerRemainingSec: computeRemainingStaggerSec(berricEnc.mercyStaggerEndsAt, 0),
      staggerCount: berricEnc.staggerCount,
    };
    sendBerricMsg(payload);
    broadcastBerricState();
    return { accepted: true, ...payload };
  }

  function readEddaLetterAloud() {
    if (!questEngine?.state?.flags?.flag_z1_edda_letters_found) {
      return { ok: false, reason: 'letters_not_found' };
    }
    if (!berricEnc.alive) {
      return { ok: false, reason: 'berric_already_defeated', usePostFightChoice: true };
    }
    const bPos = activeBerricPos();
    const d = player ? dist2D(player.x, player.z, bPos.x, bPos.z) : 0;
    if (d > BELLORN_ANCHORS.berric.creditRadius) {
      return { ok: false, reason: 'out_of_range', dist: d };
    }
    const credit = questEngine.recordEddaLetterRead();
    const readerId = myActorId();
    if (isAuthority()) {
      const res = handleAuthorityReadRequest(readerId, berricEnc.encounterId);
      if (res.staggerTriggered && ui?.toast) {
        ui.toast("You read Edda’s last letter aloud — Berric staggers!");
      }
      return { ok: true, readerCredited: Boolean(credit.credited), ...res };
    }
    sendBerricMsg({
      k: 'soc_berric_read_req',
      encounterId: berricEnc.encounterId,
      readerId,
    });
    if (ui?.toast) ui.toast("You read Edda’s last letter aloud.");
    return { ok: true, readerCredited: Boolean(credit.credited), routedToAuthority: true, encounterId: berricEnc.encounterId };
  }

  function keepEddaLetters() {
    return questEngine?.recordEddaLettersKept?.();
  }

  function burnEddaLetters() {
    const res = questEngine?.recordEddaLettersBurned?.();
    if (res?.resolved === 'burned' && ui?.toast) {
      ui.toast('Edda’s letters burned in the sluice brazier.');
    }
    return res;
  }

  function onBerricDefeated(opts = {}) {
    berricEnc.alive = false;
    const d = player ? dist2D(player.x, player.z, BELLORN_ANCHORS.berric.x, BELLORN_ANCHORS.berric.z) : 0;
    const inRange = opts.forceInRange || d <= BELLORN_ANCHORS.berric.creditRadius;
    if (isAuthority() && !opts.fromRemote) {
      sendBerricMsg({ k: 'soc_berric_defeat', encounterId: berricEnc.encounterId });
      broadcastBerricState();
    }
    if (inRange) {
      const res = questEngine?.recordBerricDefeated?.();
      return { credited: true, encounterId: berricEnc.encounterId, ...res };
    }
    return { credited: false, reason: 'out_of_range', encounterId: berricEnc.encounterId };
  }

  function resetBerricEncounter(newSeq) {
    berricSeq = typeof newSeq === 'number' ? newSeq : (berricSeq + 1);
    berricEnc.encounterId = 'berric_' + berricSeq;
    berricEnc.alive = true;
    berricEnc.mercyStaggerUsed = false;
    berricEnc.mercyStaggerEndsAt = 0;
    berricEnc.mercyStaggerDurationSec = 0;
    berricEnc.mercyReaderId = null;
    berricEnc.readCount = 0;
    berricEnc.staggerCount = 0;
    berricEnc.staggerAppliedLocally = false;
    broadcastBerricState();
    return getBerricEncounterState();
  }

  function switchRemoteEncounter(encounterId) {
    if (!encounterId || encounterId === berricEnc.encounterId) return;
    berricEnc.encounterId = encounterId;
    berricEnc.mercyStaggerUsed = false;
    berricEnc.mercyStaggerEndsAt = 0;
    berricEnc.mercyStaggerDurationSec = 0;
    berricEnc.mercyReaderId = null;
    berricEnc.readCount = 0;
    berricEnc.staggerCount = 0;
    berricEnc.staggerAppliedLocally = false;
  }

  if (mp) {
    const prevSocial = mp.socialOut;
    mp.socialOut = (d, nr) => {
      try { if (prevSocial) prevSocial(d, nr); } catch {}
      if (!d || typeof d.k !== 'string' || !d.k.startsWith('soc_berric_')) return;
      if (d.k === 'soc_berric_read_req' && isAuthority()) {
        handleAuthorityReadRequest(d.readerId || ('nr:' + nr), d.encounterId);
        return;
      }
      if (d.k === 'soc_berric_mercy' && !isAuthority()) {
        if (d.encounterId) switchRemoteEncounter(d.encounterId);
        if (d.staggerTriggered) {
          // Guard against duplicate or replayed mercy packets: never restart timer or bump count past 1.
          if (berricEnc.mercyStaggerUsed || berricEnc.staggerAppliedLocally) return;
          const remainingSec = computeRemainingStaggerSec(
            d.mercyStaggerEndsAt,
            typeof d.mercyStaggerRemainingSec === 'number' ? d.mercyStaggerRemainingSec : (d.durationSec || MERCY_STAGGER_SEC)
          );
          berricEnc.mercyStaggerUsed = true;
          berricEnc.mercyStaggerDurationSec = d.durationSec || MERCY_STAGGER_SEC;
          berricEnc.mercyStaggerEndsAt = Number(d.mercyStaggerEndsAt) || (Date.now() + remainingSec * 1000);
          berricEnc.mercyReaderId = d.readerId || null;
          berricEnc.staggerCount = Math.max(1, Number(d.staggerCount) || 1);
          berricEnc.staggerAppliedLocally = true;
          if (remainingSec > 0.05) applyLocalBerricStagger(remainingSec);
        }
        return;
      }
      if (d.k === 'soc_berric_state' && !isAuthority()) {
        if (d.encounterId) switchRemoteEncounter(d.encounterId);
        berricEnc.alive = Boolean(d.alive);
        if (d.mercyStaggerUsed) {
          const incomingEndsAt = Number(d.mercyStaggerEndsAt) || 0;
          if (!berricEnc.mercyStaggerUsed) {
            const remainingSec = computeRemainingStaggerSec(incomingEndsAt, d.mercyStaggerRemainingSec);
            berricEnc.mercyStaggerUsed = true;
            berricEnc.mercyStaggerEndsAt = incomingEndsAt || (Date.now() + remainingSec * 1000);
            berricEnc.mercyStaggerDurationSec = Number(d.mercyStaggerDurationSec) || MERCY_STAGGER_SEC;
            berricEnc.mercyReaderId = d.mercyReaderId || null;
            berricEnc.staggerCount = Math.max(1, Number(d.staggerCount) || 1);
            // Late joiner joining mid-stagger receives ONLY the remaining duration.
            if (!berricEnc.staggerAppliedLocally && berricEnc.alive && remainingSec > 0.05) {
              berricEnc.staggerAppliedLocally = true;
              applyLocalBerricStagger(remainingSec);
            }
          } else if (incomingEndsAt > 0 && berricEnc.mercyStaggerEndsAt > 0) {
            // Never extend an already-established deadline on repeated broadcasts.
            berricEnc.mercyStaggerEndsAt = Math.min(berricEnc.mercyStaggerEndsAt, incomingEndsAt);
          }
        }
        return;
      }
      if (d.k === 'soc_berric_defeat' && !isAuthority()) {
        onBerricDefeated({ fromRemote: true });
      }
    };
  }

  async function inspectEddaLetters() {
    const res = questEngine?.recordEddaLettersFound?.();
    if (!ui || typeof ui.dialogueGraph !== 'function') return res;
    await runGraph('sc_z1_12_sluice_letters', {
      z1_12_letters: {
        speaker: 'Narrator',
        text: "Three unopened slips pushed under the sluice-tower sill. The third is scratched in Edda's charcoal hand:",
        choices: [{ label: 'Read the third slip', next: 'z1_12_letters_quote' }],
      },
      z1_12_letters_quote: {
        speaker: "Edda Pell's Letter",
        text: "'Berric, my knees are stiff and the dark presses close. Unbolt the door. Let me walk north while I still know your voice. Stop staring into the frost.'",
        choices: [{ label: 'Keep the letters in your pack', next: null }],
      },
    }, 'z1_12_letters');
    return res;
  }

  async function openPostFightLettersDialogue() {
    const q = questEngine?.state?.quests?.['q_z1_warden_of_the_sluice'];
    if (!q?.berricDefeated || questEngine?.hasResolvedEddaLetters?.()) return null;
    return runGraph('sc_z1_12_sluice_letters', {
      z1_12_postfight_letters: {
        speaker: 'Narrator',
        text: "Berric lies still beside the bolted stair. Edda's three unopened letters sit dry in your pack.",
        choices: [
          { label: '[Keep the letters and bring them to Hessa]', next: null, onSelect: () => { keepEddaLetters(); } },
          { label: '[Burn the letters in the sluice brazier]', next: null, onSelect: () => { burnEddaLetters(); } },
        ],
      },
    }, 'z1_12_postfight_letters');
  }

  async function runHessaDialogue() {
    const q = questEngine?.state?.quests?.['q_z1_warden_of_the_sluice'];
    const f = questEngine?.state?.flags || {};

    if (q?.status === 'completed' || f.flag_z1_sluice_done) {
      return runGraph('sc_z1_12_sluice_letters', {
        z1_12_done: {
          speaker: 'Hessa Dorn · Sluicegate Watch',
          text: 'Sluicegate is clear for tonight. Berric returns every ten minutes or so if the iron calls him back—watch the causeway.',
          choices: [{ label: 'Leave', next: null }],
        },
      }, 'z1_12_done');
    }

    if (q?.berricDefeated) {
      const turnInNodes = {
        z1_12_postfight_letters: {
          speaker: 'Narrator',
          text: "Berric lies still beside the bolted stair. Edda's three unopened letters sit dry in your pack.",
          choices: [
            { label: '[Keep the letters and bring them to Hessa]', next: 'z1_12_turnin', onSelect: () => keepEddaLetters() },
            { label: '[Burn the letters in the sluice brazier]', next: 'z1_12_turnin', onSelect: () => burnEddaLetters() },
          ],
        },
        z1_12_turnin: {
          speaker: 'Hessa Dorn · Sluicegate Watch',
          text: "He didn't bolt the door from hate. My cousin Ilyra rode to Leth Mere—if she walked back in iron, I might bolt mine too. Did you find Edda's things?",
          choices: () => {
            const fl = questEngine?.state?.flags || {};
            const ch = [];
            if (fl.flag_z1_edda_letter_read) {
              ch.push({ label: 'I read her last letter to him before he fell. He heard her.', next: 'z1_12_turnin_read' });
            }
            if (fl.flag_z1_edda_letters_kept) {
              ch.push({ label: 'Her letters are sealed here. She wanted him to unbolt the door.', next: 'z1_12_turnin_kept' });
            }
            if (fl.flag_z1_edda_letters_burned) {
              ch.push({ label: 'I burned them at the sluice brazier. Let Bellorn remember the man he was.', next: 'z1_12_turnin_burn' });
            }
            return ch.length ? ch : [{ label: 'Decide what to do with Edda’s letters', next: 'z1_12_postfight_letters' }];
          },
        },
        z1_12_turnin_read: {
          speaker: 'Hessa Dorn · Sluicegate Watch',
          text: "You gave him one clean second at the end. Take the coin—and if you see Ilyra's name west, tell me straight.",
          choices: [{
            label: 'Complete Quest',
            next: null,
            onSelect: () => {
              const res = questEngine?.recordSluiceTurnIn?.(rpg);
              corrickFill?.markQuestDoneSilent?.('mill_boss');
              if (res?.reward?.claimed && ui?.toast) ui.toast('Warden of the Sluice complete · +220 XP · +350c · +125 Orlain Vigil');
            },
          }],
        },
        z1_12_turnin_kept: {
          speaker: 'Hessa Dorn · Sluicegate Watch',
          text: "I'll lay them on her stone myself. At least someone in Bellorn knows she spoke to the end. Take your pay, Errant.",
          choices: [{
            label: 'Complete Quest',
            next: null,
            onSelect: () => {
              const res = questEngine?.recordSluiceTurnIn?.(rpg);
              corrickFill?.markQuestDoneSilent?.('mill_boss');
              if (res?.reward?.claimed && ui?.toast) ui.toast('Warden of the Sluice complete · +220 XP · +350c · +125 Orlain Vigil');
            },
          }],
        },
        z1_12_turnin_burn: {
          speaker: 'Hessa Dorn · Sluicegate Watch',
          text: "Ash is kinder than paper sometimes. Take your pay, Errant. Sluicegate's clear for tonight.",
          choices: [{
            label: 'Complete Quest',
            next: null,
            onSelect: () => {
              const res = questEngine?.recordSluiceTurnIn?.(rpg);
              corrickFill?.markQuestDoneSilent?.('mill_boss');
              if (res?.reward?.claimed && ui?.toast) ui.toast('Warden of the Sluice complete · +220 XP · +350c · +125 Orlain Vigil');
            },
          }],
        },
      };
      const startId = questEngine?.hasResolvedEddaLetters?.() ? 'z1_12_turnin' : 'z1_12_postfight_letters';
      return runGraph('sc_z1_12_sluice_letters', turnInNodes, startId);
    }

    if (q && q.status === 'active') {
      const remind = f.flag_z1_edda_letters_found
        ? 'You found Edda’s letters. Berric Pell holds the causeway at Sluicegate—read her last slip aloud if you want a second of mercy.'
        : 'Check the ruined dry-shed north of Sluicegate for Edda’s things before you face Berric Pell.';
      return runGraph('sc_z1_12_sluice_letters', {
        z1_12_remind: {
          speaker: 'Hessa Dorn · Sluicegate Watch',
          text: remind,
          choices: [{ label: 'Leave', next: null }],
        },
      }, 'z1_12_remind');
    }

    const offerNodes = {
      z1_12_offer: {
        speaker: 'Hessa Dorn · Sluicegate Watch',
        text: "Berric Pell kept the Sluicegate wheels oiled for half of Bellorn. Then his wife Edda died, and he bolted her inside the stone sluice-tower so she wouldn't walk north.",
        choices: [{ label: 'Continue', next: 'z1_12_offer_shed' }],
      },
      z1_12_offer_shed: {
        speaker: 'Hessa Dorn · Sluicegate Watch',
        text: "Last week he drove branded iron through his own war-hounds' ribs and barred the road. Check the dry-shed for Edda's things before you put him down—I need to know if anything of him is left.",
        choices: [
          {
            label: 'Accept Quest',
            next: null,
            onSelect: () => {
              questEngine?.recordSluiceAccepted?.();
              corrickFill?.markQuestActiveSilent?.('mill_boss');
              if (ui?.toast) ui.toast('Accepted: Warden of the Sluice');
            },
          },
          { label: 'Leave', next: null },
        ],
      },
    };
    return runGraph('sc_z1_12_sluice_letters', offerNodes, 'z1_12_offer');
  }

  function restoreFromSave() {
    brynnaEnteredInScene = false;
    nelyraGripping = false;
    questEngine?.advanceNelyraQuietBeats?.({ emitCues: false });
    return syncStallActors('restore', true);
  }

  let berricSyncT = 0;
  function update(dt) {
    const clampedDt = Math.min(Math.max(dt || 0, 0), 0.25);
    if (berricBoss?.boss) {
      const bossAlive = Boolean(berricBoss.boss.alive);
      if (!bossAlive && berricEnc.alive) {
        onBerricDefeated();
      } else if (bossAlive && !berricEnc.alive) {
        resetBerricEncounter();
      }
    }
    berricSyncT += clampedDt;
    if (berricSyncT >= 0.5) {
      berricSyncT = 0;
      if (isNetOnline() && isAuthority()) broadcastBerricState();
    }
  }

  roadStops?.setTovinHandler?.(() => runTovinDialogue());
  storyVein?.setDessaHandler?.(() => runDessaDialogue());
  corrickFill?.setNpcHandler?.('market_factor', () => runThreeDaysDialogue());
  corrickFill?.setNpcHandler?.('barber', () => runMarenDialogue());
  corrickFill?.setNpcHandler?.('mill_watch', () => runHessaDialogue());

  // Production #cfAct interactables for Bellorn pickups, inspections, read-aloud & post-fight choice
  if (corrickFill?.registerInteractable) {
    for (const br of BELLORN_ANCHORS.ordBraziers) {
      corrickFill.registerInteractable({
        id: 'bellorn_brazier_' + br.idx,
        x: br.x,
        z: br.z,
        radius: 3.8,
        label: 'Collect · ' + br.label,
        isActive: () => {
          const q = questEngine?.state?.quests?.['q_z1_three_days_of_iron'];
          return Boolean(q && q.status === 'active' && !q.collected?.[br.idx]);
        },
        onTrigger: () => collectWarmingBrazier(br.idx),
      });
    }
    corrickFill.registerInteractable({
      id: 'bellorn_briar_chest',
      x: BELLORN_ANCHORS.briarChest.x,
      z: BELLORN_ANCHORS.briarChest.z,
      radius: BELLORN_ANCHORS.briarChest.radius,
      label: 'Inspect · ' + BELLORN_ANCHORS.briarChest.label,
      isActive: () => {
        const q = questEngine?.state?.quests?.['q_z1_vigil_glass'];
        const f = questEngine?.state?.flags || {};
        return Boolean(q && q.status === 'active' && !f.flag_z1_vard_roster_found);
      },
      onTrigger: () => inspectVardChest(),
    });
    corrickFill.registerInteractable({
      id: 'bellorn_chapel',
      x: BELLORN_ANCHORS.chapel.x,
      z: BELLORN_ANCHORS.chapel.z,
      radius: BELLORN_ANCHORS.chapel.radius,
      label: 'Inspect · ' + BELLORN_ANCHORS.chapel.label,
      isActive: () => {
        const q = questEngine?.state?.quests?.['q_z1_vigil_glass'];
        const f = questEngine?.state?.flags || {};
        return Boolean(
          (q && (q.status === 'active' || q.status === 'completed')) ||
          f.flag_z1_vigil_glass_done ||
          f.flag_z1_sexton_exposed ||
          f.flag_z1_sexton_lookout
        );
      },
      onTrigger: () => inspectChapel(),
    });
    corrickFill.registerInteractable({
      id: 'bellorn_edda_letters',
      x: BELLORN_ANCHORS.eddaLetters.x,
      z: BELLORN_ANCHORS.eddaLetters.z,
      radius: BELLORN_ANCHORS.eddaLetters.radius,
      label: 'Inspect · Edda Pell’s Letters',
      isActive: () => {
        const q = questEngine?.state?.quests?.['q_z1_warden_of_the_sluice'];
        const f = questEngine?.state?.flags || {};
        return Boolean(q && q.status === 'active' && !f.flag_z1_edda_letters_found);
      },
      onTrigger: () => inspectEddaLetters(),
    });
    corrickFill.registerInteractable({
      id: 'bellorn_read_edda_letter',
      getPosition: () => activeBerricPos(),
      radius: 26.0,
      label: 'Read · Edda’s Letter Aloud',
      isActive: () => {
        const q = questEngine?.state?.quests?.['q_z1_warden_of_the_sluice'];
        const f = questEngine?.state?.flags || {};
        const bossAlive = berricBoss?.boss ? Boolean(berricBoss.boss.alive) : berricEnc.alive;
        return Boolean(
          q && q.status === 'active' &&
          f.flag_z1_edda_letters_found &&
          !f.flag_z1_edda_letter_read &&
          bossAlive &&
          berricEnc.alive
        );
      },
      onTrigger: () => readEddaLetterAloud(),
    });
    corrickFill.registerInteractable({
      id: 'bellorn_sluice_letters_choice',
      x: BELLORN_ANCHORS.sluiceBrazier.x,
      z: BELLORN_ANCHORS.sluiceBrazier.z,
      radius: 10.0,
      label: 'Decide · Edda’s Letters',
      isActive: () => {
        const q = questEngine?.state?.quests?.['q_z1_warden_of_the_sluice'];
        return Boolean(
          q && q.status === 'active' &&
          q.berricDefeated &&
          !questEngine?.hasResolvedEddaLetters?.()
        );
      },
      onTrigger: () => openPostFightLettersDialogue(),
    });
  }

  restoreFromSave();

  return {
    update,
    restoreFromSave,
    runTovinDialogue,
    runTovinWireDiscover,
    runDessaDialogue,
    setDessaChapelHandler(fn) { dessaChapelHandler = typeof fn === 'function' ? fn : null; },
    runThreeDaysDialogue,
    collectWarmingBrazier,
    getStallState: computeStallState,
    cleanupStall,
    onStallStateChange,
    runMarenDialogue,
    inspectVardChest,
    inspectChapel,
    getChapelPersonalResponse,
    runHessaDialogue,
    inspectEddaLetters,
    readEddaLetterAloud,
    keepEddaLetters,
    burnEddaLetters,
    openPostFightLettersDialogue,
    onBerricDefeated,
    resetBerricEncounter,
    getBerricEncounterState,
    broadcastBerricState,
    actors: {
      nelyra: {
        id: 'market_factor',
        group: nelyraGroup,
        getState: getNelyraState,
        setVisual(threeObject) {
          if (nelyraCustomVisual) nelyraGroup.remove(nelyraCustomVisual);
          nelyraCustomVisual = threeObject || null;
          if (nelyraCustomVisual) nelyraGroup.add(nelyraCustomVisual);
          syncStallActors('nelyra_setVisual', false);
        },
      },
      brynna: {
        id: 'npc_brynna',
        group: brynnaGroup,
        getState: getBrynnaState,
        setVisual(threeObject) {
          if (brynnaCustomVisual) brynnaGroup.remove(brynnaCustomVisual);
          brynnaCustomVisual = threeObject || null;
          if (brynnaCustomVisual) brynnaGroup.add(brynnaCustomVisual);
          syncStallActors('brynna_setVisual', false);
        },
      },
      stall: {
        id: 'bellorn_quartermaster_stall',
        anchor: { ...BELLORN_ANCHORS.stall.counter },
        interactionAnchors: { ...BELLORN_ANCHORS.stall },
        getState: computeStallState,
      },
    },
    anchors: BELLORN_ANCHORS,
  };
}
