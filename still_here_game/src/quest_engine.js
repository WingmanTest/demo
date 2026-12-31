// Still Here — Phase 4.0 Data-Driven Quest Engine (v0.3 Private Playable Route)
// Zero visual/CSS/HUD modifications; loads 03b_prologue_zone1_data.json and persists in sh_quests_v1.
export const QUEST_SAVE_KEY = 'sh_quests_v1';
export const CHRONICLE_SNAP_KEY = 'sh_chronicle_snapshot_v1';
export const EVENT_LEDGER_KEY = 'sh_event_ledger_v1';

// Unified 6-Case Vereu Choice Matrix (Single Source of Truth — Doc 04 v0.3)
// Exact XP curve from src/rpg.js:19-25 (160, 260, 380, 500, 640; +140/lv for Lv 6+)
export function xpToNext(level) {
  const Z1_XP = [160, 260, 380, 500, 640];
  if (level >= 60) return 0;
  if (level <= 5) return Z1_XP[Math.max(1, level) - 1];
  return 640 + 140 * (level - 5);
}

export function levelFromXp(totalXp) {
  let lv = 1, rem = Math.max(0, Number(totalXp) || 0);
  while (lv < 60 && rem >= xpToNext(lv)) {
    rem -= xpToNext(lv);
    lv++;
  }
  return { level: lv, xpIntoLevel: rem, xpToNext: xpToNext(lv) };
}

export function computeVereuOutcome(forgeChoice, ledgerState = 'unplayed') {
  const forge = forgeChoice === 'rationed' ? 'rationed' : 'shattered';
  const ledger = ['published', 'sealed', 'unplayed'].includes(ledgerState) ? ledgerState : 'unplayed';
  const TABLE = {
    'shattered:published': { flag_bellward_vereu_support: 'citizen_militia_volunteers', flag_tolv_trust: 'high', citizenMilitiaPreserved: true },
    'shattered:sealed':    { flag_bellward_vereu_support: 'artillery',                  flag_tolv_trust: 'guarded', citizenMilitiaPreserved: false },
    'shattered:unplayed':  { flag_bellward_vereu_support: 'voskari_sappers',            flag_tolv_trust: 'steady', citizenMilitiaPreserved: false },
    'rationed:published':  { flag_bellward_vereu_support: 'legion_plus_citizen_militia', flag_tolv_trust: 'rift', citizenMilitiaPreserved: true },
    'rationed:sealed':     { flag_bellward_vereu_support: 'legion_full',                flag_tolv_trust: 'deep_rift', citizenMilitiaPreserved: false },
    'rationed:unplayed':   { flag_bellward_vereu_support: 'legion',                     flag_tolv_trust: 'strained', citizenMilitiaPreserved: false },
  };
  return { forge, ledger, ...TABLE[forge + ':' + ledger] };
}

function defaultState(race = 'human') {
  return {
    v: 1,
    race: race === 'eryndor' ? 'eryndor' : 'human',
    quests: {},
    flags: {},
    standing: { orlain_vigil: 0, dominion: 0, morkar_march: 0, aeloryn: 0, voskari: 0, septarchate_vereu: 0, kethari: 0, vaelarion: 0 },
    rewardClaims: {},
    rewardLog: [],
    tarethState: { position: 'unspawned', escortAccepted: false, pausedOnDeadQuestion: false },
    inventory: {},
    xp: 0,
    copper: 0,
    journal: { sixWardens: [], sixShields: [] },
    activeDialogueCursor: null,
    convergenceClaims: {},
    migratedFrom: [],
  };
}

export class QuestEngine {
  constructor({ storage = globalThis.localStorage, saveKey = QUEST_SAVE_KEY, rpg = null, pack = null, bus = null } = {}) {
    this.storage = storage;
    this.saveKey = saveKey;
    this.rpg = rpg;
    this.bus = bus;
    this.pack = pack;
    this.questMap = new Map();
    this.state = defaultState('human');
    this.inCombat = false;
    this.activeEncounterId = null;
    this.cuesEmitted = [];
    this.cueLog = [];
    this.lastCue = null;
    this.prologueEvents = [];
    if (typeof window !== 'undefined') {
      if (!Array.isArray(window.__prologueEvents)) window.__prologueEvents = this.prologueEvents;
      if (!Array.isArray(window.__cueLog)) window.__cueLog = this.cueLog;
    }
    if (pack) this._indexPack(pack);
  }

  recordEvent(event, payload = {}) {
    const entry = {
      t: typeof performance !== 'undefined' ? Math.round(performance.now() * 10) / 10 : Date.now(),
      wallMs: Date.now(),
      event,
      payload,
    };
    this.prologueEvents.push(entry);
    if (typeof window !== 'undefined' && window.__prologueEvents && window.__prologueEvents !== this.prologueEvents) {
      window.__prologueEvents.push(entry);
    }
    if (this.bus && typeof this.bus.emit === 'function') {
      try { this.bus.emit(event, payload); } catch {}
    }
    return entry;
  }

  _indexPack(pack) {
    this.pack = pack;
    this.questMap.clear();
    for (const q of pack.quests || []) {
      this.questMap.set(q.id, q);
      for (const alias of q.legacyAliases || []) this.questMap.set(alias, q);
    }
  }

  async loadPack(url = './src/data/03b_prologue_zone1_data.json') {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to load quest pack: ' + res.status);
    const data = await res.json();
    this._indexPack(data);
    return data;
  }

  _lsGet(k) { try { return this.storage.getItem(k); } catch { return null; } }
  _lsSet(k, v) { try { if (v == null) this.storage.removeItem(k); else this.storage.setItem(k, v); } catch {} }

  save() {
    this._lsSet(this.saveKey, JSON.stringify(this.state));
    if (this.bus && typeof this.bus.emit === 'function') {
      try { this.bus.emit('quest:change', { state: this.state }); } catch {}
    }
  }

  load(raceFallback = 'human') {
    // Chronicle mid-scene reload recovery: restore live snapshot if present
    const snapRaw = this._lsGet(CHRONICLE_SNAP_KEY);
    if (snapRaw) {
      try {
        const snap = JSON.parse(snapRaw);
        if (snap && snap.questState) {
          this.state = snap.questState;
          this.save();
          if (snap.eventLedgerRaw != null) this._lsSet(EVENT_LEDGER_KEY, snap.eventLedgerRaw);
          this._lsSet(CHRONICLE_SNAP_KEY, null);
          return this.state;
        }
      } catch {}
    }
    const raw = this._lsGet(this.saveKey);
    if (raw) {
      try {
        this.state = { ...defaultState(raceFallback), ...JSON.parse(raw) };
        return this.state;
      } catch {}
    }
    this.state = defaultState(raceFallback);
    this.save();
    return this.state;
  }

  reset(race = 'human') {
    this.state = defaultState(race);
    this.inCombat = false;
    this.activeEncounterId = null;
    this.cuesEmitted = [];
    this.cueLog = [];
    this.lastCue = null;
    this.save();
    return this.state;
  }

  emitCue(cueId, payload = {}) {
    const t = typeof performance !== 'undefined' ? Math.round(performance.now() * 10) / 10 : Date.now();
    const wallMs = Date.now();
    this.cuesEmitted.push(cueId);
    const entry = { t, wallMs, cueId, payload: payload && typeof payload === 'object' ? { ...payload } : {} };
    this.cueLog.push(entry);
    this.lastCue = entry;
    if (typeof window !== 'undefined' && window.__cueLog && window.__cueLog !== this.cueLog) {
      window.__cueLog.push(entry);
    }
    if (this.bus && typeof this.bus.emit === 'function') {
      try { this.bus.emit('quest:cue', { cueId, t, wallMs, ...entry.payload }); } catch {}
    }
    return cueId;
  }

  setFlag(flagId, val = true) {
    this.state.flags[flagId] = val;
    this.save();
  }

  getFlag(flagId) {
    if (flagId === 'flag_z1_complete') {
      return this.isQuestCompleted('q_z1_beyond_last_acre') && !!this.state.flags.flag_z2_handoff_open;
    }
    if (flagId === 'flag_z1_dunwold_unlocked') {
      return this.isQuestCompleted('q_z1_six_went_down') && !!this.state.flags.flag_z1_chain_delivered;
    }
    if (flagId === 'flag_tolv_trust' || flagId === 'flag_bellward_vereu_support') {
      const out = computeVereuOutcome(this.state.flags.flag_vereu_forges, this.state.flags.flag_z8_ledger || 'unplayed');
      return out[flagId];
    }
    return this.state.flags[flagId];
  }

  resolveQuestId(questId) {
    if (questId === 'prologue_main') return 'q_pro_when_moss_lay_sleeping';
    const q = this.questMap.get(questId);
    return q ? q.id : questId;
  }

  getQuestState(questId) {
    const canon = this.resolveQuestId(questId);
    return this.state.quests[canon] || this.state.quests[questId] || null;
  }

  isQuestCompleted(questId) {
    const canon = this.resolveQuestId(questId);
    return this.state.quests[canon]?.status === 'completed';
  }

  syncRace(race) {
    const norm = race === 'eryndor' ? 'eryndor' : 'human';
    if (this.state.race !== norm) {
      this.state.race = norm;
      this.save();
    }
    return this.state.race;
  }

  claimRewardOnce(rewardId, { xp = 0, copper = 0, items = [], standing = [] } = {}) {
    if (this.state.rewardClaims[rewardId]) {
      return { claimed: false, duplicate: true, rewardId };
    }
    if (this.rpg && typeof this.rpg.hasClaimedReward === 'function' && this.rpg.hasClaimedReward(rewardId)) {
      this.state.rewardClaims[rewardId] = { at: Date.now(), xp: 0, copper: 0, items: [], syncedFromRpg: true };
      this.save();
      return { claimed: false, duplicate: true, rewardId };
    }
    // Delegate to rpg.claimRewardOnce if wired
    if (this.rpg && typeof this.rpg.claimRewardOnce === 'function') {
      this.rpg.claimRewardOnce(rewardId, { xp, copper, items: items.map(i => typeof i === 'string' ? { id: i, qty: 1 } : { id: i.id, qty: i.qty || 1 }) });
    }
    this.state.xp += xp;
    this.state.copper += copper;
    for (const it of items) {
      const id = typeof it === 'string' ? it : it.id;
      const qty = typeof it === 'string' ? 1 : (it.qty || 1);
      // Never duplicate unique bound quest relics
      if (['sixfold_ward_chain', 'aulder_satchel', 'otis_sword'].includes(id)) {
        this.state.inventory[id] = 1;
      } else {
        this.state.inventory[id] = (this.state.inventory[id] || 0) + qty;
      }
    }
    for (const s of standing) {
      this.state.standing[s.faction] = (this.state.standing[s.faction] || 0) + s.delta;
    }
    this.state.rewardClaims[rewardId] = { at: Date.now(), xp, copper, items };
    this.state.rewardLog.push({ rewardId, source: 'quest', xp, copper, items: items.map(i => typeof i === 'string' ? i : i.id) });
    this.save();
    return { claimed: true, duplicate: false, rewardId, xp, copper, items, standing };
  }

