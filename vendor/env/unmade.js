/* UNMADE PIPELINE v2 (Karsa, build 4 Dec 2026, handoff HANDOFF_BUILD_RUN_4DEC2026 from 39 via Hamza): UNMADE produces video ads. 12 stations in 4 lit zones,
   Win (01 The Deal, 02 The Brief, 03 The Market), Think (04 The Insight, 05 The Strategy, 06 The Routes), Decide (07 The Verdict, 08 The Script, 09 The Plan),
   Ship (10 The Shoot, 11 The Final Cut, 12 The Premiere). THE DEAL is a new station at the hall entrance. Stops: G0 Deal (01), G2 Route (07), client approval of
   the script (08), G4 Delivery (12); G1 Brief Lock (02) is HAMZA's. The old production-planning stop and the draft-clip stop are removed: generation follows The Plan.
   No pricing in UNMADE in this run (39, 4 Dec 2026, 05:36): no commercial figures on any station title or line (see pricing_note in the workflow file).
   Station numbers come from the workflow file ('stages', codes 01 to 12); old U-codes (U1 to U11, e.g. in unmade.settings.json ad.*) map to 02 to 12. */
/* UNMADE environment scene (Banna, 17 Nov 2026). Environment id ASSUMED to be "unmade"; confirm against world.json.
   Layout: a horseshoe factory line opening toward the viewer, seven zones, gate chain as a flow line.
   Step wording not confirmed by the SOP is labelled proposed in the workflow file.
   Logo: the real wordmark PNG at the Arrival gate (vendor/env/unmade-logo.png). Fallback: text card, no invented logo.
   Reduced motion: the flow packet stays still. Not run or tested by Banna. */
