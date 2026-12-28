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
onmessage = ({ data: d }) => {
  if (d.raw) {
    raw = d.raw;
    entries = d.entries;
    return;
  }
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