  // Lossless Old-Save Migration (Astra Review: mabry === 'done' && nesta !== 'done' without duplicate XP)
  migrateLegacySaves() {
    const parseLs = (k) => { try { const v = this._lsGet(k); return v ? JSON.parse(v) : null; } catch { return null; } };
    const rs = parseLs('sh_road_stops_v1');
    const sv = parseLs('sh_story_vein_v1');
    const migrated = [];

    const hasInProgressTurnIn =
      this.state.activeDialogueCursor?.scene === 'sc_z1_03_five_sprigs' ||
      Boolean(rs && rs.turnInInProgress);
    if (rs && rs.mabry === 'done' && !hasInProgressTurnIn) {
      // Player finished Merren's Widow's Mint quest in legacy build
      this.state.quests['q_pro_when_moss_lay_sleeping'] = { status: 'completed', stepIndex: 3 };
      this.state.quests['q_z1_last_of_the_ward'] = { status: 'completed', stepIndex: 2 };
      this.state.quests['q_z1_five_sprigs'] = { status: 'completed', stepIndex: 1 };
      this.state.flags.flag_prologue_done = true;
      this.state.flags.flag_first_reprieve_seen = true;
      this.state.flags.flag_z1_tareth_saved = true;
      this.state.flags.flag_z1_chain_received = true;
      this.state.flags.flag_z1_tareth_went_west = true;
      // Guarantee required evidence items without duplicate XP/copper
      this.state.inventory.otis_sword = 1;
      this.state.inventory.aulder_satchel = 1;
      this.state.inventory.sixfold_ward_chain = 1;
      for (const rw of ['rw_pro_complete', 'rw_pro_sword', 'rw_pro_satchel', 'rw_q_z1_last_of_the_ward', 'rw_q_z1_five_sprigs']) {
        if (!this.state.rewardClaims[rw]) {
          this.state.rewardClaims[rw] = { at: Date.now(), xp: 0, copper: 0, migrated: true };
        }
      }
      migrated.push('sh_road_stops_v1:mabry');
    }
    const activeScene = this.state.activeDialogueCursor && this.state.activeDialogueCursor.scene;
    if (rs && rs.rusk === 'done' && activeScene !== 'sc_z1_04_tovin_rill') {
      this.state.quests['q_z1_four_turns_of_wire'] = { status: 'completed', stepIndex: 1 };
      this.state.flags.flag_z1_wire_track_found = true;
      if (rs.discount) this.state.flags.flag_z1_tovin_discount = true;
      if (!this.state.rewardClaims.rw_q_z1_four_turns_of_wire) {
        this.state.rewardClaims.rw_q_z1_four_turns_of_wire = { at: Date.now(), xp: 0, copper: 0, migrated: true };
      }
      migrated.push('sh_road_stops_v1:rusk');
    }
    if (sv && sv.nesta === 'done' && activeScene !== 'sc_z1_05_dessa_orrel') {
      this.state.quests['q_z1_six_went_down'] = { status: 'completed', stepIndex: 1 };
      this.state.flags.flag_z1_chain_delivered = true;
      this.state.flags.flag_z1_satchel_delivered = true;
      this.state.flags.flag_faction_orlain_vigil_intro = true;
      if (!this.state.rewardClaims.rw_q_z1_six_went_down) {
        this.state.rewardClaims.rw_q_z1_six_went_down = { at: Date.now(), xp: 0, copper: 0, migrated: true };
      }
      migrated.push('sh_story_vein_v1:nesta');
    }
    let cf = null;
    try { cf = JSON.parse(this._lsGet('sh_corrick_fill_v1') || 'null'); } catch {}
    const legacyMill = cf && cf.quests && cf.quests.mill_boss;
    const legacyLettersAlias = this.state.quests['q_z1_letters_from_the_sluice'];
    if (legacyLettersAlias && !this.state.quests['q_z1_warden_of_the_sluice']) {
      this.state.quests['q_z1_warden_of_the_sluice'] = Object.assign({}, legacyLettersAlias);
      delete this.state.quests['q_z1_letters_from_the_sluice'];
      migrated.push('alias:q_z1_letters_from_the_sluice');
    }
    if (legacyMill && legacyMill.status === 'done' && activeScene !== 'sc_z1_12_sluice_letters') {
      this.state.quests['q_z1_warden_of_the_sluice'] = Object.assign(
        this.state.quests['q_z1_warden_of_the_sluice'] || {},
        { status: 'completed', stepIndex: 2, berricDefeated: true }
      );
      this.state.flags.flag_z1_sluice_done = true;
      if (!this.state.rewardClaims.rw_q_z1_mill_boss) {
        this.state.rewardClaims.rw_q_z1_mill_boss = { at: Date.now(), xp: 0, copper: 0, migrated: true };
      }
      migrated.push('sh_corrick_fill_v1:mill_boss');
    } else if (legacyMill && (legacyMill.status === 'active' || legacyMill.status === 'ready') && !this.state.quests['q_z1_warden_of_the_sluice']) {
      this.state.quests['q_z1_warden_of_the_sluice'] = {
        status: 'active',
        stepIndex: legacyMill.bossKilled ? 1 : 0,
        berricDefeated: !!legacyMill.bossKilled,
      };
      this.state.flags.flag_z1_sluice_active = true;
      migrated.push('sh_corrick_fill_v1:mill_boss_active');
    }
    // Phase 4.5 legacy save migration: Dunwold Deep (sh_caves_v1.caves.dunwold) and Ithval / Voss (sh_story_vein_v1.pine / grist)
    const cavesSave = parseLs('sh_caves_v1');
    const legacyDunwold = cavesSave && cavesSave.caves && cavesSave.caves.dunwold;
    const isP45SharedDunwold = Boolean(legacyDunwold && legacyDunwold.schema === 'p45_shared');
    if (legacyDunwold && legacyDunwold.done && !isP45SharedDunwold && activeScene !== 'sc_z1_06_dunwold_orven') {
      // Genuine pre-4.5 legacy cave completion: mark completed with 0 XP/copper migrated claim so it cannot double-pay
      this.state.quests['q_z1_dunwold_deep'] = Object.assign(
        this.state.quests['q_z1_dunwold_deep'] || {},
        { status: 'completed', stepIndex: 1, braziersLit: [0, 1, 2], orvenDefeated: true, dragMarksInspected: true }
      );
      this.state.flags.flag_cav1_dunwold_clue = true;
      if (!this.state.rewardClaims.rw_q_z1_dunwold_deep) {
        this.state.rewardClaims.rw_q_z1_dunwold_deep = { at: Date.now(), xp: 0, copper: 0, migrated: true };
      }
      migrated.push('sh_caves_v1:dunwold');
    } else if (isP45SharedDunwold && !legacyDunwold.done) {
      // Phase 4.5 shared cave progress (braziers/Orven) before personal drag-mark inspection:
      // NEVER set flag_cav1_dunwold_clue or claim rw_q_z1_dunwold_deep; keep personal inspection & reward unspent.
      const prevQ = this.state.quests['q_z1_dunwold_deep'];
      if (!prevQ || prevQ.status !== 'completed') {
        const mergedLit = Array.from(new Set([
          ...(Array.isArray(prevQ?.braziersLit) ? prevQ.braziersLit : []),
          ...(Array.isArray(legacyDunwold.lit) ? legacyDunwold.lit : []),
        ].filter((i) => Number.isInteger(i) && i >= 0 && i < 3))).sort((a, b) => a - b);
        if (mergedLit.length || legacyDunwold.orvenDefeated) {
          this.state.quests['q_z1_dunwold_deep'] = Object.assign(
            { status: 'active', stepIndex: 0, braziersLit: [], orvenDefeated: false, dragMarksInspected: false },
            prevQ || {},
            {
              status: 'active',
              braziersLit: mergedLit,
              orvenDefeated: Boolean(prevQ?.orvenDefeated || legacyDunwold.orvenDefeated),
              dragMarksInspected: false,
            }
          );
        }
      }
    } else if (legacyDunwold && Array.isArray(legacyDunwold.lit) && legacyDunwold.lit.length && !this.state.quests['q_z1_dunwold_deep']) {
      this.state.quests['q_z1_dunwold_deep'] = {
        status: 'active',
        stepIndex: 0,
        braziersLit: legacyDunwold.lit.filter((i) => Number.isInteger(i) && i >= 0 && i < 3),
        orvenDefeated: Boolean(legacyDunwold.orvenDefeated),
        dragMarksInspected: false,
      };
      migrated.push('sh_caves_v1:dunwold_partial');
    }
    if (sv && sv.pine === 'done' && activeScene !== 'sc_z1_07_ithval_voss') {
      this.state.flags.flag_z1_ithval_cairn_read = true;
      this.state.quests['q_z1_whistle_across_the_mere'] = Object.assign(
        { status: 'active', stepIndex: 1, cairnRead: true, vossDefeated: false },
        this.state.quests['q_z1_whistle_across_the_mere'] || {},
        { cairnRead: true }
      );
      if (!this.state.rewardClaims.rw_q_z1_pine) {
        this.state.rewardClaims.rw_q_z1_pine = { at: Date.now(), xp: 0, copper: 0, migrated: true };
      }
      migrated.push('sh_story_vein_v1:pine');
    }
    if (sv && sv.grist === 'done' && activeScene !== 'sc_z1_07_ithval_voss') {
      this.state.flags.flag_cav1_dunwold_clue = true;
      this.state.flags.flag_z1_ithval_cairn_read = true;
      this.state.flags.flag_z1_voss_defeated = true;
      const prevW = this.state.quests['q_z1_whistle_across_the_mere'] || {};
      const chapelDone = Boolean(
        this.state.flags.flag_z1_chapel_theft_seen ||
        prevW.status === 'completed' ||
        prevW.stepId === 'done'
      );
      const oathDone = Boolean(
        chapelDone ||
        this.state.flags.flag_z1_tareth_sworn_chronicler ||
        prevW.oathSworn ||
        Number(prevW.stepIndex || 0) >= 2
      );
      const tarethFreed = Boolean(
        oathDone ||
        this.state.flags.flag_z1_tareth_freed ||
        prevW.tarethFreed
      );
      const shieldsInspected = Boolean(
        this.state.flags.flag_z1_six_shields_inspected ||
        prevW.shieldsInspected
      );
      const nextWhistle = Object.assign({}, prevW, {
        cairnRead: true,
        vossDefeated: true,
        phase45Complete: true,
      });
      if (tarethFreed) nextWhistle.tarethFreed = true;
      if (shieldsInspected) nextWhistle.shieldsInspected = true;
      if (chapelDone) {
        nextWhistle.status = 'completed';
        nextWhistle.stepIndex = Math.max(Number(prevW.stepIndex || 0), 3);
        nextWhistle.stepId = 'done';
        nextWhistle.oathSworn = true;
        nextWhistle.tarethFreed = true;
      } else if (oathDone) {
        nextWhistle.status = 'active';
        nextWhistle.stepIndex = Math.max(Number(prevW.stepIndex || 0), 2);
        nextWhistle.oathSworn = true;
        nextWhistle.tarethFreed = true;
      } else {
        nextWhistle.status = 'active';
        nextWhistle.stepIndex = Math.max(Number(prevW.stepIndex || 0), 1);
      }
      this.state.quests['q_z1_whistle_across_the_mere'] = nextWhistle;
      if (!this.state.rewardClaims.rw_q_z1_grist) {
        this.state.rewardClaims.rw_q_z1_grist = { at: Date.now(), xp: 0, copper: 0, migrated: true };
      }
      // Single-chain invariant: never award a second sixfold_ward_chain on migration
      if (this.state.inventory.sixfold_ward_chain > 1) this.state.inventory.sixfold_ward_chain = 1;
      migrated.push('sh_story_vein_v1:grist');
    }
    // Reconcile saves previously downgraded by an earlier Grist migration (even without sh_story_vein_v1)
    if (this.state.flags.flag_z1_chapel_theft_seen) {
      const prevW = this.state.quests['q_z1_whistle_across_the_mere'] || {};
      if (prevW.status !== 'completed' || Number(prevW.stepIndex || 0) < 3 || prevW.stepId !== 'done') {
        this.state.quests['q_z1_whistle_across_the_mere'] = Object.assign({}, prevW, {
          status: 'completed',
          stepIndex: Math.max(Number(prevW.stepIndex || 0), 3),
          stepId: 'done',
          cairnRead: true,
          vossDefeated: true,
          phase45Complete: true,
          tarethFreed: true,
          oathSworn: true,
          shieldsInspected: Boolean(this.state.flags.flag_z1_six_shields_inspected || prevW.shieldsInspected),
        });
        migrated.push('reconcile:whistle_chapel_done');
      }
    } else if (this.state.flags.flag_z1_tareth_sworn_chronicler) {
      const prevW = this.state.quests['q_z1_whistle_across_the_mere'] || {};
      if (Number(prevW.stepIndex || 0) < 2 || !prevW.oathSworn) {
        this.state.quests['q_z1_whistle_across_the_mere'] = Object.assign({}, prevW, {
          status: prevW.status === 'completed' ? 'completed' : 'active',
          stepIndex: Math.max(Number(prevW.stepIndex || 0), 2),
          cairnRead: true,
          vossDefeated: true,
          phase45Complete: true,
          tarethFreed: true,
          oathSworn: true,
          shieldsInspected: Boolean(this.state.flags.flag_z1_six_shields_inspected || prevW.shieldsInspected),
        });
        migrated.push('reconcile:whistle_oath_done');
      }
    }
    if (sv && sv.marrow === 'done' && activeScene !== 'sc_z1_09_last_acre_letter') {
      this.state.flags.flag_z1_last_acre_read = true;
      this.state.quests['q_z1_beyond_last_acre'] = Object.assign(
        { status: 'completed', stepIndex: 1, stepId: 'done' },
        this.state.quests['q_z1_beyond_last_acre'] || {},
        { status: 'completed', stepIndex: 1, stepId: 'done' }
      );
      if (!this.state.rewardClaims.rw_q_z1_marrow) {
        this.state.rewardClaims.rw_q_z1_marrow = { at: Date.now(), xp: 0, copper: 0, migrated: true };
      }
      migrated.push('sh_story_vein_v1:marrow');
    }
    if (sv && sv.causeway === 'done' && activeScene !== 'sc_z1_09_last_acre_letter' && activeScene !== 'sc_z1_09_long_trestle') {
      this.state.flags.flag_z1_last_acre_read = true;
      this.state.flags.flag_z1_dispatch_read = true;
      this.state.flags.flag_z2_kivo_met = true;
      this.state.flags.flag_z2_hester_met = true;
      this.state.flags.flag_z2_handoff_open = true;
      this.state.quests['q_z1_beyond_last_acre'] = Object.assign(
        { status: 'completed', stepIndex: 1, stepId: 'done' },
        this.state.quests['q_z1_beyond_last_acre'] || {},
        { status: 'completed', stepIndex: 1, stepId: 'done' }
      );
      this.state.quests['q_z1_letter_in_the_rain'] = Object.assign(
        { status: 'completed', stepIndex: 1, stepId: 'done' },
        this.state.quests['q_z1_letter_in_the_rain'] || {},
        { status: 'completed', stepIndex: 1, stepId: 'done' }
      );
      if (!this.state.rewardClaims.rw_q_z1_marrow) {
        this.state.rewardClaims.rw_q_z1_marrow = { at: Date.now(), xp: 0, copper: 0, migrated: true };
      }
      if (!this.state.rewardClaims.rw_q_z1_causeway) {
        this.state.rewardClaims.rw_q_z1_causeway = { at: Date.now(), xp: 0, copper: 0, migrated: true };
      }
      migrated.push('sh_story_vein_v1:causeway');
    }

    if (migrated.length) {
      this.state.migratedFrom = Array.from(new Set([...(this.state.migratedFrom || []), ...migrated]));
      if (this.rpg && typeof this.rpg.claimRewardOnce === 'function') {
        // Reconcile migrated claims with rpg ledger without granting duplicate XP/copper or stripping/duplicating items
        for (const rw of ['rw_pro_sword', 'rw_pro_satchel', 'rw_pro_complete']) {
          if (this.state.rewardClaims[rw]) {
            const needItems = rw === 'rw_pro_sword' && !this.rpg.owns('otis_sword')
              ? ['otis_sword']
              : rw === 'rw_pro_satchel' && !this.rpg.owns('aulder_satchel') && !this.state.flags.flag_z1_satchel_delivered
                ? ['aulder_satchel']
                : [];
            this.rpg.claimRewardOnce(rw, { xp: 0, copper: 0, items: needItems });
          }
        }
      }
      this.save();
    }
    return { migrated, hasChain: this.state.inventory.sixfold_ward_chain === 1, hasSatchel: this.state.inventory.aulder_satchel === 1, xpAdded: 0 };
  }

