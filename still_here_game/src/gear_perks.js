// Still Here Gear & Weapons Perks Engine (pure gameplay / combat data & proc hooks, open world only).
// Zero visual/3D/CSS changes — surfaces crisp floating combat callouts via existing fct helpers and perk text in existing inspect cards.
import { bus } from 'sh/events';

export const GEAR_PERKS = {
  // ---------- Starter & Existing Zone 1 Gear ----------
  otis_sword: {
    id: 'otis_sword',
    title: 'Aulder’s Weight',
    desc: 'Interrupts extend Stagger by +1s; +15% damage to Staggered foes.',
    statMods: { dmgVsStaggered: 0.15, staggerExtend: 1.0 },
  },
  peatcutter_axe: {
    id: 'peatcutter_axe',
    title: 'Peat Bite',
    desc: 'Crits and every 3rd hit inflict Open Wound for 4s.',
    statMods: {},
    bleedEvery: 3,
    bleedOnCrit: true,
    bleedDur: 4.0,
    bleedPower: 0.28,
  },
  grist_iron_knife: {
    id: 'grist_iron_knife',
    title: 'Overseer’s Edge',
    desc: '+12% swing speed, +6% Crit chance, and crits restore 4% Max HP.',
    statMods: { swingSpeedMul: 1.12, critChance: 0.06 },
    critHealPct: 0.04,
  },
  shoulders: {
    id: 'shoulders',
    title: 'Fenn’s Lining',
    desc: '+10% out-of-combat regen and -10% Open Wound duration on you.',
    statMods: { regenMul: 1.10, bleedDurMul: 0.90 },
  },
  wrists: {
    id: 'wrists',
    title: 'Salvager’s Knot',
    desc: '+4% Crit chance and -8% skill cooldowns.',
    statMods: { critChance: 0.04, cooldownMul: 0.92 },
  },
  jerkin: {
    id: 'jerkin',
    title: 'Drover’s Grit',
    desc: 'Taking a hit below 50% HP cuts damage by 15% and heals 5 HP (6s CD).',
    statMods: {},
    gritBelowPct: 0.50,
    gritDmgMul: 0.85,
    gritHeal: 5,
    gritCd: 6.0,
  },
  corded_girdle: {
    id: 'corded_girdle',
    title: 'A Longer Stride',
    desc: '-15% Dodge cooldown; dodging restores 4 HP.',
    statMods: { dodgeCdMul: 0.85 },
    dodgeHeal: 4,
  },
  boots: {
    id: 'boots',
    title: 'Dry Shod',
    desc: '+6% move speed and -15% Slow duration on you.',
    statMods: { moveSpeedMul: 1.06, slowDurMul: 0.85 },
  },
  lantern_charm: {
    id: 'lantern_charm',
    title: 'Night Wick',
    desc: '+8% damage to enemies above 70% HP and +5% Crit chance.',
    statMods: { critChance: 0.05, dmgVsHealthy: 0.08 },
  },

  // ---------- Signature Zone 1 Boss & Mini-Boss Drops ----------
  cairnbreaker_maul: {
    id: 'cairnbreaker_maul',
    title: 'Stonebreaker',
    desc: 'Interrupting a channel or smashing a cairn triggers a stagger shockwave; +25% damage to Staggered foes.',
    statMods: { dmgVsStaggered: 0.25, staggerExtend: 1.2 },
    shatterShockwave: true,
    shatterRadius: 5.5,
    shatterStaggerDur: 2.5,
    shatterAtkScale: 2.2,
  },
  houndbane_pike: {
    id: 'houndbane_pike',
    title: 'Loose the Pack',
    desc: 'Extended spear reach (+1.1m); killing an enemy grants 5s Frenzy haste and heals 10% Max HP.',
    statMods: { reachBonus: 1.1 },
    frenzyOnKillDur: 5.0,
    frenzySwingMul: 1.22,
    frenzyMoveMul: 1.15,
    killHealPct: 0.10,
  },
  sporehide_jerkin: {
    id: 'sporehide_jerkin',
    title: 'Burr Cloud',
    desc: 'Taking a hit releases a spore cloud that Slows nearby attackers; -20% Slow duration on you.',
    statMods: { slowDurMul: 0.80 },
    sporeBurst: true,
    sporeRadius: 4.5,
    sporeSlowDur: 4.0,
    sporeCd: 2.5,
  },
  mirefang_spear: {
    id: 'mirefang_spear',
    title: 'Gorrach’s Bite',
    desc: 'Extended spear reach (+1.15m); every 3rd hit inflicts Open Wound and deals +20% damage to Slowed foes.',
    statMods: { reachBonus: 1.15, dmgVsSlowed: 0.20 },
    bleedEvery: 3,
    bleedDur: 5.0,
    bleedPower: 0.34,
    bleedCallout: 'MIRE BLEED',
  },
  rimeglass_boots: {
    id: 'rimeglass_boots',
    title: 'Glass Chill',
    desc: 'Dodging leaves a frost snap that Slows nearby enemies; +10% move speed.',
    statMods: { moveSpeedMul: 1.10 },
    frostSnap: true,
    frostRadius: 4.2,
    frostSlowDur: 3.5,
    frostCd: 1.5,
  },
  twinbound_grips: {
    id: 'twinbound_grips',
    title: 'Two as One',
    desc: 'Next attack after dodging or using a skill strikes twice (+40% bonus damage); +20% damage vs Enraged or Bonded foes.',
    statMods: { dmgVsEnraged: 0.20, dmgVsBonded: 0.20 },
    twinStrike: true,
    twinWindow: 5.0,
    twinBonusMul: 0.40,
  },

  // ---------- Zone 1 Rare Roamer & Hidden Cache Drops ----------
  ashmane_mantle: {
    id: 'ashmane_mantle',
    title: 'Ravel’s Hunger',
    desc: '+15% damage to Bleeding foes; +8% move speed for 4s after inflicting Open Wound.',
    statMods: { dmgVsBleeding: 0.15 },
    bloodhuntMoveDur: 4.0,
    bloodhuntMoveMul: 1.08,
  },
  barrowhand_pike: {
    id: 'barrowhand_pike',
    title: 'Caldran’s Reach',
    desc: 'Extended spear reach (+1.2m); heavy hits and skills have a 30% chance to Stagger or deal +20% bonus damage.',
    statMods: { reachBonus: 1.2 },
    dreadChance: 0.30,
    dreadBonusMul: 0.20,
    dreadStaggerDur: 2.0,
  },
  giltback_lantern: {
    id: 'giltback_lantern',
    title: 'A Thief’s Glint',
    desc: '+20% looted copper and +10% move speed out of combat.',
    statMods: { lootCopperMul: 1.20 },
    oocMoveMul: 1.10,
  },
  wayfarer_cinch: {
    id: 'wayfarer_cinch',
    title: 'Road Luck',
    desc: '+15% looted copper, -10% Dodge cooldown, +10 Max HP.',
    statMods: { lootCopperMul: 1.15, dodgeCdMul: 0.90 },
  },

};

