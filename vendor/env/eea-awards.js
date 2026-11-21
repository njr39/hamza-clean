/* EEA Awards: separate investor-demo sphere for the shared HAMZA stage.
   Synthetic only. Four stations open the existing environment phase card; this
   module never requests media permissions or writes a live submission. */
HAMZA_ENV(function (ctx) {
  var T = ctx.THREE, root = new T.Group();
  ctx.group.add(root);

  var geos = [], mats = [], disposed = false;
  function geo(g) { geos.push(g); return g; }
  function mat(c, o) { var m = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o == null ? 1 : o }); mats.push(m); return m; }

  var shell = new T.Mesh(
    geo(new T.SphereGeometry(3.25, 48, 32)),
    mat(0x291b42, 0.58)
  );
  shell.scale.set(1, 1, 0.82);
  root.add(shell);

  var rim = new T.Mesh(
    geo(new T.SphereGeometry(3.34, 32, 20)),
    new T.MeshBasicMaterial({ color: 0xb79aff, wireframe: true, transparent: true, opacity: 0.16 })
  );
  mats.push(rim.material);
  rim.scale.copy(shell.scale);
  root.add(rim);

  var stations = [
    { title: "Trophy review", detail: "Revision 02: review the trophy silhouette and listed caveats.", position: new T.Vector3(-2.25, 1.35, 0.55), accent: 0xffc4ab },
    { title: "Founder moment", detail: "Synthetic opt-in reflection: text or a future-recording concept.", position: new T.Vector3(2.25, 1.35, 0.55), accent: 0x91dbf5 },
    { title: "Private replay", detail: "Approved-moment preview. No live ceremony feed or public replay.", position: new T.Vector3(-2.05, -1.25, 0.75), accent: 0xb79aff },
    { title: "Next step", detail: "Fictional owner and status, shown only for this in-memory walkthrough.", position: new T.Vector3(2.05, -1.25, 0.75), accent: 0xffc4ab }
  ];
  var wf = ctx.env.workflow || [];
  var still = false;
  try { still = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e0) {}
  var nodes = [];

  stations.forEach(function (station, i) {
    var group = new T.Group();
    group.position.copy(station.position);
    root.add(group);

    var plinth = new T.Mesh(
      geo(new T.CylinderGeometry(0.42, 0.52, 0.12, 32)),
      mat(station.accent, 0.36)
    );
    plinth.position.y = -0.5;
    group.add(plinth);

    var core = new T.Mesh(
      geo(new T.IcosahedronGeometry(0.22, 1)),
      mat(station.accent, 0.9)
    );
    group.add(core);

    var ring = new T.Mesh(
      geo(new T.TorusGeometry(0.48, 0.025, 8, 48)),
      mat(0xb79aff, 0.72)
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.5;
    group.add(ring);

    var card = ctx.card(station.title, station.detail, {
      kicker: "EEA AWARDS / DRAFT",
      edge: "rgba(183,154,255,0.72)",
      kickColor: i === 0 ? "#ffc4ab" : "#91dbf5",
      w: 1.55,
      h: 0.74
    });
    card.position.set(0, 0.48, 0);
    group.add(card);

    if (ctx.phase) {
      var meta = { title: station.title, detail: station.detail };
      ctx.phase(core, [i + 1], meta);
      ctx.phase(card, [i + 1], meta);
      ctx.phase(ring, [i + 1], meta);
    }
    nodes.push({ group: group, core: core, card: card, ring: ring });
  });

  var floor = new T.Mesh(
    geo(new T.RingGeometry(2.9, 3.25, 64)),
    mat(0x91dbf5, 0.16)
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.05;
  root.add(floor);

  var label = ctx.card("EEA Awards", "Private investor demo / synthetic", {
    kicker: "CONCEPT ONLY",
    edge: "rgba(183,154,255,0.72)",
    kickColor: "#ffc4ab",
    w: 2.1,
    h: 0.72
  });
  label.position.set(0, 2.45, 0);
  root.add(label);

  var phaseIndex = 0;
  function update(dt, t) {
    if (still) return;
    rim.rotation.y += dt * 0.04;
    nodes.forEach(function (node, i) {
      var pulse = 1 + Math.sin(t * 1.1 + i * 1.7) * 0.025;
      node.core.scale.setScalar(pulse);
      node.ring.rotation.z += dt * (i % 2 ? -0.12 : 0.12);
    });
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    root.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach(function (m) { m.dispose(); });
        else o.material.dispose();
      }
    });
  }

  return {
    grade: { warm: 0, contrast: 1.02, sat: 1, grain: 0.018, bloom: 0.18 },
    focusY: 0.25,
    update: update,
    dispose: dispose
  };
});
