import { makeSatchel } from './satchel42.js';
import { fitHomesteader } from './homesteader.js?v=1';
// Quest giver NPC + dog, v0.4 Prologue dialogue, satchel interaction, tracker objectives, encounter triggers and checkpoints.
import * as THREE from 'three';
import { CFG } from 'sh/config';
import { bus } from 'sh/events';
import { makeActor } from 'sh/actor';

// LEGACY AUDIO FLAG (P4.2-04): assets/audio/qg_intro.m4a speaks "He is still breathing. Still twitching." (9.40 s),
// which contradicts Saga Bible v3.2 Deathless law ("Cold ribs—still twitching, still staring.").
// Legacy qg_intro.m4a playback is suppressed in the sound-on path until Logan/Astra approve a trimmed or re-recorded clip.
export const LEGACY_INTRO_AUDIO_BLOCKED = {
  asset: 'assets/audio/qg_intro.m4a',
  reason: 'contradicts_v3_2_deathless_law_breathing_line',
  fallback: 'v0_4_text_dialogue_in_existing_dlg',
};

const EDREN_RACE_LINES = {
  human: 'Plain wool, no brass on your shoulders. Good. People with grants never walk down to the Crook.',
  eryndor: "Star-marks on my porch... Twenty years back I'd have barred the door. Tonight, if you keep the Errant's oath, stay.",
};

const SATCHEL_TEXT = "An oilcloth satchel stamped with the Aulder oak mark. Inside: a comb missing three teeth and a folded linen ribbon. Proof enough to carry back to Edren—and reason for him to search Kirin Pass.";
const MORVETH_AGGRO_LINE = "Another warm walker climbing toward the Waiting. Hold still. The Frozen Sovereign counts every name that reaches this stone.";

export class Quest {
  constructor(gfx, level, player, foes, ui, camera, questEngine = null, rpg = null) {
    this.gfx = gfx; this.level = level; this.player = player; this.foes = foes; this.ui = ui; this.camera = camera;
    this.questEngine = questEngine; this.rpg = rpg;
    const L = level.data, npcDef = L.npcs.find((n) => n.id === 'npc_questgiver_TBD'), dogDef = L.npcs.find((n) => n.id === 'questgiver_dog');
    const flags = questEngine?.state?.flags || {};
    this.accepted = !!flags.flag_pro_accepted;
    this.swordGranted = !!flags.flag_pro_sword_granted;
    this.satchelFound = !!flags.flag_pro_satchel_found;
    this.morvethSlain = !!flags.flag_pro_morveth_slain;
    this.items = []; this.started = new Set(); this.fired = new Set();
    this.reachedHouse = this.satchelFound || this.morvethSlain;
    this.bossSeen = this.morvethSlain;
    this.talking = false; this.inspectingSatchel = false;
    this.gateToastT = 0; this.arenaToastT = 0;
    this.checkpoint = { x: -2.6, z: 3.9, yaw: Math.PI };
    if (this.accepted) level.gate.open = true;

    // Use the original resident until the independent civilian skin is ready.
    this.npc = { x: npcDef.x, z: npcDef.z };
    this.npcActor = makeActor(gfx, { radius: 0.38, height: 1.75, color: 0x5d6a82, noseColor: 0xc99a4a, shadow: 0.6 });
    this.npc.y = level.terrainY(npcDef.x, npcDef.z); this.npcActor.place(npcDef.x, this.npc.y, npcDef.z, Math.atan2(dogDef.x - npcDef.x, dogDef.z - npcDef.z));
    this.marker = new THREE.Mesh(new THREE.RingGeometry(.083, .122, 4), gfx.basic(0xffcc72, {side: THREE.DoubleSide})); this.marker.scale.set(0.86, 1.24, 1); this.marker.rotation.x = -Math.PI * 0.28; this.marker.frustumCulled = false; gfx.scene.add(this.marker);
    this.dogActor = makeActor(gfx, { radius: 0.24, height: 0.9, color: 0x7a6248, noseColor: 0x3a2a1a, shadow: 0.55 });
    this.dogActor.setLying(1); this.dogActor.roll.rotation.x = 0; this.dogActor.place(dogDef.x, level.terrainY(dogDef.x, dogDef.z) + 0.2, dogDef.z, 2.2); this.dog = { x: dogDef.x, z: dogDef.z };
    this.lblNpc = ui.makeLabel('Edren Aulder', true); this.lblDog = ui.makeLabel('Moss', false);

    // Satchel interaction point outside Listening Edge (from prologue.json blocks/triggers).
    const satDef = (L.blocks || []).find((b) => b.id === 'satchel') || (L.triggers || []).find((t) => t.id === 't_satchel') || { x: 2.6, z: -92.5 };
    this.satchel = { x: satDef.x, z: satDef.z, y: level.terrainY(satDef.x, satDef.z) };
    this.satchelProp = this.satchelFound ? null : makeSatchel(gfx, this.satchel);
    this.lblSatchel = ui.makeLabel("Lyra's Satchel", true);

    this.currentLine = -1;
    this.portraitReady = fitHomesteader(this);

    bus.on('foeDied', (d) => this.onFoeDied(d.foe));
    bus.on('respawned', () => this.onRespawn());
    this.refresh();
  }

