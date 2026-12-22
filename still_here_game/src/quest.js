import { fitHomesteader } from './homesteader.js?v=1';
// Quest giver NPC + dog, dialogue, tracker objectives, the satchel pickup, encounter triggers and checkpoints.
import * as THREE from 'three';
import { CFG } from 'sh/config';
import { bus } from 'sh/events';
import { makeActor } from 'sh/actor';

// v16: Homesteader intro cues. Times (s) are the measured start of each chunk's first word in assets/audio/qg_intro.m4a
// (30.0 s), from ffmpeg silencedetect (-35..-45 dB) cross-checked with faster-whisper word timestamps, minus ~0.1 s so the
// text appears just as he starts speaking.
//   Please. 0.58 | Someone. 1.80 | Look at him, in the basket there. 3.36 | My dog. 5.82 | Something killed him. 7.48
//   He is still breathing. 9.40 | Still twitching. 11.36 | He will not die, 13.40 and he will not wake. 15.12
//   I cannot find what did it. 17.04 | The tracks lead down the trail, 19.95 to the old house. 23.36 | I cannot go. 25.60 | I am asking you. 27.56
export const INTRO_CUES = [
  { t: 0.45, text: 'Please. Someone.' },
  { t: 3.25, text: 'Look at him, in the basket there.' },
  { t: 5.72, text: 'My dog. Something killed him.' },
  { t: 9.28, text: 'He is still breathing. Still twitching.' },
  { t: 13.28, text: 'He will not die, and he will not wake.' },
  { t: 16.92, text: 'I cannot find what did it.' },
  { t: 19.85, text: 'The tracks lead down the trail, to the old house.' },
  { t: 25.48, text: 'I cannot go. I am asking you.' }
];
INTRO_CUES.duration = 30.0;   // timed fallback (muted / undecodable voice) ends here, same as the recording

