/* BANBAN Films, "Screening Hangar" (BN, 25 Nov 2026). Rebuilt from scratch, branded from www.banbanfilms.com.
   Brand sourced from the live site (retrieved 25 Nov 2026): logo = /brand/logo-black.png (606x342, drawn as an alpha mask and tinted, as the site does),
   palette --red #FF0000, --ink #0A0A0A, --soft/ink-on-dark #F2F0EE, muted #9C9794, line #2B2928; hero still = the site's own hangar frame.
   Fonts on the site (Milker display, BB Futura body, Handflair script) are NOT licensed to us and are not loaded: stage card font is used until 39 supplies the files.
   Custom GLSL: curved screen (grain, scan, lamp pulse), wet floor, logo mask, budget slabs, light cone, haze points. Stage owns bloom/DoF/grain passes.
   Authored camera rig: GSAP eased push-in on the world group (main camera is never reset). Overrides: vendor/env/banban-films.settings.json. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), kill = [], gone = false;
  ctx.group.add(root);
  function own(x) { kill.push(x); return x; }
  var COL = { done: "#F2F0EE", working: "#FF0000", asking: "#ffb454", stopped: "#ff7d86", next: "#9C9794" };
  var WORD = { done: "DONE", working: "WORKING", asking: "NEEDS TAREK", stopped: "STOPPED", next: "NEXT" };
  var cfg = { brandName: "BANBAN FILMS", tagline: "More than numbers!", logoMedia: "vendor/env/banban-logo.png", backdropMedia: "vendor/env/banban-hero.jpg",
    accentColour: "#FF0000", inkColour: "#F2F0EE", slabHeightScale: 1, grain: .55, haze: 1, keyIntensity: 1.6, camRig: true };
  var uT = { value: 0 }, uA = { value: new T.Color(cfg.accentColour) }, uI = { value: new T.Color(cfg.inkColour) };
  var uG = { value: cfg.grain }, uH = { value: cfg.haze };
  var VS = "varying vec2 vUv;varying vec3 vN;varying vec3 vV;varying vec3 vP;void main(){vUv=uv;vP=position;vN=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}";

  // lights: cold hangar fill + one red lamp matching the lamp in the site's hero frame
  root.add(new T.HemisphereLight(0xcfd6dc, 0x050505, .55));
  var key = new T.SpotLight(0xf2f0ee, cfg.keyIntensity, 14, .7, .6, 1); key.position.set(0, 4.4, .8); key.target.position.set(0, -1.4, -1); root.add(key); root.add(key.target);
  var lamp = new T.PointLight(0xff0000, 1.4, 7, 2); lamp.position.set(2.7, .6, -2.4); root.add(lamp);

  // curved backdrop screen: the site's hangar still, GLSL grade (grey, vignette, scan, grain, pulsing lamp bloom at the lamp's uv)
  var scrMat = own(new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { map: { value: null }, uT: uT, uA: uA, uG: uG, uHas: { value: 0 } }, vertexShader: VS,
    fragmentShader: "uniform sampler2D map;uniform float uT,uG,uHas;uniform vec3 uA;varying vec2 vUv;float h(vec2 s){return fract(sin(dot(s,vec2(12.9898,78.233)))*43758.5453);}" +
      "void main(){vec2 q=vec2(1.-vUv.x,vUv.y);vec3 c=uHas>.5?texture2D(map,q).rgb:vec3(.05);float g=dot(c,vec3(.299,.587,.114));c=vec3(g)*vec3(.95,.96,.98);" +
      "float v=smoothstep(1.05,.25,distance(q,vec2(.5,.52)));c*=.35+.75*v;" +
      "float sc=.94+.06*sin(vUv.y*620.+uT*2.);c*=sc;" +
      "float d=distance(q,vec2(.87,.58));c+=uA*exp(-d*9.)*(.28+.12*sin(uT*1.6));" +
      "c+=(h(vUv*vec2(900.,500.)+floor(uT*24.))-.5)*.09*uG;" +
      "float edge=smoothstep(0.,.03,vUv.x)*smoothstep(1.,.97,vUv.x)*smoothstep(0.,.04,vUv.y)*smoothstep(1.,.96,vUv.y);" +
      "gl_FragColor=vec4(c*edge,1.);}" }));
  var scrGeo = own(new T.CylinderGeometry(4.2, 4.2, 2.8, 48, 1, true, Math.PI - .78, 1.56));
  var screen = new T.Mesh(scrGeo, scrMat); screen.position.set(0, .8, 0); screen.userData.hzEdit = { env: "banban-films", ids: ["backdropMedia", "grain"] }; root.add(screen);
  // picture is read from inside the cylinder; the shader mirrors u so it is not reversed
  scrMat.side = T.BackSide;
  function loadTex(url, done) { if (!url) { done(null); return; } new T.TextureLoader().load(String(url), function (tx) { if (gone) { tx.dispose(); return; } tx.minFilter = T.LinearFilter; done(tx); }, undefined, function () { done(null); }); }
  var scrTex = null;
  function setBackdrop(url) { loadTex(url, function (tx) { if (scrTex) scrTex.dispose(); scrTex = tx; scrMat.uniforms.map.value = tx; scrMat.uniforms.uHas.value = tx ? 1 : 0; }); }
  setBackdrop(cfg.backdropMedia);

  // wet floor: dark concrete, soft pool of light under the table, red guide lines that pulse toward the screen
  var floor = new T.Mesh(own(new T.CircleGeometry(4.4, 64)), own(new T.ShaderMaterial({ transparent: true, uniforms: { uT: uT, uA: uA, uG: uG },
    vertexShader: "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform float uT,uG;uniform vec3 uA;varying vec3 p;float h(vec2 s){return fract(sin(dot(s,vec2(12.9898,78.233)))*43758.5453);}" +
      "void main(){float r=length(p.xy)/4.4;vec3 c=vec3(.03)+h(floor(p.xy*140.))*.025*uG;" +
      "float pool=exp(-pow(length(p.xy*vec2(.55,1.))*.42,2.));c+=vec3(.09,.09,.1)*pool;" +
      "float ln=smoothstep(.012,0.,abs(fract(p.x*.9)-.5)-.47)*smoothstep(1.,.2,r);" +
      "float run=.5+.5*sin(p.y*3.-uT*1.8);c+=uA*ln*(.12+.35*run);" +
      "gl_FragColor=vec4(c,smoothstep(1.,.78,r));}" })));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -1.52, -1.1); floor.userData.noPick = true; root.add(floor);

  // logo: the real wordmark as an alpha mask, tinted ink, with a red echo plane that drifts behind it
  function logoMat(colour, alpha) { return own(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { map: { value: null }, uC: colour, uAl: { value: alpha }, uT: uT }, vertexShader: VS,
    fragmentShader: "uniform sampler2D map;uniform vec3 uC;uniform float uAl,uT;varying vec2 vUv;void main(){float a=texture2D(map,vUv).a;float sh=.5+.5*sin(vUv.y*40.+uT*1.2);gl_FragColor=vec4(uC*(.92+.08*sh),a*uAl);}" })); }
  var LW = 1.9, LH = LW * 342 / 606;
  var logoGeo = own(new T.PlaneGeometry(LW, LH));
  var logoMain = new T.Mesh(logoGeo, logoMat(uI, 1)), logoEcho = new T.Mesh(logoGeo, logoMat(uA, .9));
  logoMain.position.set(0, 3.0, -2.2); logoEcho.position.set(.04, 2.97, -2.24); root.add(logoEcho); root.add(logoMain);
  logoMain.userData.hzEdit = { env: "banban-films", ids: ["logoMedia", "inkColour", "accentColour"] }; logoEcho.userData.noPick = true;
  var logoTex = null;
  function setLogo(url) { loadTex(url, function (tx) { if (logoTex) logoTex.dispose(); logoTex = tx; logoMain.material.uniforms.map.value = tx; logoEcho.material.uniforms.map.value = tx; logoMain.visible = logoEcho.visible = !!tx; }); }
  logoMain.visible = logoEcho.visible = false; setLogo(cfg.logoMedia);

  // tagline card under the logo (site headline: "More than numbers!")
  var brand = ctx.card(cfg.brandName, cfg.tagline, { kicker: "BANBAN FILMS  CAIRO  RIYADH  DUBAI", kickColor: cfg.accentColour, w: 1.9, h: .62 });
  brand.position.set(0, 2.18, -2.0); root.add(brand); brand.userData.hzEdit = { env: "banban-films", ids: ["brandName", "tagline", "accentColour"] };

  // budget table + five slabs (contact-form bands), GLSL rim in brand red
  var tU = { uT: uT, uA: uA, uG: uG };
  var table = new T.Mesh(own(new T.BoxGeometry(5.6, .1, 1.5)), own(new T.ShaderMaterial({ uniforms: tU,
    vertexShader: "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform float uG;uniform vec3 uA;varying vec3 p;float h(vec2 s){return fract(sin(dot(s,vec2(12.9898,78.233)))*43758.5453);}void main(){float g=h(floor(p.xz*220.))-.5;vec3 b=vec3(.045,.045,.05)+g*.05*uG;float ex=smoothstep(.9,.97,abs(p.x/2.8))+smoothstep(.92,.99,abs(p.z/.75));b+=uA*ex*.7;gl_FragColor=vec4(b,1.);}" })));
  table.position.set(0, -1.5, 0); table.userData.noPick = true; root.add(table);
  var BANDS = ["Not sure yet", "under $25k", "$25k-$75k", "$75k-$200k", "$200k+"], baseH = [.2, .35, .6, .95, 1.4], slabs = [];
  BANDS.forEach(function (b, i) {
    var u = { uA: uA, uT: uT, uS: { value: i === 2 ? 1 : 0 } };
    var m = own(new T.ShaderMaterial({ uniforms: u, transparent: true, vertexShader: VS,
      fragmentShader: "uniform vec3 uA;uniform float uS,uT;varying vec3 vN;varying vec3 vV;varying vec3 vP;void main(){float f=pow(1.-abs(dot(vN,vV)),2.4);float sc=.5+.5*sin(vP.y*18.-uT*1.5);vec3 c=vec3(.05,.05,.055)+uA*f*(.45+uS*1.1)+uA*uS*sc*.1;gl_FragColor=vec4(c,.62+f*.38);}" }));
    var mesh = new T.Mesh(own(new T.BoxGeometry(.7, 1, .7)), m);
    var x = -2.2 + i * 1.1; mesh.position.set(x, -1.45 + baseH[i] / 2, 0); mesh.scale.y = baseH[i]; root.add(mesh);
    var lab = ctx.card(b, "Band from the contact form", { kicker: "BAND " + (i + 1), kickColor: cfg.accentColour, w: 1.0, h: .5 });
    lab.position.set(x, -1.45 + baseH[i] + .45, 0); root.add(lab);
    mesh.userData.hzEdit = { env: "banban-films", ids: ["accentColour", "slabHeightScale", "grain", "keyIntensity"] };
    lab.userData.hzEdit = { env: "banban-films", ids: ["accentColour", "slabHeightScale"] };
    slabs.push({ m: mesh, lab: lab, h: baseH[i] });
  });

  // volumetric light cone from the lamp (additive GLSL gradient) + haze points
  var cone = new T.Mesh(own(new T.ConeGeometry(1.1, 4.6, 32, 1, true)), own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uT: uT, uA: uA }, vertexShader: VS,
    fragmentShader: "uniform float uT;uniform vec3 uA;varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){float f=pow(abs(dot(vN,vV)),1.6);float a=(1.-vUv.y)*f*(.14+.03*sin(uT*1.7));gl_FragColor=vec4(uA*a,a);}" })));
  cone.position.set(2.7, -.5, -2.4); cone.rotation.z = .35; cone.userData.noPick = true; root.add(cone);
  var HN = 260, hp = new Float32Array(HN * 3), hs = new Float32Array(HN);
  for (var i = 0; i < HN; i++) { hp[i * 3] = (Math.random() - .5) * 8; hp[i * 3 + 1] = -1.4 + Math.random() * 4.2; hp[i * 3 + 2] = -3.4 + Math.random() * 4.2; hs[i] = Math.random(); }
  var hGeo = own(new T.BufferGeometry()); hGeo.setAttribute("position", new T.BufferAttribute(hp, 3)); hGeo.setAttribute("seed", new T.BufferAttribute(hs, 1));
  var haze = new T.Points(hGeo, own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: uT, uH: uH },
    vertexShader: "attribute float seed;uniform float uT;varying float vA;void main(){vec3 p=position;p.x+=sin(uT*.15+seed*30.)*.35;p.y+=sin(uT*.1+seed*17.)*.2;vec4 m=modelViewMatrix*vec4(p,1.);vA=.25+.75*fract(seed*7.);gl_PointSize=(1.4+seed*2.4)*(6./-m.z);gl_Position=projectionMatrix*m;}",
    fragmentShader: "uniform float uH;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d)*vA*.22*uH;gl_FragColor=vec4(vec3(.85,.86,.88)*a,a);}" })));
  haze.userData.noPick = true; root.add(haze);

  // ten workflow steps on a tight arc in front of the screen
  var steps = ctx.env.workflow || []; if (!steps.length) steps = [{ title: ctx.env.name, detail: ctx.env.purpose || "" }];
  var N = steps.length, span = Math.PI * .96, R = 3.1, st = [];
  steps.forEach(function (s, i) {
    var n = i + 1, a = -Math.PI / 2 - span / 2 + (N > 1 ? i / (N - 1) : .5) * span, state = ctx.stepState(n);
    var card = ctx.card(s.title || ("Step " + n), s.detail || "", { kicker: n + "  " + WORD[state], kickColor: COL[state], w: 1.15, h: 1.35 });
    card.position.set(Math.cos(a) * R, .3 + (i % 2) * .2, Math.sin(a) * R * .58 - 1.0); root.add(card); card.userData.hzEdit = { env: "banban-films", ids: ["accentColour", "camRig"] }; st.push({ card: card, state: state, s: s, n: n });
  });

  // ---- MEDIA PANELS (WS, 25 Nov 2026): every panel carries real BANBAN media. Images are local copies in vendor/env/banban (site images) and vendor/env/banban/work (Vimeo thumbnails
  // as published on banbanfilms.com/work). Video ids are the player ids printed on each work page. Paths come from settings (stepMedia1.., bandMedia1.., founderMedia, ...), so double-click replaces them.
  var W_ = "vendor/env/banban/work/", B_ = "vendor/env/banban/", SITE = "https://www.banbanfilms.com/work/";
  var VID = { fb: ["1247054072", "Football Copy, Lion, 2026", "lion-football-copy", "2226670024"], cl: ["1247054073", "Classroom Copy, Lion, 2026", "lion-classroom-copy", "2226669960"],
    b2: ["1242078630", "2B, 2026", "2b-omar-areba-x-2b-ft-waleed-el-moghazy", "2220234685"], of: ["1236896964", "Office Copy, Coffee Break, 2025", "coffee-break-office-copy", "2213517835"],
    lr: ["1236896956", "Living Room Copy, Coffee Break, 2025", "coffee-break-living-room-copy", "2213517843"], hd: ["1236891443", "Hardees KSA, 2025", "hardees-ksa", "2213517809"],
    bd: ["1236891442", "Bedroom Copy, Coffee Break, 2025", "coffee-break-bedroom-copy", "2213517704"], jm: ["1236891441", "JMC, 2025", "jmc", "2213517709"],
    md: ["1236891440", "Madeem, 2025", "madeem", "2213517920"], nk: ["1233774559", "El Nakheel, Al Omniyat, Iraq", "el-nakheel", "2209559840"],
    jw: ["1233774558", "Jiwar", "jiwar", "2209590658"], tl: ["1233774560", "Jazz Night with Tul8te", "tul8te-live-session", "2209590113"],
    rl: ["1233766192", "Remas Land", "remas-land", "2209531003"], rj: ["1233766185", "Remas Land, Jannat", "remas-land-jannat", "2209530963"],
    tr: ["1233774557", "Check It's Easy, Tru", "tru-check-its-easy", "2209581519"], ar: ["1056417039", "Summer Campaign, Aroya", "aroya-summer-campaign", "1982160476"],
    wl: ["1056435127", "Willy's Cola, Willy's Kitchen", "willys-cola", "1982186129"], bn: ["1086069277", "Everyone's Favorite, No Debate, Barn's", "barns-everyones-favorite", "2017759959"] };
  var STEPV = ["fb", "cl", "b2", "of", "lr", "hd", "bd", "jm", "md", "nk"], BANDV = ["jw", "tl", "rl", "rj", "tr"];
  var mp = [], mpByKey = {};
  function vthumb(k) { return W_ + VID[k][3] + ".jpg"; }
  function playOf(k) { var v = VID[k]; return v ? { vimeo: v[0], title: v[1], link: SITE + v[2], thumb: vthumb(k) } : null; }
  function fallbackTex(label) { var c = document.createElement("canvas"); c.width = 512; c.height = 288; var x = c.getContext("2d"); x.fillStyle = "#142632"; x.fillRect(0, 0, 512, 288); x.strokeStyle = "rgba(180,221,255,.5)"; x.strokeRect(2, 2, 508, 284);
    x.fillStyle = "#eef4f7"; x.font = "600 30px sans-serif"; x.fillText(String(label || "BANBAN").slice(0, 28), 24, 150); return new T.CanvasTexture(c); }
  function coverFit(tx, w, h) { var im = tx.image; if (!im || !im.width) return; var ia = im.width / im.height, pa = w / h; tx.repeat.set(1, 1); tx.offset.set(0, 0);
    if (ia > pa) { tx.repeat.x = pa / ia; tx.offset.x = (1 - tx.repeat.x) / 2; } else { tx.repeat.y = ia / pa; tx.offset.y = (1 - tx.repeat.y) / 2; } }
  // a media panel: glass slab + image + caption, tagged for double-click (settings key) and for click / pinch playback (play)
  function mediaPanel(key, def, cap, w, h, pos, vk) {
    var g = ctx.glass(fallbackTex(cap), cap, { w: w, h: h }), page = g.children[0], rec = { key: key, g: g, page: page, w: w, h: h, tex: null, play: vk ? playOf(vk) : null, url: def };
    g.position.set(pos[0], pos[1], pos[2]); root.add(g);
    g.userData.hzEdit = { env: "banban-films", ids: [key], play: rec.play, caption: cap };
    mp.push(rec); mpByKey[key] = rec; setPanel(rec, def); return rec; }
  function setPanel(rec, url) { rec.url = url; if (!url) return; new T.TextureLoader().load(ctx.media ? ctx.media(String(url)) : String(url), function (tx) { if (gone) { tx.dispose(); return; }
      tx.minFilter = T.LinearFilter; coverFit(tx, rec.w, rec.h); if (rec.tex) rec.tex.dispose(); rec.tex = tx; rec.page.material.map = tx; rec.page.material.needsUpdate = true; }, undefined, function () {}); }
  // step thumbnails above each workflow card, band thumbnails above each slab label
  st.forEach(function (x, i) { var vk = STEPV[i % STEPV.length], p = x.card.position; mediaPanel("stepMedia" + (i + 1), vthumb(vk), x.n + "  " + VID[vk][1], 1.15, .647, [p.x, p.y + .98, p.z - .02], vk); });
  slabs.forEach(function (sl, i) { var vk = BANDV[i], p = sl.lab.position; mediaPanel("bandMedia" + (i + 1), vthumb(vk), VID[vk][1], .9, .506, [p.x, p.y + .34, p.z - .02], vk); sl.mp = mpByKey["bandMedia" + (i + 1)]; });
  // flanks: owner portrait, showreel, site images, extra films
  mediaPanel("founderMedia", B_ + "founder.jpg", "Saleh Nojara, founder (site)", .8, 1.0, [-4.0, -1.3, .1]);
  mediaPanel("craftsMedia", B_ + "crafts.jpg", "Crafts", 1.2, .8, [-4.0, .1, -.5]);
  mediaPanel("offerMedia", B_ + "offer.jpg", "What we offer", 1.2, .675, [-4.0, 1.3, -.9]);
  mediaPanel("clientsMedia", B_ + "clients.png", "Clients", 1.3, .4, [-4.0, 2.4, -1.2]);
  mediaPanel("filmMedia", "vendor/env/banban-hero.jpg", "Showreel: Aroya Summer", 1.5, .844, [4.0, -1.3, .1], "ar");
  mediaPanel("willysMedia", vthumb("wl"), VID.wl[1], 1.2, .675, [4.0, -.05, -.5], "wl");
  mediaPanel("barnsMedia", vthumb("bn"), VID.bn[1], 1.2, .675, [4.0, 1.15, -.9], "bn");
  mediaPanel("aroyaMedia", vthumb("ar"), VID.ar[1], 1.2, .675, [4.0, 2.35, -1.2], "ar");
  window.__hzBanbanMedia = { list: function () { return mp.map(function (r) { return r.play ? { key: r.key, title: r.play.title, vimeo: r.play.vimeo, link: r.play.link, thumb: r.play.thumb } : null; }).filter(Boolean); }, env: "banban-films" };

  function applyAll() {
    uA.value.set(String(cfg.accentColour)); uI.value.set(String(cfg.inkColour)); uG.value = +cfg.grain || 0; uH.value = +cfg.haze; key.intensity = +cfg.keyIntensity; lamp.color.set(String(cfg.accentColour));
    slabs.forEach(function (s) { s.m.scale.y = s.h * (+cfg.slabHeightScale || 1); s.m.position.y = -1.45 + s.m.scale.y / 2; s.lab.position.y = -1.45 + s.m.scale.y + .45; if (s.mp) s.mp.g.position.y = s.lab.position.y + .34; });
    if (brand.userData.repaint) brand.userData.repaint(String(cfg.brandName), String(cfg.tagline), { kicker: "BANBAN FILMS  CAIRO  RIYADH  DUBAI", kickColor: String(cfg.accentColour), w: 1.9, h: .62 });
  }
  try { if (ctx.settings) ctx.settings().then(function (c) { if (gone || !c) return; var lg = cfg.logoMedia, bg = cfg.backdropMedia; for (var k in cfg) if (c[k] !== undefined) cfg[k] = c[k];
    mp.forEach(function (r) { if (c[r.key] && c[r.key] !== r.url) setPanel(r, c[r.key]); });
    applyAll(); if (cfg.logoMedia !== lg) setLogo(cfg.logoMedia); if (cfg.backdropMedia !== bg) setBackdrop(cfg.backdropMedia); }); } catch (e) {}
  if (ctx.onSetting) ctx.onSetting(function (k, v) { if (gone) return; cfg[k] = v; if (k === "logoMedia") { setLogo(v); return; } if (k === "backdropMedia") { setBackdrop(v); return; } if (mpByKey[k]) { setPanel(mpByKey[k], v); return; } applyAll(); });

  // authored camera rig: eased push-in on the group (never resets the main camera)
  var rig = null;
  ctx.need(["gsap", "CustomEase"]).then(function () { if (gone || !window.gsap || !cfg.camRig) return;
    root.scale.setScalar(.82); rig = window.gsap.to(root.scale, { x: 1, y: 1, z: 1, duration: 2.4, ease: "power3.out" }); }).catch(function () {});

  // authored camera film (BN, 25 Nov 2026): six beats from the hangar door to the screen and back out, eased with GSAP CustomEase (smoothstep fallback).
  // The stage plays it on arrival or on play_film, any touch hands the camera back; the user camera is never reset.
  var easeFn = function (s) { return s * s * (3 - 2 * s); };
  ctx.need(["gsap", "CustomEase"]).then(function () { if (gone || !window.gsap || !window.CustomEase) return;
    try { window.gsap.registerPlugin(window.CustomEase); easeFn = window.CustomEase.create("banbanPush", "M0,0 C0.18,0 0.12,1 1,1"); } catch (_) {} }).catch(function () {});
  var V3 = function (x, y, z) { return new T.Vector3(x, y, z); };
  var KEYS = [[0, V3(0, 2.4, 9), V3(0, .5, -1), 32, 0], [3.5, V3(0, 1.4, 6), V3(0, .3, -1.6), 30, 0], [6.5, V3(-3.2, .6, 2.4), V3(-1.8, .2, -2.4), 30, .03],
    [9.5, V3(0, .5, 1.2), V3(0, .6, -4), 32, 0], [12.5, V3(2.6, .6, 2), V3(2.4, .5, -2.4), 30, -.03], [16, V3(0, 3.2, 6.6), V3(0, .3, -1.6), 34, 0]];
  var fcam = new T.CatmullRomCurve3(KEYS.map(function (k) { return k[1]; })), flook = new T.CatmullRomCurve3(KEYS.map(function (k) { return k[2]; })), FILM = KEYS[KEYS.length - 1][0], fp = new T.Vector3(), fl = new T.Vector3();
  function lensFov(mm) { return 2 * Math.atan(24 / (2 * mm)) * 180 / Math.PI; }
  function filmAt(t) {
    t = Math.max(0, Math.min(FILM, t)); var i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
    var a = KEYS[i], b = KEYS[i + 1], s = (t - a[0]) / Math.max(.001, b[0] - a[0]), e = Math.max(0, Math.min(1, easeFn(s))), u = (i + e) / (KEYS.length - 1);
    fcam.getPoint(u, fp); flook.getPoint(u, fl);
    return { pos: root.localToWorld(fp.clone()), look: root.localToWorld(fl.clone()), fov: lensFov(a[3] + (b[3] - a[3]) * e), roll: a[4] + (b[4] - a[4]) * e };
  }
  // post: the stage composer owns bloom, depth of field and grain; the scene steers it through grade (stage caps it: grain, bloom only)
  var grade = { warm: 0, contrast: 1, sat: 1, lift: 0, grain: .008, vig: 1, bloom: .3 };

  var poll = 0;
  return {
    film: { duration: FILM, at: filmAt }, grade: grade, focusY: .4,
    update: function (dt, t) {
      poll += dt; uT.value = t; key.intensity = (+cfg.keyIntensity || 1.6) + Math.sin(t * 1.3) * .12; lamp.intensity = 1.2 + Math.sin(t * 1.6) * .25;
      logoEcho.position.x = .04 + Math.sin(t * .8) * .03; logoMain.lookAt(ctx.camera.position); logoEcho.quaternion.copy(logoMain.quaternion);
      brand.lookAt(ctx.camera.position); mp.forEach(function (r) { r.g.lookAt(ctx.camera.position); }); slabs.forEach(function (s) { s.lab.lookAt(ctx.camera.position); }); st.forEach(function (x) { x.card.lookAt(ctx.camera.position); });
      if (poll > 1) { poll = 0; st.forEach(function (x) { var ns = ctx.stepState(x.n); if (ns !== x.state) { x.state = ns;
        x.card.userData.repaint(x.s.title || ("Step " + x.n), x.s.detail || "", { kicker: x.n + "  " + WORD[ns], kickColor: COL[ns], w: 1.15, h: 1.35 }); } }); }
    },
    dispose: function () {
      gone = true; if (rig) rig.kill(); ctx.group.remove(root);
      st.forEach(function (x) { x.card.geometry.dispose(); x.card.material.map.dispose(); x.card.material.dispose(); });
      slabs.forEach(function (x) { x.lab.geometry.dispose(); x.lab.material.map.dispose(); x.lab.material.dispose(); });
      brand.geometry.dispose(); brand.material.map.dispose(); brand.material.dispose();
      mp.forEach(function (r) { if (r.tex) r.tex.dispose(); try { r.g.userData.dispose(); } catch (_) {} root.remove(r.g); }); delete window.__hzBanbanMedia;
      if (scrTex) scrTex.dispose(); if (logoTex) logoTex.dispose();
      kill.forEach(function (k) { try { k.dispose(); } catch (_) {} });
    }
  };
});
