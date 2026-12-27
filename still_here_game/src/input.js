// Touch + keyboard input (v2 layout).
// Bottom-right cluster: a FIXED analog joystick inside the big circle, small slots around it (1 weapon skill + 3 class skills, HUD v3 arc; basic attack is automatic),
// and a modest ultimate button just above. Nothing sits bottom-left.
// Dodge is gesture-only: a quick flick anywhere outside the joystick/buttons, or a quick flick-and-release on the joystick.
import { CFG } from 'sh/config';
import { clamp } from 'sh/util';

const $ = (id) => document.getElementById(id);
const ICON = {
  wpn: '<svg viewBox="0 0 24 24"><path d="M5 3.5h10v7H5zM10 10.5V21M5 7h10"/></svg>',
  c1: '<svg viewBox="0 0 24 24"><path d="M3.5 16a8.5 8.5 0 0 1 17 0M7 16a5 5 0 0 1 10 0M12 16v5"/></svg>',
  c2: '<svg viewBox="0 0 24 24"><path d="M12 3c3 4 5 6.5 5 10a5 5 0 0 1-10 0c0-3.5 2-6 5-10z"/></svg>',
  c3: '<svg viewBox="0 0 24 24"><path d="M4 20L20 4M9 4h11v11"/></svg>',
  ult: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.6 6.4 6.9.5-5.3 4.5 1.7 6.7L12 16.9 6.1 20.6l1.7-6.7L2.5 9.4l6.9-.5z"/></svg>'
};
// Fixed vector artwork. Other classes retain the slot glyph until they have bespoke art.
const GLYPH = {
  w_hammer: 'M3 8l5-6 12 10-5 6zM6 10l5-6m1 11 5-6M9 13l-6 7 2 2 6-7M14 21h7',
  w_sword: 'M7 14L18 3l4-1-1 5-11 10M4 12l8 8M8 16l-6 6M13 13l5-6',
  w_greatsword: 'M6 14L16 3l6-1-1 6-11 10M3 11l10 10M7 17l-5 5M9 15l9-9',
  w_spear: 'M2 22L16 8M10 10l5 1 1 4 6-13zM4 16l4 4',
  w_cleaver: 'M2 21l10-11M8 5l11 11 3-6L12 2zM6 8l9 9m-4-5-7 10',
  c_burden_brace: 'M3 5l9-3 9 3-1 8-3 5-5 4-5-4-3-5zM7 8l5-2 5 2-5 10zM12 6v12',
  c_burden_slam: 'M12 2v12m-5-5 5 6 5-6M3 11l4 5-5 2 9 3m10-10-4 5 5 2-7 2',
  c_burden_cry: 'M12 3l4 8-4 9-4-9zM5 6q-6 5 0 11M19 6q6 5 0 11M12 7v6',
  c_burden_heave: 'M3 16l9-12 9 12-9-5zM5 20l7-5 7 5',
  c_burden_share: 'M4 7l8-4 8 4M4 7v5m16-5v5M1 12h6l-3 5zm16 0h6l-3 5zM12 3v18m-5 0h10',
  u_burden: 'M12 1l4 7-4 8-4-8zM3 5l4 10 5 7 5-7 4-10M2 14l4 6m16-6-4 6'
};
// Keep the icon with the technique when it moves to another button.
const symbols={
  shield:GLYPH.c_burden_brace, clang:GLYPH.c_burden_cry, charge:GLYPH.c_burden_heave,
  quake:GLYPH.c_burden_slam, edge:GLYPH.w_sword,
  mend:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  ring:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M7 12l5-6 5 6-5 6z',
  bond:'M8 16l8-8M9 10l5-6a4 4 0 0 1 6 6l-5 5M15 14l-5 6a4 4 0 0 1-6-6l5-5',
  mark:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M12 7l4 5-4 5-4-5z',
  drop:'M12 2q-14 18 0 20Q26 20 12 2M9 14q-1 3 2 4',
  pair:'M7 4L2 12l5 8 5-8zM17 4l-5 8 5 8 5-8z',
  cross:'M5 3l15 16m-5-2 4-4M19 3L4 19m5-2-4-4',
  scatter:'M3 20L7 9l3 4zm9-10L9 3h6zm9 10L14 13l3-4z'
};
for(const [key,ids] of Object.entries({
  shield:'resonant_shield keeper_ward bonded_ally',clang:'resonant_chord bonded_grief pursuer_pace',
  charge:'pursuer_run keeper_rebuke remnant_ash',quake:'resonant_shock pursuer_stride siphon_thin',
  edge:'remnant_cut',mend:'keeper_mend resonant_words siphon_pour',ring:'resonant_ring keeper_circle siphon_hollow',
  bond:'bonded_bond remnant_stays',mark:'pursuer_mark keeper_vigil',drop:'siphon_draw',
  pair:'remnant_beside siphon_share',cross:'bonded_sever',scatter:'remnant_scatter pursuer_gap bonded_pull'
})) for(const id of ids.split(' ')) GLYPH['c_'+id]=symbols[key];
const ARC = [{ id: 'c1', ang: 165 }, { id: 'c2', ang: 205 }, { id: 'wpn', ang: 245 }, { id: 'c3', ang: 285 }]; // HUD v3 arc, now around the joystick
const ARC_R = 86, SMALL = 48, ULT = 42, STICK_R = 40;

