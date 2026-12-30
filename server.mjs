// Draws the files Dazzi has already indexed on this Mac, and lights the ones that match a question.
// Uses only Node and the search tool inside Dazzi.app. Reads the index, writes nothing, listens on this Mac only.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { basename, dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = join(dirname(fileURLToPath(import.meta.url)), "app"), PORT = Number(process.env.PORT ?? 4791);
const MAX_FILES = 1200, MAX_PER_FOLDER = 190, MAX_FOLDERS = 12, MAX_PASSAGES = 6; // the brain has 12 areas with 203 or more places each
// Light at most 8 files, and only those scoring at least 0.35 of the best match. Dazzi stretches scores so that the last
// candidate is 0, so the cut only holds for this number of candidates: with 24, unrelated files pass it.
const ASK_FOR = 12, BEST = 8, NEAR_BEST = 0.35;
const stop = (text) => { console.error(`\n${text}\n`); process.exit(1); };
const json = (p) => { try { return JSON.parse(readFileSync(p, "utf8")); } catch { return null; } };

const APP = [process.env.DAZZI_APP, "/Applications/Dazzi.app", join(homedir(), "Applications/Dazzi.app")].find((p) => p && existsSync(p));
if (!APP) stop("Dazzi.app was not found. Install it from https://dazziapp.com/download/ and open it once.");
const TOOLS = join(APP, "Contents/Resources/tools"), NODE = join(TOOLS, "node/bin/node"), CLI = join(TOOLS, "librarian/dist/cli/index.js");
const HOME = process.env.AUTORAG_HOME || json(join(homedir(), ".autorag/home-location.json"))?.home || join(homedir(), ".autorag");
const config = json(process.env.AUTORAG_CONFIG || join(HOME, "config.json"));
if (!config) stop("Dazzi has not been set up yet. Open Dazzi, choose your folders, and wait until it has read them.");
const STORE = [config.workspacePath && join(config.workspacePath, ".autorag"), HOME].find((p) => p && existsSync(join(p, "parsed/stage/snapshot.json")));
if (!STORE) stop("Dazzi has not finished reading your files yet. Leave it open for a while and try again.");

