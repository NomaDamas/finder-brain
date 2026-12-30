import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// Every seed is one indexed file, every petal one folder, every petal dot one passage of a file in it.
// The same points also form a brain: a folder is one area, a file one bright cell, a passage one small dot near it. The white dots only draw the folds.
const D = await (await fetch("./data/files.json")).json();
const B = await (await fetch("./data/brain.json")).json();
const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), FILM = Q.has("film"); document.documentElement.classList.toggle("film", FILM); const GAP = FILM ? 66 : 40;
await document.fonts.load("600 24px Pretendard");
const GOLD = new THREE.Color("#ffb91f"), SEED = new THREE.Color("#c9a877"), DUST = new THREE.Color("#c08a2c"), BONE = new THREE.Color("#e9e2d2"), EMBER = new THREE.Color("#ff7a1c");
const files = [...D.files].sort((a, b) => b.mtime - a.mtime);
const folders = D.folders, N = files.length;
const byPath = new Map(files.map((f, i) => [f.path, i]));
const GA = Math.PI * (3 - Math.sqrt(5)), R = 4.1;
const h = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const seedPos = files.map((_, i) => { const r = R * Math.sqrt((i + 3) / (N + 3)), a = i * GA; return new THREE.Vector3(Math.cos(a) * r, 0.62 * (1 - (r / R) ** 2) + (h(i) - .5) * .1, Math.sin(a) * r); });
const GALAXY = new URLSearchParams(location.search).get("shape") === "galaxy";
const petalPoint = (k, u, v) => { if (GALAXY) { const g = k % 3, a = (Math.floor(k / 3) + u * .94) / 4 * Math.PI * 2 + g * .7, q = 5.3 + g * 1.35 + v * .34; return new THREE.Vector3(Math.cos(a) * q, .08 * Math.sin(u * 40 + v * 9), Math.sin(a) * q); } // u along the petal 0..1, v across -1..1
  const a0 = (k / folders.length) * Math.PI * 2, len = 4.3, w = 1.5 * Math.sin(Math.PI * Math.min(1, u * .86 + .14)) ** .62;
  const r = R * .99 + u * len, s = v * w; const c = Math.cos(a0), z = Math.sin(a0);
  return new THREE.Vector3(c * r - z * s, .12 + .62 * Math.sin(u * 2.1) - .22 * u * u - .2 * v * v, z * r + c * s); };
const dust = [];
files.forEach((f, i) => { const k = folders.indexOf(f.folder); f.passages.forEach((_, j) => { const n = dust.length; dust.push({ file: i, j, pos: petalPoint(k, h(n) ** .8, (h(n + 9000) * 2 - 1)) }); }); });
const dustOf = (i, j) => dust.findIndex((d) => d.file === i && d.j === j);

// brain: petals and areas are paired by their angle, so points travel to the nearest part of it
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const K = folders.length, ring = B.areas.map((a, n) => ({ n, a: Math.atan2(-a.at[1], a.at[0]) })).sort((a, b) => a.a - b.a), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const petalRing = folders.map((_, k) => ({ k, a: turn(k / K * Math.PI * 2) })).sort((a, b) => a.a - b.a), areaOf = [];
{ let best = 1e9, at = 0; for (let o = 0; o < K; o++) { const c = petalRing.reduce((t, p, n) => t + turn(p.a - ring[(n + o) % K].a) ** 2, 0); if (c < best) { best = c; at = o; } } petalRing.forEach((p, n) => { areaOf[p.k] = B.areas[ring[(n + at) % K].n]; }); }
const seedCell = [], dustCell = []; // [x, y, z, nx, ny, nz]
folders.forEach((f, k) => { const sites = areaOf[k].sites, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mine = files.flatMap((x, i) => x.folder === f ? [i] : []); let gap = .75, taken = [];
  while (taken.length < mine.length) { taken = []; for (const c of sites) if (taken.length < mine.length && taken.every((t) => far(t, c) > gap)) taken.push(c); gap *= .9; }
  mine.forEach((i, n) => { seedCell[i] = taken[n]; const by = [...sites].sort((a, b) => far(a, taken[n]) - far(b, taken[n])); dust.forEach((d, m) => { if (d.file === i) dustCell[m] = by[1 + Math.floor(h(m + 51) * 16)]; }); }); });
const M = B.shell.length / 6;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
let ratio = Number(Q.get("px")) || devicePixelRatio; renderer.setClearColor("#060605"); document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .1, 100), root = new THREE.Group(); scene.add(root);

