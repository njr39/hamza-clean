/* BANBAN Budget Desk (BN, 25 Nov 2026). Own instance, id banban-budget-desk; the existing banban-films hangar is untouched.
   Brand from www.banbanfilms.com (retrieved 25 Nov 2026): logo /brand/logo-black.png (606x342 alpha mask, as the site draws it), tokens --red #FF0000, ink #0A0A0A,
   on-dark #F2F0EE, muted #9C9794, line #2B2928; clients strip /media/clients.png; founder portrait /media/founder.jpg captioned on /about
   "Executive Producer & Founder, Saleh Nojara". Site fonts (Milker, BB Futura, Handflair) are not licensed to us and not loaded.
   Workflow (5 stages): brief intake, budget draft, line-item approval, cash and costs, invoicing. All money figures here are SIMULATED shapes, not Banban data.
   Custom GLSL: ledger columns, cash ribbon, portrait grade, logo mask, floor, haze. Camera rig: GSAP + CustomEase sweep of the world group and a six-beat film (main camera never reset).
   Overrides: vendor/env/banban-budget-desk.settings.json via ctx.settings()/ctx.onSetting(). Stage owns bloom (<=0.30) and grain. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), kill = [], gone = false;
  ctx.group.add(root);
  function own(x) { kill.push(x); return x; }
  var COL = { done: "#F2F0EE", working: "#FF0000", asking: "#ffb454", stopped: "#ff7d86", next: "#9C9794" };
  var WORD = { done: "DONE", working: "WORKING", asking: "NEEDS TAREK", stopped: "STOPPED", next: "NEXT" };
  var B = "vendor/env/banban/";
  var cfg = { brandName: "BANBAN FILMS", tagline: "More than numbers!", founderName: "Saleh Nojara", founderTitle: "Executive Producer & Founder",
    logoMedia: B + "logo-black.png", founderMedia: B + "founder.jpg", clientsMedia: B + "clients.png", colMedia1: B + "work/2209530963.jpg", colMedia2: B + "work/2209531003.jpg", colMedia3: B + "work/2209581519.jpg", colMedia4: B + "work/2209590113.jpg", colMedia5: B + "work/2209590658.jpg",
    accentColour: "#FF0000", inkColour: "#F2F0EE", currency: "EGP", totalBudget: 1000, columnScale: 1, ribbonFlow: 1, grain: .5, haze: 1, keyIntensity: 1.5, camRig: true };
  var uT = { value: 0 }, uA = { value: new T.Color(cfg.accentColour) }, uI = { value: new T.Color(cfg.inkColour) }, uG = { value: cfg.grain }, uH = { value: cfg.haze }, uF = { value: cfg.ribbonFlow };
  var VS = "varying vec2 vUv;varying vec3 vN;varying vec3 vV;varying vec3 vP;void main(){vUv=uv;vP=position;vN=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}";
  function loadTex(url, done) { if (!url) { done(null); return; } new T.TextureLoader().load(String(url), function (tx) { if (gone) { tx.dispose(); return; } tx.minFilter = T.LinearFilter; tx.anisotropy = 4; done(tx); }, undefined, function () { done(null); }); }

  // lights: cold fill, one soft key over the desk, one brand-red rim lamp
  root.add(new T.HemisphereLight(0xcfd6dc, 0x050505, .5));
  var key = new T.SpotLight(0xf2f0ee, cfg.keyIntensity, 14, .75, .6, 1); key.position.set(0, 5, 1.5); key.target.position.set(0, -1.2, -.4); root.add(key); root.add(key.target);
  var rim = new T.PointLight(0xff0000, 1.2, 7, 2); rim.position.set(-2.8, .8, -2.6); root.add(rim);

  // floor: ink slab with a ledger grid and a red cash line that runs toward the back wall
  var floor = new T.Mesh(own(new T.CircleGeometry(4.4, 64)), own(new T.ShaderMaterial({ transparent: true, uniforms: { uT: uT, uA: uA, uG: uG, uF: uF },
    vertexShader: "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform float uT,uG,uF;uniform vec3 uA;varying vec3 p;float h(vec2 s){return fract(sin(dot(s,vec2(12.9898,78.233)))*43758.5453);}" +
      "void main(){float r=length(p.xy)/4.4;vec3 c=vec3(.03)+h(floor(p.xy*150.))*.02*uG;" +
      "vec2 g=abs(fract(p.xy*1.4)-.5);float gl=smoothstep(.485,.5,max(g.x,g.y));c+=vec3(.5,.5,.52)*gl*.07*smoothstep(1.,.2,r);" +
      "float lane=smoothstep(.04,0.,abs(p.x));float run=.5+.5*sin(p.y*3.-uT*1.6*uF);c+=uA*lane*(.1+.4*run)*smoothstep(1.,.3,r);" +
      "gl_FragColor=vec4(c,smoothstep(1.,.8,r));}" })));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -1.5, -.8); floor.userData.noPick = true; root.add(floor);

  // logo: real wordmark as alpha mask, ink plus a red echo that drifts behind it
  function maskMat(colour, alpha) { return own(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { map: { value: null }, uC: colour, uAl: { value: alpha }, uT: uT }, vertexShader: VS,
    fragmentShader: "uniform sampler2D map;uniform vec3 uC;uniform float uAl,uT;varying vec2 vUv;void main(){float a=texture2D(map,vUv).a;float sh=.5+.5*sin(vUv.y*40.+uT*1.2);gl_FragColor=vec4(uC*(.92+.08*sh),a*uAl);}" })); }
  var LW = 1.8, LH = LW * 342 / 606, logoGeo = own(new T.PlaneGeometry(LW, LH));
  var logoMain = new T.Mesh(logoGeo, maskMat(uI, 1)), logoEcho = new T.Mesh(logoGeo, maskMat(uA, .9));
  logoMain.position.set(0, 3.15, -2.0); logoEcho.position.set(.04, 3.12, -2.04); logoMain.visible = logoEcho.visible = false; logoEcho.userData.noPick = true;
  logoMain.userData.hzEdit = { env: "banban-budget-desk", ids: ["logoMedia", "inkColour", "accentColour"] }; root.add(logoEcho); root.add(logoMain);
  var logoTex = null;
  function setLogo(u) { loadTex(u, function (tx) { if (logoTex) logoTex.dispose(); logoTex = tx; logoMain.material.uniforms.map.value = logoEcho.material.uniforms.map.value = tx; logoMain.visible = logoEcho.visible = !!tx; }); }
  setLogo(cfg.logoMedia);
  var brand = ctx.card(cfg.brandName + "  BUDGET DESK", cfg.tagline, { kicker: "CAIRO  RIYADH  DUBAI", kickColor: cfg.accentColour, w: 2.2, h: .6 });
  brand.position.set(0, 2.3, -1.9); brand.userData.hzEdit = { env: "banban-budget-desk", ids: ["brandName", "tagline", "accentColour"] }; root.add(brand);

  // clients strip: the site's own clients artwork as a tinted alpha plate on the back wall
  var cMat = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { map: { value: null }, uT: uT, uC: { value: new T.Color("#9C9794") } }, vertexShader: VS,
    fragmentShader: "uniform sampler2D map;uniform vec3 uC;uniform float uT;varying vec2 vUv;void main(){vec4 t=texture2D(map,vUv);float sweep=smoothstep(.15,0.,abs(fract(vUv.x*.6-uT*.05)-.5)-.4);gl_FragColor=vec4(uC*(.8+.5*sweep),t.a*.75*smoothstep(0.,.08,vUv.x)*smoothstep(1.,.92,vUv.x));}" }));
  var clients = new T.Mesh(own(new T.PlaneGeometry(3.9, 3.9 * 556 / 1814)), cMat); clients.position.set(0, .35, -3.5); clients.visible = false;
  clients.userData.hzEdit = { env: "banban-budget-desk", ids: ["clientsMedia"] }; root.add(clients);
  var cTex = null;
  function setClients(u) { loadTex(u, function (tx) { if (cTex) cTex.dispose(); cTex = tx; cMat.uniforms.map.value = tx; clients.visible = !!tx; }); }
  setClients(cfg.clientsMedia);

  // founder portrait: graded plate (ink tone map, vignette, hairline in brand red) with a caption card
  var pMat = own(new T.ShaderMaterial({ uniforms: { map: { value: null }, uHas: { value: 0 }, uT: uT, uA: uA, uI: uI, uG: uG }, vertexShader: VS,
    fragmentShader: "uniform sampler2D map;uniform float uHas,uT,uG;uniform vec3 uA,uI;varying vec2 vUv;float h(vec2 s){return fract(sin(dot(s,vec2(12.9898,78.233)))*43758.5453);}" +
      "void main(){vec3 c=uHas>.5?texture2D(map,vUv).rgb:vec3(.1);float g=dot(c,vec3(.299,.587,.114));g=pow(g,1.25)*.9;vec3 o=vec3(g)*mix(vec3(.9),uI,.35);" +
      "float v=smoothstep(.95,.3,distance(vUv,vec2(.5,.5)));o*=.35+.75*v;o+=(h(vUv*vec2(700.,880.)+floor(uT*24.))-.5)*.06*uG;" +
      "float ed=smoothstep(.012,0.,vUv.y)+smoothstep(.988,1.,vUv.x)*0.;o=mix(o,uA,ed*.9);gl_FragColor=vec4(o,1.);}" }));
  var PW = 1.05, portrait = new T.Mesh(own(new T.PlaneGeometry(PW, PW * 1124 / 900)), pMat);
  portrait.position.set(-3.15, .05, .3); portrait.rotation.y = .55; portrait.userData.hzEdit = { env: "banban-budget-desk", ids: ["founderMedia", "grain"] }; root.add(portrait);
  var fCard = ctx.card(cfg.founderName, cfg.founderTitle, { kicker: "FOUNDER  PER ABOUT PAGE", kickColor: cfg.accentColour, w: 1.5, h: .55 });
  fCard.position.set(-3.05, -1.0, .6); fCard.userData.hzEdit = { env: "banban-budget-desk", ids: ["founderName", "founderTitle", "accentColour"] }; root.add(fCard);
  var pTex = null;
  function setPortrait(u) { loadTex(u, function (tx) { if (pTex) pTex.dispose(); pTex = tx; pMat.uniforms.map.value = tx; pMat.uniforms.uHas.value = tx ? 1 : 0; }); }
  setPortrait(cfg.founderMedia);

  // five ledger columns, one per workflow stage; each is a stack of line-item bars (illustrative shares, simulated)
  var steps = ctx.env.workflow || []; if (!steps.length) steps = [{ title: ctx.env.name, detail: ctx.env.purpose || "" }];
  var N = Math.min(5, steps.length), span = Math.PI * .82, R = 3.0, cols = [], baseH = [.8, 1.5, 1.2, 1.9, 1.1], LINES = [3, 6, 5, 7, 4];
  var colMat = function (lit) { return own(new T.ShaderMaterial({ transparent: true, uniforms: { uA: uA, uT: uT, uL: { value: lit } }, vertexShader: VS,
    fragmentShader: "uniform vec3 uA;uniform float uT,uL;varying vec3 vN;varying vec3 vV;varying vec3 vP;varying vec2 vUv;" +
      "void main(){float f=pow(1.-abs(dot(vN,vV)),2.3);float rows=step(.5,fract(vP.y*7.));float sc=.5+.5*sin(vP.y*16.-uT*1.4);" +
      "vec3 c=vec3(.05,.05,.056)+vec3(.35)*rows*.05+uA*f*(.35+uL*1.1)+uA*uL*sc*.08;gl_FragColor=vec4(c,.6+f*.4);}" })); };
  var plateSetters = [], plateKill = [];
  for (var i = 0; i < N; i++) {
    (function (i) {
      var n = i + 1, a = -Math.PI / 2 - span / 2 + (N > 1 ? i / (N - 1) : .5) * span, state = ctx.stepState(n), x = Math.cos(a) * R, z = Math.sin(a) * R * .55 - .9;
      var g = new T.Group(); g.position.set(x, -1.45, z); g.rotation.y = -Math.cos(a) * .35; root.add(g);
      var mat = colMat(state === "working" ? 1 : state === "done" ? .5 : 0), body = new T.Mesh(own(new T.BoxGeometry(.62, 1, .42)), mat);
      body.scale.y = baseH[i]; body.position.y = baseH[i] / 2; g.add(body);
      var bars = [];
      for (var j = 0; j < LINES[i]; j++) {
        var bm = own(new T.MeshStandardMaterial({ color: 0x0a0a0a, emissive: new T.Color(cfg.accentColour), emissiveIntensity: .0, roughness: .35, metalness: .7 }));
        var bar = new T.Mesh(own(new T.BoxGeometry(.5, .04, .06)), bm); bar.userData.noPick = true; bar.position.set(0, .12 + j * (baseH[i] - .2) / Math.max(1, LINES[i] - 1), .23); g.add(bar); bars.push(bar);
      }
      var card = ctx.card(steps[i].title || ("Step " + n), steps[i].detail || "", { kicker: n + "  " + WORD[state], kickColor: COL[state], w: 1.2, h: 1.3 });
      card.position.set(0, baseH[i] + .85, .1); g.add(card);
      var plTex = null, plMat = own(new T.ShaderMaterial({ uniforms: { map: { value: null }, uHas: { value: 0 }, uA: uA, uT: uT }, vertexShader: VS,
        fragmentShader: "uniform sampler2D map;uniform float uHas,uT;uniform vec3 uA;varying vec2 vUv;void main(){vec3 c=uHas>.5?texture2D(map,vUv).rgb:vec3(.08);vec2 q=vUv-.5;float v=smoothstep(.75,.2,length(q));float ln=.94+.06*sin(vUv.y*220.+uT);float e=smoothstep(.46,.5,max(abs(q.x),abs(q.y)));gl_FragColor=vec4(c*v*ln+uA*e*.8,1.);}" }));
      var plate = new T.Mesh(own(new T.PlaneGeometry(1.2, .675)), plMat); plate.position.set(0, baseH[i] + 1.85, .1); plate.userData.hzEdit = { env: "banban-budget-desk", ids: ["colMedia" + n] }; g.add(plate);
      function setPl(u) { loadTex(u, function (tx) { if (plTex) plTex.dispose(); plTex = tx; plMat.uniforms.map.value = tx; plMat.uniforms.uHas.value = tx ? 1 : 0; }); }
      setPl(cfg["colMedia" + n]); plateSetters.push(setPl); plateKill.push(function () { if (plTex) plTex.dispose(); });
      body.userData.hzEdit = { env: "banban-budget-desk", ids: ["accentColour", "columnScale", "grain"] }; card.userData.hzEdit = { env: "banban-budget-desk", ids: ["accentColour", "currency"] };
      cols.push({ plate: plate, g: g, body: body, bars: bars, card: card, mat: mat, h: baseH[i], state: state, n: n, s: steps[i], lit: 0 });
    })(i);
  }

  // cash ribbon: a tube through the column tops, GLSL pulses travel along it from intake to invoicing
  var ribbon = null, rMat = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uA: uA, uT: uT, uF: uF }, vertexShader: VS,
    fragmentShader: "uniform vec3 uA;uniform float uT,uF;varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){float f=.3+.7*pow(1.-abs(dot(vN,vV)),1.5);float p=smoothstep(.18,0.,abs(fract(vUv.x*2.-uT*.35*uF)-.5)-.32);float b=.12+.88*p;gl_FragColor=vec4(uA*f*b,f*b);}" }));
  function buildRibbon() {
    if (ribbon) { root.remove(ribbon); ribbon.geometry.dispose(); }
    var pts = cols.map(function (c) { return new T.Vector3(c.g.position.x, c.g.position.y + c.body.scale.y + .12, c.g.position.z + .25); });
    if (pts.length < 2) return; ribbon = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 90, .025, 8, false), rMat); ribbon.userData.noPick = true; root.add(ribbon);
  }
  buildRibbon();

  // haze motes
  var HN = 240, hp = new Float32Array(HN * 3), hs = new Float32Array(HN);
  for (var k = 0; k < HN; k++) { hp[k * 3] = (Math.random() - .5) * 8; hp[k * 3 + 1] = -1.4 + Math.random() * 4.4; hp[k * 3 + 2] = -3.4 + Math.random() * 4.4; hs[k] = Math.random(); }
  var hGeo = own(new T.BufferGeometry()); hGeo.setAttribute("position", new T.BufferAttribute(hp, 3)); hGeo.setAttribute("seed", new T.BufferAttribute(hs, 1));
  var haze = new T.Points(hGeo, own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: uT, uH: uH },
    vertexShader: "attribute float seed;uniform float uT;varying float vA;void main(){vec3 p=position;p.x+=sin(uT*.15+seed*30.)*.35;p.y+=sin(uT*.1+seed*17.)*.2;vec4 m=modelViewMatrix*vec4(p,1.);vA=.25+.75*fract(seed*7.);gl_PointSize=(1.4+seed*2.4)*(6./-m.z);gl_Position=projectionMatrix*m;}",
    fragmentShader: "uniform float uH;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d)*vA*.2*uH;gl_FragColor=vec4(vec3(.85,.86,.88)*a,a);}" })));
  haze.userData.noPick = true; root.add(haze);

  function applyAll() {
    uA.value.set(String(cfg.accentColour)); uI.value.set(String(cfg.inkColour)); uG.value = +cfg.grain || 0; uH.value = +cfg.haze; uF.value = +cfg.ribbonFlow; key.intensity = +cfg.keyIntensity; rim.color.set(String(cfg.accentColour));
    cols.forEach(function (c) { c.body.scale.y = c.h * (+cfg.columnScale || 1); c.body.position.y = c.body.scale.y / 2; c.card.position.y = c.body.scale.y + .85; c.plate.position.y = c.body.scale.y + 1.85;
      c.bars.forEach(function (b, j) { b.position.y = .12 + j * (c.body.scale.y - .2) / Math.max(1, c.bars.length - 1); b.material.emissive.set(String(cfg.accentColour)); }); });
    buildRibbon();
    if (brand.userData.repaint) brand.userData.repaint(String(cfg.brandName) + "  BUDGET DESK", String(cfg.tagline), { kicker: "CAIRO  RIYADH  DUBAI", kickColor: String(cfg.accentColour), w: 2.2, h: .6 });
    if (fCard.userData.repaint) fCard.userData.repaint(String(cfg.founderName), String(cfg.founderTitle), { kicker: "FOUNDER  PER ABOUT PAGE", kickColor: String(cfg.accentColour), w: 1.5, h: .55 });
  }
  try { if (ctx.settings) ctx.settings().then(function (c) { if (gone || !c) return; var m0 = [cfg.logoMedia, cfg.founderMedia, cfg.clientsMedia]; for (var q in cfg) if (c[q] !== undefined) cfg[q] = c[q];
    applyAll(); if (cfg.logoMedia !== m0[0]) setLogo(cfg.logoMedia); if (cfg.founderMedia !== m0[1]) setPortrait(cfg.founderMedia); if (cfg.clientsMedia !== m0[2]) setClients(cfg.clientsMedia); plateSetters.forEach(function (f, i) { f(cfg["colMedia" + (i + 1)]); }); }); } catch (e) {}
  if (ctx.onSetting) ctx.onSetting(function (k, v) { if (gone) return; cfg[k] = v; if (k === "logoMedia") { setLogo(v); return; } if (k === "founderMedia") { setPortrait(v); return; } if (k === "clientsMedia") { setClients(v); return; } if (/^colMedia[1-5]$/.test(k)) { var pi = +k.slice(8) - 1; if (plateSetters[pi]) plateSetters[pi](v); return; } applyAll(); });

  // authored camera rig: eased sweep and settle of the world group (user camera never reset), plus a six-beat film
  var rig = null, easeFn = function (s) { return s * s * (3 - 2 * s); };
  ctx.need(["gsap", "CustomEase"]).then(function () { if (gone || !window.gsap) return;
    try { if (window.CustomEase) { window.gsap.registerPlugin(window.CustomEase); easeFn = window.CustomEase.create("banbanLedger", "M0,0 C0.18,0 0.12,1 1,1"); } } catch (_) {}
    if (!cfg.camRig) return; root.scale.setScalar(.84); root.rotation.y = -.3;
    rig = window.gsap.to(root.scale, { x: 1, y: 1, z: 1, duration: 2.4, ease: "power3.out" }); window.gsap.to(root.rotation, { y: 0, duration: 2.8, ease: "power2.out" }); }).catch(function () {});
  var V3 = function (x, y, z) { return new T.Vector3(x, y, z); };
  var KEYS = [[0, V3(0, 2.6, 9), V3(0, .5, -1), 32, 0], [3.5, V3(0, 1.5, 6), V3(0, .3, -1.4), 30, 0], [6.5, V3(-3.6, .5, 2.8), V3(-3.1, .1, .3), 34, .03],
    [9.5, V3(-.8, 1.0, 3.2), V3(0, .2, -1), 30, 0], [12.5, V3(2.4, .9, 2.4), V3(1.8, .8, -1.2), 30, -.03], [16, V3(0, 3.4, 6.8), V3(0, .3, -1.4), 34, 0]];
  var fcam = new T.CatmullRomCurve3(KEYS.map(function (k) { return k[1]; })), flook = new T.CatmullRomCurve3(KEYS.map(function (k) { return k[2]; })), FILM = KEYS[KEYS.length - 1][0], fp = new T.Vector3(), fl = new T.Vector3();
  function lensFov(mm) { return 2 * Math.atan(24 / (2 * mm)) * 180 / Math.PI; }
  function filmAt(t) {
    t = Math.max(0, Math.min(FILM, t)); var i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
    var a = KEYS[i], b = KEYS[i + 1], s = (t - a[0]) / Math.max(.001, b[0] - a[0]), e = Math.max(0, Math.min(1, easeFn(s))), u = (i + e) / (KEYS.length - 1);
    fcam.getPoint(u, fp); flook.getPoint(u, fl);
    return { pos: root.localToWorld(fp.clone()), look: root.localToWorld(fl.clone()), fov: lensFov(a[3] + (b[3] - a[3]) * e), roll: a[4] + (b[4] - a[4]) * e };
  }
  var grade = { warm: 0, contrast: 1.04, sat: .9, lift: 0, grain: .008, vig: 1, bloom: .28 };

  var poll = 0;
  return {
    film: { duration: FILM, at: filmAt }, grade: grade, focusY: .3,
    update: function (dt, t) {
      poll += dt; uT.value = t; key.intensity = (+cfg.keyIntensity || 1.5) + Math.sin(t * 1.3) * .1;
      logoEcho.position.x = .04 + Math.sin(t * .8) * .03; logoMain.lookAt(ctx.camera.position); logoEcho.quaternion.copy(logoMain.quaternion);
      brand.lookAt(ctx.camera.position); fCard.lookAt(ctx.camera.position);
      cols.forEach(function (c) { c.card.lookAt(ctx.camera.position); var tgt = c.state === "working" ? 1 : c.state === "done" ? .5 : c.state === "asking" ? .8 : 0;
        c.lit += (tgt - c.lit) * Math.min(1, dt * 2.5); c.mat.uniforms.uL.value = c.lit;
        c.bars.forEach(function (b, j) { b.material.emissiveIntensity = c.lit * (.5 + .5 * Math.sin(t * 2 - j * .7)) * .8; }); });
      if (poll > 1) { poll = 0; cols.forEach(function (c) { var ns = ctx.stepState(c.n); if (ns !== c.state) { c.state = ns;
        c.card.userData.repaint(c.s.title || ("Step " + c.n), c.s.detail || "", { kicker: c.n + "  " + WORD[ns], kickColor: COL[ns], w: 1.2, h: 1.3 }); } }); }
    },
    dispose: function () {
      gone = true; if (rig) rig.kill(); ctx.group.remove(root);
      cols.forEach(function (c) { c.card.geometry.dispose(); c.card.material.map.dispose(); c.card.material.dispose(); c.bars.forEach(function (b) { b.material.dispose(); b.geometry.dispose(); }); });
      [brand, fCard].forEach(function (c) { c.geometry.dispose(); c.material.map.dispose(); c.material.dispose(); });
      plateKill.forEach(function (f) { f(); }); if (ribbon) ribbon.geometry.dispose(); if (logoTex) logoTex.dispose(); if (pTex) pTex.dispose(); if (cTex) cTex.dispose();
      kill.forEach(function (k) { try { k.dispose(); } catch (_) {} });
    }
  };
});