export class Input {
  constructor() {
    this.move = { x: 0, y: 0, mag: 0 }; this.sMove = { x: 0, y: 0, mag: 0 }; this.events = []; this.enabled = true;
    this.btns = {}; this.stickId = null; this.swipe = null; this.knob = $('jknob'); this.base = $('jbase');
    this.buildCluster(); this.bindStick(); this.bindSwipe(); this.bindDialogueStick();
    // no scroll / pinch / long-press callouts
    // Scrollable overlays (Bag/Stats drawer, NPC dialogue, travel map) keep native iOS scrolling: never cancel their touches.
    const inScrollable = (e) => { const t = e.target; return !!(t && t.closest && t.closest('#lootPanel, #rsDrawer, #rsDlg, #rsq, #svDlg, #cfDlg, #nmMap, #socialSheet, #mmoChatFull')); };
    document.addEventListener('touchmove', (e) => { if (inScrollable(e)) return; e.preventDefault(); }, { passive: false });
    document.addEventListener('touchstart', (e) => { if (e.touches.length > 1 && !inScrollable(e)) e.preventDefault(); }, { passive: false });
    ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu', 'selectstart', 'dragstart'].forEach((t) => document.addEventListener(t, (e) => { if (inScrollable(e)) return; e.preventDefault(); }));
  }

  buildCluster() {
    const wrap = $('cluster');
    const mk = (id, cls, label) => {
      const b = document.createElement('button'); b.className = 'sk ' + cls; b.setAttribute('aria-label', label);
      b.innerHTML = ICON[id] + '<div class="cd"></div><div class="num"></div>'; this.btns[id] = { el: b, cd: b.querySelector('.cd'), num: b.querySelector('.num') };
      const press = (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('down'); this.events.push({ type: 'skill', id }); };
      const rel = () => b.classList.remove('down');
      b.addEventListener('pointerdown', press); b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('pointerleave', rel);
      return b;
    };
    // Auto-attack (Dec 15 backlog): basic swings happen on their own (player.js); every button here is a skill.
    // Skill wheel, bottom to top: c1 weapon skill, c2 class skill 1, wpn class skill 2, c3 class skill 3, ult ultimate.
    for (const m of ARC) {
      const b = mk(m.id, 'small locked', (m.id === 'c1' ? 'weapon skill' : 'class skill') + ' slot (placeholder)'); const a = m.ang * Math.PI / 180;
      b.style.left = (ARC_R * Math.cos(a) - SMALL / 2) + 'px'; b.style.top = (ARC_R * Math.sin(a) - SMALL / 2) + 'px'; wrap.appendChild(b);
    }
    // modest ultimate: just above the arc, over the top-right slot, clear of the joystick
    const u = mk('ult', 'ult locked', 'ultimate (placeholder)'); const a285 = 285 * Math.PI / 180;
    u.style.left = (ARC_R * Math.cos(a285) - ULT / 2 + 4) + 'px'; u.style.top = (ARC_R * Math.sin(a285) - SMALL / 2 - ULT - 6) + 'px'; wrap.appendChild(u);
  }

