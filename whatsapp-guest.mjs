// v1.28 WhatsApp guests: numbers that may message Hamza for the explainer only (what HAMZA is, UNMADE, the team).
// Guests never give tasks, never reach tools, projects, files or anything private. Only the owner list gives real tasks.
// Run:  npm run whatsapp-guest                      (lists guests)
//       npm run whatsapp-guest -- add 2010xxxxxxx 9665xxxxxxxx
//       npm run whatsapp-guest -- remove 2010xxxxxxx
import { readGuests, addGuest, removeGuest, readOwners } from "./channels.mjs";
const [cmd, ...nums] = process.argv.slice(2);
const show = () => { const g = readGuests(); console.log(g.length ? "Guests (explainer only): " + g.map((n) => "+" + n).join(", ") : "No guests yet."); console.log("Owner (real tasks): " + (readOwners().map((n) => "+" + n).join(", ") || "none")); };
if (cmd === "add") for (const n of nums) {
  const d = String(n).replace(/\D/g, "");
  if (readOwners().includes(d)) console.log(`+${d} is the owner number; it keeps full access.`);
  else console.log(addGuest(n) ? `Added +${d} as a guest.` : `"${n}" is not a phone number with country code. Skipped.`);
} else if (cmd === "remove") for (const n of nums) console.log(removeGuest(n) ? `Removed +${String(n).replace(/\D/g, "")}.` : `${n} was not on the guest list.`);
else if (cmd) console.log('Use: npm run whatsapp-guest -- add <numbers>   or   -- remove <numbers>');
show(); console.log("No restart needed.");