export function getItemPerk(itemId) {
  return (itemId && GEAR_PERKS[itemId]) || null;
}

export function formatItemPerk(itemId) {
  const p = getItemPerk(itemId);
  return p ? (p.title + ' — ' + p.desc) : '';
}

export function aggregateEquippedPerks(equipment) {
  const active = [];
  const mods = {
    reachBonus: 0,
    critChance: 0,
    lifesteal: 0,
    cooldownMul: 1,
    dodgeCdMul: 1,
    moveSpeedMul: 1,
    swingSpeedMul: 1,
    regenMul: 1,
    slowDurMul: 1,
    bleedDurMul: 1,
    staggerExtend: 0,
    dmgVsStaggered: 0,
    dmgVsSlowed: 0,
    dmgVsEnraged: 0,
    dmgVsBonded: 0,
    dmgVsHealthy: 0,
  };
  if (!equipment) return { active, mods };
  for (const id of Object.values(equipment)) {
    const p = getItemPerk(id);
    if (!p) continue;
    active.push(p);
    const sm = p.statMods || {};
    if (sm.reachBonus) mods.reachBonus += sm.reachBonus;
    if (sm.critChance) mods.critChance += sm.critChance;
    if (sm.lifesteal) mods.lifesteal += sm.lifesteal;
    if (sm.cooldownMul) mods.cooldownMul *= sm.cooldownMul;
    if (sm.dodgeCdMul) mods.dodgeCdMul *= sm.dodgeCdMul;
    if (sm.moveSpeedMul) mods.moveSpeedMul *= sm.moveSpeedMul;
    if (sm.swingSpeedMul) mods.swingSpeedMul *= sm.swingSpeedMul;
    if (sm.regenMul) mods.regenMul *= sm.regenMul;
    if (sm.slowDurMul) mods.slowDurMul *= sm.slowDurMul;
    if (sm.bleedDurMul) mods.bleedDurMul *= sm.bleedDurMul;
    if (sm.staggerExtend) mods.staggerExtend += sm.staggerExtend;
    if (sm.dmgVsStaggered) mods.dmgVsStaggered += sm.dmgVsStaggered;
    if (sm.dmgVsSlowed) mods.dmgVsSlowed += sm.dmgVsSlowed;
    if (sm.dmgVsEnraged) mods.dmgVsEnraged += sm.dmgVsEnraged;
    if (sm.dmgVsBonded) mods.dmgVsBonded += sm.dmgVsBonded;
    if (sm.dmgVsHealthy) mods.dmgVsHealthy += sm.dmgVsHealthy;
  }
  return { active, mods };
}

