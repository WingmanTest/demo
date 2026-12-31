// Boss-fight focus fade (Zone 1). When the player is encountering and fighting a boss (Cullane Grist, Darragh Pell,
// or a mini boss: Gorseback, Siltjaw, Cragstalker), the rest of the HUD fades away so the focus stays on the boss and teammates.
// Kept visible: the player's health (+XP bar), the skill buttons, the joystick, the boss's own health bar / nameplate, and
// everything drawn in the world (#stage canvas and #wui world nameplates, floating combat text, XP floats).
// The UI fades back in when the boss is killed, resets, the player dies, or the player leaves the fight.
// Faded controls must also yield touch input to the world.

const FADE_CSS = [
  'body.shBossFocus > *:not(#stage):not(#zoneS):not(#wui):not(#rescue):not(#lsbar):not(#tl):not(#cluster):not(#rsHud):not(#cfAct):not(.owBossBar):not(#arriveblack):not(#fade):not(#flash):not(#load):not(#rotate):not(#err):not(script):not(style){opacity:0!important;pointer-events:none!important}',
  // top-left: keep health + XP bars, fade the compass / map button and its distance badge
  'body.shBossFocus #tl > #nmBtn,body.shBossFocus #tl > #portrait{opacity:0!important;pointer-events:none!important}',
  // left HUD stack: keep the Lv + XP bar, fade coin row, Bag / Gear, Social and the quest tracker
  'body.shBossFocus #rsHud{opacity:0!important;pointer-events:none!important}',
  // Quest toggle and party rows explicitly opt back into pointer events below their parents.
  'body.shBossFocus #rsHud *,body.shBossFocus #mmoParty *{pointer-events:none!important}',
  // #zoneS (swipe-to-dodge surface) is excluded above so swipes keep working; it draws nothing
  // world labels that are UI rather than boss / teammate info: NPC plates, block labels, story plates
  'body.shBossFocus #wui > .cfnp,body.shBossFocus #wui > .cfbl,body.shBossFocus #wui > .svnp,body.shBossFocus #wui > .rsnp{opacity:0!important}',
  'body > *,#tl > *,#wui > .cfnp,#wui > .cfbl,#wui > .svnp,#wui > .rsnp{transition:opacity .45s ease}',
].join('\n');

export function createBossFocus({ player, getGroupBosses, owCombat, death = null }) {
  // Check HP and the death flow as well as player.alive
  const playerUp = () => player.alive && player.hp > 0 && player.state !== 'downed' && player.state !== 'dead' && (!death || !death.state || death.state === 'alive');
  if (!document.getElementById('bossFocusCss')) {
    const s = document.createElement('style'); s.id = 'bossFocusCss'; s.textContent = FADE_CSS; document.head.appendChild(s);
  }
  let active = false, releaseT = 0, current = null, lastEnd = null;
  const engaged = new Map(); // group boss id -> was in fight last frame (for replicas without fightOn)

  function groupInFight(gb) {
    const b = gb.boss; if (!b || !b.alive) { engaged.delete(b && b.id); return false; }
    const st = gb.state ? gb.state() : {};
    const id = b.id;
    const was = engaged.get(id) || false;
    // master: fightOn. replica / takeover: synced chase/attack, or HP dropped and still damaged.
    const fighting = !!st.fightOn || b.state === 'chase' || b.state === 'attack' || (was && b.hp < b.maxHp - 0.5);
    if (!fighting) { engaged.set(id, false); return false; }
    const pd = Math.hypot(b.x - player.x, b.z - player.z);
    const hd = b.home ? Math.hypot(b.home.x - player.x, b.home.z - player.z) : pd;
    const leash = (gb.leashRadius || 46) + 6;
    // Count players near the boss or its home, even when a teammate pulls it to the leash.
    const near = pd <= leash || hd <= leash;
    engaged.set(id, near);
    return near;
  }

  function miniInFight(e) {
    if (!e.miniBoss || e.noRespawn || !e.alive) return false;
    if (e.state !== 'chase' && e.state !== 'attack') return false;
    const leash = (e.leashRadius || 28) + 6;
    const hd = e.home ? Math.hypot(e.home.x - player.x, e.home.z - player.z) : Infinity;
    return Math.hypot(e.x - player.x, e.z - player.z) <= leash + 4 || hd <= leash;
  }

  function detect() {
    if (!playerUp()) return null;
    for (const gb of getGroupBosses() || []) {
      if (gb && groupInFight(gb)) return { kind: 'group', id: gb.boss.id, name: gb.boss.name };
    }
    if (owCombat && owCombat.enemies) {
      for (const e of owCombat.enemies) if (miniInFight(e)) return { kind: 'mini', id: e.id, name: e.name };
    }
    return null;
  }

  function setActive(on) {
    if (on === active) return;
    active = on;
    document.body.classList.toggle('shBossFocus', on);
  }

  function update(dt) {
    let f = null;
    try { f = detect(); } catch (e) { f = null; }
    if (f) { current = f; releaseT = 0.6; setActive(true); return; }
    if (active) {
      // short grace so a one-frame gap (target swap, snapshot gap) doesn't flicker the HUD back in
      releaseT -= dt;
      if (releaseT <= 0 || !playerUp()) {
        lastEnd = { boss: current, reason: !playerUp() ? 'player_dead' : (current && bossDead(current) ? 'killed' : 'left_or_reset') };
        current = null; setActive(false);
      }
    }
  }
  function bossDead(c) {
    try {
      if (c.kind === 'group') { const gb = (getGroupBosses() || []).find((g) => g && g.boss && g.boss.id === c.id); return !!gb && !gb.boss.alive; }
      const e = owCombat && owCombat.enemies && owCombat.enemies.find((x) => x.id === c.id); return !!e && !e.alive;
    } catch (er) { return false; }
  }

  return {
    update,
    state: () => ({ active, boss: current, lastEnd, bodyClass: document.body.classList.contains('shBossFocus') }),
  };
}
