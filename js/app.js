// Entry point: owns the state object, exposes the `app` action methods the
// views call, and picks the view for state.phase. Views never mutate state
// directly.
//
// `ui` holds transient, non-persisted UI state (open overlays). The caller
// calls every ball themselves; the app only displays them.

import * as Store from "./state.js";
import * as Game from "./game.js";
import * as I18n from "./i18n.js";
import * as WakeLock from "./wakelock.js";
import * as Patterns from "./pattern-store.js";
import * as Github from "./github.js";
import * as Sync from "./pattern-sync.js";
import * as Programs from "./programs.js";
import { showConfirm } from "./ui/render.js";
import { renderSetup } from "./ui/setup-view.js";
import { renderCaller } from "./ui/caller-view.js";
import { renderGameOver } from "./ui/gameover-view.js";

const root = document.getElementById("app");
const { t, stageName, gameTitle } = I18n;

let state = Store.load() || Store.createInitialState();
let swRegistration = null;
let updatePending = false; // a new version is ready but a game is live

const ui = {
  check: null, // { marked: number[] } while checking a claim
  winner: false, // winner overlay open
  menuOpen: false,
  justDrawn: false, // animate the current ball on this render only
  updateMessage: "",
  picker: false, // 75-ball pattern library open (setup screen)
  editor: null, // { id, name, cells: bool[5][5], crazy, error } while designing a pattern
  sync: { state: "idle", kind: null, status: null, at: null }, // custom-pattern sync status
  programEdit: false, // program games show move/remove buttons
};

const emptyCells = () => Array.from({ length: 5 }, () => new Array(5).fill(false));

function persistAndRender() {
  Store.save(state);
  render();
  if (updatePending && state.phase !== "playing") window.location.reload();
}

function overlayOpen() {
  return Boolean(ui.check || ui.winner || ui.menuOpen || document.querySelector("body > .modal-overlay"));
}

// The program being run and its next game, or nulls (free play). A
// program deleted on this device simply ends the run.
function runningProgram() {
  const program = state.program && Programs.getProgram(state.program.id);
  if (!program) return { program: null, next: null };
  return { program, next: Programs.getGame(program, state.program.nextGameId) };
}

