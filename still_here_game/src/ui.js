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

  setHp(hp, max) {
    const shown = Math.max(0, Math.ceil(hp));
    if (shown === this.shownHp && max === this.shownMax) return;
    this.shownHp = shown; this.shownMax = max;
    const ratio = Math.min(1, shown / Math.max(1, max));
    $('hpf').style.width = (100 * ratio) + '%';
    $('hpf').parentElement.classList.toggle('critical', ratio <= .25);
    $('hpt').textContent = shown + ' / ' + max;
  }
  toast(text, reward) {
    const host = $('toast'), row = document.createElement('div');
    if (reward) {
      row.className = 'reward20';
      const title = document.createElement('b'); title.textContent = reward;
      const body = document.createElement('span'); body.textContent = text;
      row.append(title, body);
    } else row.textContent = text;
    host.appendChild(row);
    setTimeout(() => row.remove(), 3100);
    while (host.children.length > 3) host.firstChild.remove();
  }

  setTracker(m) {
    const tr = $('tracker');
    if (!m) { tr.classList.remove('on'); return; }
    tr.classList.add('on'); $('qt').textContent = m.title;
    $('qo').innerHTML = m.objs.map((o) => '<div class="o' + (o.done ? ' done' : '') + '">' + o.t + '</div>').join('');
    $('qi').innerHTML = m.items ? 'Quest items: ' + (m.items.length ? m.items.map((i) => '<b>' + i + '</b>').join(', ') : '<span>none yet</span>') : '';
    // minimized-by-default tracker: first paint stays minimized; later content changes (an objective met / progress) auto-expand it
    const key = m.title + '|' + m.objs.map((o) => o.t + (o.done ? 1 : 0)).join('|') + '|' + (m.items || []).join(',');
    this.trackerModel = m;
    const qt = this.trackerToggle || (this.trackerToggle = makeTrackerToggle(tr, () => {
      const o = (this.trackerModel && this.trackerModel.objs) || [], all = this.questObjectiveCount || o.length, d = o.filter((x) => x.done).length; return 'Quest ' + d + '/' + Math.max(all, d);
    }));
    qt.update(key);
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

  // Data-driven branching dialogue reusing existing #dlg and #dlg button styles (no visual/CSS edits).
  // Supports optional choices, repeated-tap debounce, and walk-away cancellation via cancelDialogue().
  dialogueGraph(nodes, startId, hooks = {}) {
    return new Promise((res) => {
      const box = $('dlg'), btn = $('dbtn'), who = $('dwho'), tx = $('dtx');
      let done = false, locked = false, curId = startId, lastAct = 0;
      const choiceEls = [];
      const clearChoices = () => {
        while (choiceEls.length) { const el = choiceEls.pop(); el.remove(); }
        btn.style.display = '';
      };
      const cleanup = () => {
        done = true;
        clearChoices();
        box.classList.remove('on', 'vo');
        document.body.classList.remove('dlg');
        btn.onclick = null;
        this._dlgCancel = null;
      };
      const showNode = (id) => {
        if (done) return;
        const node = nodes[id];
        if (!node) { cleanup(); res('done'); return; }
        curId = id;
        locked = false;
        clearChoices();
        who.textContent = node.speaker || '';
        tx.textContent = node.text || '';
        document.body.classList.add('dlg');
        box.classList.add('on');
        if (hooks.onEnterNode) hooks.onEnterNode(id, node);
        if (Array.isArray(node.choices) && node.choices.length) {
          btn.style.display = 'none';
          node.choices.forEach((ch, idx) => {
            const cb = document.createElement('button');
            cb.type = 'button';
            cb.dataset.dlgChoice = ch.id || String(idx);
            cb.textContent = ch.label;
            cb.onclick = (e) => {
              e.stopPropagation();
              const now = performance.now();
              if (done || locked || now - lastAct < 180) return;
              lastAct = now;
              locked = true;
              if (hooks.onChoice) hooks.onChoice(id, idx, ch);
              if (ch.cancel) { cleanup(); res('left:' + id); }
              else if (ch.next && nodes[ch.next]) showNode(ch.next);
              else { cleanup(); res('done'); }
            };
            box.appendChild(cb);
            choiceEls.push(cb);
          });
        } else {
          btn.style.display = '';
          btn.textContent = node.buttonLabel || (node.next ? 'Continue' : 'Close');
          btn.onclick = (e) => {
            e.stopPropagation();
            const now = performance.now();
            if (done || locked || now - lastAct < 180) return;
            lastAct = now;
            locked = true;
            if (hooks.onAdvance) hooks.onAdvance(id, node);
            if (node.next && nodes[node.next]) showNode(node.next);
            else { cleanup(); res('done'); }
          };
        }
      };
      this._dlgCancel = () => {
        if (done) return;
        const leftAt = curId;
        cleanup();
        res('left:' + leftAt);
      };
      showNode(startId);
    });
  }
  cancelDialogue() {
    const c = this._dlgCancel;
    this._dlgCancel = null;
    if (c) c();
  }

  // ---- v16: voiced dialogue. Chunks appear on their cue times (driven by the voice clock, or a wall clock if muted/undecodable),
  // no taps needed; a tap anywhere skips to the next chunk (and seeks the voice there, so text and voice stay in sync).
  // Resolves when the player presses the final button, which appears only after the last chunk has been spoken.
  // cues: [{ t, text }], t = seconds from the start of the voice. voice: initVoice() handle or null.
  voicedDialogue(name, cues, finalLabel, voice, onCue) {
    return new Promise(async (res) => {
      const box = $('dlg'), btn = $('dbtn'), tx = $('dtx'); let i = -1, done = false, finished = false, h = null, wall0 = 0, wallOff = 0, lastSkip = 0;
      $('dwho').textContent = name; tx.textContent = ''; btn.style.display = 'none'; btn.onclick = null;
      document.body.classList.add('dlg'); box.classList.add('on', 'vo');
      this.bubble(name, '');
      if (voice?.enabled === false) voice = null;
      if (voice) { voice.duckMusic(true); h = await voice.play(); }
      this.voiceMode = h ? 'voice' : 'timed';
      wall0 = performance.now();
      const clock = () => h ? h.time() : wallOff + (performance.now() - wall0) / 1000;
      const endT = h ? h.duration : cues.duration;
      const show = (k) => { if (k === i) return; i = k; tx.textContent = cues[k].text; this.bubble(name, cues[k].text); onCue?.(k); };
      const finish = () => {
        if (finished) return; finished = true; clearInterval(timer);
        if (h) h.stop(); if (voice) voice.duckMusic(false);
        btn.textContent = finalLabel || 'Close'; btn.style.display = '';
        btn.onclick = (e) => { e.stopPropagation(); cleanup(); res(); };
      };
      const cleanup = () => { done = true; clearInterval(timer); window.removeEventListener('pointerup', onTap, true); box.classList.remove('on', 'vo'); document.body.classList.remove('dlg'); btn.onclick = null; btn.style.display = ''; this.bubbleFade(); };
      const tick = () => {
        if (done || finished) return;
        const t = clock(); let k = i;
        for (let j = Math.max(0, i); j < cues.length; j++) if (t >= cues[j].t) k = j;
        if (k >= 0) show(k);
        if ((h && h.ended) || t >= endT - 0.02) { show(cues.length - 1); finish(); }
      };
      const onTap = (e) => {
        if (done || finished || e.target === btn) return;
        if (e.target && e.target.closest && e.target.closest('#cluster')) return;   // using the joystick while he talks is not a skip tap
        const now = performance.now(); if (now - lastSkip < 250) return; lastSkip = now;
        if (i < cues.length - 1) { const n = i + 1; const t = cues[n].t; if (h) h.seek(t); else { wallOff = t; wall0 = performance.now(); } show(n); }
        else { if (h) h.seek(h.duration); finish(); }
      };
      const timer = setInterval(tick, 50);
      window.addEventListener('pointerup', onTap, true);
      tick();
      this._voCancel = () => { if (done) return; cleanup(); res('left'); };   // player walked away: close without accepting
    });
  }
  cancelVoicedDialogue() { const c = this._voCancel; this._voCancel = null; if (c) c(); }

  // ---- v16: WoW-style speech bubble (positioned above the NPC by quest.update) ----
  bubble(name, text) {
    let b = $('sbub');
    if (!b) { b = document.createElement('div'); b.id = 'sbub'; b.innerHTML = '<div class="who"></div><div class="tx"></div>'; this.wui.appendChild(b); }
    clearTimeout(this._bubT); b.querySelector('.who').textContent = name; b.querySelector('.tx').textContent = text;
    b.classList.remove('fade'); b.classList.add('on'); b.classList.toggle('empty', !text);
    this.bubbleOn = true;
  }
  bubbleFade(delayMs) {
    const b = $('sbub'); if (!b) return;
    clearTimeout(this._bubT);
    this._bubT = setTimeout(() => { b.classList.add('fade'); this._bubT = setTimeout(() => { b.classList.remove('on', 'fade'); this.bubbleOn = false; }, 600); }, delayMs || 0);
  }
  placeBubble(x, y, vis) {
    const b = $('sbub'); if (!b || !this.bubbleOn) return;
    if (!vis) { b.style.visibility = 'hidden'; $('dlg').classList.add('mirror'); return; }
    b.style.visibility = 'visible'; $('dlg').classList.remove('mirror');
    const hw = b.offsetWidth / 2 + 6, cx = Math.max(hw, Math.min(innerWidth - hw, x));
    b.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) translate(-50%,-100%)';
    b.style.setProperty('--tail', (x - cx).toFixed(1) + 'px');
  }

  // ---- fades / flashes ----
  async fade(alpha, sec, text) {
    const f = $('fade'); f.style.transition = 'opacity ' + sec + 's'; $('fadetxt').textContent = text || $('fadetxt').textContent;
    f.classList.toggle('txt', !!text && alpha > 0.5); f.style.opacity = alpha; await wait(sec);
  }
  flash(alpha, sec) { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = alpha; void f.offsetWidth; f.style.transition = 'opacity ' + sec + 's'; f.style.opacity = 0; }

  // ---- Reprieve placeholder + hub end card ----
  async reprieve(lines, opts = {}) {
    if (this._inReprieve) return;
    this._inReprieve = true;
    const s = $('reprieve'), els = s.querySelectorAll('.ln'), tap = s.querySelector('.tap');
    let tapReady = false, resolved = false;
    const onEarly = () => { if (!tapReady && opts.onEarlyTap) opts.onEarlyTap(); };
    s.addEventListener('pointerup', onEarly);
    els.forEach((e, i) => { e.textContent = lines[i] || ''; e.classList.remove('on'); });
    tap.classList.remove('on');
    s.classList.add('on');
    if (opts.onStart) opts.onStart();
    await wait(0.8);
    const n = Math.min(els.length, lines.length);
    for (let i = 0; i < n; i++) {
      els[i].classList.add('on');
      if (opts.onLine) opts.onLine(i, lines[i]);
      await wait(i === n - 1 ? 2.4 : 2.2);   // last line gets the old 1.2 s + apple 1.2 s pause
    }
    tapReady = true;
    s.removeEventListener('pointerup', onEarly);
    tap.classList.add('on');
    if (opts.onReady) opts.onReady();
    await new Promise((res) => {
      const h = () => {
        if (resolved) return;
        resolved = true;
        s.removeEventListener('pointerup', h);
        if (opts.onContinue) opts.onContinue();
        res();
      };
      s.addEventListener('pointerup', h);
    });
    s.classList.remove('on');
    this._inReprieve = false;
  }
  endCard(onRestart) { $('endcard').classList.add('on'); $('restart').onclick = onRestart; }

  setFps(txt) { const f = $('fps'); f.style.display = 'block'; f.textContent = txt; }
}

