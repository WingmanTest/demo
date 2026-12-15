// Touch + keyboard input. Right: floating analog joystick (big bottom-right zone). Left: swipe-to-dodge zone.
// Bottom-left: HUD v3 mirrored: 4 small slots (weapon = attack, 3 class placeholders) arc around the corner ultimate placeholder, plus a dodge button.
import { CFG } from 'sh/config';
import { clamp } from 'sh/util';

const $ = (id) => document.getElementById(id);
const ICON = {
  wpn: '<svg viewBox="0 0 24 24"><path d="M5 3.5h10v7H5zM10 10.5V21M5 7h10"/></svg>',
  c1: '<svg viewBox="0 0 24 24"><path d="M3.5 16a8.5 8.5 0 0 1 17 0M7 16a5 5 0 0 1 10 0M12 16v5"/></svg>',
  c2: '<svg viewBox="0 0 24 24"><path d="M12 3c3 4 5 6.5 5 10a5 5 0 0 1-10 0c0-3.5 2-6 5-10z"/></svg>',
  c3: '<svg viewBox="0 0 24 24"><path d="M4 20L20 4M9 4h11v11"/></svg>',
  ult: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.6 6.4 6.9.5-5.3 4.5 1.7 6.7L12 16.9 6.1 20.6l1.7-6.7L2.5 9.4l6.9-.5z"/></svg>',
  dodge: '<svg viewBox="0 0 24 24"><path d="M4 12h12M11 6l6 6-6 6M19 5v14"/></svg>'
};
const MIRROR = [{ id: 'c1', ang: 15 }, { id: 'c2', ang: -25 }, { id: 'wpn', ang: -65 }, { id: 'c3', ang: -105 }]; // v3 arc (165/205/245/285) mirrored to the left corner

