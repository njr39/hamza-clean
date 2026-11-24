// Karsa in the stage chat: the same environment and stage control Hamza has, and an email to Tarek himself.
// Everything here is checked in code, not in the prompt:
//  - only a direct chat turn from Tarek's own stage (state.directChat), never a chain, a brief Karsa planned or a guest;
//  - denied when the door is open to everyone (no-gate mode);
//  - the owner's "approve" is the literal text of Tarek's CURRENT chat message, supplied here, never by the model;
//  - a read-back made in one turn can only be confirmed in a later turn, so Karsa cannot read back and approve in one breath;
//  - email goes to the owner's own address only (fixed in mail.mjs), plain text, ten an hour.
export const KARSA_OPS = [
  { name: "stage_widget", about: "Open, close, show or hide a panel or widget on Tarek's stage (projects, crew, insights, calendar, media, showreel, hamza, work, references, card, all).",
    args: { widget: ["string", "which widget"], op: ["string", "show, open, hide, close, toggle, minimize, expand, focus, play, next, prev, list, filter, tab, select"], item: ["string?", "optional item"] } },
  { name: "stage_state", about: "What is open on the stage now, which worlds exist and whether any overlap.", args: {} },
  { name: "stage_show", about: "Drive the stage exactly as Hamza does with his stage_show tool: camera (action camera, op orbit_left/orbit_right/orbit_up/orbit_down/zoom_in/zoom_out/overview/reset, amount), fly_to / go_to / take_me (target = an agent or environment), tour (op start/next/stop), tour_start, tour_stop, focus_agent (agent), point, scroll, what_is_on_screen, play_film / stop_film, leave_environment, open_phase, set_scene, reset_view, widget (widget + op). The stage does the move and keeps Hamza's own safety list (it never presses an approve button). Camera moves change no work, so they need no approval.",
    args: { action: ["string", "the stage_show action, for example camera, fly_to, tour, focus_agent"], op: ["string?", "the operation, for example orbit_left, zoom_in, start, next, stop"], target: ["string?", "agent or environment to fly to, point at or press"], item: ["string?", "an item name for the action"], agent: ["string?", "agent code or name for focus_agent"], amount: ["string?", "degrees or percent for a camera move"], widget: ["string?", "for action widget"], scene: ["string?", "scene id for set_scene"] } },
  { name: "list_environments", about: "The agents, sub-agents, environments and skin that exist now.", args: {} },
  { name: "propose_change", about: "Propose a new environment, sub-agent, skin or agent upgrade. Nothing goes live: the owning agent prepares a plan first.",
    args: { kind: ["string", "new_environment, sub_agent, skin or upgrade"], name: ["string?", "name of the environment or sub-agent"], target: ["string?", "agent for an upgrade"], details: ["string", "what it is for"], palette: ["string?", "atrium, ember, ice, gold, mono, jade, ocean or eea"], shape: ["string?", "lattice, rings, crystal or particles"], env: ["string?", "environment a sub-agent belongs to"] } },
  { name: "prepare_change", about: "Read the waiting change back to Tarek. Then stop and ask him to say approve in his next message.", args: { proposal_id: ["string?", "which proposal; the newest waiting one if empty"] } },
  { name: "confirm_change", about: "Make the change live. Works only after Tarek wrote the word approve in a NEW message after the read-back; his own words are checked by the brain.", args: { readback_id: ["string", "the read-back id from prepare_change"] } },
  { name: "email_owner", about: "Email Tarek a plain-text note at his own address. Only Tarek, no attachments, ten an hour. Use it when he asks you to email him something.", args: { subject: ["string", "subject line"], body: ["string", "the message"] } },
];
export const KARSA_OPS_NAMES = KARSA_OPS.map((t) => t.name);

export function opsAccess({ noGate, directChat }) {
  if (noGate) return { ok: false, why: "the door is open to everyone (no-gate mode), so Karsa's stage and email tools are off" };
  if (!directChat) return { ok: false, why: "these tools run only when Tarek talks to Karsa directly in the chat" };
  return { ok: true };
}

/** hamza: makeHamza() result (needs .call); sendMail: mail.mjs sendOwnerMail; noGate: () => bool */
export function makeKarsaOps({ hamza, sendMail, noGate, send = () => {}, log = () => {} }) {
  const readbacks = new Map();   // readback_id -> turn that made it
  const run = async (name, args, state) => {
    const g = opsAccess({ noGate: noGate(), directChat: !!(state && state.directChat) });
    if (!g.ok) return { error: "Not available: " + g.why };
    args = args || {};
    if (name === "email_owner") { const r = await sendMail({ subject: args.subject, body: args.body, from: "Karsa" }); log(`Karsa emailed Tarek: ${r.ok ? r.subject : "FAILED " + r.reason}`); return r.ok ? { ok: true, to: r.to, subject: r.subject } : { error: r.reason }; }
    if (name === "stage_show") {   // the same client tool Hamza has: the stage runs it, with its own never-press list
      const p = { action: String(args.action || "").toLowerCase().trim() };
      if (!/^[a-z_]{2,32}$/.test(p.action)) return { error: "Say which stage_show action, for example camera, fly_to or tour." };
      for (const k of ["op", "target", "item", "agent", "amount", "widget", "scene"]) if (args[k] != null && String(args[k]).trim()) p[k] = String(args[k]).slice(0, 120);
      send({ type: "karsa_stage_show", p }); log(`Karsa stage_show ${p.action}${p.op ? " " + p.op : ""}${p.target ? " " + p.target : ""}`);
      return { ok: true, sent: p, say: "Sent to the stage." };
    }
    if (!hamza || !hamza.call) return { error: "Hamza's stage tools are not running on this brain." };
    if (name === "list_environments") return hamza.call("agents", {});
    if (name === "confirm_change") {
      const made = readbacks.get(String(args.readback_id || "").trim());
      if (made == null) return { error: "That read-back is unknown. Read the change back first." };
      if (made >= state.turn) return { error: "Not approved. The read-back and the approval cannot be in the same message: ask Tarek to say approve." };
      const out = await hamza.call("confirm_change", { readback_id: args.readback_id, owner_words: state.task });   // Tarek's literal words, from the brain
      if (!out.error) readbacks.delete(String(args.readback_id).trim());
      return out;
    }
    if (!["stage_widget", "stage_state", "propose_change", "prepare_change"].includes(name)) return { error: "Unknown tool " + name };
    const out = await hamza.call(name, args);
    if (name === "prepare_change" && out && out.readback_id) readbacks.set(String(out.readback_id), state.turn);
    return out;
  };
  return { run };
}
