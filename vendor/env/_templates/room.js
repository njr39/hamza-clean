/* HAMZA environment template: room. A floor, a ring of glass stations (one per workflow step) that light up while the
   agents work, a flow line that runs station to station, and an optional NASA model in the middle.
   Use from a scene file:  HAMZA_ENV(function (ctx) { return ctx.template("room", { model: "jsc-mission-control-room" }); });
   opts: model (NASA model name), modelSize (default 3.4), steps (array of {title, detail}; default ctx.env.workflow),
   radius (default 3.6), floor (true). Palette is the HAMZA stage palette only. */
(function () {
  var COL = { done: "#5ee1ff", working: "#5ee1ff", asking: "#ffb454", stopped: "#b4ddff", blocked: "#ff7d86", next: "#b4ddff" };
  var WORD = { done: "DONE", working: "WORKING", asking: "NEEDS TAREK", stopped: "STOPPED", blocked: "BLOCKED", next: "NEXT" };
  window.HAMZA_TEMPLATES = window.HAMZA_TEMPLATES || {};
  window.HAMZA_TEMPLATES.room = function (ctx, o) {
    var T = ctx.THREE, root = new T.Group(), R = o.radius || 3.6, kill = [];
    ctx.group.add(root);
    function own(x) { kill.push(x); return x; }
    // floor
    if (o.floor !== false) {
      var grid = new T.GridHelper(R * 2.6, 26, 0x3a6fb0, 0x3a6fb0);
      grid.material.transparent = true; grid.material.opacity = .28; grid.position.y = -1.6; root.add(grid); own(grid.geometry); own(grid.material);
      var ring = new T.Mesh(own(new T.RingGeometry(R * 1.22, R * 1.25, 96)), own(new T.MeshBasicMaterial({ color: 0xb4ddff, transparent: true, opacity: .5, side: T.DoubleSide })));
      ring.rotation.x = -Math.PI / 2; ring.position.y = -1.59; root.add(ring);
    }
    // light for the models only
    var hemi = new T.HemisphereLight(0xdff2ff, 0x3a6fb0, 1.7), key = new T.DirectionalLight(0xffffff, 1.1);
    key.position.set(3, 6, 4); root.add(hemi); root.add(key); var amb = new T.AmbientLight(0xb4ddff, .5); root.add(amb);
    // stations
    var steps = (o.steps || ctx.env.workflow || []).map(function (s, i) { return typeof s === "string" ? { title: s } : s; });
    if (!steps.length) steps = [{ title: ctx.env.name, detail: ctx.env.purpose || "No workflow yet. Tell Hamza the steps." }];
    var st = steps.map(function (s, i) {
      var a = (i / steps.length) * Math.PI * 2 - Math.PI / 2, n = i + 1, state = ctx.stepState(n);
      var card = ctx.card(s.title || ("Step " + n), s.detail || s.agent || "", { kicker: n + "  " + WORD[state], kickColor: COL[state], w: 1.9, h: 1.1 });
      card.position.set(Math.cos(a) * R, .2 + (i % 2) * .25, Math.sin(a) * R); root.add(card);
      var dot = new T.Mesh(own(new T.SphereGeometry(.09, 16, 12)), new T.MeshBasicMaterial({ color: COL[state] }));
      dot.position.set(card.position.x, -1.5, card.position.z); root.add(dot);
      return { card: card, dot: dot, state: state, s: s, n: n };
    });
    // the flow line, station to station
    var pts = st.map(function (x) { return new T.Vector3(x.card.position.x * .92, -1.5, x.card.position.z * .92); });
    var curve = null, bead = null;
    if (pts.length > 1) {
      curve = new T.CatmullRomCurve3(pts, steps.length > 2, "catmullrom", .3);
      var tube = new T.Mesh(own(new T.TubeGeometry(curve, 120, .018, 6, steps.length > 2)), own(new T.MeshBasicMaterial({ color: 0x5ee1ff, transparent: true, opacity: .55 })));
      root.add(tube);
      bead = new T.Mesh(own(new T.SphereGeometry(.07, 12, 10)), own(new T.MeshBasicMaterial({ color: 0xeef4f7 })));
      root.add(bead);
    }
    // optional NASA model in the middle
    var model = null;
    if (o.model) ctx.model(o.model, o.modelSize || 3.4).then(function (m) { model = m; m.position.y += (o.modelY || 0); root.add(m); }, function (e) { console.warn(e.message); });
    var clock = 0, poll = 0;
    return {
      update: function (dt, t) {
        clock += dt; poll += dt;
        st.forEach(function (x) { x.card.lookAt(ctx.camera.position); x.card.position.y += Math.sin(t * .8 + x.n) * .0008;
          if (x.state === "working" || x.state === "asking") x.dot.scale.setScalar(1 + .4 * Math.abs(Math.sin(t * 3))); });
        if (bead && curve) bead.position.copy(curve.getPointAt((t * .08) % 1));
        if (model && !o.still) model.rotation.y += dt * .08;
        if (poll > 1) { poll = 0; st.forEach(function (x) { var ns = ctx.stepState(x.n); if (ns !== x.state) { x.state = ns;
          x.card.userData.repaint(x.s.title || ("Step " + x.n), x.s.detail || x.s.agent || "", { kicker: x.n + "  " + WORD[ns], kickColor: COL[ns], w: 1.9, h: 1.1 });
          x.dot.material.color.set(COL[ns]); x.dot.scale.setScalar(1); } }); }
      },
      dispose: function () {
        ctx.group.remove(root);
        st.forEach(function (x) { x.card.geometry.dispose(); x.card.material.map.dispose(); x.card.material.dispose(); x.dot.material.dispose(); });
        kill.forEach(function (k) { try { k.dispose(); } catch (_) {} });
        if (model) model.traverse(function (m) { if (m.isMesh) { m.geometry.dispose(); [].concat(m.material).forEach(function (mt) { if (mt.map) mt.map.dispose(); mt.dispose(); }); } });
      }
    };
  };
})();