// every indexed file: { path: "/Work/Meetings/kickoff.md", mtime }
function indexed() {
  const items = Object.values(json(join(STORE, "parsed/stage/snapshot.json"))?.items ?? {}), out = [];
  for (const it of items) { try { const v = JSON.parse(it.version); if (typeof v.virtualPath === "string") out.push({ path: v.virtualPath, mtime: Number(v.sourceMtimeNs ?? 0) / 1e9 }); } catch { /* an entry this version cannot read */ } }
  return out.sort((a, b) => b.mtime - a.mtime);
}
function passagesOf(path) {
  let text = ""; try { text = readFileSync(join(STORE, "minsync/files", `${path}.md`), "utf8").slice(0, 24000); } catch { /* listed but its text is gone */ }
  return text.split(/\n\s*\n|\n(?=\|)/).map((x) => x.trim()).filter((x) => x && !/^[|\s:-]+$/.test(x)).map((x) => x.slice(0, 420));
}
// Groups of files become petals and brain areas. Start from the chosen folders and open the largest one until there are enough groups.
function group(files) {
  const groups = new Map(), closed = new Set(), add = (name, depth, f) => { if (!groups.has(name)) groups.set(name, { depth, files: [] }); groups.get(name).files.push(f); };
  for (const f of files) add(`/${f.path.split("/")[1]}`, 1, f);
  if (groups.size > MAX_FOLDERS) fold(groups, "/Other folders", MAX_FOLDERS);
  for (;;) {
    const next = [...groups].filter(([n]) => !closed.has(n)).sort((a, b) => b[1].files.length - a[1].files.length)[0]; if (!next || (groups.size > 5 && next[1].files.length < files.length * .12)) break;
    const [name, g] = next, kids = new Map(); for (const f of g.files) { const p = f.path.split("/"), k = p.length > g.depth + 2 ? `${name}/${p[g.depth + 1]}` : name; if (!kids.has(k)) kids.set(k, { depth: k === name ? g.depth : g.depth + 1, files: [] }); kids.get(k).files.push(f); }
    const room = MAX_FOLDERS - groups.size + 1; if (name === "/Other folders" || kids.size < 2 && kids.has(name) || room < 2) { closed.add(name); continue; }
    groups.delete(name); if (kids.size > room) fold(kids, name, room); for (const [k, v] of kids) groups.set(k, v); closed.add(name);
  }
  const short = new Map(), used = new Map(); for (const n of groups.keys()) { const s = basename(n); used.set(s, (used.get(s) ?? 0) + 1); } for (const n of groups.keys()) short.set(n, used.get(basename(n)) > 1 ? n.split("/").slice(-2).join("/") : basename(n));
  return [...groups].map(([n, g]) => ({ name: short.get(n), files: g.files }));
}
function fold(map, name, keep) { // the smallest groups move into one
  const order = [...map].filter(([n]) => n !== name).sort((a, b) => b[1].files.length - a[1].files.length), rest = order.slice(keep - 1), into = map.get(name) ?? { depth: 1, files: [] };
  for (const [n, g] of rest) { into.files.push(...g.files); map.delete(n); } if (into.files.length) map.set(name, into);
}
// Neighbours are files that share rare words. Dazzi's own meaning index is optional, so this must not need it.
function neighbours(files) {
  const words = files.map((f) => { const n = new Map(); for (const w of `${f.name} ${f.passages.join(" ")}`.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []) n.set(w, (n.get(w) ?? 0) + 1); return n; }), where = new Map();
  words.forEach((n, i) => { for (const w of n.keys()) (where.get(w) ?? where.set(w, []).get(w)).push(i); });
  const idf = (w) => Math.log(files.length / where.get(w).length), size = words.map((n) => Math.sqrt([...n].reduce((t, [w, c]) => t + (Math.log1p(c) * idf(w)) ** 2, 0)) || 1), most = Math.max(4, files.length * .08);
  files.forEach((f, i) => { const score = new Map(); for (const [w, c] of words[i]) { const at = where.get(w); if (at.length < 2 || at.length > most) continue; const v = Math.log1p(c) * idf(w) ** 2; for (const j of at) if (j !== i) score.set(j, (score.get(j) ?? 0) + v * Math.log1p(words[j].get(w)) / size[j]); }
    const near = [...score].sort((a, b) => b[1] - a[1]).map(([j]) => j), other = (n) => (i * 7 + n * 31 + 1) % files.length, fill = (list, want) => { for (let n = 0; list.length < want && n < files.length; n++) { const j = other(n); if (j !== i && !list.includes(j)) list.push(j); } return list.map((j) => files[j].path); };
    f.near = fill(near.slice(0, 10), Math.min(3, files.length - 1)); f.across = fill(near.filter((j) => files[j].folder !== f.folder).slice(0, 5), Math.min(3, files.length - 1)); });
}
function build() {
  const all = indexed(), groups = group(all), share = Math.min(1, MAX_FILES / all.length), files = [];
  for (const g of groups) for (const f of g.files.slice(0, Math.min(MAX_PER_FOLDER, Math.max(3, Math.round(g.files.length * share))))) { const p = passagesOf(f.path).slice(0, MAX_PASSAGES); files.push({ path: f.path, name: basename(f.path), folder: g.name, mtime: f.mtime, passages: p.length ? p : [basename(f.path)] }); }
  neighbours(files);
  return { total: all.length, folders: groups.map((g) => g.name).sort(), count: Object.fromEntries(groups.map((g) => [g.name, g.files.length])), folderOf: Object.fromEntries(groups.flatMap((g) => g.files.map((f) => [f.path, g.name]))), files };
}
const { folderOf, ...drawn } = build();
if (drawn.files.length < 2) stop("Dazzi has indexed fewer than two files. Add a folder in Dazzi and wait until it has read it.");

