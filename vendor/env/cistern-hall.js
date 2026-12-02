/* THE CISTERN (Banna, 2 Dec 2026). Own environment, own id (cistern-hall), tethered to Core by the Elastic field (world.json -> Elastic.addEnvironment).
   Reference: the newest attachment in deliverables/_inbox (concrete hall, pillars, long shafts of light, one figure). Assumed to be Nida's image; owner Nida/Karsa to confirm.
   Build: pillar forest, slab ceiling with beams and skylights, concrete floor (procedural DataTexture bump + roughness, no DOM), abstract generated silhouette figure (not a real person).
   Custom GLSL: (1) volumetric light shafts (soft edge, streaks, dust shimmer), (2) floating dust points, (3) floor light patches, (4) camera film grain + vignette pass.
   Camera rig: GSAP + CustomEase timeline moves the hall's dolly group in four beats (establish, glide in, hold on the figure, pull back). The shared stage camera is never touched or reset.
   Post: the stage's own bloom/grade acts on the emissive shafts; grain + vignette here are this scene's own pass. NO depth of field and NO SSAO in this file.
   Settings: vendor/env/cistern-hall.settings.json via ctx.env.settings, read every frame so double-click edits show at once. Not tested on a real screen. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(), dolly = new T.Group(); ctx.group.add(root); root.add(dolly);
  var geos = [], mats = [], texs = [], disposed = false, tl = null, grainMesh = null;
  function G(g) { geos.push(g); return g; }
  function M(m) { mats.push(m); return m; }
  function S() { return ctx.env.settings || {}; }
  function sv(id, d) { var v = S()[id]; return v === undefined || v === null ? d : v; }
  function nv(id, d) { var v = parseFloat(sv(id, d)); return isNaN(v) ? d : v; }
  function hexc(v, d) { try { return new T.Color(v || d); } catch (e) { return new T.Color(d); } }

  // ---------- procedural concrete maps (canvas, no external files) ----------
  function noiseTex(size, grain, base) {
    var d = new Uint8Array(size * size * 4), i, v;
    for (i = 0; i < size * size; i++) { v = Math.max(0, Math.min(255, base + (Math.random() - 0.5) * grain)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
    var t = new T.DataTexture(d, size, size, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearFilter; t.needsUpdate = true; texs.push(t); return t;
  }
  var bump = noiseTex(256, 120, 128), rough = noiseTex(256, 50, 200); bump.repeat.set(3, 3); rough.repeat.set(3, 3);
  var concrete = M(new T.MeshStandardMaterial({ color: hexc(sv("colour.concrete", "#6F7780"), "#6F7780"), roughness: 0.92, metalness: 0.02, bumpMap: bump, bumpScale: 0.5, roughnessMap: rough }));
  var floorMat = M(new T.MeshStandardMaterial({ color: 0x4a5057, roughness: 0.7, metalness: 0.08, bumpMap: bump, bumpScale: 0.4, roughnessMap: rough }));
  var darkMat = M(new T.MeshStandardMaterial({ color: 0x1a1e23, roughness: 0.95, metalness: 0.02, bumpMap: bump, bumpScale: 0.4 }));
  var skyMat = M(new T.MeshBasicMaterial({ color: 0xdff2ff }));

  function box(w, h, d, m, x, y, z, p) { var o = new T.Mesh(G(new T.BoxGeometry(w, h, d)), m); o.position.set(x, y, z); (p || dolly).add(o); return o; }

  // ---------- floor + ceiling + pillars ----------
  var floor = new T.Mesh(G(new T.CircleGeometry(7, 64)), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.y = -2; dolly.add(floor);
  var ceilY = 3.4;
  box(14, 0.5, 4.2, darkMat, 0, ceilY + 0.25, -4.9); box(14, 0.5, 4.2, darkMat, 0, ceilY + 0.25, 4.9);
  box(4.2, 0.5, 5.6, darkMat, -4.9, ceilY + 0.25, 0); box(4.2, 0.5, 5.6, darkMat, 4.9, ceilY + 0.25, 0);
  box(5.6, 0.5, 5.6, darkMat, 0, ceilY + 0.25, 0);   // centre slab; two skylights sit in the gaps below
  var gridXs = [-4.8, -1.6, 1.6, 4.8], gridZs = [-4.2, -0.8, 2.6];
  gridXs.forEach(function (px, ix) { gridZs.forEach(function (pz, iz) {
    if ((ix + iz) % 5 === 4) return;
    var h = ceilY + 2, o = box(0.62, h, 0.62, concrete, px, -2 + h / 2, pz); o.rotation.y = (ix * 3 + iz) * 0.01;
  }); });
  // cross beams (the lattice seen overhead in the reference)
  for (var b = -3; b <= 3; b++) { box(14, 0.22, 0.28, concrete, 0, ceilY - 0.12, b * 1.7); box(0.28, 0.22, 11, concrete, b * 2.3, ceilY - 0.12 + 0.0, 0); }
  // skylight glow quads under the ceiling gaps
  var skies = [{ x: -2.3, z: -1.4 }, { x: 2.7, z: 0.6 }], shafts = [], patches = [];

  // ---------- GLSL: light shaft ----------
  var shaftVS = "varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }";
  var shaftFS = [
    "uniform float uT; uniform vec3 uC; uniform float uI; varying vec2 vUv; varying vec3 vN; varying vec3 vV;",
    "float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }",
    "float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }",
    "void main(){",
    "  float edge=pow(abs(dot(normalize(vN),normalize(vV))),1.6);",
    "  float fall=smoothstep(1.,.05,vUv.y);",
    "  float streak=n(vec2(vUv.x*18.,vUv.y*2.-uT*.04))*.6+n(vec2(vUv.x*44.+uT*.05,vUv.y*4.))*.4;",
    "  float dust=n(vec2(vUv.x*60.,vUv.y*30.-uT*.18));",
    "  float a=(.25+.75*edge)*fall*(.5+.9*streak)*(.85+.3*dust)*uI*0.8;",
    "  gl_FragColor=vec4(uC*a,a*.7);",
    "}"].join("\n");
  function makeShaft(sx, sz, tx, tz, w) {
    var top = new T.Vector3(sx, ceilY, sz), bot = new T.Vector3(tx, -2, tz), dir = bot.clone().sub(top), len = dir.length();
    var m = M(new T.ShaderMaterial({ uniforms: { uT: { value: 0 }, uC: { value: hexc(sv("colour.light", "#CFE6F5"), "#CFE6F5") }, uI: { value: 0.9 } },
      vertexShader: shaftVS, fragmentShader: shaftFS, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    var cone = new T.Mesh(G(new T.CylinderGeometry(w * 0.5, w * 1.25, len, 40, 1, true)), m);
    cone.position.copy(top.clone().add(bot).multiplyScalar(0.5));
    cone.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), dir.clone().normalize());
    cone.renderOrder = 5; dolly.add(cone); shafts.push(m);
    // floor patch (rect of light, GLSL)
    var pm = M(new T.ShaderMaterial({ uniforms: { uT: { value: 0 }, uC: { value: hexc(sv("colour.light", "#CFE6F5"), "#CFE6F5") }, uI: { value: 0.9 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: "uniform float uT; uniform vec3 uC; uniform float uI; varying vec2 vUv; void main(){ vec2 d=abs(vUv-.5)*2.; float r=smoothstep(1.,.55,max(d.x,d.y*1.6)); float bar=.75+.25*sin(vUv.x*40.+uT*.2); gl_FragColor=vec4(uC*r*bar*uI*.3,r*.3); }",
      transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    var patch = new T.Mesh(G(new T.PlaneGeometry(w * 3.4, w * 1.5)), pm); patch.rotation.x = -Math.PI / 2; patch.position.set(tx, -1.97, tz); patch.renderOrder = 4; dolly.add(patch); patches.push(pm);
    // skylight glow quad
    var sk = new T.Mesh(G(new T.PlaneGeometry(w * 1.1, w * 1.1)), skyMat); sk.rotation.x = Math.PI / 2; sk.position.set(sx, ceilY - 0.02, sz); dolly.add(sk);
    // real light along the shaft
    var sp = new T.SpotLight(0xdff2ff, 2.2, 14, 0.5, 0.7, 1.6); sp.position.copy(top); sp.target.position.copy(bot); dolly.add(sp); dolly.add(sp.target);
    return sp;
  }
  var spots = [makeShaft(-2.3, -1.4, -4.1, 2.2, 1.6), makeShaft(2.7, 0.6, 3.6, 3.0, 1.4)];
  root.add(new T.HemisphereLight(0x8fa4b4, 0x0b0d10, 0.35));

  // ---------- GLSL: dust ----------
  var DN = 700, dpos = new Float32Array(DN * 3), dseed = new Float32Array(DN), di;
  for (di = 0; di < DN; di++) { dpos[di * 3] = (Math.random() - 0.5) * 12; dpos[di * 3 + 1] = -2 + Math.random() * 5.2; dpos[di * 3 + 2] = (Math.random() - 0.5) * 11; dseed[di] = Math.random() * 6.28; }
  var dg = G(new T.BufferGeometry()); dg.setAttribute("position", new T.BufferAttribute(dpos, 3)); dg.setAttribute("aSeed", new T.BufferAttribute(dseed, 1));
  var dustMat = M(new T.ShaderMaterial({ uniforms: { uT: { value: 0 }, uA: { value: 0.7 }, uC: { value: hexc(sv("colour.light", "#CFE6F5"), "#CFE6F5") } },
    vertexShader: "attribute float aSeed; uniform float uT; varying float vA; void main(){ vec3 p=position; p.x+=sin(uT*.12+aSeed*3.)*.35; p.y+=mod(uT*.05+aSeed,1.)*.6-.3; p.z+=cos(uT*.1+aSeed*2.)*.35; vec4 mv=modelViewMatrix*vec4(p,1.); vA=.4+.6*fract(aSeed*7.3); gl_PointSize=clamp(26./(-mv.z),1.,4.); gl_Position=projectionMatrix*mv; }",
    fragmentShader: "uniform vec3 uC; uniform float uA; varying float vA; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d)*vA*uA*.55; gl_FragColor=vec4(uC*a,a); }",
    transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  var dust = new T.Points(dg, dustMat); dust.frustumCulled = false; dust.renderOrder = 6; dolly.add(dust);

  // ---------- generated silhouette figure (abstract, not a real person) ----------
  var fig = new T.Group(); fig.position.set(-3.4, -2, 2.4); fig.rotation.y = 0.5; dolly.add(fig);
  var skin = M(new T.MeshStandardMaterial({ color: 0x14181d, roughness: 0.6, metalness: 0.1 }));
  var tee = M(new T.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.8, metalness: 0 }));
  var accent = M(new T.MeshStandardMaterial({ color: hexc(sv("colour.accent", "#C23B3B"), "#C23B3B"), roughness: 0.7, metalness: 0 }));
  function part(geo, m, x, y, z, p) { var o = new T.Mesh(G(geo), m); o.position.set(x, y, z); (p || fig).add(o); return o; }
  var torso = new T.Group(); torso.position.y = 0.95; torso.rotation.x = 0.55; fig.add(torso);
  part(new T.CylinderGeometry(0.17, 0.2, 0.6, 16), tee, 0, 0.3, 0, torso);
  part(new T.SphereGeometry(0.13, 20, 16), skin, 0, 0.72, 0.04, torso);
  part(new T.SphereGeometry(0.135, 20, 10, 0, 6.28, 0, 1.2), skin, 0, 0.74, 0.04, torso);   // cap
  var armL = part(new T.CylinderGeometry(0.045, 0.04, 0.55, 10), skin, 0.24, 0.35, 0.1, torso); armL.rotation.z = -0.4; armL.rotation.x = -0.6;
  var armR = part(new T.CylinderGeometry(0.045, 0.04, 0.55, 10), skin, -0.24, 0.35, 0.1, torso); armR.rotation.z = 0.4; armR.rotation.x = -0.2;
  part(new T.CylinderGeometry(0.2, 0.19, 0.3, 16), accent, 0, 0.72, 0);
  var legL = part(new T.CylinderGeometry(0.07, 0.055, 0.8, 12), skin, 0.1, 0.4, 0); legL.rotation.x = 0.1;
  var legR = part(new T.CylinderGeometry(0.07, 0.055, 0.8, 12), skin, -0.12, 0.4, 0.1); legR.rotation.x = -0.5; legR.rotation.z = 0.12;
  fig.scale.setScalar(1.15);

  // ---------- grain + vignette (own post pass, rides the stage camera) ----------
  var grainMat = M(new T.ShaderMaterial({ uniforms: { uT: { value: 0 }, uG: { value: 0.06 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
    fragmentShader: "uniform float uT; uniform float uG; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } void main(){ float g=h(vUv*vec2(1731.,1279.)+fract(uT)*91.)-.5; float v=smoothstep(.35,.95,length(vUv-.5)*1.25); float ga=abs(g)*uG*2.; float va=v*.38; float a=ga+va; vec3 c=(g>0.?vec3(1.):vec3(0.))*ga/max(a,.0001); gl_FragColor=vec4(c,a); }",
    transparent: true, depthTest: false, depthWrite: false }));
  try { grainMesh = new T.Mesh(G(new T.PlaneGeometry(2, 2)), grainMat); grainMesh.frustumCulled = false; grainMesh.renderOrder = 9999; grainMesh.userData.noPick = true; } catch (e) {}

  // ---------- card (text from settings) ----------
  var card = null;
  try { card = ctx.card(String(sv("text.title", "THE CISTERN")), String(sv("text.detail", "")), { kicker: "ENVIRONMENT", w: 3.4, h: 1.1 }); if (card) { card.position.set(0, 4.9, 0); root.add(card); } } catch (e) {}

  // ---------- authored camera rig: GSAP + CustomEase on the hall's dolly ----------
  var rigState = { z: 0, y: 0, ry: 0, s: 1 };
  function buildRig() {
    var g = window.gsap; if (!g || disposed) return;
    try { if (window.CustomEase) { g.registerPlugin(window.CustomEase); window.CustomEase.create("cisGlide", "M0,0 C0.22,0 0.12,1 1,1"); window.CustomEase.create("cisSettle", "M0,0 C0.4,0 0.2,1.1 0.7,1.02 0.85,0.99 1,1 1,1"); } } catch (e) {}
    var glide = window.CustomEase ? "cisGlide" : "power2.inOut", settle = window.CustomEase ? "cisSettle" : "power3.out";
    tl = g.timeline({ repeat: -1, repeatDelay: 1.5 });
    tl.to(rigState, { z: 0.4, y: 0, ry: 0, s: 1, duration: 0.01 })                       // 1 establish wide
      .to(rigState, { z: 1.8, y: -0.1, ry: -0.18, s: 1.04, duration: 7, ease: glide })   // 2 glide in
      .to(rigState, { z: 3.0, y: -0.25, ry: -0.42, s: 1.1, duration: 5, ease: settle })  // 3 hold on the figure
      .to(rigState, { z: 0, y: 0, ry: 0, s: 1, duration: 8, ease: glide });              // 4 pull back to overview
  }
  ctx.need(["gsap", "CustomEase"]).then(function () { if (!disposed) buildRig(); }).catch(function (e) { console.warn("Cistern rig not built: " + (e && e.message)); });

  var camAdded = false;
  function ensureGrain() {
    if (camAdded || !grainMesh || !ctx.camera) return;
    try { grainMesh.position.set(0, 0, 0); ctx.camera.add(grainMesh); camAdded = true; } catch (e) {}
  }

  return {
    update: function (dt, t) {
      root.scale.setScalar(nv("number.scale", 1));
      var rs = nv("number.rigSpeed", 1); if (tl) tl.timeScale(rs);
      dolly.position.z = rigState.z; dolly.position.y = rigState.y; dolly.rotation.y = rigState.ry; dolly.scale.setScalar(rigState.s);
      var inten = nv("number.shaftIntensity", 0.9), lc = hexc(sv("colour.light", "#CFE6F5"), "#CFE6F5"), i;
      for (i = 0; i < shafts.length; i++) { shafts[i].uniforms.uT.value = t; shafts[i].uniforms.uI.value = inten; shafts[i].uniforms.uC.value.copy(lc); patches[i].uniforms.uT.value = t; patches[i].uniforms.uI.value = inten; patches[i].uniforms.uC.value.copy(lc); spots[i].intensity = 2.2 * inten; spots[i].color.copy(lc); }
      dustMat.uniforms.uT.value = t; dustMat.uniforms.uA.value = nv("number.dust", 0.7); dustMat.uniforms.uC.value.copy(lc);
      concrete.color.copy(hexc(sv("colour.concrete", "#6F7780"), "#6F7780")); accent.color.copy(hexc(sv("colour.accent", "#C23B3B"), "#C23B3B"));
      fig.visible = sv("toggle.figure", true) !== false;
      var s = Math.sin(t * 1.6); torso.rotation.x = 0.55 + s * 0.12; torso.rotation.z = Math.sin(t * 0.8) * 0.08; legR.rotation.x = -0.5 + Math.sin(t * 1.6 + 1) * 0.2; armL.rotation.x = -0.6 + Math.sin(t * 1.6 + 2) * 0.3; armR.rotation.x = -0.2 + Math.sin(t * 1.6 + 3) * 0.3;
      grainMat.uniforms.uT.value = t; grainMat.uniforms.uG.value = nv("number.grain", 0.06);
      ensureGrain();
    },
    dispose: function () {
      disposed = true; if (tl) { tl.kill(); tl = null; }
      if (grainMesh && grainMesh.parent) grainMesh.parent.remove(grainMesh);
      ctx.group.remove(root); geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); }); texs.forEach(function (x) { x.dispose(); });
    }
  };
});