const look = { brain: { value: 0 }, scan: { value: -99 }, gold: { value: GOLD } };
function cloud(n, flower, cell, size, color, limb, live) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), C = new Float32Array(n * 3), Nn = new Float32Array(n * 3), S = new Float32Array(n), L = new Float32Array(n).fill(1), to = { flower: new Float32Array(n * 3), brain: new Float32Array(n * 3), scatter: new Float32Array(n * 3) }, late = new Float32Array(n);
  for (let i = 0; i < n; i++) { flower(i).toArray(to.flower, i * 3); const c = cell(i); for (let a = 0; a < 3; a++) { Nn[i * 3 + a] = c[a + 3]; to.brain[i * 3 + a] = c[a] + c[a + 3] * (live ? .05 : 0); }
    const u = h(i * 1.7 + n) * 2 - 1, a = h(i * 2.3 + n) * Math.PI * 2, q = Math.sqrt(1 - u * u), R1 = 7 + 13 * h(i * 3.1 + n); to.scatter.set([Math.cos(a) * q * R1 * 1.5, u * R1, Math.sin(a) * q * R1], i * 3); late[i] = h(i * 4.7 + n);
    color(i).toArray(C, i * 3); S[i] = size(i); }
  P.set(to.flower); for (const [k, a, z] of [["position", P, 3], ["color", C, 3], ["nor", Nn, 3], ["size", S, 1], ["lit", L, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, z));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { ...look, px: { value: 1 }, gain: { value: 1 }, limb: { value: limb } },
    vertexShader: `attribute vec3 color,nor;attribute float size,lit;uniform float px,brain,scan,gain,limb;uniform vec3 gold;varying vec3 vC;void main(){vec4 w=modelMatrix*vec4(position,1.),m=viewMatrix*w;float face=dot(normalize(mat3(modelMatrix)*nor),normalize(cameraPosition-w.xyz));float up=clamp(lit-1.,0.,3.)+.95*exp(-pow((w.x-scan)*3.2,2.)),on=clamp(up,0.,1.);float seen=mix(mix(1.,smoothstep(-.12,.3,face)*(1.+limb*pow(1.-clamp(face,0.,1.),2.)),brain),1.,on);vC=mix(color,gold*1.5,on)*min(max(lit,on),1.6)*seen*gain;gl_Position=projectionMatrix*m;gl_PointSize=size*(1.+up*.75)*px/-m.z;}`,
    fragmentShader: `varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.25,d);gl_FragColor=vec4(vC*a,a);}` });
  const o = new THREE.Points(g, m); Object.assign(o, { frustumCulled: false, cur: new Float32Array(n).fill(1), tgt: new Float32Array(n).fill(1), P, to, from: new Float32Array(P), late, live }); root.add(o); return o; }
const seeds = cloud(N, (i) => seedPos[i], (i) => seedCell[i], (i) => (62 + 62 * Math.min(1, files[i].passages.length / 7)) * (.8 + .4 * h(i + 5)), (i) => SEED.clone().multiplyScalar(.42 + .75 * (1 - i / N) ** 1.6 + .22 * h(i + 31)), 0, seedPos);
const petals = cloud(dust.length, (i) => dust[i].pos, (i) => dustCell[i], (i) => 26 + 30 * h(i + 77) ** 2, (i) => DUST.clone().multiplyScalar(.6 + .8 * h(i + 400)), 0, dust.map((d) => d.pos));
const shell = cloud(M, (i) => dust[Math.floor(h(i + 13) * dust.length)].pos, (i) => B.shell.slice(i * 6, i * 6 + 6), (i) => 19 + 9 * h(i + 3), (i) => BONE.clone().multiplyScalar(.5 + .35 * h(i + 9)), 1.6, null);
const clouds = [seeds, petals, shell];

