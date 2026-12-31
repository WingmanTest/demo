import { QuestEngine, computeVereuOutcome, createBerricEncounter, createMixedProgressParty, Z12FinalReprieveController } from 'sh/quest_engine';
import { combatCues } from './combatCues15.js?v=1';
import {hazardArt} from './hazards15.js?v=45iron';
import {dressField} from './waystones15.js?v=1';
import * as THREE from 'three';
import { millrun } from './millrun15.js?v=3fall';
import { CFG } from 'sh/config';
import { DBG, fatal } from 'sh/debug';
import { bus } from 'sh/events';
import { combatFeedback } from './combatFeedback.js?v=4finish';
import { clamp } from 'sh/util';
import { loadLevel } from 'sh/level';
import { createGfx } from 'sh/gfx';
import { CameraRig } from 'sh/camera';
import { buildWorld } from 'sh/world';
import { loadEnv } from 'sh/env';
import { Telegraphs } from 'sh/combat';
import { Player } from 'sh/player';
import { FoeManager } from 'sh/enemies';
import { Input } from 'sh/input';
import { UI } from 'sh/ui';
import { Quest } from 'sh/quest';
import { Targeting } from 'sh/targeting';
import { DeathFlow } from 'sh/deathflow';
import { Collapse } from 'sh/collapse';
import { loadBurdenModel } from 'sh/burden';
import { Multiplayer } from 'sh/mp';
import { initMusic } from 'sh/music';
import { createFootsteps } from 'sh/footsteps';
import { createPerfExport } from 'sh/perf_export';
import { createAudioSfx } from 'sh/audio_sfx';
import { createSaveSync } from 'sh/save_sync';
import { initVoice } from 'sh/voice';
import { DayNightCycle } from 'sh/daynight';
import { OpenWorldLevel, OpenWorldBuilder } from 'sh/openworld';
import { ZONES } from 'sh/openworld_data';
import { createRoadStops } from 'sh/road_stops';
import { createSouthernRoad } from './southern_road.js';
import { createBellorn } from './bellorn.js';
import { createSouthernOrlain } from './southern_orlain.js';
import { createTheSix, consumePhase46CheckpointUrl } from './the_six.js';
import { createRpg } from 'sh/rpg';
import { createSkills } from 'sh/skills';
import { createNavMap } from 'sh/nav_map';
import { createStoryVein } from 'sh/story_vein';
import { createSocial } from 'sh/mmo_social';
import { createLastStand } from './lastStand.js?v=1';
import { createOwCombat } from 'sh/ow_combat';
import { createOwBoss } from 'sh/ow_boss';
import { getExtraZoneBosses } from 'sh/zone_templates';
import { createCorrickFill } from 'sh/corrick_fill';
import { createBossFocus } from 'sh/boss_focus';
import { createShrines } from 'sh/ow_shrines';
import { createRoamersCaches } from 'sh/ow_roamers_caches';
import { createCoop } from 'sh/ow_coop';
import { createTrade } from 'sh/ow_trade';
import { createEventSync } from 'sh/ow_event_sync';

function setupOpenWorldHud(isOpenWorld, ow, dayNight, player, level, camera, ui) {
  const btn = document.getElementById('owbtn');
  const drawer = document.getElementById('owdrawer');
  const endOw = document.getElementById('enterow');
  if (endOw) endOw.onclick = () => { const u = new URL(location.href); u.searchParams.set('world', '1'); u.searchParams.delete('at'); location.href = u.toString(); };
  if (!btn || !drawer) return { update() {} };

  if (!isOpenWorld) {
    btn.innerHTML = 'Aderren<small>Explore Z1–Z12</small>';
    btn.onclick = () => { const u = new URL(location.href); u.searchParams.set('world', '1'); u.searchParams.delete('at'); location.href = u.toString(); };
    return { update() {} };
  }

  // Hide prologue compass so it doesn't overlap the Open World HUD pill
  const tr = document.getElementById('tr');
  if (tr) tr.style.display = 'none';

  const renderDrawer = () => {
    const curZ = ow.currentZone || ZONES[0];
    const times = [['dawn', 'Sunrise'], ['day', 'Day'], ['sunset', 'Sunset'], ['night', 'Night']];
    drawer.innerHTML =
      '<h5>Time of Day (10m Flowing Cycle)</h5><div class="owrow">' +
      times.map(([k, lbl]) => '<button class="owchip" data-time="' + k + '"><b>' + lbl + '</b></button>').join('') +
      '</div><h5>Aderren Zones (Open Travel · Lv 1–60)</h5><div class="owrow">' +
      ZONES.map((z) => '<button class="owchip' + (z.id === curZ.id ? ' act' : '') + '" data-zone="' + z.id + '"><b>' + z.id + ' · ' + z.name + '</b><span>' + z.act + ' · Lv ' + z.levels[0] + '–' + z.levels[1] + (z.passCorridor ? ' · Mountain Pass' : '') + '</span></button>').join('') +
      '</div><div class="owrow"><button class="owchip" data-prologue="1"><b>Return to Aulder’s Crook</b><span>When Moss Lay Sleeping</span></button><button class="owchip" data-close="1"><b>Close</b></button></div>';
    drawer.querySelectorAll('[data-time]').forEach((el) => { el.onclick = () => { dayNight.setTime(el.dataset.time); ui.toast('Time: ' + el.textContent); drawer.classList.remove('on'); }; });
    drawer.querySelectorAll('[data-zone]').forEach((el) => {
      el.onclick = () => {
        const sp = ow.getSpawn(el.dataset.zone);
        player.teleport(sp.x, sp.z, Math.PI);
        camera.y = level.terrainY(sp.x, sp.z);
        ui.toast(sp.zone.name + ' (Lv ' + sp.zone.levels[0] + '–' + sp.zone.levels[1] + ')');
        drawer.classList.remove('on');
      };
    });
    const pBtn = drawer.querySelector('[data-prologue]');
    if (pBtn) pBtn.onclick = () => { const u = new URL(location.href); u.searchParams.delete('world'); u.searchParams.delete('zone'); u.searchParams.delete('mode'); location.href = u.toString(); };
    const cBtn = drawer.querySelector('[data-close]');
    if (cBtn) cBtn.onclick = () => drawer.classList.remove('on');
  };

  btn.onclick = () => { if (drawer.classList.contains('on')) drawer.classList.remove('on'); else { renderDrawer(); drawer.classList.add('on'); } };

  let lastZoneId = '';
  let lastSealedT = -10;
  return {
    update(time, zNow, py) {
      if (zNow && zNow.id !== lastZoneId) {
        lastZoneId = zNow.id;
        ui.toast(zNow.name + ' · Lv ' + zNow.levels[0] + '–' + zNow.levels[1]);
      }
      if (level.sealedHit && time - lastSealedT > 4) {
        lastSealedT = time;
        ui.toast(level.sealedHit.note);
        level.sealedHit = null;
      }
      if (zNow) {
        btn.innerHTML = zNow.id + ' · ' + zNow.name.split('&')[0].trim() + '<small>Lv ' + zNow.levels[0] + '–' + zNow.levels[1] + ' · ' + dayNight.label + ' · ' + py.toFixed(1) + 'm</small>';
      }
    }
  };
}