/* REBUILT AGAIN 29 Nov 2026 (Banna, Karsa job, Contract Section 4 Rev 1): UNMADE is a behind-the-scenes FILM SET on a soundstage: lighting grid with hung Fresnels, c-stands with flags, light stands, softbox, dolly on rails
   pushing in on the hologram's mark, a swinging jib camera, video village, road cases, flats, clapper slate that reads the live run, REC tally. The stations (pipeline v2: 01 to 12), stop gates, hologram, camera film and workflow reading are unchanged.
   Previous hall text follows for history. (Backup: workspace/BN-unmade-film-set/backup/unmade.js.bak-20261129.)
   REBUILT 29 Nov 2026 (Banna): UNMADE is now a production HALL, not a glass sphere on a disc. A steel portal-frame shed with open trusses, an overhead gantry,
   one conveyor down the middle and a glowing loading door at the far end (Audit). Light falls in shafts onto the stations that are working. The stations are the pack's
   stages, read at run time from vendor/env/unmade.workflow.json ('stages' list, steps joined by station number). Every stop (pipeline v2: 01, 07, 08, 12) carries a gate
   frame across the conveyor and turn amber while the run waits for 39. No sphere shell, no hub-and-spoke fibres, no mote particles. Kit: vendor/lib/arch/arch-kit.js. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), R = 3.75;
  var UWF = null;   // the workflow file as served (full titles, stages); falls back to ctx.env.workflow if it cannot be read
  return Promise.all([fetch('vendor/env/unmade.workflow.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return null; }), ctx.need(['arch/arch-kit.js', 'RGBELoader'])]).then(function (rs) { UWF = rs[0];
  var Arch = window.HamzaArch;
  ctx.group.add(root);
  var CYAN = 0x5ee1ff, ICE = 0xb4ddff, COBALT = 0x3a6fb0, AMBER = 0xffb454, RED = 0xff7d86;
  var geos = [], mats = [], stations = [], cards = [], pulse = [], pbrTex = [];

  function mat(c, o) { var m = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o == null ? 1 : o }); mats.push(m); return m; }
  function lineMat(c, o) { var m = new T.LineBasicMaterial({ color: c, transparent: true, opacity: o == null ? 1 : o }); mats.push(m); return m; }
  function geo(g) { geos.push(g); return g; }
  function wire(g, c, o) { var l = new T.LineSegments(geo(new T.EdgesGeometry(g)), lineMat(c, o)); geos.push(g); return l; }

  // v1.49 (Banna, 19 Nov 2026, Tarek's live prompt): SPATIAL OVERHAUL. Four layouts (orbital helix, grid depth matrix, constellation force graph, studio gallery arc) driven by
  // window.HamzaScene.get() (35-scene-controller.js; read only, this file never writes it). Every station group (plinth, outline, card, pods, frames, logo) moves with its zone
  // through the registry att(z, obj); z.p is the live position, z.p0 the studio spot. Studio floor: polished obsidian PBR over a Reflector mirror, a soft-shadow key spot and a
  // #5EE1FF rim light. Not run or tested by Banna (no terminal, no browser): see the build record.
  function pmat(c, o, rough, metal) { var m = new T.MeshPhysicalMaterial({ color: c, roughness: rough, metalness: metal, clearcoat: 0.6, clearcoatRoughness: 0.15, transparent: true, opacity: o, envMapIntensity: 1.2 }); mats.push(m); return m; }
  var base = new T.Mesh(geo(new T.PlaneGeometry(1, 1)), pmat(0x0a141c, 0.8, 0.12, 0.85));   // kept only so the layout code can write its opacity; the floor is the hall's slab
  // ---------- v1.5 (Banna, 21 Nov 2026, Tarek): LIQUID-GLASS SPHERE SHELL. The circular stage sits inside a refractive-look outer sphere using the stage's own
  // glassShellMaterial (03-shaders.js, handed over as ctx.bnShell): fresnel rim 0x7FE9FF, body 0x2F7BFF (the stage shell defaults). Back face drawn first, front face last, so the cards read through it.
  // Light-rim rings (equator + two meridians, cobalt/cyan) and a lit platform lip make it read as a sphere, not a disc. Palette: obsidian, cobalt, ice-cyan only.
  var shellMats = [], HH = 6.6;
  // ---------- v2.0 FILM SET (Banna, 29 Nov 2026, Karsa job, Contract Section 4 Rev 1): UNMADE is a behind-the-scenes SOUNDSTAGE mid-shoot. ----------
  // Static kit (one baked mesh per material kind, vendor/lib/arch/arch-kit.js): painted stage floor, acoustic wall panels, portal ribs, a pipe grid with hung Fresnels, c-stands with flags, light stands, road cases,
  // apple boxes, flats with braces, cable runs, dolly track, video village, director's chairs. Live parts (lit standard materials): the camera dolly pushing in on the hologram's mark, a jib camera swinging,
  // a clapper slate that reads the live run, the REC tally over the load-out door, the village monitors, and additive light cones for the three-point rig on the hologram.
  var A = Arch.create(T, { kinds: { concrete: 0x8a9199, steel: 0x2d3138, sand: 0x2b3037, glow: 0xffd6b0 }, key: [0.1, 0.9, 0.2], keyColor: 0xffb88a, cool: 0x7d93a8, ambient: 0.4, rise: 0.6, fog: 0x090c11, far: 38, height: HH, span: 9 });
  var QY = new T.Quaternion(), EU = new T.Euler(), MM = new T.Matrix4(), ML = new T.Matrix4(), V3 = new T.Vector3(), S3 = new T.Vector3(1, 1, 1), YA = new T.Vector3(0, 1, 0), XA0 = new T.Vector3(1, 0, 0);
  function P3(x, y, z) { return new T.Vector3(x, y, z); }
  function basis(x, y, z, ry, rx) { EU.set(rx || 0, ry || 0, 0, 'YXZ'); QY.setFromEuler(EU); return new T.Matrix4().compose(V3.set(x, y, z), QY, S3); }
  function L(kind, g, B, lx, ly, lz, rx, ry, rz) { EU.set(rx || 0, ry || 0, rz || 0); QY.setFromEuler(EU); ML.compose(V3.set(lx || 0, ly || 0, lz || 0), QY, S3); g.applyMatrix4(B ? MM.multiplyMatrices(B, ML) : ML); A.put(kind, g, 0, 0, 0, 0, 0, 0); }
  function rod(kind, a, b, t) { var d = new T.Vector3().subVectors(b, a), len = Math.max(0.001, d.length()), q = new T.Quaternion().setFromUnitVectors(XA0, d.clone().normalize()); var g = new T.BoxGeometry(len, t, t); g.applyMatrix4(new T.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, S3)); A.put(kind, g, 0, 0, 0, 0, 0, 0); }
  var matCool = new T.MeshBasicMaterial({ color: 0xcfeaff, toneMapped: false }), matCyan = new T.MeshBasicMaterial({ color: 0x7fe9ff, toneMapped: false }); mats.push(matCool, matCyan);
  var smMap = null;
  function sm(c, r, m) { if (!smMap && typeof pbrMaps === 'function') smMap = pbrMaps('steel', 71); var q = new T.MeshStandardMaterial({ color: c, roughness: Math.min(1, r + 0.1), metalness: m, envMapIntensity: 1.2 }); if (smMap) { q.roughnessMap = smMap.r; q.normalMap = smMap.n; q.normalScale = new T.Vector2(0.35, 0.35); } mats.push(q); return q; }
  function LG(g, B, lx, ly, lz, rx, ry, rz, material) { EU.set(rx || 0, ry || 0, rz || 0); QY.setFromEuler(EU); ML.compose(V3.set(lx || 0, ly || 0, lz || 0), QY, S3); g.applyMatrix4(B ? MM.multiplyMatrices(B, ML) : ML); var m = new T.Mesh(geo(g), material); m.userData.noPick = true; root.add(m); return m; }
  var TEXB = 'vendor/env/unmade-tex/', ctl = new T.TextureLoader(), envMats = [];
  function ltex(fn, srgb) { var t = ctl.load(TEXB + fn); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.encoding = T.sRGBEncoding; pbrTex.push(t); return t; }
  // 2 Dec 2026 (Banna): real CC0 Poly Haven 1K maps (albedo + normal + roughness) on the set. set = floor | wall | steel | abs | mdf
  function realPbr(set, tint, rough, metal, nS) { var m = new T.MeshPhysicalMaterial({ map: ltex(set + '_diff.jpg', true), normalMap: ltex(set + '_nor.jpg'), roughnessMap: ltex(set + '_rough.jpg'), normalScale: new T.Vector2(nS || 0.8, nS || 0.8), color: tint, roughness: rough, metalness: metal || 0, envMapIntensity: 0.6, clearcoat: 0, clearcoatRoughness: 0.4 }); mats.push(m); envMats.push(m); return m; }
  var absM = realPbr('abs', 0x1c1c1e, 0.9, 0, 0.9), aluM = realPbr('steel', 0xd6dade, 0.42, 1, 0.5), mdfM = realPbr('mdf', 0x7d8a96, 0.85, 0, 0.7);
  function realBox(w, h, d, x, y, z, ry, m) { var g = new T.BoxGeometry(w, h, d); boxUV(g); var q = new T.Mesh(geo(g), m); q.position.set(x, y, z); q.rotation.y = ry || 0; q.castShadow = true; q.receiveShadow = true; q.userData.noPick = true; root.add(q); return q; }
  var HOLO = P3(0, 1.0, 0.3), GRID = HH - 1.0;   // the hologram's mark and the height of the lighting grid pipes

  // stage shell: painted floor with a slab edge, acoustic wall panels (dark, ribbed, two tones), a low side wall so the set reads from above, the load-out door at the far end
  A.slab('sand', 22.5, 27, 0, 0, -1); A.box('sand', 22.5, 0.6, 27, 0, -0.31, -1);   // 2 Dec 2026 (39: 'make it 50% wider'): hall width x1.5, 15 m to 22.5 m
  for (var wx = -9.9; wx <= 9.9; wx += 0.6) { if (Math.abs(wx) < 1.5) continue; A.box(Math.round((wx + 10.3) / 0.6) % 2 ? 'concrete' : 'steel', 0.5, HH + 0.4, 0.25, wx, (HH + 0.4) / 2, -13.8); }
  A.box('steel', 3.6, 1.2, 0.5, 0, HH - 0.4, -13.8); A.box('glow', 2.6, HH - 1.3, 0.06, 0, (HH - 1.3) / 2, -14.2);
  [-1.3, 0, 1.3].forEach(function (mx) { A.box('steel', 0.05, HH - 1.3, 0.1, mx, (HH - 1.3) / 2, -14.1); });   // roller-door ribs against the daylight slot
  [-1, 1].forEach(function (sx) { for (var pz = 11; pz > -13.5; pz -= 0.6) { A.box(Math.round(pz / 0.6) % 2 ? 'concrete' : 'steel', 0.22, 3.6, 0.5, sx * 10.5, 1.9, pz); } A.box('steel', 0.3, 0.25, 25, sx * 10.5, 3.85, -1.2); A.box('steel', 0.3, 0.25, 25, sx * 10.5, 0.1, -1.2); });
  // portal ribs of the stage building, four frames with an open lattice header
  [11, 4, -3, -10].forEach(function (fz) {
    [-9.6, 9.6].forEach(function (cx) { A.box('steel', 0.3, HH, 0.3, cx, HH / 2, fz); A.box('concrete', 0.7, 0.4, 0.7, cx, 0.2, fz); });
    A.box('steel', 19.8, 0.14, 0.14, 0, HH, fz); A.box('steel', 19.8, 0.12, 0.12, 0, HH - 0.9, fz);
    for (var dx = -9; dx < 9; dx += 1.0) { var up = (Math.round(dx + 9) % 2) === 0; A.put('steel', new T.BoxGeometry(0.06, 1.1, 0.06), dx + 0.5, HH - 0.45, fz, 0, 0, up ? 0.7 : -0.7); }
  });
  // the lighting grid: long pipes and cross pipes at 5.6 m, hung from the roof trusses by short drops
  [-6.75, -4.5, -2.25, 0, 2.25, 4.5, 6.75].forEach(function (gx) { rod('steel', P3(gx, GRID, 10.5), P3(gx, GRID, -13), 0.07); });
  for (var gz = 10; gz >= -12.5; gz -= 2.5) rod('steel', P3(-7.8, GRID, gz), P3(7.8, GRID, gz), 0.06);
  [11, 4, -3, -10].forEach(function (fz) { [-4.5, 0, 4.5].forEach(function (gx) { A.box('steel', 0.04, HH - GRID - 0.9, 0.04, gx, (GRID + HH - 0.9) / 2, fz); }); });
  // hung fixtures: a Fresnel is a cylinder with a lens face, a rear housing, barn doors and a yoke; pitched with 'YXZ' so +z is the beam
  function fresnel(x, y, z, ry, rx, s, hang) {
    s = s || 1; var B = basis(x, y, z, ry, rx);
    L('steel', new T.CylinderGeometry(0.13 * s, 0.13 * s, 0.34 * s, 16), B, 0, 0, 0, Math.PI / 2, 0, 0);
    L('steel', new T.BoxGeometry(0.2 * s, 0.2 * s, 0.12 * s), B, 0, 0, -0.22 * s);
    L('glow', new T.CylinderGeometry(0.105 * s, 0.105 * s, 0.02 * s, 16), B, 0, 0, 0.175 * s, Math.PI / 2, 0, 0);
    [[0, 0.16, 0.2, 0.3, 0.01], [0, -0.16, 0.2, 0.3, 0.01], [0.16, 0, 0.2, 0.01, 0.3], [-0.16, 0, 0.2, 0.01, 0.3]].forEach(function (d) { L('steel', new T.BoxGeometry(d[3] * s, d[4] * s, 0.012 * s), B, d[0] * s, d[1] * s, d[2] * s, d[4] > d[3] ? 0 : 0.5, d[4] > d[3] ? 0.5 : 0, 0); });
    L('steel', new T.BoxGeometry(0.34 * s, 0.025 * s, 0.025 * s), B, 0, 0.16 * s, 0);
    if (hang != null) A.box('steel', 0.03, hang, 0.03, x, y + 0.2 * s + hang / 2, z);
  }
  for (var hx = -4.5; hx <= 4.5; hx += 1.5) for (var hz = 9; hz > -12; hz -= 5) { if (Math.abs(hx) < 1) continue; var aimY = Math.atan2(0 - hx, 0.3 - hz) * 0.5 + (hx * 0.04); fresnel(hx, GRID - 0.32, hz, aimY, 0.9 + ((hz + 12) % 3) * 0.1, 1.0, 0.16); }
  // Kino tubes and LED panels hung over the work lanes
  [-2.4, 2.4].forEach(function (kx, ki) { for (var kz = 8; kz > -12; kz -= 4.5) { var KB = basis(kx, GRID - 0.3, kz - (ki ? 1.2 : 0), 0, 0.5); L('steel', new T.BoxGeometry(0.16, 0.1, 1.3), KB, 0, 0, 0); LG(new T.BoxGeometry(0.12, 0.02, 1.2), KB, 0, -0.055, 0, 0, 0, 0, matCool); A.box('steel', 0.03, 0.2, 0.03, kx, GRID - 0.12, kz - (ki ? 1.2 : 0)); } });
  // tripods: three slim legs from a head point to the floor, with the bottom of each leg weighted by a sandbag on one
  function tripod(x, z, h0, spread, rot) { for (var k = 0; k < 3; k++) { var a = rot + k * Math.PI * 2 / 3; rod('steel', P3(x, h0, z), P3(x + Math.cos(a) * spread, 0.02, z + Math.sin(a) * spread), 0.028); if (k === 0) A.box('steel', 0.34, 0.08, 0.18, x + Math.cos(a) * spread * 0.55, 0.06, z + Math.sin(a) * spread * 0.55, -a); } }
  // combo light stand with a Fresnel aimed at the hologram's mark
  function lightStand(x, z, h, tx, ty, tz, s) { tripod(x, z, 0.7, 0.55, x * 0.7); A.cyl('steel', 0.02, 0.026, h, 8, x, h / 2, z); var dxz = Math.hypot(tx - x, tz - z); fresnel(x, h + 0.1, z, Math.atan2(tx - x, tz - z), Math.atan2(h + 0.1 - ty, dxz), s || 1); }
  // c-stand: three-leg base with a turtle, a column, a grip head and arm, and a flag or net on the arm
  function cstand(x, z, h, ry, fw, fh, kind) {
    for (var k = 0; k < 3; k++) { var a = ry + k * Math.PI * 2 / 3; rod('steel', P3(x, 0.15, z), P3(x + Math.cos(a) * 0.5, 0.03, z + Math.sin(a) * 0.5), 0.03); }
    A.cyl('steel', 0.02, 0.024, h, 8, x, h / 2, z); A.box('concrete', 0.06, 0.06, 0.06, x, h, z);
    var ex = x + Math.cos(ry) * 0.7, ez = z + Math.sin(ry) * 0.7; rod('steel', P3(x, h, z), P3(ex, h + 0.04, ez), 0.022);
    A.put(kind || 'steel', new T.BoxGeometry(fw, fh, 0.012), ex, h + 0.04, ez, 0, -ry + Math.PI / 2, 0); A.box('concrete', 0.14, 0.1, 0.08, x + Math.cos(ry + 1) * 0.42, 0.06, z + Math.sin(ry + 1) * 0.42);   // flag plus a sandbag
  }
  // softbox on a stand: a four-sided frustum with a glowing front, tilted to the mark
  function softbox(x, z, h, tx, tz, s) { s = s || 1; tripod(x, z, 0.8, 0.6, 0.5); A.cyl('steel', 0.02, 0.026, h, 8, x, h / 2, z);
    var B = basis(x, h + 0.25, z, Math.atan2(tx - x, tz - z), Math.atan2(h + 0.25 - 1, Math.hypot(tx - x, tz - z)));
    L('steel', new T.CylinderGeometry(0.55 * s, 0.2 * s, 0.55 * s, 4, 1, true), B, 0, 0, 0, Math.PI / 2, Math.PI / 4, 0);
    LG(new T.BoxGeometry(0.76 * s, 0.76 * s, 0.02), B, 0, 0, 0.28 * s, 0, 0, 0, matCool); L('steel', new T.BoxGeometry(0.1, 0.1, 0.18), B, 0, 0, -0.3 * s); }
  // the three-point rig on the hologram: key (warm Fresnel, right), fill (cool softbox, left), back (grid Fresnel behind and above)
  lightStand(3.7, 3.1, 2.1, HOLO.x, HOLO.y, HOLO.z, 1.25); softbox(-3.6, 2.7, 1.9, HOLO.x, HOLO.z, 1.1); fresnel(0.0, GRID - 0.4, -2.6, Math.PI, 0.78, 1.3, 0.1);
  // flags and nets around the rig, and bounce boards
  cstand(3.2, 1.4, 1.9, 2.6, 0.9, 0.6, 'steel'); cstand(-3.3, 0.7, 1.7, 0.4, 0.8, 0.8, 'concrete'); cstand(4.3, -1.4, 2.1, 3.4, 0.6, 1.0, 'steel'); cstand(-4.3, -2.2, 2.0, -0.4, 1.2, 0.5, 'steel'); cstand(4.6, 5.8, 1.6, 2.2, 0.7, 0.7, 'concrete'); cstand(-4.8, 8.4, 1.8, 0.5, 0.9, 0.5, 'steel');
  lightStand(4.5, -5.2, 2.0, 1.2, 1.0, -4.3, 1.0); lightStand(-4.6, -6.5, 1.9, -1.2, 1.0, -6.0, 1.0); softbox(4.7, -9, 1.7, 1.5, -8.3, 0.9); lightStand(-4.4, 5.9, 1.9, -1.2, 1.0, 5.6, 0.9);
  // set dressing upstage: two flats with rear braces and sandbags, the half-built scene
  [[4.9, -3.3, -0.4], [4.9, -7.4, 0.3], [-5.1, -8.7, -0.2]].forEach(function (f) { var fy = f[2]; realBox(1.8, 3.2, 0.07, f[0], 1.62, f[1], fy, mdfM); realBox(1.84, 0.1, 0.1, f[0], 0.05, f[1], fy, aluM);
    rod('steel', P3(f[0] + 0.5 * Math.cos(fy), 0.2, f[1] - 0.5 * Math.sin(fy)), P3(f[0] + 0.5 * Math.cos(fy) + 0.2 * Math.sin(fy) + 0.6, 2.6, f[1] - 0.5 * Math.sin(fy) - 0.9 - 0.2 * Math.cos(fy)), 0.05); A.box('concrete', 0.3, 0.12, 0.2, f[0] + 0.8, 0.07, f[1] - 0.9); A.box('steel', 0.3, 0.12, 0.2, f[0] + 0.6, 0.07, f[1] - 1.05); });
  // road cases, apple boxes, a camera cart and cables
  function rcase(x, y, z, w, h, d, ry) { realBox(w, h, d, x, y, z, ry, absM); realBox(w + 0.03, 0.035, d + 0.03, x, y - h / 2 + 0.02, z, ry, aluM); realBox(w + 0.03, 0.035, d + 0.03, x, y + h / 2 - 0.02, z, ry, aluM);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { var cx = c[0] * w / 2, cz = c[1] * d / 2, cs = Math.sin(ry), cc = Math.cos(ry); realBox(0.035, h, 0.035, x + cx * cc + cz * cs, y, z - cx * cs + cz * cc, ry, aluM); }); }
  function cases(x, z, ry) { rcase(x, 0.31, z, 1.0, 0.62, 0.62, ry); rcase(x - 0.05, 0.89, z, 0.9, 0.5, 0.58, ry + 0.12); }
  cases(-5.5, 10.2, 0.1); cases(-5.6, 9.2, -0.15); cases(5.6, 10.0, 0.2); cases(5.7, -10.6, 0.05); cases(-5.6, -11.4, -0.1); cases(-5.4, -3.8, 0.0);
  function apple(x, z, ry) { A.put('concrete', new T.BoxGeometry(0.5, 0.2, 0.3), x, 0.1, z, 0, ry, 0); A.put('steel', new T.BoxGeometry(0.46, 0.1, 0.28), x + 0.02, 0.25, z, 0, ry + 0.2, 0); A.put('concrete', new T.BoxGeometry(0.3, 0.05, 0.18), x, 0.325, z, 0, ry - 0.1, 0); }
  apple(1.7, 1.6, 0.3); apple(3.6, 6.4, 0.8); apple(-3.6, 3.6, -0.4); apple(5.4, 2.0, 0.1); apple(-5.2, -0.8, 0.5);
  function cable(pts) { for (var k = 0; k < pts.length - 1; k++) rod('steel', P3(pts[k][0], 0.025, pts[k][1]), P3(pts[k + 1][0], 0.025, pts[k + 1][1]), 0.05); }
  cable([[3.7, 3.1], [3.4, 4.3], [4.8, 5.6], [5.9, 7.0], [6.0, 9.6]]); cable([[-3.6, 2.7], [-4.4, 3.8], [-5.0, 6.6], [-5.5, 8.6]]); cable([[4.5, -5.2], [4.0, -6.8], [5.2, -8.4], [5.6, -10.2]]); cable([[-4.6, -6.5], [-5.2, -8.0], [-5.5, -10.8]]);
  // dolly track: two rails and sleepers, six metres of straight track pointed at the hologram's mark, with buffers at each end
  [-0.2, 0.2].forEach(function (rx) { rod('steel', P3(rx, 0.06, 10.6), P3(rx, 0.06, 2.2), 0.045); });
  for (var sz = 10.5; sz >= 2.3; sz -= 0.35) A.box('concrete', 0.7, 0.03, 0.07, 0, 0.025, sz);
  A.box('steel', 0.6, 0.16, 0.1, 0, 0.1, 2.1); A.box('steel', 0.6, 0.16, 0.1, 0, 0.1, 10.7);
  // video village: a canopy on four poles, a table, three monitor frames, two director's chairs
  [[-1.1, -0.7], [1.1, -0.7], [-1.1, 0.7], [1.1, 0.7]].forEach(function (c) { A.cyl('steel', 0.025, 0.025, 2.2, 8, -8.0 + c[0], 1.1, -6.6 + c[1]); });
  A.box('steel', 2.4, 0.05, 1.7, -8.0, 2.22, -6.6); A.box('concrete', 2.2, 0.06, 0.7, -8.0, 0.85, -6.9); [-0.9, 0.9].forEach(function (tx) { A.box('steel', 0.05, 0.85, 0.05, -5.2 + tx, 0.43, -6.9); });
  [-0.62, 0, 0.62].forEach(function (mx) { A.box('steel', 0.54, 0.34, 0.04, -8.0 + mx, 1.2, -6.95, 0.12 * (mx > 0 ? -1 : 1)); A.box('steel', 0.05, 0.3, 0.05, -5.2 + mx, 1.02, -7.0); });
  [-0.55, 0.55].forEach(function (cx, ci) { var cxx = -5.2 + cx, czz = -5.7, ry = ci ? 0.5 : -0.4; A.put('steel', new T.BoxGeometry(0.46, 0.04, 0.42), cxx, 0.46, czz, 0, ry, 0); A.put('steel', new T.BoxGeometry(0.46, 0.34, 0.03), cxx - Math.sin(ry) * 0.2, 0.74, czz - Math.cos(ry) * 0.2, 0, ry, 0);
    [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]].forEach(function (l) { A.box('steel', 0.03, 0.46, 0.03, cxx + l[0], 0.23, czz + l[1], ry); }); });
  // a boom pole with a blimped mic aimed at the mark, held on a stand
  tripod(3.9, 0.9, 0.9, 0.6, 1.1); A.cyl('steel', 0.025, 0.03, 1.9, 8, 3.9, 0.95, 0.9); rod('steel', P3(3.9, 1.9, 0.9), P3(0.35, 2.55, 0.35), 0.025); A.put('concrete', new T.CylinderGeometry(0.05, 0.05, 0.34, 10), 0.5, 2.52, 0.38, 0, 0, Math.PI / 2 - 0.2); A.box('concrete', 0.14, 0.1, 0.1, 3.9, 1.9, 0.9);
  var kitFrom = root.children.length;
  A.finish(root, function (x) { return x.isMaterial ? mat1(x) : geo(x); });
  function mat1(m) { mats.push(m); return m; }
  // ---------- PBR UPGRADE (Banna, 29 Nov 2026, Karsa job Rev 1): the kit's baked vertex-colour shader is swapped for lit MeshStandardMaterial per surface kind. ----------
  // Procedural tileable maps (canvas, no network): a normal map and a roughness map per finish (painted concrete, brushed steel, scuffed stage floor). Box-projected UVs are added in world metres.
  // The kit's baked vertex colour stays as albedo and ambient-occlusion gradient (dark at the floor, lighter up the walls). Distance falloff to the hall fog colour is injected with onBeforeCompile.
  function tileNoise(n, seed) { var g = [], i, j, s = seed; for (i = 0; i < n * n; i++) { s = (s * 16807) % 2147483647; g.push(s / 2147483647); }
    return function (x, y) { var xf = x * n, yf = y * n, xi = Math.floor(xf), yi = Math.floor(yf), fx = xf - xi, fy = yf - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      var a = g[(yi % n) * n + (xi % n)], b = g[(yi % n) * n + ((xi + 1) % n)], c = g[((yi + 1) % n) * n + (xi % n)], d = g[((yi + 1) % n) * n + ((xi + 1) % n)]; return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }; }
  function pbrMaps(kind, seed) {
    var N = 256, hs = new Float32Array(N * N), o1 = tileNoise(8, seed), o2 = tileNoise(16, seed + 7), o3 = tileNoise(64, seed + 13), o4 = tileNoise(128, seed + 5), x, y, i;
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var u = x / N, v = y / N, h;
      if (kind === 'steel') h = 0.35 * o1(u, v) + 0.65 * o4(u * 0.06, v);
      else if (kind === 'floor') h = 0.5 * o1(u, v) + 0.3 * o2(u, v) + 0.2 * o3(u, v);
      else h = 0.35 * o1(u, v) + 0.35 * o2(u, v) + 0.3 * o3(u, v);
      hs[y * N + x] = h; }
    var nc = document.createElement('canvas'), rc = document.createElement('canvas'); nc.width = nc.height = rc.width = rc.height = N;
    var nx = nc.getContext('2d'), rx = rc.getContext('2d'), nd = nx.createImageData(N, N), rd = rx.createImageData(N, N), str = kind === 'steel' ? 2.2 : kind === 'floor' ? 3.2 : 4.2;
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var l = hs[y * N + (x + N - 1) % N], r = hs[y * N + (x + 1) % N], up = hs[((y + N - 1) % N) * N + x], dn = hs[((y + 1) % N) * N + x];
      var dx = (l - r) * str, dy = (up - dn) * str, il = 1 / Math.sqrt(dx * dx + dy * dy + 1); i = (y * N + x) * 4;
      nd.data[i] = (dx * il * 0.5 + 0.5) * 255; nd.data[i + 1] = (dy * il * 0.5 + 0.5) * 255; nd.data[i + 2] = (il * 0.5 + 0.5) * 255; nd.data[i + 3] = 255;
      var h2 = hs[y * N + x], rough = kind === 'steel' ? 0.38 + 0.3 * h2 : kind === 'floor' ? 0.5 + 0.42 * h2 : 0.72 + 0.26 * h2;
      if (kind === 'floor' && ((x * 7 + y * 3) % 61 === 0 || (x * 3 + y * 11) % 97 === 0)) rough = Math.max(0.22, rough - 0.28);   // scuffs and tape lines catch the light
      var g8 = Math.min(255, rough * 255); rd.data[i] = rd.data[i + 1] = rd.data[i + 2] = g8; rd.data[i + 3] = 255; }
    nx.putImageData(nd, 0, 0); rx.putImageData(rd, 0, 0);
    var nt = new T.CanvasTexture(nc), rt = new T.CanvasTexture(rc);
    [nt, rt].forEach(function (t) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; pbrTex.push(t); }); return { n: nt, r: rt };
  }
  function boxUV(g) { var p = g.attributes.position, nrm = g.attributes.normal, uv = new Float32Array(p.count * 2), i, ax, ay, az;
    for (i = 0; i < p.count; i++) { ax = Math.abs(nrm.getX(i)); ay = Math.abs(nrm.getY(i)); az = Math.abs(nrm.getZ(i));
      if (ay >= ax && ay >= az) { uv[i * 2] = p.getX(i) * 0.5; uv[i * 2 + 1] = p.getZ(i) * 0.5; } else if (ax >= az) { uv[i * 2] = p.getZ(i) * 0.5; uv[i * 2 + 1] = p.getY(i) * 0.5; } else { uv[i * 2] = p.getX(i) * 0.5; uv[i * 2 + 1] = p.getY(i) * 0.5; } }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2)); }
  var pbrMats = [], pbrFog = new T.Color(0x090c11);
  function pbrStd(kind, rough, metal, seed, nScale, set, tint) { var mp = pbrMaps(kind, seed);
    var m = new T.MeshStandardMaterial({ color: kind === 'steel' ? 0xb8b8b8 : 0x6a6a6a, vertexColors: true, roughness: 1, metalness: metal, roughnessMap: mp.r, normalMap: mp.n, normalScale: new T.Vector2(nScale, nScale), envMapIntensity: kind === 'steel' ? 0.9 : 0.3 });
    if (set) { m.map = ltex(set + '_diff.jpg', true); m.normalMap = ltex(set + '_nor.jpg'); m.roughnessMap = ltex(set + '_rough.jpg'); m.roughness = rough; m.color.setHex(tint); m.envMapIntensity = 0.6; envMats.push(m); }
    m.onBeforeCompile = function (sh) { sh.uniforms.uFogC = { value: pbrFog }; sh.uniforms.uNear = { value: 4 }; sh.uniforms.uFar = { value: 30 };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vBnD;').replace('#include <project_vertex>', '#include <project_vertex>\nvBnD = -mvPosition.z;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBnD; uniform vec3 uFogC; uniform float uNear; uniform float uFar;')
        .replace('#include <dithering_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogC, smoothstep(uNear, uFar, vBnD) * 0.7);\n#include <dithering_fragment>'); };
    mats.push(m); pbrMats.push(m); return m; }
  var kitKinds = ['concrete', 'steel', 'sand'], pbrBy = { concrete: pbrStd('rock', 0.95, 0.0, 11, 0.9, 'wall', 0x555558), steel: pbrStd('steel', 0.48, 1.0, 29, 0.55, 'steel', 0xcfd3d8), sand: pbrStd('floor', 0.85, 0.0, 47, 0.5, 'floor', 0xb4b8bc) };
  root.children.slice(kitFrom).forEach(function (mesh) { if (!mesh.isMesh || !mesh.geometry.attributes.color) return;
    var gm = mesh.material; if (!gm.isShaderMaterial) return;   // the glow mesh is a MeshBasicMaterial and stays emissive (door slot)
    var order = root.children.slice(kitFrom).indexOf(mesh), kind = kitKinds[order] || 'concrete'; boxUV(mesh.geometry); mesh.material = pbrBy[kind]; mesh.castShadow = kind !== 'sand'; mesh.receiveShadow = true; });
  new T.RGBELoader().load(TEXB + 'studio_1k.hdr', function (tx) { tx.mapping = T.EquirectangularReflectionMapping; pbrTex.push(tx); envMats.concat(pbrMats).forEach(function (m) { m.envMap = tx; m.envMapIntensity = 0.6; m.needsUpdate = true; }); }, undefined, function () { console.warn('UNMADE: studio HDRI not loaded'); });
  // contact shadow under the hologram's mark and soft pools under the live rigs (multiply-dark radial, no depth write)
  function contactTex() { var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.55, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); var t = new T.CanvasTexture(c); pbrTex.push(t); return t; }
  var cTex = contactTex();
  function contact(x, z, s, o) { var m = new T.MeshBasicMaterial({ map: cTex, transparent: true, opacity: o, depthWrite: false, toneMapped: false, color: 0x000000 }); mats.push(m); var q = new T.Mesh(geo(new T.PlaneGeometry(s, s)), m); q.rotation.x = -Math.PI / 2; q.position.set(x, 0.012, z); q.renderOrder = 2; q.userData.noPick = true; root.add(q); return q; }
  [[0, 0.3, 2.6, 0.8], [3.9, 0.9, 1.4, 0.6], [-5.2, -6.4, 3.2, 0.55], [0, 6.4, 2.2, 0.6], [5.2, -3, 2.4, 0.5], [-3.6, 2.7, 1.2, 0.5], [3.7, 3.1, 1.2, 0.5]].forEach(function (c) { contact(c[0], c[1], c[2], c[3]); });
  // ---- live set pieces: lit standard materials, animated in update() ----
  var setLive = { dolly: null, dollyHead: null, jibArm: null, jibCam: null, tally: null, monitors: [], beams: [], clap: null, clapCv: null, clapTx: null, clapKey: '', clapArm: null };
  function mkCam(g, s) { // a cine camera body facing -z with a matte box, handle and a side monitor (used by the dolly and the jib)
    var body = sm(0x0c0e11, 0.55, 0.5), trim = sm(0x232a31, 0.45, 0.7), c = new T.Group();
    var b = new T.Mesh(geo(new T.BoxGeometry(0.26, 0.24, 0.46)), body); c.add(b);
    var m1 = new T.Mesh(geo(new T.BoxGeometry(0.16, 0.12, 0.18)), trim); m1.position.set(0, 0.0, -0.3); c.add(m1);
    var lens = new T.Mesh(geo(new T.CylinderGeometry(0.075, 0.085, 0.3, 18)), trim); lens.rotation.x = Math.PI / 2; lens.position.set(0, 0, -0.5); c.add(lens);
    var glass = new T.Mesh(geo(new T.CircleGeometry(0.06, 18)), matCyan); glass.position.set(0, 0, -0.655); glass.rotation.y = Math.PI; c.add(glass);
    var mb = new T.Mesh(geo(new T.BoxGeometry(0.24, 0.2, 0.14)), body); mb.position.set(0, 0, -0.68); c.add(mb);
    var fl = new T.Mesh(geo(new T.BoxGeometry(0.3, 0.012, 0.18)), body); fl.position.set(0, 0.13, -0.7); c.add(fl);
    var hd = new T.Mesh(geo(new T.BoxGeometry(0.03, 0.03, 0.34)), trim); hd.position.set(0, 0.17, 0.0); c.add(hd);
    var mon = new T.Mesh(geo(new T.BoxGeometry(0.2, 0.13, 0.015)), body); mon.position.set(0.22, 0.14, 0.02); mon.rotation.y = -0.4; c.add(mon);
    var mf = new T.Mesh(geo(new T.PlaneGeometry(0.18, 0.11)), matCyan); mf.position.set(0, 0, 0.009); mon.add(mf);
    c.scale.setScalar(s || 1); return c; }
  (function () {   // the camera dolly on its rails: platform, four wheels, hydraulic column, fluid head, camera
    var g = new T.Group(), dm = sm(0x0f1317, 0.6, 0.6), ac = sm(0x1d3a60, 0.5, 0.4);
    var pl = new T.Mesh(geo(new T.BoxGeometry(0.82, 0.07, 1.0)), dm); pl.position.y = 0.2; g.add(pl);
    var sk = new T.Mesh(geo(new T.BoxGeometry(0.84, 0.03, 1.02)), ac); sk.position.y = 0.155; g.add(sk);
    [[-0.2, -0.38], [0.2, -0.38], [-0.2, 0.38], [0.2, 0.38]].forEach(function (w) { var wh = new T.Mesh(geo(new T.CylinderGeometry(0.085, 0.085, 0.07, 18)), sm(0x07080a, 0.8, 0.2)); wh.rotation.z = Math.PI / 2; wh.position.set(w[0], 0.1, w[1]); g.add(wh); });
    var col = new T.Mesh(geo(new T.CylinderGeometry(0.05, 0.06, 0.72, 14)), sm(0x3b434b, 0.4, 0.8)); col.position.y = 0.6; g.add(col);
    var sea = new T.Mesh(geo(new T.BoxGeometry(0.34, 0.05, 0.3)), dm); sea.position.set(0, 0.97, 0); g.add(sea);
    var head = new T.Group(); head.position.set(0, 1.12, 0); g.add(head); var cam = mkCam(head, 1.0); head.add(cam);
    var grip = new T.Mesh(geo(new T.BoxGeometry(0.22, 0.05, 0.4)), dm); grip.position.set(0, 0.4, 0.55); grip.rotation.x = 0.1; g.add(grip);   // the grip's step
    g.position.set(0, 0, 6.4); root.add(g); setLive.dolly = g; setLive.dollyHead = head;
  })();
  (function () {   // the jib: base, post, a long arm over the left stations with counterweights, and a camera hung from the tip
    var g = new T.Group(), dm = sm(0x0f1317, 0.6, 0.6), ar = sm(0x2f373f, 0.45, 0.75);
    var bs = new T.Mesh(geo(new T.BoxGeometry(0.9, 0.16, 0.9)), dm); bs.position.y = 0.08; g.add(bs);
    var ps = new T.Mesh(geo(new T.CylinderGeometry(0.06, 0.08, 3.0, 14)), ar); ps.position.y = 1.6; g.add(ps);
    var pivot = new T.Group(); pivot.position.y = 3.1; g.add(pivot);
    var arm = new T.Mesh(geo(new T.BoxGeometry(5.0, 0.08, 0.12)), ar); arm.position.x = 1.0; pivot.add(arm);
    for (var k = 0; k < 4; k++) { var w = new T.Mesh(geo(new T.CylinderGeometry(0.16, 0.16, 0.07, 16)), dm); w.position.set(-1.4 - k * 0.0, -0.08 + k * 0.075, 0); pivot.add(w); }
    var dr = new T.Mesh(geo(new T.CylinderGeometry(0.02, 0.02, 0.55, 8)), ar); dr.position.set(3.4, -0.3, 0); pivot.add(dr);
    var cw = new T.Group(); cw.position.set(3.4, -0.66, 0); cw.rotation.y = Math.PI / 2; var jc = mkCam(cw, 0.85); cw.add(jc); jc.rotation.y = Math.PI; pivot.add(cw);
    g.position.set(-7.4, 0, 3.7); root.add(g); setLive.jibArm = pivot; setLive.jibCam = cw;
  })();
  (function () {   // REC tally over the load-out door; village monitors with a cyan picture; both react in update()
    var tm = new T.MeshBasicMaterial({ color: 0x5ee1ff, toneMapped: false, transparent: true, opacity: 0.25 }); mats.push(tm);
    var t = new T.Mesh(geo(new T.BoxGeometry(1.1, 0.26, 0.08)), tm); t.position.set(0, HH - 0.2, -13.45); root.add(t); setLive.tally = t;
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; var x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#fff'; x.font = '700 40px Inter, sans-serif'; x.fillText('REC · UNMADE', 12, 46);
    var tx = new T.CanvasTexture(cv); mats.push(tx); var tl = new T.Mesh(geo(new T.PlaneGeometry(1.04, 0.26)), new T.MeshBasicMaterial({ map: tx, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); tl.position.set(0, HH - 0.2, -13.4); root.add(tl); mats.push(tl.material); setLive.tallyTx = tx;
    [-0.62, 0, 0.62].forEach(function (mx, mi) { var mm2 = new T.MeshBasicMaterial({ color: 0x7fe9ff, toneMapped: false, transparent: true, opacity: 0.6 }); mats.push(mm2); var mp = new T.Mesh(geo(new T.PlaneGeometry(0.48, 0.28)), mm2); mp.position.set(-5.2 + mx, 1.2, -6.92); mp.rotation.y = Math.PI + 0.12 * (mx > 0 ? -1 : 1); root.add(mp); setLive.monitors.push({ m: mm2, i: mi }); });
  })();
  (function () {   // the clapper slate on an apple box, facing the dolly camera; reads the live run (scene = the working station, roll = stations done)
    var g = new T.Group(), cv = document.createElement('canvas'); cv.width = 384; cv.height = 256; var tx = new T.CanvasTexture(cv); tx.minFilter = T.LinearFilter; tx.generateMipmaps = false;
    var board = new T.Mesh(geo(new T.BoxGeometry(0.56, 0.38, 0.03)), [sm(0x15171b, 0.5, 0.2), sm(0x15171b, 0.5, 0.2), sm(0x15171b, 0.5, 0.2), sm(0x15171b, 0.5, 0.2), new T.MeshBasicMaterial({ map: tx, toneMapped: false }), sm(0x15171b, 0.5, 0.2)]);
    board.material[4].map = tx; mats.push(board.material[4]); board.position.y = 0.19; g.add(board);
    var sc = document.createElement('canvas'); sc.width = 256; sc.height = 32; var sx = sc.getContext('2d'); sx.fillStyle = '#e8eef2'; sx.fillRect(0, 0, 256, 32); sx.fillStyle = '#15171b'; for (var q = -2; q < 10; q++) { sx.beginPath(); sx.moveTo(q * 32, 32); sx.lineTo(q * 32 + 16, 32); sx.lineTo(q * 32 + 32, 0); sx.lineTo(q * 32 + 16, 0); sx.fill(); }
    var st = new T.CanvasTexture(sc); mats.push(st);
    var arm = new T.Group(); arm.position.set(-0.28, 0.395, 0.0); g.add(arm); var ab = new T.Mesh(geo(new T.BoxGeometry(0.56, 0.055, 0.035)), [sm(0x15171b, 0.5, 0.2), sm(0x15171b, 0.5, 0.2), sm(0x15171b, 0.5, 0.2), sm(0x15171b, 0.5, 0.2), new T.MeshBasicMaterial({ map: st, toneMapped: false }), sm(0x15171b, 0.5, 0.2)]); ab.position.x = 0.28; arm.add(ab); mats.push(ab.material[4]);
    g.position.set(0.55, 0.34, 1.55); g.rotation.y = 0.1; root.add(g); setLive.clap = g; setLive.clapCv = cv; setLive.clapTx = tx; setLive.clapArm = arm;
  })();
  (function () {   // the hologram's mark: a taped ring and cross on the floor, the circle of the hero light
    var tm = new T.MeshBasicMaterial({ color: 0x7fe9ff, transparent: true, opacity: 0.55, side: T.DoubleSide, toneMapped: false }), am = new T.MeshBasicMaterial({ color: 0xffb454, transparent: true, opacity: 0.7, side: T.DoubleSide, toneMapped: false }); mats.push(tm, am);
    var r1 = new T.Mesh(geo(new T.RingGeometry(0.98, 1.02, 72)), tm); r1.rotation.x = -Math.PI / 2; r1.position.set(0, 0.016, 0.3); root.add(r1);
    [[0.45, 0.035, 0], [0.45, 0.035, Math.PI / 2]].forEach(function (c) { var m = new T.Mesh(geo(new T.PlaneGeometry(c[0] * 2, c[1])), am); m.rotation.x = -Math.PI / 2; m.rotation.z = c[2]; m.position.set(1.6, 0.017, 2.2); root.add(m); });
    [[-1.5, 0.3], [1.5, 0.3], [0, 1.8], [0, -1.2]].forEach(function (p) { var m = new T.Mesh(geo(new T.PlaneGeometry(0.22, 0.035)), am); m.rotation.x = -Math.PI / 2; m.rotation.z = p[0] ? Math.PI / 2 : 0; m.position.set(p[0] * 0.9, 0.017, p[1]); root.add(m); });
  })();
  function beam(a, b, r0, r1, col, op, ph) {   // additive light cone from a lamp to the mark; opacity is driven by the run state
    var d = new T.Vector3().subVectors(a, b), len = d.length();
    var mm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uC: { value: new T.Color(col) }, uOp: { value: op }, uT: { value: 0 }, uPh: { value: ph || 0 } },
      vertexShader: 'varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ vU = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uC; uniform float uOp; uniform float uT; uniform float uPh; varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); float a = pow(f, 2.0) * mix(0.1, 1.0, vU.y) * uOp * (0.92 + 0.08 * sin(uT * 0.8 + uPh + vU.y * 6.0)); gl_FragColor = vec4(uC * a, 1.0); }' });
    mats.push(mm); var m = new T.Mesh(geo(new T.CylinderGeometry(r0, r1, len, 28, 1, true)), mm); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(YA, d.clone().normalize()); m.userData.noPick = true; m.frustumCulled = false; root.add(m); setLive.beams.push({ m: m, mm: mm, op: op }); }
  beam(P3(3.7, 2.3, 3.1), P3(0.1, 0.5, 0.35), 0.12, 0.8, 0xffb88a, 0.55, 0); beam(P3(-3.6, 2.2, 2.7), P3(-0.1, 0.5, 0.35), 0.35, 0.95, 0xbfe8ff, 0.4, 1.7); beam(P3(0, GRID - 0.5, -2.6), P3(0, 0.4, 0.2), 0.14, 0.7, 0xffd9b8, 0.5, 3.1);
  // the world title is parked in front of the platform's lower rim (not at the top of the sphere), so it never meets the NOJARA HAMZA mark or the UNMADE [Back] bar (46-env-legibility.js reads this);
  // the entry frame (26-hamza-control.js hzOrbEnter): the whole shell fits the screen, portrait or landscape, sitting a little low to leave the top bar clear.
  ctx.group.userData.hzLabelAt = { x: 0, y: -0.4, z: 11.5 };
  ctx.group.userData.hzFrame = { R: 15, ly: 2.4, th: Math.PI / 2, ph: 1.15, pad: 1.1 };
  var refl = null, reflOK = false;
  var keyL = new T.SpotLight(0xeaf6ff, 0.35, 18, 0.65, 0.85, 2); keyL.position.set(-2.6, 7, 5.5); keyL.target.position.set(0, 0, -1.2);
  keyL.castShadow = true; keyL.shadow.mapSize.set(1024, 1024); keyL.shadow.bias = -0.0004; keyL.shadow.radius = 4; root.add(keyL); root.add(keyL.target);
  var rimL = new T.PointLight(0x5ee1ff, 0.25, 9, 2); rimL.position.set(0, 2.4, -4.6); root.add(rimL);
  // PBR light rig (Banna, 29 Nov 2026): warm key (above, with soft contact shadows, the spot above), cool fill from the opposite side, cyan rim behind the mark, amber kicker from the load-out door,
  // and a hemisphere gradient (cool ceiling, dark warm floor bounce) so the walls fall off in depth. Cyan #5ee1ff and amber #ffb454 stay the two accents.
  keyL.color.setHex(0xffe2c4); keyL.shadow.mapSize.set(1024, 1024); keyL.shadow.radius = 5; keyL.shadow.bias = -0.0003; keyL.angle = 0.8; keyL.penumbra = 1; keyL.distance = 26;
  var fillL = new T.SpotLight(0x9fc4ff, 0.45, 24, 0.9, 1, 2); fillL.position.set(6.2, 5.2, 7.5); fillL.target.position.set(0, 1, -1); root.add(fillL); root.add(fillL.target);
  var rimL2 = new T.PointLight(0x5ee1ff, 1.1, 10, 2); rimL2.position.set(-1.6, 2.6, -3.2); root.add(rimL2);
  var kickL = new T.PointLight(0xdfe9ff, 0.9, 16, 2); kickL.position.set(0, 3.2, -11.5); root.add(kickL);   // 5600 K cool key through the load-out door
  [[3.7, 2.4, 3.1], [-3.6, 2.2, 2.7], [4.5, 2.3, -5.2], [-4.6, 2.2, -6.5]].forEach(function (p) { var wl = new T.PointLight(0xffb46b, 0.55, 6.5, 2); wl.position.set(p[0], p[1], p[2]); root.add(wl); });   // 3200 K practicals on the stands
  var hemiL = new T.HemisphereLight(0x8fb4d8, 0x1a1410, 0.18); root.add(hemiL);
  var gridH = new T.GridHelper(6.4, 16, ICE, COBALT); gridH.material.transparent = true; gridH.material.opacity = 0; gridH.position.y = -0.035; gridH.visible = false; root.add(gridH);
  // constellation filaments: one pre-sized segment buffer, drawRange picks how many are live this frame
  var EDGES = [], NPAIR = 90;
  var filPos = new Float32Array(NPAIR * 6), filCol = new Float32Array(NPAIR * 6), filGeo = new T.BufferGeometry();
  filGeo.setAttribute('position', new T.BufferAttribute(filPos, 3)); filGeo.setAttribute('color', new T.BufferAttribute(filCol, 3)); filGeo.setDrawRange(0, 0);
  var filMat = new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
  var fil = new T.LineSegments(filGeo, filMat); fil.frustumCulled = false; fil.visible = false; root.add(fil);
  function mkEdges() { EDGES.length = 0; for (var q = 0; q < zones.length - 1; q++) EDGES.push([q, q + 1]); }
  function att(z, o) { if (!z.objs) z.objs = []; z.objs.push({ o: o, b: o.position.clone() }); }
  function bezel(c, w, h) {   // physical glass thickness and a cyan outline behind every station card (the card still faces the camera, the bezel rides on it)
    var slab = new T.Mesh(new T.BoxGeometry(w + 0.08, h + 0.08, 0.05), new T.MeshPhysicalMaterial({ color: 0x142632, roughness: 0.08, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.5, depthWrite: false, envMapIntensity: 1.6 }));
    slab.material.userData.hzPart = 'card-bezel';
    slab.position.z = -0.055; c.add(slab);
    var em = lineMat(CYAN, 0.3), ed = new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(w + 0.07, h + 0.07)), em); ed.position.z = -0.03; c.add(ed); c.userData.edgeMat = em; c.userData.slab = slab; }

  // small helper for the two stop gates (amber lintel is emissive, posts are steel)
  var A2 = { box: function (w, h, d, x, y, z, col) { var m = new T.Mesh(geo(new T.BoxGeometry(w, h, d)), col ? mat(new T.MeshBasicMaterial({ color: col })) : pmat(0x2d3138, 1, 0.5, 0.6)); m.position.set(x, y, z); m.userData.noPick = true; root.add(m); return m; } };
  // ---------- the stations: one per stage of the workflow file (pipeline v2: 01 to 12), steps joined by station number; read at run time, never hard-coded ----------
  var WFS = (UWF && Array.isArray(UWF.steps) ? UWF.steps : (ctx.env.workflow || [])), STG = (UWF && Array.isArray(UWF.stages) && UWF.stages.length) ? UWF.stages : null;
  // pipeline v2 (4 Dec 2026): a step title starts with its two-digit station number ("09 The Plan: ..."). An old U-code (U1 to U11) maps to 02 to 12, because THE DEAL (01) now comes first.
  function ucode(t) { var s = String(t || ''), m = /^(\d{2})\b/.exec(s); if (m) return m[1]; m = /^U(\d+)\b/.exec(s); return m ? String(Number(m[1]) + 1).padStart(2, '0') : ''; }
  if (!STG) { STG = []; WFS.forEach(function (st) { var c = ucode(st.title); if (!c) c = 'S' + (STG.length + 1); if (!STG.some(function (g) { return g.code === c; })) STG.push({ code: c, name: String(st.title || '').replace(/^(U\d+|\d{2})\s*/, '').split(':')[0] }); }); }
  var ZDEF = { '01': 'Win', '02': 'Win', '03': 'Win', '04': 'Think', '05': 'Think', '06': 'Think', '07': 'Decide', '08': 'Decide', '09': 'Decide', '10': 'Ship', '11': 'Ship', '12': 'Ship' };   // the 4 zones of pipeline v2, used when a stage carries no 'zone'
  var zones = STG.map(function (g, i) {
    var idx = []; WFS.forEach(function (st, k) { if (ucode(st.title) === g.code || (!ucode(st.title) && g.code === 'S' + (i + 1) && k === i)) idx.push(k); });
    var agents = []; idx.forEach(function (k) { var a = WFS[k].agent; if (a && agents.indexOf(a) < 0) agents.push(a); });
    var gate = idx.some(function (k) { return WFS[k].gate === 'approval'; });
    var det = g.stop ? g.stop : (g.note ? g.note : (idx.length + ' step' + (idx.length === 1 ? '' : 's') + (agents.length ? ' · ' + agents.slice(0, 3).join(', ') + (agents.length > 3 ? '…' : '') : '')));
    // 2 Dec 2026 (39: more space between stations): the zigzag is 50% wider, was ±1.9. 4 Dec 2026 (pipeline v2): THE DEAL (01) stands one slot nearer the hall entrance,
    // so stations 02 to 12 keep the spots the old 11 stations had.
    var k = g.code === '01' && STG.length >= 12 ? -1 : (STG.length >= 12 ? i - 1 : i);
    return { s: idx, t: g.code + ' ' + g.name, d: det, a: 90, stop: !!g.stop || gate, zn: g.zone || ZDEF[g.code] || '', p0x: ((k % 2 + 2) % 2 ? 4.0 : -4.0), p0z: 9.4 - k * 1.95 };
  });
  if (!zones.length) zones = [{ s: [], t: 'No workflow file', d: 'vendor/env/unmade.workflow.json not read', a: 90, stop: false, p0x: 0, p0z: 0 }];
  var PAL7 = [0x5ee1ff, 0x3a6fb0, 0x89cff0, 0xff8e79, 0x4fb3d9, 0xe6f6ff, 0x5dd8bf];

  var pts = [];
  zones.forEach(function (z) {
    var p = new T.Vector3(z.p0x, 0, z.p0z), zi = zones.indexOf(z); z.col = z.stop ? 0xffb454 : PAL7[zi % PAL7.length]; pts.push(p.clone().setY(0.05));
    var plinth = new T.Mesh(geo(new T.BoxGeometry(0.9, 0.12, 0.9)), pmat(z.col, 0.5, 0.25, 0.7)); plinth.castShadow = true; plinth.material.userData.hzNoMat = true;   // v2.1: its colour, emissive and opacity are the live station state, so the preset loader leaves it alone
    plinth.position.copy(p); plinth.rotation.y = -z.a * Math.PI / 180 + Math.PI / 2; root.add(plinth);
    var badge = new T.Mesh(geo(new T.SphereGeometry(0.075, 14, 10)), new T.MeshBasicMaterial({ color: RED, toneMapped: false })); mats.push(badge.material); badge.position.set(0.5, 0.42, 0.5); badge.visible = false; badge.userData.noPick = true; plinth.add(badge); z.badge = badge;   // the only red on the set
    z.plinth = plinth; z.p = p; z.p0 = p.clone(); z.objs = []; z.i = zi; z.rot = plinth.rotation.y;
    var outline = wire(new T.BoxGeometry(0.9, 0.12, 0.9), z.col, 0.9); outline.position.copy(p); outline.rotation.copy(plinth.rotation); root.add(outline); z.outline = outline;
    var c = ctx.card(z.t, z.d, { kicker: (z.stop ? 'STOP · ' : 'STATION ') + String(zi + 1).padStart(2, '0'), w: 1.2, h: 0.57 });
    c.position.set(p.x * 1.0, 1.55, p.z * 1.0); c.scale.setScalar(0.92); root.add(c);
    var pad = new T.Mesh(geo(new T.CircleGeometry(0.62, 40)), mat(z.col, 0.28)); pad.rotation.x = -Math.PI / 2; pad.position.set(p.x, 0.012, p.z); root.add(pad); att(z, pad); cards.push(c); bezel(c, 1.2, 0.57); z.card = c;
    att(z, plinth); att(z, outline); att(z, c);
    if (z.s.length === 1) stations.push({ z: z, items: [plinth] });
    var phs = z.s.map(function (i) { return i + 1; });
    if (ctx.phase && phs.length) { var meta = { title: z.t, detail: z.d }; ctx.phase(plinth, phs, meta); ctx.phase(c, phs, meta); }
    if (z.stop) {   // the stop gate: two posts and an amber lintel across the conveyor at this station's depth
      A2.box(0.08, 2.5, 0.08, -0.78, 1.25, p.z); A2.box(0.08, 2.5, 0.08, 0.78, 1.25, p.z); A2.box(1.64, 0.1, 0.1, 0, 2.5, p.z, 0xffb454);
    }
  });

  mkEdges();
  // ---------- pipeline v2 (4 Dec 2026): the 4 LIT ZONES (Win, Think, Decide, Ship from the workflow file's 'zone' per stage). A glowing floor band under each zone's
  // stations and a zone label at its first station. Dim at rest; lit while any station in the zone is working or waiting for 39.
  var ZCOL = { Win: 0x5ee1ff, Think: 0x89cff0, Decide: 0xffb454, Ship: 0x5dd8bf }, ZONES4 = [];
  zones.forEach(function (z) { if (!z.zn) return; var g4 = ZONES4.filter(function (q) { return q.name === z.zn; })[0]; if (!g4) { g4 = { name: z.zn, zs: [] }; ZONES4.push(g4); } g4.zs.push(z); });
  ZONES4.forEach(function (g4) {
    var zmax = -1e9, zmin = 1e9; g4.zs.forEach(function (z) { zmax = Math.max(zmax, z.p0.z); zmin = Math.min(zmin, z.p0.z); });
    var len = zmax - zmin + 1.7, bm = new T.MeshBasicMaterial({ color: ZCOL[g4.name] || CYAN, transparent: true, opacity: 0.06, depthWrite: false, toneMapped: false }); mats.push(bm);
    var band = new T.Mesh(geo(new T.PlaneGeometry(10.6, len)), bm); band.rotation.x = -Math.PI / 2; band.position.set(0, 0.008, (zmax + zmin) / 2); band.userData.noPick = true; root.add(band);
    var first = g4.zs[0], lab = ctx.card(g4.name.toUpperCase(), g4.zs.map(function (z) { return z.t; }).join(' · '), { kicker: 'ZONE ' + (ZONES4.indexOf(g4) + 1) + ' / 4', w: 1.0, h: 0.5 });
    lab.position.set(0, 2.55, first.p0.z); lab.scale.setScalar(0.8); root.add(lab); cards.push(lab);
    g4.band = band; g4.mat = bm; g4.lab = lab; });
  function zoneLight(dt) { ZONES4.forEach(function (g4) { var on = g4.zs.some(function (z) { var s = stateOf(z); return s === 'working' || s === 'asking'; }), want = (on ? 0.2 : 0.06) * mk.std;
    g4.mat.opacity += (want - g4.mat.opacity) * Math.min(1, dt * 2); g4.band.visible = mk.std > 0.2; }); }
  // light: a shaft on each station, dim until the stage is working or waiting for 39; two steady shafts over the aisle. Tops sit in the open roof; dir (0.1,-1,-0.2).
  var SHD = [0.1, -1, -0.2], shKits = [], zShafts = zones.map(function (z) { var k = Arch.shafts(T, root, function (x) { return x.isMaterial ? mat1(x) : geo(x); }, [{ x: z.p0.x - 0.67, y: HH + 0.1, z: z.p0.z + 1.34, w: 0.9, color: 0xffd2b0, op: 0.0, floor: 0.02 }], { dir: SHD }); shKits.push(k); return k.items[0]; });
  var aisle = Arch.shafts(T, root, function (x) { return x.isMaterial ? mat1(x) : geo(x); }, [{ x: -0.6, y: HH + 0.1, z: 2.5, w: 1.2, color: 0xffc7a0, op: 0.18 }, { x: -0.6, y: HH + 0.1, z: -5.5, w: 1.2, color: 0xffc7a0, op: 0.18 }], { dir: SHD });
  var camLoc = new T.Vector3();

  // ---------- v1.62 (Wasla, 24 Nov 2026, Tarek): UNMADE example films play on every station card. portfolio/UNMADE Examples, transcoded to 640px muted loops in vendor/env/unmade-videos/s1..s7.mp4 (one per station, so seven decoders, not seventeen). The film sits in front of the card, the station name stays on a caption strip; if a file fails to load the original text card shows. ----------
  var vids = [], VP = [];
  // v1.63 (Banna, 29 Nov 2026): ONE pool of seven decoders (s1..s7) feeds every screen: the station cards and all wall monitors share them (was one decoder per station, eleven). Each mesh crops to its own aspect through its UVs, never the shared texture.
  function vpool(k) { k = ((k % 7) + 7) % 7; if (VP[k]) return VP[k];
    var v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.src = 'vendor/env/unmade-videos/s' + (k + 1) + '.mp4';
    // v1.64 (Banna, 29 Nov 2026, Rev 3): if the transcoded loop is missing, stream the original MP4 straight from portfolio/UNMADE Examples through the brain's read-only /media/ route.
    var DIRECT = ['Drama_Unmade.MP4', 'Media_Unmade.MP4', 'Meet_Unmade.MP4', 'AI_Screens_Man.MP4', 'AI_Girl_redroom.MP4', 'AI_BIKER_SH.MP4', 'AI_CHAIR_Fire.MP4'], tried = false;
    v.addEventListener('error', function () { if (tried) return; tried = true; v.src = '/media/' + encodeURIComponent('UNMADE Examples') + '/' + encodeURIComponent(DIRECT[k]); v.load(); });
    var vt = new T.VideoTexture(v); vt.minFilter = T.LinearFilter; vt.magFilter = T.LinearFilter; vt.generateMipmaps = false;
    var p = VP[k] = { v: v, vt: vt, ready: false, subs: [], k: k };
    v.addEventListener('loadeddata', function () { p.ready = true; p.subs.slice().forEach(function (f) { try { f(); } catch (e) {} }); });
    var go = function () { var q = v.play(); if (q && q.catch) q.catch(function () {}); }; v.addEventListener('canplay', go); go(); return p; }
  function vsub(p, fn) { if (p.ready) fn(); else p.subs.push(fn); return fn; }
  function vunsub(p, fn) { var i = p.subs.indexOf(fn); if (i >= 0) p.subs.splice(i, 1); }
  function cropUV(g, vw, vh, mw, mh) { var uv = g.attributes.uv; if (!g.userData.uv0) g.userData.uv0 = uv.array.slice(); var o = g.userData.uv0, a = vw / vh, fa = mw / mh, rx = 1, ry = 1; if (a > fa) rx = fa / a; else ry = a / fa;
    for (var i = 0; i < uv.count; i++) { uv.array[i * 2] = (1 - rx) / 2 + o[i * 2] * rx; uv.array[i * 2 + 1] = (1 - ry) / 2 + o[i * 2 + 1] * ry; } uv.needsUpdate = true; }
  // 2 Dec 2026, 12:31 (39: "remove the screens hanging from the top"): the reel screens on the floating station cards are off. The station titles stay.
  zones.forEach(function (z, zi) {
    if (!window.HZ_UNMADE_CARD_REELS) return;
    try {
      var p = vpool(zi), pg = new T.PlaneGeometry(1.2, 0.57 - 0.11);
      var pl = new T.Mesh(pg, new T.MeshBasicMaterial({ map: p.vt, toneMapped: false, color: 0xe6e6e6 })); pl.position.set(0, 0.055, 0.012); pl.visible = false; z.card.add(pl);
      var cc = document.createElement('canvas'); cc.width = 512; cc.height = 48; var x = cc.getContext('2d'); x.fillStyle = '#142632'; x.fillRect(0, 0, 512, 48); x.fillStyle = '#5ee1ff'; x.font = '600 22px Inter, sans-serif'; x.fillText('STATION 0' + (zi + 1), 12, 31); x.fillStyle = '#eef4f7'; x.font = '600 24px Inter, Cairo, sans-serif'; x.fillText(z.t, 150, 32);
      var ct = new T.CanvasTexture(cc), cm = new T.Mesh(new T.PlaneGeometry(1.2, 0.11), new T.MeshBasicMaterial({ map: ct, toneMapped: false })); cm.position.set(0, -0.23, 0.012); cm.visible = false; z.card.add(cm);
      var on = function () { cropUV(pg, p.v.videoWidth || 16, p.v.videoHeight || 9, 1.2, 0.46); pl.visible = true; cm.visible = true; };
      vsub(p, on);
      if (ctx.phase) { var mt = { title: z.t, detail: z.d }; ctx.phase(pl, z.s.map(function (i) { return i + 1; }), mt); ctx.phase(cm, z.s.map(function (i) { return i + 1; }), mt); }
      vids.push({ pl: pl, cm: cm, ct: ct, p: p, on: on });
    } catch (e) { console.warn('UNMADE film ' + zi + ': ' + e.message); }
  });

  var pods = [];

  // Logo above the Arrival gate: the real UNMADE wordmark (Drive: 03 UNMADE/Unmade-HQ-26/Branding/Unmade wordmark logo.png, 2048x1152,
  // white wordmark on black with a thin orange line). Additive blending makes the black ground vanish on the dark stage.
  // Needs the PNG copied to vendor/env/unmade-logo.png (Driver COPY). Until it loads, a plain "UNMADE" text card shows; no logo is drawn or invented.
  var ap = zones[0].p;
  var logoPos = new T.Vector3(ap.x * 0.77, 2.65, ap.z * 1.16);
  var fallback = ctx.card('UNMADE', 'Logo file not loaded', { kicker: 'LOGO PENDING', w: 1.2, h: 0.55 });
  fallback.position.copy(logoPos); root.add(fallback); cards.push(fallback); att(zones[0], fallback);
  var logo = null, logoTex = null, disposed = false;
  try {
    new T.TextureLoader().load('vendor/env/unmade-logo.png', function (tex) {
      if (disposed) { tex.dispose(); return; }
      logoTex = tex; tex.minFilter = T.LinearFilter; tex.generateMipmaps = false;
      var lm = new T.MeshBasicMaterial({ map: tex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
      logo = new T.Mesh(geo(new T.PlaneGeometry(1.6, 1.6 * 1152 / 2048)), lm); mats.push(lm);
      logo.position.copy(logoPos); root.add(logo); att(zones[0], logo);
      root.remove(fallback); cards.splice(cards.indexOf(fallback), 1); zones[0].objs = zones[0].objs.filter(function (q) { return q.o !== fallback; });
    }, undefined, function () { /* keep the text card; failure is visible as LOGO PENDING */ });
  } catch (e) { /* keep the text card */ }
  var still = false;
  try { still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e2) {}

  var curve = new T.CatmullRomCurve3(pts);
  var line = new T.Line(geo(new T.BufferGeometry().setFromPoints(curve.getPoints(80))), lineMat(CYAN, 0.55)); root.add(line);
  var packet = new T.Mesh(geo(new T.BoxGeometry(0.1, 0.1, 0.1)), mat(CYAN, 0.9)); root.add(packet);

  // ---------- v1.5 (Banna, 21 Nov 2026): LUMINOUS FIBRE TETHERS, hub to every station. Same shader as the agent tethers (bnFibreMaterial via ctx.bnFibre), one unit-length
  // bezier per station, laid hub -> station each frame so it follows every layout (studio arc, helix, grid, constellation). Core tether state: idle / working / hold (asking Tarek) / blocked / done.
  var HUBY = 0.14, FL = 3.5, fibres = [], hubMesh = null;
  var XA = new T.Vector3(1, 0, 0), fH = new T.Vector3(0, HUBY, 0), fS = new T.Vector3(), fD = new T.Vector3();
  if (false) zones.forEach(function (z) {
    var cv = new T.CubicBezierCurve3(new T.Vector3(0, 0, 0), new T.Vector3(FL * 0.33, 0.16, 0), new T.Vector3(FL * 0.66, 0.16, 0), new T.Vector3(FL, 0, 0));
    var core = ctx.bnFibre(cv, 0.034, 0x5ee1ff), halo = ctx.bnFibre(cv, 0.11, 0x7db4ff);
    core.material.uniforms.uPulseColor.value.setHex(0x8ce6ff); halo.material.uniforms.uGain.value = 0.6; halo.material.uniforms.uCap.value = 0.5;
    [core, halo].forEach(function (m) { m.frustumCulled = false; m.userData.noPick = true; root.add(m); });
    fibres.push({ z: z, core: core, halo: halo, st: '' });
  });
  var TSTATE = { done: 'done', working: 'working', asking: 'hold', stopped: 'idle', blocked: 'blocked', next: 'idle' };
  function bnTethers() {
    fibres.forEach(function (f) {
      var z = f.z, st = TSTATE[stateOf(z)] || 'idle';
      fS.set(z.p.x, z.p.y + 0.14, z.p.z); fD.subVectors(fS, fH); var L = Math.max(0.05, fD.length());
      [f.core, f.halo].forEach(function (m) { m.position.copy(fH); m.quaternion.setFromUnitVectors(XA, fD.clone().multiplyScalar(1 / L)); m.scale.set(L / FL, 1, 1); });
      if (st !== f.st) { f.st = st; ctx.bnFibreState(f.core.material, st, 0x5ee1ff); ctx.bnFibreState(f.halo.material, st, 0x7db4ff);
        if (st === 'idle') { f.core.material.uniforms.uCount.value = 2; f.core.material.uniforms.uDim.value = 0.8; }
        f.halo.material.uniforms.uDim.value = f.halo.material.uniforms.uDim.value * 0.28; f.halo.material.uniforms.uCap.value = 0.5; f.halo.material.uniforms.uGain.value = 0.6; }
    });
  }

  function stateOf(z) {
    if (!z.s.length) return 'next';
    var order = { blocked: 6, stopped: 5, asking: 4, working: 3, next: 2, done: 1 }, best = 'done', allDone = true;
    z.s.forEach(function (n) {
      var s = ctx.stepState(n);
      if (s !== 'done') allDone = false;
      if ((order[s] || 0) > (order[best] || 0) || (best === 'done' && s !== 'done')) best = s;
    });
    return allDone ? 'done' : best;
  }
  var COL = { done: CYAN, working: CYAN, asking: AMBER, stopped: ICE, blocked: RED, next: ICE };

  // ---------- the real work, in plain frames (no effects): the brief at Arrival, each agent's first page along the line, the client deck at Handoff ----------
  var FW = 0.5, FH = 0.889, walls = zones.map(function (z) { var g = new T.Group(); g.position.set(z.p.x, 0.12, z.p.z); root.add(g); att(z, g); return { z: z, g: g, items: [], key: '' }; });
  var texLoader = new T.TextureLoader(), texCache = {};
  function paper(lines, o) { o = o || {}; var cv = document.createElement('canvas'); cv.width = 540; cv.height = 960; var x = cv.getContext('2d');
    x.fillStyle = o.bg || '#F2F2F1'; x.fillRect(0, 0, 540, 960); x.fillStyle = o.fg || '#1D1D1B'; var y = 70;
    lines.forEach(function (ln) { x.font = (ln.b ? '600 ' : '') + (ln.s || 26) + 'px Inter, Cairo, sans-serif'; x.fillStyle = ln.c || o.fg || '#1D1D1B';
      var words = String(ln.t || '').split(/\s+/), line = ''; words.forEach(function (w) { if (y > 900) return; if (x.measureText(line + w).width > 460 && line) { x.fillText(line, 40, y); y += (ln.s || 26) * 1.35; line = ''; } line += w + ' '; });
      if (y <= 900) { x.fillText(line, 40, y); y += (ln.s || 26) * 1.35 + (ln.gap || 10); } });
    var tx = new T.CanvasTexture(cv); return tx; }
  function frameMesh(tex, cap) { if (ctx.glass) return ctx.glass(tex, cap, { w: FW, h: FH });   // v1.27 translucent glass slab with depth
    var g = new T.Group();
    var m = new T.Mesh(geo(new T.PlaneGeometry(FW, FH)), new T.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xebebeb, side: T.DoubleSide })); m.position.y = FH / 2 + 0.16; g.add(m);
    var edge = new T.LineSegments(geo(new T.EdgesGeometry(new T.PlaneGeometry(FW + 0.02, FH + 0.02))), lineMat(ICE, 0.7)); edge.position.copy(m.position); g.add(edge);
    var cc = document.createElement('canvas'); cc.width = 512; cc.height = 72; var x = cc.getContext('2d'); x.fillStyle = '#142632'; x.fillRect(0, 0, 512, 72); x.fillStyle = '#eef4f7'; x.font = '600 30px Inter, Cairo, sans-serif'; x.fillText(String(cap || '').slice(0, 30), 14, 46);
    var ct = new T.CanvasTexture(cc), cm = new T.Mesh(geo(new T.PlaneGeometry(FW, FW * 72 / 512)), new T.MeshBasicMaterial({ map: ct, toneMapped: false, side: T.DoubleSide })); cm.position.y = 0.07; g.add(cm);
    g.userData.dispose = function () { m.material.dispose(); if (tex && !tex._hzCached) tex.dispose(); cm.material.dispose(); ct.dispose(); };
    return g; }
  function imgTex(url) { if (texCache[url]) return texCache[url]; var t = texLoader.load(url); t._hzCached = true; t.minFilter = T.LinearFilter; texCache[url] = t; return t; }
  // ---------- v1.60 (Wasla, 24 Nov 2026, Tarek): LIBRARY IMAGES on every station. 54 frames from knowledge/library/UNMADE_IMAGE_LIB (640px web copies in vendor/env/unmade-images/web), dealt across the seven stations and rotating every 14 s. Real task output always wins; these fill the waiting frames. Labelled 'Library reference' (manifest state: unreviewed candidate), never presented as client work. ----------
  var LIBIDS = 'LV-370c2c-0001,LV-370c2c-0002,LV-370c2c-0004,LV-370c2c-0008,LV-370c2c-0014,LV-370c2c-0037,LV-370c2c-0048,LV-370c2c-0074,LV-6ca33b-0004,LV-6ca33b-0105,LV-ad7cac-0086,LV-ad7cac-0087,LV-ad7cac-0088,LV-ad7cac-0097,LV-ad7cac-0102,LV-ad7cac-0117,LV-oF5e2E-0035,LV-oF5e2E-0044,LV-oF5e2E-0047,LV-oF5e2E-0086,LV-oF5e2E-0097,LV-oF5e2E-0098,LV-oF5e2E-0117,LV-oF5e2E-0121,LV-oF5e2E-0128,LV-oHkzk5-0006,LV-oHkzk5-0007,LV-oHkzk5-0008,LV-oHkzk5-0009,LV-oHkzk5-0010,LV-oHkzk5-0011,LV-oHkzk5-0020,LV-oHkzk5-0030,LV-oHkzk5-0034,LV-oHkzk5-0079,LV-oHkzk5-0085,LV-oHkzk5-0090,LV-oNQTah-0002,LV-oNQTah-0024,LV-oNQTah-0038,LV-p25VkZ-0001,LV-p25VkZ-0002,LV-p25VkZ-0014,LV-p25VkZ-0050,LV-p25VkZ-0051,LV-p25VkZ-0071,LV-p25VkZ-0085,LV-p25VkZ-0098,LV-p25VkZ-0108,LV-p6ZQbQ-0002,LV-p6ZQbQ-0005,LV-p6ZQbQ-0007,LV-p6ZQbQ-0010,LV-p6ZQbQ-0020'.split(','), LIBPOOL = zones.map(function (z, zi) { return LIBIDS.filter(function (x, k) { return k % zones.length === zi; }); }), libTick = 0;
  function libTex(id) { var url = 'vendor/env/unmade-images/web/' + id + '.jpg'; if (texCache[url]) return texCache[url];
    var t = texLoader.load(url, function (tx) { var a = tx.image.width / tx.image.height, fa = FW / FH; if (a > fa) { tx.repeat.x = fa / a; tx.offset.x = (1 - tx.repeat.x) / 2; } else { tx.repeat.y = a / fa; tx.offset.y = (1 - tx.repeat.y) / 2; } tx.needsUpdate = true; });
    t._hzCached = true; t.minFilter = T.LinearFilter; texCache[url] = t; return t; }
  // ---------- v1.63 (Banna, 29 Nov 2026): PRODUCTION MONITORS. The flat wall frames are now on-set monitors on stands: a dark steel housing with a chin caption, a glass cover with clearcoat, an unlit (emissive-style, toneMapped:false) screen that plays the UNMADE example reels from the shared decoder pool, a scanline and vignette overlay, a soft additive halo, and a tally lamp that follows the station state (cyan working, amber waiting for 39, red stopped, ice idle). Real task output (brief, deck, agent first pages) shows on a vertical monitor as a still; everything else is a landscape reel monitor. The reels are the UNMADE example films from portfolio/UNMADE Examples, labelled as library reels, never client work. ----------
  var MH = { house: pmat(0x1b2026, 1, 0.38, 0.85), glass: new T.MeshPhysicalMaterial({ color: 0xcfeaff, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.1, depthWrite: false, envMapIntensity: 1.8 }) };
  mats.push(MH.glass); MH.house.transparent = false; MH.house.opacity = 1; MH.house.userData.hzPart = 'monitor-house';
  var scanTex = (function () { var c = document.createElement('canvas'); c.width = 128; c.height = 128; var x = c.getContext('2d'); x.clearRect(0, 0, 128, 128);
    for (var y = 0; y < 128; y += 2) { x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(0, y, 128, 1); }
    var g = x.createRadialGradient(64, 64, 30, 64, 64, 96); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  var haloTex = (function () { var c = document.createElement('canvas'); c.width = 64; c.height = 64; var x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  MH.scan = new T.MeshBasicMaterial({ map: scanTex, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }); mats.push(MH.scan);
  var MONI = { done: CYAN, working: CYAN, asking: AMBER, stopped: ICE, blocked: RED, next: ICE };
  function monitorMesh(o) {   // o: {w, h (screen size), vp (video pool entry) or tex (still), kicker, cap, zi}
    var g = new T.Group(), w = o.w, h = o.h, chin = 0.085, bw = w + 0.07, bh = h + 0.07 + chin, cy = 0.5 + bh / 2, own = [], ownG = [], ownT = [];
    function G(x) { ownG.push(x); return x; }
    var body = new T.Mesh(G(new T.BoxGeometry(bw, bh, 0.06)), MH.house); body.position.set(0, cy, 0); g.add(body);
    var hump = new T.Mesh(G(new T.BoxGeometry(bw * 0.6, bh * 0.6, 0.07)), MH.house); hump.position.set(0, cy, -0.06); g.add(hump);
    var pole = new T.Mesh(G(new T.BoxGeometry(0.035, 0.5 + bh / 2, 0.035)), MH.house); pole.position.set(0, (0.5 + bh / 2) / 2 - 0.0, -0.1); g.add(pole);
    var foot = new T.Mesh(G(new T.BoxGeometry(0.34, 0.025, 0.22)), MH.house); foot.position.set(0, 0.0125, -0.08); g.add(foot);
    var sy = cy + chin / 2 + 0.002;
    var smat = new T.MeshBasicMaterial({ toneMapped: false, color: 0xe6e6e6 }); own.push(smat);
    var sg = G(new T.PlaneGeometry(w, h)), screen = new T.Mesh(sg, smat); screen.position.set(0, sy, 0.032); g.add(screen);
    if (o.vp) { smat.map = o.vp.vt; screen.visible = false; var fn = vsub(o.vp, function () { cropUV(sg, o.vp.v.videoWidth || 16, o.vp.v.videoHeight || 9, w, h); screen.visible = true; smat.needsUpdate = true; }); g.userData.unsub = function () { vunsub(o.vp, fn); }; }
    else { smat.map = o.tex; smat.needsUpdate = true; }
    var scan = new T.Mesh(sg, MH.scan); scan.position.set(0, sy, 0.034); g.add(scan);
    var gl = new T.Mesh(G(new T.PlaneGeometry(w, h)), MH.glass); gl.position.set(0, sy, 0.038); g.add(gl);
    var edge = new T.LineSegments(G(new T.EdgesGeometry(new T.PlaneGeometry(bw + 0.004, bh + 0.004))), lineMat(CYAN, 0.55)); edge.position.set(0, cy, 0.031); g.add(edge);
    var hmat = new T.MeshBasicMaterial({ map: haloTex, color: CYAN, transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }); own.push(hmat);
    var halo = new T.Mesh(G(new T.PlaneGeometry(bw * 1.7, bh * 1.7)), hmat); halo.position.set(0, cy, -0.015); halo.userData.noPick = true; g.add(halo);
    var tmat = new T.MeshBasicMaterial({ color: CYAN, toneMapped: false }); own.push(tmat);
    var tally = new T.Mesh(G(new T.SphereGeometry(0.014, 12, 8)), tmat); tally.position.set(bw / 2 - 0.03, cy - bh / 2 + chin / 2, 0.034); g.add(tally);
    var cv = document.createElement('canvas'); cv.height = 64; cv.width = Math.max(256, Math.round(bw / chin * 64 * 0.8)); var x = cv.getContext('2d');
    x.fillStyle = '#0d1217'; x.fillRect(0, 0, cv.width, 64); x.fillStyle = '#5ee1ff'; x.font = '600 22px "JetBrains Mono", Inter, monospace'; x.fillText(String(o.kicker || '').slice(0, 22), 14, 26);
    x.fillStyle = '#eef4f7'; x.font = '600 22px Inter, Cairo, sans-serif'; x.fillText(String(o.cap || '').slice(0, Math.floor(cv.width / 12.5)), 14, 54);
    var ctex = new T.CanvasTexture(cv); ownT.push(ctex); var cmat = new T.MeshBasicMaterial({ map: ctex, toneMapped: false }); own.push(cmat);
    var cap = new T.Mesh(G(new T.PlaneGeometry(bw - 0.07, chin * 0.92)), cmat); cap.position.set(-0.012, cy - bh / 2 + chin / 2 + 0.002, 0.0335); g.add(cap);
    g.userData.tick = function (state, t, still) { var c = MONI[state] || ICE; tmat.color.setHex(c); hmat.color.setHex(state === 'blocked' ? ICE : c);
      var on = state === 'working' || state === 'asking' || state === 'blocked'; hmat.opacity = on ? (still ? 0.3 : 0.26 + 0.08 * Math.sin(t * 2.4 + (o.zi || 0))) : 0.13;
      smat.color.setScalar(still ? 0.92 : 0.9 + 0.04 * Math.sin(t * 9 + (o.zi || 0) * 2)); tally.scale.setScalar(on && !still ? 1 + 0.35 * (0.5 + 0.5 * Math.sin(t * 5)) : 1); };
    g.userData.dispose = function () { if (g.userData.unsub) g.userData.unsub(); own.forEach(function (m) { m.dispose(); }); ownG.forEach(function (q) { q.dispose(); }); ownT.forEach(function (q) { q.dispose(); }); };
    return g; }

  // ---------- 2 Dec 2026, 13:20 (39): KINETIC STATION TITLES, v2. Every station has its own typeface and its own motion, so no two cards move alike.
  // Type: Google Fonts display faces (loaded once, fallback to the bundled Vonca and Inter when offline) and the house's own Vonca and GE Arabic from /assets/fonts.
  // Motion directions follow the Motion Masters kinetic-type references (vendor index ~/Downloads/motion masters/NOJARA_Motion_Index.md): type-on, letter drop,
  // mask wipe, tracking collapse, ghost converge, scale punch, decode, split-flap, shutter, slice-cut, spotlight. Each name also carries its Arabic name.
  // pipeline v2 (4 Dec 2026): keyed by station number. 01 THE DEAL is new; its subtitle and Arabic name (الصفقة) are ASSUMPTION (owner 39). 09 names the plan only.
  var SNAME = { '01': ['THE DEAL', 'The proposal and the agreement. Tarek says yes before the brief opens.', 'الصفقة'],
    '02': ['THE BRIEF', 'We listen. The ask, the audience and the deadline, locked on one page.', 'الموجز'], '03': ['THE MARKET', 'Who the client is, who they fight, and where the gap is.', 'السوق'],
    '04': ['THE INSIGHT', 'The human truth the whole film will stand on.', 'البصيرة'], '05': ['THE STRATEGY', 'One idea. One promise. One feeling to leave behind.', 'الاستراتيجية'],
    '06': ['THE ROUTES', 'Three ways to tell the story. Only one goes forward.', 'المسارات'], '07': ['THE VERDICT', 'Tarek picks the route. Nothing moves without his yes.', 'القرار'],
    '08': ['THE SCRIPT', 'Words, frames and the director\'s vision, on paper.', 'السيناريو'], '09': ['THE PLAN', 'Cast, wardrobe, locations and every shot, on one Master PPM.', 'الخطة'],
    '10': ['THE SHOOT', 'Every frame generated and reviewed, shot by shot.', 'التصوير'], '11': ['THE FINAL CUT', 'Edit, sound and grade checked against the plan.', 'المونتاج النهائي'],
    '12': ['THE PREMIERE', 'Every size delivered. The film goes out into the world.', 'العرض الأول'] };
  var KSTY = {   // f: canvas font family, w: weight, it: italic, fx: motion, acc: accent, sub: subtitle face. Keyed by station number (pipeline v2).
    '01': { f: '"Playfair Display", Georgia, serif', w: 900, fx: 'converge', acc: '#ffe2b0', sub: 'Inter' },
    '02': { f: '"Instrument Serif", Georgia, serif', w: 400, it: true, fx: 'type', acc: '#5ee1ff', sub: 'Inter' },
    '03': { f: 'Anton, "UM Vonca", Impact, sans-serif', w: 400, fx: 'drop', acc: '#ffcf6e', sub: 'Inter' },
    '04': { f: '"Playfair Display", Georgia, serif', w: 900, it: true, fx: 'wipe', acc: '#f2e6d0', sub: '"Instrument Serif", Georgia, serif' },
    '05': { f: '"Archivo Black", "UM Vonca", Arial Black, sans-serif', w: 400, fx: 'track', acc: '#5ee1ff', sub: 'Inter' },
    '06': { f: '"Space Grotesk", Inter, sans-serif', w: 700, fx: 'converge', acc: '#89cff0', sub: '"Space Grotesk", Inter, sans-serif' },
    '07': { f: '"Bebas Neue", Anton, Impact, sans-serif', w: 400, fx: 'punch', acc: '#ffb454', sub: 'Inter' },
    '08': { f: '"JetBrains Mono", "Courier New", monospace', w: 700, fx: 'decode', acc: '#b4ddff', sub: '"JetBrains Mono", monospace' },
    '09': { f: '"Big Shoulders Display", "Bebas Neue", Impact, sans-serif', w: 900, fx: 'flap', acc: '#ffb454', sub: 'Inter' },
    '10': { f: 'Syne, "UM Vonca", sans-serif', w: 800, fx: 'shutter', acc: '#ff5a5f', sub: 'Inter' },
    '11': { f: 'Unbounded, "UM Vonca", sans-serif', w: 800, fx: 'slice', acc: '#5ee1ff', sub: 'Inter' },
    '12': { f: '"UM Vonca", Vonca, Inter, sans-serif', w: 700, fx: 'spot', acc: '#ffe2b0', sub: '"Instrument Serif", Georgia, serif' } };
  var kinFontsOk = false;
  (function () { try {
    if (!document.getElementById('um-kin-fonts')) { var l = document.createElement('link'); l.id = 'um-kin-fonts'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Anton&family=Archivo+Black&family=Bebas+Neue&family=Big+Shoulders+Display:wght@900&family=Instrument+Serif:ital@0;1&family=Playfair+Display:ital,wght@1,900&family=Space+Grotesk:wght@700&family=Syne:wght@800&family=Unbounded:wght@800&display=swap';
      document.head.appendChild(l); }
    if (window.FontFace && !window.__umKinFF) { window.__umKinFF = true;
      [['UM Vonca', '/assets/fonts/Vonca-Bold.otf', '700'], ['UM GE', '/assets/fonts/GE-Dinar-One-Medium.otf', '500']].forEach(function (a) {
        try { var ff = new FontFace(a[0], 'url(' + a[1] + ')', { weight: a[2] }); ff.load().then(function (f) { document.fonts.add(f); kinFontsOk = true; KIN.forEach(function (k) { k.dirty = true; }); }).catch(function () {}); } catch (e) {} }); }
  } catch (e) {} })();
  function kinFont(s, px) { return (s.it ? 'italic ' : '') + s.w + ' ' + px + 'px ' + s.f; }
  var KIN = zones.map(function (z, zi) { var code = (String(z.t || '').match(/^\d{2}/) || [''])[0], d = SNAME[code]; if (!d || !z.card || !z.card.material) return null;
    var cv = document.createElement('canvas'); cv.width = 1024; cv.height = 486; var tx = new T.CanvasTexture(cv); tx.minFilter = T.LinearFilter; tx.generateMipmaps = false;
    var old = z.card.material.map; z.card.material.map = tx; z.card.material.transparent = true; z.card.material.needsUpdate = true; try { if (old && old.dispose) old.dispose(); } catch (e) {}
    var s = KSTY[code] || KSTY['02']; try { document.fonts.load(kinFont(s, 120), d[0]).then(function () { k.dirty = true; }).catch(function () {}); } catch (e) {}
    var k = { z: z, n: zi + 1, code: code, name: d[0], line: d[1], ar: d[2], s: s, cv: cv, x: cv.getContext('2d'), tx: tx, prog: 1, near: false, shine: -1, nextShine: 3 + zi * 0.7, dirty: true, t: 0, idle: 0,
      seed: (zi * 97 + 13) % 101 / 101 };
    return k; }).filter(Boolean);
  function kE(t) { return 1 - Math.pow(1 - t, 3); }   // ease out cubic
  function kB(t) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }   // ease out back
  function kC(v) { return Math.max(0, Math.min(1, v)); }
  var KGLY = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/%&*+';
  function kinTitle(k, x, X, Y, fs, tp) {
    var s = k.s, name = k.name, n = name.length, W = 1024, fx = s.fx, i, cx;
    x.font = kinFont(s, fs); x.textBaseline = 'alphabetic'; x.fillStyle = '#f4f7fb';
    var tw = x.measureText(name).width, widths = []; for (i = 0; i < n; i++) widths.push(x.measureText(name[i]).width);
    if (fx === 'type') { var ch = Math.ceil(n * tp); x.fillText(name.slice(0, ch), X, Y); if (tp < 1 || Math.floor(k.t * 2) % 2 === 0) { var cw = x.measureText(name.slice(0, ch)).width; x.fillStyle = s.acc; x.fillRect(X + cw + 6, Y - fs * 0.72, 5, fs * 0.82); } return tw; }
    if (fx === 'drop' || fx === 'track' || fx === 'decode' || fx === 'flap') {
      var sp = fx === 'track' ? 70 * (1 - kE(tp)) : 0, gx = X;
      for (i = 0; i < n; i++) { var c = name[i], lp = kC(tp * 1.7 - i / n * 0.7), dy = 0, a = 1;
        if (fx === 'drop') { dy = -(1 - kB(lp)) * fs * 1.1; a = kC(lp * 2.5); }
        if (fx === 'track') { a = kC(tp * 1.4); }
        if (fx === 'decode' && c !== ' ' && lp < 1) { c = KGLY[Math.floor(Math.random() * KGLY.length)]; x.fillStyle = s.acc; } else x.fillStyle = '#f4f7fb';
        if (fx === 'flap' && c !== ' ') { x.fillStyle = 'rgba(20,24,30,0.95)'; x.fillRect(gx - 4, Y - fs * 0.86, widths[i] + 8, fs * 0.98); x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(gx - 4, Y - fs * 0.38, widths[i] + 8, 3);
          if (lp < 1) { var ci = KGLY.indexOf(name[i]), off = Math.floor((1 - lp) * 14); c = KGLY[((ci < 0 ? 0 : ci) + off) % 26]; } x.fillStyle = lp < 1 ? '#c9d6e4' : '#f4f7fb'; }
        x.globalAlpha = a; x.fillText(c, gx, Y + dy); x.globalAlpha = 1; gx += widths[i] + sp + (fx === 'flap' ? 10 : 0); }
      return gx - X; }
    if (fx === 'wipe') { var e = kE(tp), wx = X + (tw + 40) * e; x.save(); x.beginPath(); x.rect(0, 0, wx, 486); x.clip(); x.fillText(name, X, Y); x.restore();
      if (tp < 1) { var g = x.createLinearGradient(wx - 60, 0, wx + 10, 0); g.addColorStop(0, 'rgba(242,230,208,0)'); g.addColorStop(1, 'rgba(242,230,208,0.85)'); x.fillStyle = g; x.fillRect(wx - 60, Y - fs, 70, fs * 1.2); } return tw; }
    if (fx === 'converge') { var e2 = kE(tp), offs = [-1, 0, 1]; offs.forEach(function (o) { if (!o) return; x.globalAlpha = 0.35 * (1 - e2); x.fillStyle = o < 0 ? '#3a6fb0' : '#89cff0'; x.fillText(name, X + o * 160 * (1 - e2), Y + o * 40 * (1 - e2)); });
      x.globalAlpha = kC(tp * 1.5); x.fillStyle = '#f4f7fb'; x.fillText(name, X, Y); x.globalAlpha = 1; return tw; }
    if (fx === 'punch') { var sc = 1 + 0.9 * Math.pow(1 - kC(tp * 1.3), 4); cx = X + tw / 2; x.save(); x.translate(cx, Y - fs * 0.35); x.scale(sc, sc); x.globalAlpha = kC(tp * 3); x.fillText(name, -tw / 2, fs * 0.35); x.restore(); x.globalAlpha = 1;
      var fl = kC(1 - Math.abs(tp - 0.35) * 5); if (fl > 0) { x.fillStyle = 'rgba(255,180,84,' + (0.28 * fl) + ')'; x.fillRect(0, 0, W, 486); } return tw; }
    if (fx === 'shutter') { var N = 9, sh = fs * 1.1 / N, top = Y - fs * 0.9; for (i = 0; i < N; i++) { var lp2 = kE(kC(tp * 1.6 - i / N * 0.6)), hh = sh * lp2; x.save(); x.beginPath(); x.rect(X - 10, top + i * sh + (sh - hh) / 2, tw + 20, hh); x.clip(); x.fillText(name, X, Y); x.restore(); }
      if (Math.floor(k.t * 1.6) % 2 === 0) { x.fillStyle = s.acc; x.beginPath(); x.arc(W - 70, 58, 13, 0, Math.PI * 2); x.fill(); x.font = '600 26px "JetBrains Mono", monospace'; x.fillText('REC', W - 150, 67); } return tw; }
    if (fx === 'slice') { var e3 = kB(kC(tp * 1.2)), mid = Y - fs * 0.36; x.save(); x.beginPath(); x.rect(0, 0, W, mid); x.clip(); x.fillText(name, X - (1 - e3) * 220, Y); x.restore();
      x.save(); x.beginPath(); x.rect(0, mid, W, 486); x.clip(); x.fillText(name, X + (1 - e3) * 220, Y); x.restore();
      if (tp < 1) { x.fillStyle = 'rgba(94,225,255,' + (0.9 * (1 - tp)) + ')'; x.fillRect(X - 30, mid - 1.5, tw + 60, 3); } return tw; }
    if (fx === 'spot') { x.globalAlpha = 0.18 + 0.82 * kC((tp - 0.6) / 0.4); x.fillText(name, X, Y); x.globalAlpha = 1;
      if (tp < 1) { var sx2 = X - 120 + (tw + 240) * kE(tp), rg = x.createRadialGradient(sx2, Y - fs * 0.4, 10, sx2, Y - fs * 0.4, fs * 1.3); rg.addColorStop(0, 'rgba(255,226,176,0.55)'); rg.addColorStop(1, 'rgba(255,226,176,0)');
        x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = rg; x.fillRect(0, 0, W, 486); x.restore(); } return tw; }
    x.fillText(name, X, Y); return tw;
  }
  function kinDraw(k) { var x = k.x, W = 1024, H = 486, p = kC(k.prog), s = k.s, tp = kC(p / 0.62);
    x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(8,12,17,0.8)'; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(180,221,255,0.3)'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, W - 3, H - 3);
    x.textAlign = 'left'; x.direction = 'ltr'; x.fillStyle = s.acc; x.font = '600 28px "JetBrains Mono", Inter, monospace'; x.fillText('STATION ' + String(k.n).padStart(2, '0') + (k.z.stop ? '  ·  GATE' : ''), 48, 68);
    if (k.ar) { x.save(); x.direction = 'rtl'; x.textAlign = 'right'; x.globalAlpha = 0.55 + 0.45 * kC(p * 2); x.fillStyle = '#c9d6e4'; x.font = '500 40px "UM GE", GE, Cairo, sans-serif'; x.fillText(k.ar, W - 48 - (s.fx === 'shutter' ? 140 : 0), 72); x.restore(); }
    var fs = 150; x.font = kinFont(s, fs); while (x.measureText(k.name).width * (s.fx === 'flap' ? 1.12 : s.fx === 'track' ? 1.05 : 1) > W - 110 && fs > 64) { fs -= 6; x.font = kinFont(s, fs); }
    var Y = 104 + fs * 0.9, tw = kinTitle(k, x, 48, Y, fs, tp);
    var ul = kC((p - 0.42) / 0.35); x.fillStyle = s.acc; x.fillRect(48, Y + 24, Math.min(W - 96, Math.max(tw, 200)) * kE(ul), 6);
    var la = kC((p - 0.62) / 0.38); x.globalAlpha = la; x.fillStyle = '#c9d6e4'; x.font = (s.sub.indexOf('Instrument') >= 0 ? 'italic 400 44px ' : '500 34px ') + s.sub;
    var words = k.line.split(' '), ln = '', y = Y + 86; words.forEach(function (w) { if (x.measureText(ln + w).width > W - 96 && ln) { x.fillText(ln, 48, y); y += 46; ln = ''; } ln += w + ' '; }); x.fillText(ln, 48, y); x.globalAlpha = 1;
    if (k.shine >= 0) { var sx = -300 + k.shine * (W + 600), g = x.createLinearGradient(sx - 160, 0, sx + 160, H); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; }
    k.tx.needsUpdate = true; }
  var kinCam = new T.Vector3(), kinPos = new T.Vector3();
  function kinTick(dt) { try { ctx.camera.getWorldPosition(kinCam); } catch (e) { return; }
    KIN.forEach(function (k) { k.t += dt; k.z.card.getWorldPosition(kinPos); var d = kinPos.distanceTo(kinCam), near = d < 6.5;
      if (near && !k.near) { k.prog = 0; k.dirty = true; } k.near = near;
      if (k.prog < 1) { k.prog = Math.min(1, k.prog + dt / 1.8); k.dirty = true; }
      if (near && (k.s.fx === 'type' || k.s.fx === 'shutter')) { k.idle += dt; if (k.idle > 0.25) { k.idle = 0; k.dirty = true; } }   // caret and REC blink, 4 redraws a second
      k.nextShine -= dt; if (k.nextShine <= 0 && k.shine < 0) { k.shine = 0; k.nextShine = 7 + Math.random() * 5; }
      if (k.shine >= 0) { k.shine += dt / 0.9; k.dirty = true; if (k.shine > 1) { k.shine = -1; } }
      if (k.dirty) { kinDraw(k); k.dirty = false; } }); }
  KIN.forEach(kinDraw);
  var WORD = { done: 'Done', working: 'Working', asking: 'Needs Tarek', stopped: 'Stopped', blocked: 'Blocked', next: 'Next' }, wallT = 9, libT = 0;
  // 2 Dec 2026 (39: "I need to see the generated images in the environment"): every generated still (workspace/generations/<run>/stills) hangs on the
  // 10 The Shoot station's monitors, newest first, three at a time, rotating with the library clock. Real generated work beats library reels. Labelled AI-generated.
  var GEN = [], genT = 99;
  function genPoll() { try { fetch(ctx.media ? ctx.media('/api/reg/genstills') : '/api/reg/genstills', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && Array.isArray(j.items)) { var k = j.items.map(function (x) { return x.url; }).join('|'); if (k !== GEN.map(function (x) { return x.url; }).join('|')) { GEN = j.items; wallT = 9; } } }).catch(function () {}); } catch (e) {} }
  // 2 Dec 2026, 14:30 (39: "do we see the PPM?"): the latest built master PPM (workspace/generations/latest-ppm.json, slide images) hangs on the
  // 09 The Plan station's monitors, three slides at a time, turning with the library clock.
  var PPM = null;
  function ppmPoll() { try { var u = '/wfile/generations/latest-ppm.json'; fetch(ctx.media ? ctx.media(u) : u, { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && Array.isArray(j.slides) && j.slides.length) { if (!PPM || PPM.slides.join('|') !== j.slides.join('|')) { PPM = j; wallT = 9; } } }).catch(function () {}); } catch (e) {} }
  function ppmZone() { for (var i = 0; i < zones.length; i++) if (/^09\b/.test(String(zones[i].t || ''))) return i; for (var j = 0; j < zones.length; j++) if (/plan/i.test(String(zones[j].t || ''))) return j; return -1; }
  function genZone() { for (var i = 0; i < zones.length; i++) if (/^10\b/.test(String(zones[i].t || '')) || /generat|shoot/i.test(String(zones[i].t || ''))) return i; return Math.max(0, zones.length - 3); }

  // ---------- 2 Dec 2026 (39): THE BIG SCREEN at the load-out door, the end of the line. 6 m wide, 16:9. A finished film (generations/<run>/film/*.mp4)
  // plays here first, muted and looping; otherwise every generated still takes its turn, 6 s each, newest run first. Caption: shot, run, AI-generated.
  var BIG = (function () {
    var W = 8.5, H = W * 9 / 16, g = new T.Group(); g.position.set(0, 0.55 + H / 2, -13.45); root.add(g);
    var own = [], ownG = [];
    function G(x) { ownG.push(x); return x; }
    var frame = new T.Mesh(G(new T.BoxGeometry(W + 0.18, H + 0.18, 0.08)), MH.house); frame.position.z = -0.02; frame.userData.noPick = true; g.add(frame);
    var smat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }); own.push(smat);
    var scr = new T.Mesh(G(new T.PlaneGeometry(W, H)), smat); scr.position.z = 0.025; g.add(scr);
    var edge = new T.LineSegments(G(new T.EdgesGeometry(new T.PlaneGeometry(W + 0.2, H + 0.2))), lineMat(CYAN, 0.6)); edge.position.z = 0.03; g.add(edge);
    var cv = document.createElement('canvas'); cv.width = 1536; cv.height = 72; var cx = cv.getContext('2d'), ctex = new T.CanvasTexture(cv), cmat = new T.MeshBasicMaterial({ map: ctex, toneMapped: false, transparent: true }); own.push(cmat);
    var cap = new T.Mesh(G(new T.PlaneGeometry(W, W * 72 / 1536)), cmat); cap.position.set(0, -H / 2 - 0.2, 0.03); g.add(cap);
    function caption(k, t) { cx.clearRect(0, 0, 1536, 72); cx.fillStyle = 'rgba(13,18,23,0.85)'; cx.fillRect(0, 0, 1536, 72); cx.fillStyle = '#5ee1ff'; cx.font = '600 30px "JetBrains Mono", Inter, monospace'; cx.fillText(k, 22, 46); var kw = cx.measureText(k).width; cx.fillStyle = '#eef4f7'; cx.font = '600 30px Inter, Cairo, sans-serif'; cx.fillText(t, 22 + kw + 28, 46); ctex.needsUpdate = true; }
    var idle = (function () { var c = document.createElement('canvas'); c.width = 1280; c.height = 720; var x = c.getContext('2d'); x.fillStyle = '#0d1217'; x.fillRect(0, 0, 1280, 720); x.fillStyle = '#9fb3c2'; x.font = '600 44px Inter, sans-serif'; x.textAlign = 'center'; x.fillText('Generated work plays here', 640, 370); var t = new T.CanvasTexture(c); return t; })();
    smat.map = idle; caption('UNMADE · SCREEN', 'Waiting for the first generated still or film');
    var v = null, vt = null, cur = '', i = 0, clock = 0;
    function fit(w, h) { var a = w / h, f = W / H, m = smat.map; if (!m) return; m.repeat.set(1, 1); m.offset.set(0, 0); if (a > f) { m.repeat.x = f / a; m.offset.x = (1 - m.repeat.x) / 2; } else { m.repeat.y = a / f; m.offset.y = (1 - m.repeat.y) / 2; } }
    function stopVid() { if (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} v = null; } if (vt) { vt.dispose(); vt = null; } }
    function show(it) { if (!it || it.url === cur) return; cur = it.url;
      if (it.kind === 'video') { stopVid(); v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.crossOrigin = 'anonymous'; v.src = ctx.media ? ctx.media(it.url) : it.url;
        vt = new T.VideoTexture(v); vt.minFilter = T.LinearFilter; smat.map = vt; smat.needsUpdate = true; v.addEventListener('loadedmetadata', function () { fit(v.videoWidth || 16, v.videoHeight || 9); }); try { v.play().catch(function () {}); } catch (e) {}
        caption('FILM · ' + String(it.shot || '').slice(0, 24), (it.run || '') + ' · AI-generated'); return; }
      stopVid(); var tx = imgTex(ctx.media ? ctx.media(it.url) : it.url); smat.map = tx; smat.needsUpdate = true;
      if (tx.image && tx.image.width) fit(tx.image.width, tx.image.height); else { var tries = 0, iv = setInterval(function () { if (tx.image && tx.image.width) { fit(tx.image.width, tx.image.height); clearInterval(iv); } else if (++tries > 40) clearInterval(iv); }, 150); }
      caption('GENERATED · ' + String(it.shot || '').slice(0, 14), (it.run || '') + ' · AI-generated'); }
    return {
      tick: function (dt) { clock += dt; var films = GEN.filter(function (x) { return x.kind === 'video'; }), stills = GEN.filter(function (x) { return x.kind !== 'video'; });
        if (films.length) { show(films[0]); return; }
        if (!stills.length) return; if (clock > 6 || !cur) { clock = 0; show(stills[i % stills.length]); i++; } },
      dispose: function () { stopVid(); own.forEach(function (m) { m.dispose(); }); ownG.forEach(function (q) { q.dispose(); }); idle.dispose(); ctex.dispose(); }
    };
  })();
  function fillWalls() {
    var cp = ctx.checkpoint && ctx.checkpoint(), wf = ctx.env.workflow || [], Z = zones.length, plan = walls.map(function () { return []; });
    if (cp && cp.steps) {
      var bz = 0; zones.forEach(function (z, k) { if (/^02\b/.test(String(z.t || ''))) bz = k; }); plan[bz].push({ kind: 'brief', cp: cp });
      var S = cp.steps.length; cp.steps.forEach(function (st, i) { var zi = -1; if (S === wf.length) zones.forEach(function (z, k) { if (z.s.indexOf(i) >= 0) zi = k; }); /* v1.27 the 10-step run: each step's page hangs at its own station */ if (zi < 0) zi = Math.min(Z - 2, 1 + Math.floor(i * (Z - 2) / Math.max(1, S))); plan[zi].push({ kind: 'step', st: st }); });
      plan[Z - 1].push(cp.deck && cp.deck.thumb ? { kind: 'deck', cp: cp } : { kind: 'wait', title: zones[Z - 1].t, note: 'The client deck lands here' });
    }
    if (PPM) { var pz = ppmZone(); if (pz >= 0) { var PS = PPM.slides; for (var pq = 0; pq < Math.min(3, PS.length); pq++) { var si = (libTick * 3 + pq) % PS.length; plan[pz].push({ kind: 'ppm', u: PS[si], n: si + 1, of: PS.length, title: PPM.title || 'Master PPM' }); } } }
    var GENS = GEN.filter(function (x) { return x.kind !== 'video'; }); if (GENS.length) { var gz = genZone(); for (var gq = 0; gq < Math.min(3, GENS.length); gq++) plan[gz].push({ kind: 'gen', g: GENS[(libTick * 3 + gq) % GENS.length] }); }
    walls.forEach(function (w, zi) { var pool = LIBPOOL[zi], need = 3 - plan[zi].length; if (!plan[zi].length && !pool.length) plan[zi].push({ kind: 'wait', title: w.z.t, note: (wf[w.z.s[0]] && wf[w.z.s[0]].agent ? wf[w.z.s[0]].agent + ': ' : '') + 'waiting for output' });
      for (var q = 0; q < Math.min(3, need) && pool.length; q++) plan[zi].unshift({ kind: 'lib', id: pool[(libTick * 3 + q) % pool.length], title: w.z.t }); });
    walls.forEach(function (w, zi) {
      var items = plan[zi].slice(-3), key = JSON.stringify(items.map(function (it) { return it.kind === 'step' ? [it.st.n, it.st.state, it.st.thumb, it.st.thumb ? 0 : libTick] : it.kind === 'deck' ? it.cp.deck.thumb : it.kind === 'brief' ? it.cp.chainId : it.kind === 'lib' ? [it.id, libTick] : it.kind === 'gen' ? it.g.url : it.kind === 'ppm' ? it.u : it.title + libTick; }));
      if (key === w.key) return; w.key = key;
      w.items.forEach(function (g) { w.g.remove(g); g.userData.dispose(); }); w.items = [];
      var cum = 0, widths = items.map(function (it) { var pg = it.kind === 'deck' || it.kind === 'brief' || (it.kind === 'step' && it.st.thumb); return pg ? 0.34 + 0.07 : 0.62 + 0.07; }), tot = widths.reduce(function (a, b) { return a + b; }, 0) + 0.16 * (items.length - 1);
      items.forEach(function (it, k) { var o = { zi: walls.indexOf(w) }, vi = (o.zi * 2 + k * 3 + libTick) % 7;
        if (it.kind === 'step' && it.st.thumb) { o.w = 0.34; o.h = 0.6; o.tex = imgTex(ctx.media(it.st.thumb)); o.kicker = 'AGENT OUTPUT · VERT'; o.cap = String(it.st.n).padStart(2, '0') + ' ' + it.st.name + ' · ' + (WORD[it.st.state] || ''); }
        else if (it.kind === 'gen') { o.w = 0.62; o.h = 0.349; o.tex = imgTex(ctx.media ? ctx.media(it.g.url) : it.g.url); o.kicker = 'GENERATED · ' + String(it.g.shot || '').slice(0, 10); o.cap = it.g.shot + ' · ' + it.g.run.slice(-6) + ' · AI-generated'; }
        else if (it.kind === 'ppm') { o.w = 0.62; o.h = 0.349; o.tex = imgTex(ctx.media ? ctx.media(it.u) : it.u); o.kicker = 'MASTER PPM · ' + String(it.n).padStart(2, '0') + ' / ' + it.of; o.cap = String(it.title).slice(0, 48); }
        else if (it.kind === 'deck') { o.w = 0.34; o.h = 0.6; o.tex = imgTex(ctx.media(it.cp.deck.thumb)); o.kicker = 'CLIENT DECK · VERT'; o.cap = 'Client deck' + (it.cp.deck.pages ? ' · ' + it.cp.deck.pages + ' p' : ''); }
        else if (it.kind === 'brief') { o.w = 0.34; o.h = 0.6; o.tex = paper([{ t: 'BRIEF', s: 22, b: 1, c: '#D12128' }, { t: it.cp.project || 'UNMADE', s: 36, b: 1, gap: 18 }, { t: String(it.cp.task || '').replace(/^Client brief \(via Unmade intake\):\s*/i, '').slice(0, 900), s: 24 }]); o.kicker = 'INPUT · VERT'; o.cap = 'The brief'; }
        else { o.w = 0.62; o.h = 0.349; o.vp = vpool(vi); o.kicker = 'CAM 0' + (k + 1) + ' · REEL s' + (o.vp.k + 1);
          o.cap = it.kind === 'step' ? String(it.st.n).padStart(2, '0') + ' ' + it.st.name + ' · ' + (WORD[it.st.state] || '') : w.z.t + ' · library reel'; }
        var g = monitorMesh(o); g.position.x = -tot / 2 + widths.slice(0, k).reduce(function (a, b) { return a + b; }, 0) + k * 0.16 + widths[k] / 2; g.position.y = -0.12; w.g.add(g); w.items.push(g);
        if (ctx.phase) g.traverse(function (q) { if (q.isMesh) ctx.phase(q, w.z.s.map(function (i) { return i + 1; }), { title: w.z.t, detail: w.z.d }); }); });
    }); }

  // El Generator orchestrates UNMADE: his hologram walks to the working station, builds there, and carries the real output (17 Nov 2026)
  var holo = null, holoGone = false;
  function activeZone() { for (var i = 0; i < zones.length; i++) { var s = stateOf(zones[i]); if (s === 'working' || s === 'asking') return zones[i]; } return null; }
  // 2 Dec 2026, 14:40 (39): THE 3D YOU. vendor/env/unmade-tex/hologram/me-3d.glb is a textured, rigged 3D model made from his own hologram footage
  // (Higgsfield image-to-3D, Meshy rig, 24 joints). His own textures stay (realMat) with a thin cyan rim; Idle, Stand_and_Chat and Casual_Walk clips;
  // a 15-second loop while he stands (idle, gesture, idle), the walk when he moves between stations. When the file is not on the Mac yet, the filmed video version plays.
  var HOLO_OPTS = { name: 'El Generator', code: 'EG', role: 'Orchestrating UNMADE. Owns every output.', video: 'vendor/env/media/eg-hologram.mp4', height: 1.8, aspect: 0.6083, center: new T.Vector3(0, 0, 0.3), /* 2 Dec 2026, 12:55 (39): the real filmed character is back (front and back views from the footage, human movement); the stock 3D game figure is off until a real 3D scan of him exists */ stations: zones.map(function (z) { return z.p; }),
    target: function () { var z = activeZone(); return z ? z.p : null; }, asking: function () { var z = activeZone(); return !!z && stateOf(z) === 'asking'; } };
  var ME3D = 'vendor/env/unmade-tex/hologram/me-3d.glb', ME3D_ALL = 'vendor/env/unmade-tex/hologram/me-3d-all.glb';
  // 2 Dec 2026, 15:40 (39: "Pitch Studio on the iPad, choose UNMADE, everything disappears"): one GLB carries the mesh once with all three clips
  // (me-3d-all.glb, merged by scripts/merge-me-3d.py), so the iPad decodes three 2048 textures, not nine; the three single files stay as the fallback
  function holoStart(o) { ctx.template('hologram', o).then(function (h) { if (holoGone) h.dispose(); else holo = h; }, function (e) { console.warn('UNMADE hologram: ' + e.message); }); }
  function holoGlb(url, clips) { var o = {}; for (var kk in HOLO_OPTS) o[kk] = HOLO_OPTS[kk]; delete o.video; delete o.aspect; o.glb = url; o.realMat = true; o.height = 1.8; o.loop = 15; if (clips) o.clips = clips; holoStart(o); }
  function holoHead(u) { return fetch('/' + u, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok; }, function () { return false; }); }
  try { holoHead(ME3D_ALL).then(function (ok) { if (ok) return holoGlb(ME3D_ALL);
    return holoHead(ME3D).then(function (ok2) { if (ok2) holoGlb(ME3D, ['vendor/env/unmade-tex/hologram/me-3d-chat.glb', 'vendor/env/unmade-tex/hologram/me-3d-walk.glb']); else holoStart(HOLO_OPTS); }); }); } catch (e) { holoStart(HOLO_OPTS); }

  // ---------- v1.49 layouts: orbital helix, grid depth matrix, constellation force graph, studio gallery arc ----------
  var curMode = '', sim = null, mk = { std: 1, cons: 0, grid: 0 }, tgt = new T.Vector3(), dv = new T.Vector3(), tp = new T.Vector3(), W = zones.length;
  function snap(v) { return Math.round(v / 0.4) * 0.4; }   // 0.4 world unit = the 8px module of the grid scene
  function modeNow() { var m = 'studio'; try { if (window.HamzaScene && window.HamzaScene.getFor) m = window.HamzaScene.getFor('unmade') || 'studio'; else if (window.HamzaScene && window.HamzaScene.get) m = window.HamzaScene.get() || 'studio'; } catch (e) {} return m; }
  function simStep(dt, t) {
    var i, j, k, d, l, f, s = Math.min(dt, 0.033);
    var F = sim.map(function (n, ix) { return new T.Vector3(Math.sin(t * 0.7 + ix * 1.3), Math.sin(t * 0.5 + ix * 2.1) * 0.5, Math.cos(t * 0.6 + ix * 0.9)).multiplyScalar(0.35).addScaledVector(n.p, -0.35).add(new T.Vector3(0, -n.p.y * 0.9 + 0.9, 0)); });
    for (i = 0; i < W; i++) for (j = i + 1; j < W; j++) { d = dv.subVectors(sim[i].p, sim[j].p); l = Math.max(0.4, d.length()); f = 2.2 / (l * l); d.multiplyScalar(f / l); F[i].add(d); F[j].sub(d); }   // repulsion
    EDGES.forEach(function (e) { d = dv.subVectors(sim[e[1]].p, sim[e[0]].p); l = Math.max(0.01, d.length()); f = (l - 1.9) * 1.4; d.multiplyScalar(f / l); F[e[0]].add(d); F[e[1]].sub(d); });   // attraction along related stations
    for (k = 0; k < W; k++) { var n = sim[k]; n.v.addScaledVector(F[k], s).multiplyScalar(Math.exp(-s * 1.8)); n.p.addScaledVector(n.v, s); n.p.clampLength(0, 3.8); }
  }
  function layoutTarget(m, i, t) {
    var z = zones[i];
    if (m === 'orbital') { var dir = i % 2 ? -1 : 1, a = i / W * Math.PI * 2 + dir * t * 0.1, r = 3.0 + (i % 2) * 0.55; return tgt.set(Math.cos(a) * r, -0.2 + (i / (W - 1) - 0.5) * 2.2, Math.sin(a) * r); }   // helix ring, counter-rotating drift
    if (m === 'grid') { var col = i % 3, lay = Math.floor(i / 3); return tgt.set(snap((col - 1) * 1.6), snap(lay * 0.4), snap(1.6 - lay * 1.6)); }   // three Z layers, 0.4-unit module
    if (m === 'constellation') return tgt.copy(sim[i].p);
    return tgt.copy(z.p0);   // studio: the curved gallery arc on the plinth
  }
  function bnLayout(dt, t) {
    var m = modeNow(), i;
    if (m !== curMode) { if (m === 'constellation') sim = zones.map(function (z, ix) { return { p: z.p.clone(), v: new T.Vector3(Math.sin(ix * 12.9) * 0.4, Math.sin(ix * 7.1) * 0.2, Math.cos(ix * 5.3) * 0.4) }; }); curMode = m; }
    if (m === 'constellation' && sim && !still) simStep(dt, t);
    var e = still ? 1 : 1 - Math.exp(-dt * (m === 'constellation' ? 4.4 : 3.2)), ke = still ? 1 : Math.min(1, dt * 3);
    mk.std += ((m === 'studio' ? 1 : 0) - mk.std) * ke; mk.cons += ((m === 'constellation' ? 1 : 0) - mk.cons) * ke; mk.grid += ((m === 'grid' ? 1 : 0) - mk.grid) * ke;
    for (i = 0; i < W; i++) {
      var z = zones[i], tg = layoutTarget(m, i, t); z.p.lerp(tg, e);
      z.objs.forEach(function (q) { q.o.position.set(q.b.x + z.p.x - z.p0.x, q.b.y + z.p.y - z.p0.y, q.b.z + z.p.z - z.p0.z); });
      var dest = m === 'grid' ? 0 : Math.atan2(z.p.x, z.p.z), dd = dest - z.rot; dd -= Math.PI * 2 * Math.round(dd / (Math.PI * 2)); z.rot += dd * e;
      z.plinth.rotation.y = z.rot; z.outline.rotation.y = z.rot; pts[i].set(z.p.x, z.p.y + 0.05, z.p.z);
    }
    var ho = ctx.group.userData.hzHubOff || (ctx.group.userData.hzHubOff = new T.Vector3()); ho.set(0, 0, 0);   // v1.49 (Wasla): cluster centre minus its studio centre; the core tether's far end follows it (16-world.js bnRouteElastic)
    for (i = 0; i < W; i++) ho.add(zones[i].p).sub(zones[i].p0);
    ho.multiplyScalar(1 / W);
    var arr = line.geometry.attributes.position.array; for (i = 0; i <= 80; i++) { curve.getPoint(i / 80, tp); arr[i * 3] = tp.x; arr[i * 3 + 1] = tp.y; arr[i * 3 + 2] = tp.z; }
    line.geometry.attributes.position.needsUpdate = true; line.frustumCulled = false; line.material.opacity = 0.55 * (1 - 0.8 * mk.cons);
    // constellation filaments: chain edges always, plus any pair closer than 2.4; brighter when closer; drawRange = the live count
    var n = 0, c = new T.Color(CYAN), seen = {};
    function seg(a, b, w) { var A = zones[a].p, B = zones[b].p, o = n * 6; filPos[o] = A.x; filPos[o + 1] = A.y + 0.35; filPos[o + 2] = A.z; filPos[o + 3] = B.x; filPos[o + 4] = B.y + 0.35; filPos[o + 5] = B.z;
      filCol[o] = filCol[o + 3] = c.r * w; filCol[o + 1] = filCol[o + 4] = c.g * w; filCol[o + 2] = filCol[o + 5] = c.b * w; n++; }
    if (mk.cons > 0.02) {
      EDGES.forEach(function (ed) { seen[ed[0] * 100 + ed[1]] = 1; seg(ed[0], ed[1], 1); });
      for (i = 0; i < W; i++) for (var j = i + 1; j < W; j++) if (!seen[i * 100 + j]) { var dist = zones[i].p.distanceTo(zones[j].p); if (dist < 2.4) seg(i, j, 0.25 + 0.5 * (1 - dist / 2.4)); }
    }
    filGeo.setDrawRange(0, n * 2); filGeo.attributes.position.needsUpdate = true; filGeo.attributes.color.needsUpdate = true; filMat.opacity = 0.75 * mk.cons; fil.visible = mk.cons > 0.02;
    gridH.visible = mk.grid > 0.02; gridH.material.opacity = 0.32 * mk.grid;
    if (refl) refl.visible = mk.std > 0.5;
    keyL.intensity = 0.35 + 1.5 * mk.std; rimL.intensity = 0.25 + 1.6 * mk.std;
    base.material.opacity = 0.8; base.material.envMapIntensity = 0.9 + 0.5 * mk.std;
  }


  // ---------- live set: dolly push-in, jib swing, tally, monitors, slate, light cones ----------
  var clapT = 0, clapHit = -1;
  function bnSet(dt, t) {
    var wk = 0, ask = 0, done = 0, act = null, i;
    for (i = 0; i < zones.length; i++) { var s = stateOf(zones[i]); if (s === 'working') { wk++; if (!act) act = zones[i]; } else if (s === 'asking') { ask++; if (!act) act = zones[i]; } else if (s === 'done') done++; }
    var tz = still ? 6.4 : 6.4 + 2.7 * Math.sin(t * 0.12);   // the dolly pushes in on the mark and pulls back, one slow move
    if (setLive.dolly) { setLive.dolly.position.z = tz; setLive.dollyHead.rotation.y = still ? 0 : 0.07 * Math.sin(t * 0.4); setLive.dollyHead.rotation.x = still ? 0 : -0.03 + 0.02 * Math.sin(t * 0.31); }
    if (setLive.jibArm) { setLive.jibArm.rotation.y = still ? 0.76 : 0.76 + 0.2 * Math.sin(t * 0.17); setLive.jibArm.rotation.z = still ? 0 : 0.03 * Math.sin(t * 0.23); setLive.jibCam.rotation.y = Math.PI / 2 + (still ? 0 : -0.1 * Math.sin(t * 0.17)); }
    if (setLive.tally) { var on = wk > 0 ? (still ? 1 : 0.65 + 0.35 * Math.sin(t * 4)) : ask > 0 ? 0.55 : 0.2; setLive.tally.material.opacity = on; setLive.tally.material.color.setHex(ask > 0 && !wk ? AMBER : CYAN); }
    setLive.monitors.forEach(function (m) { m.m.opacity = (wk || ask ? 0.55 : 0.3) + (still ? 0 : 0.12 * Math.sin(t * 5 + m.i * 2) * (wk ? 1 : 0.3)); });
    var bo = wk || ask ? 1.0 : 0.55;
    setLive.beams.forEach(function (b) { b.mm.uniforms.uT.value = t; b.mm.uniforms.uOp.value += (Math.min(0.08, b.op * bo * (ask && !wk ? 0.8 : 1)) - b.mm.uniforms.uOp.value) * Math.min(1, dt * 2); });
    var key = (act ? act.t.split(' ')[0] : '--') + '|' + done;
    if (setLive.clapCv && key !== setLive.clapKey) { setLive.clapKey = key; var x = setLive.clapCv.getContext('2d'); x.fillStyle = '#15171b'; x.fillRect(0, 0, 384, 256); x.strokeStyle = '#e8eef2'; x.lineWidth = 3; x.strokeRect(10, 10, 364, 236);
      x.fillStyle = '#e8eef2'; x.font = '700 30px Inter, sans-serif'; x.fillText('PROD  UNMADE', 24, 56); x.font = '600 24px Inter, sans-serif'; x.fillText('SCENE', 24, 108); x.fillText('ROLL', 214, 108);
      x.font = '700 64px Inter, sans-serif'; x.fillStyle = act ? '#7fe9ff' : '#9fb3c2'; x.fillText(act ? act.t.split(' ')[0] : '--', 24, 178); x.fillStyle = '#e8eef2'; x.fillText(String(done).padStart(2, '0'), 214, 178);
      x.font = '500 20px Inter, sans-serif'; x.fillStyle = '#9fb3c2'; x.fillText(zones.length + ' stations · behind the scenes', 24, 226); setLive.clapTx.needsUpdate = true; clapHit = 0; }
    if (setLive.clapArm) { if (clapHit >= 0) { clapHit += dt; var a = clapHit < 0.12 ? 0.5 * (1 - clapHit / 0.12) : 0; setLive.clapArm.rotation.z = still ? 0 : a; if (clapHit > 0.4) clapHit = -1; } }
  }
  var cam = new T.Vector3(), wp = new T.Vector3();
  var API = {
    grade: { warm: 0.45, contrast: 1.16, sat: 0.92, grain: 0.035, vig: 0.25, bloom: 0.55 }, focusY: 2.6,
    update: function (dt, t) {
      bnLayout(dt, t); bnTethers(); bnSet(dt, t); zoneLight(dt);
      ctx.camera.getWorldPosition(camLoc); root.worldToLocal(camLoc); aisle.update(camLoc, t); shKits.forEach(function (k) { k.update(camLoc, t); });
      zones.forEach(function (z, zi) { var sh = zShafts[zi], ss = stateOf(z), want = (ss === 'working' || ss === 'asking' ? 0.6 : ss === 'done' ? 0.1 : 0) * mk.std; if (ss === 'working' && !still) want *= 0.8 + 0.2 * Math.sin(t * 2.2 + zi);
        sh.mm.uniforms.uOp.value += (want - sh.mm.uniforms.uOp.value) * Math.min(1, dt * 2); sh.pm.uniforms.uOp.value = sh.mm.uniforms.uOp.value * 1.8; var hc = ss === 'asking' ? 0xffb454 : 0xffd2b0; sh.mm.uniforms.uC.value.setHex(hc); sh.pm.uniforms.uC.value.setHex(hc);
        zShafts[zi].m.visible = zShafts[zi].pool.visible = mk.std > 0.2; });
      zones.forEach(function (z) {
        var s = stateOf(z), c = COL[s] || ICE;
        var base = (s === 'asking') ? c : z.col;   // 2 Dec 2026: blocked never tints the station or the world, only its small badge
        if (z.badge) { z.badge.visible = (s === 'blocked'); }
        z.plinth.material.color.setHex(base);
        z.plinth.material.emissive.setHex(base).multiplyScalar(s === 'working' ? 0.7 : s === 'done' ? 0.4 : s === 'asking' ? 0.5 : 0.08);   // emissive so the bloom lifts the active stations only
        if (z.card && z.card.userData.edgeMat) z.card.userData.edgeMat.opacity = (s === 'working' || s === 'asking') ? 1 : 0.3;
        z.plinth.material.opacity = s === 'done' ? 0.8 : s === 'working' ? (still ? 0.7 : 0.55 + 0.3 * Math.sin(t * 3)) : 0.45;
      });
      var u = still ? 0.5 : (t * 0.08) % 1; packet.position.copy(curve.getPoint(u));
      ctx.camera.getWorldPosition(cam);
      cards.forEach(function (c) { c.getWorldPosition(wp); c.lookAt(cam); });
      if (logo) logo.lookAt(cam);
      if (holo) holo.update(dt, t);
      libT += dt; if (libT > 14) { libT = 0; libTick++; wallT = 9; }
      genT += dt; if (genT > 20) { genT = 0; genPoll(); ppmPoll(); }
      try { kinTick(dt); } catch (e) {}
      try { BIG.tick(dt); } catch (e) {}
      wallT += dt; if (wallT > 1.5) { wallT = 0; try { fillWalls(); } catch (e) { console.warn('UNMADE frames: ' + e.message); } }
      walls.forEach(function (w) { var st = stateOf(w.z); w.items.forEach(function (g) { if (g.userData.tick) g.userData.tick(st, t, still); }); });
      walls.forEach(function (w) { w.g.getWorldPosition(wp); w.g.rotation.y = Math.atan2(cam.x - wp.x, cam.z - wp.z); });
    },
    dispose: function () {
      try { KIN.forEach(function (k) { k.tx.dispose(); }); } catch (e) {}
      try { BIG.dispose(); } catch (e) {}
      holoGone = true; vids.forEach(function (o) { try { vunsub(o.p, o.on); o.pl.material.dispose(); o.pl.geometry.dispose(); o.cm.material.dispose(); o.cm.geometry.dispose(); o.ct.dispose(); } catch (e) {} }); VP.forEach(function (p) { try { p.v.pause(); p.v.removeAttribute('src'); p.v.load(); p.vt.dispose(); } catch (e) {} }); try { scanTex.dispose(); haloTex.dispose(); } catch (e) {} if (holo) { holo.dispose(); holo = null; }
      walls.forEach(function (w) { w.items.forEach(function (g) { g.userData.dispose(); }); }); Object.keys(texCache).forEach(function (k) { texCache[k].dispose(); });
      disposed = true; if (logoTex) logoTex.dispose();
      fibres.forEach(function (f) { ctx.bnFibreDrop(f.core); ctx.bnFibreDrop(f.halo); }); shellMats.forEach(function (m) { ctx.bnShellDrop(m); });
      try { if (refl && refl.getRenderTarget) refl.getRenderTarget().dispose(); if (keyL.shadow && keyL.shadow.map) keyL.shadow.map.dispose(); keyL.dispose && keyL.dispose(); gridH.geometry.dispose(); gridH.material.dispose(); filGeo.dispose(); filMat.dispose(); } catch (e3) {}
      ctx.group.remove(root);
      root.traverse(function (o) { if (o.material && o.material.map && o.material.map !== logoTex && o.material.map.dispose) o.material.map.dispose(); if (o.material && o.material.dispose && mats.indexOf(o.material) < 0) o.material.dispose(); if (o.geometry && geos.indexOf(o.geometry) < 0) o.geometry.dispose(); });
      geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); }); pbrTex.forEach(function (t) { t.dispose(); }); [fillL, rimL2, kickL, hemiL].forEach(function (l) { l.dispose && l.dispose(); });
    }
  };
  /* v1.adplay (Banna, 2 Dec 2026, Tarek: "I want to see it make an ad"): the AD THEATRE. A glass screen over the arrival door plays the six-beat workshop ad being made, one beat per
     making station (Fikra's beats, Maktob's lines, El Generator's shots). A glass Play button under it starts and pauses it (click = the stage's own station click). A cyan marker rides to the
     station that owns the current beat and a thin tether joins it to the screen. Every word is read from unmade.settings.json (ad.*); nothing here generates or spends; frames show as pending. */
  (function () {
    var gone = false, d0 = API.dispose, u0 = API.update;
    var sv = function (id, def) { try { var m = ctx.env.settings, o = m && m.objects && m.objects.filter(function (x) { return x.id === id; })[0]; return o && o.value !== undefined ? o.value : def; } catch (e) { return def; } };
    if (sv('ad.enabled', true) === false) return;
    var SW = 3.6, SH = 2.025, grp = new T.Group(); grp.position.set(0, 3.5, 10.6); root.add(grp);
    var cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720; var c2 = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.minFilter = T.LinearFilter;
    var scr = new T.Mesh(new T.PlaneGeometry(SW, SH), new T.MeshBasicMaterial({ map: tex, toneMapped: false })); grp.add(scr);
    var frame = new T.Mesh(new T.BoxGeometry(SW + 0.16, SH + 0.16, 0.08), new T.MeshPhysicalMaterial({ color: 0x0a1722, metalness: 0.7, roughness: 0.3, clearcoat: 1, emissive: 0x5ee1ff, emissiveIntensity: 0.12 })); frame.position.z = -0.06; grp.add(frame);
    var btn = new T.Group(); btn.position.set(0, -SH / 2 - 0.42, 0.04); grp.add(btn);
    var bm = new T.Mesh(new T.CylinderGeometry(0.26, 0.26, 0.07, 40), new T.MeshPhysicalMaterial({ color: 0x142632, metalness: 0.2, roughness: 0.2, clearcoat: 1, transparent: true, opacity: 0.92, emissive: 0x5ee1ff, emissiveIntensity: 0.5 })); bm.rotation.x = Math.PI / 2; btn.add(bm);
    var tri = new T.Shape(); tri.moveTo(-0.07, -0.11); tri.lineTo(0.12, 0); tri.lineTo(-0.07, 0.11); tri.closePath();
    var icoMat = new T.MeshBasicMaterial({ color: 0xe6f6ff }), play = new T.Mesh(new T.ShapeGeometry(tri), icoMat); play.position.z = 0.045; btn.add(play);
    var pb1 = new T.Mesh(new T.PlaneGeometry(0.07, 0.22), icoMat), pb2 = pb1.clone(); pb1.position.set(-0.06, 0, 0.045); pb2.position.set(0.06, 0, 0.045); pb1.visible = pb2.visible = false; btn.add(pb1); btn.add(pb2);
    var halo = new T.Mesh(new T.TorusGeometry(0.3, 0.012, 8, 48), new T.MeshBasicMaterial({ color: 0x7fe9ff, transparent: true, opacity: 0.8 })); btn.add(halo);
    var hit = new T.Mesh(new T.CircleGeometry(0.5, 24), new T.MeshBasicMaterial({ visible: false })); hit.position.z = 0.06; btn.add(hit);
    [scr, hit, bm, play, frame].forEach(function (m) { ctx.phase(m, [], { title: 'Play the ad', detail: 'The six-beat workshop ad, made step by step. Generated demo, not client work.' }); });
    var mk = new T.Mesh(new T.TorusGeometry(0.62, 0.02, 8, 56), new T.MeshBasicMaterial({ color: 0x7fe9ff, transparent: true, opacity: 0 })); mk.rotation.x = Math.PI / 2; root.add(mk);
    var tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3)); var tl = new T.Line(tg, new T.LineBasicMaterial({ color: 0x7fe9ff, transparent: true, opacity: 0 })); tl.frustumCulled = false; root.add(tl);
    var playing = false, t = 0, beat = -1, done = false, mkPos = new T.Vector3(), tmp = new T.Vector3();
    function B(n) { var p = 'ad.b' + n + '.'; return { shot: sv(p + 'shot', ''), lens: sv(p + 'lens', ''), ar: sv(p + 'ar', ''), en: sv(p + 'en', ''), code: sv(p + 'stage', ''), step: sv(p + 'step', '') }; }
    function zoneOf(code, n) { var z = null; code = ucode(code) || code; zones.forEach(function (q) { if (!z && String(q.t).indexOf(code + ' ') === 0) z = q; }); return z || zones[Math.min(zones.length - 1, Math.round((n - 1) * (zones.length - 1) / 5))]; }
    function wrap(s, x, y, w, lh, rtl) { var ws = String(s).split(' '), line = '', ly = y; ws.forEach(function (q) { var tt = line ? line + ' ' + q : q; if (c2.measureText(tt).width > w && line) { c2.fillText(line, x, ly); line = q; ly += lh; } else line = tt; }); c2.fillText(line, x, ly); return ly; }
    function draw(p) {
      var N = 6, bs = Math.max(2, Number(sv('ad.beatSeconds', 5)) || 5), i = Math.min(N - 1, Math.floor(p)), fr = p - i, b = B(i + 1), W = 1280, H = 720, g;
      c2.clearRect(0, 0, W, H); g = c2.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#05090e'); g.addColorStop(1, '#0f2030'); c2.fillStyle = g; c2.fillRect(0, 0, W, H);
      // the frame area: a warm tungsten bloom against cool window light, moving with the beat's camera move (a push-in): placeholder for the generated frame
      var cx = 640 - 80 + 160 * fr, zoom = 1 + 0.12 * fr; g = c2.createRadialGradient(cx * 0.9, 220, 20, cx * 0.9, 220, 380 * zoom); g.addColorStop(0, 'rgba(255,196,120,0.38)'); g.addColorStop(1, 'rgba(255,196,120,0)'); c2.fillStyle = g; c2.fillRect(0, 0, W, H);
      g = c2.createRadialGradient(1100, 80, 10, 1100, 80, 420); g.addColorStop(0, 'rgba(137,207,240,0.30)'); g.addColorStop(1, 'rgba(137,207,240,0)'); c2.fillStyle = g; c2.fillRect(0, 0, W, H);
      c2.strokeStyle = 'rgba(180,221,255,0.35)'; c2.lineWidth = 2; c2.strokeRect(60, 70, 1160, 360);
      var k = 14; c2.strokeStyle = '#7fe9ff'; c2.lineWidth = 4; [[60, 70, 1, 1], [1220, 70, -1, 1], [60, 430, 1, -1], [1220, 430, -1, -1]].forEach(function (q) { c2.beginPath(); c2.moveTo(q[0], q[1] + q[3] * 34); c2.lineTo(q[0], q[1]); c2.lineTo(q[0] + q[2] * 34, q[1]); c2.stroke(); });
      c2.textBaseline = 'alphabetic'; c2.fillStyle = 'rgba(230,246,255,0.8)'; c2.font = '600 24px Inter, Helvetica, Arial, sans-serif'; c2.textAlign = 'left';
      c2.fillText('SHOT 0' + (i + 1) + ' / 06 · ' + String(b.lens).toUpperCase(), 84, 112);
      c2.font = '700 46px Inter, Helvetica, Arial, sans-serif'; c2.fillStyle = '#f4f7fb'; wrap(b.shot, 84, 380, 760, 54);
      c2.font = '500 22px Inter, Helvetica, Arial, sans-serif'; c2.fillStyle = 'rgba(180,221,255,0.75)'; c2.fillText('FRAME PENDING · generated in Maadi after approval', 84, 414);
      // lines: Arabic right, English under
      c2.direction = 'rtl'; c2.textAlign = 'right'; c2.font = '700 54px "GE SS Two", "Noto Naskh Arabic", "Geeza Pro", Arial, sans-serif'; c2.fillStyle = '#e6f6ff'; c2.fillText(b.ar, 1200, 520); c2.direction = 'ltr';
      c2.textAlign = 'left'; c2.font = '500 30px Inter, Helvetica, Arial, sans-serif'; c2.fillStyle = '#b4ddff'; c2.fillText(b.en, 84, 520);
      // the making: which step and station owns this beat
      c2.fillStyle = 'rgba(94,225,255,0.14)'; c2.fillRect(60, 560, 1160, 70); c2.fillStyle = '#7fe9ff'; c2.font = '700 24px Inter, Helvetica, Arial, sans-serif'; c2.fillText('MAKING · ' + String(b.step).toUpperCase(), 84, 604);
      c2.fillStyle = '#e6f6ff'; c2.font = '500 24px Inter, Helvetica, Arial, sans-serif'; var zz = zoneOf(b.code, i + 1); c2.fillText('station ' + (zz ? zz.t : b.code), 330, 604);
      // progress: six segments
      for (var s = 0; s < N; s++) { c2.fillStyle = s < i ? '#5ee1ff' : 'rgba(180,221,255,0.22)'; c2.fillRect(60 + s * 196, 650, 184, 6); if (s === i) { c2.fillStyle = '#7fe9ff'; c2.fillRect(60 + s * 196, 650, 184 * fr, 6); } }
      c2.fillStyle = 'rgba(180,221,255,0.8)'; c2.font = '500 20px Inter, Helvetica, Arial, sans-serif'; c2.fillText(String(sv('ad.label', '')), 60, 690);
      c2.textAlign = 'right'; c2.fillText(playing ? 'PLAYING' : (done ? 'ENDED · press play' : 'PRESS PLAY'), 1220, 690);
      if (i === N - 1 && fr > 0.55) { var a = Math.min(1, (fr - 0.55) / 0.3); c2.fillStyle = 'rgba(5,9,14,' + (0.82 * a) + ')'; c2.fillRect(0, 0, W, H); c2.globalAlpha = a; c2.textAlign = 'center'; c2.direction = 'rtl'; c2.fillStyle = '#e6f6ff'; c2.font = '700 96px "GE SS Two", "Noto Naskh Arabic", "Geeza Pro", Arial, sans-serif'; c2.fillText(String(sv('ad.tagline.ar', '')), 640, 330); c2.direction = 'ltr'; c2.fillStyle = '#7fe9ff'; c2.font = '600 38px Inter, Helvetica, Arial, sans-serif'; c2.fillText(String(sv('ad.tagline.en', '')), 640, 400); c2.fillStyle = 'rgba(180,221,255,0.8)'; c2.font = '500 22px Inter, Helvetica, Arial, sans-serif'; c2.fillText(String(sv('ad.label', '')), 640, 660); c2.globalAlpha = 1; }
      if (!playing && t === 0) { c2.fillStyle = 'rgba(5,9,14,0.6)'; c2.fillRect(0, 0, W, H); c2.textAlign = 'center'; c2.fillStyle = '#f4f7fb'; c2.font = '700 52px Inter, Helvetica, Arial, sans-serif'; c2.fillText('Watch UNMADE make an ad', 640, 300); c2.direction = 'rtl'; c2.fillStyle = '#e6f6ff'; c2.font = '700 44px "GE SS Two", "Noto Naskh Arabic", "Geeza Pro", Arial, sans-serif'; c2.fillText(String(sv('ad.tagline.ar', '')), 640, 372); c2.direction = 'ltr'; c2.fillStyle = '#b4ddff'; c2.font = '500 24px Inter, Helvetica, Arial, sans-serif'; c2.fillText(String(sv('ad.label', '')), 640, 430); }
      tex.needsUpdate = true; return i;
    }
    function setBeat(i) { beat = i; var zz = zoneOf(B(i + 1).code, i + 1); if (zz) mkPos.copy(zz.p); try { if (typeof bnHap !== 'undefined' && bnHap) bnHap.tap(); } catch (e) {} }
    var shown = -1, drawT = -1;
    API.adToggle = function () {
      if (playing) { playing = false; return; }
      if (done || t >= 6 * Math.max(2, Number(sv('ad.beatSeconds', 5)) || 5) - 0.01) { t = 0; done = false; beat = -1; }
      playing = true; drawT = -1; try { if (typeof bnHap !== 'undefined' && bnHap) bnHap.scene(); } catch (e) {}
    };
    // the camera: Play glides to the screen first; every beat's station is then one click (or the stage walk) away, and the marker and tether show where the beat lives
    API.adShot = function () { API.adToggle(); root.updateMatrixWorld(true); return { pos: root.localToWorld(new T.Vector3(0, 3.0, 15.4)), look: root.localToWorld(new T.Vector3(0, 3.1, 10.6)), fov: 42 }; };
    API.update = function (dt, tt) {
      if (u0) u0.call(API, dt, tt);
      var bs = Math.max(2, Number(sv('ad.beatSeconds', 5)) || 5);
      if (playing) { t += dt; if (t >= bs * 6) { if (sv('ad.loop', false) === true) t = 0; else { t = bs * 6 - 0.001; playing = false; done = true; } } }
      var p = t / bs, i = Math.min(5, Math.floor(p));
      if (i !== beat) { setBeat(i); }
      if (playing || drawT < 0 || Math.abs(p - drawT) > 0.02 || tt % 1 < dt) { draw(Math.min(5.999, p)); drawT = p; }
      var on = playing || (t > 0 && !done), pulse = 0.5 + 0.5 * Math.sin(tt * 3.2);
      mk.material.opacity += ((on ? 0.55 + 0.3 * pulse : 0) - mk.material.opacity) * Math.min(1, dt * 5); tl.material.opacity = mk.material.opacity * 0.7;
      if (beat >= 0) { var zz = zoneOf(B(beat + 1).code, beat + 1); if (zz) { tmp.copy(zz.p); mkPos.lerp(tmp, Math.min(1, dt * 4)); } }
      mk.position.set(mkPos.x, 0.18, mkPos.z); mk.scale.setScalar(1 + 0.06 * pulse);
      var pa = tl.geometry.attributes.position; pa.setXYZ(0, mkPos.x, 0.9, mkPos.z); pa.setXYZ(1, grp.position.x, grp.position.y - SH / 2, grp.position.z); pa.needsUpdate = true;
      play.visible = !playing; pb1.visible = pb2.visible = playing; halo.material.opacity = 0.5 + 0.4 * pulse; btn.scale.setScalar(1 + (playing ? 0 : 0.05 * pulse));
    };
    API.dispose = function () { gone = true; try { root.remove(grp); root.remove(mk); root.remove(tl); [scr, frame, bm, play, pb1, halo, hit, mk, tl].forEach(function (m) { m.geometry.dispose(); m.material.dispose(); }); tex.dispose(); } catch (e) {} if (d0) d0.call(API); };
  })();
  /* v1.cine (Banna, 29 Nov 2026): this world's own camera film and parallax depth, from vendor/lib/cine/cine-rig.js (HamzaCine). Settings: camera.filmEnabled, camera.filmSpeed. */
  (function () {
    var gone = false, d = API.dispose;
    var sv2 = function (id, def) { try { var m = ctx.env.settings, o = m && m.objects && m.objects.filter(function (x) { return x.id === id; })[0]; return o && o.value !== undefined ? o.value : def; } catch (e) { return def; } };
    API.dispose = function () { gone = true; if (d) d.call(API); };
    ctx.need(['cine/cine-rig.js']).then(function () {
      if (gone || !window.HamzaCine) return;
      var z0 = zones[0].p0, zN = zones[zones.length - 1].p0, zm = zones[Math.floor(zones.length / 2)].p0, zs = zones[Math.min(5, zones.length - 1)].p0;
      // one take down the line: the door, a low run along the conveyor, a rise under the gantry, across the gates, to the Audit door and back out. The parallax mote layers are not used here.
      if (sv2('camera.filmEnabled', true) !== false) API.film = window.HamzaCine.film(root, [
        { t: 0,  p: [0, 1.6, 15.5], l: [0, 1.6, 4], fov: 46 },
        { t: 4,  p: [0.2, 0.9, z0.z + 1.6], l: [0, 0.8, z0.z - 4], fov: 52, roll: 0.03, hap: 'tap' },
        { t: 9,  p: [-3.4, 1.4, zs.z + 2.4], l: [0.6, 1.0, zs.z - 2.5], fov: 44, roll: -0.03, hap: 'tap' },
        { t: 14, p: [0, 4.6, zm.z + 4], l: [0, 1.4, zm.z - 5], fov: 50, roll: 0.02, hap: 'pinch' },
        { t: 19, p: [0.6, 1.5, zN.z + 4.2], l: [0, 2.4, -14], fov: 40, roll: 0, hap: 'tap' },
        { t: 25, p: [4, 3.2, 14], l: [0, 1.2, -2], fov: 46, ease: 'settle', hap: 'scene' }], { speed: Number(sv2('camera.filmSpeed', 1)) || 1 });
      /* 30 Nov 2026 (39: "a camera that walks through UNMADE while Hamza talks"): the WALK. One continuous take that glides to each station in order, holds on it
         with a slow push-in, then glides on. The stage plays it with stage_show action walk (start, step, next, prev, pause, resume, stop). Touch does not cancel it;
         stop, pause or leaving the world does. Settings: camera.walkHold (seconds on a station, default 7), camera.walkMove (seconds between stations, default 3). */
      var hold = Math.max(3, Number(sv2('camera.walkHold', 7)) || 7), move = Math.max(1.5, Number(sv2('camera.walkMove', 3)) || 3), wb = [], ws = [], wt = 0;
      wb.push({ t: 0, p: [0, 1.7, 14], l: [0, 1.2, 4], fov: 46 });
      zones.forEach(function (z, i) {
        var p = z.p0, side = p.x < 0 ? 1 : -1, cp = [p.x + side * 2.2, 1.6, p.z + 2.2], lp = [p.x, 1.25, p.z - 0.1], a = wt;
        wt += move; wb.push({ t: wt, p: cp, l: lp, fov: 44, hap: 'tap' });
        var b = wt; wt += hold; wb.push({ t: wt, p: [cp[0] - side * 0.25, cp[1] + 0.08, cp[2] - 0.35], l: lp, fov: 42, ease: 'settle' });
        ws.push({ n: i + 1, title: z.t, a: a, b: b, c: wt, phases: z.s.map(function (k) { return k + 1; }) });
      });
      API.walk = window.HamzaCine.film(root, wb, { speed: 1 }); API.walkStations = ws;
      /* 2 Dec 2026 (39): click any station, the camera glides to it. The stage asks for the shot by step number; the answer is read from the live station position (z.p), so it follows every layout. */
      API.stationShot = function (num) {
        if (num == null || isNaN(num)) return API.adShot ? API.adShot() : null;   // the Play button carries no step number: it starts the ad and glides to the screen
        var z = null; zones.forEach(function (q) { if (q.s.indexOf(num - 1) >= 0) z = q; }); if (!z) return null;
        root.updateMatrixWorld(true);
        var p = z.p, side = z.p0.x < 0 ? 1 : -1;
        return { pos: root.localToWorld(new T.Vector3(p.x + side * 2.2, 1.6, p.z + 2.2)), look: root.localToWorld(new T.Vector3(p.x, 1.25, p.z - 0.1)), fov: 44 };
      };
    }).catch(function (e) { console.warn('unmade cine rig not loaded: ' + e.message); });
  })();
  return API;
  });
});