// One shape turns into another. "gather" flies in, "collapse" falls into one point and bursts out, "burst" flies apart.
let shape = "flower", morph = null; const form = { flower: 1, brain: 0, scatter: 0 };
function settle(name) { shape = name; morph = null; for (const k in form) form[k] = Number(k === name); for (const o of clouds) { o.P.set(o.to[name]); touch(o); } }
function touch(o) { o.geometry.attributes.position.needsUpdate = true; o.live?.forEach((v, i) => v.fromArray(o.P, i * 3)); }
function become(name, how = "collapse", dur = 1.7) { for (const o of clouds) o.from.set(o.P); morph = { how, dur, name, t0: clock, was: { ...form }, s0: spin, s1: how === "collapse" ? Math.ceil((spin + 3.6) / (Math.PI * 2)) * Math.PI * 2 - .45 : how === "gather" ? spin + .5 : nearest(START) }; shape = name; mode = "idle"; face = null; later = []; seeds.tgt.fill(1); petals.tgt.fill(1); shell.tgt.fill(1); setArcs([]); setLabels([]); markFolders(null); $("#count").className = ""; goal = home(); }
function runMorph() { const { how, dur, name, t0, was, s0, s1 } = morph, t = clamp((clock - t0) / dur), done = t >= 1, sm = (x) => x * x * (3 - 2 * x); spin = s0 + (s1 - s0) * (how === "collapse" ? sm(sm(t)) : 1 - (1 - t) ** 3);
  for (const o of clouds) { const { P, from, late } = o, to = o.to[name]; for (let i = 0, n = late.length; i < n; i++) { const T = clamp(t * 1.22 - late[i] * .22), x = i * 3; let a, b, w; if (how === "collapse") { if (T < .44) { a = 1 - .95 * (T / .44) ** 2.6; b = 0; w = 2.4 * (T / .44) ** 3; } else { b = 1 - (1 - (T - .44) / .56) ** 4; a = .05 * (1 - b); w = 2.4 * (1 - b); } } else { b = how === "gather" ? 1 - (1 - T) ** 4 : T ** 2.6; a = 1 - b; w = how === "gather" ? -1.1 * (1 - b) : 0; }
      const c = Math.cos(w), s = Math.sin(w), fx = from[x] * a + to[x] * b, fz = from[x + 2] * a + to[x + 2] * b; P[x] = fx * c + fz * s; P[x + 1] = from[x + 1] * a + to[x + 1] * b; P[x + 2] = fz * c - fx * s; } touch(o); }
  const w = sm(clamp(how === "collapse" ? (t - .36) / .2 : how === "gather" ? (t - .25) / .6 : t / .5)); for (const k in form) form[k] = was[k] * (1 - w) + (k === name ? w : 0);
  if (how === "collapse" && t > .44 && !morph.hit) { morph.hit = true; view.dist -= 7; }
  bloom.strength = .62 + (how === "collapse" ? .75 * Math.exp(-(((t - .43) / .1) ** 2)) : 0); if (done) { settle(name); if (name !== "scatter") idle(); } }
const rim = new THREE.Group(); root.add(rim); const rimMat = folders.map(() => new THREE.LineBasicMaterial({ color: "#8a6420", transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending }));
folders.forEach((_, k) => { const pts = []; for (let i = 0; i <= 40; i++) pts.push(petalPoint(k, i / 40, 1)); for (let i = 40; i >= 0; i--) pts.push(petalPoint(k, i / 40, -1)); rim.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), rimMat[k])); });
rim.visible = !GALAXY; const setRim = (f) => rimMat.forEach((m, k) => { m.tgt = f(folders[k]); });

const LMAX = 420, SEG = 22, lg = new THREE.BufferGeometry(), LP = new Float32Array(LMAX * SEG * 6), LC = new Float32Array(LMAX * SEG * 6);
lg.setAttribute("position", new THREE.BufferAttribute(LP, 3)); lg.setAttribute("color", new THREE.BufferAttribute(LC, 3));
const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); lines.frustumCulled = false; root.add(lines);
let arcs = [];
const setArcs = (list) => { arcs = list.slice(0, LMAX).map((l) => ({ ...l, t0: clock + (l.delay ?? 0) })); };
let fires = [], fired = 0; const tone = new THREE.Color();
function drawArcs() { let o = 0; const p = V3(), q = V3(), mid = V3(), b = form.brain; tone.copy(GOLD).lerp(EMBER, b * .75);
  const at = (a, t, out) => { mid.copy(a.from).add(a.to).multiplyScalar(.5 * (1 - .7 * b)); mid.y += a.lift * (1 - b); const s = 1 - t; return out.set(0, 0, 0).addScaledVector(a.from, s * s).addScaledVector(mid, 2 * s * t).addScaledVector(a.to, t * t); };
  const draw = (a, s0, s1, light) => { for (let i = 0; i < SEG; i++) { if (o >= LP.length) return; const u = s0 + (s1 - s0) * i / SEG, w = s0 + (s1 - s0) * (i + 1) / SEG, k = light(u); at(a, u, p).toArray(LP, o); at(a, w, q).toArray(LP, o + 3); for (let c = 0; c < 6; c += 3) { LC[o + c] = tone.r * k; LC[o + c + 1] = tone.g * k; LC[o + c + 2] = tone.b * k; } o += 6; } };
  for (const a of arcs) { const e = clamp((clock - a.t0) / a.dur), end = 1 - (1 - e) ** 3; if (end <= 0) continue; const ph = ((clock - a.t0 - a.dur) / .9) % 1.6; draw(a, 0, end, (u) => a.power * (.35 + .65 * u) * (1 + (e >= 1 ? 4 * Math.exp(-(((u - ph) * 9) ** 2)) : 0))); }
  for (const a of fires) { const e = (clock - a.t0) / a.dur; draw(a, clamp(e * 1.35 - .35), clamp(e * 1.35), (u) => .25 + 1.5 * clamp((u - e * 1.35 + .35) / .35) ** 2); }
  lg.setDrawRange(0, o / 3); lg.attributes.position.needsUpdate = lg.attributes.color.needsUpdate = true; }
