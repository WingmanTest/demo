// Still Here core RPG & economy engine: XP / levels, stats, copper-silver-gold wallet, item registry, stackable inventory,
// equipment slots, timed buffs, persistence. Pure data + logic, no DOM of its own (the temporary open-world corner strip and
// Bag / Stats drawer live in road_stops.js). Astra's Phase 20 HUD / inventory / equipment screens plug in through the API and
// the 'rpg:change' / 'rpg:levelup' events documented in /workspace/still_here/docs/rpg_engine_api.md.
//
// Canon anchors: level cap 60 (bible 6.1); XP curve values are placeholders (bible 6.2 leaves them undecided).
// Base Lv 1 max HP = CFG.player.hp (120). Roadside gear keeps its approved max-HP bonuses (shoulder wrap +6, wrist-wraps +4,
// jerkin +12, foot-wraps +4). Currency: integer copper, 100c = 1s, 100s = 1g.
import { bus } from 'sh/events';
import { getItemPerk, aggregateEquippedPerks } from 'sh/gear_perks';

export const SAVE_KEY = 'sh_rpg_v1';
export const LEGACY_ROAD_KEY = 'sh_road_stops_v1';
export const MAX_LEVEL = 60;
export const SLOTS = ['weapon', 'chest', 'shoulders', 'wrists', 'feet', 'trinket'];
export const SLOT_NAMES = { weapon: 'Weapon', chest: 'Chest', shoulders: 'Shoulders', wrists: 'Wrists', feet: 'Feet', trinket: 'Trinket' };
export const STAT_NAMES = { maxHp: 'Max HP', attack: 'Attack', defense: 'Defense', critChance: 'Crit' };

// XP needed to go from level L to L+1 (approved Z1 Lv 1-5 sheet, Dec 21 2026): 160, 260, 380, 500, 640 (1,300 XP to Lv 5);
// Lv 6+ keeps growing by +140 per level (780, 920 ...) until the Z2 sheet is written.
const Z1_XP = [160, 260, 380, 500, 640];
export function xpToNext(level) {
  if (level >= MAX_LEVEL) return 0;
  if (level <= 5) return Z1_XP[Math.max(1, level) - 1];
  return 640 + 140 * (level - 5);
}
// Base (ungeared) stats at a level. Lv 1 = 120 HP / 10 Attack / 0 Defense / 5% crit; each level +10 HP, +2 Attack, +1 Defense.
export function baseStats(level) {
  const n = Math.max(0, level - 1);
  return { maxHp: 120 + 10 * n, attack: 10 + 2 * n, defense: 1 * n, critChance: Math.min(0.25, 0.05 + 0.0025 * n) };
}
export const LEVEL_GAIN = { maxHp: 10, attack: 2, defense: 1 };

// ---------- coin ----------
export function splitCoin(copper) { const n = Math.max(0, Math.floor(copper || 0)); return { g: Math.floor(n / 10000), s: Math.floor((n % 10000) / 100), c: n % 100 }; }
// Prices and saves stay denominated in the original integer base unit.
// Currency stays gold, silver and copper across world naming passes.
const denominations = [['g', 'gold'], ['s', 'silver'], ['c', 'copper']];
function displayCoin(amount, html) {
  const parts = splitCoin(amount);
  return denominations.filter(([k]) => parts[k] || (k === 'c' && !parts.g && !parts.s)).map(([k, noun]) => {
    const text = parts[k] + ' ' + noun;
    return html ? '<b class="c' + k + '">' + text + '</b>' : text;
  }).join(' ');
}
export function formatCoin(amount) { return displayCoin(amount, false); }
export function formatCoinHtml(amount) { return '<span class="coin">' + displayCoin(amount, true) + '</span>'; }


