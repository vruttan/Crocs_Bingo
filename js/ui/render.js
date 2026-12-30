// Small, framework-free DOM helpers shared by every screen (same helpers as
// the Darts app).

import { t, getLanguage } from "../i18n.js";
import { BINGO_LETTERS } from "../patterns.js";
import { patternMasks } from "../pattern-store.js";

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

// Flashboard: one row per B-I-N-G-O letter, 15 numbers each, with the
// letter as a row label. `cell(n)` returns the element for a number.
export function boardGrid(cls, cell) {
  const children = [];
  for (let r = 0; r < 5; r++) {
    const L = BINGO_LETTERS[r];
    children.push(el("div", { class: `row-label let-${L}`, text: L }));
    for (let c = 1; c <= 15; c++) children.push(cell(r * 15 + c));
  }
  return el("div", { class: cls }, children);
}

// 5×5 diagram of a 75-ball pattern (free centre square marked ★). When a
// pattern can be won several ways (Any Line, Crazy patterns…) all of its
// masks are stacked and a shared ticker shows one at a time, so every
// diagram on screen stays in step and survives re-renders. Returns null for
// an unknown stage id.
export function patternDiagram(stage, cls = "") {
  const masks = patternMasks(stage);
  return masks ? maskDiagram(masks, cls) : null;
}

export function maskDiagram(masks, cls = "") {
  const frames = masks.map((m, i) =>
    el(
      "div",
      { class: `pd-frame${i === tick % masks.length ? " active" : ""}` },
      m.flatMap((row, r) =>
        row.map((on, c) => {
          const free = r === 2 && c === 2;
          return el("div", { class: `pd-cell${on ? " on" : ""}${free ? " free" : ""}`, text: free ? "★" : "" });
        })
      )
    )
  );
  return el("div", { class: `pattern-diagram ${cls}`, "data-frames": masks.length > 1 ? String(masks.length) : null }, frames);
}

let tick = 0;
setInterval(() => {
  tick++;
  for (const d of document.querySelectorAll(".pattern-diagram[data-frames]")) {
    const n = Number(d.dataset.frames);
    d.querySelectorAll(":scope > .pd-frame").forEach((f, i) => f.classList.toggle("active", i === tick % n));
  }
}, 1300);
