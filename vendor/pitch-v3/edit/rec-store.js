/* Pitch Studio · Live Edit & Publish engine · DROP 1 · take storage (30 Nov 2026)
   A take is written to disk as it is recorded, one small file per chunk, and is never held in memory.
   Backend 1: OPFS (the browser's private file system). Each chunk is its own file and is committed the moment it is written (createWritable + close),
              because a single open writable is only committed on close and would be lost if the page reloads mid-take.
   Backend 2: IndexedDB (one record per chunk), used when OPFS cannot write (older Safari) or with ?recstore=idb.
   A take that was still "recording" when the page started again is a recoverable take: list() returns it with status "recording".
   WebM written by MediaRecorder has no Duration in its header. finalBlob() inserts it (header bytes only, the rest is a lazy slice of the stored file). */
(function () {
  "use strict";
  var ROOT = "hz-takes", DB = "hz-takes", kind = null, idbp = null;
  var q = /[?&]recstore=(opfs|idb)\b/.exec(location.search), forced = q && q[1];

  function opfsOK() { return !!(navigator.storage && navigator.storage.getDirectory && window.FileSystemFileHandle && FileSystemFileHandle.prototype.createWritable); }
  function pad(n) { return ("00000000" + n).slice(-8); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ---------------- OPFS ---------------- */
  function rootDir() { return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle(ROOT, { create: true }); }); }
  function writeFile(d, name, data) {
    return d.getFileHandle(name, { create: true }).then(function (fh) { return fh.createWritable(); }).then(function (w) {
      return w.write(data).then(function () { return w.close(); }, function (e) { try { w.abort(); } catch (x) {} throw e; });
    });
  }
  function readJSON(d, name) { return d.getFileHandle(name).then(function (fh) { return fh.getFile(); }).then(function (f) { return f.text(); }).then(JSON.parse); }

  var opfs = {
    create: function (id, meta) {
      return rootDir().then(function (r) { return r.getDirectoryHandle(id, { create: true }); }).then(function (td) {
        var n = 0, queue = Promise.resolve(), bytes = 0, pending = 0, t = { id: id, error: null, kind: "opfs" };
        function enq(fn) { queue = queue.then(fn); queue.catch(function (e) { t.error = t.error || e; }); return queue; }
        Object.defineProperties(t, { bytes: { get: function () { return bytes; } }, pending: { get: function () { return pending; } }, chunks: { get: function () { return n; } } });
        t.append = function (blob) { var i = ++n; pending++; return enq(function () { return writeFile(td, "c" + pad(i) + ".bin", blob).then(function () { pending--; bytes += blob.size; }, function (e) { pending--; throw e; }); }); };
        t.meta = function (m) { return enq(function () { return writeFile(td, "meta.json", JSON.stringify(m)); }); };
        t.flush = function () { return queue; };
        return t.meta(meta).then(function () { return t; });
      });
    },
    list: function () {
      return rootDir().then(function (r) {
        var out = [];
        return (async function () {
          for await (var e of r.entries()) {
            if (e[1].kind !== "directory") continue;
            var d = e[1], meta = null, chunks = 0, bytes = 0;
            try { meta = await readJSON(d, "meta.json"); } catch (x) { meta = null; }
            for await (var f of d.entries()) { if (f[1].kind === "file" && /^c\d+\.bin$/.test(f[0])) { chunks++; try { bytes += (await f[1].getFile()).size; } catch (x) {} } }
            out.push({ id: e[0], meta: meta, chunks: chunks, bytes: bytes });
          }
          return out;
        })();
      });
    },
    raw: function (id, type) {
      return rootDir().then(function (r) { return r.getDirectoryHandle(id); }).then(function (d) {
        return (async function () {
          var names = [];
          for await (var f of d.entries()) { if (f[1].kind === "file" && /^c\d+\.bin$/.test(f[0])) names.push(f[0]); }
          names.sort();
          var files = [];
          for (var i = 0; i < names.length; i++) files.push(await (await d.getFileHandle(names[i])).getFile());
          return new Blob(files, { type: type || "" });
        })();
      });
    },
    remove: function (id) { return rootDir().then(function (r) { return r.removeEntry(id, { recursive: true }); }); }
  };

  /* ---------------- IndexedDB ---------------- */
  function db() {
    if (idbp) return idbp;
    idbp = new Promise(function (ok, no) {
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { var d = r.result; d.createObjectStore("takes", { keyPath: "id" }); d.createObjectStore("chunks", { keyPath: ["id", "i"] }); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
    });
    return idbp;
  }
  function tx(stores, mode, fn) {
    return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction(stores, mode), res = fn(t); t.oncomplete = function () { ok(res && res.result !== undefined ? res.result : res); }; t.onerror = t.onabort = function () { no(t.error || new Error("IndexedDB write failed")); }; }); });
  }
  var idb = {
    create: function (id, meta) {
      var n = 0, queue = Promise.resolve(), bytes = 0, pending = 0, t = { id: id, error: null, kind: "idb" };
      function enq(fn) { queue = queue.then(fn); queue.catch(function (e) { t.error = t.error || e; }); return queue; }
      Object.defineProperties(t, { bytes: { get: function () { return bytes; } }, pending: { get: function () { return pending; } }, chunks: { get: function () { return n; } } });
      t.append = function (blob) { var i = ++n; pending++; return enq(function () { return tx(["chunks"], "readwrite", function (x) { x.objectStore("chunks").put({ id: id, i: i, blob: blob }); }).then(function () { pending--; bytes += blob.size; }, function (e) { pending--; throw e; }); }); };
      t.meta = function (m) { return enq(function () { return tx(["takes"], "readwrite", function (x) { x.objectStore("takes").put({ id: id, meta: m }); }); }); };
      t.flush = function () { return queue; };
      return t.meta(meta).then(function () { return t; });
    },
    list: function () {
      return db().then(function (d) {
        return new Promise(function (ok, no) {
          var out = [], t = d.transaction(["takes", "chunks"], "readonly"), rq = t.objectStore("takes").openCursor();
          rq.onsuccess = function () { var c = rq.result; if (c) { out.push({ id: c.value.id, meta: c.value.meta, chunks: 0, bytes: 0 }); c.continue(); } else {
            var cr = t.objectStore("chunks").openCursor();
            cr.onsuccess = function () { var c2 = cr.result; if (c2) { var o = out.filter(function (x) { return x.id === c2.value.id; })[0]; if (o) { o.chunks++; o.bytes += c2.value.blob.size; } c2.continue(); } };
          } };
          t.oncomplete = function () { ok(out); }; t.onerror = function () { no(t.error); };
        });
      });
    },
    raw: function (id, type) {
      return db().then(function (d) {
        return new Promise(function (ok, no) {
          var parts = [], t = d.transaction(["chunks"], "readonly"), rq = t.objectStore("chunks").openCursor(IDBKeyRange.bound([id, 0], [id, Infinity]));
          rq.onsuccess = function () { var c = rq.result; if (c) { parts.push(c.value.blob); c.continue(); } };
          t.oncomplete = function () { ok(new Blob(parts, { type: type || "" })); }; t.onerror = function () { no(t.error); };
        });
      });
    },
    remove: function (id) { return tx(["takes", "chunks"], "readwrite", function (x) { x.objectStore("takes").delete(id); x.objectStore("chunks").delete(IDBKeyRange.bound([id, 0], [id, Infinity])); }); }
  };

  function backend() { return kind === "opfs" ? opfs : idb; }

  /* ---------------- WebM header: insert the Duration MediaRecorder leaves out ---------------- */
  function vlen(b) { for (var l = 1, m = 0x80; l <= 8; l++, m >>= 1) if (b & m) return l; return 0; }
  function rId(u, p) { var l = vlen(u[p]); if (!l || l > 4) return null; var v = 0; for (var i = 0; i < l; i++) v = v * 256 + u[p + i]; return { id: v, len: l }; }
  function rSize(u, p) { var l = vlen(u[p]); if (!l) return null; var top = 0xFF >> l, v = u[p] & top, ones = v === top; for (var i = 1; i < l; i++) { v = v * 256 + u[p + i]; if (u[p + i] !== 0xFF) ones = false; } return { size: v, len: l, unknown: ones }; }
  function patchWebm(u, durSec) {
    var p = 0, a = rId(u, p), s;
    if (!a || a.id !== 0x1A45DFA3) return null;
    s = rSize(u, p + a.len); if (!s || s.unknown) return null; p += a.len + s.len + s.size;
    a = rId(u, p); if (!a || a.id !== 0x18538067) return null;
    s = rSize(u, p + a.len); if (!s || !s.unknown) return null;   /* a Segment with a known size would need its size fixed too: not patched */
    p += a.len + s.len;
    while (p < u.length - 16) {
      a = rId(u, p); if (!a) return null; s = rSize(u, p + a.len); if (!s || s.unknown) return null;
      var hdr = a.len + s.len, pay = p + hdr, end = pay + s.size;
      if (a.id === 0x1F43B675) return null;   /* a Cluster before an Info: nothing to patch */
      if (a.id === 0x1549A966) {
        if (end > u.length) return null;
        var scale = 1000000, keep = [], q = pay;
        while (q < end) {
          var ca = rId(u, q), cs = ca && rSize(u, q + ca.len); if (!ca || !cs || cs.unknown) return null;
          var cend = q + ca.len + cs.len + cs.size;
          if (ca.id === 0x2AD7B1) { var v = 0; for (var i = q + ca.len + cs.len; i < cend; i++) v = v * 256 + u[i]; if (v) scale = v; }
          if (ca.id !== 0x4489) keep.push(u.subarray(q, cend));
          q = cend;
        }
        var d = new Uint8Array(11), dv = new DataView(d.buffer); d[0] = 0x44; d[1] = 0x89; d[2] = 0x88; dv.setFloat64(3, durSec * 1e9 / scale, false);
        var total = d.length; keep.forEach(function (k) { total += k.length; });
        var head = new Uint8Array([0x15, 0x49, 0xA9, 0x66, 0x10 | ((total >>> 24) & 0x0F), (total >>> 16) & 255, (total >>> 8) & 255, total & 255]);
        return { prefix: [u.subarray(0, p), head].concat(keep, [d]), cut: end };
      }
      p = end;
    }
    return null;
  }

  /* end of a WebM that was cut short: the last Cluster's start time plus one chunk (the recorder's timeslice is one second), so the header never undercounts */
  function lastClusterSec(u) {
    for (var i = u.length - 12; i >= 0; i--) {
      if (u[i] === 0x1F && u[i + 1] === 0x43 && u[i + 2] === 0xB6 && u[i + 3] === 0x75) {
        var sz = rSize(u, i + 4); if (!sz) continue; var p = i + 4 + sz.len, a = rId(u, p);
        if (a && a.id === 0xE7) { var ts = rSize(u, p + a.len); if (!ts || ts.unknown || ts.size > 6) continue; var v = 0; for (var k = 0; k < ts.size; k++) v = v * 256 + u[p + a.len + ts.len + k]; if (v >= 0 && v < 1e8) return v / 1000 + 1; }
      }
    }
    return null;
  }

  var S = {
    get kind() { return kind; },
    init: function () {
      if (kind) return Promise.resolve(kind);
      var tryOpfs = forced !== "idb" && opfsOK();
      var probe = tryOpfs ? rootDir().then(function (d) { return writeFile(d, ".probe", "1"); }).then(function () { return "opfs"; }, function () { return "idb"; }) : Promise.resolve("idb");
      return probe.then(function (k) {
        kind = k;
        if (k === "idb") return db().then(function () { return k; });
        return k;
      }).then(function (k) { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} return k; });
    },
    create: function (id, meta) { return backend().create(id, meta); },
    list: function () { return backend().list(); },
    raw: function (id, type) { return backend().raw(id, type); },
    remove: function (id) { return backend().remove(id); },
    estimate: function () {
      if (!navigator.storage || !navigator.storage.estimate) return Promise.resolve({ quota: 0, usage: 0, free: Infinity, known: false });
      return navigator.storage.estimate().then(function (e) { return { quota: e.quota || 0, usage: e.usage || 0, free: (e.quota || 0) - (e.usage || 0), known: true }; }, function () { return { quota: 0, usage: 0, free: Infinity, known: false }; });
    },
    /* the whole take as one lazy Blob; for WebM the Duration is inserted into the header */
    finalBlob: function (id, mime, durSec) {
      return S.raw(id, mime).then(function (raw) {
        if (!/webm/i.test(mime || "") || !(durSec > 0) || !raw.size) return { blob: raw, patched: false };
        return raw.slice(0, 65536).arrayBuffer().then(function (ab) {
          var r = null; try { r = patchWebm(new Uint8Array(ab), durSec); } catch (e) { r = null; }
          if (!r) return { blob: raw, patched: false };
          return { blob: new Blob(r.prefix.concat([raw.slice(r.cut)]), { type: raw.type }), patched: true };
        });
      });
    },
    /* duration of a take that has no recorded end (a recovered one): null when it cannot be read */
    scanDuration: function (id, mime) {
      if (!/webm/i.test(mime || "")) return Promise.resolve(null);
      return S.raw(id, mime).then(function (raw) { return raw.slice(Math.max(0, raw.size - 3145728)).arrayBuffer(); }).then(function (ab) { return lastClusterSec(new Uint8Array(ab)); }, function () { return null; });
    },
    _patchWebm: patchWebm
  };
  window.HZStore = S;
})();