  // Chronicle Replay Snapshot & Mid-Scene Reload Recovery
  beginChronicleReplay(chapterQuestId) {
    const snap = {
      at: Date.now(),
      chapterQuestId,
      questState: JSON.parse(JSON.stringify(this.state)),
      eventLedgerRaw: this._lsGet(EVENT_LEDGER_KEY),
    };
    this._lsSet(CHRONICLE_SNAP_KEY, JSON.stringify(snap));
    return { active: true, chapterQuestId };
  }

  finishChronicleReplay() {
    return this.load(this.state.race);
  }

  // ============================================================
  // PROLOGUE -> ZONE 1 -> LONG TRESTLE PLAYABLE ROUTE (BOTH RACES)
  // ============================================================
  getRaceLine(humanLine, eryndorLine) {
    return this.state.race === 'eryndor' ? eryndorLine : humanLine;
  }

  // ============================================================
  // REAL-PLAY PROLOGUE MILESTONE API (Phase 4.2, P4.2-04 / O1)
  // Connects actual gameplay interactions & combat to persistent sh_quests_v1 + sh_rpg_v1.
  // Never auto-completes via runPrologueCrook().
  // ============================================================
  ensurePrologueActive(race) {
    if (race) this.syncRace(race);
    const qId = 'q_pro_when_moss_lay_sleeping';
    const cur = this.state.quests[qId];
    if (!cur && !this.state.flags.flag_prologue_done) {
      this.state.quests[qId] = {
        status: 'active',
        stepIndex: 0,
        stepId: 'pro_step_1_edren',
        legacyAlias: 'prologue_main',
      };
      this.save();
      this.recordEvent('prologue:initialized', { questId: qId, legacyAlias: 'prologue_main', race: this.state.race });
    }
    return this.state.quests[qId];
  }

  recordPrologueSwordHandoff(rpg = this.rpg) {
    if (rpg && !this.rpg) this.rpg = rpg;
    this.ensurePrologueActive();
    const res = this.claimRewardOnce('rw_pro_sword', { items: [{ id: 'otis_sword', qty: 1 }] });
    let equipped = false;
    if (this.rpg) {
      // Ensure existing characters are never stripped; equip otis_sword if weapon slot is empty and owned
      if (!this.rpg.getEquipment().weapon && this.rpg.owns('otis_sword')) {
        const eq = this.rpg.equip('otis_sword');
        equipped = !!(eq && eq.ok);
      } else {
        equipped = this.rpg.getEquipment().weapon === 'otis_sword';
      }
    }
    const firstTime = !this.state.flags.flag_pro_sword_granted;
    this.setFlag('flag_pro_sword_granted', true);
    if (firstTime) {
      this.emitCue('cue_pro_sword_handoff');
      this.recordEvent('prologue:sword_handoff', {
        rewardId: 'rw_pro_sword',
        itemId: 'otis_sword',
        claimed: res.claimed,
        duplicate: res.duplicate,
        equipped,
        race: this.state.race,
      });
    } else {
      this.recordEvent('prologue:sword_handoff_duplicate_blocked', {
        rewardId: 'rw_pro_sword',
        itemId: 'otis_sword',
        duplicate: true,
        equipped,
      });
    }
    return { ...res, equipped, firstTime };
  }

  recordPrologueWifeBranch() {
    this.ensurePrologueActive();
    const firstTime = !this.state.flags.flag_pro_heard_wife;
    this.setFlag('flag_pro_heard_wife', true);
    if (firstTime) {
      this.emitCue('cue_pro_glance_shutter');
      this.emitCue('cue_pro_shutter_beat_hold');
      this.recordEvent('prologue:wife_branch', {
        flag: 'flag_pro_heard_wife',
        cues: ['cue_pro_glance_shutter', 'cue_pro_shutter_beat_hold'],
      });
    }
    return { firstTime, flag: 'flag_pro_heard_wife' };
  }

  recordPrologueAccepted() {
    this.ensurePrologueActive();
    const qId = 'q_pro_when_moss_lay_sleeping';
    const firstTime = !this.state.flags.flag_pro_accepted;
    this.setFlag('flag_pro_accepted', true);
    if (!this.state.flags.flag_pro_satchel_found && !this.state.flags.flag_prologue_done) {
      this.state.quests[qId] = {
        status: 'active',
        stepIndex: 1,
        stepId: 'pro_step_2_satchel',
        legacyAlias: 'prologue_main',
      };
      this.save();
    }
    if (firstTime) {
      this.emitCue('cue_pro_open_gate');
      this.recordEvent('prologue:accepted', {
        questId: qId,
        stepId: this.state.quests[qId]?.stepId,
        gateOpen: true,
        race: this.state.race,
      });
    }
    return { firstTime, quest: this.state.quests[qId] };
  }

  recordPrologueSatchelPickup(rpg = this.rpg) {
    if (rpg && !this.rpg) this.rpg = rpg;
    this.ensurePrologueActive();
    const qId = 'q_pro_when_moss_lay_sleeping';
    const firstTime = !this.state.flags.flag_pro_satchel_found;
    const res = this.claimRewardOnce('rw_pro_satchel', { items: [{ id: 'aulder_satchel', qty: 1 }] });
    this.setFlag('flag_pro_satchel_found', true);
    if (!this.state.flags.flag_pro_morveth_slain && !this.state.flags.flag_prologue_done) {
      this.state.quests[qId] = {
        status: 'active',
        stepIndex: 2,
        stepId: 'pro_step_3_morveth',
        legacyAlias: 'prologue_main',
      };
      this.save();
    }
    if (firstTime) {
      this.emitCue('cue_pro_satchel_pickup');
      this.emitCue('cue_pro_far_manyfold_rumble');
      this.recordEvent('prologue:satchel_pickup', {
        rewardId: 'rw_pro_satchel',
        itemId: 'aulder_satchel',
        claimed: res.claimed,
        duplicate: res.duplicate,
        count: this.rpg ? this.rpg.getCount('aulder_satchel') : (this.state.inventory.aulder_satchel || 0),
      });
    } else {
      this.recordEvent('prologue:satchel_repeat_blocked', {
        rewardId: 'rw_pro_satchel',
        itemId: 'aulder_satchel',
        duplicate: true,
        count: this.rpg ? this.rpg.getCount('aulder_satchel') : (this.state.inventory.aulder_satchel || 0),
      });
    }
    return { ...res, firstTime };
  }

  // Strictly separate from flag_first_reprieve_seen and flag_prologue_done so reload cannot skip Reprieve or pay twice.
  recordPrologueMorvethSlain() {
    this.ensurePrologueActive();
    const qId = 'q_pro_when_moss_lay_sleeping';
    const firstTime = !this.state.flags.flag_pro_morveth_slain;
    this.setFlag('flag_pro_morveth_slain', true);
    if (!this.state.flags.flag_prologue_done) {
      this.state.quests[qId] = {
        status: 'active',
        stepIndex: 2,
        stepId: 'pro_step_3_morveth_slain',
        legacyAlias: 'prologue_main',
      };
      this.save();
    }
    if (firstTime) {
      this.emitCue('cue_pro_pile_collapse');
      this.recordEvent('prologue:morveth_slain', {
        flag: 'flag_pro_morveth_slain',
        flag_first_reprieve_seen: !!this.state.flags.flag_first_reprieve_seen,
        flag_prologue_done: !!this.state.flags.flag_prologue_done,
      });
    }
    return { firstTime };
  }

  recordFirstReprieveLine(index, line) {
    const ALLOWED = ['There you are...', "Not yet. I'm not ready to keep you..."];
    if (index < 0 || index >= ALLOWED.length || line !== ALLOWED[index]) {
      throw new Error('Reprieve policy violation: unexpected line ' + index + ': ' + JSON.stringify(line));
    }
    if (index === 0) this.emitCue('cue_pro_first_reprieve');
    this.recordEvent('prologue:reprieve_line', {
      index,
      line,
      speakerUiLabel: 'Shadowed Figure',
      shadowedOnly: true,
      responseMenuForbidden: true,
    });
    return { index, line };
  }

  recordFirstReprieveComplete() {
    const firstTime = !this.state.flags.flag_first_reprieve_seen;
    this.setFlag('flag_first_reprieve_seen', true);
    if (firstTime) {
      this.emitCue('cue_pro_fade_to_road');
      this.recordEvent('prologue:reprieve_complete', {
        flag_first_reprieve_seen: true,
        flag_prologue_done: !!this.state.flags.flag_prologue_done,
      });
    }
    return { firstTime };
  }

  // True only when all required Prologue milestones AND First Reprieve confirmation are persisted.
  canCompletePrologue() {
    const f = this.state.flags || {};
    return !!(
      f.flag_pro_sword_granted &&
      f.flag_pro_accepted &&
      f.flag_pro_satchel_found &&
      f.flag_pro_morveth_slain &&
      f.flag_first_reprieve_seen
    );
  }

  // Committed once upon arrival / first control at Southern Road dawn (x -650, z 1580).
  recordPrologueComplete(rpg = this.rpg) {
    if (rpg && !this.rpg) this.rpg = rpg;
    const qId = 'q_pro_when_moss_lay_sleeping';
    const q = this.questMap.get(qId);
    const rewardId = q?.rewards?.rewardId || 'rw_pro_complete';
    const xp = q?.rewards?.xp ?? 100;
    const copper = q?.rewards?.copper ?? 25;
    const swordCount = this.rpg ? this.rpg.getCount('otis_sword') : (this.state.inventory.otis_sword || 0);
    const satchelCount = this.rpg ? this.rpg.getCount('aulder_satchel') : (this.state.inventory.aulder_satchel || 0);
    if (!this.state.flags.flag_prologue_done && !this.canCompletePrologue()) {
      this.recordEvent('prologue:complete_blocked_missing_milestones', {
        flag_pro_sword_granted: !!this.state.flags.flag_pro_sword_granted,
        flag_pro_accepted: !!this.state.flags.flag_pro_accepted,
        flag_pro_satchel_found: !!this.state.flags.flag_pro_satchel_found,
        flag_pro_morveth_slain: !!this.state.flags.flag_pro_morveth_slain,
        flag_first_reprieve_seen: !!this.state.flags.flag_first_reprieve_seen,
      });
      return { firstTime: false, blocked: true, reason: 'missing_milestones', reward: { claimed: false, duplicate: false, blocked: true }, swordCount, satchelCount };
    }
    const firstTime = !this.state.flags.flag_prologue_done;
    const rw = this.claimRewardOnce(rewardId, { xp, copper });
    this.setFlag('flag_first_reprieve_seen', true);
    this.setFlag('flag_prologue_done', true);
    this.state.quests[qId] = {
      status: 'completed',
      stepIndex: 3,
      stepId: 'done',
      legacyAlias: 'prologue_main',
    };
    this.save();
    this.recordEvent(firstTime ? 'prologue:dawn_complete' : 'prologue:dawn_reload_preserved', {
      questId: qId,
      rewardId,
      claimed: rw.claimed,
      duplicate: rw.duplicate,
      xp: rw.claimed ? xp : 0,
      copper: rw.claimed ? copper : 0,
      swordCount,
      satchelCount,
      spawn: { x: -650, z: 1580 },
    });
    return { firstTime, reward: rw, swordCount, satchelCount };
  }

  // Step 1: Prologue — Crook, Edren, Satchel, Morveth at Listening Edge, First Reprieve
  runPrologueCrook() {
    const q = this.questMap.get('q_pro_when_moss_lay_sleeping');
    if (!q) throw new Error('Missing q_pro_when_moss_lay_sleeping in pack');
    this.state.quests[q.id] = { status: 'active', stepIndex: 0, stepId: 'pro_step_1_edren' };
    const edrenRaceLine = this.getRaceLine(
      'Plain wool, no brass on your shoulders. Good. People with grants never walk down to the Crook.',
      "Star-marks on my porch... Twenty years back I'd have barred the door. Tonight, if you keep the Errant's oath, stay."
    );
    this.emitCue('cue_pro_glance_shutter');
    this.emitCue('cue_pro_shutter_beat_hold');
    this.claimRewardOnce('rw_pro_sword', { items: [{ id: 'otis_sword', qty: 1 }] });
    this.setFlag('flag_pro_sword_granted', true);
    this.setFlag('flag_pro_accepted', true);

    // Ruin House satchel — Lyra's fate left open!
    const satchelText = "An oilcloth satchel stamped with the Aulder oak mark. Inside: a comb missing three teeth and a folded linen ribbon. Proof enough to carry back to Edren—and reason for him to search Kirin Pass.";
    this.claimRewardOnce('rw_pro_satchel', { items: [{ id: 'aulder_satchel', qty: 1 }] });
    this.setFlag('flag_pro_satchel_found', true);

    // Morveth defeated at Listening Edge -> First Reprieve (strictly 2 locked lines, Shadowed Figure, no response menu)
    this.setFlag('flag_pro_morveth_slain', true);
    const reprieve = this.runFirstReprieve();
    this.state.quests[q.id] = { status: 'completed', stepIndex: 3, stepId: 'done' };
    const rw = this.claimRewardOnce(q.rewards.rewardId, { xp: q.rewards.xp, copper: q.rewards.copper });
    return { location: 'Listening Edge', edrenRaceLine, satchelText, reprieve, reward: rw };
  }

  runFirstReprieve() {
    this.emitCue('cue_pro_first_reprieve');
    this.setFlag('flag_first_reprieve_seen', true);
    this.setFlag('flag_prologue_done', true);
    return {
      speakerUiLabel: 'Shadowed Figure',
      shadowedOnly: true,
      responseMenu: null,
      lines: ['There you are...', "Not yet. I'm not ready to keep you..."],
    };
  }

  // ---------- Phase 4.3 Playable Southern Road Runtime API (Scenes 01-03) ----------
  _ensureTarethState() {
    if (!this.state.tarethState || typeof this.state.tarethState !== 'object') {
      this.state.tarethState = { position: 'unspawned', escortAccepted: false, pausedOnDeadQuestion: false };
    }
    return this.state.tarethState;
  }