const app = {
  rerender: render,
  runningProgram,

  setLanguage(lang) {
    I18n.setLanguage(lang);
    render();
  },

  // ---- setup ----
  // Add to the end of the line-up / remove, keeping the caller's order.
  toggleStage(stage, on) {
    const cfg = state.config;
    if (on && !cfg.stages.includes(stage)) {
      cfg.stages.push(stage);
    } else if (!on) {
      cfg.stages = cfg.stages.filter((s) => s !== stage);
    }
    persistAndRender();
  },
  moveStage(stage, delta) {
    const list = state.config.stages;
    const i = list.indexOf(stage);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    persistAndRender();
  },

  // ---- pattern library + editor ----
  openPicker() {
    ui.picker = true;
    render();
  },
  closePicker() {
    ui.picker = false;
    render();
  },
  openEditor(id = null) {
    const p = id && Patterns.getCustom(id);
    ui.editor = p
      ? { id, name: p.name, cells: p.rows.map((r) => r.split("").map((ch) => ch === "#")), crazy: p.crazy, error: "" }
      : { id: null, name: t("defaultCustomName", { n: Patterns.listCustom().length + 1 }), cells: emptyCells(), crazy: false, error: "" };
    render();
  },
  toggleEditorCell(r, c) {
    if (r === 2 && c === 2) return; // free space
    ui.editor.cells[r][c] = !ui.editor.cells[r][c];
    ui.editor.error = "";
    render();
  },
  invertEditor() {
    ui.editor.cells = ui.editor.cells.map((row, r) => row.map((on, c) => !(r === 2 && c === 2) && !on));
    ui.editor.error = "";
    render();
  },
  setEditorName(name) {
    ui.editor.name = name; // no re-render: keep focus in the text field
  },
  setEditorCrazy(on) {
    ui.editor.crazy = on;
    render();
  },
  cancelEditor() {
    ui.editor = null;
    render();
  },
  saveEditor() {
    const isNew = !ui.editor.id;
    const saved = Patterns.saveCustom(ui.editor);
    if (!saved) {
      ui.editor.error = t("editorEmpty");
      render();
      return;
    }
    ui.editor = null;
    const cfg = state.config;
    if (isNew && !cfg.stages.includes(saved.id)) cfg.stages.push(saved.id);
    persistAndRender();
  },
  deleteCustomPattern(id) {
    showConfirm(t("deletePatternConfirm", { name: stageName(id) }), () => {
      Patterns.deleteCustom(id);
      const cfg = state.config;
      cfg.stages = cfg.stages.filter((s) => s !== id);
      ui.editor = null;
      persistAndRender();
    });
  },
  setPrize(stage, value) {
    state.config.prizes[stage] = value;
    Store.save(state); // no re-render: keep focus in the text field
  },
  newSession() {
    showConfirm(t("newSessionConfirm"), () => {
      state.session = Store.createSession();
      state.game = null;
      state.phase = "setup";
      persistAndRender();
    });
  },
  // ---- saved programs ----
  runProgram(id) {
    const program = Programs.getProgram(id);
    if (!program || program.games.length === 0) return;
    state.program = { id, nextGameId: program.games[0].id, played: [] };
    ui.programEdit = false;
    persistAndRender();
  },
  stopProgram() {
    state.program = null;
    persistAndRender();
  },
  chooseProgramGame(gameId) {
    if (!state.program) return;
    state.program.nextGameId = gameId;
    persistAndRender();
  },
  setProgramPrize(programId, gameId, stageId, value) {
    Programs.setPrize(programId, gameId, stageId, value); // no re-render: keep focus
  },
  toggleProgramEdit() {
    ui.programEdit = !ui.programEdit;
    render();
  },
  moveProgramGame(programId, gameId, delta) {
    Programs.moveGame(programId, gameId, delta);
    render();
  },
  removeProgramGame(programId, gameId) {
    const game = Programs.getGame(Programs.getProgram(programId), gameId);
    showConfirm(t("removeGameConfirm", { title: game?.title || "" }), () => {
      const program = Programs.getProgram(programId);
      if (state.program?.id === programId && state.program.nextGameId === gameId) {
        state.program.nextGameId = Programs.gameAfter(program, gameId)?.id ?? null;
      }
      Programs.removeGame(programId, gameId);
      persistAndRender();
    });
  },
  deleteProgram(id) {
    showConfirm(t("deleteProgramConfirm", { name: Programs.getProgram(id)?.name || "" }), () => {
      Programs.deleteProgram(id);
      if (state.program?.id === id) state.program = null;
      persistAndRender();
    });
  },
  restoreSaturday() {
    const exists = Boolean(Programs.getProgram(Programs.SATURDAY_ID));
    const restore = () => {
      Programs.restoreSaturday();
      if (state.program?.id === Programs.SATURDAY_ID) state.program = null;
      persistAndRender();
    };
    exists ? showConfirm(t("restoreSaturdayConfirm"), restore) : restore();
  },
  // Saves the free-play line-up on the setup screen as a new program game.
  saveSetupToProgram(programId, newName, title) {
    const cfg = state.config;
    if (cfg.stages.length === 0) return;
    const { program } = Programs.addGame(programId, newName || t("newProgramName"), {
      title: title.trim() || t("gameN", { n: (Programs.getProgram(programId)?.games.length ?? 0) + 1 }),
      stages: cfg.stages.map((id) => ({ id, label: "", prize: cfg.prizes[id] || "" })),
    });
    ui.savedTo = program.name;
    render();
  },

  startGame() {
    const { program, next } = runningProgram();
    let setup;
    if (next) {
      setup = Programs.gameSetup(next);
    } else {
      const cfg = state.config;
      if (cfg.stages.length === 0) return;
      setup = { stages: cfg.stages, prizes: cfg.prizes, labels: {} };
    }
    Object.assign(ui, { picker: false, editor: null, savedTo: null });
    WakeLock.acquire();
    const game = Game.createGame(Store.nextGameNumber(state), setup.stages, setup.prizes);
    if (next) {
      Object.assign(game, { title: next.title, labels: setup.labels, note: next.note || "" });
      state.program.played = [...new Set([...state.program.played, next.id])];
      state.program.nextGameId = Programs.gameAfter(program, next.id)?.id ?? null;
    }
    state.game = game;
    state.phase = "playing";
    Object.assign(ui, { check: null, winner: false, menuOpen: false });
    persistAndRender();
  },

  // ---- calling ----
  async nextBall() {
    if (state.phase !== "playing" || overlayOpen()) return;
    const n = Game.drawNext(state.game);
    if (n == null) return;
    ui.justDrawn = true;
    persistAndRender();
    ui.justDrawn = false;
  },
  undo() {
    const n = Game.lastCalled(state.game);
    if (!Game.canUndo(state.game)) return;
    showConfirm(t("undoConfirm", { n }), () => {
      Game.undoLast(state.game);
      persistAndRender();
    });
  },

  // ---- claim check ----
  openCheck() {
    ui.check = { marked: [] };
    render();
  },
  toggleCheckNumber(n) {
    const m = ui.check.marked;
    ui.check.marked = m.includes(n) ? m.filter((x) => x !== n) : [...m, n];
    render();
  },
  clearCheck() {
    ui.check.marked = [];
    render();
  },
  rejectClaim() {
    ui.check = null;
    render();
  },
  confirmWin() {
    Game.awardWinner(state.game);
    ui.check = null;
    ui.winner = true;
    persistAndRender();
  },
  setWinnerNote(note) {
    Game.setLastWinnerNote(state.game, note);
    Store.save(state);
  },
  anotherWinner() {
    ui.winner = false;
    ui.check = { marked: [] };
    render();
  },
  continueAfterWin() {
    ui.winner = false;
    Game.advanceStage(state.game);
    if (state.game.status === "complete") {
      finishGame();
      return;
    }
    persistAndRender();
  },

  // ---- menu / end ----
  openMenu() {
    ui.menuOpen = true;
    render();
  },
  closeMenu() {
    ui.menuOpen = false;
    render();
  },
  endGameEarly() {
    showConfirm(t("endGameConfirm", { title: gameTitle(state.game) }), () => {
      ui.menuOpen = false;
      Game.finishGame(state.game);
      finishGame();
    });
  },
  goToSetup() {
    state.phase = "setup";
    persistAndRender();
  },

  // ---- custom pattern sync (GitHub) ----
  connectSync(token) {
    if (!token.trim()) return;
    Github.saveConfig({ token });
    runSync();
  },
  disconnectSync() {
    showConfirm(t("syncDisconnectConfirm"), () => {
      Github.saveConfig({ token: "" });
      ui.sync = { state: "idle", kind: null, status: null, at: null };
      render();
    });
  },
  syncNow() {
    runSync();
  },

  async checkForUpdate() {
    ui.updateMessage = t("checkingForUpdate");
    render();
    const registration = swRegistration || (await navigator.serviceWorker?.getRegistration());
    if (!registration) {
      ui.updateMessage = t("upToDate");
    } else {
      try {
        await registration.update();
        ui.updateMessage = registration.installing || registration.waiting ? t("updatingNotice") : t("upToDate");
      } catch {
        ui.updateMessage = t("updateCheckFailed");
      }
    }
    render();
  },
};

