// Hamza access codes (online door only): one short code per route, kept as scrypt hashes, never in plaintext.
//   .hamza-access-codes     one line per code:  route <TAB> scrypt hash (hex) <TAB> salt (hex)      chmod 600
//   .hamza-trusted-devices  one line per device: sha256 of the device token (hex) <TAB> expiry (ms)  chmod 600
// Manage them with:  npm run access-codes -- list | add <route> | rotate <route> | revoke <route> | untrust-devices
// The server (brain.mjs) re-reads both files when they change, so no restart is needed after a change.
import { readFileSync, writeFileSync, existsSync, chmodSync, statSync, readdirSync, openSync, readSync, closeSync } from "node:fs";
import { scrypt, scryptSync, randomBytes, timingSafeEqual, createHash } from "node:crypto";
import path from "node:path";

export const ACCESS_FILE = process.env.HAMZA_ACCESS_FILE || ".hamza-access-codes";
export const DEVICES_FILE = process.env.HAMZA_DEVICES_FILE || ".hamza-trusted-devices";
export const OWNER_ROUTE = "owner";
export const DEVICE_MS = 30 * 24 * 3600 * 1000;
export const MIN_CODE = 6, MAX_CODE = 128;
const SCRYPT = { N: 16384, r: 8, p: 1 }, KEYLEN = 32;

export const validRoute = (r) => /^[a-z0-9][a-z0-9-]{1,23}$/.test(String(r || ""));
// What a person types and what is hashed are the same thing: trimmed, Unicode-normalised, case kept.
export const cleanCode = (c) => String(c == null ? "" : c).normalize("NFKC").trim();

function writePrivate(file, text) { writeFileSync(file, text, { mode: 0o600 }); try { chmodSync(file, 0o600); } catch {} }

// ---------- the access file ----------
export function readCodes(file = ACCESS_FILE) {
  if (!existsSync(file)) return [];
  const out = [];
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const [route, hash, salt] = line.trim().split("\t");
    if (validRoute(route) && /^[a-f0-9]{64}$/.test(hash || "") && /^[a-f0-9]{32}$/.test(salt || "")) out.push({ route, hash, salt });
  }
  return out;
}
function writeCodes(list, file) { writePrivate(file, list.map((e) => `${e.route}\t${e.hash}\t${e.salt}`).join("\n") + (list.length ? "\n" : "")); }
const hashSync = (code, saltHex) => scryptSync(cleanCode(code), Buffer.from(saltHex, "hex"), KEYLEN, SCRYPT).toString("hex");
const hashAsync = (code, saltHex) => new Promise((res, rej) => scrypt(cleanCode(code), Buffer.from(saltHex, "hex"), KEYLEN, SCRYPT, (e, k) => e ? rej(e) : res(k)));

// add or rotate a route's code. Returns { ok } or { ok:false, reason }.
export function setCode(route, code, { file = ACCESS_FILE, mode = "add" } = {}) {
  if (!validRoute(route)) return { ok: false, reason: "A route name is 2 to 24 lowercase letters, digits or dashes." };
  const c = cleanCode(code);
  if (c.length < MIN_CODE) return { ok: false, reason: `A code needs at least ${MIN_CODE} characters.` };
  if (c.length > MAX_CODE) return { ok: false, reason: `A code can be at most ${MAX_CODE} characters.` };
  const list = readCodes(file), has = list.some((e) => e.route === route);
  if (mode === "add" && has) return { ok: false, reason: `Route "${route}" already has a code. Use rotate to change it.` };
  if (mode === "rotate" && !has) return { ok: false, reason: `Route "${route}" has no code yet. Use add.` };
  // two routes must never share a code: the code is what picks the route
  for (const e of list) if (e.route !== route && hashSync(c, e.salt) === e.hash) return { ok: false, reason: "That code is already used by another route. Choose a different one." };
  const salt = randomBytes(16).toString("hex"), entry = { route, hash: hashSync(c, salt), salt };
  writeCodes(has ? list.map((e) => e.route === route ? entry : e) : [...list, entry], file);
  return { ok: true };
}
export function revokeCode(route, file = ACCESS_FILE) {
  const list = readCodes(file); if (!list.some((e) => e.route === route)) return { ok: false, reason: `Route "${route}" has no code.` };
  writeCodes(list.filter((e) => e.route !== route), file); return { ok: true };
}
// Which route does this code open? Every entry is hashed and compared in constant time, with no early exit.
const DUMMY_SALT = randomBytes(16).toString("hex");
export async function matchCode(code, list = [], { sha256Hashes = parseSha256Hashes() } = {}) {
  const c = cleanCode(code); let found = null;
  const shaHit = matchSha256Code(c, sha256Hashes);
  if (!list.length || !c || c.length > MAX_CODE) {
    if (!shaHit) await hashAsync(c.slice(0, MAX_CODE) || "x", DUMMY_SALT);
    return shaHit;
  }
  const keys = await Promise.all(list.map((e) => hashAsync(c, e.salt)));
  list.forEach((e, i) => { if (timingSafeEqual(keys[i], Buffer.from(e.hash, "hex"))) found = found || e; });
  return found || shaHit;
}
// a cached reader for the server: re-reads only when the file changes on disk
export function makeCodeBook(file = ACCESS_FILE) {
  let stamp = "", list = [];
  return () => { let s = ""; try { const st = statSync(file); s = st.mtimeMs + ":" + st.size; } catch { s = "none"; }
    if (s !== stamp) { stamp = s; try { list = readCodes(file); } catch { list = []; } } return list; };
}

