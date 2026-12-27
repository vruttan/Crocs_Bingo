// Plain assert-based tests for the pure modules (same style as the Darts
// app's tests). Run with `npm test`.

import * as Game from "../js/game.js";
import { shuffle, randomInt, range } from "../js/util.js";
import { NICKNAMES_EN, callPhrase, displayNickname } from "../js/calls.js";
import { GAME_TYPES, LIBRARY, LIBRARY_BY_ID, PATTERN_GROUPS, letterFor, rotations, rotate, mask, maskKey } from "../js/patterns.js";

const UK = GAME_TYPES["90"].stages;

let passCount = 0;
const failures = [];
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
function test(name, fn) {
  try {
    fn();
    passCount++;
  } catch (err) {
    failures.push(`${name}: ${err.message}`);
  }
}

test("randomInt stays in range", () => {
  for (let i = 0; i < 5000; i++) {
    const x = randomInt(7);
    assert(Number.isInteger(x) && x >= 0 && x < 7, `out of range: ${x}`);
  }
});

test("shuffle is a permutation and leaves input alone", () => {
  const input = range(1, 90);
  const out = shuffle(input);
  assert(input[0] === 1 && input[89] === 90, "input mutated");
  assert(out.length === 90, "length");
  assert(new Set(out).size === 90, "duplicates");
  assert(out.every((n) => n >= 1 && n <= 90), "range");
});

test("shuffle is roughly uniform (first position)", () => {
  const counts = new Array(10).fill(0);
  const trials = 20000;
  for (let i = 0; i < trials; i++) counts[shuffle(range(0, 9))[0]]++;
  for (const c of counts) assert(Math.abs(c - trials / 10) < trials / 10 * 0.12, `skewed: ${counts}`);
});

test("createGame: full order, stages filtered and ordered", () => {
  const g = Game.createGame(1, "90", ["fullHouse", "oneLine"], { oneLine: "£5" });
  assert(g.order.length === 90 && new Set(g.order).size === 90, "order");
  assert(g.stages.join() === "oneLine,fullHouse", `stages ${g.stages}`);
  assert(g.prizes.oneLine === "£5" && g.prizes.fullHouse === "", "prizes");
  assert(Game.currentStage(g) === "oneLine", "first stage");
});

test("createGame requires a stage", () => {
  let threw = false;
  try {
    Game.createGame(1, "90", []);
  } catch {
    threw = true;
  }
  assert(threw, "should throw");
});

test("drawing all 90 balls calls every number once, then stops", () => {
  const g = Game.createGame(1, "90", UK);
  const seen = [];
  for (let i = 0; i < 90; i++) seen.push(Game.drawNext(g));
  assert(new Set(seen).size === 90, "unique");
  assert(Game.drawNext(g) === null, "91st draw should be null");
  assert(!Game.canDraw(g) && Game.remaining(g) === 0, "exhausted");
  assert(Game.isCalled(g, 45), "isCalled");
});

test("undo takes back the last ball and redraw gives it again", () => {
  const g = Game.createGame(1, "90", UK);
  Game.drawNext(g);
  const b = Game.drawNext(g);
  assert(Game.undoLast(g) === b, "undo returns ball");
  assert(!Game.isCalled(g, b), "no longer called");
  assert(Game.drawNext(g) === b, "same ball again");
});

test("cannot undo past an awarded win", () => {
  const g = Game.createGame(1, "90", UK);
  for (let i = 0; i < 10; i++) Game.drawNext(g);
  Game.awardWinner(g, "Ann");
  assert(!Game.canUndo(g) && Game.undoLast(g) === null, "blocked on the winning ball");
  Game.advanceStage(g);
  Game.drawNext(g);
  assert(Game.canUndo(g), "next ball can be undone");
  Game.undoLast(g);
  assert(!Game.canUndo(g), "blocked again at the win");
  assert(!Game.canUndo(Game.createGame(2, "90", ["oneLine"])), "nothing to undo at start");
});

