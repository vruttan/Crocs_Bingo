// End-of-game summary: winners per prize and the final board.

import { el, mount, topBar, boardNumbers } from "./render.js";
import { t, stageName } from "../i18n.js";
import * as Game from "../game.js";
import { nextGameNumber } from "../state.js";

export function renderGameOver(root, state, app) {
  const g = state.game;
  const calledSet = new Set(Game.calledNumbers(g));
  const n = nextGameNumber(state);

  const rows = g.stages.map((stage) => {
    const ws = Game.winnersFor(g, stage);
    return el("div", { class: "result-row" }, [
      el("div", { class: "result-stage" }, [stageName(stage), g.prizes[stage] && el("small", { class: "muted", text: ` — ${g.prizes[stage]}` })]),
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
    topBar(app, [el("span", { class: "pill", text: t("gameOverTitle", { n: g.number }) })]),
    el("main", { class: "gameover" }, [
      el("section", { class: "card" }, [
        el("h1", { text: t("gameOverTitle", { n: g.number }) }),
        el("p", { class: "muted", text: t("ballsCalled", { n: g.drawnCount }) }),
        ...rows,
        el("div", { class: "row-actions" }, [
          el("button", { class: "secondary", type: "button", text: t("changeSettings"), onclick: () => app.goToSetup() }),
          el("button", { class: "primary huge", type: "button", text: t("startGame", { n }), onclick: () => app.startGame() }),
        ]),
      ]),
      el(
        "section",
        { class: "board mini" },
        boardNumbers()
          .flat()
          .map((num) => el("div", { class: `cell${calledSet.has(num) ? " called" : ""}`, text: num }))
      ),
    ]),
  ]);
  mount(root, page);
}
