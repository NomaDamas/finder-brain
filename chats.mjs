// The AI chats Dazzi has read on this computer: Claude Code, Codex, Gemini CLI and the other coding agents it knows.
// The list and the text come from the copy that Dazzi's own reader keeps. Your original chats are not opened.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { TOOLS, toolEnv } from "./dazzi.mjs";

const NAMES = { "claude-code": "Claude Code", codex: "Codex", gemini: "Gemini CLI", antigravity: "Antigravity", copilot: "GitHub Copilot", opencode: "OpenCode", omp: "oh-my-pi", kiro: "Kiro CLI", droid: "Factory Droid", vibe: "Mistral Vibe", codebuddy: "CodeBuddy", iflow: "iFlow", qwen: "Qwen Code", kilo: "Kilo Code" };
const nameOf = (agent) => NAMES[agent] ?? agent[0].toUpperCase() + agent.slice(1);
const home = (p) => p.replace(/^~(?=[\\/]|$)/, homedir());

// { path, name, group, mtime, text }: path is the key that Dazzi's search gives back for the same chat
export function readChats(config) {
  const link = Object.entries(config.datasources ?? {}).find(([name, d]) => (d?.type ?? name) === "wombat")?.[1]; if (!link) return [];
  const dir = home(link.connector?.dataDir || process.env.WOMBAT_DATA_DIR || join(homedir(), ".wombat")); if (!existsSync(join(dir, "catalog.sqlite3"))) return [];
  const run = spawnSync(join(TOOLS, "bin", process.platform === "win32" ? "wombat.exe" : "wombat"), ["--data-dir", dir, "--json", "sessions", "--limit", "20000"], { env: toolEnv(), encoding: "utf8", maxBuffer: 1 << 28, timeout: 30000, windowsHide: true });
  let list; try { list = JSON.parse(run.stdout); } catch { console.error("Dazzi's AI chats could not be read, so only files are drawn."); return []; }
  return list.map((s) => ({ path: s.catalog_key, name: title(s), group: nameOf(s.agent), mtime: Date.parse(s.ended_at ?? s.started_at ?? 0) / 1000 || 0, text: join(dir, "mirror", s.mirror_rel_path) }));
}
function title(s) { const t = (s.title ?? "").replace(/\s+/g, " ").trim(); return t ? (t.length > 60 ? `${t.slice(0, 59)}…` : t) : `Chat, ${(s.started_at ?? "").slice(0, 10) || s.session_id.slice(0, 8)}`; }
// what was said, one piece per turn
export function turnsOf(file) {
  let text = ""; try { text = readFileSync(file, "utf8").slice(0, 60000); } catch { /* listed but its text is gone */ }
  return text.split(/^## Turn \d+ \|.*$/m).slice(1).map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean).map((x) => x.slice(0, 420));
}
