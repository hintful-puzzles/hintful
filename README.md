# Hintful Puzzles

A progressive web app (PWA) of [Simon Tatham's Portable Puzzle
Collection][sgt-puzzles], plus additional puzzles from Lennard Sprong's
[puzzles-unreleased][puzzles-unreleased], maintained by Yoni Lavi: every
game implemented natively in TypeScript, with hints that explain the next
move rather than just showing it.

It is a fork of Mike Edmunds' [puzzles-web][puzzles-web], which adapted the
upstream C collection to the browser through WebAssembly. This project
replaced that engine with its own, **rewriting every game in TypeScript,
top-down**, so that the codebase can grow *beyond* upstream: fast iteration
on the UI and games, cheap addition of new games, and cross-game features
upstream doesn't have (quick-save, mistake-checking, explained hints, per-game
play aids). Targets Baseline 2023; works with touch, mouse, and keyboard
across screen sizes.

**Play it at <https://hintful.click>.** To run it locally, `npm install` and
then `npm run dev`.

[puzzles-unreleased]: https://github.com/x-sheep/puzzles-unreleased
[puzzles-web]: https://github.com/medmunds/puzzles-web
[sgt-puzzles]: https://www.chiark.greenend.org.uk/~sgtatham/puzzles/

## Status

**The app works, and the migration is done.** Every puzzle is playable, and
every one is a native TypeScript implementation running on this
project's own engine. The C/WASM engine it grew up alongside — the sources, the
Embind adapter, the Emscripten build, the worker's wasm path — was retired on
2026-08-01 once the last game shipped. There is no C left to build and no wasm
in the app.

**The migration is deliberate divergence, not a faithful port.** We are
not tracking upstream and not preserving byte-identical behavior or old
save-game / shared-ID compatibility from before the pivot. Going forward, a
shared game ID names the board itself (`params:desc`), never a seed, so it
keeps opening that board.

The code is still rough in places. What the project is for is
[`docs/doctrine.md`](docs/doctrine.md);
the authoritative migration rules are the `ts-migration` capability spec
at [`openspec/specs/ts-migration/spec.md`](openspec/specs/ts-migration/spec.md).

## Bug reports

For a bug, or a question about a puzzle, open an [issue][issues]. Helpful to
include:

* App version (from the *About* box), browser, and device/OS.
* A screenshot if something looks wrong.
* For a game-specific bug, the link (from *Share*), or an
  exported saved game (*Save…* → *Export…*).
* If you got the red "Uh-oh" crash dialog and chose *Send report*, add the
  event ID it showed afterwards.

Simon Tatham's [*How to Report Bugs Effectively*][sgt-bugs] is worth a
read.

[issues]: https://github.com/hintful-puzzles/hintful/issues
[sgt-bugs]: https://www.chiark.greenend.org.uk/~sgtatham/bugs.html

# Technical details

Everything below is for building or contributing.

## How the migration worked

- **`src/`** is the whole thing: the TypeScript web app, the engine
  (`src/engine/` — midend, `Game` interface, drawing and color
  contracts) and the games (`src/games/<id>/`).

- **It went top-down.** A TS midend and a clean `Game` interface first, then
  games in order of user-facing value (simplest first to establish the pattern,
  then the ones we wanted to enhance, then outward), with leaf libraries pulled
  in lazily as idiomatic TS when a game needed them. Each game ran on C until
  its port was accepted at parity, then flipped over and its C was deleted.

- **`puzzles/`** was a frozen git subtree of the upstream C collection, read as
  a *reference* while porting. It is gone. What outlived it moved to where it
  belongs: upstream's per-puzzle help text into this project's own pages, in
  each game's description, the MIT
  notices to [licenses/](licenses), and the two unbuilt experimental sources
  kept for future greenfield games to the openspec changes that read them. The
  C itself is in git history.

This replaced an earlier bottom-up, byte-identical-fidelity plan
(preserved on branch `legacy/seam-by-seam-fidelity` + tag
`pre-ts-pivot`).

## Structure

The web app is a Vite multipage app. Entry pages render at build time
(or in the dev server) via the custom
[vite-plugins/extra-pages.ts](vite-plugins/extra-pages.ts) plugin, from
templates under [templates/](templates/). `src/` is organized by role:

* `src/screens/` — top-level screen components (one per page).
* `src/dialogs/` — modal / popover overlays.
* `src/components/` — reusable leaf Lit components.
* `src/puzzle/` — the puzzle runtime, split at the Comlink worker boundary,
  and its components.
* `src/engine/` — the `Game` interface, the `Midend`, the game registry,
  the drawing/color contracts and the in-process test harness.
  `src/engine/random/` is the seeded RNG, which every seeded test rests on.
* `src/games/<id>/` — each game.
* `src/store/` — Dexie (IndexedDB) schema for settings and saved games.
* `src/services/` — app services (service worker updates, error reporting);
  `src/utils/` — leaf helpers.