// at rest the brain keeps firing: a spark runs from a file to one of its nearest files in the index, inside its folder or in another
function fire() { fires = fires.filter((a) => { if (clock - a.t0 < a.dur) return true; seeds.cur[a.b] = Math.max(seeds.cur[a.b], 2.6); return false; }); if (shape !== "brain" || morph || mode === "open" || mode === "ask") { fired = clock; return; }
  for (; fired < clock; fired += .03) { const n = Math.floor(fired * 1000), i = Math.floor(h(n) * N), to = h(n + 7) < .5 ? files[i].across : files[i].near, b = byPath.get(to[Math.floor(h(n + 5) * to.length)]); fires.push({ from: seedPos[i], to: seedPos[b], b, lift: 1, dur: .45 + .4 * h(n + 9), t0: clock }); } }

const haze = new THREE.Mesh(new THREE.PlaneGeometry(60, 36), new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, transparent: true, uniforms: { t: { value: 0 }, k: { value: 1 }, asp: { value: 1.44 } },
  vertexShader: `varying vec2 v;void main(){v=uv*2.-1.;gl_Position=vec4(position.xy/vec2(30.,18.),.999,1.);}`,
  fragmentShader: `varying vec2 v;uniform float t,k,asp;float H(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);}float F(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*N(p);p=p*2.03+7.;a*=.5;}return s;}
  void main(){vec2 p=v*vec2(1.18*asp,1.),q=v*vec2(1.53,1.5);float f=F(p*1.6+vec2(t*.01,0.)+F(p*2.2));float g=exp(-dot(q,q)*1.5);vec3 c=mix(vec3(.018,.028,.032),vec3(.16,.095,.03),g)*smoothstep(.3,.95,f)*(g*.9+.25);vec3 n=fract(vec3(gl_FragCoord.xyx)*.1031);n+=dot(n,n.yzx+33.33);c=max(c+(fract((n.x+n.y)*n.z)-.5)*.0035,0.);gl_FragColor=vec4(c*k,1.);}` }));
haze.renderOrder = -1; haze.frustumCulled = false; scene.add(haze);

const comp = new EffectComposer(renderer); comp.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .62, .55, .2); comp.addPass(bloom); comp.addPass(new OutputPass());
function size() { const w = innerWidth, H = innerHeight; renderer.setPixelRatio(Math.min(2, ratio)); renderer.setSize(w, H); comp.setPixelRatio(renderer.getPixelRatio()); comp.setSize(w, H); cam.aspect = w / H; cam.updateProjectionMatrix(); haze.material.uniforms.asp.value = w / H; const px = H * renderer.getPixelRatio() / 1000; for (const o of clouds) o.material.uniforms.px.value = px * 3.1; }
addEventListener("resize", size); size();

