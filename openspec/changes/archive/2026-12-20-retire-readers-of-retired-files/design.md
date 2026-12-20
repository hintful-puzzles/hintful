## Context

A game is its description (`src/games/<id>/<id>.description.yaml`), from
which `npm run describe` writes `src/generated/games/<id>/` (`.compiled.ts`,
`.game.ts`, `.catalog.ts`). The machinery that read a hand-written game's own
`index.ts`, `catalog.ts` and other modules was kept beside the born path while
games moved, and outlived the last move.

## The census

Taken 2026-12-20; re-run it before relying on a line of it.

- **Globs matching no file.** Every literal pattern of `import.meta.glob` and
  `globSync` under `src/`, `scripts/` and `vite-plugins/`, resolved against
  its file and matched with `fs.globSync`: 93 read, 6 matched nothing (and
  three false hits in `vite-plugins/glob-cache.ts`'s comment):
  - `src/games/index.ts`: `./*/index.ts`, `./*/catalog.ts`
  - `src/puzzle/main/catalog.ts`: `../../games/*/catalog.ts`
  - `src/engine/testing/enrollment.ts`: `../../games/*/**/*.ts`
  - `src/guards/hint-text-convention.test.ts`: `../games/*/hint-text.ts`
  - `src/guards/mistake-overlay-coverage.test.ts`: `../games/**/*.test.ts`
- **Paths built for one game's own file**: `scripts/checks/cost.vite.config.mts`
  and `scripts/checks/fan-in.test.ts` (`src/games/${id}/index.ts`),
  `vite-plugins/catalog.ts` (`catalogFile`'s own branch), `src/games/index.ts`'s
  three errors, `scripts/checks/select-tests.ts` (`src/games/${id}/`, which
  may still be right: the YAML lives there; check what it selects).
- **Literal paths cited and missing** (every `src/|scripts/|docs/|...` path
  with an extension in tracked files outside the archive and `generated/`,
  1024 read, 66 missing, most of them test fixtures such as `src/games/x/`):
  `src/puzzle/icon-capture.ts`, `src/puzzle/layout.ts`,
  `src/manifest-theme.test.ts`, `src/pwa-precache.test.ts`. The postmortems'
  `docs/framework-rdd/` citations are history and stay.
- **Fixtures that model a game's own code**: `scripts/checks/module-layering.ts`
  (`src/games/a/index.ts` and its rules), `source-rules/*` and
  `src/engine/testing/syntax.test.ts` (`src/games/plant/*.ts`). Ask of each
  rule whether it still has a subject; a fixture path alone is not stale.
- **Specs** (proposal.md § "Why").
- **"hand-written" in code**: 62 mentions in `src/`, `scripts/` and
  `vite-plugins/`. Most are history in a case or a compatibility note and
  stay. Retire those that select, count or branch on a hand-written game
  (`scripts/gate.sh`, `broad-play.ts`, the save and hint-enrollment guards).

## Decisions

- **One generated index, not none.** The home screen, the switcher, search
  and the Vite config list every game at start, and must not load 67 games'
  engines to do it, so the entries stay apart from the compiled modules. One
  module, `src/generated/catalog.ts`, written by `describe` in id order, is
  the whole of it; both readers import it, and the config no longer needs
  Node to import a module a directory. Check first that nothing on the home
  screen's path imports `src/games/index.ts` (whose glob is eager): if it
  does, that is the cost to fix, not a reason to keep the per-game files.
- **`src/games/` holds no TypeScript.** The registry moves out (into
  `src/engine/midend/registry.ts` or a generated module, whichever reads
  better), and the rule is stated where the tree's layout is checked, so a
  `.ts` under `src/games/` is refused rather than counted against a ceiling.
- **A guard with an empty population retires or gains one.** The hint-text
  convention guard's subject (a game's own sentences module) cannot exist
  once `src/games/` holds no code: it retires. The overlay-coverage guard's
  `games/**/*.test.ts` is half of a population; find what it meant to cover.

## Keeping it so

A fast check, beside the gate's other tree checks: every literal pattern of
`import.meta.glob` and `globSync` in `src/`, `scripts/` and `vite-plugins/`
matches at least one file. Read the patterns from the syntax tree (as
`scripts/checks/reach.ts` does), not by regex: a pattern on the next line of
its call was missed by a first, regex-based census. Plant a pattern matching
nothing and see it fail before trusting it.