// Syncs custom patterns in the background. Never blocks calling; a
// failure only shows in the sync card on the setup screen.
function runSync() {
  if (!Github.hasConfig(Github.loadConfig())) return;
  ui.sync = { ...ui.sync, state: "syncing" };
  renderIfSafe();
  Sync.requestSync((result) => {
    ui.sync = result.ok
      ? { state: "ok", kind: null, status: null, at: new Date() }
      : { ...ui.sync, state: "error", kind: result.kind, status: result.status ?? null };
    renderIfSafe();
  });
}

// Re-render for background updates, but never while someone is typing (a
// re-render would drop focus from the text field).
function renderIfSafe() {
  const a = document.activeElement;
  if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.tagName === "SELECT")) return;
  render();
}

Patterns.onLocalChange(runSync);

function finishGame() {
  state.session.games.push(Game.summarize(state.game));
  state.phase = "gameOver";
  persistAndRender();
}

function render() {
  document.documentElement.lang = I18n.getLanguage();
  switch (state.phase) {
    case "playing":
      renderCaller(root, state, app, ui);
      break;
    case "gameOver":
      renderGameOver(root, state, app, ui);
      break;
    default:
      renderSetup(root, state, app, ui);
  }
}

// Keyboard / Bluetooth page-turner pedal shortcuts (pedals send Space,
// arrow or Page Down keys).
document.addEventListener("keydown", (e) => {
  if (state.phase !== "playing") return;
  const tag = e.target.tagName;
  if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
  if (overlayOpen()) return;
  const key = e.key;
  if (key === " " || key === "Enter" || key === "ArrowRight" || key === "PageDown" || key === "ArrowDown") {
    e.preventDefault(); // also stops Space "clicking" a focused button twice
    app.nextBall();
  }
});

// Any tap counts as a gesture that lets the wake lock be (re)acquired.
document.addEventListener("pointerdown", () => WakeLock.acquire(), { passive: true });

render();
runSync();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") runSync();
});
window.addEventListener("online", runSync);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./service-worker.js")
      .then((registration) => {
        swRegistration = registration;
        // A new version activates immediately (skipWaiting/clients.claim).
        // Reload to pick it up — but never in the middle of a live game on
        // the TV; defer until the game ends instead.
        // On the very first install there was no previous version, so the
        // initial claim isn't an update and needs no reload.
        const hadController = Boolean(navigator.serviceWorker.controller);
        let reloading = false;
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          if (reloading || !hadController) return;
          if (state.phase === "playing") {
            updatePending = true;
            return;
          }
          reloading = true;
          window.location.reload();
        });
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") registration.update();
        });
      })
      .catch(() => {});
  });
}
