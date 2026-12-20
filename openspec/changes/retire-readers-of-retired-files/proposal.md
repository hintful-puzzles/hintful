## Why

Asked by the owner (2026-12-20): "Do we actually need a catalog now that all
game data is in the descriptions?", then "tidy that up now in a new change
and have it also see if there's anything else similar that still depends on
old files that we don't have any more".

The last hand-written game became its description on 2026-12-15 (`guess`,
`wordguess`). Since then every directory under `src/games/` holds YAML alone
(a description, its cases, and for most its plants; measured 2026-12-20 with
`git ls-files src/games`), and `src/games/index.ts` is the only TypeScript
there. The code still serves the hand-written game it no longer has:

- **The catalog** is read through two globs, one for a hand-written
  `games/<id>/catalog.ts` that no game has, and one for the 67
  `<id>.catalog.ts` modules `npm run describe` writes. `catalog-data.ts` keys
  each entry on its file path through a regex for both shapes, and the Vite
  config's plugin imports each directory's module one by one because its
  bundle cannot glob.
- **Six globs match no file** (census of every literal `import.meta.glob` and
  `globSync` pattern, 93 read, 2026-12-20, design.md § "The census"): the
  registry's `./*/index.ts` and `./*/catalog.ts`, the app catalog's
  `games/*/catalog.ts`, enrollment's `games/*/**/*.ts`, the hint-text guard's
  `games/*/hint-text.ts`, and a guard's `games/**/*.test.ts`. A guard whose
  population is empty passes without a sound.
- **Paths built for a hand-written game**: the cost config's and fan-in's
  `src/games/<id>/index.ts`, the registry's errors for an `index.ts` with no
  `catalog.ts`, and the `game-lines` check, whose ceiling of 48 lines is
  `src/games/index.ts` itself.
- **Specs that promise the old shape**: `repo-layout` registers a game by its
  `index.ts` and `catalog.ts`; `puzzle-icons` finds the catalog in
  `src/games/<id>/catalog.ts`; `described-ladder` says a description states
  no name, which every description now does under `catalog:`; `testing`
  requires a command reporting a flip's leftovers, `scripts/flip.ts`, which
  was deleted in `fc8bb0069`; and `build-pipeline` and `engine-hints` have
  scenarios about a hand-written game's files.
- **Comments citing files that are gone**: `src/puzzle/icon-capture.ts`
  (`.gitignore`), `src/puzzle/layout.ts` (`common.css`),
  `src/manifest-theme.test.ts` (`theme.css`) and `src/pwa-precache.test.ts`
  (`vite.config.ts`).

## What Changes

- `npm run describe` writes one catalog index, every game's entry in id
  order, and the app and the Vite config each import that one module. The
  per-game `<id>.catalog.ts`, the path regex and the per-directory import go.
- The registry loads the born games alone, and `src/games/` holds no
  TypeScript: the rule is structural, and `game-lines` retires with its
  ceiling.
- Every reader, guard and error that serves a hand-written game's files goes,
  or is pointed at what exists; a guard whose population was empty either
  gains a real one or retires.
- The specs above say what now holds, and the comments cite files that exist.
- A check that a literal glob matches at least one file, so the next
  retirement cannot leave one behind silently (design.md § "Keeping it so").

Players see nothing: the same entries, in the same order.

## Capabilities

### Modified Capabilities

- `repo-layout`: a game is its description; `src/games/` holds no code.
- `puzzle-icons`: the catalog is the descriptions' index.
- `described-ladder`: a description states the catalog's entry.
- `testing`: the flip-leftovers command is retired.
- `build-pipeline`, `engine-hints`: scenarios about a hand-written game's
  files go (tasks.md 3.2).

## Impact

`scripts/describe.ts`, `src/describe/sources.ts`, `src/puzzle/main/catalog*.ts`,
`vite-plugins/catalog.ts`, `src/games/index.ts`, `src/engine/midend/registry.ts`,
`src/engine/testing/enrollment.ts`, the guards and checks the census names,
and the comments above.
