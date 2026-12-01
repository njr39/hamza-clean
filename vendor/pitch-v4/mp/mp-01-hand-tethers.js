/* mp-01-hand-tethers: hand points drive the 3D energy tethers. No extra model: it reads the 21 points the stage already tracks. Already installed, this module only switches the tethers on and reports. */
HZ_MP.register({ id: "mp-01-hand-tethers", task: null,
  start: function (H) { if (window.HZ_ENERGY) HZ_ENERGY.set(true); H.state.hands = 0; },
  tick: function (H) { var n = 0; (window.__ironoj.handT || []).forEach(function (t) { if (t.visible) n++; }); H.state.hands = n; },
  stop: function () { if (window.HZ_ENERGY) HZ_ENERGY.set(null); } });
