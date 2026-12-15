// DOM HUD: vitals, quest tracker, compass, boss bar, toasts, dialogue, floating numbers, fades, Reprieve + end card.
import { bus } from 'sh/events';
import { wait } from 'sh/util';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor() {
    this.wui = $('wui'); this.pool = []; this.dnN = 0;
    this.sc = { x: 0, y: 0, vis: false };
    bus.on('damageNumber', (d) => { if (this.projector) this.damageNumber(d); });
  }
  setProjector(fn) { this.projector = fn; }

  setHp(hp, max) { $('hpf').style.width = (100 * hp / max) + '%'; $('hpt').textContent = Math.ceil(hp) + ' / ' + max; }
  toast(text) { const t = $('toast'), d = document.createElement('div'); d.textContent = text; t.appendChild(d); setTimeout(() => d.remove(), 3100); while (t.children.length > 3) t.firstChild.remove(); }

  setTracker(m) {
    const tr = $('tracker');
    if (!m) { tr.classList.remove('on'); return; }
    tr.classList.add('on'); $('qt').textContent = m.title;
    $('qo').innerHTML = m.objs.map((o) => '<div class="o' + (o.done ? ' done' : '') + '">' + o.t + '</div>').join('');
    $('qi').innerHTML = m.items ? 'Quest items: ' + (m.items.length ? m.items.map((i) => '<b>' + i + '</b>').join(', ') : '<span>none yet</span>') : '';
  }
  setCompass(angle, dist) {
    const tr = $('tr');
    if (angle === null) { tr.classList.remove('on'); return; }
    tr.classList.add('on'); $('cmp').firstChild.style.transform = 'rotate(' + angle + 'rad)'; $('cdist').textContent = Math.round(dist) + ' m';
  }
  bossBar(show, name, ratio) { const b = $('bossbar'); b.classList.toggle('on', !!show); if (show) { $('bossnm').textContent = name; $('bossf').style.width = (100 * Math.max(0, ratio)) + '%'; } }
  lastStand(show, ratio, secs, scripted) {
    const b = $('lsbar'); b.classList.toggle('on', !!show);
    if (show) { $('lsf').style.width = (100 * ratio) + '%'; $('lss').textContent = scripted ? '' : Math.ceil(secs) + ' s'; }
    $('vig').classList.toggle('down', !!show);
  }
  hurt() { const v = $('vig'); if (v.classList.contains('down')) return; v.classList.add('hurt'); void v.offsetWidth; setTimeout(() => v.classList.remove('hurt'), 90); }
  hideHint() { $('hint').style.opacity = 0; }

  // ---- world-anchored elements ----
  makeFoeBar(boss) { const e = document.createElement('div'); e.className = 'fb' + (boss ? ' boss' : ''); e.innerHTML = '<i></i>'; this.wui.appendChild(e); return { el: e, fill: e.firstChild }; }
  makeLabel(text, quest) { const e = document.createElement('div'); e.className = 'lbl' + (quest ? ' q' : ''); e.textContent = text; this.wui.appendChild(e); return e; }
  place(el, x, y, vis) { if (!vis) { el.style.display = 'none'; return; } el.style.display = 'block'; el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)' + (el.classList.contains('lbl') ? ' translate(-50%,-100%)' : ''); }
  damageNumber(d) {
    const p = this.projector(d.x, d.y, d.z, this.sc); if (!p.vis) return;
    const e = document.createElement('div'); e.className = 'dn ' + (d.kind || ''); e.textContent = d.text; e.style.left = p.x + 'px'; e.style.top = p.y + 'px';
    this.wui.appendChild(e); setTimeout(() => e.remove(), 900);
    if (this.wui.querySelectorAll('.dn').length > 14) this.wui.querySelector('.dn').remove();
  }

  // ---- dialogue (resolves when the player presses the final button) ----
  dialogue(name, lines, finalLabel) {
    return new Promise((res) => {
      const box = $('dlg'), btn = $('dbtn'); let i = 0;
      $('dwho').textContent = name; document.body.classList.add('dlg'); box.classList.add('on');
      const show = () => { $('dtx').textContent = lines[i]; btn.textContent = i < lines.length - 1 ? 'Continue' : (finalLabel || 'Close'); };
      show();
      btn.onclick = (e) => { e.stopPropagation(); if (i < lines.length - 1) { i++; show(); } else { box.classList.remove('on'); document.body.classList.remove('dlg'); btn.onclick = null; res(); } };
    });
  }
  get dialogueOpen() { return $('dlg').classList.contains('on'); }

  // ---- fades / flashes ----
  async fade(alpha, sec, text) {
    const f = $('fade'); f.style.transition = 'opacity ' + sec + 's'; $('fadetxt').textContent = text || $('fadetxt').textContent;
    f.classList.toggle('txt', !!text && alpha > 0.5); f.style.opacity = alpha; await wait(sec);
  }
  flash(alpha, sec) { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = alpha; void f.offsetWidth; f.style.transition = 'opacity ' + sec + 's'; f.style.opacity = 0; }

  // ---- Reprieve placeholder + hub end card ----
  async reprieve(lines) {
    const s = $('reprieve'), els = s.querySelectorAll('.ln'), apple = s.querySelector('svg'), tap = s.querySelector('.tap');
    els.forEach((e, i) => { e.textContent = lines[i] || ''; e.classList.remove('on'); }); apple.classList.remove('on'); tap.classList.remove('on');
    s.classList.add('on');
    await wait(0.8);
    for (let i = 0; i < els.length; i++) { els[i].classList.add('on'); await wait(i === els.length - 1 ? 1.2 : 2.2); }
    apple.classList.add('on'); await wait(1.2); tap.classList.add('on');
    await new Promise((res) => { const h = () => { s.removeEventListener('pointerup', h); res(); }; s.addEventListener('pointerup', h); });
    s.classList.remove('on');
  }
  endCard(onRestart) { $('endcard').classList.add('on'); $('restart').onclick = onRestart; }

  setFps(txt) { const f = $('fps'); f.style.display = 'block'; f.textContent = txt; }
}
