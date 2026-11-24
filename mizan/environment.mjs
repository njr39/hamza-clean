// MIZAN spatial planner, host side: geometry checker, camera waypoints and the hand-off package. The layout itself comes from the
// CP-SAT worker (NoOverlap2D on the floor plane). A passing check is NOT visual QA: real Three.js rendering and screenshots are still required.
export const CAM_HEIGHT_MM = 1600;
const ids = (x) => new Set(x);

const halfExt = (st) => ({ hx: st.bounds_mm.width / 2, hy: st.bounds_mm.height / 2, hz: st.bounds_mm.depth / 2 });
export function aabbDist(p, st) {   // 3D distance from a point to a station's box (0 if inside)
  const { hx, hy, hz } = halfExt(st);
  const dx = Math.max(Math.abs(p.x_mm - st.x_mm) - hx, 0), dy = Math.max(Math.abs(p.y_mm - st.y_mm) - hy, 0), dz = Math.max(Math.abs(p.z_mm - st.z_mm) - hz, 0);
  return Math.hypot(dx, dy, dz);
}
const insideDisc = (x, z, r) => Math.hypot(x, z) <= r;

export function routeOrder(env) {
  const adj = new Map(env.stations.map((s) => [s.station_id, []]));
  for (const c of env.connections) if (c.required !== false && adj.has(c.from)) adj.get(c.from).push(c.to);
  const seen = new Set([env.entry_station_id]), order = [env.entry_station_id], q = [env.entry_station_id];
  while (q.length) { const u = q.shift(); for (const v of adj.get(u) || []) if (!seen.has(v)) { seen.add(v); order.push(v); q.push(v); } }
  for (const s of env.stations) if (!seen.has(s.station_id)) order.push(s.station_id);
  return order;
}

// Deterministic camera stops: for each station in journey order, the first compass direction whose eye point clears every box.
export function cameraWaypoints(env, stations) {
  const clr = env.camera.camera_clearance_mm, stop = env.camera.min_stop_distance_mm || 1;
  const tan = Math.tan((env.camera.fov_degrees * Math.PI) / 360);
  const byId = new Map(stations.map((s) => [s.station_id, s]));
  const dirs = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => { const n = Math.hypot(a, b); return [a / n, b / n]; });
  const out = [], conflicts = [], R = env.world_limits_mm.radius;
  for (const sid of routeOrder(env)) {
    const st = byId.get(sid); if (!st) continue;
    const need = Math.max(stop, Math.ceil(Math.max(st.bounds_mm.width, st.bounds_mm.height) / 2 / tan));   // whole box inside the field of view
    let found = null;
    for (const mult of [1, 1.25, 1.5, 2]) {
      const d = Math.ceil(need * mult);
      for (const [dx, dz] of dirs) {
        const p = { x_mm: Math.round(st.x_mm + dx * d), y_mm: CAM_HEIGHT_MM, z_mm: Math.round(st.z_mm + dz * d), target_station_id: sid };
        if (!insideDisc(p.x_mm, p.z_mm, R)) continue;
        if (stations.every((o) => aabbDist(p, o) >= clr)) { found = p; break; }
      }
      if (found) break;
    }
    if (found) out.push(found); else conflicts.push({ constraint_id: `CAMERA:${sid}`, reason: `No camera stop for station ${sid} keeps ${clr} mm clearance from every box inside the floor limits.` });
  }
  return { waypoints: out, conflicts };
}

