// Setup screen: game type, prizes/patterns for the next game, caller
// settings, session record. For 75-ball it also hosts the pattern library
// picker and the custom pattern editor (overlays driven by app.js's `ui`).

import { el, mount, topBar, patternDiagram, maskDiagram } from "./render.js";
import { t, stageName, getLanguage } from "../i18n.js";
import { GAME_TYPES, TYPE_IDS, LIBRARY, PATTERN_GROUPS, rotations } from "../patterns.js";
import * as Patterns from "../pattern-store.js";
import { nextGameNumber, typeConfig } from "../state.js";
import { settingsPanel } from "./settings-panel.js";
import * as Github from "../github.js";

export function renderSetup(root, state, app, ui) {
  const n = nextGameNumber(state);
  const type = state.config.type;
  const cfg = typeConfig(state);
  const { stages } = cfg;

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
        type === "75" ? patternLineup(cfg, app) : prizeList90(cfg, app),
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
        syncCard(app, ui.sync),
        el("section", { class: "card" }, [
          el("p", { class: "muted small", text: t("keyboardHint") }),
          el("button", { class: "secondary", type: "button", text: t("getLatestVersion"), onclick: () => app.checkForUpdate() }),
          ui.updateMessage && el("p", { class: "muted small", text: ui.updateMessage }),
        ]),
      ]),
    ]),
    type === "75" && ui.picker && !ui.editor && pickerOverlay(stages, app),
    type === "75" && ui.editor && editorOverlay(ui.editor, app),
  ]);
  mount(root, page);
}

const prizeInput = (cfg, stage, app, disabled = false) =>
  el("input", {
    type: "text",
    class: "prize-input",
    placeholder: t("prizePlaceholder"),
    value: cfg.prizes[stage] || "",
    disabled,
    oninput: (e) => app.setPrize(stage, e.target.value),
  });

// 90-ball: fixed One Line → Two Lines → Full House, each can be ticked off.
function prizeList90(cfg, app) {
  return el("section", { class: "card" }, [
    el("h2", { text: t("prizesTitle") }),
    el("p", { class: "muted small", text: t("prizesHint") }),
    ...GAME_TYPES["90"].stages.map((stage) =>
      el("div", { class: "stage-row" }, [
        el("label", { class: "check-row" }, [
          el("input", { type: "checkbox", checked: cfg.stages.includes(stage), onchange: (e) => app.toggleStage(stage, e.target.checked) }),
          el("span", { class: "stage-name", text: stageName(stage) }),
        ]),
        prizeInput(cfg, stage, app, !cfg.stages.includes(stage)),
      ])
    ),
  ]);
}

// 75-ball: an ordered line-up of patterns picked from the library.
function patternLineup(cfg, app) {
  const lang = getLanguage();
  const list = cfg.stages;
  return el("section", { class: "card" }, [
    el("h2", { text: t("patternsTitle") }),
    el("p", { class: "muted small", text: t("patternsHint") }),
    el(
      "ol",
      { class: "lineup" },
      list.map((stage, i) =>
        el("li", { class: "lineup-row" }, [
          el("span", { class: "lineup-num", text: i + 1 }),
          patternDiagram(stage, "pd-row"),
          el("span", { class: "stage-name" }, [
            stageName(stage),
            Patterns.patternHint(stage, lang) && el("small", { class: "muted block", text: Patterns.patternHint(stage, lang) }),
          ]),
          prizeInput(cfg, stage, app),
          el("div", { class: "lineup-actions" }, [
            el("button", { class: "secondary icon-btn", type: "button", disabled: i === 0, "aria-label": t("moveUp"), onclick: () => app.moveStage(stage, -1) }, "▲"),
            el("button", { class: "secondary icon-btn", type: "button", disabled: i === list.length - 1, "aria-label": t("moveDown"), onclick: () => app.moveStage(stage, 1) }, "▼"),
            el("button", { class: "secondary icon-btn", type: "button", "aria-label": t("remove"), onclick: () => app.toggleStage(stage, false) }, "✕"),
          ]),
        ])
      )
    ),
    el("button", { class: "primary", type: "button", text: t("addPattern"), onclick: () => app.openPicker() }),
  ]);
}

function pickerOverlay(selected, app) {
  const chosen = new Set(selected);
  const tile = (id, extra = null) =>
    el("div", { class: `pattern-tile${chosen.has(id) ? " chosen" : ""}` }, [
      el("button", { class: "tile-main", type: "button", "aria-pressed": String(chosen.has(id)), onclick: () => app.toggleStage(id, !chosen.has(id)) }, [
        patternDiagram(id, "pd-tile"),
        el("span", { class: "tile-name", text: stageName(id) }),
        chosen.has(id) && el("span", { class: "tile-check", text: "✓" }),
      ]),
      extra,
    ]);

  const groups = PATTERN_GROUPS.map((g) =>
    el("section", { class: "picker-group" }, [
      el("h3", { text: t(`group_${g}`) }),
      el("div", { class: "tile-grid" }, LIBRARY.filter((p) => p.group === g).map((p) => tile(p.id))),
    ])
  );

  const customs = Patterns.listCustom();
  groups.unshift(
    el("section", { class: "picker-group" }, [
      el("h3", { text: t("group_custom") }),
      el("div", { class: "tile-grid" }, [
        ...customs.map((p) => tile(p.id, el("button", { class: "tile-edit", type: "button", text: `✎ ${t("editPattern")}`, onclick: () => app.openEditor(p.id) }))),
        el("button", { class: "pattern-tile new-tile", type: "button", onclick: () => app.openEditor() }, [el("span", { class: "new-plus", text: "+" }), el("span", { class: "tile-name", text: t("newPattern") })]),
      ]),
    ])
  );

  return el("div", { class: "modal-overlay" }, [
    el("div", { class: "modal-dialog wide picker" }, [
      el("div", { class: "menu-head" }, [
        el("div", {}, [el("h2", { class: "modal-title", text: t("pickerTitle") }), el("p", { class: "muted small", text: t("pickerHint") })]),
        el("button", { class: "primary", type: "button", text: t("done"), onclick: () => app.closePicker() }),
      ]),
      ...groups,
    ]),
  ]);
}

