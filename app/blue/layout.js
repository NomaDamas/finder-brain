// Turns an index ({folders, files:[{path,name,folder,mtime,passages}]}) into places for every word in every shape.
// Small dots are the words of a file or chat, one bright dot is the file itself. With very many words a dot stands for several, with few a word has several dots.
// The fine lines between them are decoration.
export const h = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const gauss = (n) => Math.sqrt(-2 * Math.log(1 - h(n) * .9999)) * Math.cos(6.2831853 * h(n + .37));
export const SHAPES = ["mind", "helix", "void", "spiral", "orbit", "plain"];
const TAU = Math.PI * 2;
const words = (t) => t.match(/[\p{L}\p{N}]+(?:['’.\-][\p{L}\p{N}]+)*/gu)?.length ?? 0;

export function layout(D, sites, limit = 38000, least = 11000) {
  const count = D.files.map((f) => Math.max(1, f.passages.reduce((s, p) => s + words(p), 0))), all = count.reduce((a, b) => a + b, 0), keep = all > limit ? limit / all : Math.max(1, least / all);
  const files = D.files.map((f, i) => ({ ...f, words: count[i], n: Math.max(1, Math.round(count[i] * keep)) })), K = D.folders.length, N = files.length, T = files.reduce((s, f) => s + f.n, 0), M = T + N;
  const P = sites.subarray(0, Math.min(sites.length, (T + 200) * 6)), S = P.length / 6; if (S < T) throw new Error(`only ${S} places for ${T} words`);

  // 1. areas of the brain: K centres, both halves alike, front (left) to back (right)
  const pt = (i) => [P[i * 6], P[i * 6 + 1], Math.abs(P[i * 6 + 2])], C = Array.from({ length: K }, (_, k) => pt(Math.floor(h(k + 3) * 4000)));
  for (let it = 0; it < 25; it++) { const s = C.map(() => [0, 0, 0, 0]); for (let i = 0; i < 4500; i++) { const p = pt(i); let b = 0, bd = 1e9; C.forEach((c, k) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + .4 * (p[2] - c[2]) ** 2; if (d < bd) { bd = d; b = k; } }); for (let a = 0; a < 3; a++) s[b][a] += p[a]; s[b][3]++; } s.forEach((q, k) => { if (q[3]) C[k] = [q[0] / q[3], q[1] / q[3], q[2] / q[3]]; }); }
  C.sort((a, b) => a[0] - .55 * a[1] - (b[0] - .55 * b[1]));
  // folders keep their own order; every area gets as many places as its folder has words
  const need = D.folders.map((f) => files.reduce((s, x) => s + (x.folder === f ? x.n : 0), 0)), off = new Float64Array(K), owner = new Int16Array(S);
  const fill = S / T; for (let it = 0; it < 90; it++) { const got = new Float64Array(K); for (let i = 0; i < S; i++) { const p = pt(i); let b = 0, bd = 1e9; for (let k = 0; k < K; k++) { const c = C[k], d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + .4 * (p[2] - c[2]) ** 2 - off[k]; if (d < bd) { bd = d; b = k; } } owner[i] = b; got[b]++; } for (let k = 0; k < K; k++) off[k] += 5 * (1 - it / 100) * Math.log((need[k] * fill + 1) / (got[k] + 1)) * .5; }
  const pool = D.folders.map(() => []); for (let i = 0; i < S; i++) pool[owner[i]].push(i);
  const spare = []; pool.forEach((l, k) => { while (l.length > need[k]) spare.push(l.pop()); }); pool.forEach((l, k) => { while (l.length < need[k]) l.push(spare.pop()); });

  // 2. inside an area the words of one file stay together
  const at = new Int32Array(T), start = [], order = files.map((_, i) => i); { let n = 0; for (const f of files) { start.push(n); n += f.n; } }
  D.folders.forEach((name, k) => { const left = pool[k].slice(), mine = order.filter((i) => files[i].folder === name); let from = left[0];
    for (const i of mine) { const p = pt(from), z = P[from * 6 + 2]; const d = left.map((s) => [(P[s * 6] - p[0]) ** 2 + (P[s * 6 + 1] - p[1]) ** 2 + (P[s * 6 + 2] - z) ** 2, s]).sort((a, b) => a[0] - b[0]); const take = d.slice(0, files[i].n).map((x) => x[1]); take.forEach((s, j) => { at[start[i] + j] = s; }); const gone = new Set(take); let w = 0; for (const s of left) if (!gone.has(s)) left[w++] = s; left.length = w; from = d[files[i].n]?.[1] ?? left[0]; } });

  const to = Object.fromEntries(SHAPES.map((s) => [s, new Float32Array(M * 3)])), nor = new Float32Array(M * 3), file = new Int32Array(M), rnd = new Float32Array(M), tone = D.folders.map((_, k) => K < 2 ? 0 : k / (K - 1)), put = (s, m, x, y, z) => { to[s][m * 3] = x; to[s][m * 3 + 1] = y; to[s][m * 3 + 2] = z; };
  const folderOf = files.map((f) => D.folders.indexOf(f.folder)), half = folderOf.map((k) => tone[k] < .5 ? 0 : 1);
  const recent = [0, 1].map((g) => order.filter((i) => half[i] === g).sort((a, b) => files[a].mtime - files[b].mtime)), along = new Float64Array(N);
  recent.forEach((l) => l.forEach((i, n) => { along[i] = (n + .5) / l.length; }));
  const helix = (u, g, r, m, rr = 2.5) => { const a = u * 2.5 * TAU + g * Math.PI, tx = h(m) * TAU, q = r * (.82 + .26 * h(m + .5)); const cy = Math.cos(a), cz = Math.sin(a); return [(u - .5) * 17 + Math.cos(tx) * q, cy * (rr + Math.sin(tx) * q), cz * (rr + Math.sin(tx) * q)]; };
  const armAt = (u, g, m, s = 1) => { const r = .6 + 7.4 * u, a = g * Math.PI + 2.75 * Math.log(1 + r) + gauss(m) * .085 * s, q = r + gauss(m + 1) * .13 * s; return [Math.cos(a) * q, gauss(m + 2) * .07 * (1 + 1.4 * (1 - u)) * s, Math.sin(a) * q]; };
  const RUNGS = 46, helixR = (u) => .5 + .1 * (Math.floor(u * 150) % 2);
  const wide = Math.min(20, Math.max(1, 90 / N)); // a few files spread out until they fill a shape
  // a wide sheet of words in loose rows, with a hole in the middle for the rings
  const plain = (m) => { const r = 1.2 + 12.5 * h(m + 90) ** .75, a = h(m + 91) * TAU, x = Math.cos(a) * r, z = Math.round(Math.sin(a) * r / .34) * .34 + gauss(m + 92) * .05; const loose = h(m + 94); return [x, .32 * Math.sin(x * .5 + 1) * Math.cos(z * .42) + (loose < .5 ? gauss(m + 93) * .07 : 1.1 - 4.6 * h(m + 95)), z + (loose < .5 ? 0 : gauss(m + 96) * .5)]; };

  files.forEach((f, i) => {
    const g = half[i], u0 = along[i], hub = T + i, ringR = 2.2 + 6.8 * Math.round((h(i * 1.31 + 8) ** 1.45) * 26) / 26, ringA = h(i + 900) * TAU, bulge = h(i + 77) < .2, cen = [0, 0, 0], cn = [0, 0, 0];
    for (let j = 0; j < f.n; j++) { const m = start[i] + j, s = at[m]; file[m] = i; rnd[m] = h(m * 1.7 + 5); for (let a = 0; a < 3; a++) { to.mind[m * 3 + a] = P[s * 6 + a]; nor[m * 3 + a] = P[s * 6 + 3 + a]; cen[a] += P[s * 6 + a] / f.n; cn[a] += P[s * 6 + 3 + a] / f.n; }
      const u = Math.min(1, Math.max(0, u0 + (h(m + .11) - .5) * .05 * wide)); if (h(m + 40) < .82) put("helix", m, ...helix(u, g, helixR(u), m)); else { const uq = (Math.floor(u * RUNGS) + .5) / RUNGS, a = helix(uq, 0, .03, m), b = helix(uq, 1, .03, m), t = h(m + 41); put("helix", m, a[0], a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); }
      { const r = Math.max(2.05, ringR + gauss(m + 60) * .008 * wide * ringR), a = ringA + (j / f.n - .5) * (4.2 / Math.sqrt(ringR)) * wide + gauss(m + 61) * .02; put("void", m, Math.cos(a) * r, gauss(m + 62) * .006 * r, Math.sin(a) * r); }
      if (bulge) { const q = 1.15 * Math.abs(gauss(m + 70)) ** .9, a = h(m + 71) * TAU; put("spiral", m, Math.cos(a) * q, gauss(m + 72) * .3 * Math.exp(-q * .5), Math.sin(a) * q); } else put("spiral", m, ...armAt(Math.min(1, Math.max(0, u0 ** .8 + gauss(m + 73) * .03 * Math.min(8, wide))), g, m + 74, h(m + 75) < .34 ? 6 : 1));
      { const out = h(m + 80) < .8, R = out ? 5.1 : 2.75, q = out ? 34 : 20; let th = Math.acos(1 - 2 * h(m + 81)), ph = h(m + 82) * TAU; if (h(m + 83) < .62) th = Math.round(th / Math.PI * q) / q * Math.PI; else ph = Math.round(ph / TAU * q) / q * TAU; put("orbit", m, R * Math.sin(th) * Math.cos(ph), R * Math.cos(th), R * Math.sin(th) * Math.sin(ph)); }
      { const [x, y, z] = plain(m); put("plain", m, x, y, z); } }
    file[hub] = i; rnd[hub] = h(i + 5); const nl = Math.hypot(...cn) || 1; for (let a = 0; a < 3; a++) { nor[hub * 3 + a] = cn[a] / nl; to.mind[hub * 3 + a] = cen[a] * .8 - cn[a] / nl * .25; }
    put("helix", hub, ...helix(u0, g, .02, i)); put("void", hub, Math.cos(ringA) * ringR, 0, Math.sin(ringA) * ringR); if (bulge) { const a = h(i) * TAU, q = .9 * h(i + 1); put("spiral", hub, Math.cos(a) * q, 0, Math.sin(a) * q); } else put("spiral", hub, ...armAt(u0 ** .8, g, i, .3)); { const m = start[i], q = .06; for (let a = 0; a < 3; a++) to.orbit[hub * 3 + a] = to.orbit[m * 3 + a] * q; } { const [x, y, z] = plain(hub); put("plain", hub, x, y + .25, z); }
  });
  const F = 17000, web = { col: new Float32Array(F * 2), dot: new Int32Array(F), late: new Float32Array(F), rung: new Uint8Array(F), at: Object.fromEntries(SHAPES.map((s) => [s, new Float32Array(F * 6)])) }, two = (s, n, a, b) => { web.at[s].set(a, n * 6); web.at[s].set(b, n * 6 + 3); }, spot = (s, m) => [to[s][m * 3], to[s][m * 3 + 1], to[s][m * 3 + 2]];
  const nodes = new Map(), key = (m) => K < 6 ? [0, 1, 2].map((a) => Math.round(to.mind[m * 3 + a] / 3.4 + (a === 2 ? .5 : 0))).join() : `${folderOf[file[m]]},${to.mind[m * 3 + 2] < 0 ? 0 : 1},${h(folderOf[file[m]] + 7) < .5 ? (to.mind[m * 3] < C[Math.min(K - 1, folderOf[file[m]])][0] ? 0 : 1) : 0}`;
  for (let m = 0; m < T; m++) { const e = nodes.get(key(m)) ?? [0, 0, 0, 0]; for (let a = 0; a < 3; a++) e[a] += to.mind[m * 3 + a]; e[3]++; nodes.set(key(m), e); }
  const tube = (u, g, th, r) => { const a = u * 2.5 * TAU + g * Math.PI, q = 2.5 + Math.sin(th) * r; return [(u - .5) * 17 + Math.cos(th) * r, Math.cos(a) * q, Math.sin(a) * q]; };
  const tuft = Array.from({ length: 30 }, (_, n) => plain(n * 13 + 5));
  for (let n = 0; n < F; n++) { const m = Math.floor(h(n * 1.9 + 3) * T), e = nodes.get(key(m)), g = half[file[m]], q = h(n + .7); web.dot[n] = m; web.late[n] = h(n + 33); web.col[n * 2] = 1; web.col[n * 2 + 1] = .3;
    two("mind", n, [e[0] / e[3] * .72, e[1] / e[3] * .72, e[2] / e[3] * .72], spot("mind", m));
    if (q < .8) { const st = Math.floor(h(n + 51) * 150), u = st / 150, th = Math.floor(h(n + 52) * 14) / 14 * TAU; two("helix", n, tube(u, g, th, helixR(u)), tube(u + 2.5 / 150, g, th + 1.9, helixR(u + 2.5 / 150))); } else { const u = (Math.floor(h(n + 53) * RUNGS) + .5) / RUNGS, w = (h(n + 54) - .5) * .03; web.rung[n] = 1; two("helix", n, tube(u, 0, 0, 0), tube(u + w, 1, h(n + 56) * TAU, .5)); }
    { const r = Math.hypot(to.void[m * 3], to.void[m * 3 + 2]), a = Math.atan2(to.void[m * 3 + 2], to.void[m * 3]), b = a + .5 / Math.sqrt(r); two("void", n, [Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(b) * r, 0, Math.sin(b) * r]); }
    { const u = h(n + 57); two("spiral", n, armAt(u, g, n, .45), armAt(Math.min(1, u + .012), g, n, .45)); }
    { const p = spot("orbit", m), s = .05 + .25 * h(n + 58); two("orbit", n, p.map((x) => x * s), p.map((x) => x * (s + (1 - s) * (.35 + .65 * h(n + 59))))); }
    { const c = tuft[n % 30], a = h(n + 60) * TAU, r = .25 + 1.5 * h(n + 61); two("plain", n, c, [c[0] + Math.cos(a) * r * .7, c[1] + .25 + 1.1 * h(n + 62) * r * .6, c[2] + Math.sin(a) * r * .7]); } }
  return { web, files, N, T, M, all, to, nor, file, rnd, start, half, folderOf, tone, folders: D.folders, centre: C };
}