// ---------- item registry ----------
// kind: consumable | equipment | quest | material. price is in copper (vendor base price).
export const ITEMS = {
  otis_sword: { id: 'otis_sword', name: "Aulder’s Iron Sword", kind: 'equipment', slot: 'weapon', stats: {}, stackable: false, starter: true, tip: 'Plain iron, gifted at Aulder’s Crook. Honest weight, honest edge.' },
  shoulders: { id: 'shoulders', name: 'Fenn’s Wool Mantle', kind: 'equipment', slot: 'shoulders', stats: { maxHp: 6 }, stackable: false, tip: 'Merren’s son Fenn outgrew it years back. Warm wool over the shoulders.' },
  wrists: { id: 'wrists', name: 'Tovin’s Wrist Wraps', kind: 'equipment', slot: 'wrists', stats: { maxHp: 4 }, stackable: false, tip: 'Stitched by Tovin Rill from good Vereu wire and scrap leather.' },
  jerkin: { id: 'jerkin', name: 'Moorhide Jerkin', kind: 'equipment', slot: 'chest', stats: { maxHp: 12 }, price: 320, stackable: false, tip: 'Boiled moor-hide stitched over wool. Stops a stray\'s teeth; won\'t stop a spear.' },
  boots: { id: 'boots', name: 'Warden Footwraps', kind: 'equipment', slot: 'feet', stats: { maxHp: 4 }, price: 140, stackable: false, tip: 'Heavy wrapped leather built for cold mire and broken stone.' },
  broth: { id: 'broth', name: 'Salted Rations', kind: 'consumable', heal: 25, stackable: true, maxStack: 20, tip: 'Restores 25 HP. Dried meat and hard travel bread from Bellorn\'s stores.' },
  salve: { id: 'salve', name: 'Sedge Balm', kind: 'consumable', heal: 30, price: 18, stackable: true, maxStack: 20, tip: 'Stings going on. Closes a shallow bite fast. Restores 30 HP.' },
  kit: { id: 'kit', name: 'Errant Repair Kit', kind: 'consumable', utility: 'repair', price: 22, stackable: true, maxStack: 20, tip: 'Tightens loose straps on your gear—or binds the Kept, if you have the stomach.' },
  fen_rime: { id: 'fen_rime', name: 'Widow’s Mint Bundle', kind: 'quest', stackable: true, maxStack: 20, tip: 'Pale-green leaves, smells like crushed pine and vinegar.' },
  // Open-world combat loot (ow_combat.js). sell = copper Rusk pays per unit at his cart.
  hound_pelt: { id: 'hound_pelt', name: 'Tracehound Pelt', kind: 'material', sell: 20, stackable: true, maxStack: 40, tip: 'Coarse moor-dog hide, torn where it dragged. Tovin Rill buys these.' },
  cracked_fang: { id: 'cracked_fang', name: 'Split Hound Fang', kind: 'material', sell: 30, stackable: true, maxStack: 40, tip: 'Snapped at the root. Carvers buy them for buttons and toggles.' },
  bog_sinew: { id: 'bog_sinew', name: 'Fen Sinew', kind: 'material', sell: 45, stackable: true, maxStack: 40, tip: 'Tough cord cured over woodsmoke. Good for stitching hide.' },
  wire_scrap: { id: 'wire_scrap', name: 'Tarnished Vereu Wire', kind: 'material', sell: 100, stackable: true, maxStack: 40, tip: 'Short lengths of Vereu wire, still springy under the tarnish.' },
  peatcutter_axe: { id: 'peatcutter_axe', name: 'Ward Cleaver', kind: 'equipment', slot: 'weapon', stats: { attack: 3 }, price: 450, sell: 220, stackable: false, tip: 'A border warden\'s short battle axe, edge kept keen. +3 Attack.' },
  corded_girdle: { id: 'corded_girdle', name: 'Corded Warbelt', kind: 'equipment', slot: 'chest', stats: { defense: 2, maxHp: 6 }, price: 700, sell: 180, stackable: false, tip: 'Layered hide cinched with cord. +2 Defense, +6 Max HP.' },
  lantern_charm: { id: 'lantern_charm', name: 'Errant Wick', kind: 'equipment', slot: 'trinket', stats: { defense: 1, maxHp: 8 }, price: 900, sell: 200, stackable: false, tip: 'A tiny brass lantern on a cord, carried for luck on the night road. +1 Defense, +8 Max HP.' },
  grist_iron_knife: { id: 'grist_iron_knife', name: 'Voss’s Long Knife', kind: 'equipment', slot: 'weapon', stats: { attack: 5 }, price: 1100, sell: 480, stackable: false, tip: 'An Ironbidden overseer\'s long knife, iron gone grey from the brand. +5 Attack.' },
  // Zone 1 signature boss & mini-boss drops (gear_perks.js)
  cairnbreaker_maul: { id: 'cairnbreaker_maul', name: 'Wardbreaker', kind: 'equipment', slot: 'weapon', bossDrop: 'Hadran Voss', stats: { attack: 7, maxHp: 10 }, sell: 650, stackable: false, tip: 'Heavy cairn-stone lashed to ironwood. Dropped by Hadran Voss. +7 Attack, +10 Max HP.' },
  houndbane_pike: { id: 'houndbane_pike', name: 'Kennel Key', kind: 'equipment', slot: 'weapon', weaponStyle: 'spear', bossDrop: 'Berric Pell', stats: { attack: 6, critChance: 0.04 }, sell: 580, stackable: false, tip: 'Long ash-shafted Sluicegate spear notched from hound-hunts. Dropped by Berric Pell. +6 Attack, +4% Crit.' },
  sporehide_jerkin: { id: 'sporehide_jerkin', name: 'Dromm’s Hide', kind: 'equipment', slot: 'chest', bossDrop: 'Dromm', stats: { defense: 3, maxHp: 16 }, sell: 420, stackable: false, tip: 'Gorse-plated hide seeded with live amber spores. Dropped by Dromm. +3 Defense, +16 Max HP.' },
  mirefang_spear: { id: 'mirefang_spear', name: 'Gorrach’s Tooth', kind: 'equipment', slot: 'weapon', weaponStyle: 'spear', bossDrop: 'Gorrach', stats: { attack: 5, critChance: 0.03 }, sell: 480, stackable: false, tip: 'Barbed river-spear tipped with Gorrach fang. Dropped by Gorrach. +5 Attack, +3% Crit.' },
  rimeglass_boots: { id: 'rimeglass_boots', name: 'Sivren’s Treads', kind: 'equipment', slot: 'feet', bossDrop: 'Sivren', stats: { defense: 2, maxHp: 12 }, sell: 540, stackable: false, tip: 'Frost-veined crag-shale soles that bite ice on every pivot. Dropped by Sivren. +2 Defense, +12 Max HP.' },
  twinbound_grips: { id: 'twinbound_grips', name: 'Grips of House Vard', kind: 'equipment', slot: 'wrists', bossDrop: 'Brothers Vard', stats: { attack: 2, defense: 1, maxHp: 10 }, sell: 520, stackable: false, tip: 'Braided leather cuffs linked with iron wire from Briar Hill. Dropped by Brothers Vard. +2 Attack, +1 Defense, +10 Max HP.' },
  // Zone 1 rare roamer & hidden cache drops (ow_roamers_caches.js)
  ashmane_mantle: { id: 'ashmane_mantle', name: 'Ravel’s Mantle', kind: 'equipment', slot: 'shoulders', rareDrop: 'Ravel', stats: { defense: 2, maxHp: 14 }, sell: 560, stackable: false, tip: 'Russet moor-beast pelt worn across the shoulders. Taken from Ravel. +2 Defense, +14 Max HP.' },
  barrowhand_pike: { id: 'barrowhand_pike', name: 'Caldran’s Pike', kind: 'equipment', slot: 'weapon', weaponStyle: 'spear', rareDrop: 'Caldran', stats: { attack: 7, critChance: 0.05 }, sell: 640, stackable: false, tip: 'Grave-iron spear carried by the wandering revenant of the southern ridges. Taken from Caldran. +7 Attack, +5% Crit.' },
  giltback_lantern: { id: 'giltback_lantern', name: 'One Little Sun', kind: 'equipment', slot: 'trinket', rareDrop: 'Nim', stats: { critChance: 0.04, maxHp: 10 }, sell: 520, stackable: false, tip: 'A hooded brass lantern stuffed with coin the prowler never spent. Taken from Nim. +4% Crit, +10 Max HP.' },
  wayfarer_cinch: { id: 'wayfarer_cinch', name: 'Errant’s Cinch', kind: 'equipment', slot: 'wrists', rareDrop: 'Hidden Cache', stats: { maxHp: 10 }, sell: 380, stackable: false, tip: 'A traveller\'s cinched wrist strap with a hidden coin fold. Found in a hidden cache. +10 Max HP.' },
  wire_spool: { id: 'wire_spool', name: 'Vereu Wire Spool', kind: 'quest', stackable: true, maxStack: 20, tip: 'Tarnished brass coil of good Vereu wire.' },
};
for (const k of Object.keys(ITEMS)) { const pk = getItemPerk(k); if (pk) ITEMS[k].perk = { id: pk.id, title: pk.title, desc: pk.desc }; }
export { getItemPerk };
export const getItem = (id) => ITEMS[id] || null;

