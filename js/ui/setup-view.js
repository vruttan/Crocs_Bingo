// Setup screen: prizes for the next game, caller settings, session record.

import { el, mount, topBar, patternDiagram } from "./render.js";
import { t, stageName } from "../i18n.js";
import { GAME_TYPES, TYPE_IDS } from "../patterns.js";
import { nextGameNumber, typeConfig } from "../state.js";
import { settingsPanel } from "./settings-panel.js";

export function renderSetup(root, state, app, ui) {
  const n = nextGameNumber(state);
  const type = state.config.type;
  const { stages, prizes } = typeConfig(state);

  const typePicker = el(
    "div",
    { class: "type-picker", role: "group", "aria-label": t("gameType") },
    TYPE_IDS.map((id) =>
      el(
        "button",
        { class: `type-btn${id === type ? " active" : ""}`, type: "button", "aria-pressed": String(id === type), onclick: () => app.setGameType(id) },
        [el("span", { class: "type-name", text: t(`type_${id}`) }), el("span", { class: "type-hint", text: t(`typeHint_${id}`) })]
      )
    )
  );

  const stageRows = GAME_TYPES[type].stages.map((stage) =>
    el("div", { class: "stage-row" }, [
      el("label", { class: "check-row" }, [
        el("input", { type: "checkbox", checked: stages.includes(stage), onchange: (e) => app.toggleStage(stage, e.target.checked) }),
        patternDiagram(stage, "pd-tiny"),
        el("span", { class: "stage-name" }, [stageName(stage), stage === "anyLine" && el("small", { class: "muted block", text: t("anyLineHint") })]),
      ]),
      el("input", {
        type: "text",
        class: "prize-input",
        placeholder: t("prizePlaceholder"),
        value: prizes[stage] || "",
        disabled: !stages.includes(stage),
        oninput: (e) => app.setPrize(stage, e.target.value),
      }),
    ])
  );

  const games = state.session.games;

  const page = el("div", { class: "page" }, [
    topBar(app, [el("span", { class: "pill", text: t("setupTitle") })]),
    el("main", { class: "setup" }, [
      el("div", { class: "setup-col" }, [
        el("section", { class: "card hero-card" }, [
          el("img", { class: "hero-logo", src: "Images/logo.jpeg", alt: "" }),
          el("h1", { text: t("nextUp", { n }) }),
          typePicker,
          el("button", {
            class: "primary huge",
            type: "button",
            disabled: stages.length === 0,
            text: t("startGame", { n }),
            onclick: () => app.startGame(),
          }),
          stages.length === 0 && el("p", { class: "warn", text: t("atLeastOneStage") }),
        ]),
        el("section", { class: "card" }, [
          el("h2", { text: t("prizesTitle") }),
          el("p", { class: "muted small", text: t("prizesHint") }),
          ...stageRows,
        ]),
        el("section", { class: "card" }, [
          el("h2", { text: t("sessionTitle") }),
          games.length === 0
            ? el("p", { class: "muted", text: t("sessionEmpty") })
            : el(
                "ul",
                { class: "session-list" },
                games.map((g) => el("li", {}, [el("strong", { text: t("sessionGameLine", { n: g.number, type: t(`type_${g.type || "90"}`), balls: g.calls.length }) }), winnersText(g)]))
              ),
          games.length > 0 && el("button", { class: "secondary", type: "button", text: t("newSession"), onclick: () => app.newSession() }),
        ]),
      ]),
      el("div", { class: "setup-col" }, [
        settingsPanel(app),
        el("section", { class: "card" }, [
          el("p", { class: "muted small", text: t("keyboardHint") }),
          el("button", { class: "secondary", type: "button", text: t("getLatestVersion"), onclick: () => app.checkForUpdate() }),
          ui.updateMessage && el("p", { class: "muted small", text: ui.updateMessage }),
        ]),
      ]),
    ]),
  ]);
  mount(root, page);
}

export function winnersText(g) {
  if (g.winners.length === 0) return el("span", { class: "muted", text: ` — ${t("noWinner")}` });
  return el(
    "span",
    {},
    g.winners.map((w) => ` · ${stageName(w.stage)}: ${w.note ? `${w.note}, ` : ""}${t("winnerLine", { count: w.ballCount, n: w.number })}`)
  );
}
