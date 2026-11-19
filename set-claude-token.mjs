// Saves a long-life Claude sign-in token for Hamza's agents.  Run:  npm run claude-token
// 1) It opens Claude's own token setup (sign in in the browser).  2) Paste the token it prints.  Saved to .cerebro-claude-token, readable only by you.
import { spawnSync } from "node:child_process";
import { writeFileSync, chmodSync, existsSync } from "node:fs";
import readline from "node:readline";

const BIN = ["./node_modules/@anthropic-ai/claude-agent-sdk-darwin-arm64/claude", "./node_modules/@anthropic-ai/claude-agent-sdk-darwin-x64/claude",
  "./node_modules/@anthropic-ai/claude-agent-sdk-linux-x64/claude"].find((p) => existsSync(p)) || "claude";
console.log("\nCEREBRO · CLAUDE SIGN-IN\n\nStep 1. Claude opens a browser page. Sign in with your Claude account and approve.");
console.log("        When it finishes, it prints a long token starting with sk-ant-oat. Copy all of it.\n");
spawnSync(BIN, ["setup-token"], { stdio: "inherit" });

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const tok = await new Promise((r) => rl.question("\nStep 2. Paste the token here and press Enter: ", (a) => r(a.replace(/\s+/g, ""))));
rl.close();
if (!/^sk-ant-/.test(tok)) { console.log("That does not look like a Claude token (it should start with sk-ant-). Nothing saved. Run npm run claude-token again."); process.exit(1); }
writeFileSync(".cerebro-claude-token", tok + "\n", { mode: 0o600 }); try { chmodSync(".cerebro-claude-token", 0o600); } catch {}
console.log("\nSaved. Restart Hamza: Ctrl+C in its window, then npm run online. The Terminal will say: Claude sign-in: using the saved Hamza token.");
