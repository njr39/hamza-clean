import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";

export const DELIVERABLES_ROOT = path.resolve(process.env.CEREBRO_DELIVERABLES || "deliverables");
mkdirSync(DELIVERABLES_ROOT, { recursive: true });

export const slug = (t) =>
  String(t || "project").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "project";

const safe = (t) => String(t).replace(/[^A-Za-z0-9._-]/g, "_");

// One folder per chain: deliverables/2026-11-13-dr-wonder-ab12/
export function projectFolder(chainId, task, when = new Date()) {
  const day = when.toISOString().slice(0, 10);
  const tail = safe(chainId).slice(-4);
  const dir = path.join(DELIVERABLES_ROOT, `${day}-${slug(task)}-${tail}`);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function saveStep(dir, receipt) {
  const n = String(receipt.chain_step ?? 0).padStart(2, "0");
  const file = `${n}-${safe(receipt.sender)}.txt`;
  const body =
    `${receipt.sender} to ${receipt.receiver}\n` +
    `Receipt: ${receipt.receipt_id}\n` +
    `State: ${receipt.approval_state}\n` +
    (receipt.stub ? "STUB: no real agent produced this\n" : "") +
    `\nTASK\n${receipt.task}\n\nOUTPUT\n${receipt.output}\n`;
  writeFileSync(path.join(dir, file), body);
  return file;
}

export function writeIndex(dir, info) {
  const lines = [
    `DELIVERABLES INDEX`,
    `Brief: ${info.task}`,
    `Chain: ${info.chainId}   Revision: ${info.revision ?? 0}`,
    `Status: ${info.status}`,
    ``,
    `STEPS, IN ORDER`,
    ...info.steps.map((s) => `${s.file}   ${s.sender}   receipt ${s.receipt_id}`),
    ``,
    `WORKSPACE FILES WRITTEN BY AGENTS (open these yourself to test)`,
    ...(info.files.length ? info.files.map((f) => f) : ["none"]),
    ``,
    `Nothing here is approved until Tarek approves. Anything marked STUB was not produced by a real agent.`,
  ];
  writeFileSync(path.join(dir, "INDEX.txt"), lines.join("\n") + "\n");
}

export const readIndexStatus = (dir) => {
  const p = path.join(dir, "INDEX.txt");
  return existsSync(p) ? readFileSync(p, "utf8").split("\n")[3] : null;
};
