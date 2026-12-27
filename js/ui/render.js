// Small, framework-free DOM helpers shared by every screen (same helpers as
// the Darts app).

import { t, getLanguage } from "../i18n.js";
import { PATTERN_MASKS, BINGO_LETTERS } from "../patterns.js";

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (typeof value === "boolean") {
      if (value) node.setAttribute(key, "");
    } else {
      node.setAttribute(key, value);
    }
  }
  for (const child of [].concat(children)) {
    if (child == null || child === false) continue;
    node.appendChild(typeof child === "string" || typeof child === "number" ? document.createTextNode(child) : child);
  }
  return node;
}

export function mount(root, node) {
  root.replaceChildren(node);
}

// In-app replacement for window.confirm() (native dialogs can be silently
// blocked after repeated use, and look out of place on the TV).
export function showConfirm(message, onConfirm) {
  const overlay = el("div", { class: "modal-overlay" }, [
    el("div", { class: "modal-dialog small" }, [
      el("p", { class: "modal-message", text: message }),
      el("div", { class: "row-actions" }, [
        el("button", { class: "secondary", text: t("cancel"), onclick: () => overlay.remove() }),
        el("button", {
          class: "primary",
          text: t("confirm"),
          onclick: () => {
            overlay.remove();
            onConfirm();
          },
        }),
      ]),
    ]),
  ]);
  document.body.appendChild(overlay);
}

// Logo + title + optional middle content + EN/ES toggle.
export function topBar(app, middle = []) {
  const lang = getLanguage();
  const langBtn = (code) =>
    el("button", {
      class: `lang-btn${lang === code ? " active" : ""}`,
      type: "button",
      "aria-pressed": String(lang === code),
      text: code.toUpperCase(),
      onclick: () => app.setLanguage(code),
    });
  return el("header", { class: "top-bar" }, [
    el("img", { class: "top-logo", src: "Images/logo.jpeg", alt: "Crocodiles" }),
    el("div", { class: "top-title", text: t("appTitle") }),
    el("div", { class: "top-middle" }, middle),
    el("div", { class: "lang-toggle", role: "group", "aria-label": "Language" }, [langBtn("en"), langBtn("es")]),
  ]);
}

// Flashboard layout. 90-ball: the traditional 9 rows × 10 columns.
// 75-ball: one row per B-I-N-G-O letter, 15 numbers each, with the letter
// as a row label.
export function boardRows(type) {
  const rows = [];
  if (type === "75") {
    for (let r = 0; r < 5; r++) {
      const numbers = [];
      for (let c = 1; c <= 15; c++) numbers.push(r * 15 + c);
      rows.push({ label: BINGO_LETTERS[r], numbers });
    }
  } else {
    for (let r = 0; r < 9; r++) {
      const numbers = [];
      for (let c = 1; c <= 10; c++) numbers.push(r * 10 + c);
      rows.push({ label: null, numbers });
    }
  }
  return rows;
}

// Builds a flashboard-shaped grid. `cell(n)` returns the element for a
// number; letter labels are added for 75-ball.
export function boardGrid(type, cls, cell) {
  const rows = boardRows(type);
  const children = [];
  for (const row of rows) {
    if (row.label) children.push(el("div", { class: `row-label let-${row.label}`, text: row.label }));
    for (const n of row.numbers) children.push(cell(n));
  }
  return el("div", { class: `${cls} type-${type}` }, children);
}

// 5×5 diagram of a 75-ball pattern (free centre square marked ★).
export function patternDiagram(stage, cls = "") {
  const mask = PATTERN_MASKS[stage];
  if (!mask) return null;
  const cells = [];
  mask.forEach((row, r) =>
    row.forEach((on, c) => {
      const free = r === 2 && c === 2;
      cells.push(el("div", { class: `pd-cell${on ? " on" : ""}${free ? " free" : ""}`, text: free ? "★" : "" }));
    })
  );
  return el("div", { class: `pattern-diagram ${cls}${stage === "anyLine" ? " any-line" : ""}` }, cells);
}
