// Still Here main-story vein (open world only): one continuous, persistent Act I story quest, "The Hunt for Death",
// driven by sh/zone_templates across Z1 (Southern Road -> Corrick market -> Pine-Hush Hollow / Cullane Grist)
// and into the playable Zone 2 opening handoff (Marrow-Sill Crossing -> Half-Mile Causeway -> Old Colony Garrison).
// Self-contained so Astra's Phase 18 (rigged residents) and Phase 20 (HUD) can restyle it later: adds NO world geometry
// (only floating name / marker plates) and reuses the existing quest tracker (#rsHud .rsq) and top-left compass arrow.
// Touch-only: pointer events on its own Talk / Inspect button and dialogue panel; no keyboard listeners.
import { bus } from 'sh/events';
import { formatCoin as coinPlain } from 'sh/rpg';
import { getStoryTemplate } from 'sh/zone_templates';

export const SAVE_KEY = 'sh_story_vein_v1';
const TPL = getStoryTemplate();
export const VEIN_TITLE = TPL.veinTitle;
export const SPOTS = TPL.spots;
export const REWARD = { nesta: TPL.rewards.nesta, pine: TPL.rewards.pine, marrow: TPL.rewards.marrow, causeway: TPL.rewards.causeway };
export const GRIST_REWARD = TPL.rewards.grist;
const LINES = TPL.lines;

// Causeway Watch fix (Dec 22, 2026): stage 8 used to point at Half-Mile Causeway, ~930 m east of the Marrow-Sill stone.
// The Garrison Dispatch for this step now sits a short walk east of the stone, along the line toward the causeway, and once
// the step is done a small portal appears just past it that takes the player to the west end of Half-Mile Causeway (same
// shared open world, a local move only). The dispatch on Half-Mile Causeway itself still completes the step for anyone who
// walks the old route, and walking between zones stays open. Markers are floating plates only: no new world geometry.
const _M = SPOTS.marrow, _C = SPOTS.causeway;
const _D = Math.hypot(_C.x - _M.x, _C.z - _M.z) || 1, _UX = (_C.x - _M.x) / _D, _UZ = (_C.z - _M.z) / _D;
export const WATCH_DISPATCH = { x: +(_M.x + _UX * 45).toFixed(1), z: +(_M.z + _UZ * 45).toFixed(1), name: 'Letter from Fort Arven', role: 'Near Last Acre', plateY: 1.8 };
export const PORTAL = { x: +(_M.x + _UX * 60).toFixed(1), z: +(_M.z + _UZ * 60).toFixed(1), name: 'Foldway', role: 'To Long Trestle', plateY: 2.4 };
// Portal arrival (Dec 23, 2026): the player now lands ~45 m short of Old Colony Garrison instead of at the west end of
// Half-Mile Causeway (~773 m from the garrison), measured back along the line from the old causeway arrival to the garrison.
// The garrison point itself sits inside geometry, so the arrival stays short of it. A local move only: no world geometry.
const _G = SPOTS.garrison, _A0 = { x: _C.x - 16, z: _C.z };
const _AD = Math.hypot(_A0.x - _G.x, _A0.z - _G.z) || 1;
// Phase 4.6 Foldway landing fix: first arrival lands at the west approach of Long Trestle (364.0, 1080.0)
// instead of 45 m short of Fort Arven (1076.0, 929.3), preserving the first meeting with Kivo & Sergeant Hester Gallow.
export const PORTAL_ARRIVAL_FORT = { x: +(_G.x + (_A0.x - _G.x) / _AD * 45).toFixed(1), z: +(_G.z + (_A0.z - _G.z) / _AD * 45).toFixed(1), name: 'Fort Arven' };
export const PORTAL_ARRIVAL = { x: +(_A0.x).toFixed(1), z: +(_A0.z).toFixed(1), name: 'Long Trestle' };
const LONG_TRESTLE_KIVO = { name: 'Kivo', x: 374.5, z: 1077.8 };
const LONG_TRESTLE_HESTER = { name: 'Sgt. Hester Gallow', x: 376.5, z: 1082.2 };
// Player forward is (sin(yaw), cos(yaw)), so east is +pi/2; face directly toward Kivo at (374.5, 1077.8) from (364.0, 1080.0).
export const PORTAL_ARRIVAL_YAW = +Math.atan2(LONG_TRESTLE_KIVO.x - PORTAL_ARRIVAL.x, LONG_TRESTLE_KIVO.z - PORTAL_ARRIVAL.z).toFixed(4);

const MABRY = { x: -646.7, z: 1450, name: 'Merren Sedge' };
const RUSK = { x: -653.3, z: 1310, name: 'Tovin Rill' };

const fresh = () => ({ v: 1, nesta: 'new', pine: 'new', grist: 'new', marrow: 'new', causeway: 'new' });