import {createHero,editing,leaveChair} from './creator33.js?v=34fit';
import {initial,savedLook,raceOf,encode,decode} from './identity33.js?v=33';
import {loadParts,styleRig} from './visage33.js?v=34fit';

async function boot() {
  const isOpenWorld = DBG.qs.get('world') === '1' || DBG.qs.get('mode') === 'open_world' || DBG.qs.has('zone');
  // No prologue timer, controls, world renderer or room connection until confirmation.
  let look=savedLook();
  if(!look&&!isOpenWorld&&!window.__partyTp&&!window.__arriveFromPrologue)look=await createHero();
  look??=initial();
  const bank=loadParts().catch(error=>{console.warn('[appearance] fallback',error);return null});
  if (DBG.safe) document.documentElement.classList.add('sim');
  const V = DBG.qs.get('v') || '1';
  document.body.classList.toggle('world20', isOpenWorld);
  const level = isOpenWorld ? new OpenWorldLevel() : await loadLevel('./levels/prologue.json?names=ader1&v=' + V);
  const gfx = createGfx(document.getElementById('stage'), DBG.qs);
  const camera = new CameraRig(gfx);
  let env = null, world = null, dayNight = null, ow = null;
  if (isOpenWorld) {
    gfx.backdrop.visible = false;
    dayNight = new DayNightCycle(gfx, DBG.qs);
    ow = new OpenWorldBuilder(gfx, level, dayNight);
  } else {
    // free CC0 environment kit (levels/prologue_env.json). ?env=0 or any failure keeps the greybox world.
    if (DBG.qs.get('env') !== '0') { try { env = await loadEnv(gfx, level, V, DBG.qs); } catch (e) { console.warn('[env] kit failed, greybox world:', e); env = null; } }
    world = buildWorld(gfx, level, env ? env.hide : null);
  }
  const ui = new UI(); ui.setProjector((x, y, z, out) => camera.worldToScreen(x, level.terrainY(x, z) + y, z, out));
  const input = new Input(); input.camera = camera;   // slow world drags orbit the camera (input.js -> camera.orbitDrag)
  const tele = new Telegraphs(gfx, level);
  const player = new Player(gfx, level, tele, { god: DBG.god });
  player.race=raceOf(look);
  player.look=look;
  // Burden (animated player model). Loads in parallel with the rest of boot; any failure keeps the placeholder capsule.
  let burdenModel = null;
  const burdenInfo = { race: player.race, state: DBG.qs.has('nomodel') ? 'skipped' : 'loading', texMode: '', err: '' };
  const burdenP = DBG.qs.has('nomodel') ? Promise.resolve() : loadBurdenModel(gfx, { race: player.race, forceJpg: DBG.qs.has('jpg'), base: DBG.qs.get('burdenbase') || undefined })
    .then(async b=>{
      const parts=await bank;
      b.preserveBase();
      b.stylePeer=(peer,code)=>{
        if(!peer||peer.lookCode===code)return;
        const choice=decode(code);if(!choice)return;
        styleRig(peer.inner,parts,choice);peer.lookCode=code;
      };
      b.stylePeer(b,encode(player.look));
      burdenModel=b;player.attachBurden(b); Object.assign(burdenInfo, { state: 'ok', texMode: b.texMode, ms: b.loadMs, scale: b.scale, naturalH: b.naturalH, parts: b.parts }); })
    .catch((e) => { burdenInfo.state = 'failed'; burdenInfo.err = String(e && e.message || e); console.warn('[burden] load failed, keeping the capsule:', e); });
  // Phase 4.2: persistent QuestEngine + RPG initialized across both Prologue and Open World.
  let p46CheckpointInfo = null;
  if (isOpenWorld && DBG.qs.has('p46_checkpoint')) {
    p46CheckpointInfo = consumePhase46CheckpointUrl(DBG.qs);
    if (p46CheckpointInfo?.race && player) player.race = p46CheckpointInfo.race;
  }
  const questEngine = window.__questEngine || new QuestEngine({ bus });
  questEngine.bus = bus;
  window.__questEngine = questEngine;
  questEngine.load(player.race);
  questEngine.syncRace(player.race);
  questEngine.loadPack('./src/data/03b_prologue_zone1_data.json').catch(() => {});

  // Reload guard BEFORE road transition: if First Reprieve already completed, forward directly to Southern Road dawn.
  if (!isOpenWorld && (questEngine.state.flags.flag_first_reprieve_seen || questEngine.state.flags.flag_prologue_done) && !DBG.at && !DBG.qs.has('tp')) {
    questEngine.recordEvent('prologue:reload_forward_to_dawn', {
      flag_first_reprieve_seen: !!questEngine.state.flags.flag_first_reprieve_seen,
      flag_prologue_done: !!questEngine.state.flags.flag_prologue_done,
    });
    try { sessionStorage.setItem('sh_arrive_ow', '1'); } catch (e) {}
    const u = new URL(location.href);
    u.searchParams.set('world', '1'); u.searchParams.set('arrive', 'prologue');
    for (const k of ['at', 'zone', 'mode', 'tp']) u.searchParams.delete(k);
    location.replace(u.toString());
    return;
  }

  let rpg = null, roadStops = null;
  const startEmptyHanded = !isOpenWorld && !questEngine.state.flags.flag_pro_sword_granted && !questEngine.state.flags.flag_prologue_done;
  try {
    rpg = createRpg({ player, ui, emptyHandedStart: startEmptyHanded });
    questEngine.rpg = rpg;
    questEngine.migrateLegacySaves();
  } catch (e) { console.warn('[rpg] skipped:', e); }

  // Legacy migration runs after the first reload guard above. If it marked this character's prologue complete,
  // continue that character in the open world instead of leaving them in a prologue where Morveth's death cannot count.
  if (!isOpenWorld && (questEngine.state.flags.flag_first_reprieve_seen || questEngine.state.flags.flag_prologue_done) && !DBG.at && !DBG.qs.has('tp')) {
    questEngine.recordEvent('prologue:reload_forward_to_dawn', {
      flag_first_reprieve_seen: !!questEngine.state.flags.flag_first_reprieve_seen,
      flag_prologue_done: !!questEngine.state.flags.flag_prologue_done,
      afterMigration: true,
    });
    try { sessionStorage.setItem('sh_arrive_ow', '1'); } catch (e) {}
    const u = new URL(location.href);
    u.searchParams.set('world', '1'); u.searchParams.set('arrive', 'prologue');
    for (const k of ['at', 'zone', 'mode', 'tp']) u.searchParams.delete(k);
    location.replace(u.toString());
    return;
  }

  if (!isOpenWorld) questEngine.ensurePrologueActive(player.race);

  const foes = isOpenWorld ? { list: [], boss: { targetable: false, state: 'idle', hp: 1, maxHp: 1 }, update() {}, dropAggro() {}, resetLiving() {}, setAuthority() {}, engaged() { return false; } } : new FoeManager(gfx, level, tele);
  const quest = isOpenWorld ? { checkpoint: { x: 0, z: 0, yaw: Math.PI }, onTap() { return false; }, update() {}, refresh() {}, setCheckpoint() {} } : new Quest(gfx, level, player, foes, ui, camera, questEngine, rpg);
  const death = new DeathFlow({ player, ui, foes, quest, camera, questEngine });
  const collapse = isOpenWorld ? { update() {}, start() {} } : new Collapse(gfx, level, world, player, camera, ui);
  const targeting = new Targeting(gfx, level); targeting.foes = foes;
  foes.localPlayer = player;
  const ctx = { player, foes, camera, level, tele, targeting, input };
  // online multiplayer (Photon). ?mp=0 or any failure keeps the exact single-player game.
  // open world is shared too: same Photon multiplayer, in its own shared open-world room (see net.js), so prologue players and open-world players stay apart
  const mp = (CFG.net.enabled && DBG.qs.get('mp') !== '0') ? new Multiplayer({ gfx, level, camera, ui, player, foes, tele, quest, death, ctx, qs: DBG.qs, getBurden: () => burdenModel, openWorld: isOpenWorld }) : null;
  let scriptedPrologueArrival = false, onOpeningRoad = false;
  if (isOpenWorld) {
    const sp = ow.getSpawn(DBG.qs.get('zone') || 'Z1');
    const tpq = (DBG.qs.get('tp') || '').split(',').map(Number);
    const hasPartyTp = tpq.length === 2 && tpq.every((v) => isFinite(v));
    // Valid scripted Prologue completion arrival requires persisted milestones + confirmed First Reprieve.
    // A stale ?tp= destination must never override a valid scripted arrival on the Southern Road.
    const canComplete = questEngine.canCompletePrologue();
    const pendingDawnCommit = !!(canComplete && !questEngine.state.flags.flag_prologue_done);
    const explicitPrologueArrival = !!(canComplete && (window.__arriveFromPrologue || DBG.qs.get('arrive') === 'prologue'));
    scriptedPrologueArrival = !!((pendingDawnCommit || explicitPrologueArrival) && !DBG.qs.has('zone'));
    if (scriptedPrologueArrival) {
      onOpeningRoad = true;
      player.teleport(-650, 1580, Math.PI);
      player.fullRestore();
      player.locked = false;
      questEngine.recordPrologueComplete(rpg);
    } else if (hasPartyTp) {
      // Party fast travel from another map: spawns beside party member without granting Prologue completion or story flags.
      player.teleport(tpq[0] + 2, tpq[1] + 2, Math.PI);
      window.__partyTravel = { x: tpq[0], z: tpq[1] };
    } else if (!DBG.qs.has('zone') && questEngine.getSouthernRoadReloadSpawn()) {
      // Reload along the Southern Road arc (Phase 4.2/4.3 milestones): keep player on the Southern Road, never Dunwold (-650, 1180) or Prologue.
      const srSpawn = questEngine.getSouthernRoadReloadSpawn();
      onOpeningRoad = !!srSpawn.dawn;
      player.teleport(srSpawn.x, srSpawn.z, Math.PI);
      player.fullRestore();
      player.locked = false;
      questEngine.recordEvent('prologue:reload_dawn_continuity', { x: srSpawn.x, z: srSpawn.z, reason: srSpawn.reason });
    } else {
      player.teleport(sp.x, sp.z, Math.PI);
    }
    if (mp) mp.spawnAt = { x: player.x, z: player.z };   // shared spawn: later arrivals stand beside players already here instead of inside them
    // Keep explicit lighting previews and ordinary world travel independent.
    if (onOpeningRoad && !DBG.qs.has('time')) dayNight.setTime('dawn');
    ow.update(0, player.x, player.z);
    dayNight.update(0);
    const trk = document.getElementById('tracker'); if (trk) trk.style.display = 'none';
  }
  const owHud = setupOpenWorldHud(isOpenWorld, ow, dayNight, player, level, camera, ui);
  // Corrick south road stops (Mabry Tull, Rusk): open world only, self-contained in road_stops.js
  // Core RPG & economy engine is now initialized above for both Prologue and Open World.
  // Skills & combat math engine (damage/crit/mitigation, DoTs/HoTs, debuffs, ally buffs, cooldowns): open world only, pure math.
  let skills = null;
  if (isOpenWorld && rpg) { try { skills = createSkills({ rpg, player }); } catch (e) { console.warn('[skills] skipped:', e); } }
  // The opening shows the actual item. The Burden class remaps the legacy starter
  // to a hammer in ordinary free roam. Keep skill selection and saved equipment intact.
  const fittingP = rpg ? Promise.all([burdenP, import('./gear20/world.js?v=22carry')])
    .then(([, kit]) => {
      if (burdenModel?.texMode === 'human13') {
        kit.fitWorld(burdenModel, rpg, onOpeningRoad ? null : skills, gfx);
      }
    }).catch(error => console.warn('[equipment] retaining base rig', error)) : burdenP;
  if (isOpenWorld && rpg) { try { roadStops = createRoadStops({ gfx, level, player, ui, camera, rpg, skills, questEngine }); } catch (e) { console.warn('[road stops] skipped:', e); } }
  // Top-left town compass arrow + zoomable travel map: open world only, self-contained in nav_map.js (prologue untouched).
  let navMap = null;
  if (isOpenWorld) { try { navMap = createNavMap({ player, camera, ui, west:ow.west }); } catch (e) { console.warn('[nav map] skipped:', e); } }
  // MMO social layer (player nameplates, quick-chat/emotes, party, party dots on the map): open world only, in mmo_social.js.
  let social = null;
  // social + party also run in the prologue so party members can see each other across maps and fast travel (party strip only matters there)
  try { social = createSocial({ mp, player, camera, level, rpg, skills, navMap, ui, isOpenWorld }); } catch (e) { console.warn('[social] skipped:', e); }
  // Open-world combat, skills & loot loop (enemy camps on the southern Corrick road): open world only, in ow_combat.js.
  let owCombat = null;
  if (!mp) { const cs = document.getElementById('netstat'); if (cs) cs.style.display = 'none'; }
  const music = initMusic(DBG.qs); // v15: ambient walking track, starts on first tap
  let footsteps = null; // subtle footstep SFX (footsteps.js), created once music exists so it shares the unlocked context
  const voice = initVoice(music, DBG.qs); quest.voice = voice; // v16: Homesteader intro voice (shares the music context)
  if (mp) mp.socialLabels = !!(isOpenWorld && social);
  window.__game = { questEngine, owCombat, social, rpg, skills, roadStops, navMap, isOpenWorld, ow, dayNight, music, voice, env, mp, burdenInfo, targeting, CFG, level, gfx, camera, world, ui, input, tele, player, foes, quest, death, collapse, ctx };

  // enemy bars
  const bars = new Map(); for (const f of foes.list) bars.set(f, ui.makeFoeBar(f.kind === 'boss'));
  // open-world enemies join foes.list after the prologue foe bars are built (they carry their own nameplates in ow_combat.js)
  if (isOpenWorld && rpg && skills) { try { owCombat = createOwCombat({ gfx, level, player, camera, ui, rpg, skills, foes, targeting, input, death }); owCombat.setCtx(ctx); } catch (e) { console.warn('[ow combat] skipped:', e); } }

  window.__game.owCombat = owCombat;
  if (owCombat) death.field = createLastStand({ death, player, skills, owCombat, mp, social, roadStops, ui, input });
  let feedback;
  if (DBG.qs.get('combatfx') !== '0') {
    try { feedback = window.__game.combatFX = combatFeedback(window.__game, DBG.qs); }
    catch (err) { console.warn('[combat feedback] skipped', err); }
  }
  // Main-story vein (Act I: The Hunt for Death) across Z1: Mabry -> Rusk -> Corrick market -> Pine-Hush Hollow -> Peat-Rack Cut.
  let storyVein = null;
  if (isOpenWorld && rpg && roadStops) { try { storyVein = createStoryVein({ player, camera, ui, rpg, roadStops, navMap, level, questEngine }); } catch (e) { console.warn('[story vein] skipped:', e); } }
  window.__game.storyVein = storyVein;
  // shared open-world enemies: the room master simulates them, everyone else mirrors its snapshots (ow_combat.js setNet)
  if (owCombat && mp && owCombat.setNet) { try { const h = mp.owNet(); owCombat.setNet(h); mp.owOut = (d, nr) => { if (h.onMsg) h.onMsg(d, nr); }; } catch (e) { console.warn('[ow sync] skipped:', e); } }
  // Z1 group encounter: Cullane Grist at Peat-Rack Cut (ow_boss.js). Created after the enemy sync wiring so it can share mp.owOut for its ow_b_* messages.
  let owBoss = null;
  if (isOpenWorld && owCombat && rpg && skills) { try { owBoss = createOwBoss({ gfx, level, player, camera, ui, rpg, skills, foes, targeting, owCombat, storyVein, mp }); } catch (e) { console.warn('[ow boss] skipped:', e); } }
  window.__game.owBoss = owBoss;
  // Corrick (Z1) life & gap fill: labeled placeholder blocks, rigged NPCs, short side quests & shared events (corrick_fill.js).
  let corrickFill = null;
  if (isOpenWorld && owCombat && rpg) { try { corrickFill = createCorrickFill({ world: ow, roadCast: roadStops?.cast, gfx, level, player, camera, ui, rpg, owCombat, navMap, mp }); } catch (e) { console.warn('[corrick fill] skipped:', e); } }
  window.__game.corrickFill = corrickFill;
  if(corrickFill)player.visitBarber=()=>{
    if(!player.alive||player.locked||editing)return;
    createHero({barber:true,equipment:rpg.getEquipment(),apply:choice=>{
      player.look=choice;player.race=raceOf(choice);
      burdenModel?.stylePeer?.(burdenModel,encode(choice));
      ui.toast('Appearance saved');
    }});
  };
  // Extra Z1 group bosses (Darragh Pell at Millrun — 10-min rolling timer after quest)
  const extraBosses = [];
  if (isOpenWorld && owCombat && rpg && skills) {
    for (const bdef of getExtraZoneBosses('Z1')) {
      try {
        const qId = bdef.config && bdef.config.questId;
        const inst = createOwBoss({
          gfx, level, player, camera, ui, rpg, skills, foes, targeting, owCombat, storyVein, mp,
          bossDef: bdef,
          isQuestDone: qId ? () => !!(corrickFill && corrickFill.isQuestDone && corrickFill.isQuestDone(qId)) : null,
          onBossKilled: (id) => (corrickFill && corrickFill.onBossKilled ? corrickFill.onBossKilled(id) : null),
        });
        extraBosses.push(inst);
      } catch (e) { console.warn('[ow extra boss] skipped:', e); }
    }
  }
  const cues = owCombat && combatCues(gfx,level,player,owCombat,[owBoss,...extraBosses].filter(Boolean));
  const fitMillrun = ow && owCombat ? millrun(ow, owCombat, extraBosses, gfx, level, player) : null;
  window.__game.owBoss2 = extraBosses[0] || null;
  window.__game.gearPerks = owCombat ? owCombat.gearPerks : null;
  // Boss-fight focus fade: HUD fades away except health, skills, joystick and the boss bar while fighting a boss (local only).
  let bossFocus = null;
  if (isOpenWorld && owCombat) { try { bossFocus = createBossFocus({ player, owCombat, death, getGroupBosses: () => window.__game.owBosses || [owBoss].filter(Boolean) }); } catch (e) { console.warn('[boss focus] skipped:', e); } }
  window.__game.bossFocus = bossFocus;
  window.__game.owBosses = [owBoss, ...extraBosses].filter(Boolean);
  // Zone 1 wild shrines, field campfires & timed world buffs (ow_shrines.js): gameplay only, placeholder props with a renderer hook for Astra.
  let shrines = null;
  if (isOpenWorld && owCombat) { dressField(gfx); hazardArt(owCombat.hazards,gfx,level); }
  if (isOpenWorld && rpg && owCombat) {
    try {
      shrines = createShrines({ gfx, level, player, rpg, ui, camera, conditions: owCombat.conditions, owCombat, owBosses: () => window.__game.owBosses || [], foes, music, navMap });
    } catch (e) { console.warn('[shrines] skipped:', e); }
  }
  window.__game.shrines = shrines;
  // Zone 1 rare roamers & hidden caches (ow_roamers_caches.js): 1 rare roamer + 2 hidden caches across Zone 1, 15-minute respawns, no map spoilers.
  let roamersCaches = null;
  if (isOpenWorld && rpg && owCombat) {
    try {
      roamersCaches = createRoamersCaches({ gfx, level, player, rpg, ui, camera, owCombat, music, navMap });
    } catch (e) { console.warn('[roamers/caches] skipped:', e); }
  }
  window.__game.roamersCaches = roamersCaches;
  // Co-op perks (ow_coop.js): shared quest kill credit, party XP bonus, rally ping. Gameplay only; placeholder rally beacon with registerRallyRenderer hook.
  let coop = null;
  if (isOpenWorld && rpg && owCombat) {
    try { coop = createCoop({ gfx, level, player, camera, ui, rpg, social, mp, owCombat, navMap }); } catch (e) { console.warn('[coop] skipped:', e); }
  }
  window.__game.coop = coop;
  let trade = null;
  if (isOpenWorld && rpg) {
    try { trade = createTrade({ mp, rpg, social, ui }); } catch (e) { console.warn('[trade] skipped:', e); }
  }
  window.__game.trade = trade;
  let eventSync = null;
  if (isOpenWorld && rpg) {
    try { eventSync = createEventSync({ mp, rpg }); } catch (e) { console.warn('[eventSync] skipped:', e); }
  }
  window.__game.eventSync = eventSync;
  let southernRoad = null;
  if (isOpenWorld && rpg) {
    try {
      southernRoad = createSouthernRoad({ gfx, level, player, ui, camera, rpg, questEngine, owCombat, eventSync, roadStops, mp });
      if (roadStops && roadStops.setFiveSprigsTurnInHandler) {
        roadStops.setFiveSprigsTurnInHandler(() => southernRoad.runFiveSprigsTurnInDialogue());
      }
    } catch (e) { console.warn('[southernRoad] skipped:', e); }
  }
  window.__game.southernRoad = southernRoad;
  let bellorn = null;
  if (isOpenWorld && rpg) {
    try {
      bellorn = createBellorn({
        gfx, level, player, ui, camera, rpg, questEngine, owCombat,
        roadStops, storyVein, corrickFill, berricBoss: extraBosses[0] || null, mp,
      });
    } catch (e) { console.warn('[bellorn] skipped:', e); }
  }
  window.__game.bellorn = bellorn;
  let southernOrlain = null;
  if (isOpenWorld && questEngine && owCombat && rpg) {
    try {
      southernOrlain = createSouthernOrlain({
        gfx, level, player, ui, rpg, questEngine, owCombat, owBoss,
        westernReach: ow?.west || null, storyVein, corrickFill, mp,
      });
    } catch (e) { console.warn('[southernOrlain] skipped:', e); }
  }
  window.__game.southernOrlain = southernOrlain;
  let theSix = null;
  if (isOpenWorld && questEngine && rpg) {
    try {
      theSix = createTheSix({
        gfx, level, player, ui, rpg, questEngine, storyVein, bellorn, southernOrlain, corrickFill, mp,
      });
      if (p46CheckpointInfo?.applied && p46CheckpointInfo?.position && player?.teleport) {
        player.teleport(p46CheckpointInfo.position.x, p46CheckpointInfo.position.z, p46CheckpointInfo.position.yaw);
        if (p46CheckpointInfo.race) player.race = p46CheckpointInfo.race;
        theSix.restoreFromSave();
      }
    } catch (e) { console.warn('[theSix] skipped:', e); }
  }
  window.__game.theSix = theSix;
  let dunwoldArt = null;
  if (southernOrlain && ow?.west) {
    let disposed = false;
    const stop = () => {
      disposed = true;
      dunwoldArt?.dispose();
      dunwoldArt = null;
      bus.off('southernOrlain:cleanup', stop);
    };
    bus.on('southernOrlain:cleanup', stop);
    import('./orlain45.js').then(({createOrlainArt}) => {
      if (!disposed) dunwoldArt = createOrlainArt(gfx, ow.west, southernOrlain, player);
    }).catch(e => console.warn('[Dunwold] using original cave art', e));
  }
  // The road controller owns all quest and encounter state. Load the cast only
  // in the overworld, after the appearance bank and untouched rig are ready.
  let ithvalArt = null;
  function stopIthvalArt(error) {
    const failed=ithvalArt;
    ithvalArt=null;
    try { failed?.dispose(); } catch (e) { console.warn('[Ithval] cleanup',e); }
    console.warn('[Ithval] retaining normal camera',error);
  }
  if (isOpenWorld && !DBG.qs.has('nomodel')) {
    Promise.all([import('./ithvalBinding46.js'),bank,burdenP]).then(([{bindIthval},parts])=>{
      if (parts && burdenModel) ithvalArt=bindIthval({gfx,ow,playerModel:burdenModel,parts,player});
    }).catch(e=>console.warn('[Ithval] visual module unavailable',e));
  }
  let bellornArt = null;
  if (bellorn && corrickFill && !DBG.qs.has('nomodel')) {
    Promise.all([import('./bellornArt44.js'),bank,burdenP]).then(([{mountBellornArt},parts])=>{
      if(!parts||!burdenModel)return;
      bellornArt=mountBellornArt({theSix,bellorn,corrickFill,roadStops,ow,playerModel:burdenModel,parts,gfx,level,player,questEngine});
    }).catch(e=>console.warn('[Bellorn art] retaining defaults',e));
  }
  let southernArt = null;
  if (southernRoad && roadStops && !DBG.qs.has('nomodel')) {
    Promise.all([import('./southernArt43.js'), bank, burdenP])
      .then(([{ mountSouthernArt }, parts]) => {
        if (!burdenModel || !parts) return;
        southernArt = mountSouthernArt({
          actors: southernRoad.actors, playerModel: burdenModel, parts, gfx, fen: roadStops.fen,
        });
        if (southernArt) bus.on('quest:cue', event => southernArt?.cue(event));
      })
      .catch(error => console.warn('[southern art] keeping fallback', error));
  }
  if (navMap && navMap.setBossSource) {
    navMap.setBossSource(() => {
      const list = [];
      for (const gb of window.__game.owBosses) if (gb && gb.getMapMarker) list.push(gb.getMapMarker());
      if (owCombat && owCombat.getMiniBosses) list.push(...owCombat.getMiniBosses());
      return list;
    });
  }
  try { footsteps = createFootsteps({ music, player, ui, isOpenWorld, qs: DBG.qs }); window.__game.footsteps = footsteps; } catch (e) { console.warn('[footsteps] skipped:', e); }
  const perfExport = createPerfExport({
    renderer: gfx.renderer,
    getScene: () => !isOpenWorld ? 'crook' : (ow?.west?.inside && ow?.west?.active ? 'cave:' + ow.west.active.id : (Math.hypot(player.x + 650, player.z - 980) < 160 ? 'bellorn' : (level?.zoneAt ? (level.zoneAt(player.x, player.z)?.id || 'road') : 'road'))),
    getActors: () => {
      let n = 1;
      if (mp) for (const r of mp.remotes.values()) if (r.have && r.actor?.root?.visible !== false) n++;
      if (owCombat) for (const e of owCombat.enemies) if (e.alive && e.group?.visible) n++;
      return n;
    },
    getPeers: () => mp ? mp.remotes.size : 0,
  });
  window.__game.perfExport = perfExport;
  let sfx = null;
  try { sfx = createAudioSfx({ music, footsteps, player, isOpenWorld, qs: DBG.qs }); window.__game.sfx = sfx; if(ow)ow.west.sfx=sfx; } catch (e) { console.warn('[sfx] skipped:', e); }
  let saveSync = null;
  try { saveSync = createSaveSync(); window.__game.saveSync = saveSync; } catch (e) { console.warn('[saveSync] skipped:', e); }
  // boss death -> persist flag_pro_morveth_slain separately -> collapse -> scripted death (bypasses One More Breath)
  let collapseTriggered = false;
  const triggerCollapseSequence = async (recovered = false) => {
    if (collapseTriggered) return;
    collapseTriggered = true;
    questEngine.recordPrologueMorvethSlain();
    if (!recovered) {
      const defeatLine = "Wait. You bleed warm... and yet the Waiting did not claim you. The Frozen Sovereign will want to see what hides in your shadow.";
      questEngine.recordEvent('prologue:morveth_defeat', { boss: CFG.boss.name, line: defeatLine });
      ui.toast(defeatLine);
      camera.shake(0.25, 0.6);
      await new Promise((r) => setTimeout(r, CFG.collapse.delayAfterBossDeath * 1000));
    } else {
      questEngine.recordEvent('prologue:reload_resume_collapse', {
        flag_pro_morveth_slain: true,
        flag_first_reprieve_seen: false,
      });
      ui.toast('The bone-pile groans overhead...');
      camera.shake(0.25, 0.6);
      await new Promise((r) => setTimeout(r, 400));
    }
    if (death.state !== 'alive' && death.state !== 'lastStand') return;
    player.locked = true; ui.hideHint();
    questEngine.recordEvent('prologue:collapse_start', { recovered, deathState: death.state });
    collapse.start(() => {
      player.locked = false;
      questEngine.recordEvent('prologue:collapse_impact', { deathState: death.state });
      death.startScripted();
    });
  };
  bus.on('foeDied', (d) => {
    if (isOpenWorld || !d?.foe || d.foe.kind !== 'boss') return;
    if (!quest.isEligibleForMorvethKill?.(d.foe)) {
      questEngine.recordEvent('prologue:morveth_kill_ignored_ineligible', {
        x: +player.x.toFixed(2),
        z: +player.z.toFixed(2),
        accepted: !!quest.accepted,
        satchelFound: !!quest.satchelFound,
        bossSeen: !!quest.bossSeen,
      });
      return;
    }
    triggerCollapseSequence(false);
  });
  // Reload recovery: Morveth already slain, First Reprieve not yet seen -> cannot skip scene
  if (!isOpenWorld && questEngine.state.flags.flag_pro_morveth_slain && !questEngine.state.flags.flag_first_reprieve_seen && !DBG.at) {
    if (foes.boss) { foes.boss.hp = 0; foes.boss.state = 'dead'; foes.boss.deadT = 9; }
    player.teleport(0, -104, Math.PI);
    camera.y = level.terrainY(0, -104);
    quest.refresh();
    const waitIntroThenCollapse = () => {
      if (window.__introActive) { setTimeout(waitIntroThenCollapse, 150); return; }
      triggerCollapseSequence(true);
    };
    setTimeout(waitIntroThenCollapse, 250);
  }
  bus.on('playerLanded', () => camera.shake(0.035, 0.08));
  bus.on('playerHit', () => camera.shake(0.09, 0.15));
  bus.on('foeWoke', (d) => { if (d.foe.kind === 'boss') camera.shake(0.18, 0.9); });
  let lockedToastT = 0;

  // debug start positions (?at=)
  if (!isOpenWorld && DBG.at) {
    const spots = { pocket_a: [0.4, -33, 'pocket_a'], pocket_b: [1.6, -55, 'pocket_b'], pocket_c: [0.8, -78, 'pocket_c'], arena: [0, -95, 'arena'] };
    const s = spots[DBG.at];
    if (s) { quest.accepted = true; level.gate.open = true; quest.reachedHouse = true; player.teleport(s[0], s[1], Math.PI); quest.setCheckpoint(s[0], s[1], Math.PI, true); camera.y = level.terrainY(s[0], s[1]); quest.refresh(); }
    if (DBG.at === 'arena' || DBG.at === 'pocket_c') { for (const f of foes.list) if (f.pocket === 'pocket_a' || f.pocket === 'pocket_b') f.hp = 0, f.state = 'dead', f.deadT = 9; }
    if (DBG.at === 'arena') { for (const f of foes.list) if (f.pocket === 'pocket_c') f.hp = 0, f.state = 'dead', f.deadT = 9; }
  }
  if (!isOpenWorld) {   // party fast travel from the open world: ?tp=x,z lands beside the party member
    const tpq = (DBG.qs.get('tp') || '').split(',').map(Number);
    if (tpq.length === 2 && tpq.every((v) => isFinite(v))) { player.teleport(tpq[0] + 1.5, tpq[1] + 1.5, Math.PI); window.__partyTravel = { x: tpq[0], z: tpq[1] }; }
  }

  // ---- sizing ----
  const resize = () => { const w = innerWidth, h = innerHeight; gfx.setSize(w, h); camera.resize(w, h); };
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200)); resize();
  camera.update(0, player.x, level.terrainY(player.x, player.z), player.z);

  // see-through fade holes: player first, then the nearest awake enemies (props in front of them turn see-through)
  const FD = CFG.fade, ndc = { x: 0, y: 0, d: 0 };
  function updateFadeHoles() {
    const H = gfx.FU.uHoles.value; for (const h of H) h.set(0, 0, 0, 0);
    if (DBG.qs.has('nofade')) return;
    camera.worldToNdc(player.x, level.terrainY(player.x, player.z) + 1.0, player.z, ndc); H[0].set(ndc.x, ndc.y, FD.playerRadius, ndc.d);
    const near = foes.list.filter((f) => f.awake && Math.hypot(f.x - player.x, f.z - player.z) < 16).sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z)).slice(0, FD.maxFoes);
    near.forEach((f, i) => { camera.worldToNdc(f.x, level.terrainY(f.x, f.z) + f.height * 0.5, f.z, ndc); H[i + 1].set(ndc.x, ndc.y, f.kind === 'boss' ? FD.bossRadius : FD.foeRadius, ndc.d); });
  }

  // ---- frame loop ----
  const CAP30 = DBG.qs.get('fps30') !== '0', CAP_STEP = 1 / 30; let capAcc = 0, lastRender = performance.now(), lastRendered = performance.now();
  let last = performance.now(), fAcc = 0, fN = 0, fpsShown = 60, lowWin = 0, goodWin = 0, time = 0, started = false;
  const sc = { x: 0, y: 0, vis: false };
  // Optional phone diagnostics. Sample rendered frame intervals, including
  // hitches, before the simulation dt clamp. No recording or network calls.
  const intervals = DBG.qs.get('fps') === 'detail' ? [] : null;
  if (intervals) {
    document.getElementById('fps').classList.add('detail');
    document.addEventListener('visibilitychange', () => {
      intervals.length = 0;
      lastRendered = performance.now();
      fAcc = fN = 0;
    });
  }
  const rot = { x: 0, z: 0 };
  function frame(now) {
    requestAnimationFrame(frame);
    // v14: 30 fps cap (same accumulator approach as Quiet Hours' cinematic cap). ?fps30=0 disables it.
    if (CAP30) {
      capAcc += (now - last) / 1000; last = now;
      if (capAcc + 0.0015 < CAP_STEP) return;            // skip this refresh; time carries over
      capAcc -= CAP_STEP; if (capAcc > CAP_STEP * 2 || capAcc < 0) capAcc = 0;
      let dtAll = Math.min(0.1, (now - lastRender) / 1000); lastRender = now; if (dtAll <= 0) return;
      var dt = Math.min(0.05, dtAll);
    } else {
    var dt = Math.min(0.05, (now - last) / 1000); last = now; if (dt <= 0) return;
    }
    if (intervals && started && now > lastRendered) intervals.push(now - lastRendered);
    fAcc += (now - lastRendered) / 1000; lastRendered = now; fN++;

    if (fAcc >= 1) {
      fpsShown = fN / fAcc; fAcc = 0; fN = 0;
      // v15: adaptive pixel ratio. With the 30 fps cap: drop one step (max -> 1.5 -> 1.25) when fps stays < 26 for ~1 s window;
      // recover one step after ~6 s at >= 29 fps. Without the cap the old v13 rule applies.
      if (CAP30 && now > 4000) {
        const top = gfx.dprMax || 2, steps = [top, 1.5, CFG.world.minDpr].filter((v, i, a) => v <= top && a.indexOf(v) === i);
        let si = steps.findIndex((v) => gfx.dpr >= v - 0.01); if (si < 0) si = steps.length - 1;
        if (fpsShown < 26) { goodWin = 0; if (si < steps.length - 1) { gfx.dpr = steps[si + 1]; gfx.setSize(innerWidth, innerHeight); } }
        else if (fpsShown >= 29 && si > 0) { if (++goodWin >= 6) { gfx.dpr = steps[si - 1]; gfx.setSize(innerWidth, innerHeight); goodWin = 0; } }
        else goodWin = 0;
      } else if (!CAP30 && fpsShown < 48 && now > 4000) { lowWin++; if (lowWin >= 2 && gfx.dpr > CFG.world.minDpr) { gfx.dpr = Math.max(CFG.world.minDpr, gfx.dpr - 0.25); gfx.setSize(innerWidth, innerHeight); lowWin = 0; } } else lowWin = 0;
      if (intervals && intervals.length) {
        intervals.sort((a,b) => a-b);
        const p95 = Math.round(intervals[Math.ceil(intervals.length * .95)-1]);
        const {render, memory} = gfx.renderer.info;
        let visible = 0;
        if (mp) for (const r of mp.remotes.values()) if (r.have && r.actor.root.visible) visible++;
        ui.setFps(`${Math.round(fpsShown)} fps · p95 ${p95} ms · ${gfx.dpr.toFixed(2)}x · ${visible}/${mp?.remotes.size || 0} peers\n` +
          `${render.calls} draws · ${Math.round(render.triangles/1000)}k tris · ${memory.textures} textures`);
        intervals.length = 0;
      } else if (DBG.fps) ui.setFps(Math.round(fpsShown) + ' fps · ' + gfx.renderer.info.render.calls + ' dc · ' + gfx.dpr.toFixed(2) + 'x');
    }
    // Quest dialogue no longer freezes the game (Dec 15 backlog #3): the world keeps running and the joystick keeps moving the
    // player while a quest / NPC dialogue is up. Real locks (death, collapse, boss burial, bag drawer) still use player.locked.
    const dlg = ui.dialogueOpen;
    if(editing&&(!player.alive||player.state==='downed'||player.state==='dead'))leaveChair();
    input.setEnabled(!player.locked&&!editing);
    { const cl = document.getElementById('cluster'); if (cl) { if (dlg) cl.style.pointerEvents = 'auto'; else if (cl.style.pointerEvents) cl.style.pointerEvents = ''; } }   // body.dlg disables cluster touches in CSS; re-enable hit-testing only (look unchanged)
    const mv = input.poll(); let events = input.drain();
    // Dec 22: while a quest giver / NPC dialogue is up, the player stands still and plays the idle animation, and the world keeps
    // running. Movement, camera turns from the stick, and dodges are ignored until the dialogue closes. The world is not paused.
    const shown = (id) => { const el = document.getElementById(id); return !!el && el.style.display !== 'none' && getComputedStyle(el).display !== 'none'; };
    if(editing)events.length=0;
    const talking = editing || dlg || shown('rsDlg') || shown('svDlg') || shown('cfDlg');
    if (talking) { mv.x = 0; mv.y = 0; mv.mag = 0; events = events.filter((e) => e.type !== 'dodge'); }
    // Continuous steering compensates movement separately from live screen-space dodges.
    if (ow?.west.travel(dt,player,camera,ui,owCombat,talking || navMap?.isOpen(),mv.y)) {
      mv.x=mv.y=mv.mag=0;
      events.length=0;
    }
    const rawX = mv.x, rawY = mv.y;
    camera.syncTeleport(player.tpN || 0);
    camera.updateTurn(dt, rawX, rawY, mv.mag > 0.12 && !player.locked && player.alive && !player.dodging);
    if (camera.moveRefYaw !== 0 || camera.yaw !== 0) {
      camera.rotateInput(rawX, rawY, rot);
      mv.x = rot.x; mv.y = rot.z;
      for (const e of events) if (e.type === 'dodge' && (e.dx || e.dz)) { camera.rotateScreen(e.dx, e.dz, rot); e.dx = rot.x; e.dz = rot.z; }
    }
    if (mp) mp.pre(dt);
    death.field?.beforeInput(events);
    {
      if (player.hitStop > 0) { player.hitStop -= dt; dt *= 0.08; }
      time += dt;
      for (const e of events) {
        if (e.type === 'attack') { player.pressAttack(ctx); }
        else if (e.type === 'skill' && owCombat) { owCombat.onSkill(e.id); }   // open world: real skills from skills.js
        else if (e.type === 'skill') { if (player.useSkill(e.id, ctx) && time - lockedToastT > 6) { lockedToastT = time; ui.toast('Skill slots are placeholders: they target and close in, kits come later'); } }
        else if (e.type === 'dodge') { if (player.pressDodge(e.dx, e.dz)) ui.hideHint(); }
        else if (e.type === 'tap') { if (!(social && social.onWorldTap && social.onWorldTap(e.x, e.y)) && !(southernRoad && southernRoad.onTap(e.x, e.y)) && !quest.onTap(e.x, e.y) && !owCombat?.loot.onTap(e.x,e.y)) targeting.tapLock(e.x, e.y, player, foes, camera); }   // tapping another player opens the Whisper / Invite pill (mmo_social.js)
      }
      player.update(dt, input, ctx);
      foes.update(dt, ctx);
      targeting.update(dt, player, foes, input);
      tele.update(dt); collapse.update(dt); quest.update(dt, time); death.update(dt);
    }
    if (footsteps) footsteps.update(dt, dlg);
    if (sfx) sfx.update(dt);   // distance-synced footsteps; silent while idle, dodging, dead, locked or in dialogue

    // camera + view-dependent UI
    const py = level.terrainY(player.x, player.z);
    if (mp && camera.setGroupZoom) {   // dynamic multiplayer / party zoom-out (camera.js)
      const nearby = [];
      for (const r of mp.remotes.values()) if (r.have) nearby.push(Math.hypot(r.x - player.x, r.z - player.z));
      let partyMembers = 0;
      if (social && social.partySize) { try { partyMembers = Math.max(0, social.partySize() - 1); } catch (e) { partyMembers = 0; } }
      camera.setGroupZoom({ nearby, partyMembers });
    }
    const focus = southernArt?.frameSpeakers(dt, player, camera,
      dlg ? questEngine.state.activeDialogueCursor?.scene : null) || player;
    const framed = bellornArt?.frame(dt, focus, camera, dlg && questEngine.state.activeDialogueCursor?.scene) || focus;
    let view=framed;
    if (ithvalArt) {
      try {
        view=ithvalArt.frame(window.__game.theSix || window.__SH_THE_SIX__, dt, framed, camera,
          dlg && questEngine.state.activeDialogueCursor?.scene);
      } catch (e) { stopIthvalArt(e); }
    }
    camera.update(dt, view.x, py, view.z);
    gfx.updateTorch(time, player.x, py, player.z, player.yaw);   // night torch glow around the player (CFG.torch)
    if (death.field && !player.alive) player.hp = 0;
    if (mp) mp.post(dt, time);
    gfx.backdropU.uGrow.value = 1 + 0.3 * clamp((3 - player.z) / 110, 0, 1);
    ui.setHp(player.hp, player.maxHp);
    if (!owCombat) for (const id of ['c1', 'c2', 'c3', 'ult']) input.setCooldown(id, (player.skillCd[id] || 0) / CFG.skills[id].cooldown, '');
    updateFadeHoles();
    if (ithvalArt && !DBG.qs.has('nofade')) {
      try { ithvalArt.cutaway(camera,dt); }
      catch (e) { stopIthvalArt(e); }
    }
    if (env) env.update(player.x, player.z);
    if (isOpenWorld) { dayNight.update(dt); const zNow = ow.update(dt, player.x, player.z); owHud.update(time, zNow, py); }
    if (isOpenWorld) mp?.present(ow.west.inside ? ow.west.sight : ow.sight);
    perfExport.beginUi();
    if (southernRoad) southernRoad.update(dt, time);
    if (bellorn) bellorn.update(dt, time);
    if (southernOrlain) southernOrlain.update(dt, time);
    if (theSix) theSix.update(dt, time);
    if (dunwoldArt) {
      try { dunwoldArt.update(time); }
      catch (e) {
        dunwoldArt.dispose();
        dunwoldArt = null;
        console.warn('[Dunwold] restored original cave art', e);
      }
    }
    if (roadStops) roadStops.update(dt, time);
    if (storyVein) storyVein.update(dt);
    if (skills) skills.tick(dt);
    if (navMap) navMap.update();
    if (social) social.update();
    if (owCombat && !dlg) owCombat.update(dt);
    if (owBoss) owBoss.update(dt);
    for (const eb of extraBosses) eb.update(dt);
    fitMillrun?.(roamersCaches);
    cues?.(dt);
    if (bossFocus) bossFocus.update(dt);
    death.field?.updateHelper();
    if (shrines) shrines.update(dt);
    if (roamersCaches) roamersCaches.update(dt);
    if (coop) coop.update(dt); if (trade) trade.update(); if (eventSync) eventSync.update(dt);
    if (bellornArt) {
      try { bellornArt.update(dt); }
      catch(e){const old=bellornArt;bellornArt=null;old.dispose();console.warn('[Bellorn art] restored defaults',e);}
    }
    if (corrickFill) corrickFill.update(dt, time);
    if (southernArt) {
      try { southernArt.update(dt); }
      catch (error) {
        const failed = southernArt;
        southernArt = null;
        console.warn('[southern art] restoring fallback', error);
        failed.dispose();
      }
    }
    owCombat?.loot.update(dt, talking || navMap?.isOpen() || roadStops?.dialogueOpen());
    for (const f of foes.list) {
      const b = bars.get(f); if (!b) continue;   // open-world enemies draw their own nameplates (ow_combat.js)
      if (f.targetable || f.state === 'rising') { camera.worldToScreen(f.x, level.terrainY(f.x, f.z) + f.height + 0.45, f.z, sc); b.fill.style.width = (100 * f.hp / f.maxHp) + '%'; ui.place(b.el, sc.x, sc.y, sc.vis && f.state !== 'rising'); }
      else b.el.style.display = 'none';
    }
    const boss = foes.boss, bossOn = boss.targetable && death.state === 'alive';
    ui.bossBar(bossOn || (boss.state === 'rising'), boss.state === 'windup' && boss.cur?.def?.label ? 'Morveth · ' + boss.cur.def.label : CFG.boss.name, boss.hp / boss.maxHp);
    if (!started) { started = true;
      if (isOpenWorld && (window.__arriveFromPrologue || window.__partyTp || DBG.qs.get('arrive') === 'prologue')) {
        if (window.__arriveReveal) setTimeout(() => requestAnimationFrame(() => window.__arriveReveal()), 250);   // hold black briefly, then fade in gradually
      }
      if (isOpenWorld && scriptedPrologueArrival) {
        questEngine.recordEvent('prologue:dawn_control', {
          x: +player.x.toFixed(2),
          z: +player.z.toFixed(2),
          hp: player.hp,
          maxHp: player.maxHp,
          locked: player.locked,
          race: player.race,
          swordCount: rpg ? rpg.getCount('otis_sword') : 0,
          satchelCount: rpg ? rpg.getCount('aulder_satchel') : 0,
        });
      }
      const l = document.getElementById('load'); l.style.opacity = 0; setTimeout(() => l.remove(), 600); }
    feedback?.update(dt);
    try {
      burdenModel?.carry?.before(dt,player.skillPresentation?.posing);
      if(mp)for(const r of mp.remotes.values())if(r.have && r.actor.root.visible){
        r.rig?.carry?.before(r.carryElapsed,r.time<r.poseUntil);
        r.carryElapsed=0;
      }
      perfExport.endUi();
      perfExport.beginRender();
      if(!editing)gfx.renderer.render(gfx.scene, gfx.camera);
      perfExport.endRender();
    } finally {
      burdenModel?.carry?.after();
      if(mp)for(const r of mp.remotes.values())if(r.actor.root.visible)r.rig?.carry?.after();
    }
  }
  // v15: precompile shaders for objects that are hidden at boot (targeting rings, telegraphs, swing arc, collapse debris,
  // culled env bands). They first appear when enemies stand up / attack, and compiling then caused a visible hitch.
  try {
    const hid = []; gfx.scene.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } });
    gfx.renderer.compile(gfx.scene, gfx.camera);
    for (const o of hid) o.visible = false;
  } catch (e) { console.warn('[precompile] skipped:', e); }
  await Promise.race([fittingP, new Promise((r) => setTimeout(r, 15000))]);   // first frame shows Burden when he loads in time; otherwise he pops in later
  requestAnimationFrame(frame);
  if (mp) mp.start();
}
boot().catch(fatal);

// Phase 4.0 private data-driven quest engine hook (non-visual)
window.__questEngineApi = { QuestEngine, computeVereuOutcome, createBerricEncounter, createMixedProgressParty, Z12FinalReprieveController };
if (!window.__questEngine) {
  window.__questEngine = new QuestEngine({ bus });
  window.__questEngine.loadPack('./src/data/03b_prologue_zone1_data.json').catch(() => {});
}