export class Input {
  constructor() {
    this.move = { x: 0, y: 0, mag: 0 }; this.events = []; this.enabled = true; this.keys = {};
    this.btns = {}; this.stickId = null; this.swipe = null; this.R = 44; this.stickEl = $('stick'); this.knob = this.stickEl.querySelector('.knob');
    this.sMove = { x: 0, y: 0, mag: 0 };
    this.buildButtons(); this.bindZones(); this.bindKeys();
    // no scroll / pinch / long-press callouts
    document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    document.addEventListener('touchstart', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
    ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu', 'selectstart', 'dragstart'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault()));
    let lastEnd = 0; document.addEventListener('touchend', (e) => { const n = Date.now(); if (n - lastEnd < 320) e.preventDefault(); lastEnd = n; }, { passive: false });
  }

  buildButtons() {
    const wrap = $('skills'), R = 76;
    const mk = (id, small, locked, label) => {
      const b = document.createElement('button'); b.className = 'sk ' + (small ? 'small ' : 'ult ') + (id === 'wpn' ? 'wpn' : '') + (locked ? ' locked' : ''); b.setAttribute('aria-label', label || id);
      b.innerHTML = ICON[id] + '<div class="cd"></div><div class="num"></div>'; this.btns[id] = { el: b, cd: b.querySelector('.cd'), num: b.querySelector('.num'), locked };
      const press = (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('down'); this.events.push({ type: locked ? 'locked' : (id === 'wpn' ? 'attack' : id), id }); };
      const rel = () => b.classList.remove('down');
      b.addEventListener('pointerdown', press); b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('pointerleave', rel);
      return b;
    };
    wrap.appendChild(mk('ult', false, true, 'ultimate (placeholder)'));
    for (const m of MIRROR) {
      const b = mk(m.id, true, m.id !== 'wpn', m.id === 'wpn' ? 'attack' : 'skill slot (placeholder)'); const a = m.ang * Math.PI / 180;
      b.style.left = (44 + R * Math.cos(a) - 24) + 'px'; b.style.top = (44 + R * Math.sin(a) - 24) + 'px'; wrap.appendChild(b);
    }
    // dodge button
    const d = document.createElement('button'); d.className = 'sk dodge'; d.setAttribute('aria-label', 'dodge'); d.innerHTML = ICON.dodge + '<div class="cd"></div><div class="lb">DODGE</div>';
    this.btns.dodge = { el: d, cd: d.querySelector('.cd'), num: null };
    d.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); d.classList.add('down'); this.events.push({ type: 'dodge', dx: 0, dz: 0, button: true }); });
    const rel = () => d.classList.remove('down'); d.addEventListener('pointerup', rel); d.addEventListener('pointercancel', rel); d.addEventListener('pointerleave', rel);
    document.body.appendChild(d);
  }

  setCooldown(id, frac, text) { const b = this.btns[id]; if (!b) return; b.cd.style.setProperty('--p', (100 * clamp(frac, 0, 1)) + '%'); if (b.num) b.num.textContent = text || ''; }

  bindZones() {
    const zr = $('zoneR'), zl = $('zoneL'), SW = CFG.player.dodge;
    // ---- joystick ----
    let ox = 0, oy = 0, tap = null;
    const setStick = (px, py) => {
      let dx = px - ox, dy = py - oy; const l = Math.hypot(dx, dy); if (l > this.R) { dx *= this.R / l; dy *= this.R / l; }
      this.knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      const m = Math.min(1, Math.hypot(dx, dy) / this.R), dead = m < 0.12 ? 0 : (m - 0.12) / 0.88, a = Math.atan2(dy, dx);
      this.sMove.x = Math.cos(a) * dead; this.sMove.y = Math.sin(a) * dead; this.sMove.mag = dead;
    };
    zr.addEventListener('pointerdown', (e) => {
      e.preventDefault(); tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
      if (this.stickId !== null || !this.enabled) return;
      this.stickId = e.pointerId; zr.setPointerCapture(e.pointerId);
      const w = innerWidth, h = innerHeight; ox = clamp(e.clientX, 66, w - 66); oy = clamp(e.clientY, 66, h - 66);
      this.stickEl.style.left = ox + 'px'; this.stickEl.style.top = oy + 'px'; this.stickEl.classList.add('on'); $('ghost').classList.add('hide'); this.knob.style.transform = 'translate(0,0)';
      setStick(e.clientX, e.clientY);
    });
    zr.addEventListener('pointermove', (e) => { if (e.pointerId === this.stickId) { e.preventDefault(); setStick(e.clientX, e.clientY); if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 12) tap.moved = true; } });
    const endStick = (e) => {
      if (e.pointerId !== this.stickId) return;
      this.stickId = null; this.sMove.x = this.sMove.y = this.sMove.mag = 0; this.stickEl.classList.remove('on');
      if (e.type === 'pointerup' && tap && !tap.moved && performance.now() - tap.t < 300) this.events.push({ type: 'tap', x: e.clientX, y: e.clientY });
      tap = null;
    };
    zr.addEventListener('pointerup', endStick); zr.addEventListener('pointercancel', endStick);
    // ---- swipe to dodge (left zone) + taps ----
    zl.addEventListener('pointerdown', (e) => { e.preventDefault(); this.swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), done: false }; zl.setPointerCapture(e.pointerId); });
    zl.addEventListener('pointermove', (e) => {
      const s = this.swipe; if (!s || e.pointerId !== s.id || s.done || !this.enabled) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (Math.hypot(dx, dy) > SW.swipePx && performance.now() - s.t < SW.swipeMs) { s.done = true; this.events.push({ type: 'dodge', dx, dz: dy, swipe: true }); }
    });
    const endSw = (e) => {
      const s = this.swipe; if (!s || e.pointerId !== s.id) return;
      if (e.type === 'pointerup' && !s.done && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 12 && performance.now() - s.t < 300) this.events.push({ type: 'tap', x: e.clientX, y: e.clientY });
      this.swipe = null;
    };
    zl.addEventListener('pointerup', endSw); zl.addEventListener('pointercancel', endSw);
  }

  bindKeys() {
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase(); if (this.keys[k]) return; this.keys[k] = 1;
      if (k === 'j' || k === ' ') this.events.push({ type: 'attack', id: 'wpn' });
      if (k === 'k' || k === 'shift') this.events.push({ type: 'dodge', dx: 0, dz: 0, button: true });
    });
    addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = 0; });
  }

  poll() {
    const K = this.keys; let kx = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0), ky = (K.s || K.arrowdown ? 1 : 0) - (K.w || K.arrowup ? 1 : 0);
    if (!this.enabled) { this.move.x = this.move.y = this.move.mag = 0; return this.move; }
    if (kx || ky) { const l = Math.hypot(kx, ky); this.move.x = kx / l; this.move.y = ky / l; this.move.mag = 1; }
    else { this.move.x = this.sMove.x; this.move.y = this.sMove.y; this.move.mag = this.sMove.mag; }
    return this.move;
  }
  drain() { const e = this.events; this.events = []; return this.enabled ? e : []; }
  setEnabled(on) { this.enabled = on; if (!on) { this.events = []; } }
}