  isSouthernRoadCompletedOrMigrated() {
    if (this.state.flags.flag_z1_tareth_saved || this.isQuestCompleted('q_z1_last_of_the_ward')) return true;
    try {
      const raw = this._lsGet('sh_road_stops_v1');
      if (raw) {
        const rs = JSON.parse(raw);
        if (rs && (rs.mabry === 'done' || rs.chainAwarded)) return true;
      }
    } catch {}
    return false;
  }

  isFreshMintGated(roadStopsState = null) {
    if (this.isSouthernRoadCompletedOrMigrated()) return false;
    const rs = roadStopsState || (() => {
      try { const raw = this._lsGet('sh_road_stops_v1'); return raw ? JSON.parse(raw) : null; } catch { return null; }
    })();
    if (rs) {
      if (rs.mabry && rs.mabry !== 'new') return false;
      if (rs.chainAwarded) return false;
      if (Array.isArray(rs.fen) && rs.fen.some(Boolean)) return false;
    }
    return true;
  }

  ensureLastOfTheWardActive() {
    if (this.isSouthernRoadCompletedOrMigrated()) return this.getQuestState('q_z1_last_of_the_ward');
    const qid = 'q_z1_last_of_the_ward';
    if (!this.state.quests[qid]) {
      this.state.quests[qid] = { status: 'active', stepIndex: 0, stepId: 'step_1_hounds' };
    }
    this.state.flags.flag_z1_tareth_arrived = true;
    const ts = this._ensureTarethState();
    if (ts.position === 'unspawned') ts.position = 'sprinting';
    if (typeof ts.checkpointZ !== 'number') ts.checkpointZ = 1580;
    this.save();
    return this.state.quests[qid];
  }

  recordTarethHoundsSlain({ lateRecovery = false } = {}) {
    if (this.isSouthernRoadCompletedOrMigrated()) {
      return { ok: true, veteran: true, alreadySaved: true };
    }
    this.ensureLastOfTheWardActive();
    this.state.flags.flag_z1_tareth_hounds_slain = true;
    const ts = this._ensureTarethState();
    if (!ts.escortAccepted) {
      ts.position = 'beside_player';
      ts.checkpointZ = 1580;
    }
    this.save();
    this.recordEvent('z1:tareth_hounds_slain', { lateRecovery });
    return { ok: true, veteran: false, lateRecovery };
  }

  recordSixWardensLogged() {
    const names = ['Serael Vey', 'Bramor Kest', 'Ilyra Dorn', 'Maldric Rook', 'Torvath Senn', 'Commander Vaelor Ord'];
    if (!this.state.journal) this.state.journal = { sixWardens: [], sixShields: [] };
    this.state.journal.sixWardens = names.slice();
    this.state.flags.flag_z1_six_wardens_logged = true;
    this.save();
    this.recordEvent('z1:six_wardens_logged', { count: names.length, uncleLast: names[names.length - 1] === 'Commander Vaelor Ord' });
    return names;
  }

  saveDialogueCursor(cursor) {
    this.state.activeDialogueCursor = cursor ? { ...cursor } : null;
    const ts = this._ensureTarethState();
    if (cursor && cursor.heldNode === 'z1_01_why_stand') ts.pausedOnDeadQuestion = true;
    this.save();
    if (this.bus && typeof this.bus.emit === 'function') {
      try { this.bus.emit('southernRoad:dialogueCursor', { cursor: this.state.activeDialogueCursor, action: cursor ? 'saved' : 'cleared' }); } catch {}
    }
    return this.state.activeDialogueCursor;
  }

  clearDialogueCursor() {
    return this.saveDialogueCursor(null);
  }

  recordTarethEscortAccepted() {
    if (this.isSouthernRoadCompletedOrMigrated()) return { ok: true, alreadySaved: true };
    const qid = 'q_z1_last_of_the_ward';
    this.ensureLastOfTheWardActive();
    const ts = this._ensureTarethState();
    ts.escortAccepted = true;
    ts.pausedOnDeadQuestion = false;
    ts.position = 'escorting';
    ts.escortRefZ = 1560;
    if (typeof ts.checkpointZ !== 'number' || ts.checkpointZ > 1560) ts.checkpointZ = 1560;
    this.state.flags.flag_z1_tareth_escort_active = true;
    this.state.activeDialogueCursor = null;
    this.state.quests[qid] = { status: 'active', stepIndex: 1, stepId: 'step_2_escort' };
    this.save();
    this.emitCue('cue_z1_tareth_escort_walk', { scene: 'sc_z1_01_tareth_collision', nodeId: 'z1_01_escort_start', actorId: 'tareth_hald', refZ: 1560 });
    this.recordEvent('z1:tareth_escort_accepted', { refZ: 1560 });
    return { ok: true, refZ: 1560 };
  }

  recordEscortSatchelRemark() {
    const ts = this._ensureTarethState();
    if (ts.satchelRemarkDone) return { ok: true, alreadyDone: true };
    ts.satchelRemarkDone = true;
    if (!this.state.flags.flag_z1_tareth_clocked_return) {
      this.state.activeDialogueCursor = { scene: 'sc_z1_02_tareth_escort', heldNode: 'z1_02_whole', reason: 'await_fell_cur_and_60m' };
    }
    this.save();
    this.recordEvent('z1:escort_satchel_remark', { line: "Wait—that oak mark on your belt. That's Edren Aulder's satchel. From the Crook." });
    return { ok: true, alreadyDone: false };
  }

  recordFellCurAmbushStarted() {
    const ts = this._ensureTarethState();
    this.inCombat = true;
    this.activeEncounterId = 'enc_z1_fell_cur';
    ts.fellCurStarted = true;
    ts.checkpointZ = 1508;
    if (!this.state.flags.flag_z1_tareth_clocked_return) {
      this.state.activeDialogueCursor = { scene: 'sc_z1_02_tareth_escort', heldNode: 'z1_02_whole', reason: 'combat_hold_z1505' };
    }
    this.save();
    this.recordEvent('z1:fell_cur_ambush_started', { z: 1505, checkpointZ: 1508 });
    return { ok: true };
  }

  recordFellCurDefeated() {
    const ts = this._ensureTarethState();
    this.inCombat = false;
    this.activeEncounterId = null;
    ts.fellCurDefeated = true;
    this.state.flags.flag_z1_fell_cur_defeated = true;
    if (typeof ts.checkpointZ !== 'number' || ts.checkpointZ > 1505) ts.checkpointZ = 1505;
    this.save();
    this.recordEvent('z1:fell_cur_defeated', { checkpointZ: ts.checkpointZ });
    return { ok: true };
  }

  tryResumeWholeLine(distFromRef) {
    const ts = this._ensureTarethState();
    if (this.state.flags.flag_z1_tareth_clocked_return) return { fired: false, reason: 'already_played' };
    if (this.inCombat || !ts.fellCurDefeated) return { fired: false, reason: 'combat_hold' };
    if (distFromRef < 60) return { fired: false, reason: 'under_60m' };
    const resumedCursor = this.state.activeDialogueCursor ? { ...this.state.activeDialogueCursor } : null;
    this.state.activeDialogueCursor = null;
    this.state.flags.flag_z1_tareth_clocked_return = true;
    this.save();
    if (this.bus && typeof this.bus.emit === 'function') {
      try { this.bus.emit('southernRoad:dialogueCursor', { cursor: resumedCursor, action: 'resumed' }); } catch {}
    }
    const line = "You went down to the bone-pile and walked back breathing? Nobody comes out of Far Manyfold whole.";
    this.recordEvent('z1:escort_whole_resumed', { distFromRef: Math.round(distFromRef * 10) / 10, resumedCursor, line });
    return { fired: true, resumedCursor, line };
  }

  recordTarethDeliveredToMerren(rpg = this.rpg) {
    if (rpg) this.rpg = rpg;
    const qid = 'q_z1_last_of_the_ward';
    const q = this.questMap.get(qid);
    const alreadySaved = !!this.state.flags.flag_z1_tareth_saved && this.isQuestCompleted(qid);
    const ts = this._ensureTarethState();
    ts.position = 'watch_post';
    ts.escortAccepted = true;
    ts.checkpointZ = 1456;
    this.state.flags.flag_z1_tareth_saved = true;
    this.state.flags.flag_z1_tareth_escort_active = false;
    this.state.activeDialogueCursor = null;
    this.state.quests[qid] = { status: 'completed', stepIndex: 2, stepId: 'done' };
    const rewardDef = q?.rewards || {
      rewardId: 'rw_q_z1_last_of_the_ward',
      xp: 65,
      copper: 35,
      items: [],
      standing: [{ faction: 'orlain_vigil', delta: 50 }],
    };
    const rw = this.claimRewardOnce(rewardDef.rewardId, rewardDef);
    this.save();
    this.recordEvent('z1:tareth_delivered_merren', { alreadySaved, rewardClaimed: rw.claimed, duplicate: rw.duplicate });
    return { ok: true, alreadySaved, reward: rw };
  }

  recordFiveSprigsAccepted() {
    const qid = 'q_z1_five_sprigs';
    if (!this.isQuestCompleted(qid)) {
      this.state.quests[qid] = { status: 'active', stepIndex: 0, stepId: 'step_1_mint' };
      this.save();
    }
    this.recordEvent('z1:five_sprigs_accepted', {});
    return this.state.quests[qid];
  }

  recordFiveSprigsTurnIn(rpg = this.rpg) {
    if (rpg) this.rpg = rpg;
    const qid = 'q_z1_five_sprigs';
    const q = this.questMap.get(qid);
    this.state.flags.flag_z1_chain_received = true;
    this.state.quests[qid] = { status: 'completed', stepIndex: 1, stepId: 'done' };
    const rewardDef = q?.rewards || {
      rewardId: 'rw_q_z1_five_sprigs',
      xp: 80,
      copper: 40,
      items: [
        { id: 'shoulders', qty: 1 },
        { id: 'sixfold_ward_chain', qty: 1, rewardId: 'rw_sixfold_ward_chain_once' },
      ],
      standing: [{ faction: 'orlain_vigil', delta: 50 }],
    };
    // Claim once via questEngine + rpg without duplicating shoulders or sixfold_ward_chain
    const itemsToGrant = [];
    for (const it of (rewardDef.items || [])) {
      const id = typeof it === 'string' ? it : it.id;
      if (id === 'sixfold_ward_chain') {
        if (!this.state.rewardClaims.rw_sixfold_ward_chain_once && !(this.rpg?.owns?.('sixfold_ward_chain'))) {
          itemsToGrant.push({ id: 'sixfold_ward_chain', qty: 1 });
        }
      } else if (id === 'shoulders') {
        if (!(this.rpg?.owns?.('shoulders'))) itemsToGrant.push({ id: 'shoulders', qty: 1 });
      } else {
        itemsToGrant.push(it);
      }
    }
    const rw = this.claimRewardOnce(rewardDef.rewardId, {
      xp: rewardDef.xp || 80,
      copper: rewardDef.copper || 40,
      items: itemsToGrant,
      standing: rewardDef.standing || [{ faction: 'orlain_vigil', delta: 50 }],
    });
    if (!this.state.rewardClaims.rw_sixfold_ward_chain_once) {
      this.state.rewardClaims.rw_sixfold_ward_chain_once = { at: Date.now(), xp: 0, copper: 0, items: [{ id: 'sixfold_ward_chain', qty: 1 }] };
    }
    this.state.inventory.sixfold_ward_chain = 1;
    // Equip shoulders if rpg has giveGear and slot is empty
    if (rw.claimed && this.rpg && typeof this.rpg.equip === 'function' && !this.rpg.getSnapshot?.().equipment?.shoulders && this.rpg.owns?.('shoulders')) {
      try { this.rpg.equip('shoulders'); } catch {}
    }
    this.save();
    this.recordEvent('z1:five_sprigs_turnin', { rewardClaimed: rw.claimed, duplicate: rw.duplicate, chainCount: this.rpg ? this.rpg.getCount('sixfold_ward_chain') : this.state.inventory.sixfold_ward_chain });
    return { ok: true, reward: rw };
  }

  recordTarethWentWest() {
    const ts = this._ensureTarethState();
    ts.position = 'went_west';
    this.state.flags.flag_z1_tareth_went_west = true;
    this.save();
    this.recordEvent('z1:tareth_went_west', {});
    return { ok: true };
  }

  // Reload spawn guard for Phase 4.3 Southern Road: leaving the initial arrival state must never
  // fall through to Dunwold (-650, 1180) or replay the Prologue.
  getSouthernRoadReloadSpawn() {
    const f = this.state.flags || {};
    if (!f.flag_prologue_done || f.flag_z1_dunwold_entered) return null;
    // If player has already moved on past Tovin Rill (rusk === 'done'), let normal open-world spawn apply
    try {
      const raw = this._lsGet('sh_road_stops_v1');
      if (raw) {
        const rs = JSON.parse(raw);
        if (rs && rs.rusk === 'done') return null;
      }
    } catch {}
    const ts = this._ensureTarethState();
    if (!f.flag_z1_tareth_saved) {
      if (f.flag_z1_tareth_escort_active || ts.escortAccepted) {
        const cz = typeof ts.checkpointZ === 'number' ? Math.max(1456, Math.min(1580, ts.checkpointZ)) : 1560;
        return { x: -650, z: cz, reason: 'escort_checkpoint', dawn: true };
      }
      return { x: -650, z: 1580, reason: f.flag_z1_tareth_hounds_slain ? 'post_hounds_recovery' : 'dawn_continuity', dawn: true };
    }
    return { x: -650, z: 1456, reason: f.flag_z1_tareth_went_west ? 'post_watchpost' : 'watchpost_continuity', dawn: false };
  }

