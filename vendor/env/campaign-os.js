/* CAMPAIGN OS (27 Nov 2026, Banna). Eight approval gates U19..U26 on a cobalt rail; one ice-cyan cue sits on the first gate not yet approved.
   Journey comes from SOPS pp.28-35 (Bilal), not from the live app, which was unreadable. Direction B "Cue Line" (Fakir). Spatial screens: workspace/WS_service39_campaign_os.
   Custom GLSL: rail cue shader, gate fresnel rim, floor radial. GSAP: cue easing (pulls back when a step goes stale) and a CustomEase camera film. Post: stage composer via api.grade (bloom, grain).
   Cue is driven only by ctx.stepState, i.e. by named human checkpoints. Nothing here approves anything. Values come from ctx.env.settings, defaults mirror campaign-os.settings.json. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(); ctx.group.add(root);
  var geos = [], mats = [], disposed = false, tl = null, cueTw = null, gs = null;
  function own(x) { if (x.isMaterial) mats.push(x); else geos.push(x); return x; }
  var S = (ctx.env && ctx.env.settings) || {};
  function sv(k, d) { var v = S[k]; return (typeof v === 'number' && isFinite(v)) ? v : d; }
  var CFG = { rail: sv('shader.rail', 1), cueSec: sv('shader.cueSpeed', 1.6), rough: sv('shader.floorRough', 0.3), rim: sv('shader.rimStrength', 1), bloom: sv('shader.bloom', 0.6), grain: sv('shader.grain', 0.02), film: sv('camera.filmSeconds', 14) };
  var CY = new T.Color(0x7fe9ff), CO = new T.Color(0x2f7bff), AMB = new T.Color(0xffb454), RED = new T.Color(0xff7d86), DIM = new T.Color(0x0e1a2c);
  var R = 3.3, N = 8, ARC = 270 * Math.PI / 180, A0 = -ARC / 2;
  var wf = ctx.env.workflow || [];
  var U = { uT: { value: 0 }, uCue: { value: 0 }, uRail: { value: CFG.rail } };

  root.add(new T.HemisphereLight(0x8ce6ff, 0x04070d, 0.4));
  var key = new T.DirectionalLight(0xe6f6ff, 0.55); key.position.set(2, 5, 4); root.add(key);

  /* floor: obsidian gloss + radial shader ring */
  var floorM = own(new T.MeshStandardMaterial({ color: 0x04070d, roughness: CFG.rough, metalness: 0.6 }));
  var floor = new T.Mesh(own(new T.CircleGeometry(4.4, 64)), floorM); floor.rotation.x = -Math.PI / 2; root.add(floor);

  /* rail: flat ring, shader draws the cobalt rail, the travelling ice-cyan cue head, and the lit trail behind it */
  var railM = own(new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    uniforms: { uCue: U.uCue, uT: U.uT, uRail: U.uRail, uCo: { value: CO }, uCy: { value: CY }, uA0: { value: A0 }, uR: { value: R }, uArc: { value: ARC } },
    vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vP; uniform float uCue,uT,uRail,uA0,uR,uArc; uniform vec3 uCo,uCy;' +
      'void main(){ float r=length(vP); float a=atan(vP.x,-vP.y); float u=(a-uA0)/uArc; float inside=step(0.,u)*step(u,1.);' +
      'float line=smoothstep(.035,0.,abs(r-uR)); float glow=exp(-abs(r-uR)*14.)*.35;' +
      'float d=u-uCue; float head=exp(-d*d*420.); float trail=step(u,uCue)*smoothstep(0.,.9,u/max(uCue,.001))*.6;' +
      'float dash=.5+.5*sin(u*140.-uT*1.5);' +
      'vec3 c=(uCo*(line*(.35+.25*dash)+glow*.4)*(.3+trail)+uCy*(head*line*2.2+head*glow*2.))*inside*uRail;' +
      'float disc=smoothstep(.03,0.,abs(r-.7))*.35; c+=uCo*disc; gl_FragColor=vec4(c,max(max(c.r,c.g),c.b)); }'
  }));
  var rail = new T.Mesh(own(new T.RingGeometry(0.5, R + 0.5, 160)), railM); rail.rotation.x = -Math.PI / 2; rail.position.y = 0.012; root.add(rail);

  /* core pillar: the version-bound artifact. Glass-like physical material, emissive follows the cue */
  var coreM = own(new T.MeshPhysicalMaterial({ color: 0x0e1a2c, roughness: 0.18, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, emissive: 0x2f7bff, emissiveIntensity: 0.4 }));
  var core = new T.Mesh(own(new T.OctahedronGeometry(0.42, 0)), coreM); core.position.y = 1.1; root.add(core);

  /* gates */
  var stations = [];
  function rimMat() {
    return own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uC: { value: DIM.clone() }, uK: { value: 0.1 }, uS: { value: CFG.rim } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'varying vec3 vN; varying vec3 vV; uniform vec3 uC; uniform float uK,uS; void main(){ float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2); float a=(f*1.4+.05)*(.25+uK)*uS; gl_FragColor=vec4(uC*a,a); }' }));
  }
  for (var i = 0; i < N; i++) {
    var ang = A0 + ARC * i / (N - 1), w = wf[i] || {}, g = new T.Group();
    g.position.set(Math.sin(ang) * R, 0, Math.cos(ang) * R); g.rotation.y = ang + Math.PI; root.add(g);
    var postM = own(new T.MeshStandardMaterial({ color: 0x142632, roughness: 0.4, metalness: 0.85 }));
    var l = new T.Mesh(own(new T.BoxGeometry(0.07, 1.1, 0.07)), postM); l.position.set(-0.42, 0.55, 0); g.add(l);
    var r = new T.Mesh(l.geometry, postM); r.position.set(0.42, 0.55, 0); g.add(r);
    var barM = own(new T.MeshStandardMaterial({ color: 0x0e1a2c, emissive: 0x000000, emissiveIntensity: 1, roughness: 0.3, metalness: 0.2 }));
    var bar = new T.Mesh(own(new T.BoxGeometry(0.92, 0.05, 0.07)), barM); bar.position.set(0, 1.12, 0); g.add(bar);
    var paneM = own(new T.MeshPhysicalMaterial({ color: 0x8ce6ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.1, clearcoat: 1, side: T.DoubleSide, depthWrite: false }));
    var pane = new T.Mesh(own(new T.PlaneGeometry(0.8, 1.0)), paneM); pane.position.y = 0.58; g.add(pane);
    var rim = new T.Mesh(own(new T.BoxGeometry(0.98, 1.18, 0.12)), rimMat()); rim.position.y = 0.59; g.add(rim);
    var card = ctx.card ? ctx.card(w.title || ('Gate ' + (i + 1)), w.detail || '', { kicker: 'CAMPAIGN OS', w: 1.0, h: 0.5 }) : null;
    if (card) { card.position.set(0, 1.62, 0); g.add(card); }
    if (ctx.phase) { ctx.phase(pane, i + 1, { title: w.title || '', detail: w.detail || '' }); ctx.phase(bar, i + 1, { title: w.title || '', detail: w.detail || '' }); }
    stations.push({ g: g, bar: barM, rim: rim.material, pane: paneM, state: 'next', ang: ang });
  }
  function stateColour(st) { return st === 'stopped' ? RED : (st === 'asking' ? AMB : CY); }   // amber only for waiting on 39, red only for stopped
  function applyState(s, st) { s.state = st; var on = st !== 'next'; s.bar.emissive.copy(stateColour(st)).multiplyScalar(on ? 1 : 0); s.rim.uniforms.uC.value.copy(on ? stateColour(st) : DIM); s.rim.uniforms.uK.value = on ? 1 : 0.1; s.pane.opacity = st === 'done' ? 0.03 : 0.12; }

  /* GSAP cue: eases to the first gate not approved. A stale approval (an earlier gate leaving 'done') pulls it back. */
  var cueObj = { u: 0 }, target = -1;
  var cueEase = 'power2.inOut';
  ctx.need(['gsap', 'CustomEase']).then(function () {
    if (disposed) return; gs = window.gsap; if (!gs) return;
    try { if (window.CustomEase) { gs.registerPlugin(window.CustomEase); window.CustomEase.create('cosGlide', 'M0,0 C0.22,0 0.12,1 1,1'); window.CustomEase.create('cosSettle', 'M0,0 C0.4,0 0.2,1.12 0.7,1.02 0.85,0.99 1,1 1,1'); cueEase = 'cosGlide'; } } catch (e) {}
    buildFilm();
  }).catch(function () {});
  function moveCue(idx) { var u = idx / (N - 1); if (gs) { if (cueTw) cueTw.kill(); cueTw = gs.to(cueObj, { u: u, duration: CFG.cueSec, ease: cueEase }); } else cueObj.u = u; }

  /* camera film: one continuous take, scrubbed by the stage. Never resets the camera outside the film. */
  var P = { px: 0, py: 2.0, pz: 10, lx: 0, ly: 0.5, lz: 0, fov: 46, roll: 0 }, filmReady = false, V = function () { return new T.Vector3(); }, fw = V(), fl = V(), api;
  function cl(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function buildFilm() {
    var k = Math.max(6, CFG.film) / 14, glide = cueEase === 'cosGlide' ? 'cosGlide' : 'power3.inOut', settle = window.CustomEase ? 'cosSettle' : 'power2.out';
    tl = gs.timeline({ paused: true });
    tl.to(P, { duration: 3.2 * k, px: -3.8, py: 1.4, pz: 5.6, lx: -2.6, ly: 0.7, lz: -1.5, fov: 38, ease: glide }, 0)        // low at the first gate, U19
      .to(P, { duration: 4.0 * k, px: 3.8, py: 1.6, pz: 5.0, lx: 2.6, ly: 0.7, lz: -1.8, fov: 38, roll: 0.04, ease: glide }, 3.2 * k)   // sweep along the rail to U26
      .to(P, { duration: 3.4 * k, px: 0, py: 6.4, pz: 3.6, lx: 0, ly: 0, lz: 0, fov: 40, roll: 0, ease: glide }, 7.2 * k)            // lift, read the whole line
      .to(P, { duration: 3.4 * k, px: 0, py: 2.2, pz: 9.2, lx: 0, ly: 0.5, lz: 0, fov: 46, ease: settle }, 10.6 * k);               // settle to free orbit
    filmReady = true;
    if (api && sv('camera.filmEnabled', true) !== false) api.film = { duration: tl.duration(), at: filmAt };
  }
  function filmAt(t) {
    if (!filmReady) return { pos: root.localToWorld(fw.set(0, 2, 10)), look: root.localToWorld(fl.set(0, 0.5, 0)), fov: 46, roll: 0 };
    tl.time(cl(t, 0, tl.duration()));
    return { pos: root.localToWorld(V().set(P.px, P.py, P.pz)), look: root.localToWorld(V().set(P.lx, P.ly, P.lz)), fov: P.fov, roll: P.roll };
  }

  api = {
    focusY: 1.0,
    grade: { bloom: CFG.bloom, grain: CFG.grain },
    applySetting: function (id, v) {
      var n = parseFloat(v), m;
      if (id === 'shader.rail' && isFinite(n)) { CFG.rail = n; U.uRail.value = n; return true; }
      if (id === 'shader.cueSpeed' && isFinite(n)) { CFG.cueSec = Math.max(0.3, n); return true; }
      if (id === 'shader.floorRough' && isFinite(n)) { floorM.roughness = cl(n, 0, 1); return true; }
      if (id === 'shader.rimStrength' && isFinite(n)) { stations.forEach(function (s) { s.rim.uniforms.uS.value = n; }); return true; }
      if (id === 'shader.bloom' && isFinite(n)) { api.grade.bloom = n; return true; }
      if (id === 'shader.grain' && isFinite(n)) { api.grade.grain = n; return true; }
      if ((m = /^gate([1-8])\.bar$/.exec(id)) && /^#[0-9a-f]{6}$/i.test(v)) { var b = stations[+m[1] - 1].bar; b.color.set(v); b.emissive.set(v); return true; }
      return false;
    },
    update: function (dt, t) {
      if (disposed) return;
      U.uT.value = t; U.uCue.value = cueObj.u;
      var first = N - 1, done = 0;
      for (var i = 0; i < N; i++) {
        var s = stations[i], ns = ctx.stepState(i + 1); if (ns !== s.state) applyState(s, ns);
        if (ns === 'done') done++;
      }
      for (var j = 0; j < N; j++) if (stations[j].state !== 'done') { first = j; break; }
      if (done === N) first = N - 1;
      if (first !== target) { target = first; moveCue(first); }
      var pos = cueObj.u * (N - 1);
      for (var q = 0; q < N; q++) {
        var st = stations[q], near = Math.exp(-Math.pow(pos - q, 2) * 3);
        st.bar.emissiveIntensity = (st.state === 'next' ? 0.05 : 1.1) + near * 1.2;
        if (st.state === 'next') st.bar.emissive.copy(CY).multiplyScalar(near * 0.5);
      }
      core.rotation.y += dt * 0.4; coreM.emissiveIntensity = 0.35 + 0.25 * Math.sin(t * 1.6) + done / N * 0.6;
    },
    dispose: function () { disposed = true; if (tl) tl.kill(); if (cueTw) cueTw.kill(); ctx.group.remove(root); geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); }); }
  };
  return api;
});
