// HAMZA-CORE-RUNTIME-001 back-end hub (BN, 28 Nov 2026). The authoritative side of the control channel.
// Stamps and logs events (id, seq, ts), keeps an authoritative snapshot, replays missed events on reconnect, falls back to the snapshot.
// Auth: publishing happens only through publish(), which brain.mjs exposes on POST /api/rt/publish behind its owner-session gate.
// Sockets reach the hub through the same authenticated WebSocket door as the stage. No secrets live in this file.
import { randomUUID } from "node:crypto";
import "./vendor/env/runtime/hz-runtime-core.js";
const H = globalThis.HZRT;

export function createRtHub({ maxLog: maxLog0 = 1000 } = {}) {
  let maxLog = maxLog0;
  let seq = 0; const log = []; const clients = new Set(); const acks = []; const asset = new Map(); const panels = new Map();
  const state = () => ({ seq, assets: [...asset.values()], panels: [...panels.values()] });
  function track(e) {
    if (e.type === "asset.ready" || e.type === "asset.insert" || e.type === "asset.replace") asset.set(e.asset.id, { id: e.asset.id, rev: e.asset.rev, payload: e.payload || {} });
    else if (e.type === "asset.remove") asset.delete(e.asset.id);
    else if (e.type === "panel.mount" || e.type === "panel.update") { const p = panels.get(e.target); panels.set(e.target, { id: e.target, rev: (e.asset && e.asset.rev) || 0, spec: Object.assign({}, p && p.spec, e.payload) }); }
    else if (e.type === "panel.unmount") panels.delete(e.target);
    else if (e.type === "scene.sync") { asset.clear(); for (const a of e.payload.assets) asset.set(a.id, a); panels.clear(); for (const p of e.payload.panels || []) panels.set(p.id, p); }
  }
  const sendTo = (c, m) => { try { if (c.readyState === 1) c.send(JSON.stringify(m)); } catch {} };
  function publish(partial) {
    const e = Object.assign({ v: 1, id: "ev-" + randomUUID(), session: "hub", ts: Date.now(), perm: ["scene.write"] }, partial);
    e.seq = ++seq; const v = H.validateEvent(e);
    if (!v.ok) { seq--; return { ok: false, errors: v.errors }; }
    track(e); log.push(e); if (log.length > maxLog) log.shift();
    for (const c of clients) sendTo(c, { type: "rt.event", event: e });
    return { ok: true, seq: e.seq, id: e.id, clients: clients.size };
  }
  function snapshotFor(c, why) { sendTo(c, { type: "rt.snapshot", seq, why, snapshot: { assets: [...asset.values()], panels: [...panels.values()] } }); }
  function replay(c, from) {   // from = first seq the client still needs
    const first = log.length ? log[0].seq : seq + 1;
    if (from < first && from <= seq) return snapshotFor(c, "log no longer holds seq " + from);
    for (const e of log) if (e.seq >= from) sendTo(c, { type: "rt.event", event: e });
  }
  function onMessage(socket, msg) {   // returns true when the message was ours
    if (!msg || typeof msg.type !== "string" || !msg.type.startsWith("rt.")) return false;
    if (!clients.has(socket)) { clients.add(socket); socket.on("close", () => clients.delete(socket)); }
    if (msg.type === "rt.hello") {
      sendTo(socket, { type: "rt.grants", grants: ["scene.write"] });
      const last = Number.isInteger(msg.lastSeq) ? msg.lastSeq : 0;
      if (last === 0 && seq > 0) snapshotFor(socket, "new session"); else if (last < seq) replay(socket, last + 1);
    } else if (msg.type === "rt.resume") { const from = Number.isInteger(msg.from) && msg.from > 0 ? msg.from : 1; replay(socket, from); }
    else if (msg.type === "rt.out" && msg.msg && typeof msg.msg === "object") { acks.push({ at: Date.now(), msg: msg.msg }); if (acks.length > 500) acks.shift(); }
    return true;
  }
  return { setMaxLog: (n) => { maxLog = n; while (log.length > maxLog) log.shift(); }, publish, onMessage, state, acks: () => acks.slice(), log: () => log.slice(), clients: () => clients.size, replay, snapshotFor, _seq: () => seq };
}