  // Step 2: Zone 1 Opening — Tareth Arrival, Hounds, Ring-Turn Pause, Escort Accept, Fell Cur Combat-Hold & Reconnect Resume
  runTarethArrivalAndEscort({ simulateReconnectDuringAmbush = true, pauseOnDeadQuestionAndReconnect = false } = {}) {
    const q = this.questMap.get('q_z1_last_of_the_ward');
    this.state.quests[q.id] = { status: 'active', stepIndex: 0, stepId: 'step_1_hounds' };
    this.setFlag('flag_z1_tareth_hounds_slain', true);
    this.state.tarethState = { position: 'beside_player', escortAccepted: false, pausedOnDeadQuestion: false };
    this.save();
    const tarethRaceLine = this.getRaceLine(
      'Good iron in your hand, too. Looks like old Orlain watch-steel.',
      "An Eryndor stepping in for an Orlain runner... I'll remember that when Bellorn forgets its manners."
    );
    const sixNames = ['Serael Vey', 'Bramor Kest', 'Ilyra Dorn', 'Maldric Rook', 'Torvath Senn', 'Commander Vaelor Ord'];
    this.emitCue('cue_z1_turn_rings_pause');
    this.state.journal.sixWardens = sixNames;
    this.setFlag('flag_z1_six_wardens_logged', true);

    let tarethStayedBesideAfterReconnect = true;
    if (pauseOnDeadQuestionAndReconnect) {
      this.state.tarethState.pausedOnDeadQuestion = true;
      this.state.activeDialogueCursor = { scene: 'sc_z1_01_tareth_collision', heldNode: 'z1_01_why_stand', reason: 'paused_on_dead_question' };
      this.save();
      this.load(this.state.race);
      tarethStayedBesideAfterReconnect = this.state.tarethState.position === 'beside_player' && !this.state.tarethState.escortAccepted && !this.state.flags.flag_z1_tareth_escort_active;
    }

    let walkStartedBeforeAccept = !!this.state.flags.flag_z1_tareth_escort_active;
    this.state.tarethState.escortAccepted = true;
    this.state.tarethState.position = 'escorting';
    this.setFlag('flag_z1_tareth_escort_active', true);
    this.emitCue('cue_z1_tareth_escort_walk');

    // Escort at 40m: Line 1 finishes cleanly
    const line1 = "Wait—that oak mark on your belt. That's Edren Aulder's satchel. From the Crook.";
    // At Z 1505 (55m): Fell Cur ambush starts -> holds Line 2 until combat ends!
    this.inCombat = true;
    this.activeEncounterId = 'enc_z1_fell_cur';
    this.state.activeDialogueCursor = { scene: 'sc_z1_02_tareth_escort', heldNode: 'z1_02_whole', reason: 'combat_hold_z1505' };
    this.save();

    const line2DuringCombat = this.inCombat ? null : "You went down to the bone-pile and walked back breathing? Nobody comes out of Far Manyfold whole.";

    // Optional reconnect simulation mid-escort
    if (simulateReconnectDuringAmbush) {
      this.load(this.state.race);
    }
    const resumedCursor = this.state.activeDialogueCursor;

    // Combat ends -> Line 2 plays
    this.inCombat = false;
    this.activeEncounterId = null;
    const line2AfterCombat = "You went down to the bone-pile and walked back breathing? Nobody comes out of Far Manyfold whole.";
    this.state.activeDialogueCursor = null;
    this.setFlag('flag_z1_tareth_clocked_return', true);
    this.setFlag('flag_z1_tareth_saved', true);
    this.setFlag('flag_z1_tareth_escort_active', false);

    this.state.quests[q.id] = { status: 'completed', stepIndex: 2, stepId: 'done' };
    const rw = this.claimRewardOnce(q.rewards.rewardId, q.rewards);
    return {
      tarethRaceLine,
      uncleLast: sixNames[sixNames.length - 1] === 'Commander Vaelor Ord',
      walkStartedBeforeAccept,
      tarethStayedBesideAfterReconnect,
      line1,
      line2DuringCombat,
      resumedCursor,
      line2AfterCombat,
      reward: rw,
    };
  }

  // Step 3: Merren Sedge — 5 Widow's Mint (Tareth sole patient; chain given ONCE)
  runMerrenFiveSprigs() {
    const q = this.questMap.get('q_z1_five_sprigs');
    this.state.quests[q.id] = { status: 'active', stepIndex: 0, stepId: 'step_1_mint' };
    this.setFlag('flag_z1_chain_received', true);
    this.setFlag('flag_z1_tareth_went_west', true);
    this.state.quests[q.id] = { status: 'completed', stepIndex: 1, stepId: 'done' };
    const rw = this.claimRewardOnce(q.rewards.rewardId, q.rewards);
    return { patient: 'Tareth Hald', chainCount: this.state.inventory.sixfold_ward_chain, reward: rw };
  }

  // Step 4: Tovin Rill — Pull lead Vereu wire taut in mud (discovery) + optional 3 spools for discount
  runTovinWireDiscovery({ collectOptionalSpools = true } = {}) {
    const q = this.questMap.get('q_z1_four_turns_of_wire');
    this.state.quests[q.id] = { status: 'active', stepIndex: 0, stepId: 'step_1_spools' };
    const tovinRaceLine = this.getRaceLine(
      'No Brazen brass on your collar—good. Plain folk pay fair weight.',
      'Aeloryn stars south of the trestle. My copper spends the same if steel stays off my cart.'
    );
    this.setFlag('flag_z1_wire_track_found', true);
    if (collectOptionalSpools) this.setFlag('flag_z1_tovin_discount', true);
    this.state.quests[q.id] = { status: 'completed', stepIndex: 1, stepId: 'done' };
    const rw = this.claimRewardOnce(q.rewards.rewardId, q.rewards);
    return { tovinRaceLine, trackDiscovered: !!this.state.flags.flag_z1_wire_track_found, discountUnlocked: !!this.state.flags.flag_z1_tovin_discount, reward: rw };
  }

  // Step 5: Bellorn / Dessa Orrel — Chain & satchel delivered ONCE
  runDessaSixWentDown() {
    const q = this.questMap.get('q_z1_six_went_down');
    if (this.state.inventory.sixfold_ward_chain !== 1 || this.state.inventory.aulder_satchel !== 1) {
      throw new Error('Missing required evidence (sixfold_ward_chain or aulder_satchel) at Dessa');
    }
    const dessaRaceLine = this.getRaceLine(
      "Half this town shares blood with the Six—Linn Ord, Osgar Senn, Ral Kest, Hessa Dorn, Garran Rook.",
      "You carried an Orlain oath-chain and a human farmer's satchel all the way to my stall. You've earned a place on Bellorn's Roll."
    );
    this.setFlag('flag_z1_chain_delivered', true);
    this.setFlag('flag_z1_satchel_delivered', true);
    this.setFlag('flag_faction_orlain_vigil_intro', true);
    this.state.quests[q.id] = { status: 'completed', stepIndex: 1, stepId: 'done' };
    const rw = this.claimRewardOnce(q.rewards.rewardId, q.rewards);
    return { dessaRaceLine, dunwoldUnlocked: this.getFlag('flag_z1_dunwold_unlocked'), reward: rw };
  }

  // ---------- Phase 4.5 Granular Runtime Methods (Southern Orlain) ----------
  ensureDunwoldQuest() {
    if (!this.getFlag('flag_z1_dunwold_unlocked')) return null;
    if (!this.state.quests['q_z1_dunwold_deep']) {
      this.state.quests['q_z1_dunwold_deep'] = {
        status: 'active',
        stepIndex: 0,
        braziersLit: [],
        orvenDefeated: false,
        dragMarksInspected: false,
      };
      this.save();
    }
    return this.state.quests['q_z1_dunwold_deep'];
  }

  recordDunwoldBrazierLit(chamberIdx) {
    const idx = Number(chamberIdx);
    if (!Number.isInteger(idx) || idx < 0 || idx >= 3) return null;
    const q = this.ensureDunwoldQuest();
    if (!q) return null;
    if (!Array.isArray(q.braziersLit)) q.braziersLit = [];
    if (!q.braziersLit.includes(idx)) {
      q.braziersLit.push(idx);
      q.braziersLit.sort((a, b) => a - b);
      this.save();
    }
    return { braziersLit: q.braziersLit.slice(), count: q.braziersLit.length };
  }

  recordOrvenDefeated() {
    const q = this.ensureDunwoldQuest();
    if (!q) return null;
    if (!q.orvenDefeated) {
      q.orvenDefeated = true;
      this.save();
    }
    return { orvenDefeated: true };
  }

  completeDunwoldDragMarks() {
    if (!this.getFlag('flag_z1_dunwold_unlocked')) {
      return { completed: false, reason: 'prereq_missing' };
    }
    if (this.state.flags.flag_cav1_dunwold_clue && this.state.quests['q_z1_dunwold_deep']?.status === 'completed') {
      return { completed: true, alreadyCompleted: true, reward: { granted: false, reason: 'duplicate_blocked' } };
    }
    const qDef = this.questMap.get('q_z1_dunwold_deep');
    this.setFlag('flag_cav1_dunwold_clue', true);
    this.state.quests['q_z1_dunwold_deep'] = {
      status: 'completed',
      stepIndex: 1,
      braziersLit: [0, 1, 2],
      orvenDefeated: true,
      dragMarksInspected: true,
    };
    const rw = this.claimRewardOnce(qDef.rewards.rewardId, qDef.rewards);
    this.emitCue('cue_cav1_drag_marks_reveal', {
      scene: 'sc_z1_06_dunwold_orven',
      nodeId: 'z1_06_drag_marks',
      targetId: 'dunwold_vaulgor_drag_marks',
      x: -1721.04,
      z: 2416.0,
    });
    if (!this.state.quests['q_z1_whistle_across_the_mere']) {
      this.state.quests['q_z1_whistle_across_the_mere'] = {
        status: 'active',
        stepIndex: 0,
        cairnRead: false,
        vossDefeated: false,
      };
    }
    if (typeof this.advanceNelyraQuietBeats === 'function') this.advanceNelyraQuietBeats();
    this.save();
    return { completed: true, alreadyCompleted: false, reward: rw };
  }

  completeIthvalCairn() {
    if (!this.state.flags.flag_cav1_dunwold_clue || !this.state.flags.flag_z1_chain_delivered) {
      return { completed: false, reason: 'prereq_missing' };
    }
    if (this.state.flags.flag_z1_ithval_cairn_read) {
      return { completed: true, alreadyCompleted: true, reward: { granted: false, reason: 'duplicate_blocked' } };
    }
    this.setFlag('flag_z1_ithval_cairn_read', true);
    const prev = this.state.quests['q_z1_whistle_across_the_mere'] || { status: 'active', stepIndex: 0 };
    this.state.quests['q_z1_whistle_across_the_mere'] = Object.assign({}, prev, {
      status: prev.status === 'completed' ? 'completed' : 'active',
      stepIndex: Math.max(prev.stepIndex || 0, 1),
      cairnRead: true,
    });
    const rw = this.claimRewardOnce('rw_q_z1_pine', { xp: 195, copper: 200, items: [], standing: [] });
    this.emitCue('cue_z1_cairn_tracks_inspect', {
      scene: 'sc_z1_07_ithval_voss',
      nodeId: 'z1_07_cairn',
      targetId: 'ithval_cairn',
      x: -980.0,
      z: 960.0,
    });
    this.save();
    return { completed: true, alreadyCompleted: false, reward: rw };
  }

  // Phase 4.5 stop boundary: credits Hadran Voss defeat & shatters Bidding Iron without advancing Phase 4.6 (Tareth rescue / six shields)
  completeVossDefeatP45() {
    if (!this.state.flags.flag_cav1_dunwold_clue || !this.state.flags.flag_z1_chain_delivered) {
      return { completed: false, reason: 'prereq_missing' };
    }
    if (this.state.flags.flag_z1_voss_defeated) {
      return { completed: true, alreadyCompleted: true, reward: { granted: false, reason: 'duplicate_blocked' } };
    }
    this.setFlag('flag_z1_voss_defeated', true);
    const prev = this.state.quests['q_z1_whistle_across_the_mere'] || { status: 'active', stepIndex: 1 };
    this.state.quests['q_z1_whistle_across_the_mere'] = Object.assign({}, prev, {
      status: 'active', // Held open at Phase 4.5 boundary for Phase 4.6 Tareth rescue & six shields
      stepIndex: 1,
      cairnRead: Boolean(prev.cairnRead || this.state.flags.flag_z1_ithval_cairn_read),
      vossDefeated: true,
      phase45Complete: true,
    });
    // Single-chain invariant: never award a second sixfold_ward_chain
    const rw = this.claimRewardOnce('rw_q_z1_grist', {
      xp: 345,
      copper: 500,
      items: [],
      standing: [
        { faction: 'orlain_vigil', delta: 150 },
        { faction: 'dominion', delta: 100 },
      ],
    });
    if (typeof this.advanceNelyraQuietBeats === 'function') this.advanceNelyraQuietBeats();
    this.save();
    return { completed: true, alreadyCompleted: false, reward: rw, phaseStop: '4.5' };
  }

  // ---------- Phase 4.6 Granular Runtime Methods (The Six) ----------
  recordTarethFreed() {
    if (!this.state.flags.flag_z1_voss_defeated) {
      return { ok: false, reason: 'voss_not_defeated' };
    }
    const first = !this.state.flags.flag_z1_tareth_freed;
    this.setFlag('flag_z1_tareth_freed', true);
    const prev = this.state.quests['q_z1_whistle_across_the_mere'] || { status: 'active', stepIndex: 1 };
    this.state.quests['q_z1_whistle_across_the_mere'] = Object.assign({}, prev, {
      status: prev.status === 'completed' ? 'completed' : 'active',
      stepIndex: Math.max(prev.stepIndex || 1, 1),
      cairnRead: true,
      vossDefeated: true,
      tarethFreed: true,
    });
    // Single-chain invariant: never award a second sixfold_ward_chain
    if (this.state.inventory.sixfold_ward_chain > 1) this.state.inventory.sixfold_ward_chain = 1;
    if (first) {
      this.emitCue('cue_z1_six_shields_reveal', {
        scene: 'sc_z1_07_tareth_rescue',
        nodeId: 'z1_07_tareth_freed',
        x: -980.0,
        z: 952.55,
        yaw: Math.PI,
      });
      this.emitCue('cue_z1_tareth_stand_shields', {
        scene: 'sc_z1_07_tareth_rescue',
        nodeId: 'z1_07_tareth_freed',
        x: -980.0,
        z: 952.55,
      });
    }
    this.save();
    return { ok: true, first, freed: true, chainCount: this.state.inventory.sixfold_ward_chain || 0 };
  }