const BRAIN = { tilt: .13, dist: 27, x: .9, y: .3, z: 0 }, home = () => ({ ...(shape === "brain" ? BRAIN : HOME) });
let face = null, later = [];
const HOME = { tilt: .8, dist: 27.5, x: 1.7, y: -.1, z: 0 };
let clock = 0, last = performance.now(), mode = "idle", spin = .2, view = { ...HOME }, goal = { ...view }, drag = null;
const proj = new THREE.Vector3(), screen = (p) => { proj.copy(p).applyMatrix4(root.matrixWorld).project(cam); return [(proj.x + 1) / 2 * innerWidth, (1 - proj.y) / 2 * innerHeight]; };
let labels = [], column = [], askAt = 0;
const FOLDER = '<svg class="fo" viewBox="0 0 20 16"><path fill="#4a9eea" d="M1 3a2 2 0 012-2h4.200l1.900 2H17a2 2 0 012 2v8a2 2 0 01-2 2H3a2 2 0 01-2-2z"/><path fill="#7fc1ff" d="M1 6h18v7a2 2 0 01-2 2H3a2 2 0 01-2-2z"/></svg>';
const ALL = !D.chats ? "files" : D.chats === D.total ? "AI chats" : "files and AI chats";
const KIND = { md: ["M", "#7c7c82"], pdf: ["P", "#e8623d"], docx: ["W", "#4a72c9"], doc: ["W", "#4a72c9"], hwp: ["H", "#3f8fd2"], hwpx: ["H", "#3f8fd2"], xlsx: ["X", "#2f9e62"], xls: ["X", "#2f9e62"], pptx: ["S", "#d0603a"], ppt: ["S", "#d0603a"], csv: ["C", "#2aa198"], eml: ["@", "#3d9be9"], txt: ["T", "#7c7c82"], html: ["<", "#c9692f"] };
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const icon = (n, chat) => { const [l, c] = chat ? ["AI", "#8a63d2"] : KIND[n.split(".").pop().toLowerCase()] ?? ["F", "#7c7c82"]; return `<span class="ic" style="background:${c}"><b>${esc(l)}</b></span>`; };
const card = ({ name, chat }, n) => `${icon(name, chat)}<span>${esc(name)}</span>${n ? `<span class="no">${n}</span>` : ""}`;
function setLabels(list) { $("#labels").innerHTML = ""; $("#wires").innerHTML = ""; labels = list.map((l) => { const e = document.createElement("div"); e.className = l.cls; e.innerHTML = l.html; if (l.path) e.onclick = () => open(l.path, l.j); else if (l.cls === "lb open") e.onclick = () => ask(found); $("#labels").append(e); const wire = l.auto && $("#wires").appendChild(document.createElementNS("http://www.w3.org/2000/svg", "line")); return { ...l, e, wire, w: e.offsetWidth, t0: clock + (l.delay ?? 0) }; }); column = []; }
const START = -.3; // the last frame has the angle of the first one, so the film loops
const at = (p, s) => p.x * Math.cos(s) + p.z * Math.sin(s);
const areaTip = (k, out = 1) => { const [x, y, z] = areaOf[k].at, near = Math.abs(z) * Math.cos(spin) >= 0 ? 1 : -1; return V3(x * out, y * out, Math.abs(z) * near * out); };
const folderTip = (k) => shape === "brain" ? areaTip(k, 1.04) : petalPoint(k, .55, 0);
const petalNames = () => folders.map((f, k) => ({ cls: "pt", html: FOLDER + esc(f), pos: petalPoint(k, 1.09, 0) }));
// Cards stand one GAP apart, each as near its own dot as the others allow. Side and order are fixed when they appear, so nothing jumps while the disc turns.
function place() { const mx = innerWidth / 2, half = FILM ? 458 : mx - 18, top = FILM ? 190 : 120, bottom = innerHeight - (FILM ? 160 : 110); for (const l of labels) [l.x, l.y] = screen(l.pos);
  if (!column.length && labels.some((l) => l.auto && clock >= l.t0)) { column = labels.filter((l) => l.auto).sort((a, b) => a.y - b.y); column.forEach((l) => { l.left = l.x > mx; }); }
  const blocks = []; column.forEach((l, i) => { blocks.push({ s: l.y - i * GAP, n: 1 }); while (blocks.length > 1 && blocks.at(-2).s / blocks.at(-2).n > blocks.at(-1).s / blocks.at(-1).n) { const b = blocks.pop(); blocks.at(-1).s += b.s; blocks.at(-1).n += b.n; } });
  let i = 0; for (const b of blocks) for (let n = 0; n < b.n; n++, i++) column[i].cy = Math.max(top, Math.min(bottom - (column.length - 1) * GAP, b.s / b.n)) + i * GAP;
  for (const l of labels) { const o = clock < l.t0 ? 0 : Math.min(1, (clock - l.t0) * 7); let x = l.x; if (l.cls !== "pt") { const w = l.w + 16; x = l.left ? Math.min(mx + half, Math.max(mx - half + w, x)) : Math.max(mx - half - 16, Math.min(mx + half - w, x)); } else { x += l.w * .46 * Math.max(-1, Math.min(1, (x - mx) / (innerHeight * .42))); l.cy = Math.max(top - (FILM ? 30 : 20), Math.min(innerHeight - (FILM ? 30 : 20), l.y)); } l.e.style.left = `${x}px`; l.e.style.top = `${l.cy ?? l.y}px`; l.e.style.opacity = o; if (l.auto && l.cy !== undefined) { l.e.classList.toggle("left", l.left); l.at = [x + (l.left ? -1 : 1) * (16 + l.w / 2), l.cy]; const edge = x + (l.left ? -16 : 16), a = { x1: l.x, y1: l.y, x2: edge, y2: l.cy }; for (const k in a) l.wire.setAttribute(k, a[k]); l.wire.style.opacity = o; } } }
