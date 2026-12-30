// Plain assert-based tests for the pure modules (same style as the Darts
// app's tests). Run with `npm test`.

import * as Game from "../js/game.js";
import { shuffle, randomInt, range } from "../js/util.js";
import { LIBRARY, LIBRARY_BY_ID, PATTERN_GROUPS, letterFor, rotations, rotate, mask, maskKey } from "../js/patterns.js";

const THREE = ["anyLine", "outsideEdge", "fullCard"];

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

test("createGame: full order, stages kept in the caller's order", () => {
  const g = Game.createGame(1, ["fullCard", "anyLine", "fullCard", ""], { anyLine: "100 Pesos" });
  assert(g.order.length === 75 && new Set(g.order).size === 75 && g.total === 75, "order");
  assert(g.stages.join() === "fullCard,anyLine", `stages ${g.stages}`);
  assert(g.prizes.anyLine === "100 Pesos" && g.prizes.fullCard === "", "prizes");
  assert(Game.currentStage(g) === "fullCard", "first stage");
});

test("createGame requires a stage", () => {
  let threw = false;
  try {
    Game.createGame(1, []);
  } catch {
    threw = true;
  }
  assert(threw, "should throw");
});

test("drawing all 75 balls calls every number once, then stops", () => {
  const g = Game.createGame(1, THREE);
  const seen = [];
  for (let i = 0; i < 75; i++) seen.push(Game.drawNext(g));
  assert(new Set(seen).size === 75 && seen.every((n) => n >= 1 && n <= 75), "unique 1–75");
  assert(Game.drawNext(g) === null, "76th draw should be null");
  assert(!Game.canDraw(g) && Game.remaining(g) === 0, "exhausted");
  assert(Game.isCalled(g, 45), "isCalled");
});

test("undo takes back the last ball and redraw gives it again", () => {
  const g = Game.createGame(1, THREE);
  Game.drawNext(g);
  const b = Game.drawNext(g);
  assert(Game.undoLast(g) === b, "undo returns ball");
  assert(!Game.isCalled(g, b), "no longer called");
  assert(Game.drawNext(g) === b, "same ball again");
});

test("cannot undo past an awarded win", () => {
  const g = Game.createGame(1, THREE);
  for (let i = 0; i < 10; i++) Game.drawNext(g);
  Game.awardWinner(g, "Ann");
  assert(!Game.canUndo(g) && Game.undoLast(g) === null, "blocked on the winning ball");
  Game.advanceStage(g);
  Game.drawNext(g);
  assert(Game.canUndo(g), "next ball can be undone");
  Game.undoLast(g);
  assert(!Game.canUndo(g), "blocked again at the win");
  assert(!Game.canUndo(Game.createGame(2, ["anyLine"])), "nothing to undo at start");
});

test("checkClaim reports called / not called / last ball", () => {
  const g = Game.createGame(1, THREE);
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
  const g = Game.createGame(3, THREE);
  for (let i = 0; i < 15; i++) Game.drawNext(g);
  Game.awardWinner(g, "A");
  Game.awardWinner(g, "B");
  assert(Game.winnersFor(g, "anyLine").length === 2, "shared line");
  assert(Game.nextStage(g) === "outsideEdge", "next stage");
  Game.advanceStage(g);
  assert(Game.currentStage(g) === "outsideEdge", "frame");
  Game.drawNext(g);
  Game.awardWinner(g);
  Game.setLastWinnerNote(g, "Ticket 12");
  Game.advanceStage(g);
  Game.drawNext(g);
  Game.awardWinner(g, "C");
  assert(Game.nextStage(g) === null, "no stage after full card");
  Game.advanceStage(g);
  assert(g.status === "complete" && g.endedAt, "complete");
  assert(Game.drawNext(g) === null && Game.awardWinner(g) === null, "locked after completion");
  const s = Game.summarize(g);
  assert(s.number === 3 && s.calls.length === 17 && s.winners.length === 4, "summary");
  assert(s.winners[2].note === "Ticket 12" && s.winners[2].ballCount === 16, "winner detail");
});

