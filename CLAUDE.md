# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A static, offline-first PWA bingo display for a human caller, 75-ball (US, B-I-N-G-O) only, for Crocodiles, built on the same pattern as the sibling Darts app (`../Darts`): no build step, no framework, plain ES modules, cache-first service worker, hosted on GitHub Pages. It's used on an iPad that is AirPlay-mirrored to a TV, so the calling screen is a single landscape view sized in `vmin` units to be read from across a room.

## Commands

- Run tests: `npm test` (plain assert-based script, `tests/game.test.js`; no test framework).
- Try it: `python3 -m http.server` in this folder and open `http://localhost:8000/`.
- **Deploy:** bump `CACHE_NAME` in `service-worker.js` on every release, and add any new file to its `ASSETS` list.

## Architecture

One mutable `state` object, owned by `js/app.js`, saved to `localStorage` after every mutation (`persistAndRender()`):

- `js/game.js` — pure, DOM-free game engine. The full draw order (75 balls) is shuffled up front (`crypto.getRandomValues` via `util.js`) and stored; calling a ball only advances `drawnCount`. That makes reload-resume and undo exact. A game plays a sequence of stages (patterns, in the order given; may include custom ids and `~n` repeats); each stage may have several winners (shared prize) before `advanceStage()`. A ball on which a prize was awarded can't be undone.
- `js/patterns.js` — the built-in pattern library (~55 patterns in groups), `TOTAL_BALLS`, `DEFAULT_STAGES`. A pattern has one or more 5×5 masks; covering ANY mask wins (Any Line = 12 masks, "Crazy" = all rotations via `rotations()`). Masks only drive diagrams — the app never checks cards; the caller checks the venue's bought paper tickets. Library ids must not contain `~` (reserved for repeat suffixes); a test enforces it.
- `js/pattern-store.js` — custom patterns from the editor (own localStorage key, ids `custom-…`), plus `patternMasks/patternName/patternHint` lookups for any stage. Deleting a custom pattern only hides it, so old games still resolve its name.
- `js/state.js` — schema-versioned state (v3); `config = { stages, prizes }` is the free-play line-up. v2 saves (which also had 90-ball) are migrated keeping their 75-ball parts; any other mismatch discards. Phases `setup → playing → gameOver`. `session.games` keeps a summary of each finished game.
- `js/programs.js` — saved programs: an evening's ordered games, each `{ id, title, type, stages: [{ id, label, prize }], note?, breakBefore? }`, in their own localStorage key. The printed Saturday program (`SatBingo.pdf`) is built in as `SATURDAY`: seeded on first run, editable/deletable, "Restore" puts it back. `label` overrides the pattern name on screen (game.labels → `stageLabel()` in i18n.js). A stage id may carry a `~n` suffix to play one pattern twice in a game (`fullCard~2`); `pattern-store.js` `baseId()` strips it for lookups. `state.program = { id, nextGameId, played }` while running one; starting a game marks it played and moves to the next.
- There is no voice: the human caller reads the numbers off the screen (speech and auto-call were removed, as was 90-ball).
- `js/github.js` + `js/pattern-sync.js` — optional sync of custom patterns across iPads through `patterns/custom-patterns.json` in the private repo `vruttan/Crocs_Bingo_Data` (GitHub Contents API, fine-grained token entered per device, same approach as the Darts app's results upload). Merge is per pattern id, newest `updatedAt` wins, deletes are tombstones; writes carry the file sha and retry on conflict. Sync runs on load, when the app becomes visible/online and after each pattern save/delete, never blocks calling, and background re-renders skip while a text field has focus. The service worker never caches api.github.com.
- `js/wakelock.js` — Screen Wake Lock, re-acquired on visibility/taps.
- `js/ui/*.js` — one render function per screen, built with the `el()` helper. Views read state and call `app` methods; they never mutate state. Overlays (claim check, winner, menu) are transient `ui` state in `app.js`, deliberately not persisted.

A service-worker update never reloads the page mid-game: it is deferred until the phase leaves `playing`.

Keyboard / Bluetooth pedal: Space, Enter, →, ↓, Page Down = next ball.