const markFolders = (on) => document.querySelectorAll("#folders li").forEach((li) => { li.className = !on ? "" : on.has(li.dataset.f) ? "on" : "off"; li.lastChild.textContent = on?.get?.(li.dataset.f) ?? li.dataset.n; });
function idle() { mode = "idle"; face = null; later = []; seeds.tgt.fill(1); petals.tgt.fill(1); shell.tgt.fill(1); setArcs([]); setLabels(shape === "flower" ? petalNames() : []); markFolders(null); setRim(() => .3); $("#count").className = ""; goal = { ...home(), tilt: goal.tilt }; }
function hoverFile(i) { mode = "hover"; const f = files[i]; seeds.tgt.fill(.45); petals.tgt.fill(.4); shell.tgt.fill(.5); seeds.tgt[i] = 3.2; f.near.forEach((p) => { seeds.tgt[byPath.get(p)] = 1.9; }); dust.forEach((d, n) => { if (d.file === i) petals.tgt[n] = 2.4; });
  setArcs([...f.near.map((p) => ({ from: seedPos[i], to: seedPos[byPath.get(p)], lift: 1.1, dur: .28, power: .5 })), ...dust.filter((d) => d.file === i).map((d) => ({ from: seedPos[i], to: d.pos, lift: 1.4, dur: .34, power: .4 }))]);
  setLabels([{ cls: "lb", html: card(f), pos: seedPos[i] }]); setRim((n) => n === f.folder ? .7 : .1); markFolders(new Map([[f.folder, D.count[f.folder]]])); }
function hoverFolder(k) { mode = "hover"; const name = folders[k], tip = folderTip(k); seeds.tgt.fill(.4); petals.tgt.fill(.35); shell.tgt.fill(.45); const mine = files.map((f, i) => i).filter((i) => files[i].folder === name); mine.forEach((i) => { seeds.tgt[i] = 1.9; }); dust.forEach((d, n) => { if (files[d.file].folder === name) petals.tgt[n] = 1.7; });
  const out = shape === "brain" ? mine.flatMap((i) => files[i].across.map((p) => byPath.get(p)).map((b) => ({ from: seedPos[i], to: seedPos[b], b, lift: 1, dur: .5, power: .42, delay: h(i * 3 + b) * .35 }))) : []; out.forEach((a) => { seeds.tgt[a.b] = 1.6; a.power *= Math.min(1, Math.sqrt(50 / out.length)); });
  setArcs([...mine.map((i) => ({ from: tip, to: seedPos[i], lift: 1.2, dur: .32, power: .34 })), ...out.sort((a, b) => h(a.b) - h(b.b))]); setLabels([{ cls: "lb", html: `${FOLDER}<span>${esc(name)}</span><small>${mine.length} ${files[mine[0]]?.chat ? "chats" : "files"}</small>`, pos: tip }]); setRim((n) => n === name ? .9 : .08); markFolders(new Map([[name, mine.length]])); }
const SWEEP = 1, faceOf = (n, s) => dustCell[n][5] * Math.cos(s) - dustCell[n][3] * Math.sin(s), nearest = (s) => spin + turn(s - spin);
let found = null, asked = 0;
// Only part of a large index is drawn. A match that is not drawn takes over the dot of an undrawn-looking file of its folder.
function adopt(e, taken) { let i = byPath.get(e.path); if (i === undefined) { i = files.findLastIndex((f, n) => f.folder === e.folder && !taken.has(n)); if (i < 0) i = files.findLastIndex((_, n) => !taken.has(n)); byPath.delete(files[i].path); files[i] = { ...files[i], path: e.path, name: e.name, chat: e.chat, passages: files[i].passages.map(() => "") }; byPath.set(e.path, i); }
  taken.add(i); const f = files[i], at = e.passages.slice(0, f.passages.length).map((t, n) => { let j = f.passages.indexOf(t); if (j < 0) { j = n; f.passages[j] = t; } return j; }); return { path: e.path, passages: [...new Set(at)] }; }
async function search(q) { const me = ++asked; document.body.classList.add("busy"); let r; try { r = await (await fetch(`./ask?q=${encodeURIComponent(q)}`)).json(); } catch { r = { error: true }; } if (me !== asked) return; document.body.classList.remove("busy");
  if (r.error || !r.evidence.length) { idle(); note = clock; $("#count").textContent = r.error ? "Dazzi's search did not answer. Is Dazzi set up?" : "Nothing matches that."; $("#count").className = "on"; return; } const taken = new Set(r.evidence.map((e) => byPath.get(e.path)).filter((i) => i !== undefined)); found = { evidence: r.evidence.map((e) => adopt(e, taken)) }; ask(found); }