  recordTarethOath() {
    if (!this.state.flags.flag_z1_tareth_freed) {
      return { ok: false, reason: 'tareth_not_freed' };
    }
    const first = !this.state.flags.flag_z1_tareth_sworn_chronicler;
    this.setFlag('flag_z1_tareth_sworn_chronicler', true);
    const prev = this.state.quests['q_z1_whistle_across_the_mere'] || { status: 'active', stepIndex: 1 };
    this.state.quests['q_z1_whistle_across_the_mere'] = Object.assign({}, prev, {
      status: prev.status === 'completed' ? 'completed' : 'active',
      stepIndex: Math.max(prev.stepIndex || 1, 2),
      tarethFreed: true,
      oathSworn: true,
    });
    this.save();
    return { ok: true, first, oathSworn: true };
  }

  recordSixShieldsInspected() {
    if (!this.state.flags.flag_z1_tareth_freed) {
      return { ok: false, reason: 'tareth_not_freed' };
    }
    const SIX_NAMES = [
      'Commander Vaelor Ord',
      'Serael Vey',
      'Bramor Kest',
      'Ilyra Dorn',
      'Maldric Rook',
      'Torvath Senn',
    ];
    const first = !this.state.flags.flag_z1_six_shields_inspected;
    this.setFlag('flag_z1_six_shields_inspected', true);
    if (!this.state.journal || typeof this.state.journal !== 'object') this.state.journal = {};
    this.state.journal.sixShields = SIX_NAMES.slice();
    const prev = this.state.quests['q_z1_whistle_across_the_mere'] || { status: 'active', stepIndex: 1 };
    this.state.quests['q_z1_whistle_across_the_mere'] = Object.assign({}, prev, {
      shieldsInspected: true,
    });
    if (first) {
      this.emitCue('cue_z1_journal_six_shields', {
        scene: 'sc_z1_07_shields_inspect',
        targetId: 'six_split_shields',
        names: SIX_NAMES.slice(),
        x: -980.0,
        z: 952.55,
      });
    }
    this.save();
    return { ok: true, first, inspected: true, names: SIX_NAMES.slice() };
  }

  recordBellornChapelTheft() {
    if (
      !this.state.flags.flag_z1_voss_defeated ||
      !this.state.flags.flag_z1_tareth_freed ||
      !this.state.flags.flag_z1_tareth_sworn_chronicler
    ) {
      return { ok: false, reason: 'ithval_rescue_incomplete' };
    }
    const first = !this.state.flags.flag_z1_chapel_theft_seen;
    this.setFlag('flag_z1_chapel_theft_seen', true);
    this.setFlag('flag_z1_nelyra_sister_stolen', true);
    const prev = this.state.quests['q_z1_whistle_across_the_mere'] || {};
    this.state.quests['q_z1_whistle_across_the_mere'] = Object.assign({}, prev, {
      status: 'completed',
      stepIndex: 3,
      stepId: 'done',
      cairnRead: true,
      vossDefeated: true,
      tarethFreed: true,
      oathSworn: true,
      shieldsInspected: Boolean(this.state.flags.flag_z1_six_shields_inspected),
    });
    if (!this.state.quests['q_z1_beyond_last_acre']) {
      this.state.quests['q_z1_beyond_last_acre'] = { status: 'active', stepIndex: 0, stepId: 'step_1_marrow' };
    }
    // Never pay rw_q_z1_pine or rw_q_z1_grist again (already claimed in Phase 4.5).
    this.save();
    return { ok: true, first, chapelTheftSeen: true, nelyraSisterStolen: true };
  }

  completePartingStone(rpg = null) {
    if (rpg) this.rpg = rpg;
    if (!this.state.flags.flag_z1_chapel_theft_seen) {
      return { completed: false, reason: 'chapel_report_missing' };
    }
    if (this.state.flags.flag_z1_last_acre_read && this.state.quests['q_z1_beyond_last_acre']?.status === 'completed') {
      return { completed: true, alreadyCompleted: true, reward: { claimed: false, duplicate: true, rewardId: 'rw_q_z1_marrow' } };
    }
    const qDef = this.questMap.get('q_z1_beyond_last_acre');
    this.setFlag('flag_z1_last_acre_read', true);
    this.state.quests['q_z1_beyond_last_acre'] = { status: 'completed', stepIndex: 1, stepId: 'done' };
    const rw = this.claimRewardOnce(qDef.rewards.rewardId, qDef.rewards);
    if (!this.state.quests['q_z1_letter_in_the_rain']) {
      this.state.quests['q_z1_letter_in_the_rain'] = { status: 'active', stepIndex: 0, stepId: 'step_1_letter' };
    }
    this.emitCue('cue_z1_parting_stone_cloth', {
      scene: 'sc_z1_09_last_acre_letter',
      nodeId: 'z1_09_marrow',
      targetId: 'parting_stone',
      x: -460.0,
      z: 680.0,
    });
    this.save();
    return { completed: true, alreadyCompleted: false, reward: rw, xp: this.state.xp, copper: this.state.copper };
  }

  recordWatchDispatchRead(race = null) {
    if (race) this.syncRace(race);
    if (!this.state.flags.flag_z1_last_acre_read) {
      return { ok: false, reason: 'parting_stone_missing' };
    }
    const first = !this.state.flags.flag_z1_dispatch_read;
    this.setFlag('flag_z1_dispatch_read', true);
    const prev = this.state.quests['q_z1_letter_in_the_rain'];
    if (!prev || prev.status !== 'completed') {
      this.state.quests['q_z1_letter_in_the_rain'] = Object.assign(
        { status: 'active', stepIndex: 0, stepId: 'step_1_letter' },
        prev || {},
        { dispatchRead: true }
      );
    }
    if (first) {
      this.emitCue('cue_z1_foldway_activate', {
        scene: 'sc_z1_09_last_acre_letter',
        nodeId: 'z1_09_letter',
        dispatchX: -419.4,
        dispatchZ: 699.3,
        portalX: -405.8,
        portalZ: 705.8,
        arrivalX: 364.0,
        arrivalZ: 1080.0,
      });
    }
    this.save();
    return { ok: true, first, dispatchRead: true, race: this.state.race };
  }

  recordLongTrestleArrival(arrivalMode = 'on_foot') {
    const mode = arrivalMode === 'foldway' ? 'foldway' : 'on_foot';
    if (!this.state.flags.flag_z2_arrival_mode || !this.state.flags.flag_z2_handoff_open) {
      this.setFlag('flag_z2_arrival_mode', mode);
    }
    return { arrivalMode: this.state.flags.flag_z2_arrival_mode };
  }

  _finalizeLongTrestleHandoff(rpg = null) {
    if (rpg) this.rpg = rpg;
    if (!this.state.flags.flag_z2_kivo_met || !this.state.flags.flag_z2_hester_met) {
      return { finalized: false, reason: 'both_actors_required' };
    }
    if (this.state.flags.flag_z2_handoff_open && this.state.quests['q_z1_letter_in_the_rain']?.status === 'completed') {
      return {
        finalized: true,
        alreadyFinalized: true,
        reward: { claimed: false, duplicate: true, rewardId: 'rw_q_z1_causeway' },
        z1Complete: this.getFlag('flag_z1_complete'),
        phaseStop: '4.6',
      };
    }
    const qDef = this.questMap.get('q_z1_letter_in_the_rain');
    if (!this.state.flags.flag_z2_arrival_mode) {
      this.state.flags.flag_z2_arrival_mode = 'on_foot';
    }
    this.setFlag('flag_z2_handoff_open', true);
    this.state.quests['q_z1_letter_in_the_rain'] = {
      status: 'completed',
      stepIndex: 1,
      stepId: 'done',
      dispatchRead: true,
      arrivalMode: this.state.flags.flag_z2_arrival_mode,
      kivoMet: true,
      hesterMet: true,
    };
    const rw = this.claimRewardOnce(qDef.rewards.rewardId, qDef.rewards);
    // STOP BOUNDARY: strictly do NOT start q_z2_drowned_truce or any Phase 4.7 / Zone 2 quest!
    this.emitCue('cue_z2_long_trestle_handoff_complete', {
      scene: 'sc_z1_09_long_trestle',
      arrivalMode: this.state.flags.flag_z2_arrival_mode,
      x: 375.5,
      z: 1080.0,
    });
    this.save();
    return {
      finalized: true,
      alreadyFinalized: false,
      reward: rw,
      z1Complete: this.getFlag('flag_z1_complete'),
      xp: this.state.xp,
      copper: this.state.copper,
      phaseStop: '4.6',
    };
  }

  recordKivoMeeting(rpg = null, race = null) {
    if (rpg) this.rpg = rpg;
    if (race) this.syncRace(race);
    if (!this.state.flags.flag_z1_dispatch_read) {
      return { ok: false, reason: 'dispatch_not_read' };
    }
    const first = !this.state.flags.flag_z2_kivo_met;
    this.setFlag('flag_z2_kivo_met', true);
    if (first) {
      this.emitCue('cue_z2_kivo_first_meeting', {
        scene: 'sc_z1_09_long_trestle_kivo',
        race: this.state.race,
        x: 374.5,
        z: 1077.8,
      });
    }
    const handoff = this.state.flags.flag_z2_hester_met ? this._finalizeLongTrestleHandoff(rpg) : { finalized: false, reason: 'hester_pending' };
    this.save();
    return { ok: true, first, kivoMet: true, hesterMet: Boolean(this.state.flags.flag_z2_hester_met), handoff };
  }

  recordHesterMeeting(rpg = null, race = null) {
    if (rpg) this.rpg = rpg;
    if (race) this.syncRace(race);
    if (!this.state.flags.flag_z1_dispatch_read) {
      return { ok: false, reason: 'dispatch_not_read' };
    }
    const first = !this.state.flags.flag_z2_hester_met;
    this.setFlag('flag_z2_hester_met', true);
    if (first) {
      this.emitCue('cue_z2_hester_first_meeting', {
        scene: 'sc_z1_09_long_trestle_hester',
        race: this.state.race,
        x: 376.5,
        z: 1082.2,
      });
    }
    const handoff = this.state.flags.flag_z2_kivo_met ? this._finalizeLongTrestleHandoff(rpg) : { finalized: false, reason: 'kivo_pending' };
    this.save();
    return { ok: true, first, kivoMet: Boolean(this.state.flags.flag_z2_kivo_met), hesterMet: true, handoff };
  }

  // Step 6: Dunwold Deep — 3 Braziers + Orven + Vaulgor drag marks
  runDunwoldDeep() {
    const q = this.questMap.get('q_z1_dunwold_deep');
    this.setFlag('flag_cav1_dunwold_clue', true);
    this.state.quests[q.id] = { status: 'completed', stepIndex: 1, stepId: 'done' };
    const rw = this.claimRewardOnce(q.rewards.rewardId, q.rewards);
    return { clueCollected: true, reward: rw };
  }

  // Step 7: Ithval — Cairn, Hadran Voss, Tareth freed, Six Split Shields + Uncle's dent (no return-chain offer!)
  runIthvalVossAndShields({ inspectFullRoll = true } = {}) {
    const q = this.questMap.get('q_z1_whistle_across_the_mere');
    if (!this.state.flags.flag_z1_chain_delivered || !this.state.flags.flag_cav1_dunwold_clue) {
      throw new Error('Ithval prerequisites missing (chain delivery + Dunwold clue required)');
    }
    this.setFlag('flag_z1_ithval_cairn_read', true);
    this.setFlag('flag_z1_voss_defeated', true);
    this.setFlag('flag_z1_tareth_freed', true);
    this.setFlag('flag_z1_tareth_sworn_chronicler', true);
    const uncleDentLine = "That's Uncle's dent. From the winter wolves at Mereward.";
    this.emitCue('cue_z1_hold_tareth_hand');
    if (inspectFullRoll) {
      this.state.journal.sixShields = ['Commander Vaelor Ord', 'Serael Vey', 'Bramor Kest', 'Ilyra Dorn', 'Maldric Rook', 'Torvath Senn'];
      this.setFlag('flag_z1_six_shields_inspected', true);
    }
    this.setFlag('flag_z1_chapel_theft_seen', true);
    this.state.quests[q.id] = { status: 'completed', stepIndex: 3, stepId: 'done' };
    const rw = this.claimRewardOnce(q.rewards.rewardId, q.rewards);
    return { uncleDentLine, chainCount: this.state.inventory.sixfold_ward_chain, returnChainOffered: false, reward: rw };
  }

  // Step 8: Beyond Last Acre (checkpoint: 1,580 XP / 1,480c quest-only)
  runLastAcreToLongTrestle() {
    const q = this.questMap.get('q_z1_beyond_last_acre');
    this.setFlag('flag_z1_last_acre_read', true);
    this.state.quests[q.id] = { status: 'completed', stepIndex: 1, stepId: 'done' };
    const rw = this.claimRewardOnce(q.rewards.rewardId, q.rewards);
    return { checkpoint: 'beyond_last_acre', reward: rw, xp: this.state.xp, copper: this.state.copper };
  }

