// The live calling screen — this is what the TV shows. Landscape layout:
// giant current ball + recent balls on the left, the 90-number flashboard on
// the right, a slim control bar along the bottom. Overlays (claim check,
// winner, menu) are drawn on top from the transient `ui` state in app.js.

import { el, mount, topBar, boardGrid, patternDiagram } from "./render.js";
import { t, stageName, getLanguage } from "../i18n.js";
import * as Game from "../game.js";
import * as Settings from "../settings.js";
import { displayNickname } from "../calls.js";
import { letterFor } from "../patterns.js";
import { patternHint } from "../pattern-store.js";
import { settingsPanel } from "./settings-panel.js";

// Ball ring colour: per decade for 90-ball, per B-I-N-G-O letter for 75-ball.
const ringClass = (n, type) => (type === "75" ? `let-${letterFor(n)}` : `dec-${Math.min(8, Math.floor((n - 1) / 10))}`);

export function ball(n, type, cls = "") {
  return el("div", { class: `ball ${ringClass(n, type)} ${cls}` }, [
    type === "75" && el("span", { class: "ball-letter", text: letterFor(n) }),
    el("span", { class: "ball-num", text: n }),
  ]);
}

export function renderCaller(root, state, app, ui) {
  const g = state.game;
  const called = Game.calledNumbers(g);
  const calledSet = new Set(called);
  const last = Game.lastCalled(g);
  const stage = Game.currentStage(g);
  const s = Settings.get();
  const nickname = last != null ? displayNickname(last, getLanguage(), s.nicknames, g.type) : null;

  // Stage progress pills: done / current / upcoming.
  const stagePills = g.stages.map((st, i) =>
    el("span", {
      class: `stage-pill ${i < g.stageIndex ? "done" : i === g.stageIndex ? "current" : ""}`,
      text: stageName(st),
    })
  );

  const middle = [
    el("span", { class: "pill game-pill", text: `${t("gameN", { n: g.number })} · ${t(`type_${g.type}`)}` }),
    el("div", { class: "stage-pills" }, stagePills),
    el("span", { class: "pill count-pill", text: t("ballCount", { n: g.drawnCount, total: g.total }) }),
  ];

  const prize = stage && g.prizes[stage];

  const left = el("section", { class: "call-panel" }, [
    el("div", { class: "playing-for-wrap" }, [
      stage && patternDiagram(stage, "pd-live"),
      el("div", { class: "playing-for" }, [
        el("span", { class: "playing-for-label", text: t("playingFor") }),
        el("span", { class: "playing-for-stage", text: stage ? stageName(stage) : "—" }),
        stage && patternHint(stage, getLanguage()) && el("span", { class: "playing-for-prize", text: patternHint(stage, getLanguage()) }),
        prize && el("span", { class: "playing-for-prize", text: t("prizeLabel", { prize }) }),
      ]),
    ]),
    el("div", { class: "current-wrap" }, [
      last != null
        ? ball(last, g.type, `current${ui.justDrawn ? " pop" : ""}`)
        : el("div", { class: "ball current empty" }, [el("span", { class: "ball-num", text: "?" })]),
    ]),
    el("div", { class: "nickname", text: last == null ? t("tapToBegin") : nickname || "\u00a0" }),
    el("div", { class: "recent" }, [
      el("span", { class: "recent-label", text: t("previous") }),
      el(
        "div",
        { class: "recent-balls" },
        called
          .slice(-6, -1)
          .reverse()
          .map((n) => ball(n, g.type, "small"))
      ),
    ]),
  ]);

  const board = boardGrid(g.type, "board", (n) =>
    el("div", {
      class: `cell${calledSet.has(n) ? " called" : ""}${n === last ? " last" : ""}`,
      text: n,
    })
  );

  const canDraw = Game.canDraw(g);
  const controls = el("footer", { class: "controls" }, [
    el("button", { class: "ctrl", type: "button", disabled: !Game.canUndo(g), onclick: () => app.undo() }, [el("span", { class: "ico", text: "↶" }), t("undo")]),
    el("button", { class: "ctrl", type: "button", disabled: last == null, onclick: () => app.repeatCall() }, [el("span", { class: "ico", text: "🔊" }), t("repeat")]),
    el("div", { class: "auto-group" }, [
      el("button", { class: "ctrl small-ctrl", type: "button", onclick: () => app.changeAutoInterval(-1), "aria-label": "Faster" }, "−"),
      el(
        "button",
        { class: `ctrl auto-btn${ui.autoRunning ? " running" : ""}`, type: "button", disabled: !canDraw, onclick: () => app.toggleAuto() },
        [el("span", { class: "ico", text: ui.autoRunning ? "⏸" : "▶" }), `${ui.autoRunning ? t("pause") : t("auto")} · ${t("seconds", { n: s.autoInterval })}`]
      ),
      el("button", { class: "ctrl small-ctrl", type: "button", onclick: () => app.changeAutoInterval(1), "aria-label": "Slower" }, "+"),
    ]),
    el("button", { class: "ctrl next-btn", type: "button", disabled: !canDraw, onclick: () => app.nextBall() }, canDraw ? t("nextBall") : t("allCalled", { total: g.total })),
    el("button", { class: "ctrl claim-btn", type: "button", disabled: last == null, onclick: () => app.openCheck() }, [el("span", { class: "ico", text: "✋" }), t("checkClaim")]),
    el("button", { class: "ctrl", type: "button", onclick: () => app.openMenu() }, [el("span", { class: "ico", text: "☰" }), t("menu")]),
  ]);

  const page = el("div", { class: "caller" }, [
    topBar(app, middle),
    el("main", { class: "stage" }, [left, board]),
    controls,
    ui.check && checkOverlay(g, app, ui.check),
    ui.winner && winnerOverlay(g, app),
    ui.menuOpen && menuOverlay(g, app),
  ]);
  mount(root, page);
}

