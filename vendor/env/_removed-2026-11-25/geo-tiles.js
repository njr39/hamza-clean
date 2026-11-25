/* HAMZA environment: Geo Tiles Globe. WS build, 25 Nov 2026, from Tarek's r/threejs link
   "3D geospatial tiles rendering with atmosphere (Vanilla JS)".
   What is real in this file:
   - a cube-sphere quadtree: 6 root tiles, each splits into 4 as the camera nears (screen-space-style distance rule),
     with horizon culling, a build budget per frame, parent stand-ins while children load (no holes, no overlap),
     skirts that hide cracks, and idle tiles disposed after a delay;
   - procedural terrain tiles (value-noise fBm, ridged mountains, analytic finite-difference normals) built in JS. It uses NO
     network and NO real map data: Google Photorealistic 3D Tiles / Cesium need an API key and are not wired in;
   - a single-scattering atmosphere (Rayleigh + Mie, ray-marched in GLSL) on a shell around the planet, tinted from settings;
   - custom GLSL for the terrain (sun, ocean glint, terminator rim, tile edges that flash when a tile loads).
   Post-processing belongs to the stage; this scene adds none of its own. It does not move the camera.
   Settings: vendor/env/geo-tiles.settings.json via ctx.settings(). */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), R = 2.0, RA = R * 1.13, THICK = RA - R, G = 16, gone = false;
  ctx.group.add(root);
  var planet = new T.Group(); root.add(planet);
  var cfg = { atmosphere: true, atmoColour: "#5ee1ff", atmoStrength: 1.2, sunAngle: 35, tileDetail: 4, showTileEdges: true, spin: 0.05 };
  var sh = {
    uSun: { value: new T.Vector3(1, .2, .4).normalize() }, uCam: { value: new T.Vector3(0, 0, 9) },
    uEdge: { value: 1 }, uCol: { value: new T.Color("#5ee1ff") }, uT: { value: 0 }
  };

  /* ---------- noise ---------- */
  function hash(x, y, z) { var h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
  function vnoise(x, y, z) {
    var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
    var u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10), w = zf * zf * zf * (zf * (zf * 6 - 15) + 10);
    function L(a, b, t) { return a + (b - a) * t; }
    return L(L(L(hash(xi, yi, zi), hash(xi + 1, yi, zi), u), L(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u), v),
             L(L(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u), L(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u), v), w) * 2 - 1;
  }
  function fbm(x, y, z, o) { var a = .5, f = 1, s = 0; for (var i = 0; i < o; i++) { s += a * vnoise(x * f, y * f, z * f); f *= 2.03; a *= .5; } return s; }
  function elev(px, py, pz) { // unit direction -> elevation 0..1 (0 = sea)
    var c = fbm(px * 1.35 + 3.1, py * 1.35 + 1.7, pz * 1.35 + 5.3, 5);
    var e = Math.max(0, c - .03) * 2.2;
    if (e > 0) { var m = 1 - Math.abs(fbm(px * 5.2, py * 5.2, pz * 5.2, 4)); e = e * (.55 + .75 * m * m); }
    return Math.min(1, e);
  }
  var DISP = .085 * R;
  function surf(px, py, pz, out) { var l = Math.sqrt(px * px + py * py + pz * pz); px /= l; py /= l; pz /= l; var e = elev(px, py, pz), r = R + e * DISP; out.set(px * r, py * r, pz * r); return e; }

  /* ---------- tile geometry ---------- */
  var FACES = [[1, 0, 0, 0, 0, -1, 0, 1, 0], [-1, 0, 0, 0, 0, 1, 0, 1, 0], [0, 1, 0, 1, 0, 0, 0, 0, -1], [0, -1, 0, 1, 0, 0, 0, 0, 1], [0, 0, 1, 1, 0, 0, 0, 1, 0], [0, 0, -1, -1, 0, 0, 0, 1, 0]];
  function dirAt(f, s, t, out) { var F = FACES[f]; out.set(F[0] + s * F[3] + t * F[6], F[1] + s * F[4] + t * F[7], F[2] + s * F[5] + t * F[8]).normalize(); return out; }
  function tileRange(d, i, j) { var n = 1 << d, w = 2 / n; return { s0: -1 + i * w, t0: -1 + j * w, w: w }; }
  function keyOf(f, d, i, j) { return f + "/" + d + "/" + i + "/" + j; }

  function buildTile(f, d, i, j) {
    var rg = tileRange(d, i, j), N = G + 1, tot = N * N, perim = [];
    var pos = new Float32Array((tot + G * 4) * 3), nor = new Float32Array((tot + G * 4) * 3), uv = new Float32Array((tot + G * 4) * 2);
    var hh = new Float32Array(tot + G * 4), sk = new Float32Array(tot + G * 4);
    var p = new T.Vector3(), q = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), dv = new T.Vector3(), t1 = new T.Vector3(), t2 = new T.Vector3(), n = new T.Vector3(), up = new T.Vector3(0, 1, 0);
    var eps = Math.min(.002, rg.w / G * .35);
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var k = y * N + x, s = rg.s0 + rg.w * x / G, t = rg.t0 + rg.w * y / G;
      dirAt(f, s, t, dv); var e = surf(dv.x, dv.y, dv.z, p);
      t1.crossVectors(dv, Math.abs(dv.y) > .95 ? new T.Vector3(1, 0, 0) : up).normalize(); t2.crossVectors(dv, t1).normalize();
      surf(dv.x + t1.x * eps, dv.y + t1.y * eps, dv.z + t1.z * eps, a); surf(dv.x + t2.x * eps, dv.y + t2.y * eps, dv.z + t2.z * eps, b);
      a.sub(p); b.sub(p); n.crossVectors(a, b).normalize(); if (n.dot(dv) < 0) n.negate();
      pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z; nor[k * 3] = n.x; nor[k * 3 + 1] = n.y; nor[k * 3 + 2] = n.z;
      uv[k * 2] = x / G; uv[k * 2 + 1] = y / G; hh[k] = e;
    }
    var idx = [];
    for (var y2 = 0; y2 < G; y2++) for (var x2 = 0; x2 < G; x2++) { var k0 = y2 * N + x2; idx.push(k0, k0 + 1, k0 + N, k0 + 1, k0 + N + 1, k0 + N); }
    for (var x3 = 0; x3 < G; x3++) perim.push(x3);
    for (var y3 = 0; y3 < G; y3++) perim.push(y3 * N + G);
    for (var x4 = G; x4 > 0; x4--) perim.push(G * N + x4);
    for (var y4 = G; y4 > 0; y4--) perim.push(y4 * N);
    var drop = rg.w * R * .09, base = tot;
    perim.forEach(function (src, m) {
      var vi = base + m, px = pos[src * 3], py = pos[src * 3 + 1], pz = pos[src * 3 + 2], l = Math.sqrt(px * px + py * py + pz * pz), sc = (l - drop) / l;
      pos[vi * 3] = px * sc; pos[vi * 3 + 1] = py * sc; pos[vi * 3 + 2] = pz * sc;
      nor[vi * 3] = nor[src * 3]; nor[vi * 3 + 1] = nor[src * 3 + 1]; nor[vi * 3 + 2] = nor[src * 3 + 2];
      uv[vi * 2] = uv[src * 2]; uv[vi * 2 + 1] = uv[src * 2 + 1]; hh[vi] = hh[src]; sk[vi] = 1;
    });
    for (var m2 = 0; m2 < perim.length; m2++) { var s0 = perim[m2], s1 = perim[(m2 + 1) % perim.length], v0 = base + m2, v1 = base + (m2 + 1) % perim.length; idx.push(s0, s1, v0, s1, v1, v0); }
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 3));
    g.setAttribute("uv", new T.BufferAttribute(uv, 2)); g.setAttribute("aH", new T.BufferAttribute(hh, 1)); g.setAttribute("aSk", new T.BufferAttribute(sk, 1));
    g.setIndex(idx);
    var mid = dirAt(f, rg.s0 + rg.w / 2, rg.t0 + rg.w / 2, new T.Vector3());
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 0, 0), R * 1.2);
    var mat = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uSun: sh.uSun, uCam: sh.uCam, uEdge: sh.uEdge, uCol: sh.uCol, uT: sh.uT, uFade: { value: 0 }, uD: { value: d } },
      vertexShader: TERRAIN_VS, fragmentShader: TERRAIN_FS });
    var mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.userData.noPick = true; mesh.visible = false;
    return { mesh: mesh, f: f, d: d, i: i, j: j, key: keyOf(f, d, i, j), mid: mid, size: rg.w * R * 1.0, used: 0, born: 0 };
  }

  var TERRAIN_VS = [
    "attribute float aH;attribute float aSk;varying vec3 vN;varying vec3 vP;varying float vH;varying vec2 vUv;varying float vSk;",
    "void main(){vN=normal;vP=position;vH=aH;vUv=uv;vSk=aSk;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"].join("");
  var TERRAIN_FS = [
    "uniform vec3 uSun;uniform vec3 uCam;uniform float uEdge;uniform vec3 uCol;uniform float uT;uniform float uFade;uniform float uD;",
    "varying vec3 vN;varying vec3 vP;varying float vH;varying vec2 vUv;varying float vSk;",
    "void main(){",
    " vec3 n=normalize(vN);vec3 pd=normalize(vP);vec3 v=normalize(uCam-vP);",
    " float sea=1.-step(.001,vH);",
    " float lat=abs(pd.y);",
    " vec3 deep=vec3(.03,.10,.26),shallow=vec3(.09,.30,.55);",
    " vec3 oc=mix(shallow,deep,.65+.35*sin(vP.x*3.+vP.z*2.));",
    " vec3 lo=vec3(.20,.27,.34),hi=vec3(.62,.74,.84),sn=vec3(.90,.96,1.);",
    " vec3 land=mix(lo,hi,smoothstep(.05,.7,vH));",
    " float ice=smoothstep(.80,.93,lat+vH*.12);land=mix(land,sn,ice);",
    " vec3 alb=mix(land,oc,sea);alb=mix(alb,sn,ice*sea*.9);",
    " float ndl=dot(n,uSun);float dif=max(ndl,0.);float wrap=smoothstep(-.18,.25,ndl);",
    " vec3 h=normalize(uSun+v);float spec=pow(max(dot(n,h),0.),90.)*sea*(1.-ice)*step(0.,ndl);",
    " vec3 col=alb*(.05+1.15*dif*wrap)+vec3(.55,.8,1.)*spec*.9;",
    " float rim=pow(1.-max(dot(n,v),0.),3.);col+=uCol*rim*(.10+.55*max(ndl+.15,0.))*.55;",
    " float term=exp(-pow(ndl*5.,2.));col+=vec3(.12,.3,.6)*term*.35;",
    " col*=mix(.55,1.,uFade);",
    " float e=min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y));",
    " float ln=(1.-smoothstep(0.,.018,e))*(1.-vSk)*uEdge;",
    " col+=uCol*ln*(.18+.9*(1.-uFade));",
    " col*=1.-vSk*.65;",
    " col=1.-exp(-col*1.25);",
    " gl_FragColor=vec4(col,1.);}"].join("\n");

  /* ---------- atmosphere ---------- */
  var atmoU = { uCam: { value: new T.Vector3(0, 0, 9) }, uSun: { value: new T.Vector3(1, .2, .4).normalize() }, uCol: { value: new T.Color("#5ee1ff") }, uR: { value: R }, uRa: { value: RA }, uK: { value: 1.2 } };
  var atmo = new T.Mesh(new T.SphereGeometry(RA, 96, 64), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.FrontSide, uniforms: atmoU,
    vertexShader: "varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: [
      "uniform vec3 uCam;uniform vec3 uSun;uniform vec3 uCol;uniform float uR;uniform float uRa;uniform float uK;varying vec3 vP;",
      "vec2 rs(vec3 ro,vec3 rd,float r){float b=dot(ro,rd);float c=dot(ro,ro)-r*r;float h=b*b-c;if(h<0.)return vec2(-1.);h=sqrt(h);return vec2(-b-h,-b+h);}",
      "void main(){",
      " vec3 ro=uCam;vec3 rd=normalize(vP-uCam);float th=uRa-uR;",
      " vec2 a=rs(ro,rd,uRa);float t0=max(a.x,0.);float t1=a.y;",
      " vec2 g=rs(ro,rd,uR);if(g.x>0.)t1=min(t1,g.x);",
      " if(t1<=t0)discard;",
      " const int N=14;float dt=(t1-t0)/float(N);float dU=dt/th;",
      " vec3 bR=vec3(.75,1.7,4.1)*mix(vec3(1.),uCol*1.6,.25);vec3 bM=vec3(.9);",
      " float mu=dot(rd,uSun);float pR=.0597*(1.+mu*mu);float gg=.76;float pM=.0796*(1.-gg*gg)/pow(1.+gg*gg-2.*gg*mu,1.5);",
      " vec3 sum=vec3(0.);float od=0.;",
      " for(int i=0;i<N;i++){",
      "  vec3 p=ro+rd*(t0+(float(i)+.5)*dt);float h=(length(p)-uR)/th;float dens=exp(-max(h,0.)*5.);od+=dens*dU;",
      "  if(rs(p,uSun,uR).x>0.)continue;",
      "  float sl=rs(p,uSun,uRa).y;float sd=0.;",
      "  for(int j=0;j<3;j++){vec3 q=p+uSun*sl*((float(j)+.5)/3.);float hq=(length(q)-uR)/th;sd+=exp(-max(hq,0.)*5.)*(sl/3.)/th;}",
      "  vec3 T=exp(-(bR*(od+sd)+bM*.4*(od+sd)));",
      "  sum+=T*dens*dU*(bR*pR+bM*.4*pM);",
      " }",
      " vec3 c=sum*uK*7.;c=1.-exp(-c);",
      " gl_FragColor=vec4(c,1.);}"].join("\n") }));
  atmo.userData.noPick = true; atmo.renderOrder = 2; root.add(atmo);

  /* ---------- LOD ---------- */
  var tiles = {}, queue = [], shown = [], upd = 99, Z = new T.Vector3(), camP = new T.Vector3(), camDir = new T.Vector3(), tmp = new T.Vector3(), nowT = 0, stats = { tiles: 0, depth: 0, alt: 0 };
  function wantSplit(tn) {
    if (tn.d >= cfg.tileDetail) return false;
    tmp.copy(tn.mid).multiplyScalar(R); return tmp.distanceTo(camP) < tn.size * 2.6;
  }
  function culled(tn) {
    var cd = camP.length(), cosH = R / Math.max(cd, R * 1.001), ang = Math.acos(Math.max(-1, Math.min(1, tn.mid.dot(camDir)))), lim = Math.acos(cosH) + tn.size / R * .9;
    return ang > lim;
  }
  function node(f, d, i, j) {
    var k = keyOf(f, d, i, j), tn = tiles[k];
    if (!tn) { var rg = tileRange(d, i, j); tn = tiles[k] = { key: k, f: f, d: d, i: i, j: j, built: null, mid: dirAt(f, rg.s0 + rg.w / 2, rg.t0 + rg.w / 2, new T.Vector3()), size: rg.w * R * 1.0, used: 0 }; }
    return tn;
  }
  var want = [];
  function resolve(tn) { // returns list of built tiles to show, or null when this subtree can't draw yet
    tn.used = nowT;
    if (culled(tn)) return [];
    if (!wantSplit(tn)) { if (tn.built) return [tn]; if (want.indexOf(tn) < 0) want.push(tn); return null; }
    var out = [], ok = true;
    for (var c = 0; c < 4; c++) {
      var ch = node(tn.f, tn.d + 1, tn.i * 2 + (c & 1), tn.j * 2 + (c >> 1)), r = resolve(ch);
      if (r === null) ok = false; else if (ok) out = out.concat(r);
    }
    if (ok) return out;
    if (tn.built) return [tn];
    if (want.indexOf(tn) < 0) want.push(tn);
    return null;
  }
  function lodUpdate() {
    camDir.copy(camP).normalize(); want.length = 0; var vis = [];
    for (var f = 0; f < 6; f++) { var r = resolve(node(f, 0, 0, 0)); if (r === null) { /* root not built yet: draw what exists */ } else vis = vis.concat(r); }
    shown.forEach(function (m) { m.visible = false; });
    // a root that is not built yet blocks its subtree; ensure roots are always built first
    vis.forEach(function (tn) { tn.built.mesh.visible = true; });
    shown = vis.map(function (tn) { return tn.built.mesh; });
    want.sort(function (a, b) { return a.d - b.d; }); queue = want.slice();
    var maxD = 0; vis.forEach(function (tn) { if (tn.d > maxD) maxD = tn.d; });
    stats.tiles = vis.length; stats.depth = maxD;
  }
  function build(tn) { var b = buildTile(tn.f, tn.d, tn.i, tn.j); b.born = nowT; planet.add(b.mesh); tn.built = b; }
  function sweep() {
    for (var k in tiles) { var tn = tiles[k]; if (tn.built && tn.d > 1 && nowT - tn.used > 5 && !tn.built.mesh.visible) { planet.remove(tn.built.mesh); tn.built.mesh.geometry.dispose(); tn.built.mesh.material.dispose(); tn.built = null; } }
  }
  // roots are built at once so the globe is never empty
  for (var rf = 0; rf < 6; rf++) { var rn = node(rf, 0, 0, 0); build(rn); }

  /* ---------- info card ---------- */
  var card = null, lastTxt = "";
  try { card = ctx.card("GEO TILES", "Procedural terrain, no network", { kicker: "SCENE", w: 1.9, h: 1.0 }); card.position.set(0, 3.15, 0); card.userData.noPick = false; root.add(card); } catch (e) { card = null; }
  var WORD = { done: "DONE", working: "WORKING", asking: "NEEDS TAREK", stopped: "STOPPED", next: "NEXT" };
  function cardText() {
    var n = 1, st = "next"; try { for (var s = 1; s <= 4; s++) { var x = ctx.stepState(s); n = s; st = x; if (x !== "done") break; } } catch (e) {}
    return { t: "Tiles " + stats.tiles + "  Depth " + stats.depth + "/" + cfg.tileDetail, d: "Altitude " + stats.alt.toFixed(2) + " R. Procedural terrain, generated, not a real map.", k: "STEP " + n + "  " + (WORD[st] || "NEXT") };
  }

  /* ---------- settings ---------- */
  function applyCfg() {
    try { sh.uCol.value.set(cfg.atmoColour); atmoU.uCol.value.set(cfg.atmoColour); } catch (e) {}
    atmoU.uK.value = +cfg.atmoStrength; atmo.visible = !!cfg.atmosphere; sh.uEdge.value = cfg.showTileEdges ? 1 : 0;
    cfg.tileDetail = Math.max(1, Math.min(5, Math.round(+cfg.tileDetail || 4)));
    var a = (+cfg.sunAngle || 0) * Math.PI / 180; sunRoot.set(Math.cos(a), .22, Math.sin(a)).normalize(); atmoU.uSun.value.copy(sunRoot);
  }
  var sunRoot = new T.Vector3(1, .22, 0);
  try { if (ctx.settings) ctx.settings().then(function (c) { if (gone) return; for (var k in cfg) if (c && c[k] !== undefined) cfg[k] = c[k]; applyCfg(); upd = 99; }); } catch (e) {}
  applyCfg();

  var yAxis = new T.Vector3(0, 1, 0), cardT = 0;
  return {
    update: function (dt, t) {
      nowT = t; upd += dt; cardT += dt;
      planet.rotation.y += dt * (+cfg.spin || 0); planet.updateMatrixWorld(true); root.updateMatrixWorld(true);
      var cw = ctx.camera.position;
      camP.copy(cw); planet.worldToLocal(camP);
      atmoU.uCam.value.copy(cw); root.worldToLocal(atmoU.uCam.value);
      sh.uCam.value.copy(camP); sh.uSun.value.copy(sunRoot).applyAxisAngle(yAxis, -planet.rotation.y); sh.uT.value = t;
      stats.alt = Math.max(0, camP.length() / R - 1);
      if (upd > .25) { upd = 0; lodUpdate(); }
      var budget = 2; while (queue.length && budget--) { var tn = queue.shift(); if (!tn.built) { build(tn); upd = 99; } }
      for (var kk in tiles) { var b = tiles[kk].built; if (b && b.mesh.material.uniforms.uFade.value < 1) b.mesh.material.uniforms.uFade.value = Math.min(1, (t - b.born) / .9); }
      if (Math.floor(t) !== Math.floor(t - dt) && Math.floor(t) % 6 === 0) sweep();
      if (card) { card.lookAt(cw); if (cardT > 1) { cardT = 0; var c = cardText(), key = c.t + c.d + c.k; if (key !== lastTxt) { lastTxt = key; try { card.userData.repaint(c.t, c.d, { kicker: c.k, w: 1.9, h: 1.0 }); } catch (e) {} } } }
    },
    dispose: function () {
      gone = true; ctx.group.remove(root);
      for (var k in tiles) { var b = tiles[k].built; if (b) { b.mesh.geometry.dispose(); b.mesh.material.dispose(); } }
      atmo.geometry.dispose(); atmo.material.dispose();
      if (card) { card.geometry.dispose(); if (card.material.map) card.material.map.dispose(); card.material.dispose(); }
    }
  };
});
