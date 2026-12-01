/* CAMERA CRANE (Banna, 1 Dec 2026). Own environment, own id, tethered to Core by the Elastic field. Replaces the pin Tarek set ("replace with real camera crane").
   Build: heavy base dolly on rails, telescoping column, a long jib arm that slowly sweeps, counterweight stack, a pan-tilt head and a cinema camera body with a glass lens.
   Materials: MeshStandardMaterial / MeshPhysicalMaterial (brushed graphite, anodised ice-blue, glass lens), real lights, plus ONE custom GLSL material (scanning rim light on the jib).
   Post: the stage's own bloom and grade pass. Settings: vendor/env/camera-crane.settings.json read from ctx.env.settings. Not tested on a real screen. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group(); ctx.group.add(root);
  var geos = [], mats = [];
  function G(g) { geos.push(g); return g; }
  function M(m) { mats.push(m); return m; }
  var S = ctx.env.settings || {};
  function sv(id, d) { var v = S[id]; return v === undefined || v === null ? d : v; }
  function hexc(v, d) { try { return new T.Color(v || d); } catch (e) { return new T.Color(d); } }
  var graphite = M(new T.MeshStandardMaterial({ color: 0x1b2128, roughness: 0.38, metalness: 0.85 }));
  var ice = M(new T.MeshStandardMaterial({ color: hexc(sv("colour.body", "#89CFF0"), "#89CFF0"), roughness: 0.3, metalness: 0.7, emissive: 0x0a1c26, emissiveIntensity: 0.6 }));
  var rubber = M(new T.MeshStandardMaterial({ color: 0x0b0e12, roughness: 0.9, metalness: 0.05 }));
  var glass = M(new T.MeshPhysicalMaterial({ color: 0x0a1218, roughness: 0.05, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.92 }));
  var rimMat = M(new T.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uC: { value: hexc(sv("colour.rim", "#5EE1FF"), "#5EE1FF") } },
    vertexShader: "varying vec3 vN; varying vec3 vP; void main(){ vN=normalize(normalMatrix*normal); vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "uniform float uT; uniform vec3 uC; varying vec3 vN; varying vec3 vP; void main(){ float f=pow(1.-abs(vN.z),2.2); float s=smoothstep(.0,.12,.12-abs(fract(vP.x*.25-uT*.35)-.5)); vec3 base=vec3(.07,.1,.13); gl_FragColor=vec4(base+uC*(f*.9+s*.8),1.); }"
  }));
  function box(w, h, d, m, x, y, z, p) { var o = new T.Mesh(G(new T.BoxGeometry(w, h, d)), m); o.position.set(x, y, z); (p || root).add(o); return o; }
  function cyl(rt, rb, h, m, x, y, z, p, seg) { var o = new T.Mesh(G(new T.CylinderGeometry(rt, rb, h, seg || 24)), m); o.position.set(x, y, z); (p || root).add(o); return o; }
  // lights (own, local)
  var key = new T.DirectionalLight(0xdff4ff, 1.2); key.position.set(4, 7, 5); root.add(key);
  var fill = new T.PointLight(0x5ee1ff, 0.8, 14); fill.position.set(-3, 2, 3); root.add(fill);
  root.add(new T.HemisphereLight(0xb4ddff, 0x0a0f14, 0.5));
  // floor disc + rails
  var floor = new T.Mesh(G(new T.CylinderGeometry(4.2, 4.2, 0.08, 64)), M(new T.MeshStandardMaterial({ color: 0x0c1218, roughness: 0.5, metalness: 0.6 }))); floor.position.y = -1.6; root.add(floor);
  box(0.12, 0.08, 7.4, graphite, -0.9, -1.52, 0); box(0.12, 0.08, 7.4, graphite, 0.9, -1.52, 0);
  for (var i = -3; i <= 3; i++) box(2, 0.05, 0.14, graphite, 0, -1.55, i);
  // dolly
  var dolly = new T.Group(); dolly.position.y = -1.5; root.add(dolly);
  box(2.2, 0.35, 1.6, graphite, 0, 0.2, 0, dolly); box(2.25, 0.06, 1.65, ice, 0, 0.4, 0, dolly);
  [[-0.9, -0.6], [0.9, -0.6], [-0.9, 0.6], [0.9, 0.6]].forEach(function (w) { var c = cyl(0.26, 0.26, 0.22, rubber, w[0], 0.02, w[1], dolly, 24); c.rotation.z = Math.PI / 2; });
  // column
  var col = cyl(0.26, 0.3, 2.2, graphite, 0, 1.6, 0, dolly, 32); cyl(0.2, 0.2, 1.4, ice, 0, 2.7, 0, dolly, 32);
  // jib (pivot on top of the column)
  var pivot = new T.Group(); pivot.position.set(0, 3.5, 0); dolly.add(pivot);
  var arm = new T.Mesh(G(new T.BoxGeometry(7.2, 0.22, 0.26)), rimMat); arm.position.x = 1.2; pivot.add(arm);
  box(7.0, 0.06, 0.3, ice, 1.2, 0.14, 0, pivot);
  // counterweights
  for (var k = 0; k < 4; k++) box(0.5, 0.42, 0.7, graphite, -2.8 - k * 0.05, -0.1 + (k - 1.5) * 0.0, 0, pivot).position.x = -2.5 - k * 0.52;
  // head: yoke + camera, hangs from the tip
  var tip = new T.Group(); tip.position.set(4.8, -0.1, 0); pivot.add(tip);
  cyl(0.05, 0.05, 0.9, graphite, 0, -0.45, 0, tip, 12);
  var head = new T.Group(); head.position.y = -1.0; tip.add(head);
  box(0.62, 0.1, 0.5, ice, 0, 0.05, 0, head);
  var cam = new T.Group(); cam.position.y = -0.3; head.add(cam);
  box(0.95, 0.55, 0.5, graphite, 0, 0, 0, cam); box(0.9, 0.06, 0.46, ice, 0, 0.31, 0, cam);
  var lens = cyl(0.2, 0.24, 0.55, graphite, 0.72, 0, 0, cam, 32); lens.rotation.z = Math.PI / 2;
  var lg = new T.Mesh(G(new T.CircleGeometry(0.18, 32)), glass); lg.rotation.y = Math.PI / 2; lg.position.set(1.0, 0, 0); cam.add(lg);
  var rec = new T.Mesh(G(new T.SphereGeometry(0.035, 12, 12)), M(new T.MeshBasicMaterial({ color: 0x5ee1ff }))); rec.position.set(0.3, 0.2, 0.26); cam.add(rec);
  root.scale.setScalar(parseFloat(sv("number.scale", 1)) || 1);
  root.position.y = 0.4;
  var card = null;
  try { card = ctx.card("CAMERA CRANE", "Jib, dolly and cinema head. Replaces the pin at x -5.6, y -34.4, z -186.4.", { kicker: "ENVIRONMENT", w: 3.4, h: 1.1 }); if (card) { card.position.set(0, 4.8, 0); root.add(card); } } catch (e) {}
  return {
    update: function (dt, t) {
      var sp = parseFloat(sv("number.sweepSpeed", 0.25)) || 0.25;
      pivot.rotation.y = Math.sin(t * sp) * 0.9; pivot.rotation.z = Math.sin(t * sp * 0.7) * 0.06;
      head.rotation.y = -pivot.rotation.y * 0.6; cam.rotation.x = Math.sin(t * 0.5) * 0.05;
      dolly.position.z = Math.sin(t * sp * 0.5) * 1.6;
      rimMat.uniforms.uT.value = t; rec.visible = Math.floor(t * 1.2) % 2 === 0;
    },
    dispose: function () { ctx.group.remove(root); geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); }); }
  };
});