test("checkClaim reports called / not called / last ball", () => {
  const g = Game.createGame(1, "90", UK);
  for (let i = 0; i < 20; i++) Game.drawNext(g);
  const called = Game.calledNumbers(g);
  const uncalled = g.order.slice(20, 22);
  const last = Game.lastCalled(g);

  const good = Game.checkClaim(g, [called[0], called[1], called[2], called[3], last]);
  assert(good.allCalled && good.includesLast && good.notCalled.length === 0, "valid claim");

  const bad = Game.checkClaim(g, [called[0], ...uncalled]);
  assert(!bad.allCalled && bad.notCalled.length === 2 && !bad.includesLast, "invalid claim");

  assert(!Game.checkClaim(g, []).allCalled, "empty claim is not valid");
  assert(Game.checkClaim(g, [last, last]).called.length === 1, "duplicates collapse");
});

test("stages progress, shared winners, game completes after last stage", () => {
  const g = Game.createGame(3, "90", UK);
  for (let i = 0; i < 15; i++) Game.drawNext(g);
  Game.awardWinner(g, "A");
  Game.awardWinner(g, "B");
  assert(Game.winnersFor(g, "oneLine").length === 2, "shared line");
  assert(Game.nextStage(g) === "twoLines", "next stage");
  Game.advanceStage(g);
  assert(Game.currentStage(g) === "twoLines", "two lines");
  Game.drawNext(g);
  Game.awardWinner(g);
  Game.setLastWinnerNote(g, "Ticket 12");
  Game.advanceStage(g);
  Game.drawNext(g);
  Game.awardWinner(g, "C");
  assert(Game.nextStage(g) === null, "no stage after full house");
  Game.advanceStage(g);
  assert(g.status === "complete" && g.endedAt, "complete");
  assert(Game.drawNext(g) === null && Game.awardWinner(g) === null, "locked after completion");
  const s = Game.summarize(g);
  assert(s.number === 3 && s.calls.length === 17 && s.winners.length === 4, "summary");
  assert(s.winners[2].note === "Ticket 12" && s.winners[2].ballCount === 16, "winner detail");
});

test("deterministic order with injected rand", () => {
  const rand = () => 0;
  const a = Game.createGame(1, "90", ["oneLine"], {}, rand);
  const b = Game.createGame(1, "90", ["oneLine"], {}, rand);
  assert(a.order.join() === b.order.join(), "same order");
});

test("nicknames cover 1–90", () => {
  assert(NICKNAMES_EN.length === 91, `length ${NICKNAMES_EN.length}`);
  for (let n = 1; n <= 90; n++) assert(typeof NICKNAMES_EN[n] === "string" && NICKNAMES_EN[n].length > 0, `missing ${n}`);
});

test("call phrases", () => {
  assert(callPhrase(22, "en", true) === "Two little ducks… 22.", callPhrase(22, "en", true));
  assert(callPhrase(22, "en", false) === "2, 2… 22.", callPhrase(22, "en", false));
  assert(callPhrase(7, "en", false) === "On its own, number 7.", callPhrase(7, "en", false));
  assert(callPhrase(7, "es", true) === "Solo el 7.", callPhrase(7, "es", true));
  assert(callPhrase(45, "es", true) === "4, 5… 45.", callPhrase(45, "es", true));
  assert(displayNickname(88, "es", true) === null, "no nicknames in Spanish");
  assert(displayNickname(88, "en", false) === null, "nicknames off");
});

test("75-ball: 75 unique balls, patterns ordered, then stops", () => {
  const g = Game.createGame(1, "75", ["fourCorners", "fullCard"]);
  assert(g.total === 75 && g.type === "75", "type/total");
  assert(g.stages.join() === "fourCorners,fullCard", `stages ${g.stages}`);
  const seen = [];
  for (let i = 0; i < 75; i++) seen.push(Game.drawNext(g));
  assert(new Set(seen).size === 75 && seen.every((n) => n >= 1 && n <= 75), "unique 1–75");
  assert(Game.drawNext(g) === null && Game.remaining(g) === 0, "stops at 75");
  assert(Game.summarize(g).type === "75", "summary carries type");
});