// ---------- trusted owner devices ----------
const sha = (t) => createHash("sha256").update(String(t)).digest("hex");
function readDevices(file) {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split("\n").map((l) => l.trim().split("\t")).filter((p) => /^[a-f0-9]{64}$/.test(p[0] || "") && Number(p[1]) > 0).map((p) => ({ h: p[0], exp: Number(p[1]) }));
}
export function trustDevice(file = DEVICES_FILE, now = Date.now()) {
  const token = randomBytes(32).toString("hex"), list = readDevices(file).filter((d) => d.exp > now);
  list.push({ h: sha(token), exp: now + DEVICE_MS });
  writePrivate(file, list.map((d) => `${d.h}\t${d.exp}`).join("\n") + "\n");
  return token;
}
export function deviceTrusted(token, file = DEVICES_FILE, now = Date.now()) {
  if (!/^[a-f0-9]{64}$/.test(String(token || ""))) return false;
  const h = Buffer.from(sha(token), "hex"); let ok = false;
  for (const d of readDevices(file)) if (timingSafeEqual(h, Buffer.from(d.h, "hex")) && d.exp > now) ok = true;
  return ok;
}
export function untrustDevices(file = DEVICES_FILE) { const n = readDevices(file).length; writePrivate(file, ""); return n; }
export const countDevices = (file = DEVICES_FILE, now = Date.now()) => readDevices(file).filter((d) => d.exp > now).length;

// ---------- plaintext check ----------
// Looks for the exact text of a code in every file under a folder (node_modules and .git are skipped; files are read in pieces,
// so large media is covered too). Returns the paths that contain it. The code is only ever held in memory.
export function scanPlaintext(root, needles, { skipDirs = ["node_modules", ".git"] } = {}) {
  const want = needles.map((n) => Buffer.from(cleanCode(n), "utf8")).filter((b) => b.length >= 4);
  const hits = []; let files = 0;
  if (!want.length) return { hits, files };
  const keep = Math.max(...want.map((b) => b.length)) - 1, CH = 1 << 20, buf = Buffer.allocUnsafe(CH + keep);
  const walk = (dir) => {
    let ents; try { ents = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const p = path.join(dir, e.name);
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) { if (!skipDirs.includes(e.name)) walk(p); continue; }
      if (!e.isFile()) continue;
      let fd; try { fd = openSync(p, "r"); } catch { continue; }
      files++;
      try { let carry = 0, n, hit = false;
        while (!hit && (n = readSync(fd, buf, carry, CH, null)) > 0) {
          const view = buf.subarray(0, carry + n);
          if (want.some((w) => view.includes(w))) hit = true;
          carry = Math.min(keep, view.length); view.copy(buf, 0, view.length - carry);
        }
        if (hit) hits.push(p);
      } catch {} finally { closeSync(fd); }
    }
  };
  walk(root);
  return { hits, files };
}

// ---------- SHA-256 access-code gate (stage.nojara.com CODE_HASHES pattern) ----------
// Configured via HAMZA_ACCESS_CODE_HASHES env var (comma/newline-separated):
//   - "<64-hex-sha256>"              -> opens route "owner"
//   - "<route>:<64-hex-sha256>"      -> opens <route>
// Zero plaintext codes are ever stored, logged, or committed.
export const sha256Code = (code) => createHash("sha256").update(cleanCode(code), "utf8").digest("hex");

export function parseSha256Hashes(raw = process.env.HAMZA_ACCESS_CODE_HASHES) {
  if (!raw || typeof raw !== "string") return [];
  const out = [];
  for (const token of raw.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean)) {
    const idx = token.indexOf(":");
    const route = idx >= 0 ? token.slice(0, idx).toLowerCase() : OWNER_ROUTE;
    const hash = (idx >= 0 ? token.slice(idx + 1) : token).toLowerCase();
    if (validRoute(route) && /^[a-f0-9]{64}$/.test(hash)) {
      out.push({ route, hash, method: "sha256" });
    }
  }
  return out;
}

export function matchSha256Code(code, listOrRaw = process.env.HAMZA_ACCESS_CODE_HASHES) {
  const entries = Array.isArray(listOrRaw) ? listOrRaw : parseSha256Hashes(listOrRaw);
  const c = cleanCode(code);
  if (!entries.length || !c || c.length > MAX_CODE) return null;
  const candidate = Buffer.from(sha256Code(c), "hex");
  let found = null;
  for (const e of entries) {
    if (!e || !/^[a-f0-9]{64}$/i.test(e.hash || "")) continue;
    const target = Buffer.from(e.hash.toLowerCase(), "hex");
    if (candidate.length === target.length && timingSafeEqual(candidate, target)) {
      found = found || { route: e.route || OWNER_ROUTE, hash: e.hash.toLowerCase(), method: "sha256" };
    }
  }
  return found;
}
