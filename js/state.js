// Single source of truth for session/game state, plus localStorage
// persistence. app.js saves after every mutation, so a reload (or iPadOS
// killing the PWA mid-game) resumes on exactly the same ball.

import { GAME_TYPES, TYPE_IDS } from "./patterns.js";

const STORAGE_KEY = "crocs-bingo-state";
const SCHEMA_VERSION = 2;

export function createSession() {
  return { startedAt: new Date().toISOString(), games: [] };
}

function defaultTypeConfig(type) {
  const def = GAME_TYPES[type];
  return { stages: def.defaultStages.slice(), prizes: Object.fromEntries(def.stages.map((s) => [s, ""])) };
}

export function createInitialState() {
  const now = new Date().toISOString();
  return {
    version: SCHEMA_VERSION,
    phase: "setup", // setup -> playing -> gameOver -> (playing | setup)
    config: {
      type: "90", // "90" | "75": the type the next game will be
      byType: Object.fromEntries(TYPE_IDS.map((t) => [t, defaultTypeConfig(t)])),
    },
    session: createSession(),
    game: null, // see game.js createGame()
    createdAt: now,
    updatedAt: now,
  };
}

// Prize settings for the currently selected game type.
export function typeConfig(state) {
  return state.config.byType[state.config.type];
}

export function nextGameNumber(state) {
  return state.session.games.length + 1;
}

export function save(state) {
  state.updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// v1 was 90-ball only: its config becomes the 90-ball config, and games
// without a type are 90-ball.
function migrate(saved) {
  if (saved.version === 1) {
    const fresh = createInitialState();
    fresh.config.byType["90"] = { stages: saved.config.stages, prizes: saved.config.prizes };
    const fix = (g) => g && Object.assign(g, { type: g.type || "90", total: g.total || 90 });
    fix(saved.game);
    saved.session.games.forEach(fix);
    saved.config = fresh.config;
    saved.version = 2;
  }
  return saved;
}

// Any other version mismatch discards saved state rather than migrating it.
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
