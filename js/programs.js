// Saved programs: an evening's schedule of games, each with its prizes
// (stages), ready for the caller to run one after another. Kept on this
// device in their own localStorage key, like pattern-store.js.
//
// A program game is { id, title, stages: [{ id, label, prize }],
// note?, breakBefore? }. `label` overrides the pattern's library name on
// screen (e.g. "2A · One Line"), so the TV shows exactly what's printed on
// the venue's program sheet. A stage id may carry a "~n" suffix to play the
// same pattern twice in one game (pattern-store.js resolves the base id).
//
// The Saturday program from the printed sheet is built in: it's seeded on
// first run and can be edited, deleted and restored like any other.

const KEY = "crocs-bingo-programs";

export const SATURDAY_ID = "saturday";

const S = (id, label, prize) => ({ id, label, prize });

export const SATURDAY = {
  id: SATURDAY_ID,
  name: "Saturday · Señor Crocs Charity Bingo",
  builtIn: true,
  games: [
    {
      id: "fh1",
      title: "First Half · Game 1",
      stages: [S("anyTwoLines", "1A · Two Complete Lines", "100 Pesos"), S("champagneGlass", "1B · Champagne Glass", "300 Pesos")],
    },
    {
      id: "fh2",
      title: "First Half · Game 2",
      stages: [S("anyLine", "2A · One Line", "100 Pesos"), S("outsideEdge", "2B · Large Frame", "200 Pesos"), S("fullCard", "2C · Blackout (full card)", "1000 Pesos")],
    },
    {
      id: "fh3",
      title: "First Half · Game 3",
      stages: [S("twoLinesOrLineCorners", "3A · Two Lines / 1 Line & 4 Corners", "100 Pesos"), S("sputnik", "3B · Sputnik", "300 Pesos")],
    },
    {
      id: "fh4",
      title: "First Half · Game 4",
      stages: [S("plus", "4A · Plus Sign", "100 Pesos"), S("numberSign", "4B · Number Sign", "300 Pesos"), S("fullCard", "4C · Blackout (full card)", "1500 Pesos")],
    },
    {
      id: "sh1",
      title: "Second Half · Game 1",
      breakBefore: "15 Minute · 7th Inning Stretch (Break)",
      stages: [S("hardway", "1A · Hardway", "100 Pesos"), S("letterX", "1B · The Letter “X”", "300 Pesos")],
    },
    {
      id: "sh2",
      title: "Second Half · Game 2",
      stages: [S("oneLineOrCorners", "2A · One Line or 4 Corners", "100 Pesos"), S("bowTie", "2B · Bow Tie", "200 Pesos"), S("fullCard", "2C · Blackout (full card)", "1000 Pesos")],
    },
    {
      id: "sh3",
      title: "Second Half · Game 3",
      stages: [S("diamond", "3A · Diamond", "100 Pesos"), S("letterT", "3B · The Letter “T”", "300 Pesos")],
    },
    {
      id: "sh4",
      title: "Second Half · Game 4",
      stages: [
        S("crazyL", "4A · Rotating Letter “L”", "100 Pesos"),
        S("smashedWindow", "4B · One Way (smashed window)", "300 Pesos"),
        S("fullCard", "4C · Full Card", "2500 Pesos"),
        S("fullCard~2", "4D · Consolation Full Card", "500 Pesos"),
      ],
    },
    {
      id: "bonanza",
      title: "Bonanza Special",
      note: "Cards sold separately · 50p per card · one game, full card only",
      stages: [S("fullCard", "Bonanza · Blackout (full card)", "Won in the designated number of balls or less = 80/20 split, otherwise 50/50")],
    },
  ],
};

const clone = (x) => JSON.parse(JSON.stringify(x));

let programs = load();

function load() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(list)) return list;
  } catch {
    /* fall through to the default */
  }
  return [clone(SATURDAY)];
}

function persist() {
  localStorage.setItem(KEY, JSON.stringify(programs));
}

const newId = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export function listPrograms() {
  return programs;
}

export function getProgram(id) {
  return programs.find((p) => p.id === id) || null;
}

export function getGame(program, gameId) {
  return program?.games.find((g) => g.id === gameId) || null;
}

// The game after `gameId` in the program, or null at the end.
export function gameAfter(program, gameId) {
  const i = program.games.findIndex((g) => g.id === gameId);
  return i >= 0 ? program.games[i + 1] || null : null;
}

// Puts the built-in Saturday program back as shipped (first in the list).
export function restoreSaturday() {
  programs = [clone(SATURDAY), ...programs.filter((p) => p.id !== SATURDAY_ID)];
  persist();
}

export function deleteProgram(id) {
  programs = programs.filter((p) => p.id !== id);
  persist();
}

// Appends a game to an existing program, or to a new one named `newName`.
// Returns { program, game }.
export function addGame(programId, newName, game) {
  let program = programId && getProgram(programId);
  if (!program) {
    program = { id: newId("program"), name: newName.trim() || "Program", games: [] };
    programs.push(program);
  }
  const record = { ...clone(game), id: newId("game") };
  program.games.push(record);
  persist();
  return { program, game: record };
}

export function removeGame(programId, gameId) {
  const p = getProgram(programId);
  if (!p) return;
  p.games = p.games.filter((g) => g.id !== gameId);
  persist();
}

export function moveGame(programId, gameId, delta) {
  const p = getProgram(programId);
  if (!p) return;
  const i = p.games.findIndex((g) => g.id === gameId);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= p.games.length) return;
  [p.games[i], p.games[j]] = [p.games[j], p.games[i]];
  persist();
}

export function setPrize(programId, gameId, stageId, prize) {
  const stage = getGame(getProgram(programId), gameId)?.stages.find((s) => s.id === stageId);
  if (!stage) return;
  stage.prize = prize;
  persist();
}

// What createGame() needs for a program game.
export function gameSetup(game) {
  return {
    stages: game.stages.map((s) => s.id),
    prizes: Object.fromEntries(game.stages.map((s) => [s.id, s.prize || ""])),
    labels: Object.fromEntries(game.stages.filter((s) => s.label).map((s) => [s.id, s.label])),
  };
}