// Quest tracker: minimized by default (compact pill), tap to expand / collapse, auto-expands for ~5 s when an objective's
// requirements are met (tracker content changes), then minimizes again unless the player tapped it open.
// Self-contained (own <style>, own pill element) so Astra's Phase 20 HUD can restyle or replace it independently.
export function makeTrackerToggle(el, labelFn, opts = {}) {
  const HOLD = opts.hold || 5000;
  if (!document.getElementById('qtToggleCss')) {
    const st = document.createElement('style'); st.id = 'qtToggleCss';
    st.textContent = [
      '.qtToggle{pointer-events:auto!important;touch-action:manipulation;cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.qtToggle .qtPill{display:none;align-items:center;gap:6px;min-height:40px;min-width:44px;padding:6px 12px 6px 10px;border-radius:17px;border:1px solid rgba(201,154,74,.7);',
      'background:rgba(8,9,12,.72);color:var(--bone);font-size:11px;font-weight:600;letter-spacing:.06em;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.45)}',
      '.qtToggle .qtPill i{font-style:normal;color:var(--amber);font-size:12px;line-height:1}',
      '.qtToggle .qtPill .qa{color:var(--amber);font-size:10px}',
      '.qtToggle.qtMin{padding:0!important;border-left:0!important;background:none!important;max-width:none!important}',
      '.qtToggle.qtMin .qtPill{display:inline-flex}',
      '.qtToggle.qtMin > :not(.qtPill){display:none!important}',
      '.qtToggle:not(.qtMin){min-height:40px}'
    ].join('\n');
    document.head.appendChild(st);
  }
  el.classList.add('qtToggle');
  let pill = el.querySelector(':scope > .qtPill');
  if (!pill) { pill = document.createElement('div'); pill.className = 'qtPill'; pill.innerHTML = '<i>\u25C7</i><span class="ql">Quest</span><span class="qa">\u25B8</span>'; el.appendChild(pill); }
  const S = { manualOpen: false, expanded: false, key: null, timer: 0, autoExpands: 0 };
  const setMin = (min) => { S.expanded = !min; el.classList.toggle('qtMin', min); el.setAttribute('aria-expanded', String(!min)); pill.querySelector('.qa').textContent = '\u25B8'; };
  const ensurePill = () => { if (pill.parentNode !== el) el.appendChild(pill); };   // owners that rewrite innerHTML drop the pill: put it back
  const refreshLabel = () => { ensurePill(); let t = 'Quest'; try { t = (labelFn && labelFn()) || 'Quest'; } catch (e) { /* keep */ } const label = pill.querySelector('.ql'); if (label.textContent !== t) label.textContent = t; };
  const clearT = () => { if (S.timer) { clearTimeout(S.timer); S.timer = 0; } };
  setMin(true);
  const onTap = (e) => {
    e.preventDefault(); e.stopPropagation();
    clearT();
    if (S.expanded) { S.manualOpen = false; setMin(true); } else { S.manualOpen = true; setMin(false); }
  };
  el.setAttribute('role', 'button'); el.tabIndex = 0;
  el.addEventListener('keydown', e => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) onTap(e); });
  el.addEventListener('pointerup', onTap);
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
  el.addEventListener('click', (e) => e.stopPropagation());
  return {
    state: S, el,
    update(key) {
      refreshLabel();
      if (!S.manualOpen && !S.timer && S.expanded) setMin(true);
      if (S.key === null) { S.key = key; return; }          // first paint: stay minimized
      if (key === S.key) return;
      S.key = key;
      if (S.manualOpen) return;                               // player chose to keep it open
      setMin(false); S.autoExpands++; clearT();
      S.timer = setTimeout(() => { S.timer = 0; if (!S.manualOpen) setMin(true); }, HOLD);
    },
    isExpanded() { return S.expanded; }
  };
}
