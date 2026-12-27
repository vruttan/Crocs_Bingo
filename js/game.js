// Pure, DOM-free bingo game engine (90-ball and 75-ball). This is the algorithmic core of
// the app (the bingo equivalent of the Darts app's bracket.js): every
// mutation of a game goes through the functions here.
//
// The whole draw order is shuffled up front when a game is created and
// stored in the game. Calling a ball just advances `drawnCount`. That makes
// the game trivially resumable after a reload/crash (the persisted state
// already holds the future order), and makes undo exact: taking a ball back
// and calling again yields the same ball.
//
// A game is played for a sequence of prizes ("stages", see patterns.js):
// e.g. One Line → Two Lines → Full House for 90-ball, or patterns such as
// Four Corners → Full Card for 75-ball. Each stage may have several winners
// (a shared prize) before the caller moves on.

import { shuffle, range } from "./util.js";
import { GAME_TYPES } from "./patterns.js";

export function createGame(number, type, stages, prizes = {}, rand) {
  const def = GAME_TYPES[type];
  if (!def) throw new Error(`createGame: unknown game type ${type}`);
  // 90-ball prizes always run in the standard order; 75-ball patterns run
  // in the order the caller lined them up (and may include custom ids).
  const chosen = def.fixedOrder ? def.stages.filter((s) => stages.includes(s)) : [...new Set(stages)].filter(Boolean);
  if (chosen.length === 0) throw new Error("createGame: at least one stage is required");
  return {
    number,
    type,
    total: def.total,
    stages: chosen,
    prizes: Object.fromEntries(chosen.map((s) => [s, prizes[s] || ""])),
    stageIndex: 0,
    order: shuffle(range(1, def.total), rand),
    drawnCount: 0,
    winners: [], // { stage, ballCount, number, note }
    status: "playing", // playing -> complete
    startedAt: new Date().toISOString(),
    endedAt: null,
  };
}

export function calledNumbers(game) {
  return game.order.slice(0, game.drawnCount);
}

export function lastCalled(game) {
  return game.drawnCount > 0 ? game.order[game.drawnCount - 1] : null;
}

export function isCalled(game, n) {
  const i = game.order.indexOf(n);
  return i >= 0 && i < game.drawnCount;
}

export function remaining(game) {
  return game.total - game.drawnCount;
}

export function currentStage(game) {
  return game.stages[game.stageIndex] ?? null;
}

export function nextStage(game) {
  return game.stages[game.stageIndex + 1] ?? null;
}

export function canDraw(game) {
  return game.status === "playing" && game.drawnCount < game.total;
}

// Returns the ball drawn, or null when no ball can be drawn.
export function drawNext(game) {
  if (!canDraw(game)) return null;
  game.drawnCount += 1;
  return lastCalled(game);
}

// A ball can be taken back unless a prize was already awarded on it (or
// later): un-calling it would make that recorded win impossible.
export function canUndo(game) {
  if (game.status !== "playing" || game.drawnCount === 0) return false;
  const lastWin = game.winners[game.winners.length - 1];
  return !lastWin || lastWin.ballCount < game.drawnCount;
}

// Returns the ball taken back, or null.
export function undoLast(game) {
  if (!canUndo(game)) return null;
  const n = lastCalled(game);
  game.drawnCount -= 1;
  return n;
}

// Checks the numbers a claimant reads out against the balls called so far.
// `includesLast` matters because a valid claim normally has to be made on
// the ball that completed it.
export function checkClaim(game, numbers) {
  const unique = [...new Set(numbers)];
  const calledSet = new Set(calledNumbers(game));
  const called = unique.filter((n) => calledSet.has(n));
  const notCalled = unique.filter((n) => !calledSet.has(n));
  const last = lastCalled(game);
  return {
    called,
    notCalled,
    includesLast: last != null && unique.includes(last),
    allCalled: unique.length > 0 && notCalled.length === 0,
  };
}

// Records a winner for the current stage without advancing, so a shared
// prize can have several winners on the same ball.
export function awardWinner(game, note = "") {
  const stage = currentStage(game);
  if (!stage || game.status !== "playing") return null;
  const winner = { stage, ballCount: game.drawnCount, number: lastCalled(game), note };
  game.winners.push(winner);
  return winner;
}

export function setLastWinnerNote(game, note) {
  const w = game.winners[game.winners.length - 1];
  if (w) w.note = note;
}

export function winnersFor(game, stage) {
  return game.winners.filter((w) => w.stage === stage);
}

// Moves on to the next stage; finishes the game after the last one.
export function advanceStage(game) {
  if (game.status !== "playing") return;
  game.stageIndex += 1;
  if (game.stageIndex >= game.stages.length) finishGame(game);
}

export function finishGame(game) {
  if (game.status === "complete") return;
  game.status = "complete";
  game.endedAt = new Date().toISOString();
}

// Compact record kept in the session history once a game ends.
export function summarize(game) {
  return {
    number: game.number,
    type: game.type,
    stages: game.stages.slice(),
    prizes: { ...game.prizes },
    calls: calledNumbers(game),
    winners: game.winners.map((w) => ({ ...w })),
    startedAt: game.startedAt,
    endedAt: game.endedAt,
  };
}
