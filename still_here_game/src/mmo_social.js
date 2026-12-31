import { shortcut } from './shortcuts24.js';
// Still Here MMO social layer (open world only): player identity, floating player nameplates, quick-chat / emotes with overhead
// speech bubbles, party invites + live party strip, and party data for the travel map. Self-contained in mmo_social.js so Astra's
// Phase 20 HUD can reskin it later without touching ui.js or the prologue.
//
// Networking: rides on the existing Photon room through mp.js (mp.socialOut listener + mp.sendSocial). Social messages are
// EV.MSG packets whose "k" starts with "soc_": soc_meta (identity heartbeat), soc_chat (chat / emote), soc_pinv (party invite),
// soc_pacc (invite accepted), soc_pdec (invite declined), soc_pleave (left the party). Older clients ignore unknown "k" values.
// Exposed at window.__game.social.

import { partyGuide, condition } from './partyGuide.js?v=3stand';
import { bus } from 'sh/events';
import { CFG } from 'sh/config';

export const NAME_KEY = 'sh_player_name_v1';
export const PARTY_KEY = 'sh_party_v1';
export const NAME_MAX = 14;
export const CHAT_MAX = 80;
export const CHAT_LOG_MAX = 80;   // shared by the Social drawer log and the bottom-left expanded chat
export const CHAT_PEEK_S = 5.5;   // transient bottom-left chat lines stay visible this long, then fade
export const PARTY_MAX = 5;
export const HEARTBEAT_S = 2;
export const BUBBLE_S = 4.5;
export const QUICK = [
  { id: 'wave', label: 'Wave \ud83d\udc4b', text: 'Wave \ud83d\udc4b' },
  { id: 'follow', label: 'Follow me', text: 'Follow me' },
  { id: 'corrick', label: 'Head to Bellorn', text: 'Head to Bellorn' },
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
  '#mmoParty .pm button{display:block;width:100%;margin-top:4px;min-height:24px;padding:3px 4px;border-radius:7px;border:1px solid rgba(120,190,255,.55);background:rgba(12,30,50,.9);color:#d6f1ff;font:600 9.5px/1.1 inherit;touch-action:manipulation;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '#mmoParty .pm button.on{border-color:#4ade80;color:#bbf7d0}',
  '#mmoParty .pm button.ft{border-color:#f0c46a;background:rgba(60,42,12,.92);color:#ffe2a0}',
  '#mmoParty .pm.away{border-style:dashed}',
  '#mmoFade{position:fixed;inset:0;z-index:60;background:#000;opacity:0;pointer-events:none;transition:opacity .35s}',
  '#mmoFade.on{opacity:1}',
  '#socialSheet .pl .acts{display:flex;flex-direction:column;gap:4px;align-items:stretch}',
  '#socialSheet .pl button.trk{border-color:#4ade80;color:#bbf7d0}',
  '#socialSheet .pl button.ft{border-color:#f0c46a;color:#ffe2a0}',
  '#mmoInvite{position:fixed;left:50%;transform:translateX(-50%);top:calc(var(--sat) + 150px);z-index:30;display:none;width:min(320px,88vw);padding:10px 12px;border-radius:14px;background:rgba(8,16,28,.95);border:1px solid #4cc9ff;box-shadow:0 6px 24px #000;color:#e3f2ff;font-size:12.5px;text-align:center}',
  '#mmoInvite.on{display:block}',
  '#mmoInvite .btns{display:flex;gap:8px;margin-top:8px}',
  '#mmoInvite button{flex:1;min-height:42px;border-radius:11px;font:600 13px/1 inherit;touch-action:manipulation}',
  '#mmoInvite .yes{border:1px solid #4ade80;background:rgba(20,60,36,.95);color:#bbf7d0}',
  '#mmoInvite .no{border:1px solid rgba(220,110,90,.8);background:rgba(50,18,14,.92);color:#ffd2c8}',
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
  /* tap-on-player action pill (Whisper / Invite), self-contained so the Phase 20 HUD restyle cannot break it */
  '#mmoTapPill{position:fixed;left:0;top:0;z-index:21;display:none;pointer-events:auto;padding:5px 6px 6px;border-radius:14px;border:1px solid rgba(201,154,74,.75);background:linear-gradient(rgba(20,18,16,.96),rgba(8,8,11,.97));box-shadow:0 4px 16px rgba(0,0,0,.7),inset 0 0 0 1px rgba(0,0,0,.6);color:#e8dfc8;font:600 12px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;text-align:center;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}',
  '#mmoTapPill.on{display:block}',
  '#mmoTapPill:after{content:"";position:absolute;left:calc(50% + var(--tail,0px));bottom:-6px;margin-left:-6px;border-left:6px solid transparent;border-right:6px solid transparent;border-top:6px solid rgba(201,154,74,.8)}',
  '#mmoTapPill .nm{max-width:170px;margin:1px 4px 5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;letter-spacing:.06em;color:#c9b58a;text-shadow:0 1px 2px #000}',
  '#mmoTapPill .btns{display:flex;gap:6px}',
  '#mmoTapPill button{min-height:34px;min-width:70px;padding:0 12px;border-radius:10px;border:1px solid rgba(120,190,255,.7);background:rgba(10,22,38,.92);color:#d6ecff;font:600 12px/1 inherit;letter-spacing:.03em;touch-action:manipulation}',
  '#mmoTapPill button.inv{border-color:rgba(201,154,74,.8);background:rgba(48,34,12,.92);color:#f3dca6}',
  '#mmoTapPill button:active{filter:brightness(1.35)}',
  '#mmoTapPill button:disabled{opacity:.55}',
  '#mmoTapPill .tag{display:flex;align-items:center;justify-content:center;min-height:34px;min-width:70px;padding:0 10px;border-radius:10px;border:1px dashed rgba(76,201,255,.6);color:#9fdcff;font-size:11px}',
  '#mmoChatFull .send.wh input{border-color:#c58cff;color:#ecd9ff}',
  '#mmoChatFull .whx{display:none;flex:none;align-self:center;min-height:30px;padding:0 8px;border-radius:9px;border:1px solid rgba(197,140,255,.6);background:rgba(40,18,60,.9);color:#e3c8ff;font:600 11px/1 inherit;white-space:nowrap;touch-action:manipulation}',
  '#mmoChatFull .send.wh .whx{display:block}',
  '.mmoBubble.wh{border-color:rgba(197,140,255,.8);color:#ecd9ff}',
  '#mmoChatList .wh, #mmoChatPeek .wh, #socialSheet .wh{color:#d3a8ff;font-style:italic}',
  'body:has(#nmMap.on) #mmoChatPeek,body:has(#nmMap.on) #mmoChatTab,body:has(#socialSheet.on) #mmoChatPeek,body:has(#socialSheet.on) #mmoChatTab,body:has(#rsDrawer.on) #mmoChatPeek,body:has(#rsDrawer.on) #mmoChatTab{visibility:hidden}',
].join('\n');