  setSkill(id, skill, locked, fired) {
    const b = this.btns[id]; if (!b) return;
    if (b.skill !== skill || b.locked !== locked) {
      b.skill = skill; b.locked = locked;
      const icon = GLYPH[skill?.id];
      b.el.querySelector('svg').outerHTML = icon ? '<svg viewBox="0 0 24 24"><path d="' + icon + '"/></svg>' : ICON[id];
      b.el.dataset.owSkill = skill?.id || '';
      b.el.dataset.unlock = skill ? 'Lv ' + skill.unlockLevel : '—';
      b.el.classList.toggle('locked', locked);
      b.el.title = skill ? skill.name + (locked ? ' · Unlocks at level ' + skill.unlockLevel : '') : 'Empty slot';
      b.el.setAttribute('aria-label', b.el.title);
    }
    if (b.fired !== fired) { b.fired = fired; b.el.classList.toggle('fired', fired); }
  }

  setCooldown(id, frac, text) {
    const b = this.btns[id]; if (!b) return;
    const pct = Math.round(100 * clamp(frac, 0, 1));
    if (b.pct !== pct) { b.pct = pct; b.cd.style.setProperty('--p', pct + '%'); }
    const label = text || '';
    if (b.label !== label) {
      if (!!b.label !== !!label) b.el.classList.toggle('cooling', !!label);
      b.label = label; b.num.textContent = label;
    }
  }

  // ---- fixed joystick (the big circle) ----
  bindStick() {
    const hit = $('jhit'), D = CFG.player.dodge; let center = { x: 0, y: 0 }, st = null;
    const setStick = (px, py) => {
      let dx = px - center.x, dy = py - center.y; const l = Math.hypot(dx, dy); if (l > STICK_R) { dx *= STICK_R / l; dy *= STICK_R / l; }
      this.knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      const m = Math.min(1, Math.hypot(dx, dy) / STICK_R), dead = m < 0.12 ? 0 : (m - 0.12) / 0.88, a = Math.atan2(dy, dx);
      this.sMove.x = Math.cos(a) * dead; this.sMove.y = Math.sin(a) * dead; this.sMove.mag = dead;
      if (st && m > st.peak) { st.peak = m; st.pdx = dx; st.pdy = dy; }
    };
    hit.addEventListener('pointerdown', (e) => {
      e.preventDefault(); if (this.stickId !== null || !this.enabled) return;
      this.stickId = e.pointerId; try { hit.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointers in tests */ }
      const r = this.base.getBoundingClientRect(); center = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      st = { t: performance.now(), peak: 0, pdx: 0, pdy: 0 }; this.base.classList.add('on'); setStick(e.clientX, e.clientY);
    });
    hit.addEventListener('pointermove', (e) => { if (e.pointerId === this.stickId) { e.preventDefault(); setStick(e.clientX, e.clientY); } });
    const end = (e) => {
      if (e.pointerId !== this.stickId) return;
      // quick flick-and-release on the stick = roll that way (a held push is just movement, so walking never misfires)
      if (e.type === 'pointerup' && st && performance.now() - st.t <= D.flickMs && st.peak >= D.flickMin) this.events.push({ type: 'dodge', dx: st.pdx, dz: st.pdy, flick: true });
      st = null; this.stickId = null; this.sMove.x = this.sMove.y = this.sMove.mag = 0; this.knob.style.transform = 'translate(0,0)'; this.base.classList.remove('on');
    };
    hit.addEventListener('pointerup', end); hit.addEventListener('pointercancel', end);
    // stuck-joystick guard: if the release never reaches the stick (lost capture, iOS system gesture, app switch), end it anyway
    const endAny = (e) => { if (this.stickId !== null && (e.pointerId === undefined || e.pointerId === this.stickId)) end({ pointerId: this.stickId, type: e.type === 'pointerup' ? 'pointerup' : 'pointercancel' }); };
    window.addEventListener('pointerup', endAny); window.addEventListener('pointercancel', endAny); hit.addEventListener('lostpointercapture', endAny);
    window.addEventListener('blur', endAny); document.addEventListener('visibilitychange', () => { if (document.hidden) endAny({ type: 'pointercancel' }); });
  }

