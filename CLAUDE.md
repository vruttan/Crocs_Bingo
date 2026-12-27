# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A static, offline-first PWA bingo caller (UK 90-ball and US 75-ball) for Crocodiles, built on the same pattern as the sibling Darts app (`../Darts`): no build step, no framework, plain ES modules, cache-first service worker, hosted on GitHub Pages. It's used on an iPad that is AirPlay-mirrored to a TV, so the calling screen is a single landscape view sized in `vmin` units to be read from across a room.

## Commands

- Run tests: `npm test` (plain assert-based script, `tests/game.test.js`; no test framework).
- Try it: `python3 -m http.server` in this folder and open `http://localhost:8000/`.
- **Deploy:** bump `CACHE_NAME` in `service-worker.js` on every release, and add any new file to its `ASSETS` list.

## Architecture

One mutable `state` object, owned by `js/app.js`, saved to `localStorage` after every mutation (`persistAndRender()`):

- `js/game.js` — pure, DOM-free game engine. The full draw order (90 or 75 balls) is shuffled up front (`crypto.getRandomValues` via `util.js`) and stored; calling a ball only advances `drawnCount`. That makes reload-resume and undo exact. A game plays a sequence of stages (e.g. `oneLine → twoLines → fullHouse`, or 75-ball patterns); each stage may have several winners (shared prize) before `advanceStage()`. A ball on which a prize was awarded can't be undone.
- `js/patterns.js` — game types (`"90"`, `"75"`) and the built-in 75-ball pattern library (~50 patterns in groups). A pattern has one or more 5×5 masks; covering ANY mask wins (Any Line = 12 masks, "Crazy" = all rotations via `rotations()`). Masks only drive diagrams — the app never checks cards; the caller checks the venue's bought paper tickets. 75-ball ids must never collide with 90-ball stage ids (`oneLine`/`twoLines`/`fullHouse`) because names are looked up by id; a test enforces it. 90-ball prizes run in fixed order; 75-ball patterns run in the order the caller lines them up.
- `js/pattern-store.js` — custom patterns from the editor (own localStorage key, ids `custom-…`), plus `patternMasks/patternName/patternHint` lookups for any stage. Deleting a custom pattern only hides it, so old games still resolve its name.
- `js/state.js` — schema-versioned state with prize config per type (`config.byType`); v1 (90-only) saves are migrated, any other mismatch discards. Phases `setup → playing → gameOver`. `session.games` keeps a summary of each finished game.
- `js/calls.js` — spoken phrase per ball; traditional English nicknames (90-ball, English only); Spanish 90-ball uses the digit style; 75-ball is letter + number ("B… 7").
- `js/speech.js` — Web Speech wrapper. iOS needs a user gesture first (`unlock()` on Start Game / Auto). `say()` resolves on end, with a timeout fallback; auto-call waits for it.
- `js/github.js` + `js/pattern-sync.js` — optional sync of custom patterns across iPads through `patterns/custom-patterns.json` in the private repo `vruttan/Crocs_Bingo_Data` (GitHub Contents API, fine-grained token entered per device, same approach as the Darts app's results upload). Merge is per pattern id, newest `updatedAt` wins, deletes are tombstones; writes carry the file sha and retry on conflict. Sync runs on load, when the app becomes visible/online and after each pattern save/delete, never blocks calling, and background re-renders skip while a text field has focus. The service worker never caches api.github.com.
- `js/settings.js` — device-level preferences (voice, rate, nicknames, auto interval) in their own localStorage key, like `i18n.js`'s language.
- `js/wakelock.js` — Screen Wake Lock, re-acquired on visibility/taps.
- `js/ui/*.js` — one render function per screen, built with the `el()` helper. Views read state and call `app` methods; they never mutate state. Overlays (claim check, winner, menu) and auto-call are transient `ui` state in `app.js`, deliberately not persisted.

A service-worker update never reloads the page mid-game: it is deferred until the phase leaves `playing`.

Keyboard / Bluetooth pedal: Space, Enter, →, ↓, Page Down = next ball; A = auto; R = repeat.
