// Tests must never delete Tarek's real receipts (22 Nov 2026). Several tests used to start with rmSync("receipts"), which on the
// Mac is the live brain's folder of every agent receipt. Now, before a test empties receipts/, a non-empty real folder is moved
// aside to receipts.real-<time>; when the test process ends (pass, fail, error or Ctrl+C) the test receipts are removed and the
// real folder is put back. If the process is killed hard, the real receipts are still safe in receipts.real-<time>.
// Do not run the tests while the live brain is running: receipts it writes during the test would be removed with the test ones.
import { existsSync, readdirSync, renameSync, rmSync } from "node:fs";

export function protectReceipts(dir = "receipts") {
  let saved = null;
  if (existsSync(dir) && readdirSync(dir).length) {
    saved = `${dir}.real-${Date.now()}`; renameSync(dir, saved);
    console.log(`(the real ${dir}/ folder is moved aside to ${saved} during the test and comes back at the end)`);
  } else rmSync(dir, { recursive: true, force: true });
  const restore = () => {
    if (!saved) return;
    try { rmSync(dir, { recursive: true, force: true }); renameSync(saved, dir); saved = null; }
    catch (e) { console.log(`Could not put ${dir}/ back automatically. It is safe in ${saved}: rename it back to ${dir}. (${e.message})`); }
  };
  process.on("exit", restore);
  for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) process.once(sig, () => { restore(); process.exit(130); });
  return restore;
}
