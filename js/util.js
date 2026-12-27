// Pure, dependency-free helpers. No DOM access, so tests run under Node.

// Uniform random integer in [0, max) from the platform CSPRNG, using
// rejection sampling so there is no modulo bias. Works in browsers and in
// Node 19+ (global `crypto`).
export function randomInt(max) {
  if (max <= 0) throw new Error("randomInt: max must be positive");
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  let x;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return x % max;
}

// Fisher-Yates shuffle. Returns a new array; does not mutate input.
// `rand(max)` is injectable so tests can make draws deterministic.
export function shuffle(arr, rand = randomInt) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function range(from, to) {
  const out = [];
  for (let n = from; n <= to; n++) out.push(n);
  return out;
}