export function createGearPerks({ rpg, player, conditions = null, getEnemies = null, getBosses = null, fct = null } = {}) {
  const state = {
    hitCount: 0,
    frenzyT: 0,
    bloodhuntT: 0,
    frenzySwingMul: 1,
    frenzyMoveMul: 1,
    twinReadyT: 0,
    sporeCd: 0,
    frostCd: 0,
    gritCd: 0,
    clock: 0,
    procLog: [],
  };
  let agg = aggregateEquippedPerks(rpg ? rpg.getEquipment() : null);

  function recordProc(perkId, title, callout, targetId = null, extra = null) {
    const entry = { perkId, title, callout, targetId, t: Math.round(state.clock * 100) / 100 };
    if (extra) Object.assign(entry, extra);
    state.procLog.push(entry);
    if (state.procLog.length > 80) state.procLog.shift();
    try { bus.emit('gearPerk:proc', entry); } catch (e) {}
  }

  function callout(x, y, z, text, cls = 'buff', overrideFct = null) {
    const fn = overrideFct || fct;
    if (typeof fn === 'function') {
      try { fn(x, y, z, text, cls); } catch (e) {}
    }
  }

  function bloodhunt() {
    const bh = findPerk((p) => p.bloodhuntMoveDur);
    if (!bh) return;
    state.bloodhuntT = bh.bloodhuntMoveDur || 4.0;
    syncPlayerMods();
    if (player) callout(player.x, 2.45, player.z, 'BLOODHUNT', 'buff');
    recordProc(bh.id, bh.title, 'BLOODHUNT', null, { dur: state.bloodhuntT });
  }

  function syncPlayerMods() {
    if (!player) return;
    const m = agg.mods;
    player.reachBonus = m.reachBonus;
    player.dodgeCdMul = m.dodgeCdMul;
    player.regenMul = m.regenMul;
    const ooc = agg.active.find((p) => p.oocMoveMul);
    const oocMul = ooc && player && player.sinceHurt > 5 ? ooc.oocMoveMul : 1;   // Giltback Lantern: Hoarder Gleam out of combat
    const bh = findPerk((p) => p.bloodhuntMoveDur);
    const bhMul = bh && state.bloodhuntT > 0 ? (bh.bloodhuntMoveMul || 1.08) : 1;
    player.moveSpeedMul = m.moveSpeedMul * (state.frenzyT > 0 ? state.frenzyMoveMul : 1) * oocMul * bhMul;
    player.swingSpeedMul = m.swingSpeedMul * (state.frenzyT > 0 ? state.frenzySwingMul : 1);
  }

  function recompute() {
    agg = aggregateEquippedPerks(rpg ? rpg.getEquipment() : null);
    syncPlayerMods();
  }

  if (rpg && typeof rpg.onChange === 'function') rpg.onChange(recompute);
  recompute();

  function allHostiles() {
    const out = [];
    if (typeof getEnemies === 'function') {
      const list = getEnemies();
      if (Array.isArray(list)) for (const e of list) if (e && e.alive) out.push(e);
    }
    if (typeof getBosses === 'function') {
      const bs = getBosses();
      if (Array.isArray(bs)) {
        for (const b of bs) {
          if (!b) continue;
          const bEnt = b.boss || b;
          if (bEnt && bEnt.alive && !out.includes(bEnt)) out.push(bEnt);
          const bAdds = b.adds;
          if (Array.isArray(bAdds)) for (const a of bAdds) if (a && a.alive && a.active && !out.includes(a)) out.push(a);
        }
      }
    }
    return out;
  }

  function healPlayer(amount, label = null, overrideFct = null) {
    if (!player || !player.alive || amount <= 0) return 0;
    const amt = Math.max(1, Math.round(amount));
    const before = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + amt);
    const gained = Math.round(player.hp - before);
    if (label) callout(player.x, 2.35, player.z, label + (gained > 0 ? ' +' + gained : ''), 'heal', overrideFct);
    else if (gained > 0) callout(player.x, 2.15, player.z, '+' + gained, 'heal', overrideFct);
    return gained;
  }

  function findPerk(pred) {
    return agg.active.find(pred) || null;
  }

  // Called before applying outgoing hit damage to an enemy or boss.
  function modifyOutgoingDamage(target, amount, opts = {}) {
    if (!target || amount <= 0 || opts.source === 'perk' || opts.source === 'dot') {
      return { dmg: amount, bonusDmg: 0, twinStrike: false };
    }
    const m = agg.mods;
    let mul = 1;
    const condSys = opts.conditions || conditions;
    if (condSys && target.id) {
      if (m.dmgVsStaggered > 0 && condSys.has(target.id, 'staggered')) mul += m.dmgVsStaggered;
      if (m.dmgVsSlowed > 0 && condSys.has(target.id, 'slow')) mul += m.dmgVsSlowed;
      if (m.dmgVsEnraged > 0 && condSys.has(target.id, 'enraged')) mul += m.dmgVsEnraged;
      if (m.dmgVsBonded > 0 && condSys.has(target.id, 'bonded')) mul += m.dmgVsBonded;
    }
    if (m.dmgVsHealthy > 0 && target.maxHp > 0 && (target.hp / target.maxHp) >= 0.70) {
      mul += m.dmgVsHealthy;
    }
    if (condSys && target.id && condSys.has(target.id, 'bleed')) {   // Ashmane Mantle: Bloodhunt
      for (const p of agg.active) if (p.statMods && p.statMods.dmgVsBleeding) mul += p.statMods.dmgVsBleeding;
    }
    const dmg = Math.max(1, Math.round(amount * mul));
    let bonusDmg = 0;
    let twinStrike = false;
    const twinPerk = findPerk((p) => p.twinStrike);
    if (twinPerk && state.twinReadyT > 0 && (opts.source === 'basic' || opts.source === 'skill')) {
      state.twinReadyT = 0;
      twinStrike = true;
      bonusDmg = Math.max(1, Math.round(dmg * (twinPerk.twinBonusMul || 0.40)));
      callout(target.x, (target.height || 1.6) + 1.05, target.z, 'TWIN STRIKE +' + bonusDmg, 'crit', opts.fct);
      recordProc(twinPerk.id, twinPerk.title, 'TWIN STRIKE', target.id, { bonusDmg });
    }
    const dread = findPerk((p) => p.dreadChance);
    if (dread && (opts.source === 'skill' || opts.isCrit) && Math.random() < dread.dreadChance) {
      if (Math.random() < 0.5 && condSysSafe(target)) {
        conditions.apply(target.id, 'staggered', dread.dreadStaggerDur || 2.0, { source: dread.id });
        callout(target.x, (target.height || 1.6) + 1.05, target.z, 'DREAD REACH', 'crit', opts.fct);
        recordProc(dread.id, dread.title, 'DREAD REACH', target.id);
      } else {
        bonusDmg += Math.max(1, Math.round(dmg * (dread.dreadBonusMul || 0.20)));
        callout(target.x, (target.height || 1.6) + 1.05, target.z, 'DREAD REACH +' + Math.max(1, Math.round(dmg * (dread.dreadBonusMul || 0.20))), 'crit', opts.fct);
        recordProc(dread.id, dread.title, 'DREAD REACH', target.id);
      }
    }
    return { dmg, bonusDmg, twinStrike };
  }
  function condSysSafe(target) { return !!(conditions && target && target.id); }

  // Called after a basic or skill hit lands on an enemy or boss.
  function onHit(target, dealtDmg, opts = {}) {
    if (!target || dealtDmg <= 0 || opts.source === 'perk' || opts.source === 'dot') return;
    state.hitCount++;
    const condSys = opts.conditions || conditions;

    // Bleed procs (Peat-Cutter Hand Axe, Mirefang Spear)
    for (const p of agg.active) {
      const trigEvery = p.bleedEvery && (state.hitCount % p.bleedEvery === 0);
      const trigCrit = p.bleedOnCrit && !!opts.isCrit;
      if ((trigEvery || trigCrit) && condSys && target.id && target.alive) {
        const atk = rpg ? rpg.getStats().attack : 10;
        const perTick = Math.max(2, Math.round(atk * (p.bleedPower || 0.30)));
        condSys.apply(target.id, 'bleed', p.bleedDur || 4.0, { power: perTick, source: p.id });
        bloodhunt();
        const label = p.bleedCallout || 'BLEED';
        callout(target.x, (target.height || 1.6) + 0.9, target.z, label, 'debuff', opts.fct);
        recordProc(p.id, p.title, label, target.id);
      }
    }
    for (const p of agg.active) {
      if (p.critHealPct && opts.isCrit && player) {
        const amt = Math.max(1, Math.round(player.maxHp * p.critHealPct));
        healPlayer(amt, 'SIPHON', opts.fct);
        recordProc(p.id, p.title, 'SIPHON', target.id, { heal: amt });
      }
    }

    if (agg.mods.lifesteal > 0 && player) {
      const amt = Math.max(1, Math.round(dealtDmg * agg.mods.lifesteal));
      healPlayer(amt, null, opts.fct);
    }
  }

  // Called when the player kills an enemy, mini boss, group boss, or boss add.
  function onKill(target, opts = {}) {
    for (const p of agg.active) {
      if (p.frenzyOnKillDur) {
        state.frenzyT = Math.max(state.frenzyT, p.frenzyOnKillDur);
        state.frenzySwingMul = p.frenzySwingMul || 1.22;
        state.frenzyMoveMul = p.frenzyMoveMul || 1.15;
        syncPlayerMods();
        const healAmt = p.killHealPct && player ? Math.max(1, Math.round(player.maxHp * p.killHealPct)) : 0;
        healPlayer(healAmt, 'FRENZY', opts.fct);
        recordProc(p.id, p.title, 'FRENZY', target ? target.id : null, { heal: healAmt, dur: p.frenzyOnKillDur });
      }
    }
  }

  // Called when the player interrupts an enemy/boss channel or smashes a cairn.
  function onInterrupt(target, opts = {}) {
    const condSys = opts.conditions || conditions;
    if (agg.mods.staggerExtend > 0 && condSys && target && target.id) {
      const baseDur = opts.baseStaggerDur || 3.0;
      condSys.apply(target.id, 'staggered', baseDur + agg.mods.staggerExtend, { source: 'gear_perk' });
      const hw = findPerk((p) => p.id === 'otis_sword');
      if (hw) {
        callout(target.x, (target.height || 1.8) + 1.15, target.z, 'CRUSH', 'crit', opts.fct);
        recordProc(hw.id, hw.title, 'CRUSH', target.id);
      }
    }
    const shatter = findPerk((p) => p.shatterShockwave);
    if (shatter && target) {
      const cx = target.x != null ? target.x : (player ? player.x : 0);
      const cz = target.z != null ? target.z : (player ? player.z : 0);
      const r = shatter.shatterRadius || 5.5;
      const atk = rpg ? rpg.getStats().attack : 12;
      const waveDmg = Math.max(8, Math.round(atk * (shatter.shatterAtkScale || 2.2)));
      callout(cx, (target.height || 1.8) + 1.2, cz, 'SHATTER!', 'crit', opts.fct);
      let hitCount = 0;
      for (const h of allHostiles()) {
        if (Math.hypot(h.x - cx, h.z - cz) > r + (h.radius || 0.6)) continue;
        if (condSys && h.id) condSys.apply(h.id, 'staggered', shatter.shatterStaggerDur || 2.5, { source: shatter.id });
        if (typeof opts.damageTarget === 'function') opts.damageTarget(h, waveDmg);
        else if (h.extDamage) h.extDamage(waveDmg, { source: 'perk', cls: 'crit', text: String(waveDmg) });
        else if (h.takeHit) h.takeHit(waveDmg, cx, cz, 0.8);
        hitCount++;
      }
      recordProc(shatter.id, shatter.title, 'SHATTER', target.id, { waveDmg, hitCount });
    }
  }

  // Called right before incoming damage is applied to the player; returns modified damage.
  function modifyIncomingDamage(dmg, opts = {}) {
    if (!player || dmg <= 0) return dmg;
    const grit = findPerk((p) => p.gritBelowPct);
    if (grit && state.gritCd <= 0 && player.maxHp > 0 && (player.hp / player.maxHp) <= grit.gritBelowPct) {
      state.gritCd = grit.gritCd || 6.0;
      const reduced = Math.max(1, Math.round(dmg * (grit.gritDmgMul || 0.85)));
      healPlayer(grit.gritHeal || 5, 'MOOR GRIT', opts.fct);
      recordProc(grit.id, grit.title, 'MOOR GRIT', 'player', { reducedFrom: dmg, reducedTo: reduced });
      return reduced;
    }
    return dmg;
  }

  // Called after the player takes damage from an enemy/boss/hazard.
  function onTakeDamage(attacker, dealtDmg, opts = {}) {
    if (!player || dealtDmg <= 0) return;
    const condSys = opts.conditions || conditions;
    const spore = findPerk((p) => p.sporeBurst);
    if (spore && state.sporeCd <= 0) {
      state.sporeCd = spore.sporeCd || 2.5;
      const r = spore.sporeRadius || 4.5;
      let slowed = 0;
      for (const h of allHostiles()) {
        if (Math.hypot(h.x - player.x, h.z - player.z) <= r + (h.radius || 0.6)) {
          if (condSys && h.id) condSys.apply(h.id, 'slow', spore.sporeSlowDur || 4.0, { source: spore.id });
          slowed++;
        }
      }
      if (attacker && attacker.id && attacker.alive && condSys && slowed === 0) {
        condSys.apply(attacker.id, 'slow', spore.sporeSlowDur || 4.0, { source: spore.id });
        slowed = 1;
      }
      callout(player.x, 2.35, player.z, 'SPORE CLOUD', 'debuff', opts.fct);
      recordProc(spore.id, spore.title, 'SPORE CLOUD', attacker ? attacker.id : null, { slowed });
    }
  }

  function onDodge(pos, opts = {}) {
    if (!player) return;
    const px = pos && pos.x != null ? pos.x : player.x;
    const pz = pos && pos.z != null ? pos.z : player.z;
    const condSys = opts.conditions || conditions;

    const frost = findPerk((p) => p.frostSnap);
    if (frost && state.frostCd <= 0) {
      state.frostCd = frost.frostCd || 1.5;
      const r = frost.frostRadius || 4.2;
      let slowed = 0;
      for (const h of allHostiles()) {
        if (Math.hypot(h.x - px, h.z - pz) <= r + (h.radius || 0.6)) {
          if (condSys && h.id) condSys.apply(h.id, 'slow', frost.frostSlowDur || 3.5, { source: frost.id });
          slowed++;
        }
      }
      callout(px, 2.25, pz, 'FROST SNAP', 'debuff', opts.fct);
      recordProc(frost.id, frost.title, 'FROST SNAP', null, { slowed });
    }

    const twin = findPerk((p) => p.twinStrike);
    if (twin) {
      state.twinReadyT = twin.twinWindow || 5.0;
      callout(player.x, 2.45, player.z, 'TWIN READY', 'buff', opts.fct);
      recordProc(twin.id, twin.title, 'TWIN READY', 'player', { trigger: 'dodge' });
    }

    const girdle = findPerk((p) => p.dodgeHeal);
    if (girdle && player.hp < player.maxHp) {
      healPlayer(girdle.dodgeHeal, 'CINCHED', opts.fct);
      recordProc(girdle.id, girdle.title, 'CINCHED', 'player', { heal: girdle.dodgeHeal });
    }
  }

  function onSkillCast(info, opts = {}) {
    if (!player) return;
    const twin = findPerk((p) => p.twinStrike);
    if (twin) {
      state.twinReadyT = twin.twinWindow || 5.0;
      callout(player.x, 2.45, player.z, 'TWIN READY', 'buff', opts.fct);
      recordProc(twin.id, twin.title, 'TWIN READY', 'player', { trigger: 'skill', skillId: info && info.skillId });
    }
  }

  function conditionDurationMul(targetId, condId) {
    if (targetId !== 'player') return 1;
    if (condId === 'slow') return agg.mods.slowDurMul;
    if (condId === 'bleed') return agg.mods.bleedDurMul;
    return 1;
  }

  function update(dt) {
    state.clock += dt;
    const hadFrenzy = state.frenzyT > 0;
    if (state.frenzyT > 0) state.frenzyT = Math.max(0, state.frenzyT - dt);
    const hadBh = state.bloodhuntT > 0;
    if (state.bloodhuntT > 0) state.bloodhuntT = Math.max(0, state.bloodhuntT - dt);
    if (hadBh && state.bloodhuntT <= 0) syncPlayerMods();
    if (findPerk((p) => p.oocMoveMul)) syncPlayerMods();
    if (state.twinReadyT > 0) state.twinReadyT = Math.max(0, state.twinReadyT - dt);
    if (state.sporeCd > 0) state.sporeCd = Math.max(0, state.sporeCd - dt);
    if (state.frostCd > 0) state.frostCd = Math.max(0, state.frostCd - dt);
    if (state.gritCd > 0) state.gritCd = Math.max(0, state.gritCd - dt);
    if (hadFrenzy && state.frenzyT <= 0) syncPlayerMods();
  }

  // Listen to player dodge events automatically
  const offDodge = bus.on('dodge', (d) => onDodge(d));

  return {
    getActivePerks: () => agg.active.map((p) => ({ id: p.id, title: p.title, desc: p.desc })),
    getMods: () => Object.assign({}, agg.mods),
    getCooldownMul: () => agg.mods.cooldownMul,
    getState: () => ({
      hitCount: state.hitCount,
      frenzyT: Math.round(state.frenzyT * 100) / 100,
      twinReadyT: Math.round(state.twinReadyT * 100) / 100,
      sporeCd: Math.round(state.sporeCd * 100) / 100,
      frostCd: Math.round(state.frostCd * 100) / 100,
      reachBonus: agg.mods.reachBonus,
      moveSpeedMul: player ? player.moveSpeedMul : agg.mods.moveSpeedMul,
      swingSpeedMul: player ? player.swingSpeedMul : agg.mods.swingSpeedMul,
      dodgeCdMul: agg.mods.dodgeCdMul,
      cooldownMul: agg.mods.cooldownMul,
      activePerks: agg.active.map((p) => p.title),
      procLog: state.procLog.slice(),
    }),
    recompute,
    update,
    modifyOutgoingDamage,
    modifyIncomingDamage,
    onHit,
    onKill,
    onInterrupt,
    onTakeDamage,
    onDodge,
    onSkillCast,
    conditionDurationMul,
    destroy: () => { if (typeof offDodge === 'function') offDodge(); },
  };
}