export function createSocial({ mp, player, camera, level, rpg, skills, navMap, ui, isOpenWorld = true }) {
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
  let partyLeaderNr = 0;
  let leaderSeq = 0;
  function setPartyLeader(nr, seq, reason) {
    nr = +nr || 0;
    if (!partyId) { nr = 0; seq = 0; }
    if (seq != null && seq < leaderSeq && partyLeaderNr && nr !== partyLeaderNr) return false;
    const prev = partyLeaderNr;
    partyLeaderNr = nr;
    if (seq != null && seq > leaderSeq) leaderSeq = seq;
    if (prev !== partyLeaderNr) {
      try {
        bus.emit('party:leaderChanged', {
          partyId,
          leaderNr: partyLeaderNr,
          leaderName: partyLeaderNr === myNr() ? myName : (partyLeaderNr ? nameOf(partyLeaderNr) : ''),
          prevLeaderNr: prev,
          reason: reason || 'update',
        });
      } catch (e) {}
    }
    return true;
  }
  function electPartyLeader(reason) {
    if (!partyId) { setPartyLeader(0, 0, reason || 'disband'); return 0; }
    const active = [myNr(), ...partyMembers().map((x) => x.nr)].filter((n) => n > 0).sort((a, b) => a - b);
    if (!active.length) return 0;
    if (partyLeaderNr && active.includes(partyLeaderNr)) return partyLeaderNr;
    setPartyLeader(active[0], leaderSeq + 1, reason || 'elect');
    return partyLeaderNr;
  }
  function transferLeader(targetNr) {
    targetNr = +targetNr;
    if (!partyId || !targetNr) return { ok: false, reason: 'no_party' };
    if (partyLeaderNr && partyLeaderNr !== myNr()) return { ok: false, reason: 'not_leader' };
    if (targetNr !== myNr() && !isPartyNr(targetNr)) return { ok: false, reason: 'not_member' };
    leaderSeq += 1;
    setPartyLeader(targetNr, leaderSeq, 'transfer');
    send({ k: 'soc_pleader', p: partyId, nr: targetNr, by: myNr(), seq: leaderSeq });
    broadcastMeta(true);
    pushLog({ sys: true, text: (targetNr === myNr() ? myName : nameOf(targetNr)) + ' is now party leader.', t: Date.now() });
    renderSheet(); renderParty();
    return { ok: true, leaderNr: targetNr, seq: leaderSeq };
  }
  // the RPG engine exposes getLevel()/getSnapshot(), not getState(): reading getState always fell back to 1, so every other player saw "Lv 1"
  const myLevel = () => { try { if (!rpg) return 1; if (rpg.getLevel) return (rpg.getLevel() | 0) || 1; if (rpg.getSnapshot) return (rpg.getSnapshot().level | 0) || 1; return rpg.getState ? (rpg.getState().level | 0) || 1 : 1; } catch (e) { return 1; } };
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

  // ---------- cross-map party presence ----------
  // Prologue and open world are separate Photon rooms, so party members in different maps cannot see each other's room packets.
  // While you are in a party, a second lightweight Photon connection joins a party room ("shpty-<partyId>") and everyone there
  // broadcasts {map, zone, room, x, z}. That is how a player in the prologue and one in the open world know where each other are.
  let cid = lsGet('sh_party_cid_v1'); if (!cid) { cid = 'c' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); lsSet('sh_party_cid_v1', cid); }
  const beacon = { client: null, Photon: null, pid: '', joined: false, joinedAt: 0, members: new Map(), sendT: 0, retryT: 0, tries: 0 };
  let lastAwayT = 0;
  const myMap = () => (isOpenWorld ? 'openworld' : 'prologue');
  const myRoom = () => (mp && mp.net ? mp.net.roomName || '' : '');
  const myZone = () => { try { return isOpenWorld && level && level.zoneAt ? level.zoneAt(player.x, player.z).id : ''; } catch (e) { return ''; } };
  function beaconStop() {
    const c = beacon.client; beacon.client = null; beacon.joined = false; beacon.members.clear();
    if (c) { try { c.onStateChange = () => {}; c.disconnect(); } catch (e) { /* already closed */ } }
  }
  async function beaconStart(pid) {
    beaconStop(); beacon.pid = pid;
    try {
      if (!beacon.Photon) { const m = await import('../vendor/photon/photon-realtime.js?v=' + CFG.net.build); beacon.Photon = m.default; }
    } catch (e) { return; }
    if (beacon.pid !== pid || !partyId) return;
    const P = beacon.Photon, N = CFG.net, LBC = P.LoadBalancing.LoadBalancingClient;
    const qs = (mp && mp.net && mp.net.qs) || new URLSearchParams(location.search);
    const c = beacon.client = new LBC(P.ConnectionProtocol.Wss, N.appId, N.appVersion);
    c.setLogLevel(P.LogLevel.ERROR);
    c.setNameServerAddress(qs.get('ns') || N.nameServer);
    const room = 'shpty-' + pid;
    c.onStateChange = (s) => {
      if (beacon.client !== c) return;
      const S = LBC.State;
      if (s === S.ConnectedToMaster || s === S.JoinedLobby) { try { c.joinRoom(room, { createIfNotExists: true }, { maxPlayers: 8, isVisible: false, emptyRoomLiveTime: 0 }); } catch (e) { /* retry below */ } }
      else if (s === S.Joined) { beacon.joined = true; beacon.joinedAt = performance.now() / 1000; beacon.tries = 0; beaconSend(); }
      else if (s === S.Disconnected || s === S.Error) { beacon.joined = false; beacon.retryT = Math.min(20, 3 + beacon.tries++ * 3); }
    };
    c.onEvent = (code, data) => {
      if (beacon.client !== c || code !== 9 || !data || data.p !== partyId || data.id === cid) return;
      beacon.members.set(data.id, { id: data.id, name: clean(data.n, NAME_MAX) || 'Party member', map: data.m === 'prologue' ? 'prologue' : 'openworld', zone: clean(data.z, 8), room: clean(data.r, 40), x: num(data.x, 0), zz: num(data.y, 0), level: Math.max(1, data.l | 0), hp: num(data.h, 0), maxHp: Math.max(1, data.mh, 1), t: performance.now() / 1000 });
    };
    c.onActorLeave = () => {};
    try { c.connectToRegionMaster(qs.get('region') || N.region); } catch (e) { beacon.retryT = 5; }
  }
  function beaconSend() {
    const c = beacon.client; if (!c || !beacon.joined || !partyId) return;
    try { c.raiseEvent(9, { id: cid, p: partyId, n: myName, m: myMap(), z: myZone(), r: myRoom(), x: Math.round(player.x * 10) / 10, y: Math.round(player.z * 10) / 10, l: myLevel(), h: Math.round(player.hp), mh: Math.round(player.maxHp) }); } catch (e) { /* ignore */ }
  }
  function beaconTick(dt) {
    if (!partyId || !(mp && mp.net)) { if (beacon.pid) { beaconStop(); beacon.pid = ''; } return; }
    if (beacon.pid !== partyId) { beacon.tries = 0; beaconStart(partyId); }
    else if (!beacon.client || (!beacon.joined && beacon.retryT > 0)) {
      beacon.retryT -= dt;
      if (beacon.retryT <= 0 && beacon.tries < 12) beaconStart(partyId);
    }
    beacon.sendT -= dt;
    if (beacon.sendT <= 0) { beacon.sendT = 1.5; beaconSend(); }
    const now = performance.now() / 1000;
    for (const [id, m] of beacon.members) if (now - m.t > 12) beacon.members.delete(id);
  }
  // party members who are not in my room (other map), from the party room
  function remoteParty() {
    const here = new Set(partyMembers().map(({ m }) => m.name));
    // anyone heard in the party room who is not currently a party member in my game room: in the other map, another shard,
    // or mid-switch (their last packet may still say my room while they reload into the other map)
    const present = new Set(partyMembers().map(({ nr }) => nr));
    const presentNames = new Set([...present].map((nr) => nameOf(nr)));
    return [...beacon.members.values()].filter((m) => !presentNames.has(m.name));
  }
  const zoneOf = (x, z) => { try { return level && level.zoneAt ? level.zoneAt(x, z).id : ''; } catch (e) { return ''; } };
  const mapLabel = (m) => (m === 'prologue' ? 'Aulder’s Crook' : 'Aderren');

  const send = (msg, to) => { if (mp && mp.sendSocial) mp.sendSocial(msg, to); };
  function myMeta() { return { k: 'soc_meta', n: myName, l: myLevel(), c: myClass(), h: Math.round(player.hp), m: Math.round(player.maxHp), p: partyId || '', ld: partyId ? (partyLeaderNr || myNr()) : 0, ls: leaderSeq }; }
  function broadcastMeta(force) {
    if (!online()) return;
    const m = myMeta(), sig = JSON.stringify(m);
    if (!force && sig === lastMetaSig) return;
    lastMetaSig = sig; send(m);
  }

  // ---------- DOM ----------
  const btn = shortcut('mmoBtn', 'Social and party', 'socialSheet');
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
    // Only the iPhone keyboard's Return key is handled: send chat / save name.
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter(); } });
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
  const whX = document.createElement('button'); whX.type = 'button'; whX.className = 'whx'; whX.setAttribute('aria-label', 'Stop whispering'); full.querySelector('.send').insertBefore(whX, fullIn);
  let whisperTo = null;   // nr of the player the expanded chat is whispering to (null = say to everyone)
  let fullOpen = false, unread = 0;
  function lineNode(e, withTime) {
    const d = document.createElement('div');
    if (withTime) { const t = document.createElement('span'); t.className = 't'; t.textContent = hhmm(e.t); d.appendChild(t); }
    if (e.sys) { d.classList.add('sys'); const sp = document.createElement('span'); sp.className = 'sys'; sp.textContent = e.text; d.appendChild(sp); }
    else {
      const w = document.createElement('b'); w.className = 'w' + (e.whisper ? ' wh' : e.me ? ' me' : isPartyNr(e.from) ? ' pt' : ''); w.textContent = e.whisper ? e.name + ' (whisper):' : e.name + ':';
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
  function closeFull() { setWhisper(null); fullOpen = false; chatTab.classList.remove('open'); full.classList.remove('on'); peek.style.visibility = ''; try { fullIn.blur(); } catch (e) {} }
  chatTab.addEventListener('click', (e) => { e.stopPropagation(); if (fullOpen) closeFull(); else openFull(); });
  full.querySelector('.x').addEventListener('click', closeFull);
  function fullSend() { const t = clean(fullIn.value, CHAT_MAX); if (!t) return false; fullIn.value = ''; return whisperTo != null ? sendWhisper(whisperTo, t) : sendChat(t, ''); }
  full.querySelector('.send button:not(.whx)').addEventListener('click', fullSend);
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
  function showBubble(key, text) { const b = bubbleFor(key); b.el.classList.remove('wh'); b.text = text; b.el.textContent = text; b.until = performance.now() / 1000 + BUBBLE_S; }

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
        const w = document.createElement('span'); w.className = 'w' + (e.whisper ? ' wh' : e.me ? ' me' : isPartyNr(e.from) ? ' pt' : ''); w.textContent = e.whisper ? e.name + ' (whisper):' : e.name + ':';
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


  // ---------- whispers (private chat to one player) ----------
  function setWhisper(nr) {
    whisperTo = nr == null ? null : +nr;
    const row = full.querySelector('.send');
    row.classList.toggle('wh', whisperTo != null);
    fullIn.placeholder = whisperTo != null ? 'Whisper to ' + nameOf(whisperTo) + '\u2026' : 'Say something\u2026';
    whX.textContent = whisperTo != null ? 'To ' + nameOf(whisperTo) + ' \u00d7' : '';
  }
  whX.addEventListener('click', () => setWhisper(null));
  function startWhisper(nr) {
    nr = +nr; if (!remotes().has(nr)) return false;
    closeSheet(); openFull(); setWhisper(nr);
    try { fullIn.focus({ preventScroll: true }); } catch (e) { try { fullIn.focus(); } catch (_) {} }
    return true;
  }
  function sendWhisper(nr, text) {
    const t = clean(text, CHAT_MAX); if (!t) return false;
    if (!remotes().has(+nr)) { pushLog({ sys: true, text: nameOf(nr) + ' is no longer here.', t: Date.now() }); return false; }
    send({ k: 'soc_whisper', t, n: myName }, +nr);
    pushLog({ from: myNr(), name: 'To ' + nameOf(nr), text: t, t: Date.now(), me: true, whisper: true });
    return true;
  }

  // ---------- tap a player in the world: floating Whisper / Invite pill above their head ----------
  const TAP_RANGE = 45, PILL_DROP_RANGE = 55, PILL_IDLE_S = 8, TAP_PAD_X = 30;
  const pill = mk('div', 'mmoTapPill'); pill.setAttribute('role', 'menu');
  pill.innerHTML = '<div class="nm"></div><div class="btns"><button type="button" class="wh">Whisper</button><button type="button" class="inv">Invite</button></div>';
  for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'touchend', 'click']) pill.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  const pillNm = pill.querySelector('.nm'), pillWh = pill.querySelector('button.wh'), pillInv = pill.querySelector('button.inv');
  let pillNr = null, pillActT = 0, pillTag = null;
  const pillOpen = () => pillNr != null;
  function closePill() { pillNr = null; pill.classList.remove('on'); }
  function pillAction() {
    const nr = pillNr; if (nr == null) return;
    if (isPartyNr(nr)) { if (navMap && navMap.setTrack) trackMember(nr); }
    else invite(nr);
    closePill();
  }
  pillWh.addEventListener('click', () => { const nr = pillNr; closePill(); if (nr != null) startWhisper(nr); });
  pillInv.addEventListener('click', pillAction);
  function refreshPillButtons() {
    const nr = pillNr; if (nr == null) return;
    pillNm.textContent = nameOf(nr);
    let mode = 'invite';
    if (isPartyNr(nr)) mode = navMap && navMap.setTrack ? 'track' : 'inparty';
    else if ((invitesOut.get(nr) || 0) > performance.now() / 1000) mode = 'invited';
    if (pillInv.dataset.mode === mode && mode !== 'track') return;
    pillInv.dataset.mode = mode;
    if (pillTag) { pillTag.remove(); pillTag = null; }
    pillInv.style.display = ''; pillInv.disabled = false;
    if (mode === 'track') { pillInv.textContent = isTracking(nr) ? 'Tracking' : 'Track'; pillInv.classList.remove('inv'); }
    else if (mode === 'inparty') { pillInv.style.display = 'none'; pillTag = document.createElement('span'); pillTag.className = 'tag'; pillTag.textContent = 'In Party'; pillInv.parentNode.appendChild(pillTag); }
    else { pillInv.classList.add('inv'); pillInv.textContent = mode === 'invited' ? 'Invited' : 'Invite'; pillInv.disabled = mode === 'invited'; }
  }
  function openPill(nr) { pillNr = nr; pillActT = performance.now() / 1000; pillInv.dataset.mode = ''; refreshPillButtons(); pill.classList.add('on'); placePill(); }
  // screen-space body of a remote player: feet and head projected, generous iPhone touch padding around the torso / head
  const scF = { x: 0, y: 0, vis: false }, scH = { x: 0, y: 0, vis: false };
  function hitRemote(x, y) {
    let best = null, bd = Infinity;
    for (const [nr, r] of remotes()) {
      if (!r.have) continue;
      if (Math.hypot(r.x - player.x, r.z - player.z) > TAP_RANGE) continue;
      const g = gy(r.x, r.z);
      camera.worldToScreen(r.x, g, r.z, scF); camera.worldToScreen(r.x, g + HEAD, r.z, scH);
      if (!scF.vis && !scH.vis) continue;
      const top = Math.min(scF.y, scH.y) - 14, bot = Math.max(scF.y, scH.y) + 10;
      if (y < top || y > bot) continue;
      const f = bot > top ? Math.max(0, Math.min(1, (y - Math.min(scF.y, scH.y)) / Math.max(1, Math.abs(scF.y - scH.y)))) : 0;
      const cx = Math.min(scF.y, scH.y) === scH.y ? scH.x + (scF.x - scH.x) * f : scF.x + (scH.x - scF.x) * f;
      const dx = Math.abs(x - cx); if (dx > TAP_PAD_X) continue;
      const score = dx + Math.hypot(r.x - player.x, r.z - player.z) * 0.01;
      if (score < bd) { bd = score; best = nr; }
    }
    return best;
  }
  // called from main.js for every short world tap (the existing tap event: < 12 px travel, < 300 ms). true = a player was tapped.
  function onWorldTap(x, y) {
    const nr = hitRemote(x, y);
    if (nr == null) { if (pillOpen()) closePill(); return false; }
    if (pillNr === nr) closePill(); else openPill(nr);
    return true;
  }
  function placePill() {
    if (!pillOpen()) return;
    const now = performance.now() / 1000, r = remotes().get(pillNr);
    if (!r || !r.have || now - pillActT > PILL_IDLE_S || Math.hypot(r.x - player.x, r.z - player.z) > PILL_DROP_RANGE) { closePill(); return; }
    camera.worldToScreen(r.x, gy(r.x, r.z) + HEAD + 0.42, r.z, scH);
    if (!scH.vis) { closePill(); return; }
    refreshPillButtons();
    const W = window.innerWidth, H = window.innerHeight, pw = pill.offsetWidth || 160, ph = pill.offsetHeight || 64;
    const cx = Math.max(pw / 2 + 6, Math.min(W - pw / 2 - 6, scH.x));
    let by = scH.y - 24;                       // sit just above the nameplate
    if (by - ph < 6) by = Math.min(H - 6, scH.y + ph + 70);   // too close to the top: flip below the feet
    pill.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + by.toFixed(1) + 'px,0) translate(-50%,-100%)';
    pill.style.setProperty('--tail', Math.max(-pw / 2 + 12, Math.min(pw / 2 - 12, scH.x - cx)).toFixed(1) + 'px');
  }
  // ---------- party logic ----------
  function newPartyId() { return 'pt' + myNr() + '_' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  function invite(nr) {
    nr = +nr; if (!remotes().has(nr)) return false;
    if (isPartyNr(nr)) return false;
    if (partyId && partyMembers().length + 1 >= PARTY_MAX) { toast('Party is full (' + PARTY_MAX + ')'); return false; }
    invitesOut.set(nr, performance.now() / 1000 + 45);
    send({ k: 'soc_pinv', n: myName, p: partyId || '', ld: partyId ? (partyLeaderNr || myNr()) : myNr(), ls: leaderSeq }, nr);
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
    setPartyLeader(inv.leaderNr || inv.nr, Math.max(1, inv.leaderSeq || 1), 'accept');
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
    const old = partyId; partyId = ''; saveParty(); setPartyLeader(0, 0, 'leave');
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
        if (partyId && clean(d.p, 40) === partyId && (+d.ld > 0)) {
          const dls = Math.max(0, d.ls | 0);
          if (!partyLeaderNr || dls > leaderSeq) setPartyLeader(+d.ld, dls, 'meta');
        }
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
      case 'soc_whisper': {
        const t = clean(d.t, CHAT_MAX); if (!t) return;
        showBubble(nr, t); bubbles.get(nr).el.classList.add('wh');
        pushLog({ from: nr, name: nameOf(nr), text: t, t: Date.now(), whisper: true });
        try { bus.emit('social:whisper', { from: nr, name: nameOf(nr) }); } catch (e) {}
        break;
      }
      case 'soc_pinv': {
        if (partyId && d.p && d.p === partyId) return;
        inviteIn = { nr, name: clean(d.n, NAME_MAX) || nameOf(nr), partyId: clean(d.p, 40), leaderNr: (+d.ld > 0 ? +d.ld : nr), leaderSeq: Math.max(0, d.ls | 0), until: now + 45 };
        showInvite();
        try { bus.emit('social:invite', { from: nr, name: inviteIn.name }); } catch (e) {}
        break;
      }
      case 'soc_pacc': {
        invitesOut.delete(nr);
        const p = clean(d.p, 40); if (!p) return;
        if (!partyId) { partyId = p; saveParty(); setPartyLeader(myNr(), Math.max(1, leaderSeq + 1), 'create'); } else if (!partyLeaderNr) { electPartyLeader('join'); }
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
        if (partyId && d.p === partyId && isPartyNr(nr)) {
          meta.get(nr).partyId = '';
          if (partyLeaderNr === nr) electPartyLeader('leader_left');
          renderParty();
          pushLog({ sys: true, text: (clean(d.n, NAME_MAX) || nameOf(nr)) + ' left the party.', t: Date.now() }); toast((clean(d.n, NAME_MAX) || nameOf(nr)) + ' left the party'); }
        break;
      }
      case 'soc_pleader': {
        if (!partyId || clean(d.p, 40) !== partyId) return;
        const target = +d.nr || 0, seq = Math.max(0, d.seq | 0);
        if (!target) return;
        if (target === myNr() || isPartyNr(target)) {
          if (setPartyLeader(target, seq, 'transfer')) {
            pushLog({ sys: true, text: (target === myNr() ? myName : nameOf(target)) + ' is now party leader.', t: Date.now() });
            renderSheet(); renderParty();
          }
        }
        break;
      }
      default: break;
    }
    // accepter adopts the leader's party if the leader corrected it
    if (d.k === 'soc_pacc' && d.fix && clean(d.p, 40)) { partyId = clean(d.p, 40); saveParty(); broadcastMeta(true); }
  }
  if (mp) mp.socialOut = onSocial;

  // ---------- sheet rendering ----------
  function updateSheetDists() {
    for (const row of plistEl.querySelectorAll('.pl[data-nr]')) {
      const nr = +row.dataset.nr, r = remotes().get(nr), sm = row.querySelector('small.dst'); if (!r || !sm) continue;
      const m = meta.get(nr) || {}; const dist = r.have ? Math.hypot(r.x - player.x, r.z - player.z) : null;
      sm.textContent = 'Lv ' + (m.level || '?') + (dist != null ? ' \u00b7 ' + fmtDist(dist) : '') + (m.hp != null ? ' \u00b7 HP ' + Math.round(m.hp) + '/' + Math.round(m.maxHp) : '');
    }
  }
  let sheetSig = '';
  function renderSheet(force) {
    if (!sheetOpen) return;
    netEl.textContent = online() ? '\u00b7 online \u00b7 ' + (mp.net.roomName || '') : '\u00b7 offline';
    // Only rebuild the rows when something structural changed, so buttons are not replaced under a finger mid-tap.
    const sig = JSON.stringify([[...remotes().entries()].map(([nr, r]) => { const m = meta.get(nr) || {}; return [nr, nameOf(nr), m.level, m.hp != null ? Math.round(m.hp) : null, m.maxHp, isPartyNr(nr), isTracking(nr), r.have && farInSameMap(r.x, r.z), (invitesOut.get(nr) || 0) > performance.now() / 1000]; }), (partyId ? remoteParty() : []).map((m) => [m.id, m.name, m.level, m.map, m.zone, Math.round(m.hp)]), partyId, online()]);
    if (!force && sig === sheetSig && plistEl.children.length) { updateSheetDists(); return; }
    sheetSig = sig;
    plistEl.innerHTML = '';
    const list = [...remotes().entries()];
    if (!list.length) { const e = document.createElement('div'); e.className = 'empty'; e.textContent = online() ? 'No other players in this room yet.' : 'Offline: playing solo.'; plistEl.appendChild(e); }
    for (const [nr, r] of list) {
      const m = meta.get(nr) || {};
      const dist = r.have ? Math.hypot(r.x - player.x, r.z - player.z) : null;
      const row = document.createElement('div'); row.className = 'pl' + (isPartyNr(nr) ? ' party' : ''); row.dataset.nr = nr;
      const nm = document.createElement('div'); nm.className = 'nm';
      nm.textContent = (isPartyNr(nr) ? '\u2605 ' : '') + nameOf(nr);
      const sm = document.createElement('small'); sm.className = 'dst'; sm.textContent = 'Lv ' + (m.level || '?') + (dist != null ? ' \u00b7 ' + fmtDist(dist) : '') + (m.hp != null ? ' \u00b7 HP ' + Math.round(m.hp) + '/' + Math.round(m.maxHp) : '');
      nm.appendChild(sm); row.appendChild(nm);
      if (isPartyNr(nr)) {
        const acts = document.createElement('div'); acts.className = 'acts';
        if (navMap) acts.appendChild(mkBtn('trk' + (isTracking(nr) ? ' on' : ''), isTracking(nr) ? 'Tracking' : 'Track ' + nameOf(nr), () => trackMember(nr), 'Track ' + nameOf(nr)));
        else { const tg = document.createElement('span'); tg.className = 'tag'; tg.textContent = 'In Party'; acts.appendChild(tg); }
        if (r.have && farInSameMap(r.x, r.z)) acts.appendChild(mkBtn('ft', 'Fast Travel', () => fastTravel({ name: nameOf(nr), map: myMap(), x: r.x, z: r.z, room: myRoom() }), 'Fast Travel to ' + nameOf(nr)));
        row.appendChild(acts);
      }
      else {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'inv';
        const pend = (invitesOut.get(nr) || 0) > performance.now() / 1000;
        b.textContent = pend ? 'Invited' : 'Invite'; b.disabled = pend;
        b.addEventListener('click', () => invite(nr)); row.appendChild(b);
      }
      plistEl.appendChild(row);
    }
    for (const m of (partyId ? remoteParty() : [])) {
      const row = document.createElement('div'); row.className = 'pl party away'; row.dataset.cid = m.id;
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = '\u2605 ' + m.name;
      const sm = document.createElement('small'); sm.textContent = 'Lv ' + m.level + ' \u00b7 ' + mapLabel(m.map) + (m.zone ? ' \u00b7 ' + m.zone : '') + ' \u00b7 HP ' + Math.round(m.hp) + '/' + Math.round(m.maxHp);
      nm.appendChild(sm); row.appendChild(nm);
      const acts = document.createElement('div'); acts.className = 'acts';
      acts.appendChild(mkBtn('ft', 'Fast Travel', () => fastTravel({ name: m.name, map: m.map, x: m.x, z: m.zz, room: m.room }), 'Fast Travel to ' + m.name));
      row.appendChild(acts); plistEl.appendChild(row);
    }
    prowEl.innerHTML = '';
    if (partyId) {
      const lv = document.createElement('button'); lv.type = 'button'; lv.className = 'act red'; lv.textContent = 'Leave Party'; lv.addEventListener('click', leaveParty); prowEl.appendChild(lv);
      const info = document.createElement('span'); info.className = 'empty'; info.textContent = 'Party: ' + (partyMembers().length + 1) + '/' + PARTY_MAX; prowEl.appendChild(info);
    }
  }

  // ---------- party strip ----------
  let stripSig = '';
  const isTracking = (nr) => { const t = navMap && navMap.getState ? navMap.getState().tracking : null; return !!(t && t.partyNr === nr); };
  function closeSheets() {
    closeSheet(); closeFull();
    if (navMap && navMap.closeMap) navMap.closeMap();
    for (const id of ['nmMap', 'rsDrawer', 'owdrawer']) { const el = document.getElementById(id); if (el) el.classList.remove('on'); }
  }
  // "Track [Name]": lock the top-left 3D compass arrow (green + distance) onto the party member and close any open sheet/map.
  function trackMember(nr) {
    const r = remotes().get(nr); if (!r?.have || !isPartyNr(nr) || !navMap?.setTrack) return false;
    const ok = navMap.setTrack({ name: nameOf(nr), x: r.x, z: r.z, partyNr: nr });
    closeSheets();
    toast('Tracking ' + nameOf(nr));
    stripSig = ''; renderParty();
    return ok;
  }

  // ---------- fast travel to a party member ----------
  function roomParamFor(roomName, map) {
    let base = String(roomName || '').replace(/-\d+$/, '');
    if (map === 'openworld') { if (base === 'openworld' || !base) return ''; return base.endsWith('-ow') ? base.slice(0, -3) : base; }
    return base === 'prologue' ? '' : base;
  }
  function fadeTeleport(x, z, label) {
    let f = document.getElementById('mmoFade');
    if (!f) { f = mk('div', 'mmoFade'); }
    f.classList.add('on');
    setTimeout(() => {
      if (!player.alive) { f.classList.remove('on'); return; }
      player.teleport(x + 2, z + 2, Math.PI); player.tpN = (player.tpN || 0) + 1;
      camera.y = level.terrainY(x + 2, z + 2);
      toast('Fast traveled to ' + label);
      setTimeout(() => f.classList.remove('on'), 120);
    }, 380);
  }
  // dest: { name, map, x, z, room }
  function fastTravel(dest) {
    if (!player.alive || !dest || !isFinite(dest.x) || !isFinite(dest.z)) return false;
    closeSheets();
    if (dest.map === myMap()) { fadeTeleport(dest.x, dest.z, dest.name); return true; }
    lsSet(PARTY_KEY, partyId || null);
    const u = new URL(location.href);
    if (dest.map === 'openworld') { u.searchParams.set('world', '1'); u.searchParams.delete('arrive'); }
    else { u.searchParams.delete('world'); u.searchParams.delete('zone'); u.searchParams.delete('mode'); u.searchParams.delete('arrive'); }
    // the member's room can be briefly unknown right after they switch maps: custom ?room= groups share a base across maps, so keep ours
    const rp = dest.room ? roomParamFor(dest.room, dest.map) : (new URL(location.href).searchParams.get('room') || '');
    if (rp) u.searchParams.set('room', rp); else u.searchParams.delete('room');
    u.searchParams.set('tp', (Math.round(dest.x * 10) / 10) + ',' + (Math.round(dest.z * 10) / 10));
    u.searchParams.delete('v');
    toast('Fast traveling to ' + dest.name + ' in the ' + mapLabel(dest.map) + '…');
    setTimeout(() => { location.href = u.toString(); }, 350);
    return true;
  }
  // same map: offer Fast Travel when the member is in another zone or far away (> 150 m)
  function farInSameMap(x, z) {
    if (!isOpenWorld) return false;
    const d = Math.hypot(x - player.x, z - player.z);
    return d > 150 || (zoneOf(x, z) && zoneOf(player.x, player.z) && zoneOf(x, z) !== zoneOf(player.x, player.z));
  }
  function mkBtn(cls, text, fn, label) {
    const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; if (label) b.setAttribute('aria-label', label);
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    return b;
  }
  const partyRows = new Map();
  const guide = partyGuide({player,camera,strip:partyEl,navMap,format:fmtDist});
  let nextStrip = 0;
  function remaining(r) {
    return r.stand && performance.now()/1000-r.standAt<.65 ? ' '+Math.ceil(r.stand[1]/10)+'s' : '';
  }
  function updateMember({ nr, r, m }) {
    const row = partyRows.get(nr);
    if (!row) return;
    const hp = r.have ? r.hp : m.hp, max = r.have ? r.maxHp : m.maxHp;
    const pct = Math.round(100 * Math.min(1, Math.max(0, hp / Math.max(1, max))));
    const state = !r.have ? '' : r.state === 'dead' ? 'Dead' : r.state === 'downed' ? 'Downed'
      : pct <= 25 ? 'Low HP' : r.bw ? 'Shielded' : '';
    if (row.state !== state) {
      row.state = state; row.el.dataset.status = state;
    }
    const status = state + (state==='Downed' ? remaining(r) : '');
    if (row.status.textContent !== status) row.status.textContent = status;
    if (row.pct !== pct) {
      row.pct = pct; row.fill.style.width = pct + '%';
      row.el.setAttribute('aria-label', nameOf(nr) + ', ' + pct + '% health');
    }
    const zone = isOpenWorld && r.have && zoneOf(r.x, r.z);
    const dist = r.have ? fmtDist(Math.hypot(r.x - player.x, r.z - player.z)) + (zone ? ' · ' + zone : '') : '…';
    if (row.dist !== dist) { row.dist = dist; row.distance.textContent = dist; }
  }
  function renderParty() {
    const mem = partyMembers();
    const tracked = navMap?.trackedParty();
    const away = partyId ? remoteParty() : [];
    partyEl.classList.toggle('on', mem.length > 0 || away.length > 0);
    btn.classList.toggle('inparty', mem.length > 0 || away.length > 0);
    const sig = away.map((m) => 'A' + [m.id, m.name, m.level, m.map, m.zone, m.room].join(':')).join('|') + '#' + mem.map(({ nr, r, m }) => [nr, nameOf(nr), m.level, tracked === nr ? 1 : 0, r.have && farInSameMap(r.x, r.z) ? 1 : 0].join(':')).join('|');
    if (sig === stripSig) { mem.forEach(updateMember); return; }
    stripSig = sig; guide.resize(); partyEl.innerHTML = ''; partyRows.clear();
    for (const { nr, r, m } of mem) {
      const d = document.createElement('div'); d.className = 'pm' + (tracked === nr ? ' trk' : ''); d.dataset.nr = nr;
      const n = document.createElement('div'); n.className = 'n';
      const b = document.createElement('b'); b.textContent = '\u2605 ' + nameOf(nr); const l = document.createElement('span'); l.textContent = 'Lv ' + m.level;
      n.append(b, l);
      const hb = document.createElement('span'); hb.className = 'hb'; const hi = document.createElement('i'); hb.appendChild(hi);
      const dd = document.createElement('span'); dd.className = 'd';
      const status = document.createElement('strong'), distance = document.createElement('span');
      dd.append(status, distance);
      d.append(n, hb, dd);
      partyRows.set(nr, {el: d, fill: hi, distance, status});
      if (navMap) {
        const track = mkBtn('trk' + (d.classList.contains('trk') ? ' on' : ''), d.classList.contains('trk') ? 'Tracking' : 'Track ' + nameOf(nr), () => trackMember(nr), 'Track ' + nameOf(nr));
        track.setAttribute('aria-pressed', String(d.classList.contains('trk')));
        d.appendChild(track);
      }
      if (r.have && farInSameMap(r.x, r.z)) d.appendChild(mkBtn('ft', 'Fast Travel', () => fastTravel({ name: nameOf(nr), map: myMap(), x: r.x, z: r.z, room: myRoom() }), 'Fast Travel to ' + nameOf(nr)));
      d.addEventListener('click', () => { if (navMap) trackMember(nr); });
      partyEl.appendChild(d);
    }
    mem.forEach(updateMember);
    for (const m of away) {
      const d = document.createElement('div'); d.className = 'pm away'; d.dataset.cid = m.id;
      const n = document.createElement('div'); n.className = 'n';
      const b = document.createElement('b'); b.textContent = '\u2605 ' + m.name; const l = document.createElement('span'); l.textContent = 'Lv ' + m.level;
      n.append(b, l);
      const dd = document.createElement('span'); dd.className = 'd'; dd.textContent = mapLabel(m.map) + (m.zone ? ' \u00b7 ' + m.zone : '');
      d.append(n, dd);
      d.appendChild(mkBtn('ft', 'Fast Travel', () => {
        const current = remoteParty().find(member => member.id === m.id);
        if (current) fastTravel({ name: current.name, map: current.map, x: current.x, z: current.zz, room: current.room });
      }, 'Fast Travel to ' + m.name));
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
    if (mp && mp.net && mp.net.roomName !== lastRoom) { lastRoom = mp.net.roomName; lastMetaSig = ''; hbT = 0; guide.clear(); }
    hbT -= dt;
    if (online()) { if (hbT <= 0) { hbT = HEARTBEAT_S; broadcastMeta(true); } else broadcastMeta(false); }

    // disconnects: drop meta for actors no longer in the room (short grace so a brief re-join doesn't flicker the party)
    const cur = new Set(remotes().keys());
    for (const nr of knownNrs) if (!cur.has(nr)) gone.set(nr, now);
    for (const nr of cur) gone.delete(nr);
    for (const [nr, t] of gone) if (now - t > 6) {
      const m = meta.get(nr);
      // a party member who moved to the other map (prologue <-> open world) leaves this room but stays in the party
      const movedAway = m && partyId && m.partyId === partyId && remoteParty().some((q) => q.name === m.name);
      if (movedAway) { pushLog({ sys: true, text: m.name + ' is in the other map. Use Fast Travel to join them.', t: Date.now() }); }
      else if (m && partyId && m.partyId === partyId) { pushLog({ sys: true, text: m.name + ' left the party (disconnected).', t: Date.now() }); toast(m.name + ' left the party'); }
      meta.delete(nr); gone.delete(nr); invitesOut.delete(nr);
      if (partyId && partyLeaderNr === nr) electPartyLeader('leader_disconnect');
      const p = plates.get(nr); if (p) { p.el.remove(); plates.delete(nr); }
      const b = bubbles.get(nr); if (b) { b.el.remove(); bubbles.delete(nr); }
    }
    knownNrs = cur;
    if (partyMembers().length) hadParty = true;
    if (partyId && remoteParty().length) { hadParty = true; lastAwayT = performance.now() / 1000; }
    // keep the party while the cross-map party link is still connecting or a member may be switching maps
    const beaconSettled = beacon.joined && performance.now() / 1000 - beacon.joinedAt > 10;
    if (partyId && hadParty && !partyMembers().length && !remoteParty().length && gone.size === 0 && beaconSettled && performance.now() / 1000 - lastAwayT > 15) { partyId = ''; saveParty(); setPartyLeader(0, 0, 'disband'); hadParty = false; }   // everyone left / disconnected
    if (inviteIn && (now > inviteIn.until || !remotes().has(inviteIn.nr))) { inviteIn = null; showInvite(); }

    if (now >= nextStrip) { nextStrip = now + .1; renderParty(); }
    guide.begin(now, !partyId || !player.alive || sheetOpen || fullOpen || navMap?.isOpen() || player.locked);
    // nameplates (replace the default remote label in the open world)
    for (const [nr, r] of remotes()) {
      if (r.lbl) r.lbl.style.display = 'none';
      const p = plateFor(nr);
      if (!r.have) { p.el.style.display = 'none'; continue; }
      const d = Math.hypot(r.x - player.x, r.z - player.z);
      const party = isPartyNr(nr);
      const state = party ? condition(r.state) : '';
      const edge = party && guide.add(nr,r,nameOf(nr),d,d<40 ? gy(r.x,r.z) : 0);
      const fade = d <= 30 ? 1 : Math.max(0, 1 - (d - 30) / 35);
      if (edge || fade <= 0.02) { if (p.el.style.display !== 'none') p.el.style.display = 'none'; continue; }
      const m = meta.get(nr);
      if (p.el.dataset.state !== state) p.el.dataset.state = state;
      const txt = (state === 'Downed' ? '✚ ' : state === 'Dead' ? '† ' : party ? '★ ' : '') + nameOf(nr)
        + (state ? ' · ' + state + (state==='Downed' ? remaining(r) : '') + ' · ' + fmtDist(d) : ' · Lv ' + (m ? m.level : '?'));
      if (p.tx.textContent !== txt) p.tx.textContent = txt;
      p.el.classList.toggle('party', party);
      const hp = r.hp, mhp = r.maxHp;
      const wPct = Math.round(100 * Math.max(0, Math.min(1, hp / (mhp || 1)))) + '%';
      if (p.hpEl.style.width !== wPct) p.hpEl.style.width = wPct;
      placeOver(p.el, r.x, r.z, HEAD + 0.42, 0, fade);
    }
    guide.finish();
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

    placePill();
    beaconTick(dt);
    const bdg = btn.querySelector('.bdg');
    if (bdg.classList.contains('on') !== !!inviteIn) {
      bdg.classList.toggle('on', !!inviteIn);
      btn.setAttribute('aria-label', inviteIn ? 'Social and party, new invitation' : 'Social and party');
    }
    sheetT -= dt; if (sheetOpen && sheetT <= 0) { sheetT = 0.5; renderSheet(); }
  }

  // ---------- map provider ----------
  function mapPlayers() {
    const out = [];
    for (const [nr, r] of remotes()) {
      if (!r.have) continue;
      const m = meta.get(nr);
      out.push({ nr, name: m && m.name ? m.name : r.name, level: m ? m.level : null, x: r.x, z: r.z, party: isPartyNr(nr), state: r.state });
    }
    return out;
  }
  if (navMap && navMap.setPlayerSource) navMap.setPlayerSource(mapPlayers);
  if (navMap && navMap.setPartyTravel) navMap.setPartyTravel({
    can: (nr) => { const r = remotes().get(nr); return !!(isPartyNr(nr) && r && r.have && farInSameMap(r.x, r.z)); },
    go: (nr) => { const r = remotes().get(nr); if (r) fastTravel({ name: nameOf(nr), map: myMap(), x: r.x, z: r.z, room: myRoom() }); },
    // map fast travel: party members in the other map / shard, reachable from the map's party chips
    away: () => (partyId ? remoteParty() : []).map((m) => ({ id: m.id, name: m.name, map: m.map, zone: m.zone, x: m.x, z: m.zz, room: m.room, level: m.level })),
    goAway: (id) => { const m = remoteParty().find((q) => q.id === id); if (m) fastTravel({ name: m.name, map: m.map, x: m.x, z: m.zz, room: m.room }); },
  });

  renderLog(); update();
  return {
    update, getState: () => ({
      name: myName, level: myLevel(), classId: myClass(), myNr: myNr(), online: online(), room: mp && mp.net ? mp.net.roomName : '',
      partyId, inParty: inParty(), sheetOpen,
      remotes: [...remotes().entries()].map(([nr, r]) => { const m = meta.get(nr) || {}; const p = plates.get(nr); return { nr, name: nameOf(nr), level: m.level || null, partyId: m.partyId || '', party: isPartyNr(nr), x: +r.x.toFixed(1), z: +r.z.toFixed(1), dist: Math.round(Math.hypot(r.x - player.x, r.z - player.z)), plate: p && p.el.style.display !== 'none' ? p.tx.textContent : null, plateParty: !!(p && p.el.classList.contains('party')), defaultLabelHidden: !r.lbl || r.lbl.style.display === 'none' }; }),
      party: partyMembers().map(({ nr, r, m }) => ({ nr, name: nameOf(nr), level: m.level, hp: m.hp, maxHp: m.maxHp, dist: Math.round(Math.hypot(r.x - player.x, r.z - player.z)) })),
      partyLeaderNr, partyLeaderName: partyLeaderNr === myNr() ? myName : (partyLeaderNr ? nameOf(partyLeaderNr) : ''), isPartyLeader: !!partyId && partyLeaderNr === myNr(),
      inviteIn: inviteIn ? { nr: inviteIn.nr, name: inviteIn.name } : null,
      chatOpen: fullOpen, unread, peekLines: [...peek.children].map((d) => ({ text: d.textContent, fading: d.classList.contains('out') })),
      chat: chatLog.map((e) => ({ ...e })),
      bubbles: [...bubbles.entries()].filter(([, b]) => b.until > performance.now() / 1000 && b.el.style.display !== 'none').map(([k, b]) => ({ who: k, text: b.text })),
      mapPlayers: mapPlayers(),
    }),
    rename: (n) => { nmIn.value = n; return doRename(); }, sendChat, invite, acceptInvite, declineInvite, leaveParty, trackMember, fastTravel,
    isPartyNr, nameOf, classOf: nr => meta.get(nr)?.classId, closeSheets,
    awayParty: () => remoteParty().map((m) => ({ ...m })),
    partySize: () => (partyId ? 1 + partyMembers().length + remoteParty().length : 0),
    partyLeader: () => ({ nr: partyLeaderNr, name: partyLeaderNr === myNr() ? myName : (partyLeaderNr ? nameOf(partyLeaderNr) : ''), isMe: !!partyId && partyLeaderNr === myNr(), seq: leaderSeq }),
    isPartyLeader: () => !!partyId && partyLeaderNr === myNr(),
    transferLeader,
    beaconInfo: () => ({ joined: beacon.joined, pid: beacon.pid, state: beacon.client && beacon.Photon ? beacon.Photon.LoadBalancing.LoadBalancingClient.StateToName(beacon.client.state()) : null, retryT: beacon.retryT, tries: beacon.tries, members: [...beacon.members.values()] }),
    openSheet, closeSheet, openChat: openFull, closeChat: closeFull, NAME_KEY, PARTY_KEY,
    onWorldTap, startWhisper, sendWhisper, closePill,
    pillState: () => ({ open: pillOpen(), nr: pillNr, name: pillOpen() ? nameOf(pillNr) : null, whisper: pillWh.textContent, action: pillInv.style.display === 'none' ? 'In Party' : pillInv.textContent, rect: pillOpen() ? (({ left, top, width, height }) => ({ left, top, width, height }))(pill.getBoundingClientRect()) : null, whisperTo, placeholder: fullIn.placeholder }),
  };
}