function checkOverlay(g, app, check) {
  const marked = new Set(check.marked);
  const result = Game.checkClaim(g, check.marked);
  const last = Game.lastCalled(g);
  const calledSet = new Set(Game.calledNumbers(g));

  const grid = boardGrid(g.type, "check-grid", (n) => {
    let cls = "check-cell";
    if (marked.has(n)) cls += calledSet.has(n) ? " ok" : " bad";
    return el("button", { class: cls, type: "button", text: n, onclick: () => app.toggleCheckNumber(n) });
  });

  const status = [];
  if (check.marked.length > 0) {
    status.push(el("span", { class: "chip", text: t("checkSummary", { marked: check.marked.length }) }));
    status.push(
      result.notCalled.length === 0
        ? el("span", { class: "chip ok", text: t("checkAllGood", { n: result.called.length }) })
        : el("span", { class: "chip bad", text: t("checkProblem", { n: result.notCalled.length }) })
    );
    status.push(
      el("span", {
        class: `chip ${result.includesLast ? "ok" : "warn"}`,
        text: result.includesLast ? t("checkLastIncluded", { n: last }) : t("checkLastMissing", { n: last }),
      })
    );
  }

  return el("div", { class: "modal-overlay" }, [
    el("div", { class: "modal-dialog wide" }, [
      el("div", { class: "check-head" }, [
        patternDiagram(Game.currentStage(g), "pd-small"),
        el("h2", { class: "modal-title", text: t("checkTitle", { stage: stageName(Game.currentStage(g)) }) }),
      ]),
      el("p", { class: "muted", text: t("checkInstruction") }),
      grid,
      el("div", { class: "check-status" }, status),
      el("div", { class: "row-actions" }, [
        el("button", { class: "secondary", type: "button", text: t("clear"), disabled: check.marked.length === 0, onclick: () => app.clearCheck() }),
        el("button", { class: "danger", type: "button", text: t("invalidClaim"), onclick: () => app.rejectClaim() }),
        el("button", { class: "primary", type: "button", text: t("validClaim"), onclick: () => app.confirmWin() }),
      ]),
    ]),
  ]);
}

function winnerOverlay(g, app) {
  const stage = Game.currentStage(g);
  const w = g.winners[g.winners.length - 1];
  const count = Game.winnersFor(g, stage).length;
  const next = Game.nextStage(g);
  return el("div", { class: "modal-overlay" }, [
    el("div", { class: "modal-dialog winner" }, [
      el("div", { class: "winner-art" }, [el("img", { class: "winner-logo", src: "Images/logo.jpeg", alt: "" }), patternDiagram(stage, "pd-winner")]),
      el("h1", { class: "winner-title", text: t("winnerTitle", { stage: stageName(stage) }) }),
      el("p", { class: "winner-detail", text: t("winnerDetail", { count: w.ballCount, n: w.number }) }),
      g.prizes[stage] && el("p", { class: "winner-prize", text: t("prizeLabel", { prize: g.prizes[stage] }) }),
      count > 1 && el("p", { class: "muted", text: t("winnerCount", { n: count }) }),
      el("input", {
        type: "text",
        class: "winner-note",
        placeholder: t("winnerNotePlaceholder"),
        value: w.note || "",
        oninput: (e) => app.setWinnerNote(e.target.value),
      }),
      el("div", { class: "row-actions" }, [
        el("button", { class: "secondary", type: "button", text: t("anotherWinner"), onclick: () => app.anotherWinner() }),
        el("button", {
          class: "primary",
          type: "button",
          text: next ? t("continueTo", { stage: stageName(next) }) : t("finishGame"),
          onclick: () => app.continueAfterWin(),
        }),
      ]),
    ]),
  ]);
}

function menuOverlay(g, app) {
  return el("div", { class: "modal-overlay" }, [
    el("div", { class: "modal-dialog wide menu" }, [
      el("div", { class: "menu-head" }, [
        el("h2", { class: "modal-title", text: t("settingsTitle") }),
        el("button", { class: "primary", type: "button", text: t("backToGame"), onclick: () => app.closeMenu() }),
      ]),
      settingsPanel(app),
      el("div", { class: "row-actions" }, [el("button", { class: "danger", type: "button", text: t("endGame"), onclick: () => app.endGameEarly() })]),
    ]),
  ]);
}