  // after a respawn the living enemies went back to sleep: let their triggers fire again
  onRespawn() {
    for (const id of Array.from(this.started)) if (!this.foes.pocketCleared(id)) this.started.delete(id);
    if (this.foes.boss.state !== 'dead' && !this.morvethSlain) this.bossSeen = false;
    this.refresh();
  }

  setCheckpoint(x, z, yaw, quiet) { this.checkpoint = { x, z, yaw }; if (!quiet) this.ui.toast('Checkpoint reached'); }

  // Verify exact encounter and this character's Prologue eligibility before granting Morveth kill credit or collapse.
  isEligibleForMorvethKill(foe) {
    if (!foe || foe.kind !== 'boss' || foe !== this.foes?.boss) return false;
    const flags = this.questEngine?.state?.flags || {};
    if (!this.accepted || !flags.flag_pro_accepted) return false;
    if (!this.swordGranted || !flags.flag_pro_sword_granted) return false;
    if (!this.satchelFound || !flags.flag_pro_satchel_found) return false;
    if (flags.flag_first_reprieve_seen || flags.flag_prologue_done) return false;
    const pl = this.player;
    // Require CURRENT participation inside Listening Edge (z <= -94); works for standing & downed players and rejects anyone who left the arena.
    return !!(pl && pl.z <= -86);
  }

  onFoeDied(foe) {
    if (foe.kind === 'boss') {
      if (!this.isEligibleForMorvethKill(foe)) return;
      this.morvethSlain = true;
    } else if (foe.pocket && foe.pocket !== 'boss' && this.foes.pocketCleared(foe.pocket)) {
      const pk = this.level.data.path.pockets.find((p) => p.id === foe.pocket);
      if (pk) { const z = pk.z1 - 2.5; this.setCheckpoint(this.level.pathXAtZ(z), z, Math.PI); }
    }
    this.refresh();
  }

  _buildEdrenNodes() {
    const race = this.player?.race === 'eryndor' ? 'eryndor' : 'human';
    const raceLine = EDREN_RACE_LINES[race];
    const speaker = 'Edren Aulder';
    return {
      pro_01_intro: {
        speaker,
        text: 'Please. Look at Moss in the basket. Cold ribs—still twitching, still staring. He will not die, and he will not wake.',
        next: 'pro_01_intro_2',
      },
      pro_01_intro_2: {
        speaker,
        text: 'The tracks lead down South Trail to Ruin House. I cannot leave the yard. I am asking you.',
        next: 'pro_01_sword',
      },
      pro_01_sword: {
        speaker,
        text: 'Take my iron. My hands shake too badly to keep a point straight anymore. ' + raceLine,
        choices: [
          { id: 'accept', label: "I'll check the trail, Edren. Keep Moss by the coals.", next: 'pro_01_lyra' },
          { id: 'wife', label: "Why can't you leave the yard?", next: 'pro_01_wife' },
          { id: 'stare', label: 'What walked past the fence? Waylost, or hounds?', next: 'pro_01_stare' },
        ],
      },
      pro_01_stare: {
        speaker,
        text: 'Looked like pilgrims at first—slow, dragging uphill. Then one stopped and stared right through the slats.',
        next: 'pro_01_lyra',
      },
      pro_01_wife: {
        speaker,
        text: "My wife is behind that shutter, bound in linen so she doesn't walk north.",
        next: 'pro_01_wife_2',
      },
      pro_01_wife_2: {
        speaker,
        text: 'If the lamp goes cold, she calls for Lyra. Lyra took the north road toward Kirin Pass three winters back.',
        next: 'pro_01_lyra',
      },
      pro_01_lyra: {
        speaker,
        text: 'Follow the lantern at Ashpost down South Trail. If anything by Ruin House belongs to the living... bring it back. Please.',
        choices: [
          { id: 'accept_final', label: "I'll look into it", next: null },
          { id: 'step_back', label: 'Give me a moment', cancel: true },
        ],
      },
    };
  }

