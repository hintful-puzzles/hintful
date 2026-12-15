## Context

One of the changes on the route `clean-after-the-restructuring`, which orders
the cleanup that followed the 2026-12-15 review. Every item here is small and
behavior-preserving, so they share one change rather than a dozen.

**Ratchet rule of the route:** a change that shrinks a function lowers
`maxAllowedComplexity` in `biome.json` to the new maximum in the same commit.
`ratchet-cognitive-complexity` owns the cap; this change is unlikely to move
it, but if it does, it lowers it.

## Goals / Non-Goals

**Goals:** fewer dependencies, no stale generated output in git, one copy of
each small helper, no player text in engine code for this capability,
comments that describe the code in front of them.

**Non-Goals:**
- `TODO`s that another change of the route owns are left to it: the settings
  model (`src/store/settings.ts`), the worker's tsconfig
  (`src/puzzle/worker.ts`) and the dialogs belong to the app-shell changes.
- The `metrics/` instruments themselves: this change decides only which files
  are tracked.

## Decisions

- **Icons go to Lucide**, the icon set the rest of the chrome uses, so this is
  a consistency change within the recorded design direction, not a new one
  (`docs/work-management.md` § "What the owner accepts"). Pick
  the nearest Lucide glyph (`monitor-down` for `install_desktop`, `share` for
  `ios_share`), and look at both help pages and the install button in the
  running app, light and dark.
- **`workbox-*` move to `dependencies`**: they are runtime code bundled into
  `sw.ts`. If the build reads the dependency list to decide anything (check
  `vite.config.ts` and `vite-plugins/`), say so here instead.
- **A `metrics/` file stays tracked only if something reads it**, per the
  `repo-layout` requirement "`metrics/` holds only live instruments".
  `tier-walk.md` is read by its own test as a baseline, so it stays. Each other
  file: find its reader (`git grep` the file name across `docs/`, `scripts/`,
  `src/`); none means untrack it and gitignore it, with its regenerating
  command named in the gitignore comment.
- **`clamp(value, min, max)`**, the order `Math.min(Math.max(value, min), max)`
  reads in, in `src/utils/math.ts`. Every call site is rewritten by hand and
  the diff read for argument order: a swap type-checks, so a green suite does
  not show it is right (`docs/method.md`, verify a bulk edit by its diff).
- **`checkStatus`'s words**: read them from the description through the
  wording key the fill board already uses for status text (`play.status` is
  the precedent). Blackbox's statusbar reads the same words, which
  `blackbox.cases.yaml:241` pins.
- **Scripts**: a script stays if `package.json`, `scripts/gate.sh`, `.husky/`,
  `.github/workflows/` or a guide's live instruction runs it. A tool kept for
  occasional use says so in its header. `.mjs` to `.ts` is done in this change
  only if it is mechanical (Node strips the types); a script that cannot run as
  `.ts` keeps `.mjs`, with the reason in its header.

## Risks / Trade-offs

- Converting scripts touches the gate's own checks → run each converted check
  once by hand, and plant a defect in one to see it still fails.
- Untracking a `metrics/` file a session relied on → the gitignore comment
  names the command that regenerates it.
