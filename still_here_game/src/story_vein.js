// Still Here main-story vein (open world only): one continuous, persistent Act I story quest, "The Hunt for Death",
// threaded across every playable Z1 area: Southern Road (Mabry Tull -> Rusk) -> Corrick market -> Pine-Hush Hollow (Cullane Grist).
// Dec 21 playtest: after Nesta Quill's lead the boss now waits at the FIRST objective (Pine-Hush Hollow) instead of a second ~400 m hike to Peat-Rack Cut.
// Self-contained so Astra's Phase 18 (rigged residents) and Phase 20 (HUD) can restyle it later: it adds NO world geometry
// (Corrick residents are Astra's rigged market cast; story spots only get a floating name / marker plate) and reuses the
// existing road-stop quest tracker (#rsHud .rsq via roadStops.setStoryHud) and the top-left compass arrow (nav_map.js setTrack).
// Touch-only: pointer events on its own Talk / Inspect button and dialogue panel; no keyboard listeners.
import { ZONES } from 'sh/openworld_data';
import { formatCoin as coinPlain } from 'sh/rpg';

export const SAVE_KEY = 'sh_story_vein_v1';
export const VEIN_TITLE = 'The Hunt for Death';

function poi(name) { for (const z of ZONES) for (const p of z.pois) if (p.name === name) return p; return null; }
const PINE = poi('Pine-Hush Hollow') || { x: -980, z: 960 };
const PEAT = poi('Peat-Rack Cut') || { x: -580, z: 780 };

// Corrick story contact: Astra's rigged market 'keeper' (-650.41, 1175.07) and 'courier' (-649.27, 1174.83) stand together
// at the south market stalls. We talk to the keeper on the spot; no new model or prop is added.
export const SPOTS = {
  nesta: { x: -650.41, z: 1175.07, name: 'Nesta Quill', role: 'Market Keeper' },
  pine: { x: PINE.x, z: PINE.z, name: 'Pine-Hush Hollow', role: 'Carrier cairns' },
  // Cullane Grist's clearing: Pine-Hush Hollow, a short step north-east of the carrier cairns (ow_boss.js reads spots.grist).
  grist: { x: PINE.x + 9, z: PINE.z + 7, name: 'Pine-Hush Hollow', role: 'Cullane Grist' },
  peat: { x: PEAT.x, z: PEAT.z, name: 'Peat-Rack Cut', role: '' },
};
const MABRY = { x: -646.7, z: 1450, name: 'Mabry Tull' };
const RUSK = { x: -653.3, z: 1310, name: 'Rusk' };
export const REWARD = { nesta: { xp: 150, coin: 150 }, pine: { xp: 170, coin: 200 } };

const LINES = {
  nestaEarly: 'Road dust still on you? Most carriers coming up from Pye\'s Bend stop at Mabry Tull\'s herb basket first, then Rusk\'s cart. Whatever news you\'re carrying north, bring it to me once you\'ve heard theirs.',
  nestaOffer: 'You came up the south road? Then you\'ve heard it too. Nine days ago a peat-cut crew of six went down to Peat-Rack Cut with their hounds and never came back up. Yesterday their hounds came home alone—torn, and pulling at nothing. And last night the night-watch saw dead standing on the racks, straight-backed, like someone had called them to their feet. Only the crowned dead stand.',
  nestaAfter: 'The crew\'s tally-boy ran west to Pine-Hush Hollow and never came back either. The carriers keep cairns there. If anyone saw where those hounds were driven, it\'s written in the stones. Go and read them.',
  nestaDone: 'Pine-Hush Hollow, west through the black pines. Mind the cairns—and whatever is keeping them.',
  pineLocked: 'Stacked carrier stones, each one scratched with a name. Nothing here means anything to you yet.',
  pineRead: 'A tally-stick is wedged between the cairn stones, notched six times—one for each of the crew. Scratched beneath, in a hard overseer\'s hand: GRIST. Hound tracks circle the cairn, fresh ones, pressed deep. Cullane Grist has gathered the lost crew\'s hounds right here in the hollow.',
  pineDone: 'The tally-stick still carries his name: GRIST.',
  gristDone: 'The overseer\'s Dominion crown lies shattered among the cairn stones. Only the crowned dead stand—and the trail of crowned dead leads north, toward the road out of Corrick.',
};

const fresh = () => ({ v: 1, nesta: 'new', pine: 'new', grist: 'new' });
export const GRIST_REWARD = { xp: 300, coin: 500 };

