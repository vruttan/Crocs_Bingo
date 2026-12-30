// Setup screen. Two modes:
// - running a saved program (programs.js): the program's next game, ready to
//   start, and the whole schedule to pick from;
// - free play: the saved programs, the patterns and prizes for the next
//   game (with the pattern library picker and custom pattern editor
//   overlays, driven by app.js's `ui`), and saving that line-up into a
//   program.
// Plus, in both, tonight's record, then pattern sync and app updates at the
// bottom. One centred column, read top to bottom.

import { el, mount, topBar, patternDiagram, maskDiagram } from "./render.js";
import { t, stageName, stageLabel, gameTitle, getLanguage } from "../i18n.js";
import { LIBRARY, PATTERN_GROUPS, rotations } from "../patterns.js";
import * as Patterns from "../pattern-store.js";
import { nextGameNumber } from "../state.js";
import * as Github from "../github.js";
import * as Programs from "../programs.js";

export function renderSetup(root, state, app, ui) {
  const n = nextGameNumber(state);
  const cfg = state.config;
  const { stages } = cfg;

  const games = state.session.games;
  const { program, next } = app.runningProgram();

  const freePlay = [
        el("section", { class: "card hero-card" }, [
          el("img", { class: "hero-logo", src: "Images/logo.jpeg", alt: "" }),
          el("h1", { text: t("nextUp", { n }) }),
          el("button", {
            class: "primary huge",
            type: "button",
            disabled: stages.length === 0,
            text: t("startGame", { n }),
            onclick: () => app.startGame(),
          }),
          stages.length === 0 && el("p", { class: "warn", text: t("atLeastOneStage") }),
        ]),
        programsCard(app),
        patternLineup(cfg, app),
        saveToProgramCard(stages.length > 0, app, ui),
  ];

  const page = el("div", { class: "page" }, [
    topBar(app, [el("span", { class: "pill", text: program ? program.name : t("setupTitle") })]),
    el("main", { class: "setup" }, [
      el("div", { class: "setup-col" }, [
        ...(program ? programRunCards(state, program, next, app, ui) : freePlay),
        el("section", { class: "card" }, [
          el("h2", { text: t("sessionTitle") }),
          games.length === 0
            ? el("p", { class: "muted", text: t("sessionEmpty") })
            : el(
                "ul",
                { class: "session-list" },
                games.map((g) => el("li", {}, [el("strong", { text: t("sessionGameLine", { title: gameTitle(g), balls: g.calls.length }) }), winnersText(g)]))
              ),
          games.length > 0 && el("button", { class: "secondary", type: "button", text: t("newSession"), onclick: () => app.newSession() }),
        ]),
        syncCard(app, ui.sync),
        el("section", { class: "card" }, [
          el("p", { class: "muted small", text: t("keyboardHint") }),
          el("button", { class: "secondary", type: "button", text: t("getLatestVersion"), onclick: () => app.checkForUpdate() }),
          ui.updateMessage && el("p", { class: "muted small", text: ui.updateMessage }),
        ]),
      ]),
    ]),
    !program && ui.picker && !ui.editor && pickerOverlay(stages, app),
    !program && ui.editor && editorOverlay(ui.editor, app),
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

// The ordered line-up of patterns picked from the library.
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
    g.winners.map((w) => ` · ${stageLabel(w.stage, g)}: ${w.note ? `${w.note}, ` : ""}${t("winnerLine", { count: w.ballCount, n: w.number })}`)
  );
}

// ---- saved programs ----

const stageSummary = (game) => game.stages.map((st) => st.label || stageName(st.id)).join(" · ");

// Running a program: the next game ready to start (prizes editable), then
// the whole schedule — tap any game to play it next.
function programRunCards(state, program, next, app, ui) {
  const played = new Set(state.program.played);
  const nextCard = next
    ? el("section", { class: "card hero-card" }, [
        el("img", { class: "hero-logo", src: "Images/logo.jpeg", alt: "" }),
        el("p", { class: "muted", text: t("nextUpLabel") }),
        el("h1", { text: next.title }),
        next.note && el("p", { class: "program-note", text: next.note }),
        el(
          "ol",
          { class: "lineup" },
          next.stages.map((st) =>
            el("li", { class: "lineup-row program-stage" }, [
              patternDiagram(st.id, "pd-row") || el("span", {}),
              el("span", { class: "stage-name" }, [
                st.label || stageName(st.id),
                Patterns.patternHint(st.id, getLanguage()) && el("small", { class: "muted block", text: Patterns.patternHint(st.id, getLanguage()) }),
              ]),
              el("input", {
                type: "text",
                class: "prize-input",
                placeholder: t("prizePlaceholder"),
                value: st.prize || "",
                oninput: (e) => app.setProgramPrize(program.id, next.id, st.id, e.target.value),
              }),
            ])
          )
        ),
        el("button", { class: "primary huge", type: "button", text: t("startProgramGame", { title: next.title }), onclick: () => app.startGame() }),
      ])
    : el("section", { class: "card hero-card" }, [
        el("img", { class: "hero-logo", src: "Images/logo.jpeg", alt: "" }),
        el("h1", { text: t("programComplete", { name: program.name }) }),
        el("p", { class: "muted", text: t("programCompleteHint") }),
      ]);

  const rows = [];
  program.games.forEach((game, i) => {
    if (game.breakBefore) rows.push(el("li", { class: "program-break", text: game.breakBefore }));
    const isNext = next && game.id === next.id;
    const status = isNext ? "▶" : played.has(game.id) ? "✓" : "";
    rows.push(
      el("li", { class: `program-game${isNext ? " next" : ""}${played.has(game.id) ? " played" : ""}` }, [
        el("span", { class: "program-status", text: status }),
        el("span", { class: "program-game-name" }, [el("strong", { text: game.title }), el("small", { class: "muted block", text: stageSummary(game) })]),
        ui.programEdit
          ? el("div", { class: "lineup-actions" }, [
              el("button", { class: "secondary icon-btn", type: "button", disabled: i === 0, "aria-label": t("moveUp"), onclick: () => app.moveProgramGame(program.id, game.id, -1) }, "▲"),
              el("button", { class: "secondary icon-btn", type: "button", disabled: i === program.games.length - 1, "aria-label": t("moveDown"), onclick: () => app.moveProgramGame(program.id, game.id, 1) }, "▼"),
              el("button", { class: "secondary icon-btn", type: "button", "aria-label": t("remove"), onclick: () => app.removeProgramGame(program.id, game.id) }, "✕"),
            ])
          : !isNext && el("button", { class: "secondary", type: "button", text: t("playNext"), onclick: () => app.chooseProgramGame(game.id) }),
      ])
    );
  });

  return [
    nextCard,
    el("section", { class: "card" }, [
      el("h2", { text: program.name }),
      el("p", { class: "muted small", text: t("programScheduleHint") }),
      el("ol", { class: "program-list" }, rows),
      el("div", { class: "row-actions start" }, [
        el("button", { class: "secondary", type: "button", text: ui.programEdit ? t("done") : t("editProgram"), onclick: () => app.toggleProgramEdit() }),
        el("button", { class: "secondary", type: "button", text: t("stopProgram"), onclick: () => app.stopProgram() }),
      ]),
    ]),
  ];
}

// Free play: the saved programs, ready to run.
function programsCard(app) {
  const list = Programs.listPrograms();
  return el("section", { class: "card" }, [
    el("h2", { text: t("programsTitle") }),
    el("p", { class: "muted small", text: t("programsHint") }),
    list.length === 0
      ? el("p", { class: "muted", text: t("noPrograms") })
      : el(
          "ul",
          { class: "program-list" },
          list.map((p) =>
            el("li", { class: "program-game" }, [
              el("span", { class: "program-game-name" }, [el("strong", { text: p.name }), el("small", { class: "muted block", text: t("programGameCount", { n: p.games.length }) })]),
              el("div", { class: "lineup-actions" }, [
                el("button", { class: "primary", type: "button", disabled: p.games.length === 0, text: t("runProgram"), onclick: () => app.runProgram(p.id) }),
                el("button", { class: "secondary icon-btn", type: "button", "aria-label": t("deleteProgram"), onclick: () => app.deleteProgram(p.id) }, "✕"),
              ]),
            ])
          )
        ),
    el("button", { class: "secondary", type: "button", text: t("restoreSaturday"), onclick: () => app.restoreSaturday() }),
  ]);
}

// Free play: save the line-up above as a game in a program (new or existing).
function saveToProgramCard(canSave, app, ui) {
  const list = Programs.listPrograms();
  const NEW = "";
  const newName = el("input", { type: "text", class: "prize-input", placeholder: t("newProgramNamePlaceholder"), hidden: list.length > 0 });
  const select = el(
    "select",
    { onchange: (e) => (newName.hidden = e.target.value !== NEW) },
    [...list.map((p) => el("option", { value: p.id, text: p.name })), el("option", { value: NEW, text: t("newProgramOption") })]
  );
  const title = el("input", { type: "text", class: "prize-input", placeholder: t("gameTitlePlaceholder") });
  return el("section", { class: "card" }, [
    el("h2", { text: t("saveToProgramTitle") }),
    el("p", { class: "muted small", text: t("saveToProgramHint") }),
    el("div", { class: "save-program" }, [select, newName, title]),
    el("button", { class: "primary", type: "button", disabled: !canSave, text: t("saveToProgram"), onclick: () => app.saveSetupToProgram(select.value, newName.value, title.value) }),
    ui.savedTo && el("p", { class: "sync-status ok", text: `✓ ${t("savedToProgram", { name: ui.savedTo })}` }),
  ]);
}
