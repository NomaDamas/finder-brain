// Runs the viewer the way a person does, on made-up files with an index of its own: node test/smoke.mjs
// Needs Dazzi installed. Never touches your own Dazzi index.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CLI, NODE, toolEnv } from "../dazzi.mjs";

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
const box = mkdtempSync(join(tmpdir(), "finder-brain-")), home = join(box, "home"), env = { AUTORAG_HOME: home, PORT, NO_OPEN: "1" };
const failed = []; const check = (what, ok, saw = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${what}${ok ? "" : ` ${JSON.stringify(saw)}`}`); if (!ok) failed.push(what); };
const get = async (path) => { const r = await fetch(AT + path); return { status: r.status, body: await r.text() }; };
const tool = (...args) => { const r = spawnSync(NODE, [CLI, "lite", ...args], { cwd: box, env: toolEnv(env), encoding: "utf8", timeout: 240000 }); if (r.status !== 0) throw new Error(`lite ${args[0]} exited ${r.status}\n${r.stdout}\n${r.stderr}`); return r.stdout; };
let viewer;
try {
  for (const [name, text] of Object.entries(FILES)) { const p = join(box, "files", name); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); }
  mkdirSync(home); tool("init", "--search-paths", ["Meetings", "Mail", "Invoices", "Research"].map((d) => join(box, "files", d)).join(","), "--workspace", join(box, "work")); tool("refresh");
  viewer = WINDOWS ? spawn("cmd", ["/c", "start.bat"], { cwd: ROOT, env: { ...process.env, ...env } }) : spawn("bash", ["start.sh"], { cwd: ROOT, env: { ...process.env, ...env } });
  let said = ""; for (const s of [viewer.stdout, viewer.stderr]) s.on("data", (d) => { said += d; });
  for (let i = 0; i < 100 && !said.includes("Open http") && viewer.exitCode === null; i++) await new Promise((r) => setTimeout(r, 200));
  check("the start file opens the viewer", said.includes(`7 of 7 files drawn. Open ${AT}/`), said); if (failed.length) throw new Error("the viewer did not start");
  const drawn = JSON.parse((await get("/data/files.json")).body);
  check("every file is drawn, in its folder", drawn.files.map((f) => `${f.folder}/${f.name}`).sort().join() === Object.keys(FILES).map((f) => f.split("/").slice(-2).join("/")).sort().join(), drawn.files.map((f) => `${f.folder}/${f.name}`));
  check("their text was found", drawn.files.every((f) => f.passages.join(" ") !== f.name && f.passages[0].length > 5), drawn.files.map((f) => f.passages[0]));
  for (const [q, want] of [["pet deposit for the cat", "lease renewal.txt"], ["espresso beans invoice", "tarn-coffee.md"], ["회의실 대여료", "회의실 대여.md"]]) { const r = JSON.parse((await get(`/ask?q=${encodeURIComponent(q)}`)).body); check(`"${q}" lights ${want}`, r.evidence?.[0]?.name === want, r); }
  check("the page is served", (await get("/")).status === 200 && (await get("/three/build/three.module.js")).status === 200);
  for (const p of ["/..%2f..%2fserver.mjs", "/..%5c..%5cserver.mjs", "/..%5cdazzi.mjs"]) { const r = await get(p); check(`${p} is refused`, r.status === 404 && !r.body.includes("import"), r.status); }
} catch (e) { check("the run finished", false, String(e.message).slice(0, 1500)); } finally {
  if (viewer?.pid) { if (WINDOWS) spawnSync("taskkill", ["/pid", String(viewer.pid), "/t", "/f"]); else viewer.kill(); }
  await new Promise((r) => setTimeout(r, 500)); try { rmSync(box, { recursive: true, force: true, maxRetries: 5 }); } catch { console.log(`left behind: ${box}`); }
}
console.log(failed.length ? `${failed.length} failed` : "all passed"); process.exit(failed.length ? 1 : 0);