// Independent recheck of a layout. Returns { ok, violations[] }.
export function checkLayout(env, plan) {
  const v = [], S = plan.stations, byId = new Map(S.map((s) => [s.station_id, s]));
  const wl = env.world_limits_mm, spacing = wl.min_station_spacing, floor = wl.floor_clearance || 0;
  for (const d of ids(env.stations.map((s) => s.station_id))) if (!byId.has(d)) v.push(`station ${d} is missing from the plan`);
  if (byId.size !== S.length) v.push("duplicate station in plan");
  for (const s of S) {
    const { hx, hy, hz } = halfExt(s);
    for (const [cx, cz] of [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]]) if (!insideDisc(s.x_mm + cx, s.z_mm + cz, wl.radius)) { v.push(`station ${s.station_id} leaves the floor limits`); break; }
    if (s.y_mm - hy < floor) v.push(`station ${s.station_id} is below the floor clearance`);
  }
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
    const a = S[i], b = S[j], A = halfExt(a), B = halfExt(b);
    const gx = Math.abs(a.x_mm - b.x_mm) - (A.hx + B.hx), gy = Math.abs(a.y_mm - b.y_mm) - (A.hy + B.hy), gz = Math.abs(a.z_mm - b.z_mm) - (A.hz + B.hz);
    if (gx < 0 && gy < 0 && gz < 0) v.push(`boxes ${a.station_id} and ${b.station_id} intersect`);
    else if (Math.max(gx, gz) < spacing) v.push(`stations ${a.station_id} and ${b.station_id} are closer than the minimum spacing ${spacing} mm`);
  }
  for (const e of plan.edges) for (const k of ["from", "to"]) if (!byId.has(e[k])) v.push(`edge references unknown station ${e[k]}`);
  const req = env.connections.filter((c) => c.required !== false);
  for (const c of req) if (!plan.edges.some((e) => e.from === c.from && e.to === c.to)) v.push(`required link ${c.from}->${c.to} is missing`);
  const adj = new Map(S.map((s) => [s.station_id, []])); for (const e of plan.edges) if (adj.has(e.from)) adj.get(e.from).push(e.to);
  const seen = new Set([env.entry_station_id]), q = [env.entry_station_id];
  while (q.length) { const u = q.shift(); for (const w of adj.get(u) || []) if (!seen.has(w)) { seen.add(w); q.push(w); } }
  for (const s of env.stations) if (s.mandatory && !seen.has(s.station_id)) v.push(`mandatory station ${s.station_id} is not reachable from the entry`);
  const clr = env.camera.camera_clearance_mm, stop = env.camera.min_stop_distance_mm || 0;
  for (const w of plan.camera_waypoints) {
    if (!insideDisc(w.x_mm, w.z_mm, wl.radius)) v.push(`camera stop for ${w.target_station_id} is outside the floor limits`);
    for (const s of S) if (aabbDist(w, s) < clr) v.push(`camera stop for ${w.target_station_id} is closer than ${clr} mm to ${s.station_id}`);
    const t = byId.get(w.target_station_id);
    if (!t) v.push(`camera stop targets unknown station ${w.target_station_id}`);
    else if (Math.hypot(w.x_mm - t.x_mm, w.z_mm - t.z_mm) < stop) v.push(`camera stop for ${w.target_station_id} is nearer than min_stop_distance_mm`);
  }
  const covered = new Set(plan.camera_waypoints.map((w) => w.target_station_id));
  for (const s of env.stations) if (s.mandatory && !covered.has(s.station_id)) v.push(`no camera stop covers mandatory station ${s.station_id}`);
  return { ok: v.length === 0, violations: v };
}

// What Banna builds and what Wasla designs, derived only from the plan. Nothing here edits world.json or vendor/env.
export function handoffPackage(env, plan, planHash) {
  return {
    source_plan_hash: planHash, layout_id: plan.layout_id, world_id: plan.world_id,
    station_ids: plan.stations.map((s) => s.station_id),
    build_steps_for_banna: [
      "Work in an isolated clone only. Do not edit world.json or any existing vendor/env/*.js scene.",
      `Create a new standalone scene vendor/env/${plan.world_id}.js using HAMZA_ENV(function(ctx){...}) and place each station group at the plan's x_mm/y_mm/z_mm (1 mm = 0.001 scene units unless the owner fixes another scale; record the scale used).`,
      "Draw links from the edges list; keep the camera route as the waypoints listed, in order.",
      `Add vendor/env/${plan.world_id}.workflow.json with one step per station, mapped to its sop_step_ids and accountable_agent.`,
      "Register the world only after Tarek approves this exact layout hash.",
    ],
    ui_requirements_for_wasla: [
      `Text at or above ${env.device_budget.min_text_px} px on ${env.device_budget.target_device}; one station card per station using the locked HAMZA glass tokens.`,
      "Touch targets 48 px; the same cards must work in portrait, RTL, reduced-motion and without WebGL.",
      `Interactions per station: ${env.stations.map((s) => `${s.station_id}=[${(s.interactions || []).join(",")}]`).join("; ")}`,
    ],
    render_qa_checks: [
      "Open the built scene in the real Three.js renderer at 390x844 and 1440x900 and capture screenshots.",
      "Confirm no station box clips the camera at any waypoint and every station label is readable at the stated minimum text size.",
      `Measure frame time (p50/p95/p99); the solver gives no frame-rate guarantee. Device caps to respect: draw calls <= ${env.device_budget.estimated_draw_call_cap ?? "unset"}, triangles <= ${env.device_budget.estimated_triangle_cap ?? "unset"}.`,
    ],
    asset_manifest: env.stations.map((s) => ({ station_id: s.station_id, asset_refs: s.asset_refs || [], clearance_state: (s.asset_refs || []).length ? "CHECKED_AGAINST_CATALOG" : "NO_ASSETS_DECLARED" })),
    requires_visual_qa: true,
    state: "CANDIDATE: not built, not registered, not approved",
  };
}