test("75-ball letters and calls", () => {
  assert([1, 15, 16, 30, 31, 45, 46, 60, 61, 75].map(letterFor).join("") === "BBIINNGGOO", "letter ranges");
  assert(callPhrase(7, "en", true, "75") === "B… 7.", callPhrase(7, "en", true, "75"));
  assert(callPhrase(64, "es", true, "75") === "O… 64.", callPhrase(64, "es", true, "75"));
  assert(displayNickname(22, "en", true, "75") === null, "no UK nicknames in 75-ball");
});

test("pattern library: valid 5×5 masks, unique ids, known groups", () => {
  assert(LIBRARY.length >= 40, `only ${LIBRARY.length} patterns`);
  assert(new Set(LIBRARY.map((p) => p.id)).size === LIBRARY.length, "duplicate ids");
  for (const p of LIBRARY) {
    assert(PATTERN_GROUPS.includes(p.group), `group ${p.id}`);
    assert(p.name.en && p.name.es, `names ${p.id}`);
    assert(p.masks.length > 0, `masks ${p.id}`);
    for (const m of p.masks) {
      assert(m.length === 5 && m.every((r) => r.length === 5), `shape ${p.id}`);
      assert(m.flat().some(Boolean), `empty mask ${p.id}`);
    }
    assert(new Set(p.masks.map(maskKey)).size === p.masks.length, `repeated mask in ${p.id}`);
  }
  // 75-ball ids must not collide with 90-ball stage ids (names are looked up by id)
  for (const s of GAME_TYPES["90"].stages) assert(!LIBRARY_BY_ID[s], `collision ${s}`);
});

test("library contents: classics, counts, rotations", () => {
  const count = (id) => LIBRARY_BY_ID[id].masks[0].flat().filter(Boolean).length;
  assert(LIBRARY_BY_ID.anyLine.masks.length === 12, "12 lines");
  assert(count("fourCorners") === 4 && count("outsideEdge") === 16 && count("fullCard") === 25, "counts");
  assert(LIBRARY_BY_ID.postageStamp.masks.length === 4, "stamp in each corner");
  assert(LIBRARY_BY_ID.crazyL.masks.length === 4 && LIBRARY_BY_ID.crazyT.masks.length === 4, "crazy rotations");
  for (const id of ["star", "diamond", "pyramid", "plus", "letterT", "letterH", "kite", "christmasTree"]) assert(LIBRARY_BY_ID[id], `missing ${id}`);
  // ids saved by the previous version must still exist
  for (const id of ["anyLine", "fourCorners", "letterX", "postageStamp", "outsideEdge", "fullCard"]) assert(LIBRARY_BY_ID[id], `old id ${id}`);
});

test("rotation helpers", () => {
  const L = mask("#....", "#....", "#....", "#....", "#####");
  assert(maskKey(rotate(rotate(rotate(rotate(L))))) === maskKey(L), "4 turns = identity");
  assert(rotations(L).length === 4, "L has 4 rotations");
  assert(rotations(mask("#####", "#...#", "#...#", "#...#", "#####")).length === 1, "symmetric frame has 1");
});

test("75-ball keeps the caller's pattern order; 90-ball keeps standard order", () => {
  const g75 = Game.createGame(1, "75", ["fullCard", "star", "anyLine", "star"]);
  assert(g75.stages.join() === "fullCard,star,anyLine", `75 order ${g75.stages}`);
  const g90 = Game.createGame(1, "90", ["fullHouse", "oneLine"]);
  assert(g90.stages.join() === "oneLine,fullHouse", `90 order ${g90.stages}`);
});