let note = -99;
function ask(hit) { mode = "ask"; askAt = clock; later = []; goal = { ...home(), tilt: goal.tilt, dist: 25.6 }; seeds.tgt.fill(.16); petals.tgt.fill(.13); shell.tgt.fill(.3); markFolders(null); setRim(() => .06);
  const a = [], lb = [], per = new Map(), core = shape === "brain" ? V3(0, -.6, 0) : V3(0, 1.05, 0), first = (e) => dustOf(byPath.get(e.path), e.exact?.[0] ?? e.passages[0] ?? 0);
  if (shape === "brain") { let best = -9; for (let s = 0; s < 6.28; s += .1) { const c = hit.evidence.reduce((t, e) => t + Math.min(.45, faceOf(first(e), s)), 0) - .12 * Math.abs(turn(s - spin)); if (c > best) { best = c; face = nearest(s); } } }
  hit.evidence.forEach((e, n) => { const i = byPath.get(e.path), d = first(e), t = .1 + (at(dust[d].pos, face ?? spin) + 8) / 16 * SWEEP; later.push({ t: clock + t, run: () => { seeds.tgt[i] = 3.8; seeds.cur[i] = 5; e.passages.forEach((j) => { petals.tgt[dustOf(i, j)] = 3.6; }); } });
    a.push({ from: core, to: seedPos[i], lift: .9, dur: .35, power: .5, delay: t }); e.passages.forEach((j, m) => { a.push({ from: seedPos[i], to: dust[dustOf(i, j)].pos, lift: 1.25, dur: .5, power: m ? .2 : 1, delay: t + .2 }); }); if (shape === "brain") hit.evidence.slice(0, n).forEach((o) => { a.push({ from: seedPos[byPath.get(o.path)], to: seedPos[i], lift: 1, dur: .6, power: .32, delay: SWEEP + .15 + n * .05 }); });
    lb.push({ cls: "lb hit", path: e.path, j: e.passages[0], html: card(files[i], n + 1), pos: dust[d].pos, delay: Math.max(t + .35, .75) + n * .06, auto: true }); per.set(files[i].folder, (per.get(files[i].folder) ?? 0) + 1); });
  setArcs(a); setLabels(lb); later.push({ t: clock + SWEEP, run: () => { markFolders(per); setRim((n) => per.has(n) ? .75 : .06); } }); $("#count").innerHTML = `<b>${hit.evidence.length}</b> ${hit.evidence.length === 1 ? "source" : "sources"} in ${D.total.toLocaleString("en")} ${ALL}`; $("#count").className = "on"; return true; }

// opens one lit file and shows a passage of it, word for word from the index
function open(path, j) { const i = byPath.get(path), d = dustOf(i, j), P = dust[d].pos, brain = shape === "brain"; mode = "open"; later = []; if (brain) face = nearest(Math.atan2(-dustCell[d][3], dustCell[d][5]) - .35); const s = face ?? spin, wz = P.z * Math.cos(s) - P.x * Math.sin(s), dist = brain ? 12.5 : 17; goal = { ...goal, dist, x: -at(P, s) - (FILM ? 2.35 : 2) * dist / 17, y: P.y - (brain ? 1 : 0), z: brain ? wz * .6 : wz + .6 };
  seeds.tgt.fill(.1); petals.tgt.fill(.1); shell.tgt.fill(.34); seeds.tgt[i] = 3.4; petals.tgt[d] = 3.8; setArcs([{ from: seedPos[i], to: P, lift: 1.25, dur: .3, power: 1 }]); setRim((n) => n === files[i].folder ? .8 : .05);
  const n = found.evidence.findIndex((e) => e.path === path) + 1; setLabels([{ cls: "lb open", html: `<div class="hd">${card(files[i], n)}</div><div class="cap">Evidence excerpt</div><p>${esc(files[i].passages[j])}</p>`, pos: P }]); $("#count").className = ""; }
function pickAt(x, y) { let best = -1, bd = 15; seedPos.forEach((p, i) => { const [a, b] = screen(p), d = Math.hypot(a - x, b - y); if (d < bd) { bd = d; best = i; } }); if (best >= 0) return () => hoverFile(best); let fk = -1, fd = 46; folders.forEach((_, k) => (shape === "brain" ? [0] : [.35, .6, .85]).forEach((u) => { const [a, b] = screen(u ? petalPoint(k, u, 0) : areaTip(k, 1.04)), d = Math.hypot(a - x, b - y); if (d < fd) { fd = d; fk = k; } })); return fk >= 0 ? () => hoverFolder(fk) : null; }
let hoverKey = "";
renderer.domElement.addEventListener("pointermove", (e) => { if (drag) { spin += (e.clientX - drag.x) * .004; goal.tilt = Math.min(1.35, Math.max(.12, goal.tilt + (e.clientY - drag.y) * .003)); drag = { x: e.clientX, y: e.clientY }; return; } if (mode === "ask" || mode === "open" || morph) return; const f = pickAt(e.clientX, e.clientY), key = f ? f.toString() + e.clientX : ""; if (!f) { if (hoverKey) idle(); hoverKey = ""; return; } hoverKey = key; f(); });
renderer.domElement.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY }; }); addEventListener("pointerup", () => { drag = null; });
renderer.domElement.addEventListener("wheel", (e) => { goal.dist = Math.min(34, Math.max(9, goal.dist + e.deltaY * .01)); }, { passive: true });
$("#ask").addEventListener("submit", (e) => { e.preventDefault(); const q = $("#q").value.trim(); if (q && !morph) search(q); }); $("#q").addEventListener("input", () => { asked++; document.body.classList.remove("busy"); if (mode === "ask" || mode === "open") idle(); });
const flip = () => become(shape === "brain" ? "flower" : "brain"); renderer.domElement.addEventListener("dblclick", flip); addEventListener("keydown", (e) => { if (e.code === "Escape") { if (mode === "open") ask(found); else { $("#q").blur(); idle(); } } if (e.code === "KeyB" && document.activeElement !== $("#q") && !e.metaKey && !e.ctrlKey && !morph) flip(); });

