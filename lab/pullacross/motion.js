// Six 6Hz changes span one second. Use the signed camera, subject and
// deformation channels separately, so opposite motions penalize one another.
'use strict';
const weights = [0.11, 0.42, 0.42, 1.55, 1.55, 0.79, 0.79, 0.12, 0.29];
let raw, entries;
function compare(a, ai, b, bi) {
  let dot = 0,
    aa = 0,
    bb = 0,
    velocity = 0,
    acceleration = 0;
  for (let j = 0; j < 54; j++) {
    const x = a[ai + j],
      y = b[bi + j],
      w = weights[j % 9];
    dot += x * y * w;
    aa += x * x * w;
    bb += y * y * w;
    if (j >= 9) {
      const u = x - a[ai + j - 9],
        v = y - b[bi + j - 9];
      velocity += w * u * v;
      acceleration += w * (u * u + v * v);
    }
  }
  return (
    ((0.83 * 2 * dot) / (aa + bb + 480) + (0.17 * 2 * velocity) / (acceleration + 520)) *
    Math.min(1, Math.min(aa, bb) / 700)
  );
}
function findPair(a, b) {
  let best = -Infinity,
    at = 0,
    bt = 0;
  for (let i = 0; i + 54 <= a.length; i += 9)
    for (let j = 0; j + 54 <= b.length; j += 9) {
      const s = compare(a, i, b, j);
      if (s > best) {
        best = s;
        at = i;
        bt = j;
      }
    }
  return { at: at / 9, bt: bt / 9, score: best, A: a.slice(at, at + 54), B: b.slice(bt, bt + 54) };
}
// A clip can follow a gesture through overall movement or a foreground action.
// Decode the signed asinh channels before adding camera and relative movement.
let flow;
function prepareFlow(scale, floor) {
  const count = raw.length / 9;
  flow = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const read = (j) => Math.sinh(raw[i * 9 + j] * scale[j]) * floor[j];
    let x = read(1),
      y = read(2),
      u = read(3),
      v = read(4);
    flow[i * 4] = x + u;
    flow[i * 4 + 1] = y + v;
    flow[i * 4 + 2] = x;
    flow[i * 4 + 3] = y;
  }
}
// Compare signed velocities, including the relative speed of every turn.
// Time and gain are independent: a pause is preserved even on a small screen.
function pathScore(q, p, energy) {
  let dot = 0,
    norm = 0,
    turn = 0,
    steps = 0,
    oldx = 0,
    oldy = 0;
  for (let i = 0; i < 12; i += 2, p += 4) {
    let x = flow[p],
      y = flow[p + 1],
      r = Math.sqrt(x * x + y * y);
    let k = 1 / Math.sqrt(0.2 + r);
    x *= k;
    y *= k;
    dot += q[i] * x + q[i + 1] * y;
    norm += x * x + y * y;
    if (i) {
      let dx = x - oldx,
        dy = y - oldy;
      turn += (q[i] - q[i - 2]) * dx + (q[i + 1] - q[i - 1]) * dy;
      steps += dx * dx + dy * dy;
    }
    oldx = x;
    oldy = y;
  }
  const cos = dot / Math.sqrt(norm + 0.02);
  const rhythm = turn / Math.sqrt((energy + 0.05) * (steps + 0.06));
  return (0.86 * cos + 0.14 * rhythm) * Math.min(1, norm / 1.75);
}
function inkSearch(d) {
  let q = d.query,
    energy = 0;
  for (let i = 2; i < 12; i++) energy += (q[i] - q[i - 2]) ** 2;
  let out = [],
    checked = 0;
  for (const [k, off, len, family, hash, lo, hi] of entries) {
    let top = null,
      quick = null;
    for (let j = 0; j <= len - 7; j++) {
      const base = (off + 1 + j) * 4;
      const fg = pathScore(q, base, energy),
        bg = pathScore(q, base + 2, energy) - 0.025;
      const score = Math.max(fg, bg);
      checked++;
      if (score < 0.16) continue;
      const pack = j >= lo && j <= hi;
      if (!top || score > top.score || (pack && (!quick || score > quick.score))) {
        const hit = { k, at: j, score, family, hash, pack, camera: bg > fg };
        if (!top || score > top.score) top = hit;
        if (pack && (!quick || score > quick.score)) quick = hit;
      }
    }
    if (top) out.push(top);
    if (quick && quick !== top) out.push(quick);
  }
  out.sort((a, b) => b.score - a.score);
  const seen = new Set(),
    hashes = new Set();
  const unique = out
    .filter((h) => !seen.has(h.family) && !hashes.has(h.hash) && seen.add(h.family) && hashes.add(h.hash))
    .slice(0, 65);
  // Keep exact, locally packed previews for fast playback on a cold connection.
  const fast = out.filter((h) => h.pack).slice(0, 22);
  postMessage({ inkId: d.inkId, version: d.version, checked, unique, fast });
}

onmessage = ({ data: d }) => {
  if (d.raw) {
    raw = d.raw;
    entries = d.entries;
    prepareFlow(d.scale, d.floor);
    return;
  }
  if (d.query) return inkSearch(d);
  const { seq, a, b, exclude } = d;
  const pair = findPair(a, b);
  postMessage({ seq, pair });
  // Both anchors must agree with a candidate. A second, strong agreement
  // cannot make up for a wrong direction in the other half.
  let hits = [];
  for (const [k, off, len, family, hash] of entries) {
    if (exclude.includes(family) || d.hashes.includes(hash)) continue;
    let best = -1,
      at = 0;
    for (let f = 0; f <= len - 7; f++) {
      const p = (off + 1 + f) * 9;
      let x = compare(pair.A, 0, raw, p),
        y = compare(pair.B, 0, raw, p);
      const s = 0.32 * (x + y) + 0.36 * Math.min(x, y);
      if (s > best) {
        best = s;
        at = f;
      }
    }
    if (best > 0.025) hits.push({ k, at, score: best, family });
  }
  hits.sort((x, y) => y.score - x.score || x.k - y.k);
  let seen = new Set();
  hits = hits.filter((v) => !seen.has(v.family) && seen.add(v.family)).slice(0, 120);
  postMessage({ seq, hits });
};
