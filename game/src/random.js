// A small seeded random source (mulberry32) so a sector can be rebuilt exactly from its
// seed: ?seed=N always shows the same planets, sites and belts, which is what makes the
// staged screenshots reproducible and the game fair to replay.
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [min, max] from the seeded source. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** One element of `list`, picked by the seeded source. */
export function randomPick(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** A value in [min, max) from the seeded source. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}
