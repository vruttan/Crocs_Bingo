// Custom 75-ball patterns designed in the editor, saved on this device (own
// localStorage key, like settings.js), plus the lookups every screen uses to
// get a stage's name and diagram masks whether it's built-in or custom.
//
// Deleting a custom pattern only hides it from the library: its record is
// kept so games already played (or in progress) with it still show its name
// and diagram.

import { LIBRARY_BY_ID, mask as parseMask, rotations } from "./patterns.js";

const KEY = "crocs-bingo-custom-patterns";
const FREE = [2, 2];

let customs = load();

function load() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function persist() {
  localStorage.setItem(KEY, JSON.stringify(customs));
}

export function isCustom(id) {
  return typeof id === "string" && id.startsWith("custom-");
}

// Visible custom patterns, oldest first.
export function listCustom() {
  return customs.filter((p) => !p.deleted);
}

export function getCustom(id) {
  return customs.find((p) => p.id === id) || null;
}

// `cells` is a 5×5 boolean grid; `crazy` = any rotation wins.
// Returns the saved pattern, or null if nothing is marked.
export function saveCustom({ id, name, cells, crazy }) {
  const grid = cells.map((row, r) => row.map((on, c) => Boolean(on) && !(r === FREE[0] && c === FREE[1])));
  if (!grid.flat().some(Boolean)) return null;
  const rows = grid.map((row) => row.map((on) => (on ? "#" : ".")).join(""));
  const record = { id: id || `custom-${Date.now().toString(36)}`, name: name.trim() || "", rows, crazy: Boolean(crazy) };
  const i = customs.findIndex((p) => p.id === record.id);
  if (i >= 0) customs[i] = record;
  else customs.push(record);
  persist();
  return record;
}

export function deleteCustom(id) {
  const p = getCustom(id);
  if (!p) return;
  p.deleted = true;
  persist();
}

function customMasks(p) {
  const m = parseMask(...p.rows);
  return p.crazy ? rotations(m) : [m];
}

// Diagram masks for any 75-ball stage id, or null (90-ball stages have none).
export function patternMasks(id) {
  if (LIBRARY_BY_ID[id]) return LIBRARY_BY_ID[id].masks;
  const p = getCustom(id);
  return p ? customMasks(p) : null;
}

export function patternInfo(id) {
  if (LIBRARY_BY_ID[id]) return LIBRARY_BY_ID[id];
  const p = getCustom(id);
  if (!p) return null;
  return { id, group: "custom", custom: true, crazy: p.crazy, name: { en: p.name, es: p.name } };
}

// Display name in `lang`, or null when `id` isn't a 75-ball pattern.
export function patternName(id, lang, fallback = "?") {
  const info = patternInfo(id);
  if (!info) return isCustom(id) ? fallback : null;
  return info.name[lang] || info.name.en || fallback;
}

export function patternHint(id, lang) {
  const info = patternInfo(id);
  return info?.hint ? info.hint[lang] || info.hint.en : null;
}
