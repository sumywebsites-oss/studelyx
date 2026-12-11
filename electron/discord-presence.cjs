const net = require('node:net');
const { randomUUID } = require('node:crypto');

const OPCODE_HANDSHAKE = 0;
const OPCODE_FRAME = 1;
const OPCODE_CLOSE = 2;
const OPCODE_PING = 3;
const OPCODE_PONG = 4;

function frame(opcode, payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  const header = Buffer.allocUnsafe(8);
  header.writeUInt32LE(opcode, 0);
  header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}

function clean(value, max = 128) {
  return [...String(value || '')].map(character => {
    const code = character.charCodeAt(0);
    return code < 32 || code === 127 ? ' ' : character;
  }).join('').trim().slice(0, max);
}

function openPipe(name, timeout = 500) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(name);
    const timer = setTimeout(() => socket.destroy(new Error('Discord IPC timeout')), timeout);
    const done = (callback, value) => { clearTimeout(timer); socket.off('error', failed); callback(value); };
    const failed = error => done(reject, error);
    socket.once('error', failed);
    socket.once('connect', () => done(resolve, socket));
  });
}

class DiscordPresence {
  constructor({ clientId, processId = process.pid, platform = process.platform }) {
    this.clientId = String(clientId);
    this.processId = processId;
    this.platform = platform;
    this.socket = null;
    this.buffer = Buffer.alloc(0);
    this.pending = new Map();
    this.ready = false;
    this.enabled = false;
    this.connecting = null;
    this.startedAt = Math.floor(Date.now() / 1000);
    this.lastReason = platform === 'win32' ? 'disabled' : 'unsupported';
  }

  status() {
    return { supported: this.platform === 'win32', enabled: this.enabled, connected: this.ready, reason: this.lastReason };
  }

  async connect() {
    if (this.ready && this.socket && !this.socket.destroyed) return true;
    if (this.connecting) return this.connecting;
    this.connecting = this.open().finally(() => { this.connecting = null; });
    return this.connecting;
  }

  async open() {
    if (this.platform !== 'win32') { this.lastReason = 'unsupported'; return false; }
    this.disconnect('not-running');
    let socket;
    for (let index = 0; index < 10; index += 1) {
      try { socket = await openPipe(`\\\\?\\pipe\\discord-ipc-${index}`); break; }
      catch { /* Discord may use any pipe from 0 through 9. */ }
    }
    if (!socket) { this.lastReason = 'not-running'; return false; }
    this.socket = socket;
    socket.on('data', chunk => this.receive(chunk));
    socket.on('error', () => this.disconnect('connection-lost'));
    socket.on('close', () => this.disconnect('connection-lost'));
    const ready = new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.readyWaiter = null; reject(new Error('Discord READY timeout')); }, 2500);
      this.readyWaiter = { resolve: value => { clearTimeout(timer); this.readyWaiter = null; resolve(value); }, reject: error => { clearTimeout(timer); this.readyWaiter = null; reject(error); } };
    });
    socket.write(frame(OPCODE_HANDSHAKE, { v: 1, client_id: this.clientId }));
    try { await ready; this.ready = true; this.lastReason = 'connected'; return true; }
    catch { this.disconnect('handshake-failed'); return false; }
  }

  receive(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (this.buffer.length >= 8) {
      const opcode = this.buffer.readUInt32LE(0), length = this.buffer.readUInt32LE(4);
      if (length > 1024 * 1024) { this.disconnect('invalid-frame'); return; }
      if (this.buffer.length < 8 + length) return;
      const body = this.buffer.subarray(8, 8 + length);
      this.buffer = this.buffer.subarray(8 + length);
      if (opcode === OPCODE_PING) { this.socket?.write(frame(OPCODE_PONG, JSON.parse(body.toString('utf8')))); continue; }
      if (opcode === OPCODE_CLOSE) { this.disconnect('closed-by-discord'); return; }
      if (opcode !== OPCODE_FRAME) continue;
      let payload;
      try { payload = JSON.parse(body.toString('utf8')); } catch { continue; }
      if (payload.evt === 'READY') this.readyWaiter?.resolve(true);
      if (payload.evt === 'ERROR' && !payload.nonce) this.readyWaiter?.reject(new Error('Discord RPC error'));
      if (payload.nonce && this.pending.has(payload.nonce)) {
        const request = this.pending.get(payload.nonce); this.pending.delete(payload.nonce);
        if (payload.evt === 'ERROR') request.reject(new Error(clean(payload.data?.message || 'Discord RPC error', 200)));
        else request.resolve(payload.data);
      }
    }
  }

  request(command, args) {
    if (!this.socket || !this.ready) return Promise.reject(new Error('Discord is not connected'));
    const nonce = randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(nonce); reject(new Error('Discord RPC timeout')); }, 2500);
      this.pending.set(nonce, { resolve: value => { clearTimeout(timer); resolve(value); }, reject: error => { clearTimeout(timer); reject(error); } });
      this.socket.write(frame(OPCODE_FRAME, { cmd: command, args, nonce }));
    });
  }

  async update(input = {}) {
    this.enabled = Boolean(input.enabled);
    if (!this.enabled) {
      if (this.ready) await this.request('SET_ACTIVITY', { pid: this.processId, activity: null }).catch(() => undefined);
      this.lastReason = 'disabled';
      return this.status();
    }
    if (!(await this.connect())) return this.status();
    const details = clean(input.details) || 'Studelyx';
    const state = clean(input.state) || 'Навчання і планування';
    try {
      await this.request('SET_ACTIVITY', { pid: this.processId, activity: { type: 0, details, state, timestamps: { start: this.startedAt }, instance: false } });
      this.lastReason = 'connected';
    } catch { this.disconnect('update-failed'); }
    return this.status();
  }

  disconnect(reason = 'disconnected') {
    const socket = this.socket;
    this.socket = null; this.ready = false; this.buffer = Buffer.alloc(0);
    this.lastReason = reason;
    this.readyWaiter?.reject(new Error(reason)); this.readyWaiter = null;
    for (const request of this.pending.values()) request.reject(new Error(reason));
    this.pending.clear();
    if (socket && !socket.destroyed) socket.destroy();
  }

  dispose() { this.enabled = false; this.disconnect('disposed'); }
}

module.exports = { createDiscordPresence: options => new DiscordPresence(options), frame };
