// Custom patterns designed in the editor, saved on this device (own
// localStorage key), plus the lookups every screen uses to
// get a stage's name and diagram masks whether it's built-in or custom.
//
// Deleting a custom pattern only hides it from the library: its record is
// kept (a tombstone) so games already played still show its name and
// diagram, and so the delete syncs to other iPads (pattern-sync.js).
// Every change stamps `updatedAt`, which is what sync merges on.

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
  const now = Date.now();
  const existing = id && getCustom(id);
  // Random suffix: two iPads creating a pattern in the same millisecond
  // must not collide once their lists are merged.
  const newId = () => `custom-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const record = {
    id: id || newId(),
    name: name.trim() || "",
    rows,
    crazy: Boolean(crazy),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
  const i = customs.findIndex((p) => p.id === record.id);
  if (i >= 0) customs[i] = record;
  else customs.push(record);
  persist();
  notify();
  return record;
}

export function deleteCustom(id) {
  const p = getCustom(id);
  if (!p) return;
  p.deleted = true;
  p.updatedAt = Date.now();
  persist();
  notify();
}

// ---- for pattern-sync.js ----

// Every record, tombstones included.
export function allRecords() {
  return customs.map((p) => ({ ...p }));
}

// Replaces the local list with a merged one (does not notify: the change
// came from sync, so it must not trigger another sync).
export function replaceAll(records) {
  customs = records.map((p) => ({ ...p }));
  persist();
}

let listener = null;
// Called after every local save/delete (app.js uses it to sync).
export function onLocalChange(fn) {
  listener = fn;
}
function notify() {
  listener?.();
}

function customMasks(p) {
  const m = parseMask(...p.rows);
  return p.crazy ? rotations(m) : [m];
}

// A program can play the same pattern twice in one game as "fullCard~2":
// the suffix only keeps stage ids unique; lookups use the base id.
export function baseId(id) {
  return typeof id === "string" ? id.split("~")[0] : id;
}

// Diagram masks for any stage id, or null if unknown.
export function patternMasks(id) {
  id = baseId(id);
  if (LIBRARY_BY_ID[id]) return LIBRARY_BY_ID[id].masks;
  const p = getCustom(id);
  return p ? customMasks(p) : null;
}

export function patternInfo(id) {
  id = baseId(id);
  if (LIBRARY_BY_ID[id]) return LIBRARY_BY_ID[id];
  const p = getCustom(id);
  if (!p) return null;
  return { id, group: "custom", custom: true, crazy: p.crazy, name: { en: p.name, es: p.name } };
}

// Display name in `lang`, or null when `id` isn't a known pattern.
export function patternName(id, lang, fallback = "?") {
  const info = patternInfo(id);
  if (!info) return isCustom(baseId(id)) ? fallback : null;
  return info.name[lang] || info.name.en || fallback;
}

export function patternHint(id, lang) {
  const info = patternInfo(id);
  return info?.hint ? info.hint[lang] || info.hint.en : null;
}
