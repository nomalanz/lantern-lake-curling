// Seeded pseudo-random numbers (mulberry32) so a match, an AI decision or a screenshot scene can
// be replayed exactly from one integer seed.

/** A generator of floats in [0, 1) that always yields the same sequence for the same seed. */
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** A normally distributed sample (Box-Muller) with mean 0 and the given spread. */
  function gaussian(spread = 1) {
    const u = Math.max(next(), 1e-9);
    const v = next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * spread;
  }
  function range(min, max) {
    return min + (max - min) * next();
  }
  return { next, gaussian, range };
}
