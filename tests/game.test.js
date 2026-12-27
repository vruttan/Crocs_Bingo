// Plain assert-based tests for the pure modules (same style as the Darts
// app's tests). Run with `npm test`.

import * as Game from "../js/game.js";
import { shuffle, randomInt, range } from "../js/util.js";
import { NICKNAMES_EN, callPhrase, displayNickname } from "../js/calls.js";
import { GAME_TYPES, PATTERN_MASKS, letterFor } from "../js/patterns.js";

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
  const g = Game.createGame(1, "75", ["fullCard", "fourCorners", "oneLine"]);
  assert(g.total === 75 && g.type === "75", "type/total");
  assert(g.stages.join() === "fourCorners,fullCard", `stages ${g.stages} (90-ball stages ignored)`);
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

test("pattern masks are 5×5 for every 75-ball stage", () => {
  for (const st of GAME_TYPES["75"].stages) {
    const mk = PATTERN_MASKS[st];
    assert(mk && mk.length === 5 && mk.every((r) => r.length === 5), `mask ${st}`);
  }
  assert(PATTERN_MASKS.fourCorners.flat().filter(Boolean).length === 4, "four corners");
  assert(PATTERN_MASKS.outsideEdge.flat().filter(Boolean).length === 16, "edge");
});

// state.js only touches localStorage inside load()/save(), so a tiny
// in-memory stand-in is enough to test the v1 → v2 migration.
{
  const store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)) };
  const Store = await import("../js/state.js");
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

if (failures.length) {
  console.error(`${failures.length} failed, ${passCount} passed`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`All ${passCount} tests passed.`);
