/* HAMZA v1.19 — sculpted glass busts for the 19 agents.
   Personas come from the approved Personas sheet (16 Nov 2026). Liquid-glass
   treatment from CRB_NJR_26: satin resin skin, glossy glass hair/fabric, the
   agent's colour on clothing, accessory and rim. No image files: all code.
   API: CerebroAvatars.makeBust(THREE, code, colorHex) -> {group, tick(t), setMood(s)} */
(function () {
  "use strict";
  var SKIN = [0xf2c9a6, 0xe8b28c, 0xd1966a, 0xb97e52, 0x8a5a3b, 0x6b4630];
  // persona table: f female, s skin index, h hair {c colour, st style}, fh facial hair, ew eyewear, ex extras, col collar
  var P = {
    KR: { f: 1, s: 1, h: { c: 0x3a2317, st: "loose" }, ew: 0, ex: ["tattoo"], col: "soft" },
    GD: { f: 0, s: 2, h: { c: 0, st: "bald" }, ew: "bigshades", col: "soft" },
    BL: { f: 0, s: 4, h: { c: 0x17120f, st: "curly" }, ew: "round", col: "soft" },
    EG: { f: 0, s: 1, h: { c: 0x2f2017, st: "knit" }, col: "hoodie" },
    RS: { f: 1, s: 0, h: { c: 0x3a2317, st: "messybun" }, ex: ["fleck"], col: "soft" },
    BI: { f: 0, s: 2, h: { c: 0x17120f, st: "slick" }, col: "suit" },
    PP: { f: 0, s: 3, h: { c: 0x1a1410, st: "buzz" }, ew: "clear", ex: ["headset"], col: "hoodie" },
    ZB: { f: 1, s: 0, h: { c: 0xd9b36a, st: "pony" }, ex: ["earpiece"], col: "soft" },
    SM: { f: 1, s: 3, h: { c: 0x1d1510, st: "shoulder" }, ex: ["hoops", "phonesneck"], col: "soft" },
    MN: { f: 0, s: 2, h: { c: 0x2f2017, st: "sidepart" }, fh: "short", col: "cardigan" },
    DR: { f: 0, s: 3, h: { c: 0x17120f, st: "backcap" }, col: "soft" },
    FK: { f: 0, s: 2, h: { c: 0x8f8a84, st: "saltpepper" }, fh: "salt", col: "turtleneck" },
    KT: { f: 1, s: 2, h: { c: 0x2b1d12, st: "bunpen" }, ex: ["earring"], col: "soft" },
    BN: { f: 0, s: 1, h: { c: 0x241a12, st: "buzz" }, ex: ["headset"], col: "hoodie" },
    MU: { f: 0, s: 4, h: { c: 0x17120f, st: "curly" }, ex: ["phoneson"], col: "soft" },
    DW: { f: 0, s: 1, h: { c: 0xb9bcbf, st: "grey" }, ew: "halfmoon", col: "waistcoat" },
    HR: { f: 1, s: 0, h: { c: 0x17120f, st: "bob" }, ex: ["liner"], col: "soft" },
    WS: { f: 1, s: 1, h: { c: 0x4a331f, st: "pixie" }, ew: "clear", col: "soft" },
    AM: { f: 1, s: 3, h: { c: 0x2b1d12, st: "pulled" }, col: "blazer" },
    HS: { f: 0, s: 2, h: { c: 0x241a12, st: "neat" }, fh: "neat", col: "crisp" }
  };

  function mergeGeos(THREE, items) {
    var pos = [], nor = [], total = 0;
    items.forEach(function (it) {
      var g = it.g.index ? it.g.toNonIndexed() : it.g;
      g.applyMatrix4(it.m);
      pos.push(g.attributes.position.array); nor.push(g.attributes.normal.array);
      total += g.attributes.position.array.length;
    });
    var Pp = new Float32Array(total), Nn = new Float32Array(total), o = 0;
    for (var i = 0; i < pos.length; i++) { Pp.set(pos[i], o); Nn.set(nor[i], o); o += pos[i].length; }
    var out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(Pp, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(Nn, 3));
    return out;
  }

  function tattooTex(THREE) {
    var c = document.createElement("canvas"); c.width = c.height = 128; var g = c.getContext("2d");
    g.clearRect(0, 0, 128, 128); g.strokeStyle = "rgba(40,30,55,.0)";
    g.strokeStyle = "#2e2437"; g.lineWidth = 5; g.lineCap = "round"; g.lineJoin = "round";
    // small line-art bunny: two ears, round head, dot eye, whisker
    g.beginPath(); g.arc(64, 78, 26, 0, Math.PI * 2); g.stroke();                       // head
    g.beginPath(); g.ellipse(50, 38, 8, 22, -0.25, 0, Math.PI * 2); g.stroke();         // ear L
    g.beginPath(); g.ellipse(76, 36, 8, 24, 0.18, 0, Math.PI * 2); g.stroke();          // ear R
    g.fillStyle = "#2e2437"; g.beginPath(); g.arc(56, 74, 3.4, 0, 7); g.fill();          // eye
    g.beginPath(); g.moveTo(84, 82); g.lineTo(98, 78); g.moveTo(84, 88); g.lineTo(98, 90); g.stroke(); // whiskers
    var t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; return t;
  }
  var TATTOO = null;

  function makeBust(THREE, code, colorHex) {
    var p = P[code] || P.BL, G = new THREE.Group(), col = new THREE.Color(colorHex || 0x65acff);
    var skin = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(SKIN[p.s]).multiplyScalar(0.8), roughness: 0.55, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.5 });
    var skinD = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(SKIN[p.s]).multiplyScalar(0.82), roughness: 0.5, clearcoat: 0.4 });
    var hairM = new THREE.MeshPhysicalMaterial({ color: p.h.c || 0x2f2017, roughness: 0.55, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.35 });
    var colGlass = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.16, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.2, transparent: true, opacity: 0.96, emissive: col, emissiveIntensity: 0.07 });
    var darkM = new THREE.MeshPhysicalMaterial({ color: 0x16181d, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.15 });
    var SKb = [], HRb = [], CLb = [], DKb = [];
    var M = new THREE.Matrix4(), E = new THREE.Euler(), V = new THREE.Vector3(), Q = new THREE.Quaternion();
    function put(bucket, geo, x, y, z, sx, sy, sz, rx, ry, rz) {
      E.set(rx || 0, ry || 0, rz || 0); Q.setFromEuler(E); V.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
      M.compose(new THREE.Vector3(x, y, z), Q.clone(), V.clone());
      bucket.push({ g: geo, m: M.clone() });
    }
    var sph = function (r, a, b) { return new THREE.SphereGeometry(r, a || 24, b || 18); };
    var cyl = function (rt, rb, h, s) { return new THREE.CylinderGeometry(rt, rb, h, s || 20); };
    var tor = function (r, t, arc) { return new THREE.TorusGeometry(r, t, 10, 26, arc || Math.PI * 2); };
    var box = function (a, b, c2) { return new THREE.BoxGeometry(a, b, c2); };
    var f = p.f, jawW = f ? 0.74 : 0.82, browTh = f ? 0.011 : 0.016;

    /* --- skull, jaw, neck, ears, nose, cheeks (merged skin) --- */
    put(SKb, sph(0.40, 28, 22), 0, 0.07, 0, 0.94, 1.06, 0.97);                   // cranium
    put(SKb, sph(0.335, 24, 18), 0, -0.135, 0.028, jawW, 0.92, 0.84);            // mid face / jaw
    put(SKb, sph(0.16, 18, 14), 0, -0.345, 0.1, f ? 0.62 : 0.72, 0.5, 0.58);     // chin
    put(SKb, cyl(0.125, 0.155, 0.34), 0, -0.5, -0.01);                            // neck
    put(SKb, sph(0.068, 14, 12), -0.365, 0.015, -0.015, 0.5, 1, 0.72);            // ears
    put(SKb, sph(0.068, 14, 12), 0.365, 0.015, -0.015, 0.5, 1, 0.72);
    put(SKb, sph(0.05, 14, 12), 0, -0.06, 0.378, 0.66, 1.1, 0.9);                 // nose tip
    put(SKb, cyl(0.028, 0.045, 0.16, 10), 0, 0.028, 0.37, 1, 1, 0.7, 0.22);       // nose bridge
    put(SKb, sph(0.09, 14, 12), -0.155, -0.09, 0.245, 0.9, 0.62, 0.34);            // cheeks, subtle
    put(SKb, sph(0.09, 14, 12), 0.155, -0.09, 0.245, 0.9, 0.62, 0.34);
    put(SKb, tor(0.058, 0.013, Math.PI), 0, -0.225, 0.328, 1, 0.62, 1, 0, 0, Math.PI); // upper lip shelf (skin)

    /* --- hair / headwear --- */
    var st = p.h.st;
    function hairShell(rr, open, back) { // tilted back so the front edge sits above the brow
      put(HRb, new THREE.SphereGeometry(rr, 26, 20, 0, Math.PI * 2, 0, open), 0, 0.1, back || -0.03, 0.99, 1.04, 1.0, -0.38);
    }
    if (st === "bald") {}
    else if (st === "buzz") hairShell(0.405, Math.PI * 0.52);
    else if (st === "slick") { hairShell(0.415, Math.PI * 0.55); }
    else if (st === "grey" || st === "saltpepper" || st === "sidepart" || st === "neat") { hairShell(0.42, Math.PI * 0.58); }
    else if (st === "pixie") { hairShell(0.43, Math.PI * 0.6); put(HRb, sph(0.12, 14, 10), 0.06, 0.42, 0.18, 1.4, 0.5, 1.1, 0, 0, -0.3); }
    else if (st === "curly") { hairShell(0.42, Math.PI * 0.5); for (var ci = 0; ci < 26; ci++) { var a = ci / 26 * Math.PI * 2, rr2 = 0.40, ph = 0.45 + 0.4 * ((ci * 37) % 10) / 10; var hx = Math.cos(a) * Math.sin(ph) * rr2, hy = 0.085 + Math.cos(ph) * rr2 * 1.05, hz = Math.sin(a) * Math.sin(ph) * rr2 - 0.02; if (hz > 0.26) continue; put(HRb, sph(0.07, 8, 7), hx, hy, hz); } }
    else if (st === "bob") { hairShell(0.44, Math.PI * 0.62); put(HRb, sph(0.3, 16, 12), -0.31, -0.07, -0.05, 0.42, 1.15, 0.72); put(HRb, sph(0.3, 16, 12), 0.31, -0.07, -0.05, 0.42, 1.15, 0.72); }
    else if (st === "loose" || st === "shoulder") { hairShell(0.445, Math.PI * 0.6); put(HRb, sph(0.33, 18, 14), -0.3, -0.22, -0.1, 0.42, 1.5, 0.78); put(HRb, sph(0.33, 18, 14), 0.3, -0.22, -0.1, 0.42, 1.5, 0.78); put(HRb, sph(0.36, 18, 14), 0, -0.1, -0.26, 1.05, 1.5, 0.5); }
    else if (st === "messybun" || st === "bunpen" || st === "pulled") { hairShell(0.425, Math.PI * 0.58); put(HRb, sph(st === "pulled" ? 0.11 : 0.15, 14, 10), 0, st === "pulled" ? 0.17 : 0.43, -0.33, 1, 1, 1); if (st === "messybun") { put(HRb, sph(0.05, 8, 6), 0.1, 0.5, -0.3); put(HRb, sph(0.04, 8, 6), -0.09, 0.47, -0.36); } }
    else if (st === "pony") { hairShell(0.43, Math.PI * 0.58); put(HRb, sph(0.1, 12, 10), 0, 0.3, -0.4); put(HRb, cyl(0.07, 0.045, 0.5, 10), 0, -0.02, -0.46, 1, 1, 1, 0.5); put(HRb, sph(0.05, 10, 8), 0, -0.28, -0.52); }
    else if (st === "knit") { put(CLb, new THREE.SphereGeometry(0.43, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), 0, 0.1, -0.01, 0.98, 1.1, 0.98); put(CLb, tor(0.405, 0.055, Math.PI * 2), 0, 0.09, -0.01, 1, 1, 0.95, Math.PI / 2); put(CLb, sph(0.07, 10, 8), 0, 0.56, -0.02); }
    else if (st === "backcap") { hairShell(0.405, Math.PI * 0.4); put(CLb, new THREE.SphereGeometry(0.425, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, 0.1, 0, 1, 1.02, 1); put(CLb, box(0.3, 0.02, 0.22), 0, 0.14, -0.44, 1, 1, 1, 0.35); put(CLb, tor(0.42, 0.028, Math.PI * 2), 0, 0.1, 0, 1, 1, 1, Math.PI / 2); }

    /* --- facial hair --- */
    if (p.fh) {
      var bm = p.fh === "salt" ? new THREE.MeshPhysicalMaterial({ color: 0x9a948c, roughness: 0.5, clearcoat: 0.5 }) : hairM;
      var BB = p.fh === "salt" ? [] : HRb;
      var putB = function () { put.apply(null, [BB].concat([].slice.call(arguments))); };
      putB(new THREE.SphereGeometry(0.345, 22, 16, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.42), 0, -0.13, 0.03, jawW + 0.05, 0.98, 0.9);
      putB(sph(0.1, 12, 10), 0, -0.34, 0.16, 1.1, p.fh === "short" ? 0.55 : 0.75, 0.8);
      putB(tor(0.062, 0.016, Math.PI), 0, -0.175, 0.345, 1.05, 0.7, 1, 0, 0, Math.PI); // moustache
      if (p.fh === "salt") { var bg = mergeGeos(THREE, BB); var bmh = new THREE.Mesh(bg, bm); G.add(bmh); }
    }

    /* --- collar / clothing (agent colour) --- */
    put(CLb, cyl(0.17, 0.46, 0.34, 26), 0, -0.76, -0.02);                         // shoulders
    if (p.col === "turtleneck") put(CLb, cyl(0.165, 0.185, 0.2, 20), 0, -0.56, -0.01);
    if (p.col === "hoodie") { put(CLb, tor(0.21, 0.06, Math.PI * 2), 0, -0.6, -0.01, 1, 1, 1, Math.PI / 2.1); put(CLb, sph(0.2, 14, 10), 0, -0.68, -0.3, 1.2, 0.8, 0.7); }
    if (p.col === "suit" || p.col === "blazer" || p.col === "cardigan" || p.col === "waistcoat") {
      put(DKb, box(0.2, 0.26, 0.05), -0.14, -0.72, 0.17, 1, 1, 1, -0.12, 0.35, 0.3);  // lapels
      put(DKb, box(0.2, 0.26, 0.05), 0.14, -0.72, 0.17, 1, 1, 1, -0.12, -0.35, -0.3);
      if (p.col === "suit") { put(CLb, box(0.07, 0.07, 0.03), 0, -0.64, 0.2, 1, 1, 1, 0, 0, Math.PI / 4); put(CLb, box(0.075, 0.2, 0.025), 0, -0.78, 0.21, 1, 1, 1, 0.08); }
    }
    if (p.col === "crisp") { put(DKb, box(0.1, 0.09, 0.03), -0.08, -0.63, 0.165, 1, 1, 1, 0, 0.2, 0.5); put(DKb, box(0.1, 0.09, 0.03), 0.08, -0.63, 0.165, 1, 1, 1, 0, -0.2, -0.5); }

    /* --- extras --- */
    (p.ex || []).forEach(function (x) {
      if (x === "hoops") { put(CLb, tor(0.085, 0.012), -0.37, -0.14, -0.01); put(CLb, tor(0.085, 0.012), 0.37, -0.14, -0.01); }
      if (x === "earring") put(CLb, tor(0.045, 0.011), 0.37, -0.1, -0.01);
      if (x === "earpiece") put(CLb, sph(0.045, 10, 8), 0.38, 0.03, 0.02, 0.7, 1.4, 0.7);
      if (x === "pen") put(CLb, cyl(0.016, 0.016, 0.34, 8), 0, 0.47, -0.32, 1, 1, 1, 0, 0, Math.PI / 2.4);
      if (x === "headset") { put(DKb, sph(0.07, 10, 8), -0.38, 0.02, 0, 0.5, 1, 1); put(DKb, cyl(0.012, 0.012, 0.3, 8), -0.3, -0.12, 0.2, 1, 1, 1, 0.5, 0, 1.1); put(CLb, sph(0.03, 8, 6), -0.16, -0.26, 0.33); }
      if (x === "phoneson") { put(DKb, tor(0.43, 0.03, Math.PI), 0, 0.09, -0.01, 1, 1.05, 1, 0, 0, 0); put(CLb, cyl(0.1, 0.1, 0.07, 14), -0.4, 0.0, -0.01, 1, 1, 1, 0, 0, Math.PI / 2); put(CLb, cyl(0.1, 0.1, 0.07, 14), 0.4, 0.0, -0.01, 1, 1, 1, 0, 0, Math.PI / 2); }
      if (x === "phonesneck") { put(DKb, tor(0.2, 0.028, Math.PI * 1.3), 0, -0.58, 0.03, 1, 1, 1, Math.PI / 2.4, 0, Math.PI - 0.6); put(CLb, cyl(0.07, 0.07, 0.05, 12), -0.2, -0.64, 0.12, 1, 1, 1, 0.4, 0, Math.PI / 2); put(CLb, cyl(0.07, 0.07, 0.05, 12), 0.2, -0.64, 0.12, 1, 1, 1, 0.4, 0, Math.PI / 2); }
    });

    /* merged static meshes */
    G.add(new THREE.Mesh(mergeGeos(THREE, SKb), skin));
    if (HRb.length) G.add(new THREE.Mesh(mergeGeos(THREE, HRb), hairM));
    if (CLb.length) G.add(new THREE.Mesh(mergeGeos(THREE, CLb), colGlass));
    if (DKb.length) G.add(new THREE.Mesh(mergeGeos(THREE, DKb), darkM));

    /* --- eyes, lids, brows, mouth (animated) --- */
    var eyeW = new THREE.MeshPhysicalMaterial({ color: 0xd5dade, roughness: 0.4, clearcoat: 0.3 });
    var iris = new THREE.MeshPhysicalMaterial({ color: p.s >= 3 ? 0x3a2416 : 0x5b3a1f, roughness: 0.2, clearcoat: 1 });
    var pup = new THREE.MeshBasicMaterial({ color: 0x0c0c10 });
    var U = { lids: [], browL: null, browR: null, mouth: null, seed: Math.random() * 10, mood: "idle" };
    [-1, 1].forEach(function (d) {
      var e1 = new THREE.Mesh(sph(0.062, 16, 12), eyeW); e1.scale.set(1, 0.82, 0.55); e1.position.set(d * 0.145, 0.055, 0.315); G.add(e1);
      var i1 = new THREE.Mesh(sph(0.032, 12, 10), iris); i1.scale.set(1, 1, 0.5); i1.position.set(d * 0.145, 0.055, 0.352); G.add(i1);
      var p1 = new THREE.Mesh(sph(0.015, 8, 8), pup); p1.position.set(d * 0.145, 0.055, 0.365); G.add(p1);
      var hl = new THREE.Mesh(sph(0.007, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.position.set(d * 0.145 + 0.012, 0.072, 0.37); G.add(hl);
      var lid = new THREE.Mesh(new THREE.SphereGeometry(0.066, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), skinD);
      lid.scale.set(1.0, 0.24, 0.58); lid.position.set(d * 0.145, 0.07, 0.313); G.add(lid); U.lids.push(lid);
      if ((p.ex || []).indexOf("liner") >= 0) { var ln = new THREE.Mesh(tor(0.06, 0.008, Math.PI * 0.9), darkM); ln.position.set(d * 0.145, 0.075, 0.345); ln.rotation.set(-0.5, 0, Math.PI * 0.05 * d + (d < 0 ? Math.PI : 0)); G.add(ln); }
      var br = new THREE.Mesh(box(0.115, f ? 0.02 : 0.03, 0.02), hairM);
      br.position.set(d * 0.15, 0.155, 0.332); br.rotation.set(-0.2, d * 0.12, d * -0.1); G.add(br);
      if (d < 0) U.browL = br; else U.browR = br;
    });
    var mouth = new THREE.Mesh(tor(0.062, 0.013, Math.PI * 0.85), new THREE.MeshPhysicalMaterial({ color: f ? 0xa8574f : 0x8e5a48, roughness: 0.3, clearcoat: 0.8 }));
    mouth.position.set(0, -0.205, 0.34); mouth.rotation.set(-0.25, 0, Math.PI + Math.PI * 0.075); G.add(mouth); U.mouth = mouth;

    /* --- eyewear (after eyes so it sits on top) --- */
    var frameM = p.ew === "bigshades" ? darkM : new THREE.MeshPhysicalMaterial({ color: p.ew === "clear" ? 0xcfe6ea : 0x8a5a2e, roughness: 0.2, metalness: 0.3, clearcoat: 1, transparent: p.ew === "clear", opacity: p.ew === "clear" ? 0.75 : 1 });
    if (p.ew === "bigshades") { [-1, 1].forEach(function (d) { var L1 = new THREE.Mesh(box(0.17, 0.125, 0.045), new THREE.MeshPhysicalMaterial({ color: 0x0a0c10, roughness: 0.08, clearcoat: 1 })); L1.position.set(d * 0.15, 0.06, 0.345); G.add(L1); }); var bb = new THREE.Mesh(box(0.08, 0.02, 0.03), darkM); bb.position.set(0, 0.08, 0.36); G.add(bb); [-1, 1].forEach(function (d) { var arm = new THREE.Mesh(box(0.2, 0.016, 0.016), darkM); arm.position.set(d * 0.3, 0.07, 0.18); arm.rotation.y = d * 1.25; G.add(arm); }); }
    else if (p.ew === "round" || p.ew === "clear" || p.ew === "halfmoon") {
      [-1, 1].forEach(function (d) { var ring = new THREE.Mesh(tor(0.085, 0.011, p.ew === "halfmoon" ? Math.PI : Math.PI * 2), frameM); ring.position.set(d * 0.148, p.ew === "halfmoon" ? 0.028 : 0.055, 0.345); if (p.ew === "halfmoon") ring.rotation.z = Math.PI; G.add(ring); });
      var bb2 = new THREE.Mesh(box(0.07, 0.013, 0.013), frameM); bb2.position.set(0, 0.07, 0.35); G.add(bb2);
      [-1, 1].forEach(function (d) { var arm2 = new THREE.Mesh(box(0.2, 0.012, 0.012), frameM); arm2.position.set(d * 0.3, 0.06, 0.19); arm2.rotation.y = d * 1.25; G.add(arm2); });
    }

    /* --- cheek decals --- */
    if ((p.ex || []).indexOf("tattoo") >= 0) {
      if (!TATTOO) TATTOO = tattooTex(THREE);
      var dec = new THREE.Mesh(new THREE.CircleGeometry(0.07, 20), new THREE.MeshBasicMaterial({ map: TATTOO, transparent: true, depthWrite: false }));
      dec.position.set(-0.195, -0.1, 0.295); dec.rotation.set(-0.12, -0.5, 0); G.add(dec);
    }
    if ((p.ex || []).indexOf("fleck") >= 0) { var fl = new THREE.Mesh(sph(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: colorHex })); fl.scale.set(1.5, 1, 0.4); fl.position.set(0.2, -0.07, 0.3); G.add(fl); }

    /* face the bust forward; group is lookAt-ed by the stage */
    var api = {
      group: G,
      setMood: function (s) {
        U.mood = s;
        var m = U.mouth, bl = U.browL, br2 = U.browR;
        if (s === "blocked") { m.rotation.z = Math.PI * 0.075; m.position.y = -0.225; bl.rotation.z = -0.3; br2.rotation.z = 0.3; bl.position.y = br2.position.y = 0.143; }
        else if (s === "working") { m.rotation.z = Math.PI + Math.PI * 0.03; m.position.y = -0.21; bl.rotation.z = -0.2; br2.rotation.z = 0.2; bl.position.y = br2.position.y = 0.148; }
        else if (s === "done") { m.rotation.z = Math.PI + Math.PI * 0.12; m.position.y = -0.2; bl.rotation.z = 0.12; br2.rotation.z = -0.12; bl.position.y = br2.position.y = 0.16; }
        else { m.rotation.z = Math.PI + Math.PI * 0.075; m.position.y = -0.205; bl.rotation.z = 0.1; br2.rotation.z = -0.1; bl.position.y = br2.position.y = 0.155; }
      },
      tick: function (t) {
        // blink: quick close every ~3.2-5s; working talk: light mouth bob
        var cyc = 3.2 + (U.seed % 1.8), ph = (t + U.seed) % cyc, b = ph < 0.13 ? Math.sin(ph / 0.13 * Math.PI) : 0;
        for (var i2 = 0; i2 < U.lids.length; i2++) U.lids[i2].scale.y = 0.24 + 0.85 * b;
        if (U.mood === "working") U.mouth.scale.y = 1 + Math.max(0, Math.sin(t * 9 + U.seed * 3)) * 0.6;
        else U.mouth.scale.y = 1;
      }
    };
    api.setMood("idle");
    return api;
  }
  window.CerebroAvatars = { makeBust: makeBust, personas: P };
})();