  // ---- swipe anywhere (outside joystick + buttons) = dodge in the flick direction; short taps are passed on (NPC / enemy lock) ----
  bindSwipe() {
    const z = $('zoneS'), SW = CFG.player.dodge;
    z.addEventListener('pointerdown', (e) => { e.preventDefault(); this.swipe = this.swipe || { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), done: false }; if (this.swipe.id === e.pointerId) { try { z.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointers in tests */ } } });
    z.addEventListener('pointermove', (e) => {
      const s = this.swipe; if (!s || e.pointerId !== s.id || s.done || !this.enabled) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (Math.hypot(dx, dy) > SW.swipePx && performance.now() - s.t < SW.swipeMs) { s.done = true; this.events.push({ type: 'dodge', dx, dz: dy, swipe: true }); }
      // slow drag on the world = orbit the camera (quick flicks above stay dodges). Touch-only, no keyboard.
      if (!s.done && !s.orbit && Math.hypot(dx, dy) > 12 && performance.now() - s.t >= SW.swipeMs && this.camera && this.camera.orbitDrag) { s.orbit = true; s.lx = e.clientX; s.ly = e.clientY; }
      if (s.orbit) { this.camera.orbitDrag(e.clientX - s.lx, e.clientY - s.ly); s.lx = e.clientX; s.ly = e.clientY; }
    });
    const end = (e) => {
      const s = this.swipe; if (!s || e.pointerId !== s.id) return;
      if (s.orbit && this.camera && this.camera.endOrbit) this.camera.endOrbit();
      if (e.type === 'pointerup' && !s.done && !s.orbit && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 12 && performance.now() - s.t < 300) this.events.push({ type: 'tap', x: e.clientX, y: e.clientY });
      this.swipe = null;
    };
    z.addEventListener('pointerup', end); z.addEventListener('pointercancel', end);
  }

  poll() {
    // Touch-only (iPhone): movement comes from the fixed joystick.
    if (!this.enabled) { this.move.x = this.move.y = this.move.mag = 0; return this.move; }
    this.move.x = this.sMove.x; this.move.y = this.sMove.y; this.move.mag = this.sMove.mag;
    return this.move;
  }
  drain() { const e = this.events; this.events = []; return this.enabled ? e : []; }
  setEnabled(on) { this.enabled = on; if (!on) { this.events = []; } }

  // Open-world quest dialogue panels (#rsDlg / #svDlg) sit over the bottom-right joystick. While one is open, a touch that starts
  // inside the joystick circle but not on a dialogue button drives the joystick underneath (dialogue choices stay tappable).
  bindDialogueStick() {
    let relay = null;
    const panelOf = (t) => (t && t.closest) ? t.closest('#rsDlg, #svDlg') : null;
    const send = (type, e) => { const hit = $('jhit'); hit.dispatchEvent(new PointerEvent(type, { pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY, bubbles: true, cancelable: true })); };
    document.addEventListener('pointerdown', (e) => {
      if (!e.isTrusted || relay !== null || !this.enabled || !panelOf(e.target)) return;
      if (e.target.closest('button')) return;
      const r = $('jhit').getBoundingClientRect();
      if (Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) > r.width / 2) return;
      relay = e.pointerId; this.dialogueStick = true; send('pointerdown', e);
    }, true);
    document.addEventListener('pointermove', (e) => { if (e.isTrusted && relay !== null && e.pointerId === relay) send('pointermove', e); }, true);
    const up = (e) => { if (e.isTrusted && relay !== null && e.pointerId === relay) { send(e.type === 'pointercancel' ? 'pointercancel' : 'pointerup', e); relay = null; setTimeout(() => { this.dialogueStick = false; }, 0); } };
    document.addEventListener('pointerup', up, true); document.addEventListener('pointercancel', up, true);
  }
}
