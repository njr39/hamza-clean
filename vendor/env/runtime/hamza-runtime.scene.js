/* HAMZA LIVE RUNTIME (HAMZA-CORE-RUNTIME-001), environment scene. BN, 28 Nov 2026.
   Built by scripts/bn-build-runtime-env.mjs: hz-runtime-core.js first, then this scene, into vendor/env/hamza-runtime.js.
   The scene is the contract's landing bay: a lit floor, four plates (rt.bay.1..4), a key light (rt.key) and a status gem (rt.status).
   Content arrives as events (asset.ready, panel.mount, ...) from the brain hub (rt-hub.mjs) over a WebSocket and is mounted live.
   It never makes a renderer, never touches the camera, never reloads. Custom GLSL: floor pulse ring that fires on every event, fresnel gem.
   Post: the stage composer reads the returned grade (bloom, grain). Camera: after arrival the shared stage camera is never moved by this scene (contract rule). v1.cine (29 Nov 2026): one 9 s arrival film plays once from HamzaCine, any touch hands the camera back.
   Transport note: scenes normally stay off the network. This one opens one WebSocket because the contract's control channel is its job. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, HZ = globalThis.HZRT, root = new T.Group(); root.name = 'hamza-runtime'; ctx.group.add(root);
  var S = (ctx.env && ctx.env.settings) || {};
  function sv(k, d) { var v = S[k]; return (typeof v === 'number' && isFinite(v)) ? v : d; }
  var CFG = { bloom: sv('shader.bloom', 0.55), grain: sv('shader.grain', 0.02), pulse: sv('shader.pulse', 1) };
  var geos = [], mats = [], disposed = false;
  function own(x) { (x.isMaterial ? mats : geos).push(x); return x; }
  var CY = new T.Color(0x5ee1ff), ICE = new T.Color(0xb4ddff), DIM = new T.Color(0x142632), COB = new T.Color(0x3a6fb0);
  var U = { uT: { value: 0 }, uPulse: { value: 0 } };

  var hemi = new T.HemisphereLight(0xb4ddff, 0x05090e, 0.4), key = new T.DirectionalLight(0xe6f6ff, 0.9); key.position.set(2, 5, 3); root.add(hemi); root.add(key);
  var floor = new T.Mesh(own(new T.CircleGeometry(4.4, 64)), own(new T.MeshStandardMaterial({ color: 0x05090e, roughness: 0.32, metalness: 0.6 }))); floor.rotation.x = -Math.PI / 2; root.add(floor);
  var ringM = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uT: U.uT, uPulse: U.uPulse, uC: { value: CY }, uI: { value: ICE } },
    vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vP; uniform float uT,uPulse; uniform vec3 uC,uI; void main(){ float r=length(vP); float base=smoothstep(.05,0.,abs(r-3.0))*.28; float wave=smoothstep(.12,0.,abs(r-(0.4+uPulse*2.8)))*(1.-uPulse)*1.4; float tick=smoothstep(.03,0.,abs(r-3.2))*(.5+.5*sin(atan(vP.y,vP.x)*48.+uT*.6))*.18; vec3 c=uC*(base+wave)+uI*tick; gl_FragColor=vec4(c,max(max(c.r,c.g),c.b)); }' }));
  var ring = new T.Mesh(own(new T.RingGeometry(0.3, 3.5, 128)), ringM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; root.add(ring);
  var gemM = own(new T.ShaderMaterial({ transparent: true, uniforms: { uT: U.uT, uC: { value: new T.Color(0x5ee1ff) } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; uniform float uT; uniform vec3 uC; void main(){ float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2); float p=.75+.25*sin(uT*2.); gl_FragColor=vec4(uC*(f*1.6+.18)*p, .35+f*.65); }' }));
  var gem = new T.Mesh(own(new T.IcosahedronGeometry(0.2, 2)), gemM); gem.position.set(0, 0.55, 0); root.add(gem);
  var base = new T.Mesh(own(new T.CylinderGeometry(0.34, 0.4, 0.06, 40)), own(new T.MeshStandardMaterial({ color: 0x142632, roughness: 0.35, metalness: 0.75 }))); base.position.y = 0.03; root.add(base);
  var bays = [];
  for (var i = 0; i < 4; i++) { var a = -Math.PI * 0.75 + i * Math.PI * 0.5 * 0.999 + Math.PI / 4 * 0, p = new T.Mesh(own(new T.CylinderGeometry(0.62, 0.66, 0.05, 40)), own(new T.MeshStandardMaterial({ color: 0x142632, roughness: 0.4, metalness: 0.6, emissive: 0x3a6fb0, emissiveIntensity: 0.15 })));
    a = (i / 4) * Math.PI * 2 + Math.PI / 4; p.position.set(Math.sin(a) * 2.3, 0.025, Math.cos(a) * 2.3); root.add(p); bays.push(p); }

  /* ---- panel host: allowlisted panel specs drawn as glass cards (ctx.card) tethered to the bay plates ---- */
  var cards = {};
  function dropCard(c) { if (!c) return; root.remove(c); if (c.geometry) c.geometry.dispose(); var m = c.material; if (m) { if (m.map) m.map.dispose(); m.dispose(); } }
  function detailOf(s) {
    var d = s.text || s.note || ''; if (s.value) d = (s.label ? s.label + ': ' : '') + s.value + (d ? '. ' + d : '');
    if (s.percent != null) d = Math.round(s.percent) + '%' + (s.label ? ' ' + s.label : '') + (d ? '. ' + d : '');
    if (s.items) d = s.items.map(function (x) { return typeof x === 'string' ? x : x.label + ' ' + x.value; }).join(' / ');
    if (s.steps) d = s.steps.join('  >  '); return d || ' ';
  }
  var slot = 0;
  function build(id, s, at) {
    var c = ctx.card(s.title || s.component, detailOf(s), { kicker: s.kicker || s.component.toUpperCase(), w: 1.5, h: 0.9 });
    var p = s.position || at; c.position.set(p[0], p[1], p[2]); c.userData.hzPanel = id; root.add(c); return c;
  }
  var WSP = globalThis.WSPANELS && globalThis.WSPANELS.host, domIds = {};   // WS panel layer: every panel is mirrored as a frosted DOM card
  var host = {
    mount: function (id, s) { if (WSP) { try { WSP.mount(id, s); domIds[id] = 1; } catch (x) {} } var bay = bays[slot++ % bays.length], at = [bay.position.x, 1.1, bay.position.z]; var c = build(id, s, at); c.userData.at = at; cards[id] = c; rt.registerObject('panel.' + id, c); return c; },
    update: function (id, s) { if (WSP) { try { WSP.update(id, s); } catch (x) {} } var old = cards[id]; if (!old) return; var c = build(id, s, old.userData.at); c.userData.at = old.userData.at; c.rotation.copy(old.rotation); cards[id] = c; rt.unregisterObject('panel.' + id); dropCard(old); rt.registerObject('panel.' + id, c); },   // new card is built first, then the old one goes
    unmount: function (id) { if (WSP) { try { WSP.unmount(id); delete domIds[id]; } catch (x) {} } var c = cards[id]; if (c) { rt.unregisterObject('panel.' + id); dropCard(c); delete cards[id]; } }
  };

  /* ---- the runtime ---- */
  var loc = globalThis.location, origin = loc ? loc.origin : '';
  var session = 's' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  var uplink = null, bubble = [];
  var rt = HZ.createRuntime({ THREE: T, group: root, envId: ctx.env.id, session: session, origin: origin, grants: [], reduced: !!S.reducedMotion, panelHost: host,
    emit: function (m) { if (uplink) uplink.send({ type: 'rt.out', msg: m }); },
    onGap: function (g) { if (uplink) uplink.send({ type: 'rt.resume', session: g.session, from: g.expected }); },
    onMounted: function () { U.uPulse.value = 0.001; },
    onAgent: function (a, st, tok, hex) { gemM.uniforms.uC.value.setHex(hex); },
    onGrade: function (k, v) { api.grade[k] = v; } });
  rt.registerObject('rt.key', key); rt.registerObject('rt.ground', floor); rt.registerObject('rt.status', gem);
  bays.forEach(function (b, i) { rt.registerObject('rt.bay.' + (i + 1), b); });
  var needs = ctx.need ? ctx.need(['GLTFLoader', 'DRACOLoader']) : Promise.resolve();
  var ready = Promise.resolve(needs).catch(function (er) { console.warn('hamza-runtime: loaders unavailable: ' + er.message); });
  function onEvent(e) { U.uPulse.value = Math.max(U.uPulse.value, 0.001); ready.then(function () { return rt.handle(e); }); }

  var stateTok = { open: 0x5ee1ff, connecting: 0x3a6fb0, reconnecting: 0x3a6fb0, waiting: 0x3a6fb0, closed: 0x9fb3c2, idle: 0x9fb3c2 };
  if (globalThis.WebSocket && loc && !S.offline) {
    uplink = HZ.createTransport({ url: function () { return (loc.protocol === 'https:' ? 'wss://' : 'ws://') + loc.host + '/rt'; }, session: session, env: ctx.env.id, getLastSeq: function () { return rt.lastSeq(); },
      onEvent: onEvent, onSnapshot: function (d) { rt.setExpected('hub', d.seq + 1); onEvent({ v: 1, id: 'snap-' + d.seq + '-' + Date.now(), type: 'scene.sync', session: 'hub', ts: Date.now(), perm: [], payload: d.snapshot }); },
      onGrants: function (g) { rt.setGrants(g); },
      onState: function (s) { gemM.uniforms.uC.value.setHex(stateTok[s] || 0x3a6fb0); } });
    uplink.start();
  }
  globalThis.__hamzaRT = { runtime: rt, session: session, transport: uplink, onEvent: onEvent }; (globalThis.__hamzaRTs = globalThis.__hamzaRTs || {})[ctx.env.id] = globalThis.__hamzaRT;   // console and test handle, one per environment instance

  var api = {
    focusY: 0.6, grade: { bloom: CFG.bloom, grain: CFG.grain },
    applySetting: function (id, v) { var n = parseFloat(v); if (!isFinite(n)) return false; if (id === 'shader.bloom') { api.grade.bloom = n; return true; } if (id === 'shader.grain') { api.grade.grain = n; return true; } if (id === 'shader.pulse') { CFG.pulse = n; return true; } return false; },
    update: function (dt, t) { U.uT.value = t; if (U.uPulse.value > 0) { U.uPulse.value += dt * 0.9 * CFG.pulse; if (U.uPulse.value >= 1) U.uPulse.value = 0; } gem.rotation.y += dt * 0.5; rt.tick(dt); },
    dispose: function () { disposed = true; try { uplink && uplink.close(); } catch (x) {} rt.dispose(); Object.keys(domIds).forEach(function (k) { try { WSP.unmount(k); } catch (x) {} }); Object.keys(cards).forEach(function (k) { dropCard(cards[k]); }); ctx.group.remove(root); geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); }); if (globalThis.__hamzaRT && globalThis.__hamzaRT.runtime === rt) delete globalThis.__hamzaRT; if (globalThis.__hamzaRTs) delete globalThis.__hamzaRTs[ctx.env.id]; }
  };
  /* v1.cine (Banna, 29 Nov 2026): arrival film + parallax depth from vendor/lib/cine/cine-rig.js. Settings: camera.filmEnabled, camera.filmSpeed. The stage plays it once on arrival; it never runs on an event. */
  (function () {
    var cd = null, gone = false, u = api.update, d = api.dispose;
    var sv2 = function (id, def) { try { var m = ctx.env.settings, o = m && m.objects && m.objects.filter(function (x) { return x.id === id; })[0]; return o && o.value !== undefined ? o.value : def; } catch (e) { return def; } };
    api.update = function (dt, t) { if (u) u.call(api, dt, t); if (cd) cd.update(dt, t); };
    api.dispose = function () { gone = true; if (cd) { cd.dispose(); cd = null; } if (d) d.call(api); };
    ctx.need(['cine/cine-rig.js']).then(function () {
      if (gone || !window.HamzaCine) return;
      cd = window.HamzaCine.depth(T, root, { color: 0xb4ddff, radius: 4.4, still: false });
      if (sv2('camera.filmEnabled', true) !== false) api.film = window.HamzaCine.film(root, [
        { t: 0, p: [0, 3.6, 10.5], l: [0, 0.4, 0], fov: 48 },
        { t: 3.5, p: [-4.8, 1.5, 6.4], l: [-0.4, 0.6, 0], fov: 38, roll: 0.03, hap: 'tap' },
        { t: 6.5, p: [3.6, 1.7, 5.4], l: [0.2, 0.7, 0], fov: 36, roll: -0.03, hap: 'tap' },
        { t: 9.5, p: [0, 2.6, 8.6], l: [0, 0.6, 0], fov: 44, ease: 'settle', hap: 'scene' }], { speed: Number(sv2('camera.filmSpeed', 1)) || 1 });
    }).catch(function (e) { console.warn('hamza-runtime cine rig not loaded: ' + e.message); });
  })();
  return api;
});
