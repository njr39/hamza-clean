/* PITCH STUDIO environment (25 Nov 2026, Banna with Wasla). Built from Tarek's lab page HAMZA-Spatial-Pitch-Studio-V1.html (deliverables/_inbox).
   Kept from the lab: the HAMZA Core (stage core shader inside a glass lens), six glass nodes on elastic tethers (home spring + neighbour springs, fixed 1/120 s steps,
   same constants), the stage's glass shell and luminous fibre (ctx.bnShell, ctx.bnFibre), name plates, the open/close spread, the hand hooks and the mirrored camera backdrop hook.
   Not carried over: the page's own renderer, captions, widget studio, towers and sound: the stage owns those. The lab's gold glow is replaced by cobalt (palette gate).
   Added: custom GLSL (pitch table, dust), an authored GSAP camera film (CustomEase), the stage's bloom + grain + bokeh pass driven through api.grade, and
   every text, colour and value read from vendor/env/pitch-studio.settings.json (no copy is hard-coded; DEFAULTS below is only the fallback if the file cannot be read).
   Hooks for the hand layer: window.__pitchStudio = { grab(i, worldPoint), drag(i, worldPoint), release(i), open(0..1), attachCamera(videoEl), detachCamera(), nodes }.
   The stage does not hand hand points to scenes yet, so gloves and webcam are hooks, not wired (see the receipt). */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(); ctx.group.add(root);
  var geos = [], mats = [], texs = [], shells = [], fibres = [], disposed = false, tl = null;
  function own(x) { if (x.isMaterial) mats.push(x); else if (x.isTexture) texs.push(x); else geos.push(x); return x; }
  var REDUCED = false; try { REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e0) {}
  var V = function (x, y, z) { return new T.Vector3(x || 0, y || 0, z || 0); };
  function cl(x, a, b) { return Math.max(a, Math.min(b, x)); } function lerp(a, b, t) { return a + (b - a) * t; }
  var TAU = Math.PI * 2, AMBER = 0xffb454, RED = 0xff7d86, ICE = 0xb4ddff;

  /* ---------- settings: vendor/env/pitch-studio.settings.json ---------- */
  var DEFAULTS = { 'headline.title': 'Pitch Studio', 'color.core': '#4A7FC0', 'color.node': '#7DB4FF', 'color.rim': '#7FE9FF', 'color.floor': '#3A6FB0',
    'shader.coreScale': 1, 'shader.nodeScale': 0.9, 'shader.coreDrift': 0.22, 'shader.coreAtmosphere': 0.72, 'shader.floorPulse': 0.35, 'shader.dust': 360,
    'post.bloom': 0.5, 'post.grain': 0.03, 'physics.spread': 0.5, 'physics.stiffness': 40, 'physics.neighbour': 16, 'physics.spin': 0.1,
    'camera.filmSeconds': 16, 'camera.filmEnabled': true, 'camera.backdrop': true, 'floor.visible': true };
  var SET = {};
  function sv(id, d) { return SET[id] != null ? SET[id] : (DEFAULTS[id] != null ? DEFAULTS[id] : d); }
  function loadSettings() {
    return fetch('vendor/env/pitch-studio.settings.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      (j.objects || []).forEach(function (o) { var v = o.value != null ? o.value : o.default; if (v != null) SET[o.id] = o.type === 'number' ? Number(v) : v; }); })
      .catch(function (e) { console.warn('Pitch Studio: settings file not read, using the fallback values (' + e.message + ')'); });
  }
  function hex(s, d) { var c = new T.Color(); try { c.set(s || d); } catch (e) { c.set(d); } return c; }

  var api = { dispose: function () {} };
  return loadSettings().then(function () { if (disposed) return api; build(); return api; });

  function build() {
    var NAMES = [], N = 6;
    for (var q = 1; q <= N; q++) NAMES.push({ name: String(sv('node' + q + '.name', 'Node ' + q)), detail: String(sv('node' + q + '.detail', '')) });
    var COL_CORE = hex(sv('color.core'), '#4A7FC0'), COL_NODE = hex(sv('color.node'), '#7DB4FF'), COL_RIM = hex(sv('color.rim'), '#7FE9FF'), COL_FLOOR = hex(sv('color.floor'), '#3A6FB0');
    var NODE_CSS = '#' + COL_NODE.getHexString();
    var U = sv('shader.nodeScale', 0.9), CS = sv('shader.coreScale', 1);

    /* ---------- light: real lights on the Core and nodes (the stage env map does the image-based part) ---------- */
    var key = new T.PointLight(COL_RIM.getHex(), 2.4, 30); key.position.set(0, 3.2, 5.5);
    var rim = new T.DirectionalLight(0x4cc9f0, 1.4); rim.position.set(-6, 5, -4);
    var hemi = new T.HemisphereLight(0x142632, 0x050505, 0.5);
    [key, rim, hemi].forEach(function (l) { root.add(l); });

    /* ---------- the assembly: Core + nodes turn together ---------- */
    var asm = new T.Group(); root.add(asm); asm.position.y = 0.2;
    function glowSprite(color, size, op) {
      var c = document.createElement('canvas'); c.width = c.height = 128; var g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      var m = own(new T.SpriteMaterial({ map: own(new T.CanvasTexture(c)), color: color, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false }));
      var s = new T.Sprite(m); s.scale.set(size, size, 1); return s; }
    function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function plate(name, code, css) {   // the stage's name plate: frosted obsidian pill, hue dot, Vonca name, mono code
      var c = document.createElement('canvas'); c.width = 512; c.height = 160; var g = c.getContext('2d');
      g.font = '500 56px Vonca,GE,sans-serif'; var nw = g.measureText(name).width; g.font = "28px 'JetBrains Mono',ui-monospace,monospace"; var cw = g.measureText(code).width;
      var px = 6, py = 34, ph = 92, pw = Math.min(500, 52 + nw + 18 + cw + 22 - px);
      g.fillStyle = 'rgba(8,12,22,.58)'; rr(g, px, py, pw, ph, ph / 2); g.fill();
      var sg = g.createLinearGradient(0, py, 0, py + ph); sg.addColorStop(0, 'rgba(255,255,255,.34)'); sg.addColorStop(0.12, 'rgba(255,255,255,.06)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      g.save(); rr(g, px + 0.5, py + 0.5, pw - 1, ph - 1, (ph - 1) / 2); g.lineWidth = 1; g.strokeStyle = sg; g.stroke(); g.restore();
      g.shadowColor = 'rgba(5,9,14,.95)'; g.shadowBlur = 10; g.shadowOffsetY = 2;
      g.fillStyle = css; g.beginPath(); g.arc(30, 80, 9, 0, 7); g.fill();
      g.fillStyle = '#e2f1ff'; g.font = '500 56px Vonca,GE,sans-serif'; g.textBaseline = 'middle'; g.fillText(name, 52, 80);
      g.fillStyle = css; g.font = "28px 'JetBrains Mono',ui-monospace,monospace"; g.fillText(code, Math.min(440, 52 + nw + 18), 84);
      var t = own(new T.CanvasTexture(c)); t.minFilter = T.LinearFilter;
      var s = new T.Sprite(own(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false }))); s.scale.set(2.9, 0.9, 1); return s; }

    /* ---------- the Core: the stage's core shader (surface drift, caustics, fresnel) inside a transmission glass lens ---------- */
    var coreMat = own(new T.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uColor: { value: COL_CORE.clone() }, uHot: { value: 0 },
        uAtmosphereStrength: { value: sv('shader.coreAtmosphere', 0.72) }, uSurfaceDriftSpeed: { value: sv('shader.coreDrift', 0.22) }, uRingOpacity: { value: 0.42 }, uHaloScale: { value: 1.32 } },
      vertexShader: 'varying vec3 vN;varying vec3 vV;varying vec3 vP;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vP=position;gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform float uTime,uHot,uAtmosphereStrength,uSurfaceDriftSpeed,uRingOpacity,uHaloScale;uniform vec3 uColor;varying vec3 vN;varying vec3 vV;varying vec3 vP;' +
        'float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}' +
        'float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}' +
        'void main(){float nv=clamp(dot(vN,vV),0.,1.);float fr=pow(1.-nv,2.6/max(.1,uHaloScale));vec3 q=vP*1.7;' +
        'float w=n(q+vec3(0.,uTime*uSurfaceDriftSpeed,0.)+n(q*1.9-uTime*uSurfaceDriftSpeed*.67)*1.6);float caust=pow(smoothstep(.45,.95,w),2.);' +
        'vec3 deep=uColor*.18;vec3 lit=mix(uColor,vec3(.71,.87,1.),uHot);' +   // hot = ice, never warm (palette gate)
        'vec3 c=deep+lit*(.25+caust*1.1)*(.55+nv*.6)+vec3(.85,.95,1.)*fr*uAtmosphereStrength*1.6+uColor*fr*uRingOpacity*.22;gl_FragColor=vec4(c,1.);}' }));
    var core = new T.Group(); core.scale.setScalar(CS * 1.1); asm.add(core);
    core.add(new T.Mesh(own(new T.SphereGeometry(1.0, 96, 96)), coreMat));
    var lensMat = own(new T.MeshPhysicalMaterial({ color: 0xeaf4ff, metalness: 0, roughness: 0.04, transmission: 0.96, ior: 1.35, transparent: true, opacity: 0.34, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.8 }));
    core.add(new T.Mesh(own(new T.SphereGeometry(1.42, 96, 96)), lensMat));
    var coreGlow = glowSprite(COL_CORE.getHex(), 5.2, 0.26); core.add(coreGlow);

    /* ---------- the stage's glass shell around the Core, and six glass nodes ---------- */
    [true, false].forEach(function (front) { var m = ctx.bnShell(front); shells.push(m); m.uniforms.uRim.value.copy(COL_RIM); m.uniforms.uBody.value.copy(COL_CORE).multiplyScalar(0.8);
      var s = new T.Mesh(own(new T.SphereGeometry(1.95 * CS, 64, 40)), m); s.userData.noPick = true; asm.add(s); });
    var wires = new T.Group(); asm.add(wires);
    var nodes = [];
    function reach(sp) { return lerp(2.5, 3.9, sp); }
    var heartMats = [];
    function heartMat(hue) {
      var m = own(new T.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uColor: { value: new T.Color(hue) }, uGain: { value: 0.8 }, uPhase: { value: Math.random() * 6.28 } },
        vertexShader: 'varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
        fragmentShader: 'uniform vec3 uColor;uniform float uGain,uTime,uPhase;varying vec3 vN;varying vec3 vV;void main(){float nv=clamp(dot(normalize(vN),normalize(vV)),0.,1.);float hot=nv*nv*nv;' +
          'vec3 c=uColor*(.5+1.1*nv)+mix(uColor,vec3(1.),.6)*hot*.7;c*=uGain*(.94+.06*sin(uTime*2.+uPhase));gl_FragColor=vec4(c,1.);}' }));
      heartMats.push(m); return m; }
    NAMES.forEach(function (nm, i) {
      var a = i / N * TAU + 0.4, dir = V(Math.cos(a), Math.sin(a) * 0.8, (i % 2 ? -0.38 : 0.38)).normalize(), tier = i % 2 ? 1.07 : 0.94, g = new T.Group(); g.scale.setScalar(U * 1.35); asm.add(g);
      var bm = own(new T.MeshPhysicalMaterial({ color: COL_NODE.clone().lerp(new T.Color(0xffffff), 0.3), metalness: 0.1, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.1, transmission: 0.7, transparent: true, opacity: 0.92, emissive: COL_NODE.clone(), emissiveIntensity: 0.5, envMapIntensity: 0.7 }));
      var body = new T.Mesh(own(new T.SphereGeometry(0.36, 32, 24), bm), bm); g.add(body);
      body.add(new T.Mesh(own(new T.SphereGeometry(0.19, 24, 16)), heartMat(COL_NODE.getHex())));
      var ns = []; [true, false].forEach(function (front) { var m = ctx.bnShell(front); shells.push(m); m.uniforms.uRim.value.copy(COL_NODE); m.uniforms.uBody.value.copy(COL_NODE).multiplyScalar(0.55); var sh = new T.Mesh(own(new T.SphereGeometry(0.62, 32, 24)), m); sh.userData.noPick = true; g.add(sh); });
      var cr = new T.Mesh(own(new T.RingGeometry(0.84, 0.852, 72)), own(new T.MeshBasicMaterial({ color: ICE, transparent: true, opacity: 0.38, side: T.DoubleSide, depthWrite: false })));
      cr.rotation.set(1.2 + i * 0.11, 0.25, 0.3); cr.userData.noPick = true; g.add(cr);
      var mn = new T.Mesh(own(new T.SphereGeometry(0.055, 12, 10)), own(new T.MeshBasicMaterial({ color: 0xe6f6ff }))); cr.add(mn); mn.position.set(0.84, 0, 0);
      var glow = glowSprite(COL_NODE.getHex(), 1.6, 0.22); glow.userData.noPick = true; g.add(glow);
      var built = dir.clone().multiplyScalar(reach(0.5) * tier), curve = new T.CubicBezierCurve3(V(), built.clone().multiplyScalar(0.3).add(V(0, -0.35, 0)), built.clone().multiplyScalar(0.7).add(V(0, -0.35, 0)), built.clone());
      var wire = ctx.bnFibre(curve, 0.045, COL_NODE.getHex()); ctx.bnFibreState(wire.material, 'idle', COL_NODE.getHex()); wire.frustumCulled = false; wire.userData.noPick = true; wires.add(wire); fibres.push(wire);
      var lab = plate(nm.name, '0' + (i + 1), NODE_CSS); lab.position.set(0, 1.15, 0); lab.userData.noPick = true; g.add(lab);
      if (ctx.phase) body.traverse(function (o) { if (o.isMesh) ctx.phase(o, [i + 1], { title: nm.name, detail: nm.detail }); });   // tap a node: the stage opens that workflow step
      nodes.push({ name: nm.name, dir: dir, tier: tier, g: g, cr: cr, glow: glow, wire: wire, built: built, p: V(), v: V(), f: V(), home: V(), target: null, held: false, heat: 0, st: '' });
    });

    /* ---------- elastic field: home spring on the tether + softer neighbour springs, fixed 1/120 s steps (same shape as the lab) ---------- */
    var K_HOME = sv('physics.stiffness', 40), K_NEAR = sv('physics.neighbour', 16), K_DRAG = 260, C_HOME = 2 * (REDUCED ? 1 : 0.7) * Math.sqrt(K_HOME), C_DRAG = 2 * Math.sqrt(K_DRAG), MAXD = 1.6, acc = 0, F = V();
    var S = { spread: sv('physics.spread', 0.5), spreadA: sv('physics.spread', 0.5), spin: 0, yaw: 0.3, pitch: 0.18 };
    function setHomes(sp) { var R = reach(sp); nodes.forEach(function (n) { n.home.copy(n.dir).multiplyScalar(R * n.tier); }); }
    function simStep(h) { var i, n, m, L = nodes.length;
      for (i = 0; i < L; i++) { n = nodes[i]; n.f.copy(n.home).sub(n.p).multiplyScalar(K_HOME).addScaledVector(n.v, -C_HOME);
        if (n.target) n.f.addScaledVector(F.copy(n.target).sub(n.p), K_DRAG).addScaledVector(n.v, -C_DRAG); }
      for (i = 0; i < L; i++) { n = nodes[i]; m = nodes[(i + 1) % L]; F.copy(m.p).sub(n.p).sub(m.home).add(n.home).multiplyScalar(K_NEAR); n.f.add(F); m.f.sub(F); }
      for (i = 0; i < L; i++) { n = nodes[i]; n.v.addScaledVector(n.f, h); n.p.addScaledVector(n.v, h);
        if (n.p.distanceTo(n.home) > MAXD && !n.target) { n.p.copy(n.home).add(F.copy(n.p).sub(n.home).setLength(MAXD)); } } }
    setHomes(S.spread); nodes.forEach(function (n) { n.p.copy(n.home); });

    /* ---------- custom GLSL 1: the pitch table, a radial grid with a travelling pulse ring and a soft edge fall-off ---------- */
    var floorMat = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      uniforms: { uTime: { value: 0 }, uColor: { value: COL_FLOOR.clone() }, uRim: { value: COL_RIM.clone() }, uSpeed: { value: sv('shader.floorPulse', 0.35) }, uGain: { value: 1 } },
      vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float uTime,uSpeed,uGain;uniform vec3 uColor,uRim;varying vec2 vP;' +
        'void main(){float r=length(vP);float ang=atan(vP.y,vP.x);float rings=smoothstep(.035,.0,abs(fract(r*1.15)-.5)-.46);' +
        'float spokes=smoothstep(.03,.0,abs(fract(ang*12./6.2831853)-.5)-.485)*smoothstep(.5,2.5,r);' +
        'float pr=fract(uTime*uSpeed);float pulse=exp(-pow((r-pr*4.4)*2.2,2.))*(1.-pr);' +
        'float fall=smoothstep(4.4,1.2,r)*smoothstep(.4,1.1,r);vec3 c=uColor*(rings*.55+spokes*.35)+uRim*pulse*1.1;' +
        'float a=(rings*.5+spokes*.28+pulse*.7)*fall*uGain;gl_FragColor=vec4(c*uGain,clamp(a,0.,1.));}' }));
    var floor = new T.Mesh(own(new T.CircleGeometry(4.4, 96)), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.25; floor.userData.noPick = true; floor.visible = sv('floor.visible', true) !== false; root.add(floor);

    /* ---------- custom GLSL 2: dust, twinkling points that rise slowly around the object ---------- */
    var ND = Math.round(cl(sv('shader.dust', 360), 0, 1200)), dust = null;
    if (ND) { var dg = own(new T.BufferGeometry()), pa = new Float32Array(ND * 3), ph = new Float32Array(ND), sd = 5;
      function rnd() { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }
      for (var d = 0; d < ND; d++) { var r = 1.8 + rnd() * 2.7, th = rnd() * TAU; pa[d * 3] = Math.cos(th) * r; pa[d * 3 + 1] = -2.2 + rnd() * 5.4; pa[d * 3 + 2] = Math.sin(th) * r; ph[d] = rnd() * 6.28; }
      dg.setAttribute('position', new T.BufferAttribute(pa, 3)); dg.setAttribute('aPh', new T.BufferAttribute(ph, 1));
      var dmat = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: { value: 0 }, uColor: { value: COL_RIM.clone() }, uMotion: { value: REDUCED ? 0 : 1 } },
        vertexShader: 'uniform float uTime,uMotion;attribute float aPh;varying float vA;void main(){vec3 p=position;float t=uTime*uMotion;p.y=mod(p.y+2.3+t*.12+aPh*.1,5.6)-2.3;p.x+=sin(t*.3+aPh)*.08;' +
          'vec4 mv=modelViewMatrix*vec4(p,1.);vA=.35+.65*sin(t*1.4+aPh*3.)*sin(t*1.4+aPh*3.);vA*=smoothstep(-2.3,-1.6,p.y)*smoothstep(3.3,2.4,p.y);gl_PointSize=clamp(46./-mv.z,1.,5.);gl_Position=projectionMatrix*mv;}',
        fragmentShader: 'uniform vec3 uColor;varying float vA;void main(){vec2 c=gl_PointCoord-.5;float d=smoothstep(.5,.0,length(c));gl_FragColor=vec4(uColor,d*vA*.7);}' }));
      dust = new T.Points(dg, dmat); dust.userData.noPick = true; dust.frustumCulled = false; root.add(dust); }

    /* ---------- headline card (glass card from the stage), text from settings ---------- */
    var head = null;
    try { head = ctx.card(String(sv('headline.title', 'Pitch Studio')), String(sv('headline.detail', '')), { kicker: String(sv('headline.kicker', '')), w: 3.0, h: 1.3 }); head.position.set(0, -3.1, 2.4); head.userData.noPick = true; root.add(head); } catch (eh) { console.warn('Pitch Studio headline: ' + eh.message); }

    /* ---------- mirrored webcam backdrop (hook): the hand layer or the page can pass its <video> ---------- */
    var camPlane = new T.Mesh(own(new T.PlaneGeometry(1, 1)), own(new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, toneMapped: false, transparent: true, opacity: 0.55, depthWrite: false })));
    camPlane.position.set(0, 0.6, -6); camPlane.scale.set(-12, 6.75, 1); camPlane.visible = false; camPlane.userData.noPick = true; root.add(camPlane);
    var camTex = null;
    function attachCamera(video) { if (!video || sv('camera.backdrop', true) === false) return false; if (camTex) camTex.dispose(); camTex = new T.VideoTexture(video); camTex.minFilter = T.LinearFilter; camTex.magFilter = T.LinearFilter; camPlane.material.map = camTex; camPlane.material.needsUpdate = true; camPlane.visible = true; return true; }
    function detachCamera() { camPlane.visible = false; camPlane.material.map = null; camPlane.material.needsUpdate = true; if (camTex) { camTex.dispose(); camTex = null; } }

    /* ---------- hand hooks: world point in, spring target out. Elastic: let go and the node settles back within about a second ---------- */
    var HW = V();
    function toLocal(wp) { HW.copy(wp); asm.worldToLocal(HW); return HW; }
    var hooks = { nodes: nodes,
      grab: function (i, wp) { var n = nodes[i]; if (!n) return false; n.held = true; n.target = toLocal(wp).clone(); return true; },
      drag: function (i, wp) { var n = nodes[i]; if (!n || !n.held) return false; n.target.copy(toLocal(wp)); return true; },
      release: function (i) { var n = nodes[i]; if (!n) return; n.held = false; n.target = null; },
      open: function (s) { S.spread = cl(Number(s) || 0, 0, 1); }, attachCamera: attachCamera, detachCamera: detachCamera };
    try { window.__pitchStudio = hooks; } catch (e1) {}

    /* ---------- the camera film: GSAP timeline with CustomEase, scrubbed by the stage (film.at). Five beats, one continuous take ---------- */
    var FILM = Math.max(6, sv('camera.filmSeconds', 16)), P = { px: 0, py: 1.9, pz: 10.2, lx: 0, ly: 0.2, lz: 0, fov: 46, roll: 0 }, filmReady = false, fw = V(), fl = V();
    function buildFilm() {
      var g = window.gsap; if (!g) return; try { if (window.CustomEase) { g.registerPlugin(window.CustomEase); window.CustomEase.create('pitchGlide', 'M0,0 C0.22,0 0.12,1 1,1'); window.CustomEase.create('pitchSettle', 'M0,0 C0.4,0 0.2,1.12 0.7,1.02 0.85,0.99 1,1 1,1'); } } catch (e2) {}
      var glide = window.CustomEase ? 'pitchGlide' : 'power3.inOut', settle = window.CustomEase ? 'pitchSettle' : 'power2.out', k = FILM / 16;
      tl = g.timeline({ paused: true });
      tl.to(P, { duration: 3.6 * k, px: 0.4, py: 1.1, pz: 6.4, ly: 0.1, fov: 38, ease: glide }, 0)                      // push in on the Core
        .to(P, { duration: 3.4 * k, px: -4.6, py: 1.8, pz: 4.4, lx: 0.2, ly: 0.2, fov: 40, roll: 0.05, ease: glide }, 3.6 * k)   // swing left past the nodes
        .to(P, { duration: 3.4 * k, px: 3.4, py: 4.4, pz: 5.4, lx: 0, ly: -0.2, fov: 36, roll: 0, ease: glide }, 7.0 * k)       // lift and look down on the open table
        .to(P, { duration: 3.2 * k, px: 0, py: 1.7, pz: 4.0, ly: 0.2, fov: 32, ease: glide }, 10.4 * k)                         // close on the lens
        .to(P, { duration: 2.4 * k, px: 0, py: 2.0, pz: 9.0, ly: 0.2, fov: 46, ease: settle }, 13.6 * k);                       // settle back to the free orbit
      filmReady = true; }
    function filmAt(t) { if (!filmReady) return { pos: root.localToWorld(fw.set(0, 1.9, 10.2)), look: root.localToWorld(fl.set(0, 0.2, 0)), fov: 46, roll: 0 };
      tl.time(cl(t, 0, tl.duration())); return { pos: root.localToWorld(fw.set(P.px, P.py, P.pz).clone()), look: root.localToWorld(fl.set(P.lx, P.ly, P.lz).clone()), fov: P.fov, roll: P.roll }; }
    ctx.need(['gsap', 'CustomEase']).then(function () { if (!disposed) { buildFilm(); if (filmReady) api.film = sv('camera.filmEnabled', true) === false ? null : { duration: tl.duration(), at: filmAt }; } }).catch(function (e3) { console.warn('Pitch Studio camera film not built: ' + e3.message); });

    /* ---------- per-frame ---------- */
    var camW = V(), liveT = 0, prevSt = [], EU = new T.Euler(), HZ = 1 / 120, lastSteps = '';
    api.grade = { bloom: sv('post.bloom', 0.5), grain: sv('post.grain', 0.03) };   // the stage's bloom + grain pass reads this (stage caps it)
    api.focusY = 0.3;
    api.update = function (dt, t) {
      dt = Math.min(dt, 0.1); liveT += dt; acc = Math.min(acc + dt, 4 * HZ); while (acc >= HZ) { simStep(HZ); acc -= HZ; }
      S.spreadA += (S.spread - S.spreadA) * Math.min(1, dt * 6); setHomes(S.spreadA);
      if (!REDUCED) S.spin += dt * sv('physics.spin', 0.1);
      EU.set(S.pitch, S.yaw + S.spin, 0, 'ZXY'); asm.quaternion.setFromEuler(EU);
      coreMat.uniforms.uTime.value = liveT; floorMat.uniforms.uTime.value = liveT; if (dust) dust.material.uniforms.uTime.value = liveT;
      heartMats.forEach(function (m) { m.uniforms.uTime.value = liveT; });
      ctx.camera.getWorldPosition(camW);
      nodes.forEach(function (n, i) {
        n.g.position.copy(n.p);
        n.wire.material.uniforms.uEndOffset.value.copy(n.p).sub(n.built);   // tip lock: the Core end stays, the node end follows
        var st = 'idle'; try { var s = ctx.stepState(i + 1); st = n.held ? 'working' : s === 'working' ? 'working' : s === 'asking' ? 'asking' : s === 'blocked' ? 'blocked' : s === 'done' ? 'done' : 'idle'; } catch (e4) {}
        if (st !== n.st) { if (n.st && !n.held) n.v.addScaledVector(n.dir, 1.4); n.st = st; ctx.bnFibreState(n.wire.material, st, st === 'asking' ? AMBER : st === 'blocked' ? RED : COL_NODE.getHex()); }
        n.heat += ((n.held || st === 'working' ? 1 : 0) - n.heat) * Math.min(1, dt * 10); n.glow.material.opacity = 0.22 + n.heat * 0.3;
        if (!REDUCED) n.cr.rotation.z += dt * 0.25;
      });
      if (head) head.lookAt(camW);
      floorMat.uniforms.uGain.value = floor.visible ? 1 : 0;
    };
    api.dispose = function () {
      disposed = true; try { if (tl) tl.kill(); } catch (e5) {} try { if (window.__pitchStudio === hooks) delete window.__pitchStudio; } catch (e6) {}
      if (camTex) camTex.dispose(); ctx.group.remove(root);
      shells.forEach(function (m) { ctx.bnShellDrop(m); }); fibres.forEach(function (f) { ctx.bnFibreDrop(f); });
      if (head) { head.traverse(function (o) { if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } if (o.geometry) o.geometry.dispose(); }); }
      geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); }); texs.forEach(function (x) { x.dispose(); });
    };
  }
});