$("#side p").textContent = N < D.total ? `${N.toLocaleString("en")} of ${D.total.toLocaleString("en")} ${ALL} drawn` : `${N} ${ALL}`;
folders.forEach((f) => { const li = document.createElement("li"); li.dataset.f = f; li.dataset.n = D.count[f]; li.innerHTML = `${FOLDER}<span>${esc(f)}</span><span>${D.count[f]}</span>`; li.onpointerenter = () => mode !== "ask" && mode !== "open" && !morph && hoverFolder(folders.indexOf(f)); li.onpointerleave = () => mode === "hover" && idle(); $("#folders").append(li); });

function step(dt, draw = true) { clock += dt; for (const l of later) if (clock >= l.t && !l.done) { l.done = true; l.run(); } if (morph) runMorph(); else if (!drag) { spin += dt * (shape === "brain" ? (mode === "ask" || mode === "open" ? .03 : .3) : mode === "idle" ? .07 : .025); if (face !== null) { face += dt * .03; spin += (face - spin) * (1 - Math.exp(-dt * 4.5)); } } fire(); const k = 1 - Math.exp(-dt * 3.2); for (const p in goal) view[p] += (goal[p] - view[p]) * k;
  root.rotation.y = spin; cam.position.set(-view.x, Math.sin(view.tilt) * view.dist, Math.cos(view.tilt) * view.dist + view.z); cam.lookAt(-view.x, view.y, view.z); cam.updateMatrixWorld(); root.updateMatrixWorld();
  look.brain.value = form.brain; look.scan.value = mode === "ask" && clock - askAt < SWEEP + .2 ? -8 + (clock - askAt - .1) / SWEEP * 16 : -99; shell.material.uniforms.gain.value = form.brain + form.scatter * .55;
  for (const o of clouds) { const L = o.geometry.attributes.lit, e = 1 - Math.exp(-dt * 9); for (let i = 0; i < o.cur.length; i++) { o.cur[i] += (o.tgt[i] - o.cur[i]) * e; L.array[i] = o.cur[i]; } L.needsUpdate = true; }
  rimMat.forEach((m) => { m.now = (m.now ?? .3) + ((m.tgt ?? .3) - (m.now ?? .3)) * (1 - Math.exp(-dt * 8)); m.opacity = m.now * form.flower * (morph?.how === "collapse" ? clamp(1 - (clock - morph.t0) / morph.dur * 3.4) : 1); }); haze.material.uniforms.t.value = clock; haze.material.uniforms.k.value += ((mode === "ask" ? .45 : 1) - haze.material.uniforms.k.value) * k; drawArcs();
  place();
  $("#count").style.opacity = mode === "ask" && $("#count").className ? clamp((clock - askAt - 1.9) * 3) : clamp((note + 4 - clock) * 2); if (draw) comp.render(); }
if (matchMedia("(prefers-reduced-motion: reduce)").matches) { settle("brain"); idle(); } else { settle("scatter"); become("flower", "gather", 1.6); setTimeout(() => { if (shape === "flower" && mode === "idle" && !morph) become("brain"); }, 5200); }
window.viewer = { sharp: (p) => { ratio = p; size(); }, START, home: () => { clock = fired = 0; fires = []; for (const o of clouds) o.cur.fill(1); goal = { ...HOME }; view = { ...HOME }; }, lastCard: () => labels.findLast((l) => l.auto)?.at, step, idle, search, open, state: () => ({ mode, shape, found, morph: !!morph }), type: (t) => { $("#q").value = t; }, spinNow: () => spin, tipOf: (k) => screen(folderTip(k)), become, settle, center: () => screen(V3()), hoverFile, hoverFolder, files, folders, seedPos, screen, set: (o) => { Object.assign(goal, o); Object.assign(view, o); }, spin: (s) => { spin = s; }, manual: false };
(function loop(now) { const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (!window.viewer.manual) step(dt); requestAnimationFrame(loop); })(performance.now());
