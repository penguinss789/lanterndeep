// Seeded randomness: the same seed always grows the same maze,
// so screenshots are real renders of a real, repeatable run.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shuffled(list, rng) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function pickFar(candidates, rng, count, minGap) {
  const chosen = [];
  for (const cell of shuffled(candidates, rng)) {
    if (chosen.length >= count) break;
    if (chosen.every((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) >= minGap)) {
      chosen.push(cell);
    }
  }
  for (const cell of shuffled(candidates, rng)) {
    if (chosen.length >= count) break;
    if (!chosen.includes(cell)) chosen.push(cell);
  }
  return chosen;
}