  async talk() {
    if (this.talking) return;
    this.talking = true; this.ui.hideHint();
    const name = 'Edren Aulder';
    const say = (i) => { this.currentLine = i; this.portrait?.say(i); };
    if (!this.accepted) {
      this.questEngine?.ensurePrologueActive(this.player?.race);
      // Suppress contradictory legacy qg_intro.m4a ("He is still breathing") in sound-on path; use v0.4 text dialogue.
      this.questEngine?.emitCue('cue_pro_edren_intro_voice');
      this.questEngine?.recordEvent('prologue:edren_dialogue_start', {
        race: this.player?.race || 'human',
        soundEnabled: !!(this.voice && this.voice.enabled !== false),
        legacyAudioBlocked: LEGACY_INTRO_AUDIO_BLOCKED,
        resumedAfterSword: this.swordGranted,
      });
      const nodes = this._buildEdrenNodes();
      const startNode = this.swordGranted ? 'pro_01_sword' : 'pro_01_intro';
      const how = await this.ui.dialogueGraph(nodes, startNode, {
        onEnterNode: (nodeId) => {
          say(nodeId === 'pro_01_intro' ? 0 : nodeId === 'pro_01_intro_2' ? 1 : 2);
          if (nodeId === 'pro_01_sword') {
            this.swordGranted = true;
            this.questEngine?.recordPrologueSwordHandoff(this.rpg);
          } else if (nodeId === 'pro_01_wife') {
            this.questEngine?.recordPrologueWifeBranch();
          }
          this.questEngine?.recordEvent('prologue:edren_node', { nodeId, race: this.player?.race || 'human' });
        },
        onChoice: (nodeId, idx, ch) => {
          this.questEngine?.recordEvent('prologue:edren_choice', { nodeId, choiceIndex: idx, choiceId: ch.id });
        },
      });
      if (typeof how === 'string' && how.startsWith('left')) {
        this.leftTalk = true;
        this.questEngine?.recordEvent('prologue:edren_dialogue_interrupted', {
          leftAt: how.slice(5),
          swordGranted: this.swordGranted,
          accepted: this.accepted,
        });
        say(-1); this.talking = false; this.refresh();
        return;
      }
      this.accepted = true;
      this.level.gate.open = true;
      this.questEngine?.recordPrologueAccepted();
      this.ui.toast('Quest started: When Moss Lay Sleeping');
    } else {
      say(8);
      this.ui.bubble(name, 'Follow the lantern at Ashpost down South Trail. Ruin House. Please.');
      await new Promise((r) => setTimeout(r, 4000)); this.ui.bubbleFade();
    }
    say(-1);
    this.talking = false; this.refresh();
  }

  async interactSatchel() {
    if (this.inspectingSatchel || this.talking) return;
    if (!this.accepted) {
      this.ui.toast('Talk to Edren Aulder first');
      return;
    }
    if (this.satchelFound) {
      this.questEngine?.recordPrologueSatchelPickup(this.rpg);
      this.ui.toast("You already carry Lyra's satchel.");
      return;
    }
    this.inspectingSatchel = true;
    this.ui.hideHint();
    const res = this.questEngine?.recordPrologueSatchelPickup(this.rpg);
    this.satchelFound = true;
    this.reachedHouse = true;
    this.setCheckpoint(this.satchel.x, this.satchel.z + 2.0, Math.PI, true);
    this.refresh();
    await this.ui.dialogueGraph({
      pro_02_satchel: {
        speaker: 'Narrator',
        text: SATCHEL_TEXT,
        buttonLabel: 'Take Satchel',
        next: null,
      },
    }, 'pro_02_satchel', {
      onEnterNode: () => {
        this.questEngine?.recordEvent('prologue:satchel_inspect_shown', {
          claimed: !!(res && res.claimed),
          duplicate: !!(res && res.duplicate),
        });
      },
    });
    this.inspectingSatchel = false;
    this.refresh();
  }