function editorOverlay(ed, app) {
  const grid = el(
    "div",
    { class: "editor-grid" },
    ed.cells.flatMap((row, r) =>
      row.map((on, c) => {
        const free = r === 2 && c === 2;
        return el("button", {
          class: `editor-cell${on ? " on" : ""}${free ? " free" : ""}`,
          type: "button",
          disabled: free,
          text: free ? "★" : "",
          onclick: () => app.toggleEditorCell(r, c),
        });
      })
    )
  );
  const preview = ed.crazy ? rotations(ed.cells) : [ed.cells];
  return el("div", { class: "modal-overlay" }, [
    el("div", { class: "modal-dialog editor" }, [
      el("h2", { class: "modal-title", text: ed.id ? t("editorTitleEdit") : t("editorTitleNew") }),
      el("p", { class: "muted small", text: t("editorHint") }),
      el("div", { class: "editor-body" }, [
        el("div", { class: "editor-grid-wrap" }, [el("div", { class: "editor-letters" }, "BINGO".split("").map((L) => el("span", { class: `let-${L}`, text: L }))), grid]),
        el("div", { class: "editor-side" }, [
          el("input", { type: "text", class: "editor-name", placeholder: t("patternNamePlaceholder"), value: ed.name, oninput: (e) => app.setEditorName(e.target.value) }),
          el("label", { class: "check-row" }, [
            el("input", { type: "checkbox", checked: ed.crazy, onchange: (e) => app.setEditorCrazy(e.target.checked) }),
            el("span", { text: t("crazyOption") }),
          ]),
          maskDiagram(preview, "pd-preview"),
          el("button", { class: "secondary", type: "button", text: t("invert"), onclick: () => app.invertEditor() }),
          ed.error && el("p", { class: "warn", text: ed.error }),
        ]),
      ]),
      el("div", { class: "row-actions" }, [
        ed.id && el("button", { class: "danger", type: "button", text: t("deletePattern"), onclick: () => app.deleteCustomPattern(ed.id) }),
        el("button", { class: "secondary", type: "button", text: t("cancel"), onclick: () => app.cancelEditor() }),
        el("button", { class: "primary", type: "button", text: t("save"), onclick: () => app.saveEditor() }),
      ]),
    ]),
  ]);
}

// Custom-pattern sync: token entry when not connected, status + actions
// when connected.
function syncCard(app, sync) {
  const repo = `${Github.OWNER}/${Github.REPO}`;
  const connected = Github.hasConfig(Github.loadConfig());
  if (!connected) {
    const input = el("input", { type: "password", class: "token-input", placeholder: t("syncTokenLabel"), autocomplete: "off", autocapitalize: "off", spellcheck: "false" });
    return el("section", { class: "card" }, [
      el("h2", { text: t("syncTitle") }),
      el("p", { class: "muted small", text: t("syncIntro", { repo }) }),
      el("p", { class: "muted small", text: t("syncTokenHelp", { repo }) }),
      el("div", { class: "token-row" }, [input, el("button", { class: "primary", type: "button", text: t("syncConnect"), onclick: () => app.connectSync(input.value) })]),
    ]);
  }
  let status;
  if (sync.state === "syncing") status = el("p", { class: "sync-status", text: t("syncing") });
  else if (sync.state === "error") status = el("p", { class: "sync-status warn", text: t(`syncErr_${sync.kind}`, { repo, status: sync.status ?? "?" }) });
  else if (sync.at) {
    const time = sync.at.toLocaleTimeString(getLanguage() === "es" ? "es-ES" : "en-GB", { hour: "2-digit", minute: "2-digit" });
    status = el("p", { class: "sync-status ok", text: `✓ ${t("syncedAt", { time })}` });
  }
  return el("section", { class: "card" }, [
    el("h2", { text: t("syncTitle") }),
    el("p", { class: "muted small", text: t("syncConnected", { repo }) }),
    status,
    el("div", { class: "row-actions start" }, [
      el("button", { class: "secondary", type: "button", disabled: sync.state === "syncing", text: t("syncNow"), onclick: () => app.syncNow() }),
      el("button", { class: "secondary", type: "button", text: t("syncDisconnect"), onclick: () => app.disconnectSync() }),
    ]),
  ]);
}

export function winnersText(g) {
  if (g.winners.length === 0) return el("span", { class: "muted", text: ` — ${t("noWinner")}` });
  return el(
    "span",
    {},
    g.winners.map((w) => ` · ${stageName(w.stage)}: ${w.note ? `${w.note}, ` : ""}${t("winnerLine", { count: w.ballCount, n: w.number })}`)
  );
}