test("deterministic order with injected rand", () => {
  const rand = () => 0;
  const a = Game.createGame(1, ["anyLine"], {}, rand);
  const b = Game.createGame(1, ["anyLine"], {}, rand);
  assert(a.order.join() === b.order.join(), "same order");
});

test("B-I-N-G-O letters", () => {
  assert([1, 15, 16, 30, 31, 45, 46, 60, 61, 75].map(letterFor).join("") === "BBIINNGGOO", "letter ranges");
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
  assert(LIBRARY.every((p) => !p.id.includes("~")), "~ is reserved for repeat suffixes");
});

test("library contents: classics, counts, rotations", () => {
  const count = (id) => LIBRARY_BY_ID[id].masks[0].flat().filter(Boolean).length;
  assert(LIBRARY_BY_ID.anyLine.masks.length === 12, "12 lines");
  assert(count("fourCorners") === 4 && count("outsideEdge") === 16 && count("fullCard") === 25, "counts");
  assert(LIBRARY_BY_ID.postageStamp.masks.length === 4, "stamp in each corner");
  assert(LIBRARY_BY_ID.crazyL.masks.length === 4 && LIBRARY_BY_ID.crazyT.masks.length === 4, "crazy rotations");
  for (const id of ["star", "diamond", "pyramid", "plus", "letterT", "letterH", "kite", "christmasTree"]) assert(LIBRARY_BY_ID[id], `missing ${id}`);
  // Smashed Window, as on the venue's sheet: full card, one open square (4th row, G column).
  assert(maskKey(LIBRARY_BY_ID.smashedWindow.masks[0]) === "#####/#####/#####/###.#/#####", "smashed window");
  assert(LIBRARY_BY_ID.smashedWindow.masks.length === 1, "only the square shown, not any square");
  // ids saved by the previous version must still exist
  for (const id of ["anyLine", "fourCorners", "letterX", "postageStamp", "outsideEdge", "fullCard"]) assert(LIBRARY_BY_ID[id], `old id ${id}`);
});

