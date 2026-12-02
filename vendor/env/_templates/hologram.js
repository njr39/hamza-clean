/* HAMZA environment template: hologram. A holographic agent that lives in an environment: it walks to the station that is
   working, builds there (a beam and particles from its hands), and carries a floating screen with the real output of the live
   brief (the first page of the latest finished step, from the checkpoint) and a progress ring at its feet.
   Use from a scene file:
     ctx.template("hologram", { name: "El Generator", code: "EG", role: "orchestrating UNMADE", stations: [Vector3...], target: function () { return Vector3 or null; } })
       .then(function (h) { holo = h; });   then call holo.update(dt, t) every frame and holo.dispose() on dispose.
   opts.model: a NASA model name for the body (default "astronaut"); if it cannot load, a built figure is used. */
(function () {
  window.HAMZA_TEMPLATES = window.HAMZA_TEMPLATES || {};
  window.HAMZA_TEMPLATES.hologram = function (ctx, o) {
    var T = ctx.THREE, root = new T.Group(), body = new T.Group(), kill = [], CYAN = new T.Color(0x5ee1ff), AMBER = new T.Color(0xffb454);
    var stations = (o.stations || []).map(function (p) { return p.clone ? p.clone() : new T.Vector3(p.x, p.y || 0, p.z); });
    var home = new T.Vector3(0, 0, 0), still = false;
    // v2 (Banna, 30 Nov 2026) audio reactivity: one shared level uniform, 0..1, read from the agent voice analyser (window.__hamza.avatar.state().level) and smoothed here; 0 when nobody speaks
    var audioU = { value: 0 }, audioRaw = 0;
    function readAudio(dt) { var v = 0; try { var av = window.__hamza && window.__hamza.avatar; if (av && av.state) { var st = av.state(); v = st && st.speaking ? Math.min(1, Math.max(0, +st.level || 0)) : 0; } } catch (_) { v = 0; } if (still) v *= 0.3; audioRaw = v; audioU.value += (v - audioU.value) * Math.min(1, dt * (v > audioU.value ? 18 : 5)); }
    try { still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    ctx.group.add(root); root.add(body); root.position.copy(home);
    function own(x) { kill.push(x); return x; }

    // the hologram look: fresnel rim, scanlines, a little flicker
    var holoMat = own(new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uColor: { value: CYAN.clone() }, uAlpha: { value: 0.85 }, uAudio: audioU },
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vY = wp.y; vN = normalize(normalMatrix * normal); vec4 mv = viewMatrix * wp; vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uTime; uniform vec3 uColor; uniform float uAlpha; uniform float uAudio; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0 - 0.7 * uAudio); float scan = 0.55 + 0.45 * step(0.5, fract(vY * (38.0 + 22.0 * uAudio) - uTime * (1.6 + 3.2 * uAudio))); float flick = 0.92 + (0.08 + 0.1 * uAudio) * sin(uTime * 23.0); float a = (0.18 + 0.82 * f) * scan * flick * uAlpha * (1.0 + 0.35 * uAudio); gl_FragColor = vec4(uColor * (0.6 + 0.9 * f + 0.9 * uAudio * f), a); }',
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide
    }));
    function built() {   // a figure from simple shapes, used until (or instead of) the model
      var g = new T.Group(), parts = [[new T.SphereGeometry(0.13, 20, 16), 0, 1.02, 0], [new T.CylinderGeometry(0.16, 0.12, 0.42, 16), 0, 0.72, 0],
        [new T.CylinderGeometry(0.05, 0.045, 0.4, 10), -0.21, 0.72, 0], [new T.CylinderGeometry(0.05, 0.045, 0.4, 10), 0.21, 0.72, 0],
        [new T.CylinderGeometry(0.065, 0.05, 0.48, 10), -0.08, 0.26, 0], [new T.CylinderGeometry(0.065, 0.05, 0.48, 10), 0.08, 0.26, 0]];
      parts.forEach(function (q) { var m = new T.Mesh(own(q[0]), holoMat); m.position.set(q[1], q[2], q[3]); g.add(m); });
      return g;
    }
    var glbRig = null;
    // 2 Dec 2026 (39): clips from any rig are found by name pattern, so Meshy names ("Armature|Idle|baselayer", "Armature|Stand_and_Chat|...") work too
    function glbFind(n) { if (!glbRig) return null; var re = { Idle: /idle/i, Interact: /chat|talk|gesture|interact|use_item/i, Walk: /walk/i }[n]; if (!re) return null; for (var k in glbRig.acts) if (re.test(k)) return glbRig.acts[k]; return null; }
    function glbSet(n) { if (!glbRig) return; var want = glbRig.acts[n] || glbRig.acts[{ Idle: 'Unarmed_Idle', Interact: 'Use_Item', Walk: 'Walking_B' }[n]] || glbFind(n); if (!want || glbRig.cur === n) return; var prev = glbRig.acts[glbRig.cur] || glbRig.acts[{ Idle: 'Unarmed_Idle' }[glbRig.cur]]; glbRig.cur = n; want.reset().setLoop(T.LoopRepeat, Infinity).fadeIn(0.3).play(); if (prev && prev !== want) prev.fadeOut(0.3); }
    var figure = built(), video = null, vidTex = null, vidMat = null, vidPlane = null; body.add(figure);
    if (o.video) figure.visible = false;   // v1.27 a filmed person never shows the stand-in figure: until the video plays, nothing is drawn
    if (o.video) {
      // a filmed person as a hologram: the video holds the colour on the left half and the cut-out mask on the right half
      video = document.createElement("video"); video.muted = true; video.defaultMuted = true; video.autoplay = true; video.setAttribute("muted", ""); video.setAttribute("autoplay", ""); video.setAttribute("playsinline", ""); video.setAttribute("webkit-playsinline", ""); video.src = o.video; video.loop = true; video.playsInline = true; video.setAttribute("playsinline", ""); video.crossOrigin = "anonymous"; video.preload = "auto";
      vidTex = new T.VideoTexture(video); vidTex.minFilter = T.LinearFilter; vidTex.magFilter = T.LinearFilter; vidTex.generateMipmaps = false;
      vidMat = own(new T.ShaderMaterial({
        uniforms: { uMap: { value: vidTex }, uTime: { value: 0 }, uTint: { value: new T.Color(0x9fd8ff) }, uAlpha: { value: 0.95 }, uDepth: { value: 0.13 }, uSide: { value: 1 }, uSlice: { value: 1 }, uHead: { value: 0.11 }, uAsp: { value: 0.5167 }, uAudio: audioU },
        // v1.6 (28 Nov 2026): a body with depth, not a flat card. Each vertex reads the cut-out mask around it and pushes out by how deep inside the silhouette it is, so the torso and head round out and the edges meet in a thin rim. uSide +1 front shell, -1 back shell, 0..1 inner slices.
        vertexShader: 'uniform sampler2D uMap; uniform float uDepth; uniform float uSide; varying vec2 vUv; varying float vIn;' +
          'uniform float uHead; uniform float uAsp;' +
          'float mkr(vec2 q){ q = clamp(q, vec2(0.001), vec2(0.999)); return texture2D(uMap, vec2(0.5 + q.x * 0.5, q.y)).r; }' +
          'vec4 crown(float x, float vy){ float lo = 2.0, hi = -1.0; for (int i = 0; i < 40; i++){ float xs = (float(i) + 0.5) / 40.0; if (mkr(vec2(xs, 0.992)) > 0.5){ lo = min(lo, xs); hi = max(hi, xs); } }' +
          ' if (hi < lo) return vec4(0.0); float c = 0.5 * (lo + hi), w = 0.5 * (hi - lo) + 0.004, ch = w * uAsp * 0.78; float dx = (x - c) / w, dy = (vy - 1.0) / ch;' +
          ' float r = dx * dx + dy * dy; return vec4(1.0 - smoothstep(0.8, 1.0, r), c, clamp(1.0 - r, 0.0, 1.0), w); }' +
          'float mk(vec2 q){ float vy = q.y * (1.0 + uHead); if (vy <= 1.0) return mkr(vec2(q.x, vy)); return crown(q.x, vy).x; }' +
          'void main(){ vUv = uv; float s = 0.0; float r1 = 0.035, r2 = 0.075; for (int i = 0; i < 8; i++){ float a = float(i) * 0.7854; vec2 d = vec2(cos(a), sin(a) * 0.52); s += mk(uv + d * r1) + mk(uv + d * r2); }' +
          ' s = clamp((s / 16.0 + mk(uv)) * 0.5, 0.0, 1.0); vIn = s; float z = uDepth * sqrt(s) * uSide; vec3 p = position; p.z += z;' +
          ' gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
        fragmentShader: 'uniform sampler2D uMap; uniform float uTime; uniform vec3 uTint; uniform float uAlpha; uniform float uSlice; varying vec2 vUv; varying float vIn;' +
          'uniform float uHead; uniform float uAsp; uniform float uAudio;' +
          'float mkr(vec2 q){ q = clamp(q, vec2(0.001), vec2(0.999)); return texture2D(uMap, vec2(0.5 + q.x * 0.5, q.y)).r; }' +
          'vec4 crown(float x, float vy){ float lo = 2.0, hi = -1.0; for (int i = 0; i < 40; i++){ float xs = (float(i) + 0.5) / 40.0; if (mkr(vec2(xs, 0.992)) > 0.5){ lo = min(lo, xs); hi = max(hi, xs); } }' +
          ' if (hi < lo) return vec4(0.0); float c = 0.5 * (lo + hi), w = 0.5 * (hi - lo) + 0.004, ch = w * uAsp * 0.78; float dx = (x - c) / w, dy = (vy - 1.0) / ch;' +
          ' float r = dx * dx + dy * dy; return vec4(1.0 - smoothstep(0.8, 1.0, r), c, clamp(1.0 - r, 0.0, 1.0), w); }' +
          'float mk(vec2 q){ float vy = q.y * (1.0 + uHead); if (vy <= 1.0) return mkr(vec2(q.x, vy)); return crown(q.x, vy).x; }' +
          'void main(){ float vy = vUv.y * (1.0 + uHead); vec3 col; float a;' +
          ' if (vy <= 1.0){ col = texture2D(uMap, vec2(vUv.x * 0.5, vy)).rgb; a = texture2D(uMap, vec2(0.5 + vUv.x * 0.5, vy)).r; }' +
          ' else { vec4 k = crown(vUv.x, vy); a = k.x; vec3 av = vec3(0.0); for (int j = 0; j < 12; j++){ float xs = k.y - k.w * 0.7 + k.w * 1.4 * (float(j) + 0.5) / 12.0; av += texture2D(uMap, vec2(clamp(xs, 0.0, 1.0) * 0.5, 0.975)).rgb; } av /= 12.0;' +
          ' vec3 edge = texture2D(uMap, vec2(clamp(vUv.x, 0.0, 1.0) * 0.5, 0.985)).rgb; float t = smoothstep(0.0, 0.7, k.z < 1.0 ? (vy - 1.0) / max(k.w * uAsp * 0.78, 0.001) : 0.0); col = mix(edge, av, t) * (1.0 - 0.18 * t * (1.0 - k.z)); }' +
          ' float l = dot(col, vec3(0.299, 0.587, 0.114)); l = pow(l, 0.75) * 1.35;' +
          ' float scan = 0.82 + (0.18 + 0.12 * uAudio) * step(0.5, fract(vUv.y * (260.0 + 80.0 * uAudio) - uTime * (2.0 + 3.0 * uAudio))); float band = 0.92 + 0.08 * sin(vUv.y * 9.0 - uTime * (3.0 + 4.0 * uAudio)); float flick = 0.95 + (0.05 + 0.06 * uAudio) * sin(uTime * 31.0);' +
          ' float edge = smoothstep(0.15, 0.6, a) - smoothstep(0.6, 1.0, a);' +
          ' float rim = pow(clamp(1.0 - vIn, 0.0, 1.0), 2.0);' +
          ' vec3 h = uTint * (0.35 + 1.15 * l) + uTint * edge * (0.8 + 0.9 * uAudio) + uTint * rim * (0.25 + 0.9 * uAudio);' +
          ' float top = 1.0; h *= 0.82 + 0.3 * vIn;'+
          ' gl_FragColor = vec4(h * scan * band, a * top * uAlpha * uSlice * flick * (0.86 + 0.14 * scan)); }',
        transparent: true, depthWrite: false, side: T.DoubleSide }));
      var hgt = o.height || 1.75, asp = o.aspect || 0.42, HR = 0.11, vGeo = own(new T.PlaneGeometry(hgt * asp, hgt * (1 + HR), 48, 110));   // v1.61 headroom: the source video cuts his head, the crown above the cut is rebuilt in the shader
      vidPlane = new T.Group(); vidPlane.position.y = hgt * (1 + HR) / 2 + 0.02;
      [[1, 1, 3], [-1, 1, 1], [0.5, 0.35, 2], [0, 0.3, 2], [-0.5, 0.35, 2]].forEach(function (L) {   // front shell, back shell, three inner slices
        var mt = own(vidMat.clone()); mt.uniforms.uMap = vidMat.uniforms.uMap; mt.uniforms.uTime = vidMat.uniforms.uTime; mt.uniforms.uAlpha = vidMat.uniforms.uAlpha; mt.uniforms.uTint = vidMat.uniforms.uTint; mt.uniforms.uDepth = vidMat.uniforms.uDepth; mt.uniforms.uHead = vidMat.uniforms.uHead; mt.uniforms.uAsp = vidMat.uniforms.uAsp; mt.uniforms.uAudio = audioU;
        mt.uniforms.uSide = { value: L[0] }; mt.uniforms.uSlice = { value: L[1] }; mt.side = L[0] < 0 ? T.BackSide : L[0] > 0.9 ? T.FrontSide : T.DoubleSide;
        var mm = new T.Mesh(vGeo, mt); mm.renderOrder = L[2]; mm.frustumCulled = false; vidPlane.add(mm); });
      video.addEventListener("loadedmetadata", function () { if (video.videoWidth && video.videoHeight) { var real = (video.videoWidth / 2) / video.videoHeight; vidPlane.scale.x = real / asp; vidMat.uniforms.uAsp.value = real; } });   // the video's own shape, never stretched
      var start = function () { var p = video.play(); if (p && p.catch) p.catch(function () {}); };
      var swapIn = function () { if (figure === vidPlane) return; body.remove(figure); figure = vidPlane; body.add(vidPlane); start(); };
      ["loadeddata", "canplay", "playing"].forEach(function (ev) { video.addEventListener(ev, swapIn); });
      document.addEventListener("pointerdown", start, { once: true }); start();
    } else if (o.glb) {
      // 2 Dec 2026 (Banna): a REAL rigged 3D human, solid front and back. opts.glb = url of a skinned GLB with Idle / Interact / Walking clips. Hologram look on the mesh: fresnel rim #5ee1ff, scanlines 2% moving up, body 60% opacity with depth write ON.
      var gU = { uTime: { value: 0 }, uRim: { value: new T.Color(0x5ee1ff) } }, gMat = own(new T.MeshStandardMaterial({ color: 0x2a7f9a, roughness: 0.6, metalness: 0.0, transparent: true, opacity: 0.6, depthWrite: true, side: T.FrontSide }));
      gMat.onBeforeCompile = function (sh) { sh.uniforms.uTime = gU.uTime; sh.uniforms.uRim = gU.uRim;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHoloY;').replace('#include <project_vertex>', '#include <project_vertex>\nvHoloY = (modelMatrix * vec4(transformed, 1.0)).y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHoloY; uniform float uTime; uniform vec3 uRim;')
          .replace('#include <dithering_fragment>', 'float hf = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.2); float hs = 0.98 + 0.02 * step(0.5, fract(vHoloY * 46.0 - uTime * 0.9)); gl_FragColor.rgb = (gl_FragColor.rgb * 0.9 + uRim * hf * 1.15) * hs; gl_FragColor.a = clamp(0.6 + hf * 0.22, 0.55, 0.82);\n#include <dithering_fragment>'); };
      ctx.need(['GLTFLoader']).then(function () { return new Promise(function (res, rej) { new T.GLTFLoader().load(o.glb, res, undefined, rej); }); }).then(function (gl) {
        var m = gl.scene, hide = o.hide || [];
        m.traverse(function (x) { if (hide.indexOf(x.name) >= 0) x.visible = false; if (x.isMesh && x.visible) { x.frustumCulled = false;
          if (o.realMat && x.material) { var rm = x.material; own(rm); x.castShadow = true; rm.envMapIntensity = 0.35; /* 2 Dec 2026, 16:00 (39: "pull it and match the contrast"): the beige rig read near-white under the stage lights; exposure pulled to 58% and contrast lifted in the shader below */ rm.onBeforeCompile = function (sh) { sh.uniforms.uTime = gU.uTime; sh.uniforms.uRim = gU.uRim;   // 2 Dec 2026 (39: "realistic, the real character"): his own textures stay, a thin cyan rim marks him as the hologram
              sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec3 uRim;').replace('#include <dithering_fragment>', 'float hf = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.0); vec3 hc = gl_FragColor.rgb * 0.58; hc = (hc - 0.16) * 1.22 + 0.16; gl_FragColor.rgb = max(hc, 0.0) + uRim * hf * 0.45;\n#include <dithering_fragment>'); }; rm.needsUpdate = true; }
          else { x.material = gMat; x.castShadow = false; } } });
        var box = new T.Box3().setFromObject(m), bh = box.max.y - box.min.y;
        if (bh < 0.3) {   // 2 Dec 2026: a skinned GLB (Meshy rig, Armature scale 0.01) reports its bind-space box, about 100x too small; measure the skeleton instead (origin at the feet)
          m.updateMatrixWorld(true); var bb = new T.Box3(), bv = new T.Vector3(); m.traverse(function (x) { if (x.isBone) { x.getWorldPosition(bv); bb.expandByPoint(bv); } });
          if (!bb.isEmpty() && bb.max.y > 0.3) m.scale.setScalar((o.height || 1.75) / (bb.max.y * 1.02)); }
        else { var sc = (o.height || 1.75) / Math.max(0.01, bh); m.scale.setScalar(sc); box.setFromObject(m); m.position.y -= box.min.y; }
        body.remove(figure); figure = m; body.add(m); glbRig = { mixer: new T.AnimationMixer(m), acts: {}, cur: '', U: gU };
        (gl.animations || []).forEach(function (c) { glbRig.acts[c.name] = glbRig.mixer.clipAction(c); });
        (o.clips || []).forEach(function (u) { new T.GLTFLoader().load(u, function (g2) { if (!glbRig) return; (g2.animations || []).forEach(function (c) { if (!glbRig.acts[c.name]) glbRig.acts[c.name] = glbRig.mixer.clipAction(c); }); }, undefined, function (e) { console.warn('hologram clip: ' + (e && e.message || e)); }); });   // 2 Dec 2026: gesture and walk clips from the same rig
        glbSet('Idle'); }, function (e) { console.warn('hologram glb: ' + (e && e.message || e)); });
    } else ctx.model(o.model || "astronaut", 1.15).then(function (m) {
      m.traverse(function (x) { if (x.isMesh) { x.material = holoMat; } });
      var box = new T.Box3().setFromObject(m); m.position.y -= box.min.y; body.remove(figure); figure = m; body.add(m);
    }, function () { /* keep the built figure */ });

    // projector disc, light column, progress ring
    var disc = new T.Mesh(own(new T.CircleGeometry(0.42, 48)), own(new T.MeshBasicMaterial({ color: 0x5ee1ff, transparent: true, opacity: 0.18, depthWrite: false })));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.01; root.add(disc);
    var column = new T.Mesh(own(new T.CylinderGeometry(0.42, 0.42, 1.5, 32, 1, true)), own(new T.MeshBasicMaterial({ color: 0x5ee1ff, transparent: true, opacity: 0.06, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })));
    column.position.y = 0.75; root.add(column);
    var ringMat = own(new T.MeshBasicMaterial({ color: 0x5ee1ff, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false })), ring = null, ringVal = -1;
    var ringBase = new T.Mesh(own(new T.RingGeometry(0.5, 0.54, 64)), own(new T.MeshBasicMaterial({ color: 0xb4ddff, transparent: true, opacity: 0.25, side: T.DoubleSide, depthWrite: false })));
    ringBase.rotation.x = -Math.PI / 2; ringBase.position.y = 0.012; root.add(ringBase);
    function setRing(v) { v = Math.max(0, Math.min(1, v)); if (Math.abs(v - ringVal) < 0.001) return; ringVal = v; if (ring) { root.remove(ring); ring.geometry.dispose(); }
      if (v <= 0) { ring = null; return; } ring = new T.Mesh(new T.RingGeometry(0.5, 0.54, 64, 1, Math.PI / 2, -Math.PI * 2 * v), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.014; root.add(ring); }

    // name card and the output screen
    var label = ctx.card(o.name || "Agent", o.role || "", { kicker: (o.code || "") + "  HOLOGRAM", w: 1.1, h: 0.5 });
    label.position.set(0, 1.62, 0); root.add(label);
    var screen = new T.Mesh(own(new T.PlaneGeometry(0.62, 1.1)), own(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, side: T.DoubleSide, depthWrite: false })));
    screen.position.set(o.video ? 1.02 : 0.72, 1.0, 0); root.add(screen);
    var frame = new T.LineSegments(own(new T.EdgesGeometry(new T.PlaneGeometry(0.64, 1.12))), own(new T.LineBasicMaterial({ color: 0x5ee1ff, transparent: true, opacity: 0.0 })));
    screen.add(frame);
    var caption = ctx.card("Waiting for a brief", "Give UNMADE a brief and the work shows here as it is made.", { kicker: "OUTPUT", w: 1.0, h: 0.46 });
    caption.position.set(o.video ? 1.02 : 0.72, 0.3, 0); root.add(caption);
    if (o.video) [disc, column, ringBase, label, screen, caption].forEach(function (m) { m.visible = false; });
    var shown = "", capKey = "", texLoader = new T.TextureLoader(), screenTex = null;
    function showThumb(url) { if (url === shown) return; shown = url; if (!url) { screen.material.opacity = 0; frame.material.opacity = 0; return; }
      texLoader.load(url, function (tx) { if (shown !== url) { tx.dispose(); return; } if (screenTex) screenTex.dispose(); screenTex = tx; screen.material.map = tx; screen.material.needsUpdate = true; screen.material.opacity = 0.95; frame.material.opacity = 0.8; }, undefined, function () {}); }

    // the build beam and its particles
    var beamGeo = own(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()])), beam = new T.Line(beamGeo, own(new T.LineBasicMaterial({ color: 0x5ee1ff, transparent: true, opacity: 0 })));
    ctx.group.add(beam);
    var N = 40, pPos = new Float32Array(N * 3), pGeo = own(new T.BufferGeometry()); pGeo.setAttribute("position", new T.BufferAttribute(pPos, 3));
    var sparks = new T.Points(pGeo, own(new T.PointsMaterial({ color: 0xb4ddff, size: 0.05, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })));
    ctx.group.add(sparks);

    var throwT = 0, flying = [], hop = { t: 0, inT: 1 };
    var patrol = 0, patrolT = 0, want = home.clone(), tmp = new T.Vector3(), hand = new T.Vector3(), cam = new T.Vector3(), lastPoll = 99, mode = "idle";
    function nearest(p) { if (!p) return null; if (!o.video) return p.clone().multiplyScalar(0.62);   // stand inside the ring, in front of the station
      var r = new T.Vector3(p.x, 0, p.z), tg = new T.Vector3(-r.z, 0, r.x).normalize(); return r.clone().multiplyScalar(0.98).addScaledVector(tg, 0.62); }   // the filmed person stands beside the station's frames, never hidden behind them
    return {
      update: function (dt, t) {
        readAudio(dt); holoMat.uniforms.uTime.value = t; if (vidMat) vidMat.uniforms.uTime.value = t;
        // where to go: the working station, else walk the line slowly
        var tgt = o.target ? o.target() : null;
        if (tgt) { want.copy(nearest(tgt)); mode = "build"; }
        else if (stations.length) { patrolT += dt; if (patrolT > (o.video ? 14 : 7)) { patrolT = 0; patrol = (patrol + 1) % stations.length; } want.copy(nearest(stations[patrol])); mode = "walk"; }
        if (o.center) want.copy(o.center);   // v1.27 he stays in the middle of the world and turns to the screens he is working on
        tmp.copy(want).sub(root.position); tmp.y = 0; var d = tmp.length(), moving = d > 0.05;
        if (moving && o.video) {   // a filmed person never slides: he fades out where he stands and appears at the next station, like a hologram re-projecting
          hop.t += dt; var fadeOut = Math.min(1, hop.t / 0.45); if (vidMat) vidMat.uniforms.uAlpha.value = 0.95 * (1 - fadeOut);
          if (hop.t >= 0.45) { root.position.copy(want); d = 0; moving = false; hop.t = 0; hop.inT = 0; } }
        else if (moving && !still) { var step = Math.min(d, dt * 0.9); root.position.addScaledVector(tmp.normalize(), step); body.rotation.y = Math.atan2(tmp.x, tmp.z); }
        else if (moving && still) { root.position.copy(want); }
        if (o.video) { body.position.y = 0; if (!moving && vidMat) { hop.inT = Math.min(1, hop.inT + dt / 0.6); vidMat.uniforms.uAlpha.value = 0.95 * hop.inT; } }
        else if (glbRig) { body.position.y = 0; glbRig.U.uTime.value = t; /* 2 Dec 2026 (39): his 15-second loop */ glbSet(moving && !still ? 'Walk' : (o.loop ? ((t % o.loop) >= o.loop * 0.4 && (t % o.loop) < o.loop * 0.8 ? 'Interact' : 'Idle') : (tgt && !moving ? 'Interact' : 'Idle'))); glbRig.mixer.update(still ? 0 : dt); }
        else body.position.y = still ? 0 : (moving ? Math.abs(Math.sin(t * 7)) * 0.03 : Math.sin(t * 1.5) * 0.015);
        if (!moving && tgt) { tmp.copy(tgt).sub(root.position); body.rotation.y = Math.atan2(tmp.x, tmp.z); }
        // building at the station: beam from the hands to the station, particles flowing along it
        var workAt = tgt || (o.video && stations.length ? stations[patrol] : null);   // always at work: at the working phase, or checking the next station on his round
        var building = !moving && (mode === "build" || (o.video && !!workAt));
        var asking = o.asking ? o.asking() : false;
        holoMat.uniforms.uColor.value.copy(asking ? AMBER : CYAN); if (glbRig) glbRig.U.uRim.value.copy(asking ? AMBER : CYAN);
        if (building) {
          hand.set(0, o.video ? 1.0 : 0.8, 0.18).applyAxisAngle(new T.Vector3(0, 1, 0), body.rotation.y).add(root.position);
          var a = beamGeo.attributes.position; a.setXYZ(0, hand.x, hand.y, hand.z); a.setXYZ(1, workAt.x, 0.35, workAt.z); a.needsUpdate = true;
          beam.material.opacity = o.video ? 0 : 0.35 + 0.25 * Math.sin(t * 9); sparks.material.opacity = o.video ? 0 : 0.9;
          for (var i = 0; i < N; i++) { var u = ((t * 0.6) + i / N) % 1; pPos[i * 3] = hand.x + (workAt.x - hand.x) * u + Math.sin(i * 7.1 + t * 3) * 0.03; pPos[i * 3 + 1] = hand.y + (0.35 - hand.y) * u; pPos[i * 3 + 2] = hand.z + (workAt.z - hand.z) * u + Math.cos(i * 5.3 + t * 3) * 0.03; }
          pGeo.attributes.position.needsUpdate = true;
        } else { beam.material.opacity = 0; sparks.material.opacity = 0; }
        // the real output and the progress, from the live checkpoint
        lastPoll += dt;
        if (lastPoll > 1) { lastPoll = 0; var cp = ctx.checkpoint && ctx.checkpoint();
          if (cp && cp.steps && cp.steps.length) {
            var withThumb = cp.steps.filter(function (s) { return s.thumb; }), latest = withThumb[withThumb.length - 1], cur = cp.steps.find(function (s) { return s.state === "working" || s.state === "asking"; }) || latest || cp.steps[cp.steps.length - 1];
            showThumb(cp.deck && cp.deck.thumb && cp.done === cp.total ? ctx.media(cp.deck.thumb) : latest ? ctx.media(latest.thumb) : "");
            if (!o.video) setRing(cp.total ? cp.done / cp.total : 0);
            var key = (cur && cur.n) + "|" + (cur && cur.state) + "|" + cp.done;
            if (key !== capKey) { capKey = key; var word = { done: "DONE", working: "WORKING", asking: "NEEDS TAREK", stopped: "STOPPED", blocked: "BLOCKED", next: "NEXT" };
              caption.userData.repaint((cur ? cur.name : "") + (cur && cur.headline ? ": " + cur.headline : ""), "Step " + (cur ? cur.n : 0) + " of " + cp.total + ". " + cp.done + " done." + (cp.project ? " " + cp.project : ""),
                { kicker: "OUTPUT  " + (cur ? word[cur.state] || "" : ""), kickColor: cur && cur.state === "asking" ? "#ffb454" : cur && cur.state === "blocked" ? "#ff7d86" : "#5ee1ff", w: 1.0, h: 0.46 }); }
          } else { setRing(0); showThumb(""); }
        }
        ctx.camera.getWorldPosition(cam); label.lookAt(cam); caption.lookAt(cam); screen.lookAt(cam);
        if (figure === vidPlane && vidPlane && o.center && workAt) {   // in the middle: he turns, slowly, to face the station's screens
          var fy = Math.atan2(workAt.x - root.position.x, workAt.z - root.position.z), dy = fy - body.rotation.y;
          dy = Math.atan2(Math.sin(dy), Math.cos(dy)); body.rotation.y += still ? dy : dy * Math.min(1, dt * 1.6); }
        else if (figure === vidPlane && vidPlane) { var bw = new T.Vector3(); root.getWorldPosition(bw); body.rotation.y = Math.atan2(cam.x - bw.x, cam.z - bw.z); }   // the filmed hologram always faces the viewer, standing upright
        // like a Jarvis desk: while building, the current output leaves his hands as a small panel and lands in the station
        if (building && screenTex && workAt) { throwT += dt; if (throwT > 3.2) { throwT = 0; var pm = new T.Mesh(new T.PlaneGeometry(0.22, 0.39), new T.MeshBasicMaterial({ map: screenTex, transparent: true, opacity: 0.95, side: T.DoubleSide, depthWrite: false }));
          pm.position.copy(hand); ctx.group.add(pm); flying.push({ m: pm, from: hand.clone(), to: new T.Vector3(workAt.x, 0.6, workAt.z), u: 0 }); } }
        for (var fi = flying.length - 1; fi >= 0; fi--) { var fl = flying[fi]; fl.u += dt / 1.3; var e = Math.min(1, fl.u), ee = e * e * (3 - 2 * e);
          fl.m.position.lerpVectors(fl.from, fl.to, ee); fl.m.position.y += Math.sin(e * Math.PI) * 0.5; fl.m.lookAt(cam); fl.m.material.opacity = 0.95 * (1 - Math.max(0, e - 0.85) / 0.15);
          if (fl.u >= 1) { ctx.group.remove(fl.m); fl.m.geometry.dispose(); fl.m.material.dispose(); flying.splice(fi, 1); } }
        column.material.opacity = 0.05 + 0.03 * Math.sin(t * 2) + 0.07 * audioU.value; disc.material.opacity = 0.18 + 0.2 * audioU.value;
      },
      dispose: function () {
        flying.forEach(function (fl) { ctx.group.remove(fl.m); fl.m.geometry.dispose(); fl.m.material.dispose(); });
        if (video) { try { video.pause(); video.removeAttribute("src"); video.load(); } catch (_) {} } if (vidTex) vidTex.dispose();
        ctx.group.remove(root); ctx.group.remove(beam); ctx.group.remove(sparks);
        [label, caption].forEach(function (c) { c.geometry.dispose(); if (c.material.map) c.material.map.dispose(); c.material.dispose(); });
        if (ring) ring.geometry.dispose(); if (screenTex) screenTex.dispose();
        figure.traverse(function (m) { if (m.isMesh && m.geometry) m.geometry.dispose(); });
        kill.forEach(function (k) { try { k.dispose(); } catch (_) {} });
      }
    };
  };
})();
