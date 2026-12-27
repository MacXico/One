export interface SeededRng {
  next(): number;                 // float in [0, 1)
  range(min: number, max: number): number;
  int(minInclusive: number, maxInclusive: number): number;
  chance(probability: number): boolean;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
  getState(): number;             // current uint32 seed state
}

/**
 * Deterministic Mulberry32 PRNG producing floats in [0, 1).
 * Matches docs/CTO_ARCHITECTURE.md §5 verbatim.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRng(seed: number): SeededRng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const range = (min: number, max: number): number => {
    return min + (max - min) * next();
  };

  const int = (minInclusive: number, maxInclusive: number): number => {
    const lo = Math.ceil(minInclusive);
    const hi = Math.floor(maxInclusive);
    if (hi <= lo) return lo;
    return lo + Math.floor(next() * (hi - lo + 1));
  };

  const chance = (probability: number): boolean => {
    if (probability <= 0) return false;
    if (probability >= 1) return true;
    return next() < probability;
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new Error('Cannot pick from an empty array');
    }
    return items[Math.floor(next() * items.length)] as T;
  };

  const shuffle = <T>(items: readonly T[]): T[] => {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      const tmp = copy[i] as T;
      copy[i] = copy[j] as T;
      copy[j] = tmp;
    }
    return copy;
  };

  return {
    next,
    range,
    int,
    chance,
    pick,
    shuffle,
    getState: () => state >>> 0,
  };
}

/**
 * Deterministic FNV-1a 32-bit string hash returning an unsigned 32-bit seed.
 */
export function hashStringToSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export const hashString = hashStringToSeed;

/**
 * Derives a reproducible per-ball uint32 seed from match seed, innings number, and ball counter.
 */
export function deriveBallSeed(
  matchSeed: number,
  inningsNumber: number,
  ballCounter: number
): number {
  let h = (matchSeed >>> 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (inningsNumber >>> 0), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ ((ballCounter + 1) >>> 0), 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

export function randRange(rng: SeededRng, min: number, max: number): number {
  return rng.range(min, max);
}

export function randInt(rng: SeededRng, minInclusive: number, maxInclusive: number): number {
  return rng.int(minInclusive, maxInclusive);
}

export function randBool(rng: SeededRng, probability = 0.5): boolean {
  return rng.chance(probability);
}

/**
 * Box-Muller normal sample using seeded PRNG (clamped away from 0 to avoid log(0)).
 */
export function randNormal(rng: SeededRng, mean = 0, stdDev = 1): number {
  const u1 = Math.max(1e-7, rng.next());
  const u2 = rng.next();
  const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + z0 * stdDev;
}

export function pickOne<T>(rng: SeededRng, items: readonly T[]): T {
  return rng.pick(items);
}
