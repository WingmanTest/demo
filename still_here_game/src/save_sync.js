// Still Here cross-device persistent save sync (static GitHub Pages, zero backend/secrets).
// Collects every player progress localStorage key into a compact, versioned, checksummed Save Code (SH1.<b64url>.<crc>)
// so players can copy/paste their progress between iPhone Safari, another browser, or another device.
import { bus } from 'sh/events';

export const META_KEY = 'sh_save_meta_v1';
export const SAVE_KEYS = [
  'sh_visage_v1',
  'sh_rpg_v1',
  'sh_skills_v1',
  'sh_road_stops_v1',
  'sh_story_vein_v1',
  'sh_caves_v1',
  'sh_event_ledger_v1',
  'sh_quests_v1',
  'sh_corrick_quests_v1',
  'sh_name',
  'sh_player_name_v1',
  'sh_nav_track_v1',
];

function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }

// Compact 32-bit FNV-1a checksum -> 4-char base36 tag
function fnvTag(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return (h % 1679616).toString(36).padStart(4, '0');
}

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64) {
  let s = b64.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function summarizeData(d) {
  const rpg = d.sh_rpg_v1 && typeof d.sh_rpg_v1 === 'object' ? d.sh_rpg_v1 : {};
  const sk = d.sh_skills_v1 && typeof d.sh_skills_v1 === 'object' ? d.sh_skills_v1 : {};
  const sv = d.sh_story_vein_v1 && typeof d.sh_story_vein_v1 === 'object' ? d.sh_story_vein_v1 : {};
  const rs = d.sh_road_stops_v1 && typeof d.sh_road_stops_v1 === 'object' ? d.sh_road_stops_v1 : {};
  let stage = 1;
  if (rs.mabry === 'done') stage = 2;
  if (rs.mabry === 'done' && rs.rusk === 'done') stage = 3;
  if (stage === 3 && sv.nesta === 'done') stage = 4;
  if (stage === 4 && sv.grist === 'done') stage = 7;
  if (stage === 7 && sv.marrow === 'done') stage = 8;
  if (stage === 8 && sv.causeway === 'done') stage = 9;
  return {
    name: (typeof d.sh_player_name_v1 === 'string' && d.sh_player_name_v1.trim()) ? d.sh_player_name_v1.trim() : (typeof d.sh_name === 'string' && d.sh_name.trim() ? d.sh_name.trim() : 'Burden'),
    level: Math.max(1, Number(rpg.level) || 1),
    xp: Math.max(0, Number(rpg.xp) || 0),
    copper: Math.max(0, Number(rpg.copper) || 0),
    classId: typeof sk.classId === 'string' ? sk.classId : 'burden',
    storyStage: stage,
    keys: Object.keys(d).length,
  };
}

export function collectSnapshot() {
  const d = {};
  for (const k of SAVE_KEYS) {
    const raw = lsGet(k);
    if (raw == null) continue;
    if (k === 'sh_name' || k === 'sh_player_name_v1') { d[k] = raw; continue; }
    try { d[k] = JSON.parse(raw); } catch (e) { d[k] = raw; }
  }
  return { v: 1, ts: Date.now(), d };
}

export function exportSaveCode() {
  const payload = collectSnapshot();
  const json = JSON.stringify(payload);
  const body = toBase64Url(json);
  const code = 'SH1.' + body + '.' + fnvTag(body);
  return { code, summary: summarizeData(payload.d), bytes: code.length, ts: payload.ts };
}

export function validateSaveCode(input) {
  const cleaned = String(input || '').trim().replace(/\s+/g, '');
  if (!cleaned) return { ok: false, error: 'Paste a save code first.' };
  const parts = cleaned.split('.');
  if (parts.length !== 3 || parts[0] !== 'SH1') return { ok: false, error: 'Invalid save code format (must start with SH1.).' };
  const [, body, tag] = parts;
  if (!body || fnvTag(body) !== tag.toLowerCase()) return { ok: false, error: 'Save code checksum mismatch. Check that the whole code was copied.' };
  try {
    const payload = JSON.parse(fromBase64Url(body));
    if (!payload || payload.v !== 1 || !payload.d || typeof payload.d !== 'object') {
      return { ok: false, error: 'Unsupported or empty save code.' };
    }
    const cleanD = {};
    for (const k of SAVE_KEYS) {
      if (Object.prototype.hasOwnProperty.call(payload.d, k)) cleanD[k] = payload.d[k];
    }
    return { ok: true, payload: { v: 1, ts: Number(payload.ts) || Date.now(), d: cleanD }, summary: summarizeData(cleanD) };
  } catch (e) {
    return { ok: false, error: 'Could not decode save code.' };
  }
}

export function importSaveCode(input) {
  const v = validateSaveCode(input);
  if (!v.ok) return v;
  const d = v.payload.d;
  for (const k of SAVE_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(d, k)) {
      lsSet(k, null);
      continue;
    }
    const val = d[k];
    if (k === 'sh_name' || k === 'sh_player_name_v1') lsSet(k, String(val || '').slice(0, 16));
    else lsSet(k, typeof val === 'string' ? val : JSON.stringify(val));
  }
  const meta = { lastSavedAt: Date.now(), lastRestoredAt: Date.now(), lastExportedAt: readMeta().lastExportedAt || 0 };
  lsSet(META_KEY, JSON.stringify(meta));
  try { bus.emit('save:restored', { summary: v.summary }); } catch (e) {}
  return { ok: true, summary: v.summary };
}

function readMeta() {
  try { const r = lsGet(META_KEY); return r ? JSON.parse(r) : {}; } catch (e) { return {}; }
}

export function createSaveSync() {
  let meta = readMeta();
  const markSaved = (reason) => {
    meta = { ...readMeta(), lastSavedAt: Date.now(), lastReason: reason || 'auto' };
    lsSet(META_KEY, JSON.stringify(meta));
  };
  const markExported = () => {
    meta = { ...readMeta(), lastExportedAt: Date.now() };
    lsSet(META_KEY, JSON.stringify(meta));
  };

  // Auto-save timestamp on every progress change
  for (const ev of ['rpg:change', 'rpg:levelup', 'skills:loadout', 'story:stage', 'roadStops:save', 'owCombat:loot', 'quest:change']) {
    bus.on(ev, () => markSaved(ev));
  }
  if (!meta.lastSavedAt) markSaved('init');

  return {
    exportCode() { const out = exportSaveCode(); markExported(); return out; },
    validateCode: validateSaveCode,
    importCode: importSaveCode,
    getStatus() {
      const m = readMeta();
      const snap = collectSnapshot();
      return {
        ...summarizeData(snap.d),
        lastSavedAt: m.lastSavedAt || 0,
        lastExportedAt: m.lastExportedAt || 0,
        lastRestoredAt: m.lastRestoredAt || 0,
      };
    },
    keys: SAVE_KEYS.slice(),
  };
}
