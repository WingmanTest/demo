// Player death flow: 0 HP -> Last Stand (downed, stays on the ground, timer) -> death -> fade -> respawn fully restored at the last checkpoint.
// Scripted variant (pile collapse): NO Last Stand. Overrides an active routine Last Stand, bypasses One More Breath,
// plays ONLY the two locked First Reprieve lines in order, persists flag_first_reprieve_seen, then hands off to Southern Road dawn.
import { CFG } from 'sh/config';
import { bus } from 'sh/events';
import { wait } from 'sh/util';

export const REPRIEVE_LINES = ['There you are...', "Not yet. I'm not ready to keep you..."];

export class DeathFlow {
  constructor(o) {
    Object.assign(this, o); // player, ui, foes, quest, camera, questEngine
    this.state = 'alive'; this.t = 0; this.total = 1; this.scripted = false; this.deaths = 0;
    this._reprievePlayed = false;
    bus.on('playerZeroHp', () => this.onZero(false));
    bus.on('playerHit', () => this.ui.hurt());
  }

  onZero(scripted) {
    if (scripted) {   // the collapse kills outright (also overrides a routine Last Stand that happens to be running)
      if (this.state === 'dying') return;
      const overrodeLastStand = this.state === 'lastStand' && !this.scripted;
      this.state = 'lastStand'; this.scripted = true;
      const p = this.player; p.hp = 0; p.locked = false; p.setDowned(false);
      this.foes.dropAggro();
      this.ui.lastStand(false);
      this.questEngine?.recordEvent('prologue:collapse_death', {
        overrodeLastStand,
        bypassedOneMoreBreath: true,
      });
      this.die();
      return;
    }
    if (this.state !== 'alive') return;
    this.state = 'lastStand'; this.scripted = false;
    this.total = this.t = CFG.player.lastStand.time;
    const p = this.player; p.hp = 0; p.locked = false; p.setDowned(true);
    // A fallen host must not reset a camp that is still fighting other players.
    if (this.field) { this.field.begin(); return; }
    this.foes.dropAggro();
    this.ui.toast('One More Breath');
    this.questEngine?.recordEvent('prologue:ordinary_down', { lastStandSec: this.total });
  }

  startScripted() { this.onZero(true); }

  update(dt) {
    if (this.state !== 'lastStand') return;
    if (this.field && !this.scripted) return this.field.tick();
    this.t -= dt; this.ui.lastStand(true, Math.max(0, this.t / this.total), Math.max(0, this.t), this.scripted);
    if (this.t <= 0) this.die();
  }

  async die() {
    if (this.state !== 'lastStand') return;
    this.state = 'dying'; const p = this.player, ui = this.ui, R = CFG.respawn;
    p.locked = true; p.state = 'dead'; ui.lastStand(false); this.deaths++;
    if (this.scripted) {
      if (this._reprievePlayed) return;
      this._reprievePlayed = true;
      await wait(CFG.player.scriptedDeathHold);   // let the Death clip play out before the fade
      await ui.fade(1, 1.6);
      let earlyTaps = 0;
      await ui.reprieve(REPRIEVE_LINES, {
        onStart: () => this.questEngine?.recordEvent('prologue:reprieve_start', {
          speakerUiLabel: 'Shadowed Figure',
          shadowedOnly: true,
          responseMenuForbidden: true,
          expectedLineCount: REPRIEVE_LINES.length,
        }),
        onLine: (idx, line) => this.questEngine?.recordFirstReprieveLine(idx, line),
        onEarlyTap: () => {
          earlyTaps++;
          this.questEngine?.recordEvent('prologue:reprieve_early_tap_ignored', { count: earlyTaps });
        },
        onReady: () => this.questEngine?.recordEvent('prologue:reprieve_ready_for_continue', { earlyTaps }),
        onContinue: () => this.questEngine?.recordEvent('prologue:reprieve_continue', { earlyTaps }),
      });
      // Persist flag_first_reprieve_seen BEFORE navigation so reload cannot replay Reprieve or skip dawn reward.
      this.questEngine?.recordFirstReprieveComplete();
      // Smooth hand-off into the open world: no end-card menu. The Reprieve screen lifts away onto the black fade, a black
      // cover goes up, and the open world loads with the black carried across the navigation (see index.html arrival script).
      const cover = document.getElementById('arriveblack');
      if (cover) { cover.style.transition = 'none'; cover.style.opacity = '1'; document.documentElement.classList.add('arriveow'); }
      await ui.fade(1, 0.01);
      await wait(0.35);
      try { sessionStorage.setItem('sh_arrive_ow', '1'); } catch (e) {}
      const u = new URL(location.href);
      u.searchParams.set('world', '1'); u.searchParams.set('arrive', 'prologue');
      for (const k of ['at', 'zone', 'mode', 'tp']) u.searchParams.delete(k);
      location.replace(u.toString());
      return;
    }
    await ui.fade(1, R.fadeOut, 'Again, huh?');
    await wait(R.holdText);
    if (this.field) {
      this.field.respawn();
      this.state = 'alive';
      await ui.fade(0, R.fadeIn, '');
      bus.emit('respawned', {});
      return;
    }
    const cp = this.quest.checkpoint;
    p.teleport(cp.x, cp.z, cp.yaw); p.fullRestore(); p.locked = false; this.foes.resetLiving();
    this.camera.y = this.player.level.terrainY(cp.x, cp.z);
    await ui.fade(0, R.fadeIn, '');
    this.state = 'alive';
    this.questEngine?.recordEvent('prologue:ordinary_respawn', { checkpoint: cp });
    bus.emit('respawned', {});
  }
}