// state.js only touches localStorage inside load()/save(), so a tiny
// in-memory stand-in is enough to test the v1 → v2 migration.
{
  const store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)) };
  const Store = await import("../js/state.js");
  const PS = await import("../js/pattern-store.js");

  test("custom patterns: save, edit, crazy, delete keeps name for history", () => {
    const cells = mask("#...#", ".....", "..#..", ".....", "##..#");
    const p = PS.saveCustom({ name: "  Printer ", cells, crazy: false });
    assert(p && PS.isCustom(p.id) && p.name === "Printer", "saved");
    assert(p.rows[2][2] === ".", "free centre never stored as marked");
    assert(PS.patternMasks(p.id).length === 1 && PS.patternName(p.id, "es") === "Printer", "lookups");
    assert(PS.listCustom().length === 1, "listed");
    PS.saveCustom({ id: p.id, name: "Printer", cells, crazy: true });
    assert(PS.patternMasks(p.id).length === 4 && PS.listCustom().length === 1, "edited in place, crazy rotations");
    assert(PS.saveCustom({ name: "x", cells: mask(".....", ".....", "..#..", ".....", "....."), crazy: false }) === null, "only free square = nothing");
    const stored = JSON.parse(store["crocs-bingo-custom-patterns"]);
    assert(stored.length === 1, "persisted");
    PS.deleteCustom(p.id);
    assert(PS.listCustom().length === 0, "hidden from library");
    assert(PS.patternName(p.id, "en") === "Printer" && PS.patternMasks(p.id), "still resolvable for history");
    assert(PS.patternName("oneLine", "en") === null && PS.patternMasks("oneLine") === null, "90-ball stages have no pattern");
    assert(PS.patternName("star", "es") === "Estrella", "library name");
    const g = Game.createGame(1, "75", ["anyLine", p.id]);
    assert(g.stages[1] === p.id, "custom pattern usable in a game");
  });
  test("v1 saved state migrates to v2 without losing the game", () => {
    const g = Game.createGame(4, "90", UK);
    delete g.type;
    delete g.total;
    for (let i = 0; i < 12; i++) Game.drawNext(g);
    store["crocs-bingo-state"] = JSON.stringify({
      version: 1,
      phase: "playing",
      config: { stages: ["oneLine", "fullHouse"], prizes: { oneLine: "£5", twoLines: "", fullHouse: "£20" } },
      session: { startedAt: "x", games: [{ number: 1, calls: [1, 2], winners: [] }] },
      game: g,
    });
    const s = Store.load();
    assert(s && s.version === 2 && s.phase === "playing", "loaded");
    assert(s.config.type === "90" && s.config.byType["90"].prizes.fullHouse === "£20", "90 config kept");
    assert(s.config.byType["75"].stages.length > 0, "75 defaults");
    assert(s.game.type === "90" && s.game.total === 90 && Game.canDraw(s.game), "game typed");
    assert(s.session.games[0].type === "90", "history typed");
    s.config.type = "75";
    assert(Store.typeConfig(s) === s.config.byType["75"], "typeConfig follows type");
  });
}

