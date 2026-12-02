// 1 Dec 2026 (fix 5): the status-question classifier. A status question is answered by Hamza; a build/do order still dispatches. Run: node test-status-router.mjs
import { isStatusQuestion } from "./hamza.mjs";
const T = [
  // [message, expected: true = answered directly (status), false = still dispatches]
  ["Waiting on me ?", true],
  ["what is blocking karsa ?", true],
  ["@hamza what is blocking karsa ?", true],
  ["status", true],
  ["Status?\n\n[Room style, from 39] Answer as yourself. First line: one or two short, human sentences.", true],
  ["connected ?", true],
  ["Is the workflow here connected and linked to https://www.nojara.com/cerebro-26 ????", true],
  ["Hamza, you need to check what source is stopping Karsa and what are the blockers, and mention it all to me now, and give me a confirmation that each environment has the sub-agent's crew, and we're ready to generate through Unmade, and the patron updates are received.", true],
  ["are we done yet?", true],
  ["Is the red sphere removed?", true],
  ["any update on the Shark Tank run", true],
  ["what's the status of the build?", true],
  ["How is the UNMADE run going", true],
  ["is anything waiting for me", true],
  ["update me", true],
  // these must still dispatch
  ["finish all the tasks now", false],
  ["@kr finish the pending tasks", false],
  ["Remove the red sphere around the UNMADE environment on the stage.", false],
  ["Generate 11 stills for Route 1 of the Shark Tank ad in UNMADE", false],
  ["Build the film frames and tell me the status when done", false],
  ["fix the status bar on the phone", false],
  ["Update the status panel so it shows blockers", false],
  ["Run the UNMADE workflow for the Shark Tank campaign, continue from U7", false],
  ["Write the Arabic script for the 60 second film, then send it to Maktob", false],
  ["make a deck about the blockers we had last week", false],
  ["Design a landing page for Seven.", false],
  ["", false],
];
let pass = 0, fail = 0;
for (const [m, want] of T) { const got = isStatusQuestion(m); const ok = got === want; ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"}  ${want ? "status  " : "dispatch"}  ${JSON.stringify(m.slice(0, 80))}${ok ? "" : "  -> got " + got}`); }
console.log(`\n${pass} passed, ${fail} failed, ${T.length} cases`); if (fail) process.exitCode = 1;

// 2 Dec 2026 (Batch B 3/5): questions about the system itself are answered by Hamza from the logs, never sent to Bolbol and never a job.
import { isSystemQuestion } from "./hamza.mjs";
const S = [["why did the last job stop?", true], ["why did this stop", true], ["audit the last run", true], ["you finished?", true], ["hey", true], ["hi hamza", true],
  ["what happened to the Shark Tank run", true], ["why was it blocked", true],
  ["audit the deck for Seven", false], ["Research Seven Seas company", false], ["Write the script and tell me why it matters", false], ["make a film why did it stop", false]];
let sf = 0; for (const [q, want] of S) { const got = isSystemQuestion(q) || isStatusQuestion(q); if (got !== want) { sf++; console.log(`FAIL  system  "${q}" expected ${want}`); } else console.log(`PASS  system  "${q}"`); }
console.log(sf ? `${sf} system-question cases failed` : `${S.length} system-question cases passed`); if (sf) process.exitCode = 1;
