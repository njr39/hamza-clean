import { makeChannels, addOwner, addGuest, readGuests, removeGuest } from "./channels.mjs";
import { mkdtempSync } from "node:fs"; import os from "node:os"; import path from "node:path";
const T = mkdtempSync(path.join(os.tmpdir(), "g-")), of = path.join(T, "o"), gf = path.join(T, "g");
addOwner("201000000001", of);
let pass = 0, fail = 0; const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); c ? pass++ : fail++; };
ok("owner number cannot be added as guest", addGuest("201000000001", gf, of) === false);
ok("guest added", addGuest("+20 100 000 0002", gf, of) && readGuests(gf).includes("201000000002"));
const conv = (num) => ({ ok: true, json: async () => ({ metadata: { whatsapp: { whatsapp_user_id: num } } }) });
let who = "";
const sent = []; const CH = makeChannels({ keyFile: "/nonexistent", agentId: "a", root: T, ownerFile: of, guestFile: gf, send: (m) => sent.push(m), fetchImpl: async () => conv(who) });
process.env.ELEVENLABS_API_KEY = "x";
who = "201000000001"; let r = await CH.check("conv_owner_1"); ok("owner gets full access", r.ok === true);
who = "201000000002"; r = await CH.check("conv_guest_1"); ok("guest gets the demo, no real tools", r.ok === false && r.guest === true && r.demo === true && /DEMO ON WHATSAPP/.test(r.say) && /MENUS/.test(r.say));
ok("guest does not trigger an allow request", !sent.some((m) => m.type === "whatsapp_request"));
who = "201000000003"; r = await CH.check("conv_x_1"); ok("unknown number gets the demo (never real work) and Tarek is told", r.ok === false && r.guest === true && r.demo === true && /never start, change or approve real work/i.test(r.say) && sent.some((m) => m.type === "whatsapp_request"));
ok("guest removed", removeGuest("201000000002", gf) && !readGuests(gf).length);
// 27 Nov 2026 (39): WhatsApp chats mirror to the stage
{ const ev = []; const T0 = Math.floor(Date.now() / 1000);
  const conv = { conversation_id: "conv_m1", conversation_initiation_source: "whatsapp", status: "in-progress", start_time_unix_secs: T0 };
  const full = { status: "in-progress", metadata: { start_time_unix_secs: T0, whatsapp: { whatsapp_user_id: "201000000001" } }, transcript: [
    { role: "user", message: "ابدأ البريف", time_in_call_secs: 0 }, { role: "agent", message: "", tool_calls: [{ tool_name: "give_task" }], tool_results: [{ tool_name: "give_task", is_error: true }], time_in_call_secs: 1 }, { role: "agent", message: "Done", time_in_call_secs: 2 }] };
  const M = makeChannels({ keyFile: "/nonexistent", agentId: "a", root: T, ownerFile: of, guestFile: gf, send: (m) => ev.push(m),
    fetchImpl: async (u) => ({ ok: true, json: async () => (/conversations\?/.test(u) ? { conversations: [conv] } : full) }) });
  await M.mirrorTick();
  ok("mirror: owner WhatsApp messages reach the stage", ev.filter((e) => e.type === "whatsapp_msg").length === 3 && ev[0].who === "owner" && ev[0].role === "user" && ev[0].text === "ابدأ البريف");
  ok("mirror: a failed tool shows as failed", ev.some((e) => e.failed && e.failed.includes("give_task")));
  await M.mirrorTick(); ok("mirror: nothing repeats on the next poll", ev.filter((e) => e.type === "whatsapp_msg").length === 3);
  full.transcript.push({ role: "user", message: "status", time_in_call_secs: 9 }); full.status = "done"; await M.mirrorTick();
  ok("mirror: only the new message, then the end", ev.filter((e) => e.type === "whatsapp_msg").length === 4 && ev.some((e) => e.type === "whatsapp_end") && M.whatsappLog().length === 5); }
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
