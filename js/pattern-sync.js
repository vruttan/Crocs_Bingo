// Keeps custom patterns in step across iPads through one JSON file in the
// private data repo (github.js).
//
// Merge is per pattern, last change wins: every record carries
// `updatedAt`, and deletions are kept as tombstones (`deleted: true`) so a
// delete on one iPad isn't undone by another iPad that still has the
// pattern. Two iPads editing *different* patterns never lose each other's
// work. Writes use GitHub's sha check: if another iPad saved in between,
// we re-read, merge again and retry.

import * as Github from "./github.js";
import * as Patterns from "./pattern-store.js";

export const PATH = "patterns/custom-patterns.json";
const MAX_ATTEMPTS = 3;

const stamp = (p) => p.updatedAt || 0;

// Pure: merges two lists of pattern records by id. On an exact tie the
// remote copy wins, so every iPad converges on the same result.
export function mergePatterns(local, remote) {
  const byId = new Map();
  for (const p of remote) byId.set(p.id, p);
  for (const p of local) {
    const other = byId.get(p.id);
    if (!other || stamp(p) > stamp(other)) byId.set(p.id, p);
  }
  return [...byId.values()].sort((a, b) => (a.createdAt || stamp(a)) - (b.createdAt || stamp(b)) || a.id.localeCompare(b.id));
}

const canonical = (list) =>
  JSON.stringify(
    [...list]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((p) => Object.fromEntries(Object.entries(p).sort(([a], [b]) => a.localeCompare(b))))
  );

export function samePatterns(a, b) {
  return canonical(a) === canonical(b);
}

// Runs one sync. Resolves to { ok: true, changedLocal } or { ok: false,
// kind, status }. Never throws. `deps` is injectable for tests.
export async function syncPatterns(config, deps = { Github, Patterns }) {
  const { Github: G, Patterns: P } = deps;
  if (!G.hasConfig(config)) return { ok: false, kind: "unconfigured" };
  let changedLocal = false;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const remoteFile = await G.getJson(config, PATH);
    if (!remoteFile.ok) return remoteFile;
    const remote = Array.isArray(remoteFile.data?.patterns) ? remoteFile.data.patterns : [];
    const local = P.allRecords();
    const merged = mergePatterns(local, remote);
    if (!samePatterns(merged, local)) {
      P.replaceAll(merged);
      changedLocal = true;
    }
    if (remoteFile.sha && samePatterns(merged, remote)) return { ok: true, changedLocal };
    const put = await G.putJson(config, PATH, { version: 1, patterns: merged }, remoteFile.sha, "Update custom bingo patterns");
    if (put.ok) return { ok: true, changedLocal };
    if (put.kind !== "conflict") return put;
  }
  return { ok: false, kind: "conflict" };
}

// One sync at a time; a request made while one is running queues exactly
// one follow-up run (so a save made mid-sync still gets uploaded).
let running = null;
let again = false;

export function requestSync(onDone) {
  const config = Github.loadConfig();
  if (!Github.hasConfig(config)) return Promise.resolve({ ok: false, kind: "unconfigured" });
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    let result;
    do {
      again = false;
      result = await syncPatterns(Github.loadConfig());
      onDone?.(result);
    } while (again);
    running = null;
    return result;
  })();
  return running;
}
