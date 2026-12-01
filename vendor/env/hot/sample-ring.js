/* Sample hot module: a small cobalt ring that survives swaps (state carried over). */
HZ_HOT("sample-ring", function (ctx, prev) {
  var T = ctx.THREE, spin = prev && prev.state ? prev.state.spin : 0;
  var m = new T.Mesh(new T.TorusGeometry(0.6, 0.02, 12, 64), new T.MeshStandardMaterial({ color: 0x2F7BFF, emissive: 0x7FE9FF, emissiveIntensity: 0.4, roughness: 0.3, metalness: 0.6 }));
  m.position.set(0, 3.2, 0); ctx.group.add(m);
  return { update: function (dt) { spin += dt * 0.6; m.rotation.y = spin; }, state: function () { return { spin: spin }; }, dispose: function () {}, exports: { version: 1, spin: function () { return spin; } } };
});