  onTap(x, y) {
    const p = this.ui.sc, pl = this.player;
    this.camera.worldToScreen(this.npc.x, this.npc.y + 1.0, this.npc.z, p);
    if (p.vis && Math.hypot(p.x - x, p.y - y) < CFG.quest.tapRadiusPx) {
      if (Math.hypot(pl.x - this.npc.x, pl.z - this.npc.z) <= CFG.quest.tapRangeM) { this.talk(); } else this.ui.toast('Move closer to talk');
      return true;
    }
    // Explicit satchel interaction outside the arena (both first pickup and repeated-pickup test)
    this.camera.worldToScreen(this.satchel.x, this.satchel.y + 0.5, this.satchel.z, p);
    if (p.vis && Math.hypot(p.x - x, p.y - y) < CFG.quest.tapRadiusPx) {
      if (Math.hypot(pl.x - this.satchel.x, pl.z - this.satchel.z) <= CFG.quest.tapRangeM) { this.interactSatchel(); } else this.ui.toast('Move closer to inspect');
      return true;
    }
    return false;
  }

  objectives() {
    const trashTotal = this.foes.trashTotal(), left = this.foes.trashLeft(), boss = this.foes.boss;
    return [
      { t: "Speak with Edren Aulder beside Moss's basket", done: this.accepted },
      { t: 'Follow South Trail past Ashpost to Ruin House', done: this.reachedHouse || this.started.size > 0 || this.satchelFound },
      { t: 'Put down Waylost Pilgrims (' + (trashTotal - left) + '/' + trashTotal + ')', done: left === 0 || this.satchelFound },
      { t: "Recover Lyra's Satchel outside Listening Edge", done: this.satchelFound },
      { t: 'Defeat Morveth, Ashbound Herald at Listening Edge', done: this.morvethSlain },
    ];
  }
  refresh() {
    const o = this.objectives();
    this.ui.questObjectiveCount = o.length;
    this.ui.setTracker({ title: 'When Moss Lay Sleeping', objs: o.filter((_, i) => i === 0 || o[i - 1].done || o[i].done), items: null });
  }
  target() {
    const o = this.objectives(), pl = this.player;
    if (!o[0].done) return this.npc;
    if (!o[1].done) { const t = this.level.trigger('t_enemy_house'); return { x: t.x, z: t.z }; }
    if (!o[2].done) { const f = this.foes.nearestAlive(pl.x, pl.z); if (f && f.kind === 'trash') return f; const t = this.level.trigger('t_pocket_c'); return { x: t.x, z: t.z }; }
    if (!o[3].done) return this.satchel;
    if (!o[4].done) return this.foes.boss;
    return null;
  }

