# Hintful Puzzles

Logic puzzles to play in your browser, with hints that explain *why* the next
move is forced rather than just showing it. Free, without ads, and playable
offline.

**Play it at <https://hintful.click>.** To run it locally, `npm install` and
then `npm run dev`.

## What it is for

The aim is to explore the whole space of single-player, turn-based puzzle games
that leave nothing to luck once the board is dealt, and to make each one worth
learning:

- **Every game teaches.** A hint points at the part of the board to look at,
  says why the move is forced, and only then plays it, using marks the player
  could have made. A game without a hint is a draft.
- **Every board is fair.** It is generated on the spot, it can be solved, and
  where a game has difficulties, a board is what its difficulty says.
- **Every game gets what fits it.** Undo, checkpoints, sharing, zoom, and play
  by touch, mouse or keyboard are in all of them, and mistake checking and notes
  wherever they mean something: they belong to the engine, not to one game.
- **Nothing nags.** No scores to beat, streaks, unlocks or accounts, and what
  you play stays on your device.

## How it is built

**A game is a description, not a program.** Each game is a YAML file that states
its rules, its techniques and their words, how it is played and what it looks
like. A compiler turns that into TypeScript, and one engine runs every game: it
generates the boards, solves them, explains the hints and draws the result.

What a game can ask of the engine is a *capability*: a kind of rule, clue, deal,
gesture or painting that any description can use. A new game is mostly a new
combination of them, and where it needs one the engine lacks, the engine gains
it for the games after it too. `npm run fan-in` lists the capabilities and how
many games use each.

The home screen's map is drawn from the same descriptions: which kind of puzzle
each game is, and what it shares with the others. A game is on it by being
described.

What the project is for, and how that decides things, is
[`docs/doctrine.md`](docs/doctrine.md). How to add a game is
[`docs/new-game.md`](docs/new-game.md).

## Bug reports

For a bug, or a question about a puzzle, open an [issue][issues]. Helpful to
include:

* App version (from the *About* box), browser, and device/OS.
* A screenshot if something looks wrong.
* For a game-specific bug, the link (from *Share*), or an
  exported saved game (*Save…* → *Export…*).
* If you got the red "Uh-oh" crash dialog and chose *Send report*, add the
  event ID it showed afterwards.

[issues]: https://github.com/hintful-puzzles/hintful/issues

# Technical details

Everything below is for building or contributing.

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
* `src/describe/` — the compiler from a description to TypeScript, and the home
  screen's map (`src/describe/catalog/`).
* `src/games/<id>/` — each game: its description, and the cases that hold it.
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

`npm run describe` compiles the games' descriptions, and Vite bundles the PWA.
Every command that needs the first runs it by itself.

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

MIT: see [LICENSE.md](./LICENSE.md). Many of the games began as ports of earlier
MIT-licensed collections, and the app's shell as a fork of another web app. Who
made them is in [CREDITS.md](./CREDITS.md), and their notices, which must stay
with the code, are in [licenses/](licenses). The built app bundles several open
source packages; required notices are in the app's *About* dialog (open an issue
if any seem missing).