export function createStoryVein({ player, camera, ui, rpg, roadStops, navMap, level, questEngine = null }) {
  let st = fresh();
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { const p = JSON.parse(raw); if (p && p.v === 1) st = Object.assign(fresh(), p); } } catch (e) { /* storage blocked */ }
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } };
  const road = () => (roadStops ? roadStops.state() : { mabry: 'new', rusk: 'new', fen: [], spool: [] });

  // ---------- stage ----------
  // 1 Mabry · 2 Rusk · 3 Nesta Quill (Corrick) · 4 Cullane Grist (Pine-Hush Hollow)
  // 7 Marrow-Sill Crossing (Z2 handoff) · 8 Causeway Watch (Half-Mile Causeway, Z2) · 9 Into the Bog-Beds (Z2 foothold)
  function stage() {
    const r = road();
    if (r.mabry !== 'done') return 1;
    if (r.rusk !== 'done') return 2;
    if (st.nesta !== 'done') return 3;
    if (st.grist !== 'done') return 4;
    if (st.marrow !== 'done') return 7;
    if (st.causeway !== 'done') return 8;
    return 9;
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
      if (questEngine && typeof questEngine.isFreshMintGated === 'function' && questEngine.isFreshMintGated(r)) {
        const f = questEngine.state?.flags || {};
        if (f.flag_z1_tareth_escort_active) {
          return { stage: 1, title: 'Last of the Ward', text: 'Escort Tareth Hald north to Merren Sedge’s Watch-Post', target: MABRY };
        }
        if (f.flag_z1_tareth_hounds_slain) {
          return { stage: 1, title: 'Last of the Ward', text: 'Speak with Tareth Hald on the Southern Road', target: { name: 'Tareth Hald', x: -650, z: 1580 } };
        }
        return { stage: 1, title: 'Last of the Ward', text: 'Slay the pursuing Tracehounds', target: { name: 'Branded Tracehounds', x: -650, z: 1568 } };
      }
      if (r.mabry === 'active' && fenN < 5) { const f = nearestOpen(roadStops ? roadStops.fen : [], r.fen); return { stage: 1, title: 'Five Sprigs for the Dead', text: 'Gather Widow’s Mint bundles ' + fenN + '/5 up the lane', target: f ? { name: 'Widow’s Mint', x: f.x, z: f.z } : MABRY }; }
      if (r.mabry === 'ready' || (r.mabry === 'active' && fenN >= 5)) return { stage: 1, title: 'Five Sprigs for the Dead', text: 'Return to Merren Sedge', target: MABRY };
      return { stage: 1, title: 'Five Sprigs for the Dead', text: 'Talk to Merren Sedge on the east verge', target: MABRY };
    }
    if (s === 2) {
      if (r.rusk === 'active' && spN < 4) { const f = nearestOpen(roadStops ? roadStops.spool : [], r.spool); return { stage: 2, title: 'Four Turns of Wire', text: 'Recover Vereu wire spools ' + spN + '/4 north of the wagon', target: f ? { name: 'Vereu Wire Spool', x: f.x, z: f.z } : RUSK }; }
      if (r.rusk === 'ready' || (r.rusk === 'active' && spN >= 4)) return { stage: 2, title: 'Four Turns of Wire', text: 'Return to Tovin Rill', target: RUSK };
      return { stage: 2, title: 'Four Turns of Wire', text: 'Find Tovin Rill at his overturned wagon, west verge', target: RUSK };
    }
    if (s === 3) return { stage: 3, title: 'Six Went Down', text: st.nesta === 'heard' ? 'Hear Dessa Orrel out at Bellorn market stalls' : 'Ask after the Six Wardens at Bellorn market stalls', target: SPOTS.nesta };
    if (s === 4) return { stage: 4, title: 'Whistle Across the Mere', text: 'Bring down Hadran Voss at Ithval (Group Encounter · 2–4 players)', target: SPOTS.grist };
    if (s === 7) return { stage: 7, title: 'Beyond Last Acre', text: 'Follow the Ironbidden trail north-east to the Parting Stone at Last Acre', target: SPOTS.marrow };
    if (s === 8) {
      const f = questEngine?.state?.flags || {};
      if (f.flag_z1_dispatch_read) {
        const kivoMet = Boolean(f.flag_z2_kivo_met);
        const hesterMet = Boolean(f.flag_z2_hester_met);
        if (kivoMet && !hesterMet) {
          return { stage: 8, title: 'A Letter in the Rain', text: 'Speak with Sergeant Hester Gallow at Long Trestle', target: LONG_TRESTLE_HESTER };
        }
        if (hesterMet && !kivoMet) {
          return { stage: 8, title: 'A Letter in the Rain', text: 'Speak with Kivo at Long Trestle', target: LONG_TRESTLE_KIVO };
        }
        if (portalGuides()) {
          return { stage: 8, title: 'A Letter in the Rain', text: 'Step through the Foldway east of the Parting Stone to reach Long Trestle, or walk the bog road', target: PORTAL };
        }
        return { stage: 8, title: 'A Letter in the Rain', text: 'Speak with Kivo and Sergeant Hester Gallow at Long Trestle', target: LONG_TRESTLE_KIVO };
      }
      return { stage: 8, title: 'A Letter in the Rain', text: 'Read the Letter from Fort Arven a short way east of the Parting Stone', target: WATCH_DISPATCH };
    }
    if (portalGuides()) return { stage: 9, title: 'East to Fort Arven', text: 'Step through the Foldway east of the Parting Stone to reach Long Trestle, or walk the bog road.', target: PORTAL };
    return { stage: 9, title: 'East to Fort Arven', text: 'Dessel Fens foothold open. Head east toward Fort Arven.', target: SPOTS.garrison };
  }

  // ---------- tracker (existing road-stop quest box) ----------
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  function stepBadge(s) {
    if (s <= 4) return s + '/4 · Z1';
    if (s === 7) return '1/2 · Z2';
    if (s === 8) return '2/2 · Z2';
    return 'Z2 open';
  }
  function hudHtml() {
    const o = objective();
    return '<h4>Main Story · ' + esc(VEIN_TITLE) + '</h4><div><b style="color:#f0c46a">' + esc(o.title) + '</b> <span style="color:var(--dim)">· ' + stepBadge(o.stage) + '</span></div><div class="' + (o.stage >= 9 ? 'done' : '') + '">' + esc(o.text) + '</div>';
  }
  if (roadStops && roadStops.setStoryHud) roadStops.setStoryHud(hudHtml);

  // ---------- compass (yields to party tracking or manual destination) ----------
  let lastKey = '';
  function syncCompass() {
    if (!navMap || !navMap.getState || !navMap.setTrack) return;
    const tr = navMap.getState().tracking;
    if (tr && !tr.story) return;
    const o = objective();
    let t = o.target;
    // Next story objective in another zone: point at the open portal in this zone that leads toward it.
    // Same zone: keep pointing at the objective.
    if (t !== PORTAL) { const via = portalToward(t); if (via) t = via; }
    const k = o.stage + ':' + t.name + ':' + Math.round(t.x) + ':' + Math.round(t.z);
    if (k === lastKey && tr && tr.story) return;
    lastKey = k;
    navMap.setTrack({ name: t.name, x: t.x, z: t.z, story: true });
  }

  // ---------- DOM (dialogue + Talk / Inspect button + floating nameplates; no new world meshes) ----------
  if (!document.getElementById('svCss')) {
    const s = document.createElement('style'); s.id = 'svCss';
    s.textContent = [
      '#svAct{position:fixed;left:50%;bottom:calc(168px + var(--sab,0px));transform:translateX(-50%);z-index:25;display:none;',
      'min-height:44px;padding:10px 18px;border-radius:999px;border:1px solid rgba(201,154,74,.75);background:rgba(14,16,21,.9);',
      'color:var(--bone);font:600 13px/1 inherit;letter-spacing:.05em;box-shadow:0 6px 20px rgba(0,0,0,.45);touch-action:manipulation}',
      '#svDlg{position:fixed;left:50%;bottom:calc(18px + var(--sab,0px));transform:translateX(-50%);z-index:46;display:none;',
      'width:min(368px,calc(100vw - 20px));max-height:calc(74vh - var(--sab,0px));overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 15px;',
      'border-radius:14px;background:rgba(12,14,19,.95);border:1px solid rgba(201,154,74,.45);color:var(--ink);box-shadow:0 16px 40px rgba(0,0,0,.6);touch-action:pan-y}',
      '#svDlg .who{font:700 11px/1 inherit;letter-spacing:.14em;text-transform:uppercase;color:#f0c46a;margin-bottom:6px}',
      '#svDlg .tx{font:400 13.5px/1.45 inherit;color:var(--bone);margin-bottom:12px}',
      '#svDlg .row{display:flex;gap:8px;flex-wrap:wrap}',
      '#svDlg button{flex:1;min-width:110px;min-height:40px;padding:9px 12px;border-radius:10px;border:1px solid rgba(201,154,74,.7);',
      'background:rgba(201,154,74,.18);color:var(--bone);font:600 12.5px/1.1 inherit;letter-spacing:.04em;touch-action:manipulation}',
      '#svDlg button.sec{background:rgba(255,255,255,.04);border-color:rgba(232,223,200,.3);color:var(--dim)}',
      '.svnp{position:fixed;top:0;left:0;z-index:12;pointer-events:none;display:none;text-align:center;white-space:nowrap;text-shadow:0 1px 4px #000}',
      '.svnp .mk{display:block;font:800 15px/1 inherit;color:#f0c46a;margin-bottom:1px}.svnp .mk.turn{color:#a8e070}',
      '.svnp .nm{display:inline-block;padding:2px 7px;border-radius:999px;background:rgba(10,12,16,.72);border:1px solid rgba(232,223,200,.18);font:600 10px/1.2 inherit;color:var(--bone)}',
    ].join('');
    document.head.appendChild(s);
  }
  const mk = (tag, id, parent) => { const e = document.createElement(tag); if (id) e.id = id; (parent || document.body).appendChild(e); return e; };
  const act = mk('button', 'svAct'); act.type = 'button';
  const dlg = mk('div', 'svDlg');
  const wui = document.getElementById('wui') || document.body;
  const PLATE_KEYS = ['nesta', 'pine', 'marrow', 'causeway', 'watch', 'portal'];
  const SPOT_OF = (k) => (k === 'watch' ? WATCH_DISPATCH : k === 'portal' ? PORTAL : SPOTS[k]);
  const PLATE_LABELS = {
    nesta: SPOTS.nesta.name + ' · ' + SPOTS.nesta.role,
    pine: 'Roll of Stones · Ithval',
    marrow: 'Parting Stone · Last Acre',
    causeway: 'Letter from Fort Arven · Long Trestle',
    watch: 'Letter from Fort Arven',
    portal: 'Foldway · To Long Trestle',
  };
  const ACT_LABELS = {
    nesta: 'Talk · ' + SPOTS.nesta.name,
    pine: 'Inspect · Roll of Stones',
    marrow: 'Inspect · Parting Stone',
    causeway: 'Read · Letter from Fort Arven',
    watch: 'Read · Letter from Fort Arven',
    portal: 'Enter · Foldway',
  };
  // small ground ring marking where the portal is (flat DOM ellipse projected onto the ground; no world geometry)
  const ring = mk('div', 'svPortalRing', wui);
  ring.style.cssText = 'position:fixed;left:0;top:0;z-index:11;pointer-events:none;display:none;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;' +
    'border:3px solid rgba(150,220,255,.85);box-shadow:0 0 14px 4px rgba(120,200,255,.55), inset 0 0 18px 6px rgba(120,200,255,.45);background:radial-gradient(circle, rgba(170,230,255,.35), rgba(80,150,230,.12) 70%)';
  const plates = {};
  for (const k of PLATE_KEYS) {
    const e = mk('div', null, wui); e.className = 'svnp';
    e.innerHTML = '<span class="mk"></span><span class="nm"></span>';
    e.querySelector('.nm').textContent = PLATE_LABELS[k];
    plates[k] = e;
  }
  for (const el of [dlg]) for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend']) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  const btn = (label, fn, cls) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (cls) b.className = cls; b.addEventListener('pointerdown', stop); b.addEventListener('pointerup', (e) => { stop(e); fn(); }); b.addEventListener('click', (e) => e.stopPropagation()); return b; };

  let panel = false, lockedByPanel = false, target = null, panelFrom = null;   // walking ~7 m away from where the dialogue opened closes it
  function closePanel() { panel = false; dlg.style.display = 'none'; if (lockedByPanel) { player.locked = false; lockedByPanel = false; } refreshTracker(); syncCompass(); }
  function showPanel(who, text, buttons) {
    panel = true; panelFrom = { x: player.x, z: player.z };   // dialogue does not lock movement (Dec 15 backlog #3)
    act.style.display = 'none'; dlg.style.display = 'block'; dlg.innerHTML = '';
    const w = mk('div', null, dlg); w.className = 'who'; w.textContent = who;
    const t = mk('div', null, dlg); t.className = 'tx'; t.textContent = text;
    const row = mk('div', null, dlg); row.className = 'row'; for (const [l, f, c] of buttons) row.append(btn(l, f, c));
  }
  const refreshTracker = () => { if (roadStops && roadStops.refreshHud) roadStops.refreshHud(); };
  const emitStage = (key) => { try { bus.emit('story:stage', { key, stage: stage() }); } catch (e) {} };

  let dessaHandler = null, pineHandler = null, gristHandler = null, marrowHandler = null, causewayHandler = null, portalHandler = null;
  function finalizeMarrow() {
    if (st.marrow === 'done') return;
    st.marrow = 'done'; save(); emitStage('marrow'); refreshTracker(); syncCompass();
  }
  function finalizeCauseway() {
    if (st.causeway === 'done') return;
    if (st.marrow !== 'done') st.marrow = 'done';
    st.causeway = 'done'; save(); emitStage('causeway'); refreshTracker(); syncCompass();
  }
  function finalizePine() {
    if (st.pine === 'done') return;
    st.pine = 'done'; save(); emitStage('pine'); refreshTracker(); syncCompass();
  }
  function finalizeGrist() {
    if (st.grist === 'done') return;
    if (st.pine !== 'done') st.pine = 'done';
    st.grist = 'done'; save(); emitStage('grist'); refreshTracker(); syncCompass();
  }
  function finalizeNestaTurnIn() {
    if (st.nesta === 'done') return;
    st.deliveredChain = true;
    st.deliveredSatchel = true;
    st.nesta = 'done';
    save();
    emitStage('nesta');
    refreshTracker();
    syncCompass();
  }
  function openNesta() {
    if (typeof dessaHandler === 'function') { closePanel(); dessaHandler(); return; }
    const who = SPOTS.nesta.name + ' · ' + SPOTS.nesta.role, s = stage();
    if (s < 3) return showPanel(who, LINES.nestaEarly, [['Leave', closePanel, 'sec']]);
    if (s > 3) return showPanel(who, s >= 7 ? 'So it was Voss, out at Ithval. And you brought him down. Watch yourself past Last Acre.' : LINES.nestaDone, [['Leave', closePanel, 'sec']]);
    if (st.nesta === 'new') return showPanel(who, LINES.nestaOffer, [['Ask what happened next', () => { st.nesta = 'heard'; save(); openNesta(); }], ['Leave', closePanel, 'sec']]);
    return showPanel(who, LINES.nestaAfter, [['Take the Lead', completeNesta], ['Leave', closePanel, 'sec']]);
  }
  function completeNesta() {
    if (st.nesta === 'done') return;
    const delivered = [];
    if (!st.deliveredChain && rpg.owns('sixfold_ward_chain')) { rpg.removeItem('sixfold_ward_chain', 1); st.deliveredChain = true; delivered.push('Sixfold Ward Chain'); }
    if (!st.deliveredSatchel && rpg.owns('aulder_satchel')) { rpg.removeItem('aulder_satchel', 1); st.deliveredSatchel = true; delivered.push('Aulder’s Satchel'); }
    st.nesta = 'done'; save();
    rpg.addCoin(REWARD.nesta.coin);
    ui.toast('Six Went Down' + (delivered.length ? ' · Delivered ' + delivered.join(' & ') : '') + ' · +' + REWARD.nesta.xp + ' XP · +' + coinPlain(REWARD.nesta.coin));
    rpg.addXp(REWARD.nesta.xp);
    emitStage('nesta');
    showPanel(SPOTS.nesta.name + " · " + SPOTS.nesta.role, "Six Went Down complete. Next: west to Ithval — Hadran Voss has the lost crew's hounds there. Take someone with you if you can.", [['Leave', closePanel]]);
    refreshTracker();
  }
  function openPine() {
    if (typeof pineHandler === 'function') { closePanel(); pineHandler(); return; }
    const who = 'Roll of Stones · Ithval', s = stage();
    if (st.nesta !== 'done') return showPanel(who, LINES.pineLocked, [['Leave', closePanel, 'sec']]);
    if (st.pine === 'done') return showPanel(who, s >= 7 ? LINES.gristDone : LINES.pineDone, [['Leave', closePanel, 'sec']]);
    return showPanel(who, LINES.pineRead, [['Follow the Trail', completePine], ['Leave', closePanel, 'sec']]);
  }
  function completePine() {
    if (st.pine === 'done') return;
    st.pine = 'done'; save();
    rpg.addCoin(REWARD.pine.coin);
    ui.toast('Roll of Stones at Ithval · +' + REWARD.pine.xp + ' XP · +' + coinPlain(REWARD.pine.coin));
    rpg.addXp(REWARD.pine.xp);
    emitStage('pine');
    showPanel('Roll of Stones · Ithval', st.grist === 'done' ? 'Roll of Stones at Ithval complete.' : 'Roll of Stones at Ithval complete. Hadran Voss is here in the hollow.', [['Leave', closePanel]]);
    refreshTracker();
  }
  function completeGrist() {
    if (typeof gristHandler === 'function') return gristHandler();
    if (stage() !== 4 || st.grist === 'done') return null;
    let pineBonus = null;
    if (st.pine !== 'done') {
      st.pine = 'done'; pineBonus = { xp: REWARD.pine.xp, coin: REWARD.pine.coin };
      rpg.addCoin(REWARD.pine.coin); rpg.addXp(REWARD.pine.xp);
      ui.toast('Roll of Stones at Ithval · +' + REWARD.pine.xp + ' XP · +' + coinPlain(REWARD.pine.coin));
    }
    st.grist = 'done'; save();
    rpg.addCoin(GRIST_REWARD.coin);
    ui.toast('Where Death Has Gone · Hadran Voss · +' + GRIST_REWARD.xp + ' XP · +' + coinPlain(GRIST_REWARD.coin));
    rpg.addXp(GRIST_REWARD.xp);
    emitStage('grist');
    setTimeout(() => { if (!panel && player.alive) showPanel('Where Death Has Gone · Ithval', LINES.gristDone, [['Leave', closePanel]]); }, 2600);
    refreshTracker(); syncCompass();
    return { xp: GRIST_REWARD.xp, coin: GRIST_REWARD.coin, pineBonus };
  }
  function openMarrow() {
    if (typeof marrowHandler === 'function') { closePanel(); marrowHandler(); return; }
    const who = 'Parting Stone · Last Acre';
    if (st.grist !== 'done') return showPanel(who, LINES.marrowLocked, [['Leave', closePanel, 'sec']]);
    if (st.marrow === 'done') return showPanel(who, LINES.marrowDone, [['Leave', closePanel, 'sec']]);
    return showPanel(who, LINES.marrowRead, [['Take the Garrison Trail', completeMarrow], ['Leave', closePanel, 'sec']]);
  }
  function completeMarrow() {
    if (st.marrow === 'done') return;
    st.marrow = 'done'; save();
    rpg.addCoin(REWARD.marrow.coin);
    ui.toast('Beyond Last Acre · +' + REWARD.marrow.xp + ' XP · +' + coinPlain(REWARD.marrow.coin));
    rpg.addXp(REWARD.marrow.xp);
    emitStage('marrow');
    showPanel('Parting Stone · Last Acre', 'Beyond Last Acre complete. Next: read the Letter from Fort Arven a short way east of this post.', [['Leave', closePanel]]);
    refreshTracker(); syncCompass();
  }
  function openCauseway() {
    if (typeof causewayHandler === 'function') { closePanel(); causewayHandler(); return; }
    const who = 'Letter from Fort Arven · Long Trestle';
    if (st.marrow !== 'done') return showPanel(who, LINES.causewayLocked, [['Leave', closePanel, 'sec']]);
    if (st.causeway === 'done') return showPanel(who, LINES.causewayDone, [['Leave', closePanel, 'sec']]);
    return showPanel(who, LINES.causewayRead, [['Claim Causeway Foothold', completeCauseway], ['Leave', closePanel, 'sec']]);
  }
  function completeCauseway() {
    if (st.causeway === 'done') return;
    st.causeway = 'done'; save();
    rpg.addCoin(REWARD.causeway.coin);
    ui.toast('A Letter in the Rain · +' + REWARD.causeway.xp + ' XP · +' + coinPlain(REWARD.causeway.coin));
    rpg.addXp(REWARD.causeway.xp);
    emitStage('causeway');
    const nearSide = onNearSide();
    showPanel(nearSide ? 'Letter from Fort Arven' : 'Letter from Fort Arven · Long Trestle', nearSide
      ? 'A Letter in the Rain complete. A Foldway has opened just east of here; step through it to reach Long Trestle. The bog road east stays open if you would rather walk.'
      : 'A Letter in the Rain complete. Zone 2 (Dessel Fens) is open—Fort Arven waits east across the reeds.', [['Leave', closePanel]]);
    refreshTracker(); syncCompass();
  }

  // ---------- portal (appears once Causeway Watch is done) ----------
  const portalOpen = () => st.causeway === 'done' || Boolean(questEngine?.state?.flags?.flag_z1_dispatch_read);
  // Zone lookup for the story arrow (Dec 23, 2026). Falls back to '' when the level has no zone lookup.
  function zoneIdAt(x, z) { try { const Z = level && level.zoneAt ? level.zoneAt(x, z) : null; return Z && Z.id ? Z.id : ''; } catch (e) { return ''; } }
  // Story portals, each leading from the zone it stands in to the zone it arrives in. Only open portals count.
  function storyPortals() {
    const out = [];
    if (portalOpen()) out.push({ spot: PORTAL, from: zoneIdAt(PORTAL.x, PORTAL.z), to: zoneIdAt(PORTAL_ARRIVAL.x, PORTAL_ARRIVAL.z) });
    return out;
  }
  // The open portal in the player's zone that leads toward a story target in another zone, or null (then tracking is unchanged).
  function portalToward(t) {
    const here = zoneIdAt(player.x, player.z), there = zoneIdAt(t.x, t.z);
    if (!here || !there || here === there) return null;
    const p = storyPortals().find((q) => q.from === here && q.to === there);
    return p ? p.spot : null;
  }
  function onNearSide() {   // player is still in the portal's own zone (Marrow-Sill side) rather than already in the arrival zone
    const here = zoneIdAt(player.x, player.z), src = zoneIdAt(PORTAL.x, PORTAL.z);
    if (here && src) return here === src;
    return Math.hypot(player.x - PORTAL.x, player.z - PORTAL.z) < Math.hypot(player.x - _A0.x, player.z - _A0.z);
  }
  function portalGuides() { return portalOpen() && onNearSide(); }
  let portalBusy = false;
  function fadeEl() {
    let f = document.getElementById('svFade');
    if (!f) {
      f = document.createElement('div'); f.id = 'svFade';
      f.style.cssText = 'position:fixed;inset:0;z-index:60;background:#05060a;opacity:0;pointer-events:none;transition:opacity .32s ease';
      document.body.appendChild(f);
    }
    return f;
  }
  function enterPortal() {
    if (!portalOpen() || portalBusy || !player.alive) return false;
    portalBusy = true;
    if (panel) closePanel();
    const f = fadeEl(); f.style.opacity = '1';
    setTimeout(() => {
      const a = PORTAL_ARRIVAL;
      player.teleport(a.x, a.z, PORTAL_ARRIVAL_YAW);   // same shared open world; facing east toward Kivo at Long Trestle
      player.tpN = (player.tpN || 0) + 1;
      try { if (typeof portalHandler === 'function') portalHandler({ from: PORTAL, to: a }); } catch (e) {}
      try { bus.emit('storyVein:portalEnter', { from: PORTAL, to: a }); } catch (e) {}
      if (camera) {
        camera.x = a.x;
        camera.z = a.z;
        camera.y = gy(a.x, a.z);
        if (typeof camera.syncTeleport === 'function') camera.syncTeleport(player.tpN);
        if (typeof camera._resetSteering === 'function') {
          camera._resetSteering(Math.atan2(LONG_TRESTLE_KIVO.x - a.x, -(LONG_TRESTLE_KIVO.z - a.z)));
        }
        if (typeof camera.update === 'function') camera.update(0, a.x, gy(a.x, a.z), a.z);
      }
      ui.toast('Long Trestle');
      refreshTracker(); syncCompass();
      setTimeout(() => { f.style.opacity = '0'; portalBusy = false; }, 140);
    }, 360);
    return true;
  }
  function openPortal() {
    if (!portalOpen()) return;
    return showPanel('Foldway · To Long Trestle', 'The Foldway leads to the west end of Long Trestle.', [['Enter', () => { closePanel(); enterPortal(); }], ['Leave', closePanel, 'sec']]);
  }

  function openSpot(k) {
    if (k === 'watch') return openCauseway();
    if (k === 'portal') return openPortal();
    if (k === 'pine') return openPine();
    if (k === 'marrow') return openMarrow();
    if (k === 'causeway') {
      // Single authored Watch Dispatch location is (-419.4, 699.3). Legacy paid saves stay readable; unread progress cannot claim at (380, 1080).
      if (st.causeway === 'done') return showPanel('Letter from Fort Arven · Long Trestle', LINES.causewayDone, [['Leave', closePanel, 'sec']]);
      return;
    }
    return openNesta();
  }
  function interact() {
    if (panel || !target || !player.alive) return;
    if (roadStops && roadStops.dialogueOpen && roadStops.dialogueOpen()) return;
    openSpot(target);
  }
  act.addEventListener('pointerdown', stop);
  act.addEventListener('pointerup', (e) => { stop(e); interact(); });
  act.addEventListener('click', (e) => e.stopPropagation());

  const sc = { x: 0, y: 0, vis: false };
  const gy = (x, z) => (level && level.terrainY ? level.terrainY(x, z) : 0);
  function marker(k) {
    const s = stage();
    if (k === 'nesta') { if (s < 3) return ''; if (s === 3) return st.nesta === 'heard' ? '!' : '?'; return ''; }
    if (k === 'pine') { if (st.nesta === 'done' && st.pine !== 'done') return st.grist === 'done' ? '?' : '!'; return ''; }
    if (k === 'marrow') return s === 7 ? '!' : '';
    if (k === 'causeway') return '';
    if (k === 'watch') return (s === 8 && !questEngine?.state?.flags?.flag_z1_dispatch_read) ? '!' : '';
    if (k === 'portal') return portalOpen() ? '\u25ce' : '';
    return '';
  }
  let hudT = 0;
  function update(dt) {
    if (panel && panelFrom && (!player.alive || Math.hypot(player.x - panelFrom.x, player.z - panelFrom.z) > 7)) closePanel();
    const blocked = panel || (roadStops && roadStops.dialogueOpen && roadStops.dialogueOpen());
    const s0 = stage();
    let bestK = null, bestD = Infinity;
    const dists = {};
    for (const k of PLATE_KEYS) {
      const sp = SPOT_OF(k);
      const d = Math.hypot(sp.x - player.x, sp.z - player.z);
      dists[k] = d;
      if (k === 'pine' && typeof pineHandler === 'function') continue; // Phase 4.5 southernOrlain owns #cfAct at Ithval Roll of Stones
      if (k === 'causeway') continue; // Phase 4.6: single authored Watch Dispatch at (-419.4, 699.3); never claim unread letter at (380, 1080)
      if (k === 'watch' && questEngine?.state?.flags?.flag_z1_dispatch_read) continue; // Phase 4.6: dispatch read; Long Trestle uses #cfAct for Kivo & Hester
      if (k === 'watch' && s0 !== 8) continue;              // the nearby dispatch only matters during Causeway Watch
      if (k === 'portal' && !portalOpen()) continue;
      const r = k === 'nesta' ? 3.8 : 4.6;
      if (!blocked && d < r && d < bestD) { bestD = d; bestK = k; }
    }
    // Guild Wars 2 style: walking into the portal takes you through (small radius, must be alive and not in a dialogue)
    if (portalOpen() && !blocked && player.alive && !portalBusy && dists.portal < 1.9) enterPortal();
    target = bestK;
    if (target) {
      const label = ACT_LABELS[target];
      if (act.dataset.l !== label) { act.dataset.l = label; act.textContent = label; }
      act.style.display = 'block';
    } else act.style.display = 'none';

    for (const k of PLATE_KEYS) {
      const el = plates[k], m = marker(k), sp = SPOT_OF(k), d = dists[k];
      if (!m || d > 36 || blocked) { el.style.display = 'none'; continue; }
      camera.worldToScreen(sp.x, gy(sp.x, sp.z) + (sp.plateY || 1.8), sp.z, sc);
      if (!sc.vis) { el.style.display = 'none'; continue; }
      const mkEl = el.querySelector('.mk'); if (mkEl.textContent !== m) mkEl.textContent = m; mkEl.className = 'mk' + (m === '!' ? ' turn' : '');
      el.style.display = 'block'; el.style.opacity = String(Math.min(1, (36 - d) / 6 + 0.15));
      const hw = el.offsetWidth / 2 + 6, cx = Math.max(hw, Math.min(innerWidth - hw, sc.x));
      el.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + sc.y.toFixed(1) + 'px,0) translate(-50%,-100%)';
    }
    // portal ground ring
    {
      const d = dists.portal;
      let shown = false;
      if (portalOpen() && d < 40 && !blocked) {
        const y0 = gy(PORTAL.x, PORTAL.z);
        camera.worldToScreen(PORTAL.x, y0 + 0.05, PORTAL.z, sc);
        if (sc.vis) {
          const c = { x: sc.x, y: sc.y };
          camera.worldToScreen(PORTAL.x + 1.6, y0 + 0.05, PORTAL.z, sc);
          const rx = Math.hypot(sc.x - c.x, sc.y - c.y);
          camera.worldToScreen(PORTAL.x, y0 + 0.05, PORTAL.z + 1.6, sc);
          const rz = Math.hypot(sc.x - c.x, sc.y - c.y);
          if (rx > 2) {
            ring.style.display = 'block';
            ring.style.transform = 'translate3d(' + c.x.toFixed(1) + 'px,' + c.y.toFixed(1) + 'px,0) scale(' + (rx / 32).toFixed(3) + ',' + (Math.max(rz, rx * 0.3) / 32).toFixed(3) + ')';
            shown = true;
          }
        }
      }
      if (!shown) ring.style.display = 'none';
    }
    hudT += dt; if (hudT > 0.4) { hudT = 0; refreshTracker(); syncCompass(); }
  }
  syncCompass();

  return {
    update, stage, objective, state: () => JSON.parse(JSON.stringify(st)), spots: SPOTS, open: openSpot, interact, close: closePanel,
    reset() { st = fresh(); save(); refreshTracker(); syncCompass(); },
    portal: { spot: PORTAL, arrival: PORTAL_ARRIVAL, dispatch: WATCH_DISPATCH, open: portalOpen, enter: enterPortal },
    completeGrist,
    setDessaHandler(fn) { dessaHandler = typeof fn === 'function' ? fn : null; },
    setPineHandler(fn) { pineHandler = typeof fn === 'function' ? fn : null; },
    setGristHandler(fn) { gristHandler = typeof fn === 'function' ? fn : null; },
    finalizeNestaTurnIn,
    finalizePine,
    finalizeGrist,
    setMarrowHandler(fn) { marrowHandler = typeof fn === 'function' ? fn : null; },
    setCausewayHandler(fn) { causewayHandler = typeof fn === 'function' ? fn : null; },
    setPortalHandler(fn) { portalHandler = typeof fn === 'function' ? fn : null; },
    finalizeMarrow,
    finalizeCauseway,
    sync: () => { refreshTracker(); syncCompass(); },
  };
}