const plain = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
function search(q) {
  return new Promise((done, fail) => {
    const run = spawn(NODE, [CLI, "lite", "retrieve", q, "--json", "--top-k", String(ASK_FOR)], { env: { ...process.env, AUTORAG_HOME: HOME, PATH: [join(TOOLS, "node/bin"), join(TOOLS, "bin"), process.env.PATH].join(":") }, stdio: ["ignore", "pipe", "pipe"] }), out = [], err = [];
    const late = setTimeout(() => run.kill(), 60000); run.stdout.on("data", (d) => out.push(d)); run.stderr.on("data", (d) => err.push(d)); run.on("error", fail);
    run.on("close", () => { clearTimeout(late); let r; try { r = JSON.parse(Buffer.concat(out)); } catch { return fail(new Error(Buffer.concat(err).toString().slice(0, 400) || "Dazzi's search gave no answer")); }
      const top = r.results?.[0]?.score ?? 0, seen = new Map(), asked = new Set(plain(q).split(" ").filter((w) => w.length > 2));
      for (const x of r.results ?? []) { const path = x.metadata?.virtualPath; if (!(path in folderOf) || x.score < top * NEAR_BEST || x.score <= 0) continue; if (!seen.has(path) && seen.size < BEST) seen.set(path, []); seen.get(path)?.push(x.content); }
      done([...seen].map(([path, found]) => { const passages = passagesOf(path), text = plain(found.join(" ")), hit = passages.map((p, i) => ({ i, in: text.includes(plain(p)), n: plain(p).split(" ").filter((w) => asked.has(w)).length })).filter((p) => p.in).sort((a, b) => b.n - a.n || a.i - b.i).slice(0, 3); return { path, name: basename(path), folder: folderOf[path], passages: (hit.length ? hit.map((p) => passages[p.i]) : [found[0].split("\n").slice(1).join("\n").trim().slice(0, 420) || basename(path)]) }; })); });
  });
}

const TYPE = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };
const server = createServer(async (req, res) => {
  const send = (code, type, body) => { res.writeHead(code, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:" }); res.end(body); };
  // only a page served from here may read your files: another site cannot reach this address under its own name
  if (![`127.0.0.1:${PORT}`, `localhost:${PORT}`].includes(req.headers.host) || !["same-origin", "none", undefined].includes(req.headers["sec-fetch-site"])) return send(403, "text/plain", "no");
  const url = new URL(req.url, "http://x"); if (req.method !== "GET") return send(405, "text/plain", "no");
  if (url.pathname === "/data/files.json") return send(200, TYPE[".json"], JSON.stringify(drawn));
  if (url.pathname === "/ask") { const q = (url.searchParams.get("q") ?? "").trim().slice(0, 400); if (!q || q.startsWith("-")) return send(200, TYPE[".json"], '{"evidence":[]}'); try { return send(200, TYPE[".json"], JSON.stringify({ evidence: await search(q) })); } catch (e) { console.error(e.message); return send(500, TYPE[".json"], '{"error":true}'); } }
  let at; try { at = normalize(join(HERE, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname))); } catch { return send(400, "text/plain", "no"); }
  if (!at.startsWith(HERE + sep) || !TYPE[extname(at)] || !existsSync(at)) return send(404, "text/plain", "not found"); send(200, TYPE[extname(at)], readFileSync(at));
});
server.on("error", (e) => stop(e.code === "EADDRINUSE" ? `Port ${PORT} is in use. Try: PORT=4800 bash start.sh` : e.message));
server.listen(PORT, "127.0.0.1", () => { const url = `http://127.0.0.1:${PORT}/`; console.log(`${drawn.files.length} of ${drawn.total} files drawn. Open ${url}\nPress Control-C to stop.`); if (!process.env.NO_OPEN) spawn("open", [url], { stdio: "ignore" }); });