test("rotation helpers", () => {
  const L = mask("#....", "#....", "#....", "#....", "#####");
  assert(maskKey(rotate(rotate(rotate(rotate(L))))) === maskKey(L), "4 turns = identity");
  assert(rotations(L).length === 4, "L has 4 rotations");
  assert(rotations(mask("#####", "#...#", "#...#", "#...#", "#####")).length === 1, "symmetric frame has 1");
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
    const g = Game.createGame(1, ["anyLine", p.id]);
    assert(g.stages[1] === p.id, "custom pattern usable in a game");
  });
  const Programs = await import("../js/programs.js");

  test("Saturday program: seeded, every stage resolves to a pattern, games start", () => {
    const sat = Programs.getProgram(Programs.SATURDAY_ID);
    assert(sat && Programs.listPrograms()[0] === sat, "seeded first");
    assert(sat.games.length === 9 && new Set(sat.games.map((g) => g.id)).size === 9, "8 games + bonanza, unique ids");
    assert(sat.games.filter((g) => g.breakBefore).length === 1, "one break");
    for (const pg of sat.games) {
      const setup = Programs.gameSetup(pg);
      for (const id of setup.stages) assert(PS.patternMasks(id) && PS.patternName(id, "en"), `${pg.id}: ${id} resolves`);
      const g = Game.createGame(1, setup.stages, setup.prizes);
      assert(g.stages.length === pg.stages.length, `${pg.id}: all stages kept`);
    }
    const sh4 = Programs.gameSetup(Programs.getGame(sat, "sh4"));
    assert(sh4.stages.join() === "crazyL,smashedWindow,fullCard,fullCard~2", "same pattern twice via ~n");
    assert(sh4.prizes["fullCard~2"] === "500 Pesos" && sh4.labels["fullCard~2"].includes("Consolation"), "suffixed prize/label");
    assert(PS.baseId("fullCard~2") === "fullCard" && PS.patternMasks("fullCard~2") === LIBRARY_BY_ID.fullCard.masks, "suffix lookup");
    assert(Programs.gameAfter(sat, "fh4").id === "sh1" && Programs.gameAfter(sat, "bonanza") === null, "order");
  });

  test("programs: edit, save line-ups, restore Saturday", () => {
    Programs.setPrize(Programs.SATURDAY_ID, "fh1", "anyTwoLines", "150 Pesos");
    assert(Programs.getGame(Programs.getProgram("saturday"), "fh1").stages[0].prize === "150 Pesos", "prize edited");
    const { program, game } = Programs.addGame("", "Friday", { title: "Game 1", stages: [{ id: "anyLine", label: "", prize: "50 Pesos" }] });
    assert(Programs.getProgram(program.id).games[0].id === game.id, "new program with game");
    Programs.addGame(program.id, "", { title: "Game 2", stages: [{ id: "star", label: "", prize: "" }] });
    Programs.moveGame(program.id, game.id, 1);
    assert(Programs.getProgram(program.id).games.map((g) => g.title).join() === "Game 2,Game 1", "moved");
    Programs.removeGame(program.id, game.id);
    assert(Programs.getProgram(program.id).games.length === 1, "removed");
    Programs.deleteProgram(Programs.SATURDAY_ID);
    assert(!Programs.getProgram("saturday"), "deleted");
    Programs.restoreSaturday();
    const sat = Programs.getProgram("saturday");
    assert(sat && Programs.listPrograms()[0] === sat && sat.games[0].stages[0].prize === "100 Pesos", "restored as printed");
    assert(JSON.parse(store["crocs-bingo-programs"]).length === 2, "persisted");
  });

  test("program game summary keeps title and labels", () => {
    const g = Game.createGame(2, ["anyLine"]);
    Object.assign(g, { title: "First Half · Game 2", labels: { anyLine: "2A · One Line" } });
    const sum = Game.summarize(g);
    assert(sum.title === "First Half · Game 2" && sum.labels.anyLine === "2A · One Line", "summary");
    assert(Game.summarize(Game.createGame(1, THREE)).title === null, "free play has no title");
  });

  test("v2 saved state (90 + 75-ball) migrates to 75-ball only", () => {
    const g75 = { ...Game.createGame(4, ["anyLine"]), type: "75" };
    for (let i = 0; i < 12; i++) Game.drawNext(g75);
    const v2 = (game) => ({
      version: 2,
      phase: "playing",
      config: { type: "90", byType: { 90: { stages: ["oneLine"], prizes: {} }, 75: { stages: ["star", "fullCard"], prizes: { star: "£5" } } } },
      session: { startedAt: "x", games: [{ number: 1, type: "90", calls: [1], winners: [] }, { number: 2, type: "75", calls: [2], winners: [] }] },
      game,
    });
    store["crocs-bingo-state"] = JSON.stringify(v2(g75));
    let s = Store.load();
    assert(s && s.version === 3 && s.phase === "playing" && s.program === null, "loaded");
    assert(s.config.stages.join() === "star,fullCard" && s.config.prizes.star === "£5", "75 line-up kept");
    assert(s.session.games.length === 1 && s.session.games[0].number === 2, "90-ball history dropped");
    assert(s.game.drawnCount === 12 && Game.canDraw(s.game), "75-ball game resumes");
    store["crocs-bingo-state"] = JSON.stringify(v2({ ...g75, type: "90" }));
    s = Store.load();
    assert(s.game === null && s.phase === "setup", "90-ball game in progress dropped");
    store["crocs-bingo-state"] = JSON.stringify({ version: 1, phase: "setup", config: {}, session: { games: [] } });
    assert(Store.load() === null, "v1 (90-ball only) discarded");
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