// ---- pattern sync (fake GitHub + fake per-iPad stores) ----
{
  const Sync = await import("../js/pattern-sync.js");
  const rec = (id, updatedAt, extra = {}) => ({ id, name: id, rows: ["#....", ".....", ".....", ".....", "....."], crazy: false, createdAt: 1, updatedAt, ...extra });

  test("merge: newest change wins per pattern, tombstones win when newer", () => {
    const local = [rec("a", 5), rec("b", 1), rec("c", 9, { deleted: true })];
    const remote = [rec("a", 3, { name: "old" }), rec("b", 2, { name: "new" }), rec("c", 4), rec("d", 1)];
    const m = Object.fromEntries(Sync.mergePatterns(local, remote).map((p) => [p.id, p]));
    assert(Object.keys(m).length === 4, "union of ids");
    assert(m.a.name === "a" && m.b.name === "new" && m.c.deleted && m.d, "per-id last-writer-wins");
    const tie = Sync.mergePatterns([rec("x", 7, { name: "L" })], [rec("x", 7, { name: "R" })]);
    assert(tie[0].name === "R", "tie -> remote, so devices converge");
  });

  // A fake repo with sha versioning, and fake iPads each with their own list.
  function fakeRepo() {
    const repo = { sha: null, data: null, writes: 0, conflictOnce: false };
    const G = {
      hasConfig: () => true,
      async getJson() {
        return { ok: true, sha: repo.sha, data: repo.data && JSON.parse(JSON.stringify(repo.data)) };
      },
      async putJson(_c, _p, data, sha) {
        if (repo.conflictOnce) {
          repo.conflictOnce = false;
          repo.sha = "other-" + Math.random();
          return { ok: false, kind: "conflict" };
        }
        if (sha !== repo.sha) return { ok: false, kind: "conflict" };
        repo.data = JSON.parse(JSON.stringify(data));
        repo.sha = "v" + ++repo.writes;
        return { ok: true, sha: repo.sha };
      },
    };
    return { repo, G };
  }
  const fakeIpad = (records = []) => {
    let list = records;
    return { allRecords: () => list.map((p) => ({ ...p })), replaceAll: (r) => (list = r.map((p) => ({ ...p }))), list: () => list };
  };
  const ids = (ipad) => ipad.list().filter((p) => !p.deleted).map((p) => p.id).sort().join();

  // Tests below are async; collect and await them before reporting.
  globalThis.__asyncTests = [
    (async () => {
      const { repo, G } = fakeRepo();
      const ipadA = fakeIpad([rec("printer", 10)]);
      const ipadB = fakeIpad([rec("house", 20)]);
      let r = await Sync.syncPatterns({}, { Github: G, Patterns: ipadA });
      assert(r.ok && repo.writes === 1, "first sync creates the file");
      r = await Sync.syncPatterns({}, { Github: G, Patterns: ipadB });
      assert(r.ok && r.changedLocal && ids(ipadB) === "house,printer", "B receives A's pattern and uploads its own");
      r = await Sync.syncPatterns({}, { Github: G, Patterns: ipadA });
      assert(r.ok && ids(ipadA) === "house,printer", "A receives B's pattern");
      const writes = repo.writes;
      r = await Sync.syncPatterns({}, { Github: G, Patterns: ipadA });
      assert(r.ok && !r.changedLocal && repo.writes === writes, "nothing to do -> no write");
      // delete on B propagates to A
      ipadB.replaceAll(ipadB.list().map((p) => (p.id === "printer" ? { ...p, deleted: true, updatedAt: 99 } : p)));
      await Sync.syncPatterns({}, { Github: G, Patterns: ipadB });
      await Sync.syncPatterns({}, { Github: G, Patterns: ipadA });
      assert(ids(ipadA) === "house", "delete synced");
      // a concurrent write from another iPad: retry and still succeed
      repo.conflictOnce = true;
      ipadA.replaceAll([...ipadA.list(), rec("bowtie2", 120)]);
      r = await Sync.syncPatterns({}, { Github: G, Patterns: ipadA });
      assert(r.ok && repo.data.patterns.some((p) => p.id === "bowtie2"), "conflict retried");
      // errors are passed through untouched
      const bad = { ...G, getJson: async () => ({ ok: false, kind: "auth" }) };
      r = await Sync.syncPatterns({}, { Github: bad, Patterns: ipadA });
      assert(!r.ok && r.kind === "auth", "auth error surfaced");
      r = await Sync.syncPatterns({}, { Github: { ...G, hasConfig: () => false }, Patterns: ipadA });
      assert(!r.ok && r.kind === "unconfigured", "unconfigured");
      passCount++;
    })().catch((e) => failures.push(`pattern sync between iPads: ${e.message}`)),
  ];
}
await Promise.all(globalThis.__asyncTests || []);

if (failures.length) {
  console.error(`${failures.length} failed, ${passCount} passed`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`All ${passCount} tests passed.`);
