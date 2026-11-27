// Two-player networking. Peer-to-peer over WebRTC using PeerJS's free public broker for the
// handshake, so the game can be hosted on any static site. ?net=local swaps in a BroadcastChannel
// transport (two tabs of the same browser), used for testing without the internet.
//
// Messages are plain JSON objects with a "t" field:
//   hello {v}                  guest -> host when the channel opens
//   state {S}                  whoever is acting -> other player (full game state)
//   bstart/bsnap {snap}        battle snapshots, from the player running the battle
//   bturn {i}                  "unit i is yours, choose an action"
//   bact {act}                 the remote player's battle action
//   bend {title, html}         battle over
const PREFIX = 'banners-vale-';
export const NET = {
  role: null, me: 0, code: null, peer: null, conn: null, open: false, handlers: {}, onStatus: () => {},
  on(t, fn) { this.handlers[t] = fn; },
  send(m) { if (this.conn && this.open) { try { this.conn.send(m); } catch (e) { console.warn('send failed', e); } } },
  _data(m) { const h = this.handlers[m && m.t]; if (h) h(m); },
  _attach(c) {
    this.conn = c;
    c.on('open', () => { this.open = true; this.onStatus('open'); if (this.role === 'guest') this.send({ t: 'hello', v: 3 }); });
    c.on('data', m => this._data(m));
    c.on('close', () => { if (this.conn === c) { this.open = false; this.onStatus('closed'); } });
    c.on('error', e => { console.warn(e); this.onStatus('error', e); });
  },
  available() { return local() || typeof window.Peer === 'function'; },
  newCode() { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < 6; i++) s += a[Math.random() * a.length | 0]; return s; },
  host(code) {
    this.role = 'host'; this.me = 0; this.code = code;
    if (local()) { const c = localConn(code, 'host'); this._attach(c); setTimeout(() => this.onStatus('ready'), 0); return; }
    this.peer = new window.Peer(PREFIX + code, { debug: 1, config: ICE });
    this.peer.on('open', () => this.onStatus('ready'));
    this.peer.on('connection', c => { if (this.conn && this.conn !== c) try { this.conn.close(); } catch (e) { /* replaced */ } this._attach(c); });
    this.peer.on('error', e => this.onStatus('error', e));
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) { /* ignore */ } });
  },
  join(code) {
    this.role = 'guest'; this.me = 1; this.code = code;
    if (local()) { const c = localConn(code, 'guest'); this._attach(c); return; }
    this.peer = new window.Peer({ debug: 1, config: ICE });
    this.peer.on('open', () => this._attach(this.peer.connect(PREFIX + code, { reliable: true, serialization: 'json' })));
    this.peer.on('error', e => this.onStatus('error', e));
  },
  rejoin() { if (this.role === 'guest' && this.peer && !this.peer.destroyed) this._attach(this.peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' })); else if (this.role === 'guest' && local()) this.join(this.code); }
};
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] };
const local = () => new URLSearchParams(location.search).get('net') === 'local';
// BroadcastChannel stand-in with the same small API as a PeerJS DataConnection.
function localConn(code, role) {
  const ch = new BroadcastChannel(PREFIX + code), ev = {}, other = role === 'host' ? 'guest' : 'host';
  const c = { on(n, f) { ev[n] = f; }, send(m) { ch.postMessage({ from: role, m: JSON.parse(JSON.stringify(m)) }); }, close() { ch.close(); } };
  ch.onmessage = e => { const d = e.data; if (d.from !== other) return; if (d.m === '__ping') { if (!c.opened) { c.opened = true; ev.open && ev.open(); } ch.postMessage({ from: role, m: '__pong' }); return; } if (d.m === '__pong') { if (!c.opened) { c.opened = true; ev.open && ev.open(); } return; } ev.data && ev.data(d.m); };
  setTimeout(() => ch.postMessage({ from: role, m: '__ping' }), 50);
  return c;
}