export class Quest {
  constructor(gfx, level, player, foes, ui, camera) {
    this.gfx = gfx; this.level = level; this.player = player; this.foes = foes; this.ui = ui; this.camera = camera;
    const L = level.data, npcDef = L.npcs.find((n) => n.id === 'npc_questgiver_TBD'), dogDef = L.npcs.find((n) => n.id === 'questgiver_dog');
    this.accepted = false; this.items = []; this.started = new Set(); this.fired = new Set(); this.reachedHouse = false; this.bossSeen = false; this.talking = false; this.gateToastT = 0;
    this.checkpoint = { x: -2.6, z: 3.9, yaw: Math.PI };

    // Use the original resident until the independent civilian skin is ready.
    this.npc = { x: npcDef.x, z: npcDef.z };
    this.npcActor = makeActor(gfx, { radius: 0.38, height: 1.75, color: 0x5d6a82, noseColor: 0xc99a4a, shadow: 0.6 });
    this.npc.y = level.terrainY(npcDef.x, npcDef.z); this.npcActor.place(npcDef.x, this.npc.y, npcDef.z, Math.atan2(dogDef.x - npcDef.x, dogDef.z - npcDef.z));
    this.marker = new THREE.Mesh(new THREE.RingGeometry(.083, .122, 4), gfx.basic(0xffcc72, {side: THREE.DoubleSide})); this.marker.scale.set(0.86, 1.24, 1); this.marker.rotation.x = -Math.PI * 0.28; this.marker.frustumCulled = false; gfx.scene.add(this.marker);
    this.dogActor = makeActor(gfx, { radius: 0.24, height: 0.9, color: 0x7a6248, noseColor: 0x3a2a1a, shadow: 0.55 });
    this.dogActor.setLying(1); this.dogActor.roll.rotation.x = 0; this.dogActor.place(dogDef.x, level.terrainY(dogDef.x, dogDef.z) + 0.2, dogDef.z, 2.2); this.dog = { x: dogDef.x, z: dogDef.z };
    this.lblNpc = ui.makeLabel('Homesteader', true); this.lblDog = ui.makeLabel('Dog', false);

    this.currentLine = -1;
    this.portraitReady = fitHomesteader(this);

    // satchel pickup
    const sb = level.block('satchel'), st = level.trigger('t_satchel');
    this.satchel = { x: sb.x, z: sb.z, taken: false };
    this.satchelMesh = gfx.satchelVisual || new THREE.Mesh(new THREE.BoxGeometry(sb.sx, sb.sy, sb.sz), gfx.lambert(0x8a6a38, { emissive: 0x2a1c08 }));
    this.satchelMesh.position.set(sb.x, level.terrainY(sb.x, sb.z) + sb.sy / 2, sb.z); this.satchelMesh.rotation.y = sb.rot || 0; this.satchelMesh.frustumCulled = false; gfx.scene.add(this.satchelMesh);
    this.satchelGlow = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), gfx.basic(0xffc060)); this.satchelGlow.frustumCulled = false; gfx.scene.add(this.satchelGlow);
    this.satchelR = st.r;

    bus.on('foeDied', (d) => this.onFoeDied(d.foe));
    bus.on('respawned', () => this.onRespawn());
    this.refresh();
  }

  // after a respawn the living enemies went back to sleep: let their triggers fire again
  onRespawn() {
    for (const id of Array.from(this.started)) if (!this.foes.pocketCleared(id)) this.started.delete(id);
    if (this.foes.boss.state !== 'dead') this.bossSeen = false;
    this.refresh();
  }

  setCheckpoint(x, z, yaw, quiet) { this.checkpoint = { x, z, yaw }; if (!quiet) this.ui.toast('Checkpoint reached'); }

  onFoeDied(foe) {
    if (foe.pocket && foe.pocket !== 'boss' && this.foes.pocketCleared(foe.pocket)) {
      const pk = this.level.data.path.pockets.find((p) => p.id === foe.pocket);
      if (pk) { const z = pk.z1 - 2.5; this.setCheckpoint(this.level.pathXAtZ(z), z, Math.PI); }
    }
    this.refresh();
  }

  async talk() {
    if (this.talking) return; this.talking = true; this.ui.hideHint();
    const name = 'Homesteader';
    const say = i => { this.currentLine = i; this.portrait?.say(i); };
    if (!this.accepted) {
      // v16: his recorded intro (assets/audio/qg_intro.m4a), text chunks synced to the voice, auto-advancing
      await this.ui.voicedDialogue(name, INTRO_CUES, "I'll look into it", this.voice, say);
      this.accepted = true; this.level.gate.open = true; this.ui.toast('Quest started: A "Killed" Dog');
    } else {
      // revisit line: no recording, shown as a speech bubble that fades out by itself
      say(8);
      this.ui.bubble(name, 'Down the trail. The old house. Please.');
      await new Promise((r) => setTimeout(r, 4000)); this.ui.bubbleFade();
    }
    say(-1);
    this.talking = false; this.refresh();
  }

  onTap(x, y) {
    const p = this.ui.sc, pl = this.player;
    this.camera.worldToScreen(this.npc.x, this.npc.y + 1.0, this.npc.z, p);
    if (Math.hypot(p.x - x, p.y - y) < CFG.quest.tapRadiusPx) {
      if (Math.hypot(pl.x - this.npc.x, pl.z - this.npc.z) <= CFG.quest.tapRangeM) { this.talk(); } else this.ui.toast('Move closer to talk');
      return true;
    }
    return false;
  }

  objectives() {
    const trashTotal = this.foes.trashTotal(), left = this.foes.trashLeft(), boss = this.foes.boss;
    return [
      { t: 'Talk to the homesteader', done: this.accepted },
      { t: 'Follow the trail to the old house', done: this.reachedHouse || this.started.size > 0 },
      { t: 'Put down the stirred dead (' + (trashTotal - left) + '/' + trashTotal + ')', done: left === 0 },
      { t: 'Find what killed the dog', done: boss.state === 'dead' }
    ];
  }
  refresh() {
    const o = this.objectives();
    this.ui.setTracker({ title: 'A "Killed" Dog', objs: o.filter((_, i) => i === 0 || o[i - 1].done || o[i].done), items: this.satchel.taken || this.accepted ? this.items : null });
  }
  target() {
    const o = this.objectives(), pl = this.player;
    if (!o[0].done) return this.npc;
    if (!o[1].done) { const t = this.level.trigger('t_enemy_house'); return { x: t.x, z: t.z }; }
    if (!o[2].done) { const f = this.foes.nearestAlive(pl.x, pl.z); if (f && f.kind === 'trash') return f; const t = this.level.trigger('t_pocket_c'); return { x: t.x, z: t.z }; }
    if (!o[3].done) return this.foes.boss;
    return null;
  }

  update(dt, time) {
    const pl = this.player, ui = this.ui, lvl = this.level, cam = this.camera;
    this.portrait?.update();
    // markers + labels
    this.marker.visible = !this.accepted; this.lblNpc.classList.toggle('q', !this.accepted); this.marker.position.set(this.npc.x + 0.42, this.npc.y + 2.39 + Math.sin(time * 3) * 0.04, this.npc.z); this.marker.rotation.y = Math.sin(time * 2) * 0.16;
    this.satchelMesh.visible = !this.satchel.taken; this.satchelGlow.visible = !this.satchel.taken;
    this.satchelGlow.position.set(this.satchel.x, lvl.terrainY(this.satchel.x, this.satchel.z) + 0.9 + Math.sin(time * 3) * 0.08, this.satchel.z); this.satchelGlow.rotation.y = time * 2;
    const p = ui.sc;
    cam.worldToScreen(this.npc.x, this.npc.y + 2.0, this.npc.z, p);
    const nx=p.x, ny=p.y;
    ui.place(this.lblNpc, nx, ny, p.vis && !ui.bubbleOn);
    if (ui.bubbleOn) { cam.worldToScreen(this.npc.x, this.npc.y + 2.75, this.npc.z, p); ui.placeBubble(p.x, p.y, p.vis); }   // v16 speech bubble above his name
    cam.worldToScreen(this.dog.x, lvl.terrainY(this.dog.x, this.dog.z) + 0.8, this.dog.z, p);
    const nearName=Math.abs(p.x-nx)<74 && Math.abs(p.y-ny)<17;
    ui.place(this.lblDog,p.x,nearName?ny-17:p.y,p.vis && !ui.bubbleOn);

    if (!pl.alive) return;
    // walk up to the NPC -> dialogue (first time only; later by tapping)
    if (!this.accepted && !this.talking && Math.hypot(pl.x - this.npc.x, pl.z - this.npc.z) < CFG.quest.npcTalkRadius) this.talk();
    // gate before the quest starts
    this.gateToastT -= dt;
    if (!lvl.gate.open && pl.z < lvl.gate.z + 1.0 && this.gateToastT <= 0) { ui.toast('Talk to the homesteader first'); this.gateToastT = 4; }
    // trigger circles
    for (const t of lvl.data.triggers) {
      if (t.r === undefined || t.x === undefined) continue;
      if (Math.hypot(pl.x - t.x, pl.z - t.z) > t.r) continue;
      if (t.kind === 'encounter_start' && t.id.startsWith('t_pocket_') && this.accepted) { const id = 'pocket_' + t.id.slice(9); if (!this.started.has(id)) { this.started.add(id); this.foes.wakePocket(id); this.refresh(); } }
      else if (t.id === 't_arena_enter' && this.accepted && !this.bossSeen) { this.bossSeen = true; this.foes.boss.wake(0.2); ui.toast('Something is rising from the pile...'); }
      else if (t.id === 't_enemy_house' && !this.reachedHouse) { this.reachedHouse = true; this.refresh(); }
      else if (t.id === 't_voice' && !this.fired.has(t.id)) { this.fired.add(t.id); ui.toast('A child\'s voice, far off, from inside the pile...'); }
    }
    // satchel
    if (!this.satchel.taken && Math.hypot(pl.x - this.satchel.x, pl.z - this.satchel.z) < this.satchelR) {
      this.satchel.taken = true; this.items.push('Family\'s satchel'); ui.toast('Picked up: the family\'s satchel (quest item)'); this.refresh(); bus.emit('satchel', {});
    }
    // compass
    const tg = this.target();
    if (tg) { const dx = tg.x - pl.x, dz = tg.z - pl.z; ui.setCompass(Math.atan2(dx, -dz) - (this.camera.yaw || 0), Math.hypot(dx, dz)); } else ui.setCompass(null);
  }
}
