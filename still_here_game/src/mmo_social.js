// Still Here MMO social layer (open world only): player identity, floating player nameplates, quick-chat / emotes with overhead
// speech bubbles, party invites + live party strip, and party data for the travel map. Self-contained in mmo_social.js so Astra's
// Phase 20 HUD can reskin it later without touching ui.js or the prologue.
//
// Networking: rides on the existing Photon room through mp.js (mp.socialOut listener + mp.sendSocial). Social messages are
// EV.MSG packets whose "k" starts with "soc_": soc_meta (identity heartbeat), soc_chat (chat / emote), soc_pinv (party invite),
// soc_pacc (invite accepted), soc_pdec (invite declined), soc_pleave (left the party). Older clients ignore unknown "k" values.
// Exposed at window.__game.social.

export const NAME_KEY = 'sh_player_name_v1';
export const PARTY_KEY = 'sh_party_v1';
export const NAME_MAX = 14;
export const CHAT_MAX = 80;
export const CHAT_LOG_MAX = 80;   // shared by the Social drawer log and the bottom-left expanded chat
export const CHAT_PEEK_S = 5.5;   // transient bottom-left chat lines stay visible this long, then fade
export const PARTY_MAX = 4;
export const HEARTBEAT_S = 2;
export const BUBBLE_S = 4.5;
export const QUICK = [
  { id: 'wave', label: 'Wave \ud83d\udc4b', text: 'Wave \ud83d\udc4b' },
  { id: 'follow', label: 'Follow me', text: 'Follow me' },
  { id: 'corrick', label: 'Head to Corrick', text: 'Head to Corrick' },
  { id: 'heal', label: 'Need heal', text: 'Need heal' },
  { id: 'ready', label: 'Ready!', text: 'Ready!' },
  { id: 'wait', label: 'Wait up', text: 'Wait up' },
  { id: 'nice', label: 'Nice!', text: 'Nice!' },
  { id: 'thanks', label: 'Thanks', text: 'Thanks' },
];

