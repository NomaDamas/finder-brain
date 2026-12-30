// Finds a place for the name of each match: near its dot, but never on a match, on another name or on the open card.
const GAP = 9, DOT = 13;
const hits = (x, y, t, q) => x < q.x + q.wide + GAP && q.x < x + t.wide + GAP && y < q.y + q.tall + GAP && q.y < y + t.tall + GAP;
const onDot = (x, y, t, d) => d.x > x - DOT && d.x < x + t.wide + DOT && d.y > y - DOT && d.y < y + t.tall + DOT;
export const reach = (x, y, t) => Math.hypot(t.x - Math.max(x, Math.min(x + t.wide, t.x)), t.y - Math.max(y, Math.min(y + t.tall, t.y)));
// the line from a name to its dot, and whether it runs through a box
export const wire = (x, y, t) => t.x > x + t.wide ? [x + t.wide, y + t.tall / 2, t.x, t.y] : t.x < x ? [x, y + t.tall / 2, t.x, t.y] : [t.x, t.y < y ? y : y + t.tall, t.x, t.y];
export function through([x0, y0, x1, y1], q) { let a = 0, b = 1; for (const [p, d, lo, hi] of [[x0, x1 - x0, q.x - 3, q.x + q.wide + 3], [y0, y1 - y0, q.y - 3, q.y + q.tall + 3]]) { if (!d) { if (p < lo || p > hi) return false; continue; } const u = (lo - p) / d, v = (hi - p) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } return a < b; }
const inside = (x, y, t, a) => x >= a.left && y >= a.top && x + t.wide <= a.right && y + t.tall <= a.bottom;
const free = (x, y, t, tags, set, a) => inside(x, y, t, a) && !tags.some((d) => onDot(x, y, t, d)) && !set.some((q) => hits(x, y, t, q));

// tags: { x, y: the dot, wide, tall, at: { x, y } once it has a place }. Names that still fit stay where they are, so that nothing jumps around.
export function placeNames(tags, area) {
  const boxOf = (t) => ({ ...t.at, wide: t.wide, tall: t.tall, line: wire(t.at.x, t.at.y, t) }), set = [], moving = [];
  for (const t of tags) if (t.at && free(t.at.x, t.at.y, t, tags, set, area) && reach(t.at.x, t.at.y, t) < 300) set.push(boxOf(t)); else moving.push(t);
  if (moving.length && !moving.every((t) => put(t, tags))) { set.length = 0; for (const t of [...tags].sort((a, b) => b.wide - a.wide)) if (!put(t, tags) && !put(t, [])) t.at = null; } // on a small screen a name may have to stand on a dot
  return tags;
  function put(t, dots) {
    let best = null, cost = Infinity; const xs = [t.x + 34, t.x - 34 - t.wide, t.x - t.wide / 2, area.left, area.right - t.wide]; for (let x = area.left; x <= area.right - t.wide; x += 36) xs.push(x);
    for (const x of xs) for (let k = 0; k < 90; k++) { const y = t.y - t.tall / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 14, c = reach(x, y, t) + (x < t.x && x + t.wide > t.x ? 24 : 0); if (c >= cost || !free(x, y, t, dots, set, area)) continue; const me = { x, y, wide: t.wide, tall: t.tall }, line = wire(x, y, t), all = c + 160 * set.filter((q) => through(line, q) || through(q.line, me)).length; if (all < cost) { best = { x, y }; cost = all; } }
    if (best) { t.at = best; set.push(boxOf(t)); } return Boolean(best);
  }
}