  // Step 9: A Letter in the Rain -> Long Trestle arrival (on_foot or foldway), Kivo & Hester meeting, rw_q_z1_causeway (+370 XP / +350c -> 1,950 XP / 1,830c total)
  runLetterInTheRainToLongTrestle({ arrivalMode = 'on_foot', reloadBeforeReward = true, reloadAfterReward = true, retryAfterReward = true } = {}) {
    const q = this.questMap.get('q_z1_letter_in_the_rain');
    if (!q) throw new Error('Missing q_z1_letter_in_the_rain in pack');
    this.state.quests[q.id] = { status: 'active', stepIndex: 0, stepId: 'step_1_dispatch' };
    this.setFlag('flag_z1_dispatch_read', true);
    this.setFlag('flag_z2_arrival_mode', arrivalMode);
    this.save();

    let reloadBeforeOk = true;
    if (reloadBeforeReward) {
      this.load(this.state.race);
      reloadBeforeOk = !this.state.rewardClaims[q.rewards.rewardId] && !!this.state.flags.flag_z1_dispatch_read;
    }

    this.setFlag('flag_z2_kivo_met', true);
    this.setFlag('flag_z2_hester_met', true);
    this.setFlag('flag_z2_handoff_open', true);
    this.state.quests[q.id] = { status: 'completed', stepIndex: 1, stepId: 'done' };
    const rwFirst = this.claimRewardOnce(q.rewards.rewardId, q.rewards);

    let reloadAfterOk = true;
    if (reloadAfterReward) {
      this.load(this.state.race);
      reloadAfterOk = Boolean(this.state.rewardClaims[q.rewards.rewardId]) && this.isQuestCompleted(q.id);
    }

    let retryDuplicateBlocked = true;
    if (retryAfterReward) {
      const rwRetry = this.claimRewardOnce(q.rewards.rewardId, q.rewards);
      retryDuplicateBlocked = rwRetry.claimed === false && rwRetry.duplicate === true;
    }

    return {
      arrivalMode,
      finalQuest: q.id,
      rewardId: q.rewards.rewardId,
      rwFirst,
      reloadBeforeOk,
      reloadAfterOk,
      retryDuplicateBlocked,
      firstMeeting: 'Kivo & Sergeant Hester Gallow',
      z1Complete: this.getFlag('flag_z1_complete'),
      xp: this.state.xp,
      copper: this.state.copper,
    };
  }

  // ============================================================
  // NELYRA TWO-PATH LOGIC (QUIET MULTI-BEAT vs TONIGHT + SHOP INVARIANT)
  // ============================================================
  isNelyraShopOpen() {
    return true; // Always open even if quest is never started or skipped
  }

  // ============================================================
  // PHASE 4.4 BELLORN PLAYABLE RUNTIME API (Scenes 04-05, 10-12)
  // ============================================================
  recordWireTrackFound() {
    const first = !this.state.flags.flag_z1_wire_track_found;
    this.setFlag('flag_z1_wire_track_found', true);
    if (!this.state.quests['q_z1_four_turns_of_wire']) {
      this.state.quests['q_z1_four_turns_of_wire'] = { status: 'active', stepIndex: 0, stepId: 'step_1_spools' };
    }
    if (first) {
      this.emitCue('cue_z1_wire_track_reveal', { scene: 'sc_z1_04_tovin_rill', nodeId: 'z1_04_wire_discover' });
    }
    this.save();
    return { first, trackFound: true };
  }

  recordTovinTurnIn(rpg = null, optionalSpoolsCount = 0) {
    if (!this.state.flags.flag_z1_wire_track_found) {
      return { blocked: 'wire_track_not_found', reward: { claimed: false } };
    }
    if (rpg) this.rpg = rpg;
    this.state.quests['q_z1_four_turns_of_wire'] = { status: 'completed', stepIndex: 1, stepId: 'step_1_spools' };
    const discountUnlocked = optionalSpoolsCount >= 3 || !!this.state.flags.flag_z1_tovin_discount;
    if (optionalSpoolsCount >= 3) {
      this.state.flags.flag_z1_tovin_discount = true;
    }
    const q = this.questMap.get('q_z1_four_turns_of_wire');
    const rwDef = q?.rewards || { rewardId: 'rw_q_z1_four_turns_of_wire', xp: 105, copper: 60, items: [{ id: 'wrists', qty: 1 }], standing: [] };
    const rw = this.claimRewardOnce(rwDef.rewardId, {
      xp: rwDef.xp,
      copper: rwDef.copper,
      items: rwDef.items || [{ id: 'wrists', qty: 1 }],
      standing: rwDef.standing || [],
    });
    this.save();
    return { completed: true, discountUnlocked, reward: rw };
  }

  recordTovinOptionalDiscount() {
    this.setFlag('flag_z1_tovin_discount', true);
    return { discountUnlocked: true };
  }

  recordDessaTurnIn(rpg = null) {
    const wireDone = this.state.quests['q_z1_four_turns_of_wire']?.status === 'completed';
    if (!wireDone) {
      return { blocked: 'prereq_four_turns_of_wire', reward: { claimed: false } };
    }
    if (rpg) this.rpg = rpg;
    const delivered = [];
    if (!this.state.flags.flag_z1_chain_delivered) {
      if (this.rpg && typeof this.rpg.owns === 'function' && this.rpg.owns('sixfold_ward_chain')) {
        this.rpg.removeItem('sixfold_ward_chain', 1);
      }
      if (this.state.inventory.sixfold_ward_chain) delete this.state.inventory.sixfold_ward_chain;
      this.state.flags.flag_z1_chain_delivered = true;
      delivered.push('sixfold_ward_chain');
    }
    if (!this.state.flags.flag_z1_satchel_delivered) {
      if (this.rpg && typeof this.rpg.owns === 'function' && this.rpg.owns('aulder_satchel')) {
        this.rpg.removeItem('aulder_satchel', 1);
      }
      if (this.state.inventory.aulder_satchel) delete this.state.inventory.aulder_satchel;
      this.state.flags.flag_z1_satchel_delivered = true;
      delivered.push('aulder_satchel');
    }
    const firstUnlock = !this.state.flags.flag_faction_orlain_vigil_intro;
    this.state.flags.flag_faction_orlain_vigil_intro = true;
    this.state.quests['q_z1_six_went_down'] = { status: 'completed', stepIndex: 1, stepId: 'step_1_dessa' };
    if (firstUnlock) {
      this.emitCue('cue_z1_unlock_orlain_vigil', { scene: 'sc_z1_05_dessa_orrel', nodeId: 'z1_05_dunwold' });
    }
    const q = this.questMap.get('q_z1_six_went_down');
    const rwDef = q?.rewards || { rewardId: 'rw_q_z1_six_went_down', xp: 175, copper: 150, items: [], standing: [{ faction: 'orlain_vigil', delta: 100 }] };
    const rw = this.claimRewardOnce(rwDef.rewardId, {
      xp: rwDef.xp,
      copper: rwDef.copper,
      items: rwDef.items || [],
      standing: rwDef.standing || [{ faction: 'orlain_vigil', delta: 100 }],
    });
    this.save();
    return { completed: true, delivered, dunwoldUnlocked: this.getFlag('flag_z1_dunwold_unlocked'), reward: rw };
  }

  recordThreeDaysAccepted() {
    if (this.state.quests['q_z1_six_went_down']?.status !== 'completed') {
      return { blocked: 'prereq_six_went_down' };
    }
    const cur = this.state.quests['q_z1_three_days_of_iron'];
    if (!cur) {
      this.state.quests['q_z1_three_days_of_iron'] = { status: 'active', stepIndex: 0, stepId: 'step_1_braziers', braziers: 0, collected: [0, 0] };
    }
    this.state.flags.flag_z1_nelyra_braziers_active = true;
    this.save();
    return { accepted: true, braziers: this.getWarmingBrazierCount() };
  }

  recordWarmingBrazierCollected(idx) {
    const q = this.state.quests['q_z1_three_days_of_iron'];
    if (!q || q.status !== 'active') return { collected: false, count: this.getWarmingBrazierCount() };
    if (!Array.isArray(q.collected)) q.collected = [0, 0];
    const i = idx === 1 ? 1 : 0;
    if (q.collected[i]) return { collected: false, already: true, count: this.getWarmingBrazierCount() };
    q.collected[i] = 1;
    q.braziers = q.collected.reduce((a, b) => a + (b ? 1 : 0), 0);
    this.save();
    return { collected: true, count: q.braziers };
  }

  getWarmingBrazierCount() {
    const q = this.state.quests['q_z1_three_days_of_iron'];
    if (!q) return 0;
    if (Array.isArray(q.collected)) return q.collected.reduce((a, b) => a + (b ? 1 : 0), 0);
    return Number(q.braziers) || 0;
  }

  chooseNelyraPath(choice, rpg = null) {
    if (rpg) this.rpg = rpg;
    // Irreversible per-character choice guard
    if (this.state.flags.flag_z1_nelyra_quiet_handoff) {
      return { path: 'quiet', alreadyChosen: true, keysPassedNow: !!this.state.flags.flag_z1_nelyra_keys_passed, z10SiegeCallback: 'brynna_calm_locks_memory', reward: { claimed: false } };
    }
    if (this.state.flags.flag_z1_nelyra_dessa_told) {
      return { path: 'dessa_tonight', alreadyChosen: true, keysPassedNow: true, z10SiegeCallback: 'dessa_brynna_haste_tags', reward: { claimed: false } };
    }
    this.setFlag('flag_z1_nelyra_secret_known', true);
    this.setFlag('flag_z1_nelyra_braziers_active', false);
    const q = this.questMap.get('q_z1_three_days_of_iron');
    const rwDef = q?.rewards || { rewardId: 'rw_q_z1_three_days_of_iron', xp: 220, copper: 180, items: [{ id: 'broth', qty: 3 }], standing: [{ faction: 'orlain_vigil', delta: 150 }] };
    if (choice === 'quiet' || choice === 'quiet_three_days') {
      this.setFlag('flag_z1_nelyra_quiet_handoff', true);
      this.setFlag('flag_z1_brynna_salt_lock', true); // Beat 1 immediate
      this.state.quests['q_z1_three_days_of_iron'] = Object.assign(
        this.state.quests['q_z1_three_days_of_iron'] || {},
        { status: 'active', stepIndex: 1, stepId: 'step_2_keys', braziers: Math.max(2, this.getWarmingBrazierCount()) }
      );
      this.emitCue('cue_z1_salt_lock_demo', {
        scene: 'sc_z1_11_three_days_of_iron', nodeId: 'z1_11_quiet',
        actorId: 'npc_brynna', anchor: 'saltLock', x: -653.15, z: 1185.85, path: 'quiet', beat: 1,
      });
      const rw = this.claimRewardOnce(rwDef.rewardId, {
        xp: rwDef.xp, copper: rwDef.copper,
        items: rwDef.items || [{ id: 'broth', qty: 3 }],
        standing: rwDef.standing || [{ faction: 'orlain_vigil', delta: 150 }],
      });
      this.save();
      return { path: 'quiet', alreadyChosen: false, keysPassedNow: false, z10SiegeCallback: 'brynna_calm_locks_memory', reward: rw };
    }
    this.setFlag('flag_z1_nelyra_dessa_told', true);
    this.setFlag('flag_z1_nelyra_keys_passed', true);
    this.setFlag('flag_z1_three_days_done', true);
    this.state.quests['q_z1_three_days_of_iron'] = Object.assign(
      this.state.quests['q_z1_three_days_of_iron'] || {},
      { status: 'completed', stepIndex: 2, stepId: 'step_2_keys', braziers: Math.max(2, this.getWarmingBrazierCount()) }
    );
    this.emitCue('cue_z1_vigil_lamp_lit', {
      scene: 'sc_z1_11_three_days_of_iron', nodeId: 'z1_11_dessa',
      actorId: 'npc_brynna', anchor: 'vigilLamp', x: -651.95, z: 1185.15, path: 'dessa_tonight', keysPassed: true,
    });
    const rw = this.claimRewardOnce(rwDef.rewardId, {
      xp: rwDef.xp, copper: rwDef.copper,
      items: rwDef.items || [{ id: 'broth', qty: 3 }],
      standing: rwDef.standing || [{ faction: 'orlain_vigil', delta: 150 }],
    });
    this.save();
    return { path: 'dessa_tonight', alreadyChosen: false, keysPassedNow: true, z10SiegeCallback: 'dessa_brynna_haste_tags', reward: rw };
  }

  advanceNelyraQuietBeats(opts = {}) {
    if (!this.state.flags.flag_z1_nelyra_quiet_handoff) return { progressed: false };
    let progressed = false;
    let passedKeysNow = false;
    if (this.state.flags.flag_z1_brynna_salt_lock && this.state.flags.flag_cav1_dunwold_clue && !this.state.flags.flag_z1_brynna_ledger_done) {
      this.setFlag('flag_z1_brynna_ledger_done', true);
      progressed = true;
    }
    if (this.state.flags.flag_z1_brynna_ledger_done && this.state.flags.flag_z1_voss_defeated && !this.state.flags.flag_z1_nelyra_keys_passed) {
      this.setFlag('flag_z1_nelyra_keys_passed', true);
      this.setFlag('flag_z1_three_days_done', true);
      this.state.quests['q_z1_three_days_of_iron'] = Object.assign(
        this.state.quests['q_z1_three_days_of_iron'] || {},
        { status: 'completed', stepIndex: 2, stepId: 'step_2_keys' }
      );
      if (opts.emitCues !== false) {
        this.emitCue('cue_z1_vigil_lamp_lit', {
          scene: 'sc_z1_11_three_days_of_iron', nodeId: 'z1_11_dirge',
          actorId: 'npc_brynna', anchor: 'vigilLamp', x: -651.95, z: 1185.15, path: 'quiet', keysPassed: true,
        });
      }
      this.save();
      progressed = true;
      passedKeysNow = true;
    }
    return {
      progressed,
      passedKeysNow,
      saltLock: !!this.state.flags.flag_z1_brynna_salt_lock,
      ledgerDone: !!this.state.flags.flag_z1_brynna_ledger_done,
      keysPassed: !!this.state.flags.flag_z1_nelyra_keys_passed,
    };
  }

  recordVigilGlassAccepted() {
    if (this.state.quests['q_z1_six_went_down']?.status !== 'completed') {
      return { blocked: 'prereq_six_went_down' };
    }
    if (!this.state.quests['q_z1_vigil_glass']) {
      this.state.quests['q_z1_vigil_glass'] = { status: 'active', stepIndex: 0, stepId: 'step_1_briar' };
    }
    this.state.flags.flag_z1_vigil_glass_active = true;
    this.save();
    return { accepted: true };
  }

