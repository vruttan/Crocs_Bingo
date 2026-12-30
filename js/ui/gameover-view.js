// End-of-game summary: winners per prize and the final board.

import { el, mount, topBar, boardGrid } from "./render.js";
import { t, stageLabel, gameTitle } from "../i18n.js";
import * as Game from "../game.js";
import { nextGameNumber } from "../state.js";

export function renderGameOver(root, state, app) {
  const g = state.game;
  const calledSet = new Set(Game.calledNumbers(g));
  const n = nextGameNumber(state);
  const { program, next } = app.runningProgram();
  // While running a program, the big button starts its next game.
  const startText = program ? (next ? t("startProgramGame", { title: next.title }) : null) : t("startGame", { n });

  const rows = g.stages.map((stage) => {
    const ws = Game.winnersFor(g, stage);
    return el("div", { class: "result-row" }, [
      el("div", { class: "result-stage" }, [stageLabel(stage, g), g.prizes[stage] && el("small", { class: "muted", text: ` — ${g.prizes[stage]}` })]),
      el(
        "div",
        { class: "result-winners" },
        ws.length === 0
          ? [el("span", { class: "muted", text: t("noWinner") })]
          : ws.map((w) => el("div", {}, [w.note && el("strong", { text: `${w.note} · ` }), t("winnerLine", { count: w.ballCount, n: w.number })]))
      ),
    ]);
  });

  const page = el("div", { class: "page" }, [
    topBar(app, [el("span", { class: "pill", text: t("gameOverTitle", { title: gameTitle(g) }) })]),
    el("main", { class: "gameover" }, [
      el("section", { class: "card" }, [
        el("h1", { text: t("gameOverTitle", { title: gameTitle(g) }) }),
        el("p", { class: "muted", text: t("ballsCalled", { n: g.drawnCount }) }),
        ...rows,
        el("div", { class: "row-actions" }, [
          el("button", { class: "secondary", type: "button", text: program ? t("backToProgram") : t("changeSettings"), onclick: () => app.goToSetup() }),
          startText
            ? el("button", { class: "primary huge", type: "button", text: startText, onclick: () => app.startGame() })
            : el("p", { class: "muted", text: t("programComplete", { name: program.name }) }),
        ]),
      ]),
      boardGrid("board mini", (num) => el("div", { class: `cell${calledSet.has(num) ? " called" : ""}`, text: num })),
    ]),
  ]);
  mount(root, page);
}