const clean = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const num = (v, d) => (isFinite(+v) ? +v : d);
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
const fmtDist = (d) => (d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m');
const hhmm = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

export function loadPlayerName() {
  let n = clean(lsGet(NAME_KEY), NAME_MAX);
  if (!n) { n = 'Traveler-' + (100 + Math.floor(Math.random() * 900)); lsSet(NAME_KEY, n); }
  return n;
}

const CSS = [
  '#mmoBtn{pointer-events:auto;min-height:32px;padding:7px 11px;border-radius:10px;border:1px solid rgba(120,190,255,.7);background:rgba(10,16,26,.85);color:#d6ecff;font:600 11px/1 inherit;letter-spacing:.05em;touch-action:manipulation;position:relative}',
  '#mmoBtn.inparty{border-color:#4cc9ff;box-shadow:0 0 8px rgba(76,201,255,.45)}',
  '#mmoBtn .bdg{display:none;position:absolute;right:-5px;top:-6px;min-width:15px;height:15px;border-radius:8px;background:#f0c46a;color:#1a1206;font:700 9px/15px inherit;text-align:center;padding:0 3px}',
  '#mmoBtn .bdg.on{display:block}',
  '#socialSheet{position:fixed;left:0;right:0;bottom:0;z-index:26;display:none;max-height:80vh;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;padding:10px 14px calc(var(--sab) + 16px);border-radius:16px 16px 0 0;background:linear-gradient(rgba(16,19,26,.98),rgba(8,10,14,.99));border-top:1px solid rgba(120,190,255,.6);box-shadow:0 -8px 30px #000;color:var(--ink);font-size:12px}',
  '#socialSheet.on{display:block}',
  '#socialSheet .hd{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}',
  '#socialSheet .hd b{font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#8fd0ff}',
  '#socialSheet .hd small{color:var(--dim);font-size:10px;margin-left:8px}',
  '#socialSheet .x{width:36px;height:36px;border-radius:50%;border:1px solid rgba(120,190,255,.6);background:rgba(10,16,26,.9);color:var(--bone);font-size:19px;line-height:1;touch-action:manipulation}',
  '#socialSheet h5{margin:11px 0 5px;font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#8fd0ff;font-weight:600}',
  '#socialSheet .row{display:flex;gap:6px;align-items:center}',
  '#socialSheet input[type=text]{flex:1;min-width:0;min-height:40px;padding:8px 10px;border-radius:10px;border:1px solid rgba(201,154,74,.5);background:rgba(6,7,10,.85);color:var(--bone);font:16px/1.2 inherit;outline:none;-webkit-user-select:text;user-select:text}',
  '#socialSheet button.act{flex:none;min-height:40px;padding:0 14px;border-radius:10px;border:1px solid rgba(201,154,74,.75);background:rgba(28,24,16,.92);color:var(--bone);font:600 12px/1 inherit;letter-spacing:.05em;touch-action:manipulation}',
  '#socialSheet button.act.blue{border-color:#4cc9ff;background:rgba(12,40,64,.92);color:#d6f1ff}',
  '#socialSheet button.act.red{border-color:rgba(220,110,90,.8);background:rgba(50,18,14,.9);color:#ffd2c8}',
  '#socialSheet button:disabled{opacity:.4}',
  '#socialSheet .chips{display:flex;flex-wrap:wrap;gap:6px}',
  '#socialSheet .chips button{flex:none;min-height:36px;padding:6px 12px;border-radius:18px;border:1px solid rgba(120,190,255,.5);background:rgba(16,26,40,.88);color:#e3f2ff;font:600 12px/1 inherit;touch-action:manipulation}',
  '#socialSheet .pl{display:flex;align-items:center;gap:8px;padding:7px 9px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);margin-bottom:5px}',
  '#socialSheet .pl .nm{flex:1;min-width:0;color:var(--bone);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '#socialSheet .pl .nm small{display:block;font-weight:400;color:var(--dim);font-size:10px}',
  '#socialSheet .pl.party{border-color:rgba(76,201,255,.55);background:rgba(30,90,140,.16)}',
  '#socialSheet .pl .tag{font-size:10px;color:#7fd6ff;letter-spacing:.06em}',
  '#socialSheet .pl button{min-height:34px;padding:0 12px;border-radius:9px;border:1px solid #4cc9ff;background:rgba(12,40,64,.92);color:#d6f1ff;font:600 11px/1 inherit;touch-action:manipulation}',
  '#socialSheet .pl button:disabled{opacity:.45}',
  '#socialSheet .empty{color:var(--dim);font-size:11px;padding:4px 2px}',
  '#socialSheet .log{max-height:150px;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;padding:6px 8px;border-radius:10px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.07);margin-bottom:6px}',
  '#socialSheet .log div{padding:2px 0;line-height:1.35;word-break:break-word}',
  '#socialSheet .log .t{color:var(--dim);font-size:9.5px;margin-right:5px}',
  '#socialSheet .log .w{color:#f0c46a;font-weight:600;margin-right:4px}',
  '#socialSheet .log .w.me{color:#9fd39a}',
  '#socialSheet .log .w.pt{color:#7fd6ff}',
  '#socialSheet .log .sys{color:var(--dim);font-style:italic}',
  '.mmoPlate{position:absolute;left:0;top:0;display:none;pointer-events:none;padding:2px 7px 2px;border-radius:9px;background:rgba(10,9,7,.62);border:1px solid rgba(232,210,160,.45);color:#efe4c8;font-size:10px;letter-spacing:.04em;white-space:nowrap;text-shadow:0 1px 2px #000;transition:opacity .3s;z-index:3}',
  '.mmoPlate .pb{display:block;width:36px;height:3px;margin:2px auto 0;border-radius:2px;background:rgba(5,5,8,.8);overflow:hidden}',
  '.mmoPlate .pb i{display:block;height:100%;width:100%;background:linear-gradient(#7fd59a,#2f7a4a)}',
  '.mmoPlate.party{color:#d6f6ff;border-color:#4cc9ff;background:rgba(8,34,56,.72);box-shadow:0 0 8px rgba(76,201,255,.45)}',
  '.mmoPlate.party .pb i{background:linear-gradient(#8fe3ff,#2b8fd0)}',
  '.mmoBubble{position:absolute;left:0;top:0;display:none;pointer-events:none;max-width:170px;padding:5px 9px;border-radius:11px;background:rgba(244,238,222,.94);color:#1c160e;font:600 11px/1.3 -apple-system, sans-serif;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.55);z-index:4;word-break:break-word;transition:opacity .35s}',
  '.mmoBubble:after{content:"";position:absolute;left:50%;bottom:-6px;margin-left:-5px;border:5px solid transparent;border-top-color:rgba(244,238,222,.94);border-bottom:0}',
  '.mmoBubble.party{background:rgba(214,244,255,.95);color:#06243a}',
  '.mmoBubble.party:after{border-top-color:rgba(214,244,255,.95)}',
  '#mmoParty{position:fixed;right:calc(var(--sar) + 12px);top:calc(var(--sat) + 58px);z-index:8;display:none;flex-direction:column;gap:4px;width:132px;pointer-events:none}',
  '#mmoParty.on{display:flex}',
  '#mmoParty .pm{pointer-events:auto;padding:4px 7px 5px;border-radius:9px;background:rgba(6,16,28,.72);border:1px solid rgba(76,201,255,.55);color:#d6f1ff;font-size:10px;line-height:1.25;touch-action:manipulation;cursor:pointer}',
  '#mmoParty .pm.trk{border-color:#4ade80;box-shadow:0 0 7px rgba(74,222,128,.45)}',
  '#mmoParty .pm .n{display:flex;justify-content:space-between;gap:4px;white-space:nowrap}',
  '#mmoParty .pm .n b{font-weight:600;overflow:hidden;text-overflow:ellipsis}',
  '#mmoParty .pm .n span{color:#9fd8ff;font-size:9px}',
  '#mmoParty .pm .hb{display:block;height:4px;margin-top:3px;border-radius:2px;background:rgba(255,255,255,.12);overflow:hidden}',
  '#mmoParty .pm .hb i{display:block;height:100%;background:linear-gradient(#8fe3ff,#2b8fd0);transition:width .3s}',
  '#mmoParty .pm .d{display:block;margin-top:2px;font-size:9px;color:var(--dim)}',
  '#mmoInvite{position:fixed;left:50%;transform:translateX(-50%);top:calc(var(--sat) + 150px);z-index:30;display:none;width:min(320px,88vw);padding:10px 12px;border-radius:14px;background:rgba(8,16,28,.95);border:1px solid #4cc9ff;box-shadow:0 6px 24px #000;color:#e3f2ff;font-size:12.5px;text-align:center}',
  '#mmoInvite.on{display:block}',
  '#mmoInvite .btns{display:flex;gap:8px;margin-top:8px}',
  '#mmoInvite button{flex:1;min-height:42px;border-radius:11px;font:600 13px/1 inherit;touch-action:manipulation}',
  '#mmoInvite .yes{border:1px solid #4ade80;background:rgba(20,60,36,.95);color:#bbf7d0}',
  '#mmoInvite .no{border:1px solid rgba(220,110,90,.8);background:rgba(50,18,14,.92);color:#ffd2c8}',
  // Social button sits directly under Bag / Stats in the top-left HUD stack
  '#mmoSocialRow{display:flex;gap:6px;align-items:center}',
  // bottom-left transient chat (pointer-events none: never steals touches) + Chat tab + expanded chat log
  '#mmoChatPeek{position:fixed;left:calc(var(--sal) + 12px);bottom:calc(var(--sab) + 84px);z-index:7;pointer-events:none;width:min(200px,52vw);display:flex;flex-direction:column;gap:3px;align-items:flex-start}',
  '#mmoChatPeek .ln{max-width:100%;padding:3px 8px;border-radius:9px;background:rgba(8,9,12,.42);color:var(--bone);font-size:11px;line-height:1.3;text-shadow:0 1px 2px #000;word-break:break-word;opacity:0;transform:translateY(4px);transition:opacity .45s,transform .45s}',
  '#mmoChatPeek .ln.in{opacity:1;transform:none}',
  '#mmoChatPeek .ln.out{opacity:0}',
  '#mmoChatPeek .ln b{font-weight:600;color:#f0c46a;margin-right:4px}',
  '#mmoChatPeek .ln b.me{color:#9fd39a}#mmoChatPeek .ln b.pt{color:#7fd6ff}',
  '#mmoChatPeek .ln.sys{font-style:italic;color:rgba(232,223,200,.75);font-size:10px}',
  '#mmoChatTab{position:fixed;left:calc(var(--sal) + 12px);bottom:calc(var(--sab) + 52px);z-index:8;min-height:26px;padding:4px 11px;border-radius:13px;border:1px solid rgba(120,190,255,.45);background:rgba(8,12,20,.5);color:rgba(214,236,255,.85);font:600 10.5px/1 inherit;letter-spacing:.08em;touch-action:manipulation;display:flex;align-items:center;gap:5px}',
  '#mmoChatTab .dot{display:none;width:7px;height:7px;border-radius:50%;background:#f0c46a;box-shadow:0 0 5px rgba(240,196,106,.8)}',
  '#mmoChatTab.unread .dot{display:block}',
  '#mmoChatTab.open{border-color:#4cc9ff;color:#d6f1ff}',
  '#mmoChatFull{position:fixed;left:calc(var(--sal) + 12px);bottom:calc(var(--sab) + 84px);z-index:22;display:none;flex-direction:column;width:200px;max-height:min(330px,46vh);border-radius:12px;border:1px solid rgba(120,190,255,.5);background:rgba(8,11,18,.86);box-shadow:0 6px 22px #000;color:var(--ink);font-size:11.5px;overflow:hidden}',
  '#mmoChatFull.on{display:flex}',
  '#mmoChatFull .hd{display:flex;align-items:center;justify-content:space-between;padding:4px 6px 4px 10px;border-bottom:1px solid rgba(120,190,255,.25)}',
  '#mmoChatFull .hd b{font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;color:#8fd0ff}',
  '#mmoChatFull .x{width:30px;height:30px;border-radius:50%;border:1px solid rgba(120,190,255,.5);background:rgba(10,16,26,.9);color:var(--bone);font-size:17px;line-height:1;touch-action:manipulation}',
  '#mmoChatFull .list{flex:1;min-height:60px;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;padding:6px 10px}',
  '#mmoChatFull .list div{padding:2px 0;line-height:1.35;word-break:break-word}',
  '#mmoChatFull .t{color:var(--dim);font-size:9.5px;margin-right:5px}',
  '#mmoChatFull .w{color:#f0c46a;font-weight:600;margin-right:4px}',
  '#mmoChatFull .w.me{color:#9fd39a}#mmoChatFull .w.pt{color:#7fd6ff}',
  '#mmoChatFull .sys,#mmoChatFull .empty{color:var(--dim);font-style:italic}',
  '#mmoChatFull .send{display:flex;gap:6px;padding:6px 8px 8px;border-top:1px solid rgba(120,190,255,.2)}',
  '#mmoChatFull input{flex:1;min-width:0;min-height:34px;padding:6px 9px;border-radius:9px;border:1px solid rgba(201,154,74,.5);background:rgba(6,7,10,.85);color:var(--bone);font:16px/1.2 inherit;outline:none;-webkit-user-select:text;user-select:text}',
  '#mmoChatFull .send button{flex:none;min-height:34px;padding:0 12px;border-radius:9px;border:1px solid #4cc9ff;background:rgba(12,40,64,.92);color:#d6f1ff;font:600 12px/1 inherit;touch-action:manipulation}',
  'body:has(#nmMap.on) #mmoChatPeek,body:has(#nmMap.on) #mmoChatTab,body:has(#socialSheet.on) #mmoChatPeek,body:has(#socialSheet.on) #mmoChatTab,body:has(#rsDrawer.on) #mmoChatPeek,body:has(#rsDrawer.on) #mmoChatTab{visibility:hidden}',
].join('\n');

export function createSocial({ mp, player, camera, level, rpg, skills, navMap, ui }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const mk = (tag, id, parent, cls) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; (parent || document.body).appendChild(e); return e; };
  const toast = (t) => { if (ui && ui.toast) ui.toast(t); };
  const remotes = () => (mp && mp.remotes) ? mp.remotes : new Map();
  const myNr = () => (mp && mp.net) ? mp.net.myNr : 0;
  const online = () => !!(mp && mp.net && mp.net.online);

  // ---------- identity ----------
  let myName = loadPlayerName();
  let partyId = lsGet(PARTY_KEY) || ''; let hadParty = false;
  const saveParty = () => lsSet(PARTY_KEY, partyId || null);
  const myLevel = () => { try { return rpg && rpg.getState ? (rpg.getState().level | 0) || 1 : 1; } catch (e) { return 1; } };
  const myClass = () => { try { return skills && skills.getClass ? skills.getClass() : ''; } catch (e) { return ''; } };
  const meta = new Map();           // actorNr -> { name, level, classId, hp, maxHp, partyId, t }
  const gone = new Map();           // actorNr -> time it vanished (party grace across room re-joins)
  let lastMetaSig = '', hbT = 0, lastRoom = '';

  // ---------- chat ----------
  const chatLog = [];               // { from, name, text, t, me, sys }
  const bubbles = new Map();        // key 'me' | nr -> { el, until, text }

  // ---------- party ----------
  const invitesOut = new Map();     // nr -> expiry time
  let inviteIn = null;              // { nr, name, partyId, until }
  const partyMembers = () => {
    if (!partyId) return [];
    const out = [];
    for (const [nr, r] of remotes()) {
      const m = meta.get(nr);
      if (m && m.partyId === partyId) out.push({ nr, r, m });
    }
    return out;
  };
  const inParty = () => !!partyId && partyMembers().length > 0;
  const nameOf = (nr) => { const m = meta.get(nr); if (m && m.name) return m.name; const r = remotes().get(nr); return (r && r.name) || ('Player ' + nr); };
  const isPartyNr = (nr) => { const m = meta.get(nr); return !!partyId && !!m && m.partyId === partyId; };

  const send = (msg, to) => { if (mp && mp.sendSocial) mp.sendSocial(msg, to); };
  function myMeta() { return { k: 'soc_meta', n: myName, l: myLevel(), c: myClass(), h: Math.round(player.hp), m: Math.round(player.maxHp), p: partyId || '' }; }
  function broadcastMeta(force) {
    if (!online()) return;
    const m = myMeta(), sig = JSON.stringify(m);
    if (!force && sig === lastMetaSig) return;
    lastMetaSig = sig; send(m);
  }

  // ---------- DOM ----------
  const hud = document.getElementById('rsHud');
  const coinRow = hud ? hud.querySelector('#rsrow, .rsrow') : null;
  const btn = document.createElement('button'); btn.id = 'mmoBtn'; btn.type = 'button'; btn.setAttribute('aria-label', 'Social and party');
  btn.innerHTML = 'Social<span class="bdg"></span>';
  if (coinRow && hud) { const srow = document.createElement('div'); srow.id = 'mmoSocialRow'; srow.appendChild(btn); coinRow.insertAdjacentElement('afterend', srow); }
  else if (hud) hud.appendChild(btn); else document.body.appendChild(btn);
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend']) btn.addEventListener(ev, (e) => e.stopPropagation());

  const sheet = mk('div', 'socialSheet'); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Social and party');
  sheet.innerHTML =
    '<div class="hd"><span><b>Social</b><small class="net"></small></span><button class="x" type="button" aria-label="Close social">\u00d7</button></div>' +
    '<h5>Your name</h5><div class="row"><input type="text" class="nmIn" maxlength="' + NAME_MAX + '" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Display name"><button type="button" class="act nmSave">Rename</button></div>' +
    '<h5>Quick chat &amp; emotes</h5><div class="chips quick"></div>' +
    '<h5>Nearby players</h5><div class="plist"></div><div class="row prow"></div>' +
    '<h5>Room chat</h5><div class="log"></div><div class="row"><input type="text" class="chIn" maxlength="' + CHAT_MAX + '" placeholder="Say something\u2026" autocomplete="off" aria-label="Chat message"><button type="button" class="act blue chSend">Send</button></div>';
  for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'touchend']) sheet.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  sheet.addEventListener('click', (e) => e.stopPropagation());
  const nmIn = sheet.querySelector('.nmIn'), plistEl = sheet.querySelector('.plist'), prowEl = sheet.querySelector('.prow');
  const logEl = sheet.querySelector('.log'), chIn = sheet.querySelector('.chIn'), netEl = sheet.querySelector('.net'), quickEl = sheet.querySelector('.quick');
  nmIn.value = myName;
  for (const q of QUICK) { const b = document.createElement('button'); b.type = 'button'; b.textContent = q.label; b.dataset.q = q.id; b.addEventListener('click', () => sendChat(q.text, q.id)); quickEl.appendChild(b); }
  let sheetOpen = false;
  function openSheet() { sheetOpen = true; nmIn.value = myName; sheet.classList.add('on'); renderSheet(); }
  function closeSheet() { sheetOpen = false; sheet.classList.remove('on'); try { document.activeElement && document.activeElement.blur(); } catch (e) {} }
  btn.addEventListener('click', (e) => { e.stopPropagation(); if (sheetOpen) closeSheet(); else openSheet(); });
  sheet.querySelector('.x').addEventListener('click', closeSheet);

  function doRename() {
    const n = clean(nmIn.value, NAME_MAX);
    if (!n) { nmIn.value = myName; return false; }
    myName = n; nmIn.value = n; lsSet(NAME_KEY, n);
    broadcastMeta(true); renderSheet(); toast('Name set: ' + n);
    return true;
  }
  sheet.querySelector('.nmSave').addEventListener('click', doRename);
  const guardTyping = (inp, onEnter) => {
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); onEnter(); } else if (e.key === 'Escape') inp.blur(); });
    inp.addEventListener('keyup', (e) => e.stopPropagation());
    inp.addEventListener('keypress', (e) => e.stopPropagation());
  };
  guardTyping(nmIn, () => { doRename(); nmIn.blur(); });

  function doSendCustom() {
    const t = clean(chIn.value, CHAT_MAX); if (!t) return false;
    chIn.value = ''; sendChat(t, ''); return true;
  }
  sheet.querySelector('.chSend').addEventListener('click', doSendCustom);
  guardTyping(chIn, () => { doSendCustom(); });

  const partyEl = mk('div', 'mmoParty');
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend']) partyEl.addEventListener(ev, (e) => e.stopPropagation());
  const inviteEl = mk('div', 'mmoInvite');
  inviteEl.innerHTML = '<div class="tx"></div><div class="btns"><button type="button" class="yes">Accept</button><button type="button" class="no">Decline</button></div>';
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend']) inviteEl.addEventListener(ev, (e) => e.stopPropagation());
  inviteEl.querySelector('.yes').addEventListener('click', () => acceptInvite());
  inviteEl.querySelector('.no').addEventListener('click', () => declineInvite());

  // ---------- bottom-left chat: transient peek + Chat tab + expanded full log ----------
  const peek = mk('div', 'mmoChatPeek');
  const chatTab = mk('button', 'mmoChatTab'); chatTab.type = 'button'; chatTab.setAttribute('aria-label', 'Open chat');
  chatTab.innerHTML = 'Chat<span class="dot"></span>';
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend']) chatTab.addEventListener(ev, (e) => e.stopPropagation());
  const full = mk('div', 'mmoChatFull'); full.setAttribute('role', 'dialog'); full.setAttribute('aria-label', 'Chat history');
  full.innerHTML = '<div class="hd"><b>Chat</b><button class="x" type="button" aria-label="Close chat">\u00d7</button></div><div class="list" id="mmoChatList"></div>' +
    '<div class="send"><input type="text" maxlength="' + CHAT_MAX + '" placeholder="Say something\u2026" autocomplete="off" aria-label="Chat message"><button type="button">Send</button></div>';
  for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'touchend']) full.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  full.addEventListener('click', (e) => e.stopPropagation());
  const fullList = full.querySelector('.list'), fullIn = full.querySelector('input');
  let fullOpen = false, unread = 0;
  function lineNode(e, withTime) {
    const d = document.createElement('div');
    if (withTime) { const t = document.createElement('span'); t.className = 't'; t.textContent = hhmm(e.t); d.appendChild(t); }
    if (e.sys) { d.classList.add('sys'); const sp = document.createElement('span'); sp.className = 'sys'; sp.textContent = e.text; d.appendChild(sp); }
    else {
      const w = document.createElement('b'); w.className = 'w' + (e.me ? ' me' : isPartyNr(e.from) ? ' pt' : ''); w.textContent = e.name + ':';
      d.append(w, document.createTextNode(e.text));
    }
    return d;
  }
  function renderFull() {
    if (!fullOpen) return;
    fullList.innerHTML = '';
    if (!chatLog.length) { const d = document.createElement('div'); d.className = 'empty'; d.textContent = 'No messages yet.'; fullList.appendChild(d); }
    for (const e of chatLog) fullList.appendChild(lineNode(e, true));
    fullList.scrollTop = fullList.scrollHeight;
  }
  function openFull() { fullOpen = true; unread = 0; chatTab.classList.remove('unread'); chatTab.classList.add('open'); full.classList.add('on'); peek.style.visibility = 'hidden'; renderFull(); }
  function closeFull() { fullOpen = false; chatTab.classList.remove('open'); full.classList.remove('on'); peek.style.visibility = ''; try { fullIn.blur(); } catch (e) {} }
  chatTab.addEventListener('click', (e) => { e.stopPropagation(); if (fullOpen) closeFull(); else openFull(); });
  full.querySelector('.x').addEventListener('click', closeFull);
  function fullSend() { const t = clean(fullIn.value, CHAT_MAX); if (!t) return false; fullIn.value = ''; return sendChat(t, ''); }
  full.querySelector('.send button').addEventListener('click', fullSend);
  guardTyping(fullIn, () => { fullSend(); });
  function peekLine(e) {
    if (fullOpen) return;
    const d = lineNode(e, false); d.className = (d.className ? d.className + ' ' : '') + 'ln';
    peek.appendChild(d);
    while (peek.children.length > 4) peek.firstChild.remove();
    requestAnimationFrame(() => d.classList.add('in'));
    setTimeout(() => d.classList.add('out'), CHAT_PEEK_S * 1000);
    setTimeout(() => d.remove(), (CHAT_PEEK_S + 0.6) * 1000);
  }

  const plates = new Map();   // nr -> { el, hpEl }
  function plateFor(nr) {
    let p = plates.get(nr);
    if (!p) { const el = mk('div', null, document.getElementById('wui') || document.body, 'mmoPlate'); el.innerHTML = '<span class="tx"></span><span class="pb"><i></i></span>'; p = { el, tx: el.querySelector('.tx'), hpEl: el.querySelector('.pb i') }; plates.set(nr, p); }
    return p;
  }
  function bubbleFor(key) {
    let b = bubbles.get(key);
    if (!b) { const el = mk('div', null, document.getElementById('wui') || document.body, 'mmoBubble'); b = { el, until: 0, text: '' }; bubbles.set(key, b); }
    return b;
  }
  function showBubble(key, text) { const b = bubbleFor(key); b.text = text; b.el.textContent = text; b.until = performance.now() / 1000 + BUBBLE_S; }

  // ---------- chat logic ----------
  function pushLog(entry) {
    chatLog.push(entry); while (chatLog.length > CHAT_LOG_MAX) chatLog.shift();
    renderLog();
    peekLine(entry); renderFull();
    if (!entry.me && !fullOpen) { unread++; chatTab.classList.add('unread'); }
  }
  function renderLog() {
    logEl.innerHTML = '';
    if (!chatLog.length) { const d = document.createElement('div'); d.className = 'sys'; d.textContent = 'No messages yet.'; logEl.appendChild(d); return; }
    for (const e of chatLog) {
      const d = document.createElement('div');
      const t = document.createElement('span'); t.className = 't'; t.textContent = hhmm(e.t);
      d.appendChild(t);
      if (e.sys) { const s = document.createElement('span'); s.className = 'sys'; s.textContent = e.text; d.appendChild(s); }
      else {
        const w = document.createElement('span'); w.className = 'w' + (e.me ? ' me' : isPartyNr(e.from) ? ' pt' : ''); w.textContent = e.name + ':';
        d.append(w, document.createTextNode(e.text));
      }
      logEl.appendChild(d);
    }
    logEl.scrollTop = logEl.scrollHeight;
  }
  function sendChat(text, quickId) {
    const t = clean(text, CHAT_MAX); if (!t) return false;
    send({ k: 'soc_chat', t, q: quickId || '' });
    showBubble('me', t);
    pushLog({ from: myNr(), name: myName, text: t, t: Date.now(), me: true });
    return true;
  }

  // ---------- party logic ----------
  function newPartyId() { return 'pt' + myNr() + '_' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  function invite(nr) {
    nr = +nr; if (!remotes().has(nr)) return false;
    if (isPartyNr(nr)) return false;
    if (partyId && partyMembers().length + 1 >= PARTY_MAX) { toast('Party is full (' + PARTY_MAX + ')'); return false; }
    invitesOut.set(nr, performance.now() / 1000 + 45);
    send({ k: 'soc_pinv', n: myName, p: partyId || '' }, nr);
    pushLog({ sys: true, text: 'Invited ' + nameOf(nr) + ' to a party.', t: Date.now() });
    toast('Party invite sent to ' + nameOf(nr));
    renderSheet();
    return true;
  }
  function showInvite() {
    if (!inviteIn) { inviteEl.classList.remove('on'); return; }
    inviteEl.querySelector('.tx').textContent = inviteIn.name + ' invited you to a party';
    inviteEl.classList.add('on');
  }
  function acceptInvite() {
    if (!inviteIn) return false;
    const inv = inviteIn; inviteIn = null; showInvite();
    partyId = inv.partyId || ('pt' + inv.nr + '_' + Date.now().toString(36));
    saveParty();
    send({ k: 'soc_pacc', p: partyId, n: myName }, inv.nr);
    broadcastMeta(true);
    pushLog({ sys: true, text: 'Joined ' + inv.name + '\'s party.', t: Date.now() });
    toast('Joined ' + inv.name + '\'s party');
    renderSheet(); renderParty();
    return true;
  }
  function declineInvite() {
    if (!inviteIn) return false;
    send({ k: 'soc_pdec', n: myName }, inviteIn.nr);
    inviteIn = null; showInvite(); return true;
  }
  function leaveParty() {
    if (!partyId) return false;
    const old = partyId; partyId = ''; saveParty();
    send({ k: 'soc_pleave', p: old, n: myName });
    broadcastMeta(true);
    pushLog({ sys: true, text: 'You left the party.', t: Date.now() });
    toast('Left the party');
    if (navMap && navMap.getState && navMap.clearTrack) { const s = navMap.getState(); if (s.tracking && s.tracking.partyNr != null) navMap.clearTrack(); }
    renderSheet(); renderParty();
    return true;
  }

  function onSocial(d, nr) {
    if (!d || typeof d.k !== 'string' || nr === myNr()) return;
    const now = performance.now() / 1000;
    switch (d.k) {
      case 'soc_meta': {
        const prev = meta.get(nr);
        meta.set(nr, { name: clean(d.n, NAME_MAX) || nameOf(nr), level: Math.max(1, d.l | 0), classId: clean(d.c, 20), hp: num(d.h, 0), maxHp: Math.max(1, num(d.m, 1)), partyId: clean(d.p, 40), t: now });
        gone.delete(nr);
        if (!prev) broadcastMeta(true);   // a newcomer asked / appeared: make sure they learn who we are
        break;
      }
      case 'soc_chat': {
        const t = clean(d.t, CHAT_MAX); if (!t) return;
        showBubble(nr, t);
        pushLog({ from: nr, name: nameOf(nr), text: t, t: Date.now() });
        break;
      }
      case 'soc_pinv': {
        if (partyId && d.p && d.p === partyId) return;
        inviteIn = { nr, name: clean(d.n, NAME_MAX) || nameOf(nr), partyId: clean(d.p, 40), until: now + 45 };
        showInvite();
        break;
      }
      case 'soc_pacc': {
        invitesOut.delete(nr);
        const p = clean(d.p, 40); if (!p) return;
        if (!partyId) { partyId = p; saveParty(); }
        // if we already lead a different party, the accepter's meta carries our id (they adopted it below) -- keep ours.
        if (partyId !== p) send({ k: 'soc_pacc', p: partyId, n: myName, fix: 1 }, nr);
        broadcastMeta(true);
        const nm = clean(d.n, NAME_MAX) || nameOf(nr);
        pushLog({ sys: true, text: nm + ' joined the party.', t: Date.now() });
        toast(nm + ' joined your party');
        renderSheet(); renderParty();
        break;
      }
      case 'soc_pdec': {
        invitesOut.delete(nr);
        toast((clean(d.n, NAME_MAX) || nameOf(nr)) + ' declined your party invite');
        renderSheet();
        break;
      }
      case 'soc_pleave': {
        if (partyId && d.p === partyId) { pushLog({ sys: true, text: (clean(d.n, NAME_MAX) || nameOf(nr)) + ' left the party.', t: Date.now() }); toast((clean(d.n, NAME_MAX) || nameOf(nr)) + ' left the party'); }
        break;
      }
      default: break;
    }
    // accepter adopts the leader's party if the leader corrected it
    if (d.k === 'soc_pacc' && d.fix && clean(d.p, 40)) { partyId = clean(d.p, 40); saveParty(); broadcastMeta(true); }
  }
  if (mp) mp.socialOut = onSocial;

  // ---------- sheet rendering ----------
  function renderSheet() {
    if (!sheetOpen) return;
    netEl.textContent = online() ? '\u00b7 online \u00b7 ' + (mp.net.roomName || '') : '\u00b7 offline';
    plistEl.innerHTML = '';
    const list = [...remotes().entries()];
    if (!list.length) { const e = document.createElement('div'); e.className = 'empty'; e.textContent = online() ? 'No other players in this room yet.' : 'Offline: playing solo.'; plistEl.appendChild(e); }
    for (const [nr, r] of list) {
      const m = meta.get(nr) || {};
      const dist = r.have ? Math.hypot(r.x - player.x, r.z - player.z) : null;
      const row = document.createElement('div'); row.className = 'pl' + (isPartyNr(nr) ? ' party' : ''); row.dataset.nr = nr;
      const nm = document.createElement('div'); nm.className = 'nm';
      nm.textContent = (isPartyNr(nr) ? '\u2605 ' : '') + nameOf(nr);
      const sm = document.createElement('small'); sm.textContent = 'Lv ' + (m.level || '?') + (dist != null ? ' \u00b7 ' + fmtDist(dist) : '') + (m.hp != null ? ' \u00b7 HP ' + Math.round(m.hp) + '/' + Math.round(m.maxHp) : '');
      nm.appendChild(sm); row.appendChild(nm);
      if (isPartyNr(nr)) { const tg = document.createElement('span'); tg.className = 'tag'; tg.textContent = 'In Party'; row.appendChild(tg); }
      else {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'inv';
        const pend = (invitesOut.get(nr) || 0) > performance.now() / 1000;
        b.textContent = pend ? 'Invited' : 'Invite'; b.disabled = pend;
        b.addEventListener('click', () => invite(nr)); row.appendChild(b);
      }
      plistEl.appendChild(row);
    }
    prowEl.innerHTML = '';
    if (partyId) {
      const lv = document.createElement('button'); lv.type = 'button'; lv.className = 'act red'; lv.textContent = 'Leave Party'; lv.addEventListener('click', leaveParty); prowEl.appendChild(lv);
      const info = document.createElement('span'); info.className = 'empty'; info.textContent = 'Party: ' + (partyMembers().length + 1) + '/' + PARTY_MAX; prowEl.appendChild(info);
    }
  }

  // ---------- party strip ----------
  let stripSig = '';
  function trackMember(nr) {
    const r = remotes().get(nr); if (!r || !navMap || !navMap.setTrack) return false;
    return navMap.setTrack({ name: nameOf(nr), x: r.x, z: r.z, partyNr: nr });
  }
  function renderParty() {
    const mem = partyMembers();
    partyEl.classList.toggle('on', mem.length > 0);
    btn.classList.toggle('inparty', mem.length > 0);
    const trk = navMap && navMap.getState ? navMap.getState().tracking : null;
    const sig = mem.map(({ nr, r, m }) => [nr, nameOf(nr), m.level, Math.round(m.hp), Math.round(m.maxHp), r.have ? Math.round(Math.hypot(r.x - player.x, r.z - player.z)) : -1, trk && trk.partyNr === nr ? 1 : 0].join(':')).join('|');
    if (sig === stripSig) return;
    stripSig = sig; partyEl.innerHTML = '';
    for (const { nr, r, m } of mem) {
      const d = document.createElement('div'); d.className = 'pm' + (trk && trk.partyNr === nr ? ' trk' : ''); d.dataset.nr = nr;
      d.setAttribute('aria-label', 'Track ' + nameOf(nr));
      const dist = r.have ? fmtDist(Math.hypot(r.x - player.x, r.z - player.z)) : '\u2026';
      const n = document.createElement('div'); n.className = 'n';
      const b = document.createElement('b'); b.textContent = '\u2605 ' + nameOf(nr); const l = document.createElement('span'); l.textContent = 'Lv ' + m.level;
      n.append(b, l);
      const hb = document.createElement('span'); hb.className = 'hb'; const hi = document.createElement('i'); hi.style.width = (100 * Math.max(0, Math.min(1, m.hp / m.maxHp))) + '%'; hb.appendChild(hi);
      const dd = document.createElement('span'); dd.className = 'd'; dd.textContent = dist + (trk && trk.partyNr === nr ? ' \u00b7 tracking' : ' \u00b7 tap to track');
      d.append(n, hb, dd);
      d.addEventListener('click', () => { trackMember(nr); toast('Tracking ' + nameOf(nr)); });
      partyEl.appendChild(d);
    }
  }

  // ---------- per frame ----------
  const sc = { x: 0, y: 0, vis: false };
  const gy = (x, z) => level.terrainY(x, z);
  const HEAD = 1.92;
  let knownNrs = new Set(), sheetT = 0, lastT = performance.now() / 1000;

  function placeOver(el, x, z, h, extraUp, fade) {
    camera.worldToScreen(x, gy(x, z) + h, z, sc);
    if (!sc.vis) { el.style.display = 'none'; return false; }
    el.style.display = 'block';
    el.style.transform = 'translate3d(' + sc.x.toFixed(1) + 'px,' + (sc.y - extraUp).toFixed(1) + 'px,0) translate(-50%,-100%)';
    el.style.opacity = fade == null ? '' : fade.toFixed(2);
    return true;
  }

  function update() {
    const now = performance.now() / 1000, dt = Math.min(0.2, now - lastT); lastT = now;
    // room change / rejoin: re-announce ourselves
    if (mp && mp.net && mp.net.roomName !== lastRoom) { lastRoom = mp.net.roomName; lastMetaSig = ''; hbT = 0; }
    hbT -= dt;
    if (online()) { if (hbT <= 0) { hbT = HEARTBEAT_S; broadcastMeta(true); } else broadcastMeta(false); }

    // disconnects: drop meta for actors no longer in the room (short grace so a brief re-join doesn't flicker the party)
    const cur = new Set(remotes().keys());
    for (const nr of knownNrs) if (!cur.has(nr)) gone.set(nr, now);
    for (const nr of cur) gone.delete(nr);
    for (const [nr, t] of gone) if (now - t > 3) {
      const m = meta.get(nr);
      if (m && partyId && m.partyId === partyId) { pushLog({ sys: true, text: m.name + ' left the party (disconnected).', t: Date.now() }); toast(m.name + ' left the party'); }
      meta.delete(nr); gone.delete(nr); invitesOut.delete(nr);
      const p = plates.get(nr); if (p) { p.el.remove(); plates.delete(nr); }
      const b = bubbles.get(nr); if (b) { b.el.remove(); bubbles.delete(nr); }
    }
    knownNrs = cur;
    if (partyMembers().length) hadParty = true;
    if (partyId && hadParty && !partyMembers().length && gone.size === 0) { partyId = ''; saveParty(); hadParty = false; }   // everyone left / disconnected
    if (inviteIn && (now > inviteIn.until || !remotes().has(inviteIn.nr))) { inviteIn = null; showInvite(); }

    // nameplates (replace the default remote label in the open world)
    for (const [nr, r] of remotes()) {
      if (r.lbl) r.lbl.style.display = 'none';
      const p = plateFor(nr);
      if (!r.have) { p.el.style.display = 'none'; continue; }
      const m = meta.get(nr);
      const party = isPartyNr(nr);
      const d = Math.hypot(r.x - player.x, r.z - player.z);
      const txt = (party ? '\u2605 ' : '') + (m && m.name ? m.name : r.name) + ' \u00b7 Lv ' + (m ? m.level : '?');
      if (p.tx.textContent !== txt) p.tx.textContent = txt;
      p.el.classList.toggle('party', party);
      const hp = m ? m.hp : r.hp, mhp = m ? m.maxHp : r.maxHp;
      p.hpEl.style.width = (100 * Math.max(0, Math.min(1, hp / (mhp || 1)))) + '%';
      const fade = d <= 30 ? 1 : Math.max(0, 1 - (d - 30) / 35);
      if (fade <= 0.02) { p.el.style.display = 'none'; continue; }
      placeOver(p.el, r.x, r.z, HEAD + 0.42, 0, fade);
    }
    for (const [nr, p] of plates) if (!remotes().has(nr)) p.el.style.display = 'none';

    // speech bubbles
    for (const [key, b] of bubbles) {
      const left = b.until - now;
      if (left <= 0) { b.el.style.display = 'none'; continue; }
      let x, z, party = false;
      if (key === 'me') { x = player.x; z = player.z; party = inParty(); }
      else { const r = remotes().get(key); if (!r || !r.have) { b.el.style.display = 'none'; continue; } x = r.x; z = r.z; party = isPartyNr(key); }
      b.el.classList.toggle('party', party);
      const ok = placeOver(b.el, x, z, HEAD + (key === 'me' ? 0.55 : 1.05), 0, Math.min(1, left / 0.6));
      if (!ok) b.el.style.display = 'none';
    }

    renderParty();
    const bdg = btn.querySelector('.bdg'); bdg.classList.toggle('on', !!inviteIn);
    sheetT -= dt; if (sheetOpen && sheetT <= 0) { sheetT = 0.5; renderSheet(); }
  }

  // ---------- map provider ----------
  function mapPlayers() {
    const out = [];
    for (const [nr, r] of remotes()) {
      if (!r.have) continue;
      const m = meta.get(nr);
      out.push({ nr, name: m && m.name ? m.name : r.name, level: m ? m.level : null, x: r.x, z: r.z, party: isPartyNr(nr) });
    }
    return out;
  }
  if (navMap && navMap.setPlayerSource) navMap.setPlayerSource(mapPlayers);

  renderLog(); update();
  return {
    update, getState: () => ({
      name: myName, level: myLevel(), classId: myClass(), myNr: myNr(), online: online(), room: mp && mp.net ? mp.net.roomName : '',
      partyId, inParty: inParty(), sheetOpen,
      remotes: [...remotes().entries()].map(([nr, r]) => { const m = meta.get(nr) || {}; const p = plates.get(nr); return { nr, name: nameOf(nr), level: m.level || null, partyId: m.partyId || '', party: isPartyNr(nr), x: +r.x.toFixed(1), z: +r.z.toFixed(1), dist: Math.round(Math.hypot(r.x - player.x, r.z - player.z)), plate: p && p.el.style.display !== 'none' ? p.tx.textContent : null, plateParty: !!(p && p.el.classList.contains('party')), defaultLabelHidden: !r.lbl || r.lbl.style.display === 'none' }; }),
      party: partyMembers().map(({ nr, r, m }) => ({ nr, name: nameOf(nr), level: m.level, hp: m.hp, maxHp: m.maxHp, dist: Math.round(Math.hypot(r.x - player.x, r.z - player.z)) })),
      inviteIn: inviteIn ? { nr: inviteIn.nr, name: inviteIn.name } : null,
      chatOpen: fullOpen, unread, peekLines: [...peek.children].map((d) => ({ text: d.textContent, fading: d.classList.contains('out') })),
      chat: chatLog.map((e) => ({ ...e })),
      bubbles: [...bubbles.entries()].filter(([, b]) => b.until > performance.now() / 1000 && b.el.style.display !== 'none').map(([k, b]) => ({ who: k, text: b.text })),
      mapPlayers: mapPlayers(),
    }),
    rename: (n) => { nmIn.value = n; return doRename(); }, sendChat, invite, acceptInvite, declineInvite, leaveParty, trackMember,
    openSheet, closeSheet, openChat: openFull, closeChat: closeFull, NAME_KEY, PARTY_KEY,
  };
}