const STARTING_BAG_SLOTS = 30;
const fresh = () => ({ v: 1, level: 1, xp: 0, copper: 0, inv: {}, equipment: { weapon: 'otis_sword' }, buffs: [], migrated: false });
const clone = (o) => JSON.parse(JSON.stringify(o));
const int = (n, d = 0) => (Number.isFinite(+n) ? Math.floor(+n) : d);

export function createRpg({ player = null, ui = null, storage = null } = {}) {
  const store = storage || (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const read = (k) => { try { const r = store && store.getItem(k); return r ? JSON.parse(r) : null; } catch (e) { return null; } };
  const write = (k, v) => { try { if (store) store.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked: session only */ } };

  let st = fresh();
  const saved = read(SAVE_KEY);
  if (saved && saved.v === 1) {
    st = Object.assign(fresh(), saved);
    st.inv = Object.assign({}, saved.inv || {}); st.equipment = Object.assign({}, saved.equipment || {}); st.buffs = Array.isArray(saved.buffs) ? saved.buffs : [];
  } else {
    migrateLegacy();
  }
  // Each stored ID occupies one slot, regardless of quantity. Worn gear lives separately.
  function getBagLoad(used = Object.keys(st.inv).length) {
    const capacity = STARTING_BAG_SLOTS;
    const over = Math.max(0, used - capacity);
    return { used, capacity, over, encumbered: over > 0 };
  }
  sanitize();
  if (player) player.encumbered = getBagLoad().encumbered;
  const save = () => write(SAVE_KEY, st);

  // One-time migration: players who earned copper / items / gear on the Corrick road before the RPG engine existed.
  function migrateLegacy() {
    const old = read(LEGACY_ROAD_KEY);
    st.migrated = true;
    if (!old || old.v !== 1) return;
    st.copper = Math.max(0, int(old.copper));
    const bag = old.bag || {};
    for (const id of ['broth', 'salve', 'kit']) if (int(bag[id]) > 0) st.inv[id] = int(bag[id]);
    const gear = old.gear || {};
    for (const slot of Object.keys(gear)) { const id = gear[slot]; if (ITEMS[id] && ITEMS[id].kind === 'equipment' && SLOTS.includes(slot)) st.equipment[slot] = id; }
    for (const id of Object.keys(old.owned || {})) {   // bought unique gear that is not currently worn goes to the bag
      if (old.owned[id] && ITEMS[id] && !Object.values(st.equipment).includes(id)) st.inv[id] = 1;
    }
    st.migratedFrom = 'sh_road_stops_v1';
  }
  function sanitize() {
    st.level = Math.min(MAX_LEVEL, Math.max(1, int(st.level, 1)));
    st.xp = Math.max(0, int(st.xp)); st.copper = Math.max(0, int(st.copper));
    for (const id of Object.keys(st.inv)) { if (!ITEMS[id] || int(st.inv[id]) <= 0) delete st.inv[id]; else st.inv[id] = int(st.inv[id]); }
    for (const slot of Object.keys(st.equipment)) { const it = ITEMS[st.equipment[slot]]; if (!SLOTS.includes(slot) || !it || it.slot !== slot) delete st.equipment[slot]; }
    const now = Date.now(); st.buffs = st.buffs.filter((b) => b && (!b.expires || b.expires > now));
  }

  // ---------- stats ----------
  function gearStats(equipment) {
    const g = { maxHp: 0, attack: 0, defense: 0, critChance: 0 };
    for (const slot of SLOTS) { const it = ITEMS[equipment[slot]]; if (it && it.stats) for (const k of Object.keys(g)) g[k] += it.stats[k] || 0; }
    const pm = aggregateEquippedPerks(equipment).mods;
    if (pm.critChance) g.critChance += pm.critChance;
    return g;
  }
  function buffStats() {
    const b = { maxHp: 0, attack: 0, defense: 0, critChance: 0 }, now = Date.now();
    for (const x of st.buffs) if (!x.expires || x.expires > now) for (const k of Object.keys(b)) b[k] += (x.stats && x.stats[k]) || 0;
    return b;
  }
  // Session-only world buffs (wild shrines / campfires, ow_shrines.js): flat Max HP and crit chance on top of gear + buffs.
  const worldBuff = { maxHp: 0, critChance: 0 };
  const rewardMul = { xp: 1, lootCopper: 1 };
  let partyXpMul = 1;   // co-op party XP bonus (ow_coop.js): combat kills only, stacks multiplicatively with Wayfarer Fortune
  function computeStats(equipment = st.equipment) {
    const base = baseStats(st.level), gear = gearStats(equipment), buff = buffStats(), total = {};
    for (const k of Object.keys(base)) total[k] = base[k] + gear[k] + buff[k];
    total.maxHp += worldBuff.maxHp || 0; total.critChance += worldBuff.critChance || 0;
    total.maxHp = Math.max(1, Math.round(total.maxHp)); total.critChance = Math.max(0, Math.min(1, total.critChance));
    return { base, gear, buff, total };
  }
  let stats = computeStats();
  const basePlayerMaxHp = player ? player.maxHp : 120;

  // Push derived maxHp onto the live player. keepRatio preserves the HP fraction; otherwise gained max HP is also gained as HP.
  function syncPlayer(mode) {
    if (!player) return;
    const m = stats.total.maxHp, old = player.maxHp;
    if (m === old) return;
    if (mode === 'full') { player.maxHp = m; player.hp = m; }
    else if (mode === 'ratio') { const r = old > 0 ? player.hp / old : 1; player.maxHp = m; player.hp = Math.max(player.hp > 0 ? 1 : 0, Math.min(m, Math.round(m * r))); }
    else { player.maxHp = m; player.hp = m > old ? Math.min(m, player.hp + (m - old)) : Math.min(player.hp, m); }
  }
  syncPlayer('gain');

  const listeners = new Set();
  function changed(reason, extra) {
    stats = computeStats(); save();
    const snap = getSnapshot(); snap.reason = reason; if (extra) Object.assign(snap, extra);
    if (player) player.encumbered = snap.bag.encumbered;
    bus.emit('rpg:change', snap);
    for (const fn of listeners) { try { fn(snap); } catch (e) { console.warn('[rpg] listener', e); } }
  }
  function getSnapshot() {
    const inventory = getInventory();
    return {
      level: st.level, xp: st.xp, xpToNext: xpToNext(st.level), maxLevel: MAX_LEVEL, copper: st.copper, coin: splitCoin(st.copper),
      stats: clone(stats.total), statBreakdown: clone(stats), equipment: clone(st.equipment), inventory, bag: getBagLoad(inventory.length),
      buffs: clone(st.buffs), hp: player ? player.hp : null, playerMaxHp: player ? player.maxHp : null,
    };
  }

  // ---------- XP & levels ----------
  function addXp(amount, opts) {
    amount = Math.max(0, int(amount));
    if (opts && opts.combat && partyXpMul !== 1 && amount > 0) amount = Math.round(amount * partyXpMul);   // party XP bonus
    if (rewardMul.xp !== 1 && amount > 0) amount = Math.round(amount * rewardMul.xp);   // Wayfarer Fortune
    const from = st.level;
    if (st.level < MAX_LEVEL) st.xp += amount;
    while (st.level < MAX_LEVEL && st.xp >= xpToNext(st.level)) { st.xp -= xpToNext(st.level); st.level++; }
    if (st.level >= MAX_LEVEL) st.xp = 0;
    const gained = st.level - from;
    if (gained > 0) {
      stats = computeStats(); syncPlayer('full');
      const info = { level: st.level, from, gained, stats: clone(stats.total), gains: { maxHp: LEVEL_GAIN.maxHp * gained, attack: LEVEL_GAIN.attack * gained, defense: LEVEL_GAIN.defense * gained } };
      bus.emit('rpg:levelup', info);
      if (ui) ui.toast('Level ' + st.level + '! +' + info.gains.maxHp + ' Max HP, +' + info.gains.attack + ' Attack, +' + info.gains.defense + ' Defense');
    }
    changed(gained > 0 ? 'levelup' : 'xp', { xpGained: amount });
    return { level: st.level, xp: st.xp, gained };
  }

  // ---------- wallet ----------
  const addCoin = (copper) => { st.copper = Math.max(0, st.copper + int(copper)); changed('coin'); return st.copper; };
  // Looted copper (enemy / boss pouches, add drops). Returns the amount actually credited so toasts match the wallet.
  function addLootCoin(copper) {
    let n = Math.max(0, int(copper));
    if (rewardMul.lootCopper !== 1 && n > 0) n = Math.round(n * rewardMul.lootCopper);   // Wayfarer Fortune
    addCoin(n);
    return n;
  }
  function setWorldBuffStats(s) {
    const m = Math.max(0, (s && s.maxHp) || 0), c = Math.max(0, (s && s.critChance) || 0);
    if (m === worldBuff.maxHp && c === worldBuff.critChance) return false;
    worldBuff.maxHp = m; worldBuff.critChance = c;
    stats = computeStats(); syncPlayer('gain'); changed('worldbuff');
    return true;
  }
  function setRewardMultipliers(m) {
    rewardMul.xp = m && m.xp > 0 ? m.xp : 1;
    rewardMul.lootCopper = m && m.lootCopper > 0 ? m.lootCopper : 1;
  }
  const canAfford = (copper) => st.copper >= Math.max(0, int(copper));
  function spendCoin(copper) { copper = Math.max(0, int(copper)); if (st.copper < copper) return false; st.copper -= copper; changed('coin'); return true; }

  // ---------- inventory ----------
  function addItem(id, qty = 1) {
    const it = ITEMS[id]; qty = int(qty); if (!it || qty <= 0) return 0;
    if (!it.stackable) {   // unique gear: at most one in the bag, and never a duplicate of a worn piece
      if (it.kind === 'equipment' && (st.inv[id] || Object.values(st.equipment).includes(id))) return 0;
      st.inv[id] = 1; qty = 1;
    } else st.inv[id] = Math.min(it.maxStack || 99, (st.inv[id] || 0) + qty);
    changed('addItem', { item: id });
    return qty;
  }
  function removeItem(id, qty = 1) {
    qty = int(qty); if (!st.inv[id] || qty <= 0) return false;
    if (st.inv[id] < qty) return false;
    st.inv[id] -= qty; if (st.inv[id] <= 0) delete st.inv[id];
    changed('removeItem', { item: id }); return true;
  }
  const getCount = (id) => (st.inv[id] || 0) + (Object.values(st.equipment).includes(id) ? 1 : 0);
  const owns = (id) => getCount(id) > 0;
  function getInventory() { return Object.keys(st.inv).map((id) => ({ id, qty: st.inv[id], item: clone(ITEMS[id]) })); }
  function useItem(id) {
    const it = ITEMS[id]; if (!it || it.kind !== 'consumable' || !st.inv[id]) return { ok: false, reason: 'missing' };
    if (it.heal) {
      if (player && player.alive === false) return { ok: false, reason: 'dead' };
      if (player && player.hp >= player.maxHp) { if (ui) ui.toast('You are not injured'); return { ok: false, reason: 'full' }; }
      st.inv[id]--; if (st.inv[id] <= 0) delete st.inv[id];
      if (player) player.hp = Math.min(player.maxHp, player.hp + it.heal);
      if (ui) ui.toast(it.name + ' · +' + it.heal + ' HP');
      changed('useItem', { item: id }); return { ok: true, healed: it.heal };
    }
    if (it.utility === 'repair') {
      st.inv[id]--; if (st.inv[id] <= 0) delete st.inv[id];
      if (ui) ui.toast('Straps tightened with the ' + it.name);
      changed('useItem', { item: id }); return { ok: true };
    }
    return { ok: false, reason: 'unusable' };
  }

  // ---------- equipment ----------
  function equip(id) {
    const it = ITEMS[id]; if (!it || it.kind !== 'equipment' || !st.inv[id]) return { ok: false };
    const slot = it.slot, prev = st.equipment[slot] || null;
    st.inv[id]--; if (st.inv[id] <= 0) delete st.inv[id];
    st.equipment[slot] = id;
    if (prev) st.inv[prev] = (st.inv[prev] || 0) + 1;
    stats = computeStats(); syncPlayer('gain');
    if (ui) ui.toast('Equipped: ' + it.name + statSuffix(it.stats));
    changed('equip', { item: id, slot });
    return { ok: true, slot, replaced: prev };
  }
  function unequip(slot) {
    const id = st.equipment[slot]; if (!id) return { ok: false };
    if (ITEMS[id] && ITEMS[id].starter && slot === 'weapon') { /* starter sword can be swapped but returns to the bag like any gear */ }
    delete st.equipment[slot]; st.inv[id] = (st.inv[id] || 0) + 1;
    stats = computeStats(); syncPlayer('gain');
    changed('unequip', { item: id, slot });
    return { ok: true, item: id };
  }
  // Reward helper: put gear straight on if its slot is empty, otherwise into the bag.
  function giveGear(id) {
    const it = ITEMS[id]; if (!it || it.kind !== 'equipment') return null;
    if (!st.equipment[it.slot]) { st.equipment[it.slot] = id; stats = computeStats(); syncPlayer('gain'); if (ui) ui.toast('Equipped: ' + it.name + statSuffix(it.stats)); changed('equip', { item: id, slot: it.slot }); return 'equipped'; }
    addItem(id, 1); return 'bag';
  }
  const getEquipment = () => clone(st.equipment);
  function statSuffix(s) { if (!s) return ''; const p = Object.keys(s).filter((k) => s[k]).map((k) => '+' + (k === 'critChance' ? Math.round(s[k] * 100) + '%' : s[k]) + ' ' + (STAT_NAMES[k] || k)); return p.length ? ' (' + p.join(', ') + ')' : ''; }

  // ---------- buffs ----------
  function addBuff(buff) {   // { id, name, stats: { attack: 2, ... }, duration: seconds (omit = until removed) }
    if (!buff || !buff.id) return false;
    st.buffs = st.buffs.filter((b) => b.id !== buff.id);
    st.buffs.push({ id: buff.id, name: buff.name || buff.id, stats: Object.assign({}, buff.stats || {}), expires: buff.duration ? Date.now() + buff.duration * 1000 : 0 });
    stats = computeStats(); syncPlayer('gain'); changed('buff', { buff: buff.id }); return true;
  }
  function removeBuff(id) { const n = st.buffs.length; st.buffs = st.buffs.filter((b) => b.id !== id); if (st.buffs.length === n) return false; stats = computeStats(); syncPlayer('gain'); changed('buff', { buff: id }); return true; }
  let buffTimer = null;
  if (typeof setInterval === 'function') buffTimer = setInterval(() => { const now = Date.now(); if (st.buffs.some((b) => b.expires && b.expires <= now)) { st.buffs = st.buffs.filter((b) => !b.expires || b.expires > now); stats = computeStats(); syncPlayer('gain'); changed('buffExpired'); } }, 1000);

  // ---------- combat hooks (instance-level, open world only; prologue never loads this module) ----------
  // Attack: outgoing swing damage scales with Attack relative to the Lv 1 base (10), with crits at critChance for x1.5.
  // Defense: each point of Defense blocks 1 incoming damage (never below 1).
  const combat = { outgoingMul: 1, lastCrit: false };
  function hookCombat() {
    if (!player || player.__rpgHooked) return;
    player.__rpgHooked = true;
    const origSwing = player.resolveSwing.bind(player);
    player.resolveSwing = (ctx) => {
      const s = player.atk && player.atk.stats; if (!s) return origSwing(ctx);
      const base = s.dmg, crit = Math.random() < stats.total.critChance;
      combat.lastCrit = crit;
      s.dmg = Math.max(1, Math.round(base * (stats.total.attack / 10) * (crit ? 1.5 : 1)));
      try { return origSwing(ctx); } finally { s.dmg = base; }
    };
    const origHit = player.takeHit.bind(player);
    player.takeHit = (dmg, fx, fz, knock) => {
      const d = stats.total.defense;
      if (d > 0 && dmg > 0 && !player.god) dmg = Math.max(1, dmg - d);
      return origHit(dmg, fx, fz, knock);
    };
  }
  hookCombat();

  function reset() {
    st = fresh(); st.migrated = true; stats = computeStats();
    if (player) { player.maxHp = basePlayerMaxHp; player.hp = Math.min(player.hp, player.maxHp); syncPlayer('gain'); }
    changed('reset');
  }

  save();
  return {
    addXp, splitCoin, formatCoin, formatCoinHtml, addCoin, addLootCoin, spendCoin, canAfford, setWorldBuffStats, setRewardMultipliers, getRewardMultipliers: () => Object.assign({}, rewardMul),
    setPartyXpMul: (m) => { partyXpMul = m > 0 ? m : 1; return partyXpMul; }, getPartyXpMul: () => partyXpMul,
    addItem, removeItem, getCount, owns, useItem, getInventory, getBagLoad, giveGear,
    equip, unequip, getEquipment, addBuff, removeBuff,
    // Preview through the same perk, buff and cap calculation without writing a save.
    previewEquip(id) {
      const item = ITEMS[id];
      if (item?.kind !== 'equipment') return null;
      return computeStats({ ...st.equipment, [item.slot]: id }).total;
    },
    getSnapshot, getStats: () => clone(stats.total), getLevel: () => st.level, getCopper: () => st.copper,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    reset, items: ITEMS, getItem, slots: SLOTS, xpToNext, baseStats, saveKey: SAVE_KEY, combat,
    raw: () => clone(st),
  };
}
