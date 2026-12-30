// Single source of truth for session/game state, plus localStorage
// persistence. app.js saves after every mutation, so a reload (or iPadOS
// killing the PWA mid-game) resumes on exactly the same ball.

import { DEFAULT_STAGES } from "./patterns.js";

const STORAGE_KEY = "crocs-bingo-state";
const SCHEMA_VERSION = 3;

export function createSession() {
  return { startedAt: new Date().toISOString(), games: [] };
}

function defaultConfig() {
  return { stages: DEFAULT_STAGES.slice(), prizes: {} };
}

export function createInitialState() {
  const now = new Date().toISOString();
  return {
    version: SCHEMA_VERSION,
    phase: "setup", // setup -> playing -> gameOver -> (playing | setup)
    config: defaultConfig(), // free-play line-up: { stages, prizes }
    session: createSession(),
    game: null, // see game.js createGame()
    // Running a saved program (programs.js): { id, nextGameId, played: [gameId] }.
    program: null,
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

// v2 also played 90-ball. Its 75-ball line-up is kept; a 90-ball game in
// progress and 90-ball games in the session record are dropped, since the
// app can no longer show them.
function migrate(saved) {
  if (saved?.version === 2) {
    const is75 = (g) => g && g.type === "75";
    saved.config = saved.config?.byType?.["75"] || defaultConfig();
    saved.session.games = saved.session.games.filter(is75);
    if (!is75(saved.game)) saved.game = null;
    saved.program ??= null;
    saved.version = 3;
  }
  return saved;
}

// Any other version mismatch (e.g. v1, which was 90-ball only) discards
// saved state rather than migrating it.
export function load() {
  try {
    const saved = migrate(JSON.parse(localStorage.getItem(STORAGE_KEY)));
    if (!saved || saved.version !== SCHEMA_VERSION) return null;
    if (saved.phase !== "setup" && !saved.game) saved.phase = "setup";
    return saved;
  } catch {
    return null;
  }
}
