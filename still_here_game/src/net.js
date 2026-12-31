// Photon Realtime transport: connect, join/create a room (rolling to the next shard when full), send/receive events, track actors and the master.
// No game logic here (see mp.js). Uses Exit Games' official Photon Realtime JavaScript SDK, vendored in vendor/photon/.
import { CFG } from 'sh/config';

export const EV = { PLAYER: 1, FOES: 2, MSG: 3 };   // Photon event codes

export class Net {
  constructor(qs, opts) {
    const N = CFG.net;
    this.N = N; this.qs = qs;
    this.status = 'off';            // off | connecting | online | offline
    this.client = null; this.Photon = null; this.LBC = null;
    // Prologue rooms: ?room= or 'prologue'. Open-world rooms: 'openworld', or '<room>-ow' when ?room= is given, so a custom
    // prologue room keeps its own shared open world and the two areas never mix.
    const custom = qs.get('room');
    this.openWorld = !!(opts && opts.openWorld);
    this.roomBase = this.openWorld ? (custom ? custom + '-ow' : (N.openWorldRoom || 'openworld')) : (custom || N.room); this.roomIdx = 1; this.roomName = '';
    const defMax = this.openWorld ? (N.openWorldMaxPlayers || 20) : N.maxPlayers;
    const maxCap = this.openWorld ? 20 : 4;
    this.maxPlayers = Math.max(1, Math.min(maxCap, parseInt(qs.get('maxp') || defMax, 10) || defMax));
    this.myNr = 0; this.masterNr = 0; this.name = '';
    this.joining = false; this.everJoined = false; this.retries = 0; this.dead = false; this.err = '';
    // callbacks (set by mp.js)
    this.onJoined = null; this.onActorJoin = null; this.onActorLeave = null; this.onMasterChange = null; this.onOffline = null; this.onEvent = null; this.onActorName = null;
    this.log = [];
    // Safari kills sockets of backgrounded tabs: when the player comes back, reconnect right away (and rejoin the room)
    this.handoffCount = 0;
    const handoffIfMaster = (why) => {
      if (this.status !== 'online' || !this.isMaster || !this.client) return false;
      const others = this.actors().filter((a) => a.actorNr !== this.myNr).sort((a, b) => a.actorNr - b.actorNr);
      if (!others.length) return false;
      this.handoffCount++;
      this.note('proactive handoff (' + why + ') -> ' + others[0].actorNr);
      return this.setMasterClient(others[0].actorNr);
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { handoffIfMaster('hidden'); return; }
      if (document.visibilityState !== 'visible' || this.dead || this.status !== 'offline') return;
      if (this.retryTimer) { clearTimeout(this.retryTimer); this.retryTimer = 0; }
      this.retries = 0; this.dropClient(); this.start();
    });
    window.addEventListener('pagehide', () => { handoffIfMaster('pagehide'); });
  }

  dropClient() { if (this.client) { const c = this.client; this.client = null; try { c.onStateChange = () => {}; c.disconnect(); } catch (e) { /* already closed */ } } }

  get isMaster() { return this.status === 'online' && this.myNr !== 0 && this.myNr === this.masterNr; }
  get online() { return this.status === 'online'; }
  actors() { return this.client && this.status === 'online' ? this.client.myRoomActorsArray() : []; }
  playerCount() { return this.actors().length; }
  rtt() { try { return this.client ? this.client.getRtt() : 0; } catch (e) { return 0; } }
  note(s) { if (this.log.length < 60) this.log.push(Math.round(performance.now()) + ' ' + s); }

  async start() {
    if (this.dead) return;
    this.status = 'connecting'; this.note('connect');
    try {
      if (!this.Photon) { const m = await import('../vendor/photon/photon-realtime.js?v=' + CFG.net.build); this.Photon = m.default; this.LBC = this.Photon.LoadBalancing.LoadBalancingClient; }
    } catch (e) { return this.fail('sdk: ' + (e && e.message || e)); }
    const P = this.Photon, N = this.N, LBC = this.LBC;
    const c = this.client = new LBC(P.ConnectionProtocol.Wss, N.appId, N.appVersion);
    c.setLogLevel(P.LogLevel.ERROR);
    c.setNameServerAddress(this.qs.get('ns') || N.nameServer);
    c.onStateChange = (s) => this.onState(s);
    c.onError = (code, msg) => { this.note('error ' + code + ' ' + msg); this.err = code + ' ' + msg; if (this.status !== 'online') this.fail('photon ' + code + ' ' + msg); };
    c.onOperationResponse = (errCode, errMsg, code) => this.onOpResponse(errCode, errMsg, code);
    c.onActorJoin = (a) => { if (this.status !== 'online') return; this.checkMaster(); if (a.actorNr !== this.myNr && this.onActorJoin) this.onActorJoin(a); };
    c.onActorLeave = (a) => { if (this.status !== 'online') return; if (a.actorNr !== this.myNr) { if (this.onActorLeave) this.onActorLeave(a); } this.checkMaster(); };
    c.onActorPropertiesChange = (a) => { if (this.onActorName) this.onActorName(a); };
    c.onMyRoomPropertiesChange = () => this.checkMaster();
    c.onEvent = (code, data, nr) => { if (this.onEvent) this.onEvent(code, data, nr); };
    this.joining = false;
    c.connectToRegionMaster(this.qs.get('region') || N.region);
  }

  onState(s) {
    const LBC = this.LBC, S = LBC.State; this.note('state ' + LBC.StateToName(s));
    if ((s === S.ConnectedToMaster || s === S.JoinedLobby) && !this.joining) { this.joining = true; this.joinShard(); }
    else if (s === S.Joined) {
      const c = this.client; this.joining = false; this.status = 'online'; this.retries = 0; this.everJoined = true;
      this.myNr = c.myActor().actorNr; this.roomName = c.myRoom().name; this.masterNr = c.myRoomMasterActorNr();
      try { c.myActor().setName(this.name); } catch (e) { /* name is cosmetic */ }
      this.note('joined ' + this.roomName + ' as ' + this.myNr + ' master ' + this.masterNr);
      if (this.onJoined) this.onJoined();
    } else if (s === S.Error || s === S.Disconnected) {
      if (this.dead) return;
      const was = this.status; this.status = 'offline'; this.note('offline (was ' + was + ')');
      if (was === 'online' && this.onOffline) this.onOffline();
      this.scheduleRetry();
    }
  }

  joinShard() {
    const name = this.roomBase + '-' + this.roomIdx; this.note('join ' + name);
    this.client.joinRoom(name, { createIfNotExists: true }, { maxPlayers: this.maxPlayers, isVisible: false, emptyRoomLiveTime: 0 });
  }

  onOpResponse(errCode, errMsg, code) {
    if (!errCode) return;
    const P = this.Photon, OC = P.LoadBalancing.Constants.OperationCode, EC = P.LoadBalancing.Constants.ErrorCode;
    if (code === OC.JoinGame || code === OC.CreateGame) {
      this.note('join failed ' + errCode + ' ' + errMsg);
      if ((errCode === EC.GameFull || errCode === EC.GameClosed) && this.roomIdx < 10) { this.roomIdx++; this.joining = true; setTimeout(() => this.client && this.joinShard(), 50); }
      else if ((errCode === EC.GameDoesNotExist || errCode === EC.GameIdAlreadyExists) && this.retries++ < 3) { this.joining = true; setTimeout(() => this.client && this.joinShard(), 200 + Math.random() * 300); }
      else this.fail('join ' + errCode + ' ' + errMsg);
    }
  }

  checkMaster() {
    if (this.status !== 'online') return;
    const m = this.client.myRoomMasterActorNr();
    if (m !== this.masterNr) { const old = this.masterNr; this.masterNr = m; this.note('master ' + old + ' -> ' + m); if (this.onMasterChange) this.onMasterChange(m, old); }
  }

  setMasterClient(actorNr) {
    if (this.status !== 'online' || !this.client || !actorNr) return false;
    try {
      const room = this.client.myRoom();
      if (!room || typeof room.setMasterClient !== 'function') return false;
      this.note('setMasterClient -> ' + actorNr);
      room.setMasterClient(actorNr);
      this.checkMaster();
      return true;
    } catch (e) {
      this.note('setMasterClient err ' + (e && e.message));
      return false;
    }
  }

  fail(why) {
    this.err = why; this.note('fail ' + why); console.warn('[net] offline:', why);
    const was = this.status; this.status = 'offline';
    if (was === 'online' && this.onOffline) this.onOffline();
    try { if (this.client) { const c = this.client; this.client = null; c.onStateChange = () => {}; c.disconnect(); } } catch (e) { /* already closed */ }
    this.scheduleRetry();
  }

  scheduleRetry() {
    if (this.dead || this.retryTimer) return;
    if (this.retries >= 4) return;
    const wait = [2500, 5000, 10000, 20000][this.retries++];
    this.retryTimer = setTimeout(() => { this.retryTimer = 0; if (this.dead) return; if (this.client) { try { const c = this.client; this.client = null; c.onStateChange = () => {}; c.disconnect(); } catch (e) { /* ignore */ } } this.start(); }, wait);
  }

  // send to everyone else, the master only, or specific actors
  send(code, data, to) {
    if (this.status !== 'online') return;
    const R = this.Photon.LoadBalancing.Constants.ReceiverGroup;
    try {
      if (to === 'master') this.client.raiseEvent(code, data, { receivers: R.MasterClient });
      else if (typeof to === 'number') this.client.raiseEvent(code, data, { targetActors: [to] });
      else this.client.raiseEvent(code, data);
    } catch (e) { this.note('send err ' + (e && e.message)); }
  }

  close() { this.dead = true; try { if (this.client) this.client.disconnect(); } catch (e) { /* ignore */ } }
}
