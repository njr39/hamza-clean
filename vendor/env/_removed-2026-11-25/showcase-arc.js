/* Arc Showcase: a glass shell, a lit disc with a central pedestal, light beams from the pedestal to an arc of poster
   stations (one per workflow step). Inspired by the UNMADE environment screenshot; own id, cobalt and ice-cyan palette. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), kill = [], R = 3.5, COBALT = 0x2f7bff, ICE = 0x7fe9ff;
  ctx.group.add(root);
  function own(x) { kill.push(x); return x; }
  var COL = { done: "#7fe9ff", working: "#7fe9ff", asking: "#ffb454", stopped: "#ff7d86", next: "#b4ddff" };
  var WORD = { done: "DONE", working: "WORKING", asking: "NEEDS TAREK", stopped: "STOPPED", next: "NEXT" };
  // lights
  root.add(new T.HemisphereLight(0xcfe6ff, 0x0a1830, 1.2));
  var key = new T.PointLight(ICE, 1.6, 12); key.position.set(0, 3, 0); root.add(key);
  // glass shell, brighter at grazing angles
  var shell = new T.Mesh(own(new T.SphereGeometry(4.3, 48, 32)), own(new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.FrontSide,
    uniforms: { c: { value: new T.Color(COBALT) } },
    vertexShader: "varying vec3 n;varying vec3 v;void main(){n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}",
    fragmentShader: "uniform vec3 c;varying vec3 n;varying vec3 v;void main(){float f=pow(1.-abs(dot(n,v)),2.6);gl_FragColor=vec4(c*1.3,.04+f*.5);}"
  })));
  root.add(shell);
  // disc platform: dark glossy top, glowing rim
  var disc = new T.Mesh(own(new T.CylinderGeometry(3.3, 3.4, .08, 72)), own(new T.MeshPhysicalMaterial({ clearcoat: .35, clearcoatRoughness: .25, color: 0x0b1626, metalness: .7, roughness: .28, emissive: COBALT, emissiveIntensity: .12 })));
  disc.position.y = -1.5; root.add(disc);
  var rim = new T.Mesh(own(new T.TorusGeometry(3.38, .022, 8, 120)), own(new T.MeshBasicMaterial({ color: ICE })));
  rim.rotation.x = Math.PI / 2; rim.position.y = -1.46; root.add(rim);
  var rim2 = new T.Mesh(own(new T.TorusGeometry(2.1, .01, 6, 100)), own(new T.MeshBasicMaterial({ color: COBALT, transparent: true, opacity: .6 })));
  rim2.rotation.x = Math.PI / 2; rim2.position.y = -1.46; root.add(rim2);
  // central pedestal and a simple standing figure
  var ped = new T.Mesh(own(new T.CylinderGeometry(.34, .38, .08, 40)), own(new T.MeshPhysicalMaterial({ clearcoat: .35, clearcoatRoughness: .2, color: 0xb4ddff, metalness: .6, roughness: .25, emissive: ICE, emissiveIntensity: .5 })));
  ped.position.y = -1.42; root.add(ped);
  var fm = own(new T.MeshStandardMaterial({ color: 0xb4ddff, metalness: .1, roughness: .55, transparent: true, opacity: .72, emissive: COBALT, emissiveIntensity: .25 }));
  var body = new T.Mesh(own(new T.CylinderGeometry(.15, .19, .9, 16)), fm);
  body.position.y = -.82; root.add(body);
  var head = new T.Mesh(own(new T.SphereGeometry(.14, 20, 16)), fm); head.position.y = -.2; root.add(head);
  // stations on an arc behind the pedestal
  var steps = ctx.env.workflow || [];
  if (!steps.length) steps = [{ title: ctx.env.name, detail: ctx.env.purpose || "" }];
  var N = steps.length, span = Math.PI * 1.15, st = [], beads = [];
  steps.forEach(function (s, i) {
    var n = i + 1, a = -Math.PI / 2 - span / 2 + (N > 1 ? i / (N - 1) : .5) * span, state = ctx.stepState(n);
    var x = Math.cos(a) * R, z = Math.sin(a) * R * .8 - .4;
    var pad = new T.Mesh(own(new T.BoxGeometry(.9, .06, .55)), own(new T.MeshPhysicalMaterial({ clearcoat: .35, clearcoatRoughness: .3, color: 0x15263c, metalness: .6, roughness: .3, emissive: COBALT, emissiveIntensity: .2 })));
    pad.position.set(x, -1.42, z); pad.rotation.y = -a - Math.PI / 2; root.add(pad);
    var card = ctx.card(s.title || ("Step " + n), s.detail || "", { kicker: n + "  " + WORD[state], kickColor: COL[state], w: 1.25, h: 1.5 });
    card.position.set(x, -.5 + (i % 2) * .22, z); root.add(card);
    // beam from the pedestal to the pad
    var mid = new T.Vector3(x * .5, -1.0 + .45, z * .5);
    var curve = new T.QuadraticBezierCurve3(new T.Vector3(0, -1.38, 0), mid, new T.Vector3(x, -1.38, z));
    var beam = new T.Mesh(own(new T.TubeGeometry(curve, 40, .016, 6, false)), own(new T.MeshBasicMaterial({ color: ICE, transparent: true, opacity: .75 })));
    root.add(beam);
    var bead = new T.Mesh(own(new T.SphereGeometry(.05, 10, 8)), own(new T.MeshBasicMaterial({ color: 0xffffff }))); root.add(bead);
    beads.push({ b: bead, c: curve, o: i * .13 });
    st.push({ card: card, pad: pad, state: state, s: s, n: n });
  });
  // v1.95 (Banna, 24 Nov 2026): curved glass ribbon under the arc of cards (strip sampled on the same ellipse as the pads), custom GLSL, settings from vendor/env/showcase-arc.settings.json.
  var cfg = { ribbonOn: true, ribbonColour: "#7fe9ff", ribbonGlow: 0.5, padClearcoat: 0.35 }, ribbonU = { uC: { value: new T.Color(cfg.ribbonColour) }, uT: { value: 0 }, uG: { value: cfg.ribbonGlow } }, ribbon = null, gone = false;
  (function () {
    var SEG = 96, pos = [], uv = [], idx = [], a0 = -Math.PI / 2 - span / 2 - .12, a1 = -Math.PI / 2 + span / 2 + .12, y0 = -1.32, y1 = -.98;
    for (var i = 0; i <= SEG; i++) { var a = a0 + (a1 - a0) * i / SEG, x = Math.cos(a) * (R + .3), z = Math.sin(a) * (R + .3) * .8 - .4; pos.push(x, y0, z, x, y1, z); uv.push(i / SEG, 0, i / SEG, 1); if (i < SEG) { var k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    var g = own(new T.BufferGeometry()); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    var m = own(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: ribbonU,
      vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "uniform vec3 uC;uniform float uT;uniform float uG;varying vec2 vUv;void main(){float e=smoothstep(0.,.18,vUv.y)*smoothstep(1.,.82,vUv.y);float rim=1.-e;float run=smoothstep(.12,0.,abs(fract(vUv.x*4.-uT*.1)-.5)-.36);float ends=smoothstep(0.,.06,vUv.x)*smoothstep(1.,.94,vUv.x);float a=(.07+rim*.5+run*.22)*ends;gl_FragColor=vec4(uC*(1.+uG*(.5+run)),a);}" }));
    ribbon = new T.Mesh(g, m); ribbon.renderOrder = -1; ribbon.userData.noPick = true; root.add(ribbon);
  })();
  try { if (ctx.settings) ctx.settings().then(function (c) { if (gone) return; for (var k in cfg) if (c[k] !== undefined) cfg[k] = c[k];
    try { ribbonU.uC.value.set(cfg.ribbonColour); } catch (e) {} ribbonU.uG.value = +cfg.ribbonGlow || 0; ribbon.visible = !!cfg.ribbonOn;
    st.forEach(function (x) { x.pad.material.clearcoat = +cfg.padClearcoat; }); }); } catch (e) {}
  var poll = 0;
  return {
    update: function (dt, t) {
      poll += dt;
      key.intensity = 1.5 + Math.sin(t * 1.6) * .3;
      rim2.rotation.z = t * .15; ribbonU.uT.value = t;
      st.forEach(function (x) { x.card.lookAt(ctx.camera.position); x.card.position.y += Math.sin(t * .9 + x.n) * .0007;
        x.pad.material.emissiveIntensity = (x.state === "working" || x.state === "asking") ? .5 + .4 * Math.abs(Math.sin(t * 3)) : .2; });
      beads.forEach(function (q) { q.b.position.copy(q.c.getPoint(((t * .35) + q.o) % 1)); });
      if (poll > 1) { poll = 0; st.forEach(function (x) { var ns = ctx.stepState(x.n); if (ns !== x.state) { x.state = ns;
        x.card.userData.repaint(x.s.title || ("Step " + x.n), x.s.detail || "", { kicker: x.n + "  " + WORD[ns], kickColor: COL[ns], w: 1.25, h: 1.5 }); } }); }
    },
    dispose: function () {
      gone = true; ctx.group.remove(root);
      st.forEach(function (x) { x.card.geometry.dispose(); x.card.material.map.dispose(); x.card.material.dispose(); });
      kill.forEach(function (k) { try { k.dispose(); } catch (_) {} });
    }
  };
});
