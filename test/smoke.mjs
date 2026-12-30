// Runs the viewer the way a person does, on made-up files and AI chats with an index of its own: node test/smoke.mjs
// Needs Dazzi installed. Never touches your own Dazzi index or chats.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CLI, NODE, TOOLS, toolEnv } from "../dazzi.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), ".."), WINDOWS = process.platform === "win32", PORT = process.env.PORT ?? "4877", AT = `http://127.0.0.1:${PORT}`;
const FILES = {
  "Meetings/2026-10-02 kickoff.md": "# Kickoff\n\nThe harbor project starts on Monday. Nora owns the schedule.",
  "Meetings/Q4/retro.md": "# Retro\n\nWe shipped late because the review queue was full.",
  "Mail/lease renewal.txt": "The apartment lease renews in March. The landlord allows one cat and asks for a pet deposit of 300 dollars.",
  "Mail/dentist.txt": "Your dentist appointment moved to Thursday at nine.",
  "Invoices/tarn-coffee.md": "# Invoice\n\nTarn Coffee, 12 bags of espresso beans, 480 dollars, due in 30 days.",
  "Invoices/회의실 대여.md": "# 회의실 대여\n\n회의실 대여료는 12만 원이고 말일에 이체한다.",
  "Research/tides.md": "# Tides\n\nSpring tides follow the full moon and the new moon.",
};
const at = "2026-10-05T09:00:00Z", rows = (list) => `${list.map((x) => JSON.stringify(x)).join("\n")}\n`;
const CHATS = {
  "claude/web/c1.jsonl": rows([["user", "why does the signup button do nothing"], ["assistant", [{ type: "text", text: "A transparent banner on top of the button was taking the clicks. I moved the banner down." }]]].map(([role, content]) => ({ type: role, sessionId: "c1", cwd: "/work/web", timestamp: at, message: { role, content } }))),
  "codex/rollout-2026-10-05T09-00-00-x1.jsonl": rows([{ timestamp: at, type: "session_meta", payload: { session_id: "x1", cwd: "/work/bot", thread_source: "user" } }, ...[["user", "input_text", "결제 재시도는 몇 번으로 정했지"], ["assistant", "output_text", "결제 재시도는 세 번으로 정했습니다. 간격은 십 초입니다."]].map(([role, type, text]) => ({ timestamp: at, type: "response_item", payload: { type: "message", role, content: [{ type, text }] } }))]),
  "gemini/tmp/game/chats/session-2026-10-05T09-00-g1.jsonl": rows([{ sessionId: "g1", projectHash: "game", startTime: at, lastUpdated: at, kind: "main", directories: ["/work/game"] }, { id: "1", timestamp: at, type: "user", content: "make the dragon slower" }, { id: "2", timestamp: at, type: "gemini", content: "The dragon now moves at half its old speed." }]),
};
const box = mkdtempSync(join(tmpdir(), "finder-brain-")), home = join(box, "home"), data = join(box, "chats"), env = { AUTORAG_HOME: home, WOMBAT_DATA_DIR: data, PORT, NO_OPEN: "1" };
const failed = []; const check = (what, ok, saw = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${what}${ok ? "" : ` ${JSON.stringify(saw)}`}`); if (!ok) failed.push(what); };
// waits without stopping this process: while it stands still, the connection to the viewer goes stale and the next request fails
const run = (file, args, timeout) => new Promise((done) => { const p = spawn(file, args, { timeout }), out = { stdout: "", stderr: "" }; for (const k of ["stdout", "stderr"]) { p[k].setEncoding("utf8"); p[k].on("data", (d) => { out[k] += d; }); } p.on("error", (e) => { out.stderr += e; done(out); }); p.on("close", () => done(out)); });
const get = async (path) => { const r = await fetch(AT + path); return { status: r.status, body: await r.text() }; };
const tool = (...args) => { const r = spawnSync(NODE, [CLI, "lite", ...args], { cwd: box, env: toolEnv(env), encoding: "utf8", timeout: 240000 }); if (r.status !== 0) throw new Error(`lite ${args[0]} exited ${r.status}\n${r.stdout}\n${r.stderr}`); return r.stdout; };
let viewer;
try {
  for (const [name, text] of Object.entries(FILES)) { const p = join(box, "files", name); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); }
  for (const [name, text] of Object.entries(CHATS)) { const p = join(box, "sessions", name); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); }
  mkdirSync(home); tool("init", "--search-paths", ["Meetings", "Mail", "Invoices", "Research"].map((d) => join(box, "files", d)).join(","), "--workspace", join(box, "work"));
  { const p = join(home, "config.json"), c = JSON.parse(readFileSync(p, "utf8")), from = (d) => [join(box, "sessions", d)]; // only these three folders are read, never the chats of the person who runs this
    writeFileSync(p, JSON.stringify({ ...c, datasources: { wombat: { connector: { agents: ["claude-code", "codex", "gemini"], sources: { "claude-code": from("claude"), codex: from("codex"), gemini: from("gemini") } } } } })); }
  if (process.env.LOW_SPEC) { // LOW_SPEC=1: chats are indexed as on a Mac with 8 GB of memory, where Dazzi 0.10.4 cannot search them
    mkdirSync(join(data, "mirror"), { recursive: true }); const r = spawnSync(join(TOOLS, "bin", WINDOWS ? "minsync.exe" : "minsync"), ["init", "--quiet"], { cwd: join(data, "mirror"), env: toolEnv({ MINSYNC_HARDWARE_OVERRIDE: JSON.stringify({ os: "macos", arch: "aarch64", cores: 8, total_ram_bytes: 8 * 2 ** 30 }) }), encoding: "utf8" });
    if (r.status !== 0) throw new Error(`minsync init: ${r.stderr}`); }
  tool("refresh");
  { const r = JSON.parse(tool("retrieve", "signup button", "--json", "--top-k", "12")), blind = (r.unsearched ?? []).some((u) => u.surface === "wombat"); console.log(`note Dazzi ${blind ? "can't search" : "searches"} AI chats itself here`); if (process.env.LOW_SPEC) check("LOW_SPEC takes Dazzi's own chat search away", blind); }
  viewer = WINDOWS ? spawn("cmd", ["/c", "start.bat"], { cwd: ROOT, env: { ...process.env, ...env } }) : spawn("bash", ["start.sh"], { cwd: ROOT, env: { ...process.env, ...env } });
  let said = ""; for (const s of [viewer.stdout, viewer.stderr]) s.on("data", (d) => { said += d; });
  for (let i = 0; i < 100 && !said.includes("Open http") && viewer.exitCode === null; i++) await new Promise((r) => setTimeout(r, 200));
  check("the start file opens the viewer", said.includes(`10 of 10 files and AI chats drawn. Open ${AT}/`), said); if (failed.length) throw new Error("the viewer did not start");
  const drawn = JSON.parse((await get("/data/files.json")).body);
  check("every file is drawn, in its folder", drawn.files.filter((f) => !f.chat).map((f) => `${f.folder}/${f.name}`).sort().join() === Object.keys(FILES).map((f) => f.split("/").slice(-2).join("/")).sort().join(), drawn.files.map((f) => `${f.folder}/${f.name}`));
  const chats = drawn.files.filter((f) => f.chat).map((f) => `${f.folder}/${f.name}`).sort();
  check("every AI chat is drawn, under its AI", chats.join() === ["Claude Code/why does the signup button do nothing", "Codex/결제 재시도는 몇 번으로 정했지", "Gemini CLI/make the dragon slower"].join() && drawn.chats === 3, chats);
  check("their text was found", drawn.files.every((f) => f.passages.join(" ") !== f.name && f.passages[0].length > 5), drawn.files.map((f) => f.passages[0]));
  for (const [q, want] of [["pet deposit for the cat", "lease renewal.txt"], ["espresso beans invoice", "tarn-coffee.md"], ["회의실 대여료", "회의실 대여.md"], ["clicks on the signup button", "why does the signup button do nothing"], ["결제 재시도 간격", "결제 재시도는 몇 번으로 정했지"], ["dragon speed", "make the dragon slower"]]) { const r = JSON.parse((await get(`/ask?q=${encodeURIComponent(q)}`)).body); check(`"${q}" lights ${want}`, r.evidence?.[0]?.name === want, r); }
  check("the page is served", (await get("/")).status === 200 && (await get("/three/build/three.module.js")).status === 200);
  check("the blue look is served", (await get("/blue/")).body.includes("blue.js") && (await get("/blue/brain.bin.gz")).status === 200 && (await get("/")).body.includes('href="./blue/"'));
  if (process.env.BROWSER) { // BROWSER=<path of Chrome or Edge>: open the blue look in it, ask, and read the page it ends up with
    const r = await run(process.env.BROWSER, ["--headless=new", "--no-first-run", `--user-data-dir=${join(box, "browser")}`, "--window-size=1280,800", ...(process.env.BROWSER_ARGS ?? "").split(" ").filter(Boolean), "--virtual-time-budget=15000", "--dump-dom", `${AT}/blue/?still&q=${encodeURIComponent("clicks on the signup button")}`], 180000), dom = r.stdout, html = /<html[^>]*>/.exec(dom)?.[0] ?? "";
    check("the blue look draws without an error", html.includes('data-ready="1"') && !html.includes("data-error"), html || r.stderr.slice(-600)); check("the blue look names the chat that matches", /class="tag"[^>]*>.*?why does the signup button do nothing/s.test(dom), /<div id="count"[^>]*>.*?<\/div>/s.exec(dom)?.[0]); }
  for (const p of ["/..%2f..%2fserver.mjs", "/..%5c..%5cserver.mjs", "/..%5cdazzi.mjs"]) { const r = await get(p); check(`${p} is refused`, r.status === 404 && !r.body.includes("import"), r.status); }
} catch (e) { check("the run finished", false, `${e.message} ${e.cause?.code ?? ""}`.slice(0, 1500)); } finally {
  if (viewer?.pid) { if (WINDOWS) spawnSync("taskkill", ["/pid", String(viewer.pid), "/t", "/f"]); else viewer.kill(); }
  await new Promise((r) => setTimeout(r, 500)); try { rmSync(box, { recursive: true, force: true, maxRetries: 5 }); } catch { console.log(`left behind: ${box}`); }
}
console.log(failed.length ? `${failed.length} failed` : "all passed"); process.exit(failed.length ? 1 : 0);
