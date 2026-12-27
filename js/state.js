// Single source of truth for session/game state, plus localStorage
// persistence. app.js saves after every mutation, so a reload (or iPadOS
// killing the PWA mid-game) resumes on exactly the same ball.

import { ALL_STAGES } from "./game.js";

const STORAGE_KEY = "crocs-bingo-state";
const SCHEMA_VERSION = 1;

export function createSession() {
  return { startedAt: new Date().toISOString(), games: [] };
}

export function createInitialState() {
  const now = new Date().toISOString();
  return {
    version: SCHEMA_VERSION,
    phase: "setup", // setup -> playing -> gameOver -> (playing | setup)
    config: {
      stages: ALL_STAGES.slice(),
      prizes: { oneLine: "", twoLines: "", fullHouse: "" },
    },
    session: createSession(),
    game: null, // see game.js createGame()
    createdAt: now,
    updatedAt: now,
  };
}

export function nextGameNumber(state) {
  return state.session.games.length + 1;
}

export function save(state) {
  state.updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// A version mismatch discards saved state rather than migrating it.
export function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || saved.version !== SCHEMA_VERSION) return null;
    if (saved.phase !== "setup" && !saved.game) saved.phase = "setup";
    return saved;
  } catch {
    return null;
  }
}