  update(dt, time) {
    const pl = this.player, ui = this.ui, lvl = this.level, cam = this.camera;
    this.portrait?.update();
    // markers + labels
    this.marker.visible = !this.accepted; this.lblNpc.classList.toggle('q', !this.accepted); this.marker.position.set(this.npc.x + 0.42, this.npc.y + 2.39 + Math.sin(time * 3) * 0.04, this.npc.z); this.marker.rotation.y = Math.sin(time * 2) * 0.16;
    const p = ui.sc;
    cam.worldToScreen(this.npc.x, this.npc.y + 2.0, this.npc.z, p);
    const nx = p.x, ny = p.y;
    ui.place(this.lblNpc, nx, ny, p.vis && !ui.bubbleOn);
    if (ui.bubbleOn) { cam.worldToScreen(this.npc.x, this.npc.y + 2.75, this.npc.z, p); ui.placeBubble(p.x, p.y, p.vis); }
    cam.worldToScreen(this.dog.x, lvl.terrainY(this.dog.x, this.dog.z) + 0.8, this.dog.z, p);
    const nearName = Math.abs(p.x - nx) < 74 && Math.abs(p.y - ny) < 17;
    ui.place(this.lblDog, p.x, nearName ? ny - 17 : p.y, p.vis && !ui.bubbleOn);

    // Satchel label outside the arena (visible once accepted and before pickup)
    const showSatchel = this.accepted && !this.satchelFound && Math.hypot(pl.x - this.satchel.x, pl.z - this.satchel.z) < 24;
    if (this.satchelProp) this.satchelProp.visible = showSatchel;
    cam.worldToScreen(this.satchel.x, this.satchel.y + 1.23, this.satchel.z, p);
    ui.place(this.lblSatchel, p.x, p.y, p.vis && showSatchel && !ui.dialogueOpen);

    if (!pl.alive) return;
    // walk up to the NPC -> dialogue (first time only; later by tapping)
    const npcD = Math.hypot(pl.x - this.npc.x, pl.z - this.npc.z);
    if (this.leftTalk && npcD > CFG.quest.npcTalkRadius + 0.6) this.leftTalk = false;
    if (this.talking && !this.accepted && npcD > 6) {
      this.ui.cancelDialogue?.();
      this.ui.cancelVoicedDialogue?.();
    }
    if (!this.accepted && !this.talking && !this.leftTalk && npcD < CFG.quest.npcTalkRadius) this.talk();

    // If player leaves Listening Edge before slaying Morveth, clear stale bossSeen so returning re-engages cleanly
    if (this.bossSeen && !this.morvethSlain && pl.z > -84) this.bossSeen = false;

    // gate before the quest starts
    this.gateToastT -= dt;
    if (!lvl.gate.open && pl.z < lvl.gate.z + 1.0 && this.gateToastT <= 0) {
      ui.toast('Talk to Edren Aulder first');
      this.questEngine?.recordEvent('prologue:early_gate_blocked', { x: +pl.x.toFixed(2), z: +pl.z.toFixed(2), gateZ: lvl.gate.z });
      this.gateToastT = 4;
    }

    // trigger circles
    this.arenaToastT -= dt;
    for (const t of lvl.data.triggers) {
      if (t.r === undefined || t.x === undefined) continue;
      if (Math.hypot(pl.x - t.x, pl.z - t.z) > t.r) continue;
      if (t.kind === 'encounter_start' && t.id.startsWith('t_pocket_') && this.accepted) {
        const id = 'pocket_' + t.id.slice(9);
        if (!this.started.has(id)) {
          this.started.add(id);
          this.foes.wakePocket(id);
          this.questEngine?.recordEvent('prologue:pocket_wake', { pocket: id });
          this.refresh();
        }
      } else if (t.id === 't_arena_enter' && this.accepted && !this.morvethSlain && (!this.bossSeen || this.foes.boss.state === 'dead')) {
        if (!this.satchelFound) {
          if (this.arenaToastT <= 0) {
            ui.toast("Recover Lyra's satchel outside Listening Edge first");
            this.questEngine?.recordEvent('prologue:arena_blocked_no_satchel', { x: +pl.x.toFixed(2), z: +pl.z.toFixed(2) });
            this.arenaToastT = 4;
          }
        } else {
          const wasDead = this.foes.boss.state === 'dead';
          this.bossSeen = true;
          this.foes.boss.wake(0.2, { allowReviveDead: true });
          if (wasDead) {
            this.questEngine?.recordEvent('prologue:morveth_encounter_revived', {
              authority: !!this.foes.boss.authority,
              x: +pl.x.toFixed(2),
              z: +pl.z.toFixed(2),
            });
          }
          this.questEngine?.emitCue('cue_pro_morveth_intro');
          this.questEngine?.recordEvent('prologue:morveth_aggro', {
            boss: CFG.boss.name,
            location: 'Listening Edge',
            line: MORVETH_AGGRO_LINE,
          });
          ui.toast(MORVETH_AGGRO_LINE);
        }
      } else if (t.id === 't_enemy_house' && !this.reachedHouse) {
        this.reachedHouse = true;
        this.questEngine?.recordEvent('prologue:ruin_house_reached', { x: +pl.x.toFixed(2), z: +pl.z.toFixed(2) });
        this.refresh();
      } else if (t.id === 't_voice' && !this.fired.has(t.id)) {
        this.fired.add(t.id);
        ui.toast("A child's voice, far off, from inside the pile...");
      }
    }
    // compass
    const tg = this.target();
    if (tg) { const dx = tg.x - pl.x, dz = tg.z - pl.z; ui.setCompass(Math.atan2(dx, -dz) - (this.camera.yaw || 0), Math.hypot(dx, dz)); } else ui.setCompass(null);
  }
}