* Page entries, `main.ts`, the old-browser `preflight.ts` gate, the
  `sw.ts` service worker, and cross-cutting modules at `src/` root.
* `src/assets/` holds only committed files. `src/assets/icons/` is a
  committed snapshot of what `npm run icons` draws (see
  [openspec/specs/puzzle-icons/spec.md](openspec/specs/puzzle-icons/spec.md)).
* `src/generated/` is never committed: `npm run describe` writes it from the
  descriptions, the game catalog (`src/generated/catalog.ts`) included, and
  every command that reads it runs that first.

The UI uses Lit web components and [Web Awesome][Web Awesome] design
tokens; reactive state via `@lit-labs/signals`; offline via a Workbox
service worker; telemetry via Sentry. The in-app help is this project's own
markdown: the site-level pages under [help/](help), and each game's page in its
description, `src/games/<id>/<id>.description.yaml`, which the help build
renders. `src/guards/help-coverage.test.ts` holds the descriptions and the catalog to
each other in both directions.

[Web Awesome]: https://webawesome.com/docs/

## Building

Vite bundles the TypeScript PWA. That is the whole build — the games are
TypeScript, so there is no compilation step ahead of it, and nothing is
generated.

### Prerequisites

```shell
npm install
```

That is the entire setup, on any platform. The repository has no native
toolchain dependency of any kind.

### Commands

```shell
npm run dev          # Vite dev server (hot-reloads)
npm run build        # production build
npm run preview      # preview the production build
npm run check        # Biome format + lint
npm run test:run     # Vitest
```

A fresh clone runs `npm run dev` and `npm run build` with nothing built first
and nothing installed but Node: the games and their catalog are compiled from
their descriptions as either starts, the icons are a committed snapshot, and
the help pages are committed markdown.

## Documentation

The guides under [`docs/`](docs) say how work is done here, and each is
written to be looked up by section rather than read through: a guide about
writing a game opens with what every game does and a table of its sections.
This table is the one index of them.

**A guide points, and the code details**: a guide says what matters, where
it lives and why, and the file it names says the rest. **A detail found
stale in a guide is deleted, not corrected**: that it went stale shows it
was too far into the weeds. A stale rule, decision, reason or trap is not a
detail; it is corrected, or raised.

| Working on | Guide |
| --- | --- |
| A new game, or any game: the route through the guides by kind of game, the lifecycle, the definition of done | [`docs/new-game.md`](docs/new-game.md) |
| Params, state, moves, capability hooks, affordances | [`docs/mechanics.md`](docs/mechanics.md) |
| Pointer, keyboard, touch, the keypad | [`docs/input.md`](docs/input.md) |
| Redraw, tile cache, palette, animation | [`docs/rendering.md`](docs/rendering.md) |
| Solver, generator, difficulty tiers, `findMistakes` | [`docs/solver-and-generator.md`](docs/solver-and-generator.md) |
| A technique stated in a description, and the compiler that builds it | [`docs/descriptions.md`](docs/descriptions.md) |
| A hint: the quality bar, its words, its plan, refusals, the guards | [`docs/hints.md`](docs/hints.md) |
| A hint's marks on the board, how a step is grouped, the facts it may rest on | [`docs/hints-marks.md`](docs/hints-marks.md) |
| The hint of a game with candidate notes | [`docs/hints-candidates.md`](docs/hints-candidates.md) |
| The hint of a game solved by search or a heuristic | [`docs/hints-search.md`](docs/hints-search.md) |
| A test, a render scenario, a cross-game guard | [`docs/testing.md`](docs/testing.md) |
| A shared engine helper | [`docs/engine-catalog.md`](docs/engine-catalog.md) |
| Judging whether a test is strong enough | [`docs/test-strength.md`](docs/test-strength.md) |
| A check, a census, a bulk edit, a number in a proposal | [`docs/method.md`](docs/method.md) |
| An openspec change, acceptance, pushing, a deploy | [`docs/work-management.md`](docs/work-management.md) |
| A help page | [`docs/help-pages.md`](docs/help-pages.md) |
| A framework or cross-game design decision | [`docs/doctrine.md`](docs/doctrine.md) |

Each guide names at its top the spec it rests on, and a game's own rules are
`openspec/specs/<game>/spec.md`.

## Contributing / work tracking

Work is tracked with **openspec** (`openspec/`): a change is proposed,
specced, implemented, then archived. The rules every
session works under are [`AGENTS.md`](AGENTS.md), and the guides under
[`docs/`](docs) say how work is done.
The rules of record are the capability specs under `openspec/specs/`; the record
of what was built is the git log and `openspec/changes/archive/`, which is
pruned from time to time.

## License

The web app code (including local modifications/additions to the puzzles
code) is MIT — see [LICENSE.md](./LICENSE.md). The upstream notices in
[licenses/](licenses) cover the ported games and the upstream help text
adopted into the games' descriptions, also MIT. The built app bundles several open
source packages; required notices are in the app's *About* dialog (open
an issue if any seem missing).