  recordVardChestInspected() {
    const first = !this.state.flags.flag_z1_vard_roster_found;
    this.setFlag('flag_z1_vard_roster_found', true);
    if (this.state.quests['q_z1_vigil_glass']?.status === 'active') {
      this.state.quests['q_z1_vigil_glass'].stepIndex = 1;
      this.state.quests['q_z1_vigil_glass'].stepId = 'step_2_choice';
    }
    if (first) {
      this.emitCue('cue_z1_roster_pickup', { scene: 'sc_z1_10_vigil_glass', nodeId: 'z1_10_chest' });
    }
    this.save();
    return { first, rosterFound: true };
  }

  chooseMarenOutcome(choice, rpg = null) {
    if (rpg) this.rpg = rpg;
    if (this.state.flags.flag_z1_sexton_exposed) {
      return { outcome: 'expose', alreadyChosen: true, reward: { claimed: false } };
    }
    if (this.state.flags.flag_z1_sexton_lookout) {
      return { outcome: 'private', alreadyChosen: true, reward: { claimed: false } };
    }
    if (!this.state.flags.flag_z1_vard_roster_found) {
      return { blocked: 'roster_not_found', reward: { claimed: false } };
    }
    const isExpose = choice === 'expose';
    this.setFlag(isExpose ? 'flag_z1_sexton_exposed' : 'flag_z1_sexton_lookout', true);
    this.setFlag('flag_z1_vigil_glass_done', true);
    this.setFlag('flag_z1_vigil_glass_active', false);
    this.state.quests['q_z1_vigil_glass'] = { status: 'completed', stepIndex: 2, stepId: 'step_2_choice' };
    const q = this.questMap.get('q_z1_vigil_glass');
    const rwDef = q?.rewards || { rewardId: 'rw_q_z1_vigil_glass', xp: 260, copper: 210, items: [{ id: 'maren_silver_comb_charm', qty: 1 }], standing: [{ faction: 'orlain_vigil', delta: 150 }] };
    const rw = this.claimRewardOnce(rwDef.rewardId, {
      xp: rwDef.xp, copper: rwDef.copper,
      items: rwDef.items || [{ id: 'maren_silver_comb_charm', qty: 1 }],
      standing: rwDef.standing || [{ faction: 'orlain_vigil', delta: 150 }],
    });
    this.save();
    return { outcome: isExpose ? 'expose' : 'private', alreadyChosen: false, reward: rw };
  }

  recordSluiceAccepted() {
    if (!this.state.quests['q_z1_warden_of_the_sluice']) {
      this.state.quests['q_z1_warden_of_the_sluice'] = { status: 'active', stepIndex: 0, stepId: 'step_1_letters', berricDefeated: false };
    }
    this.state.flags.flag_z1_sluice_active = true;
    this.save();
    return { accepted: true };
  }

  recordEddaLettersFound() {
    const first = !this.state.flags.flag_z1_edda_letters_found;
    this.setFlag('flag_z1_edda_letters_found', true);
    if (!this.state.quests['q_z1_warden_of_the_sluice']) {
      this.state.quests['q_z1_warden_of_the_sluice'] = { status: 'active', stepIndex: 1, stepId: 'step_2_berric', berricDefeated: false };
      this.state.flags.flag_z1_sluice_active = true;
    } else if (this.state.quests['q_z1_warden_of_the_sluice'].status === 'active') {
      this.state.quests['q_z1_warden_of_the_sluice'].stepIndex = Math.max(1, this.state.quests['q_z1_warden_of_the_sluice'].stepIndex || 0);
      this.state.quests['q_z1_warden_of_the_sluice'].stepId = 'step_2_berric';
    }
    if (first) {
      this.emitCue('cue_z1_letters_pickup', { scene: 'sc_z1_12_sluice_letters', nodeId: 'z1_12_letters' });
    }
    this.save();
    return { first, found: true };
  }

  hasResolvedEddaLetters() {
    const f = this.state.flags;
    return !!(f.flag_z1_edda_letter_read || f.flag_z1_edda_letters_kept || f.flag_z1_edda_letters_burned);
  }

  recordEddaLetterRead() {
    if (this.state.flags.flag_z1_edda_letters_kept || this.state.flags.flag_z1_edda_letters_burned) {
      return { credited: false, alreadyResolved: true };
    }
    const first = !this.state.flags.flag_z1_edda_letter_read;
    this.setFlag('flag_z1_edda_letter_read', true);
    return { credited: true, first };
  }

  recordEddaLettersKept() {
    if (this.state.flags.flag_z1_edda_letter_read || this.state.flags.flag_z1_edda_letters_burned) {
      return { resolved: false, alreadyResolved: true };
    }
    this.setFlag('flag_z1_edda_letters_kept', true);
    return { resolved: 'kept' };
  }

  recordEddaLettersBurned() {
    if (this.state.flags.flag_z1_edda_letter_read || this.state.flags.flag_z1_edda_letters_kept) {
      return { resolved: false, alreadyResolved: true };
    }
    const first = !this.state.flags.flag_z1_edda_letters_burned;
    this.setFlag('flag_z1_edda_letters_burned', true);
    if (first) {
      this.emitCue('cue_z1_burn_letters', { scene: 'sc_z1_12_sluice_letters', action: 'act_burn_edda_letters' });
    }
    return { resolved: 'burned', first };
  }

  recordBerricDefeated() {
    const q = this.state.quests['q_z1_warden_of_the_sluice'];
    if (q) {
      q.berricDefeated = true;
      this.save();
    }
    return { berricDefeated: true, needsExplicitLetterChoice: !this.hasResolvedEddaLetters() };
  }

  recordSluiceTurnIn(rpg = null) {
    const q = this.state.quests['q_z1_warden_of_the_sluice'];
    if (!q || (!q.berricDefeated && q.status !== 'completed')) {
      return { blocked: 'berric_not_defeated', reward: { claimed: false } };
    }
    if (!this.hasResolvedEddaLetters()) {
      return { blocked: 'explicit_letter_choice_required', reward: { claimed: false } };
    }
    if (rpg) this.rpg = rpg;
    this.state.flags.flag_z1_sluice_done = true;
    this.state.flags.flag_z1_sluice_active = false;
    q.status = 'completed';
    q.stepIndex = 2;
    const def = this.questMap.get('q_z1_warden_of_the_sluice');
    const rwDef = def?.rewards || { rewardId: 'rw_q_z1_mill_boss', xp: 220, copper: 350, items: [{ id: 'salve', qty: 1 }], standing: [{ faction: 'orlain_vigil', delta: 125 }] };
    const rw = this.claimRewardOnce(rwDef.rewardId, {
      xp: rwDef.xp, copper: rwDef.copper,
      items: rwDef.items || [{ id: 'salve', qty: 1 }],
      standing: rwDef.standing || [{ faction: 'orlain_vigil', delta: 125 }],
    });
    this.save();
    return { completed: true, reward: rw };
  }

  // ============================================================
  // SECOND REPRIEVE (Z6) & FINAL REPRIEVE (Z12) STATE MACHINES
  // ============================================================
  runSecondReprieve() {
    const sharedSarnLine = "Ten centuries in blue glass, Errant. Ask your Sergeant Hester where Vereu scrapes its Brazen grants—straight from Sarn's screaming stone.";
    const raceTaunt = this.getRaceLine(
      'Every human grant on your belt is rented from my mountain.',
      "And your Aeloryn stars bend to the same frost beneath Talaver's ash."
    );
    const canonAldarothLine = "Ah. There you are. You've been hiding him since you were seven. Strike my crown if you wish, Errant—without him beside you, you will only spill ten thousand screams into the snow.";
    this.setFlag('flag_z6_sarn_exposed', true);
    this.setFlag('flag_second_reprieve_seen', true);
    return {
      race: this.state.race,
      sharedSarnLine,
      sarnRevealed: sharedSarnLine.includes('Sarn'),
      raceTaunt,
      canonAldarothLine,
      speakerUiLabel: 'Shadowed Figure',
    };
  }
}

// Two-Player Berric Pell Encounter Coordinator (Astra Review)
export function createBerricEncounter(players) {
  const enc = {
    staggerUsed: false,
    staggerDurationSec: 0,
    berricAlive: true,
    readLetterAloud(player) {
      player.setFlag('flag_z1_edda_letter_read', true); // Reader ALONE gets credit
      if (!enc.staggerUsed) {
        enc.staggerUsed = true;
        enc.staggerDurationSec = 10;
        return { staggerTriggered: true, durationSec: 10, readerCredited: true };
      }
      return { staggerTriggered: false, durationSec: 0, readerCredited: true };
    },
    burnLettersExplicit(player) {
      player.setFlag('flag_z1_edda_letters_burned', true);
      return { burned: true };
    },
    defeatBerric() {
      enc.berricAlive = false;
      const unresolved = [];
      for (const p of players) {
        if (!p.state.flags.flag_z1_edda_letter_read && !p.state.flags.flag_z1_edda_letters_burned && !p.state.flags.flag_z1_edda_letters_kept) {
          unresolved.push(p);
        }
      }
      return { berricAlive: false, postKillFallbackAvailableFor: unresolved.length };
    },
    resolvePostKill(player, action) {
      if (action === 'keep') {
        player.setFlag('flag_z1_edda_letters_kept', true);
        return { resolved: 'kept' };
      }
      if (action === 'burn') {
        player.setFlag('flag_z1_edda_letters_burned', true);
        return { resolved: 'burned' };
      }
      throw new Error('Explicit choice required (keep or burn)');
    },
  };
  return enc;
}

// Mixed-Progress Party Coordinator (Astra Review: same-step guests confirm own irreversible choice; veteran retains; leader change & reconnect safe)
export function createMixedProgressParty(members) {
  return {
    leaderId: members[0].id,
    members,
    transferLeader(newLeaderId) {
      if (!members.some(m => m.id === newLeaderId)) throw new Error('Unknown leader');
      this.leaderId = newLeaderId;
      return this.leaderId;
    },
    triggerIrreversibleChoice(stepId, choiceKey, leaderChoice, guestChoices = {}) {
      const results = {};
      for (const m of members) {
        if (m.isVeteran) {
          // Returning veteran retains existing saved choice untouched
          results[m.id] = { mode: 'veteran_retained', choice: m.engine.state.flags[choiceKey] };
        } else if (m.id === this.leaderId) {
          m.engine.setFlag(choiceKey, leaderChoice);
          results[m.id] = { mode: 'leader_selected', choice: leaderChoice };
        } else if (m.stepId === stepId) {
          // Same-step guest receives private confirmation prompt & picks their own irreversible choice
          const guestPick = guestChoices[m.id];
          if (!guestPick) throw new Error('Same-step guest requires explicit private choice confirmation');
          m.engine.setFlag(choiceKey, guestPick);
          results[m.id] = { mode: 'guest_private_confirmed', choice: guestPick };
        }
      }
      return results;
    },
  };
}

// Z12 Final Reprieve Separated-Event State Machine (Astra Review)
export class Z12FinalReprieveController {
  constructor(engine) {
    this.engine = engine;
  }

  finishSpeech({ skipMontage = false } = {}) {
    this.engine.setFlag('flag_final_reprieve_seen', true);
    if (!skipMontage) this.engine.emitCue('cue_z12_life_montage_4beat');
    this.engine.emitCue('cue_z12_death_lit_closeup');
    return {
      speechVerbatim: "Taller now. Older. I was at your first breath, and I have been counting every one since.\nYou never saw me. No one ever does, until the end.\nBut your end isn't here. Not yet.\nGo back. There's still time left on you.\nI'll be there when you're ready. As I am for everyone.",
      deathVisiblyFree: !!this.engine.state.flags.flag_death_stands_free,
      strikePermitted: !!this.engine.state.flags.flag_z12_crown_strike_permitted,
    };
  }

  deathStepsClear() {
    if (!this.engine.state.flags.flag_final_reprieve_seen) return { steppedClear: false };
    this.engine.setFlag('flag_death_stands_free', true);
    this.engine.emitCue('cue_z12_death_enters_nave');
    return { steppedClear: true, deathVisiblyFree: true };
  }

  enableCrownStrike() {
    if (!this.engine.state.flags.flag_death_stands_free) return { strikePermitted: false };
    this.engine.setFlag('flag_z12_crown_strike_permitted', true);
    this.engine.emitCue('cue_z12_crown_target_glow');
    return { strikePermitted: true };
  }

  attemptCrownStrike() {
    if (this.engine.state.flags.flag_z12_crown_shattered) {
      return { hit: false, aftermath: true, repeatPayout: false };
    }
    if (!this.engine.state.flags.flag_death_stands_free || !this.engine.state.flags.flag_z12_crown_strike_permitted) {
      return { hit: false, damage: 0, shatterCue: false, reason: 'death_not_clear' };
    }
    this.engine.setFlag('flag_z12_crown_shattered', true);
    this.engine.setFlag('flag_campaign_complete', true);
    this.engine.emitCue('cue_z12_crown_shatter_exhale');
    this.engine.emitCue('cue_z12_ending_begin');
    const rw = this.engine.claimRewardOnce('rw_z12_campaign_complete', { xp: 2000, copper: 1500 });
    return { hit: true, damage: 1, shatterCue: true, campaignComplete: true, reward: rw };
  }

  reconnectResume() {
    this.engine.load(this.engine.state.race);
    if (this.engine.state.flags.flag_z12_crown_shattered) {
      return { state: 'aftermath', repeatPayout: false };
    }
    if (this.engine.state.flags.flag_death_stands_free) {
      this.engine.setFlag('flag_z12_crown_strike_permitted', true);
      return { state: 'strike_enabled' };
    }
    if (this.engine.state.flags.flag_final_reprieve_seen) {
      return { state: 'await_death_steps_clear' };
    }
    return { state: 'await_speech' };
  }

  completeRepeatableConvergence(runId) {
    this.engine.state.convergenceClaims[runId] = { at: Date.now() };
    this.engine.save();
    return {
      convergenceRunId: runId,
      isolatedFromStoryCompletion: true,
      campaignComplete: !!this.engine.state.flags.flag_campaign_complete,
    };
  }
}