export function createStoryVein({ player, camera, ui, rpg, roadStops, navMap, level }) {
  let st = fresh();
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { const p = JSON.parse(raw); if (p && p.v === 1) st = Object.assign(fresh(), p); } } catch (e) { /* storage blocked */ }
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } };
  const road = () => (roadStops ? roadStops.state() : { mabry: 'new', rusk: 'new', fen: [], spool: [] });

  // ---------- stage ----------
  // 1 Mabry (Southern Road) · 2 Rusk (Southern Road) · 3 Nesta Quill (Corrick market) · 4 Cullane Grist at Pine-Hush Hollow · 5 (legacy) · 6 done
  // The cairns at Pine-Hush are now an optional read on the way to / during the boss step (their reward is kept).
  function stage() {
    const r = road();
    if (r.mabry !== 'done') return 1;
    if (r.rusk !== 'done') return 2;
    if (st.nesta !== 'done') return 3;
    if (st.grist !== 'done') return 4;
    return 6;
  }
  function nearestOpen(list, flags) {
    let best = null, bd = Infinity;
    list.forEach((p, i) => { if (flags && flags[i]) return; const d = Math.hypot(p.x - player.x, p.z - player.z); if (d < bd) { bd = d; best = p; } });
    return best;
  }
  function objective() {
    const s = stage(), r = road();
    const fenN = (r.fen || []).reduce((a, b) => a + b, 0), spN = (r.spool || []).reduce((a, b) => a + b, 0);
    if (s === 1) {
      if (r.mabry === 'active' && fenN < 5) { const f = nearestOpen(roadStops ? roadStops.fen : [], r.fen); return { stage: 1, title: 'Curtain-Herb', text: 'Gather Fen-Rime bundles ' + fenN + '/5 up the lane', target: f ? { name: 'Fen-Rime', x: f.x, z: f.z } : MABRY }; }
      if (r.mabry === 'ready' || (r.mabry === 'active' && fenN >= 5)) return { stage: 1, title: 'Curtain-Herb', text: 'Return to Mabry Tull', target: MABRY };
      return { stage: 1, title: 'Curtain-Herb', text: 'Talk to Mabry Tull on the east verge', target: MABRY };
    }
    if (s === 2) {
      if (r.rusk === 'active' && spN < 4) { const f = nearestOpen(roadStops ? roadStops.spool : [], r.spool); return { stage: 2, title: 'Dropped Spools', text: 'Recover binding wire spools ' + spN + '/4 north of the cart', target: f ? { name: 'Binding Wire Spool', x: f.x, z: f.z } : RUSK }; }
      if (r.rusk === 'ready' || (r.rusk === 'active' && spN >= 4)) return { stage: 2, title: 'Dropped Spools', text: 'Return to Rusk', target: RUSK };
      return { stage: 2, title: 'Dropped Spools', text: 'Find Rusk at his overturned cart, west verge', target: RUSK };
    }
    if (s === 3) return { stage: 3, title: 'Racks Without Cutters', text: st.nesta === 'heard' ? 'Hear Nesta Quill out at the Corrick market stalls' : 'Ask after the peat-cut crew at the Corrick market stalls', target: SPOTS.nesta };
    if (s === 4) return { stage: 4, title: 'Grist at Pine-Hush', text: 'Bring down Cullane Grist at Pine-Hush Hollow (Group Encounter · 2–4 players)', target: SPOTS.grist };
    // Stage 6: Z1 vertical slice climax complete. The trail leads north out of Corrick (Zone 2 comes later).
    return { stage: 6, title: 'The Crown Shattered', text: 'Cullane Grist is down. The trail of crowned dead leads north, toward the road out of Corrick.', target: { name: 'Road north out of Corrick', x: SPOTS.peat.x, z: SPOTS.peat.z - 60 } };
  }

  // ---------- tracker (existing road-stop quest box) ----------
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  function hudHtml() {
    const o = objective();
    return '<h4>Main Story · ' + esc(VEIN_TITLE) + '</h4><div><b style="color:#f0c46a">' + esc(o.title) + '</b> <span style="color:var(--dim)">· ' + (o.stage >= 6 ? 'Z1 complete' : Math.min(o.stage, 4) + '/4') + '</span></div><div class="' + (o.stage >= 5 ? 'done' : '') + '">' + esc(o.text) + '</div>';
  }
  if (roadStops && roadStops.setStoryHud) roadStops.setStoryHud(hudHtml);

  // ---------- compass (top-left 3D arrow) ----------
  // Story tracking never overrides a party member the player chose to track, and never overrides a destination the player
  // picked by hand until the story step itself changes.
  let lastKey = null, manual = false, prevTrack = null, applying = false;
  const tkey = (t) => (t ? (t.partyNr != null ? 'p' + t.partyNr : '') + '|' + t.name + '|' + Math.round(t.x * 10) + '|' + Math.round(t.z * 10) : '');
  function syncCompass() {
    if (!navMap) return;
    const o = objective(), key = o.stage + '|' + o.text + '|' + Math.round(o.target.x) + '|' + Math.round(o.target.z);
    const cur = navMap.getState().tracking;
    if (lastKey === null) {           // first sync after load
      lastKey = key;
      if (cur && cur.partyNr != null) { manual = true; prevTrack = cur; return; }
      applyStory(o); return;
    }
    if (key !== lastKey) { lastKey = key; manual = false; if (!(cur && cur.partyNr != null)) applyStory(o); prevTrack = navMap.getState().tracking; return; }
    if (cur && cur.partyNr != null) { manual = true; prevTrack = cur; return; }
    if (cur && !cur.story && tkey(cur) !== tkey(prevTrack)) { manual = true; prevTrack = cur; return; }   // player picked a destination by hand
    if (!cur && prevTrack && prevTrack.partyNr == null && !prevTrack.story) manual = true;                   // player cleared / arrived at a hand-picked destination
    if (!cur && prevTrack && prevTrack.partyNr != null) manual = false;                                     // party tracking ended -> story resumes
    if (!manual && (!cur || !cur.story || tkey(cur) !== tkey(prevTrack))) applyStory(o);
    prevTrack = navMap.getState().tracking;
  }
  function applyStory(o) {
    applying = true;
    navMap.setTrack({ name: o.target.name, x: o.target.x, z: o.target.z, story: true });
    prevTrack = navMap.getState().tracking;
    applying = false;
  }

  // ---------- DOM ----------
  const css = document.createElement('style');
  css.textContent = [
    '#svAct{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--sab) + 150px);z-index:15;display:none;min-width:132px;padding:13px 22px;border-radius:26px;border:1.5px solid rgba(201,154,74,.85);background:linear-gradient(rgba(40,32,20,.92),rgba(16,13,9,.95));color:var(--bone);font:600 14px/1 inherit;letter-spacing:.08em;text-shadow:0 1px 2px #000;box-shadow:0 4px 18px #000;touch-action:manipulation}',
    '#svDlg{touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;position:fixed;left:12px;right:12px;bottom:calc(var(--sab) + 14px);z-index:22;display:none;padding:12px 14px;border-radius:12px;background:linear-gradient(rgba(16,17,21,.96),rgba(9,10,13,.98));border:1px solid rgba(201,154,74,.55);box-shadow:0 6px 26px #000;color:var(--ink);max-height:70vh;overflow-y:auto}',
    '#svDlg .who{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--amber);margin-bottom:6px}',
    '#svDlg .tx{font-size:14.5px;line-height:1.45;color:var(--bone)}',
    '#svDlg .row{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:10px}',
    '#svDlg button{padding:10px 16px;border-radius:9px;border:1px solid rgba(201,154,74,.7);background:rgba(201,154,74,.18);color:var(--bone);font:600 13px/1 inherit;letter-spacing:.05em;touch-action:manipulation}',
    '#svDlg button.sec{background:rgba(255,255,255,.04);border-color:rgba(232,223,200,.3);color:var(--dim)}',
    '.svnp{position:absolute;left:0;top:0;transform:translate(-50%,-100%);text-align:center;white-space:nowrap;display:none;text-shadow:0 1px 3px #000,0 0 6px #000;pointer-events:none}',
    '.svnp .mk{display:block;font-size:18px;font-weight:700;line-height:1;color:#f0c46a}.svnp .mk.turn{color:#9fd39a}',
    '.svnp .nm{display:block;font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--bone)}',
  ].join('\n');
  document.head.appendChild(css);
  const mk = (tag, id, parent) => { const e = document.createElement(tag); if (id) e.id = id; (parent || document.body).appendChild(e); return e; };
  const act = mk('button', 'svAct'); act.type = 'button';
  const dlg = mk('div', 'svDlg');
  const wui = document.getElementById('wui') || document.body;
  const plates = {};
  for (const k of ['nesta', 'pine']) { const e = mk('div', null, wui); e.className = 'svnp'; e.innerHTML = '<span class="mk"></span><span class="nm"></span>'; plates[k] = e; }
  plates.nesta.querySelector('.nm').textContent = SPOTS.nesta.name + ' · ' + SPOTS.nesta.role;
  plates.pine.querySelector('.nm').textContent = 'Carrier Cairns · Pine-Hush Hollow';
  for (const el of [dlg]) for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend']) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  const btn = (label, fn, cls) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (cls) b.className = cls; b.addEventListener('pointerdown', stop); b.addEventListener('pointerup', (e) => { stop(e); fn(); }); b.addEventListener('click', (e) => e.stopPropagation()); return b; };

  let panel = false, lockedByPanel = false, target = null;
  const isOpen = () => panel;
  function closePanel() { panel = false; dlg.style.display = 'none'; if (lockedByPanel) { player.locked = false; lockedByPanel = false; } refreshTracker(); syncCompass(); }
  function showPanel(who, text, buttons) {
    panel = true; if (!player.locked) { player.locked = true; lockedByPanel = true; }
    act.style.display = 'none'; dlg.style.display = 'block'; dlg.innerHTML = '';
    const w = mk('div', null, dlg); w.className = 'who'; w.textContent = who;
    const t = mk('div', null, dlg); t.className = 'tx'; t.textContent = text;
    const row = mk('div', null, dlg); row.className = 'row'; for (const [l, f, c] of buttons) row.append(btn(l, f, c));
  }
  const refreshTracker = () => { if (roadStops && roadStops.refreshHud) roadStops.refreshHud(); };

  function openNesta() {
    const who = SPOTS.nesta.name + ' · ' + SPOTS.nesta.role, s = stage();
    if (s < 3) return showPanel(who, LINES.nestaEarly, [['Leave', closePanel, 'sec']]);
    if (s > 3) return showPanel(who, s === 6 ? 'So it was Grist, out at Pine-Hush. And you brought him down.' : LINES.nestaDone, [['Leave', closePanel, 'sec']]);
    if (st.nesta === 'new') return showPanel(who, LINES.nestaOffer, [['Ask what happened next', () => { st.nesta = 'heard'; save(); openNesta(); }], ['Leave', closePanel, 'sec']]);
    return showPanel(who, LINES.nestaAfter, [['Take the Lead', completeNesta], ['Leave', closePanel, 'sec']]);
  }
  function completeNesta() {
    if (st.nesta === 'done') return;
    st.nesta = 'done'; save();
    rpg.addCoin(REWARD.nesta.coin);
    ui.toast('Racks Without Cutters · +' + REWARD.nesta.xp + ' XP · +' + coinPlain(REWARD.nesta.coin));
    rpg.addXp(REWARD.nesta.xp);
    showPanel(SPOTS.nesta.name + ' · ' + SPOTS.nesta.role, 'Racks Without Cutters complete. Next: west to Pine-Hush Hollow — Cullane Grist has the lost crew\'s hounds there. Take someone with you if you can.', [['Leave', closePanel]]);
    refreshTracker();
  }
  function openPine() {
    const who = 'Carrier Cairns · Pine-Hush Hollow', s = stage();
    if (st.nesta !== 'done') return showPanel(who, LINES.pineLocked, [['Leave', closePanel, 'sec']]);
    if (st.pine === 'done') return showPanel(who, s === 6 ? LINES.gristDone : LINES.pineDone, [['Leave', closePanel, 'sec']]);
    return showPanel(who, LINES.pineRead, [['Follow the Trail', completePine], ['Leave', closePanel, 'sec']]);
  }
  function completePine() {
    if (st.pine === 'done') return;
    st.pine = 'done'; save();
    rpg.addCoin(REWARD.pine.coin);
    ui.toast('Cairns at Pine-Hush · +' + REWARD.pine.xp + ' XP · +' + coinPlain(REWARD.pine.coin));
    rpg.addXp(REWARD.pine.xp);
    showPanel('Carrier Cairns · Pine-Hush Hollow', st.grist === 'done' ? 'Cairns at Pine-Hush complete.' : 'Cairns at Pine-Hush complete. Cullane Grist is here in the hollow.', [['Leave', closePanel]]);
    refreshTracker();
  }
  // Climax: ow_boss.js calls this when this player gets kill credit on Cullane Grist.
  // Only a player standing on the boss step (Stage 4, Nesta's lead taken) gets the quest XP + coin; saved to localStorage.
  // The optional cairn read's reward (Cairns at Pine-Hush) is granted here too if the player never read them, so no XP/silver is lost.
  function completeGrist() {
    if (stage() !== 4 || st.grist === 'done') return null;
    let pineBonus = null;
    if (st.pine !== 'done') {
      st.pine = 'done'; pineBonus = { xp: REWARD.pine.xp, coin: REWARD.pine.coin };
      rpg.addCoin(REWARD.pine.coin); rpg.addXp(REWARD.pine.xp);
      ui.toast('Cairns at Pine-Hush · +' + REWARD.pine.xp + ' XP · +' + coinPlain(REWARD.pine.coin));
    }
    st.grist = 'done'; save();
    rpg.addCoin(GRIST_REWARD.coin);
    ui.toast('The Hunt for Death · Cullane Grist · +' + GRIST_REWARD.xp + ' XP · +' + coinPlain(GRIST_REWARD.coin));
    rpg.addXp(GRIST_REWARD.xp);
    setTimeout(() => { if (!panel && player.alive) showPanel('The Hunt for Death · Pine-Hush Hollow', LINES.gristDone, [['Leave', closePanel]]); }, 2600);
    refreshTracker(); syncCompass();
    return { xp: GRIST_REWARD.xp, coin: GRIST_REWARD.coin, pineBonus };
  }
  function interact() {
    if (panel || !target || !player.alive) return;
    if (roadStops && roadStops.dialogueOpen && roadStops.dialogueOpen()) return;
    if (target === 'nesta') openNesta(); else openPine();
  }
  act.addEventListener('pointerdown', stop);
  act.addEventListener('pointerup', (e) => { stop(e); interact(); });
  act.addEventListener('click', (e) => e.stopPropagation());

  const sc = { x: 0, y: 0, vis: false };
  const gy = (x, z) => (level && level.terrainY ? level.terrainY(x, z) : 0);
  function marker(k) {
    const s = stage();
    if (k === 'nesta') { if (s < 3) return ''; if (s === 3) return st.nesta === 'heard' ? '!' : '?'; return ''; }
    if (st.nesta === 'done' && st.pine !== 'done') return st.grist === 'done' ? '?' : '!';
    return '';
  }
  let hudT = 0;
  function update(dt) {
    const blocked = panel || (roadStops && roadStops.dialogueOpen && roadStops.dialogueOpen());
    const dn = Math.hypot(SPOTS.nesta.x - player.x, SPOTS.nesta.z - player.z), dp = Math.hypot(SPOTS.pine.x - player.x, SPOTS.pine.z - player.z);
    target = null;
    if (!blocked) { if (dn < 3.8 && dn <= dp) target = 'nesta'; else if (dp < 4.2) target = 'pine'; }
    if (target) {
      const label = target === 'nesta' ? 'Talk · ' + SPOTS.nesta.name : 'Inspect · Carrier Cairns';
      if (act.dataset.l !== label) { act.dataset.l = label; act.textContent = label; }
      act.style.display = 'block';
    } else act.style.display = 'none';
    for (const [k, d] of [['nesta', dn], ['pine', dp]]) {
      const el = plates[k], m = marker(k), sp = SPOTS[k];
      if (!m || d > 30 || blocked) { el.style.display = 'none'; continue; }
      camera.worldToScreen(sp.x, gy(sp.x, sp.z) + (k === 'nesta' ? 2.5 : 1.6), sp.z, sc);
      if (!sc.vis) { el.style.display = 'none'; continue; }
      const mkEl = el.querySelector('.mk'); if (mkEl.textContent !== m) mkEl.textContent = m; mkEl.className = 'mk' + (m === '!' ? ' turn' : '');
      el.style.display = 'block'; el.style.opacity = String(Math.min(1, (30 - d) / 6 + 0.15));
      const hw = el.offsetWidth / 2 + 6, cx = Math.max(hw, Math.min(innerWidth - hw, sc.x));
      el.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + sc.y.toFixed(1) + 'px,0) translate(-50%,-100%)';
    }
    hudT += dt; if (hudT > 0.4) { hudT = 0; refreshTracker(); syncCompass(); }
  }
  syncCompass();

  return {
    update, stage, objective, state: () => JSON.parse(JSON.stringify(st)), spots: SPOTS, open: (k) => (k === 'pine' ? openPine() : openNesta()), interact, close: closePanel,
    reset() { st = fresh(); save(); refreshTracker(); syncCompass(); },
    completeGrist,
    sync: () => { refreshTracker(); syncCompass(); },
  };
}
