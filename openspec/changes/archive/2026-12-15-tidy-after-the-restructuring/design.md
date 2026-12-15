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
  (`src/puzzle/worker.ts`, `src/utils/errors-worker.ts`) and the dialogs
  (`settings-dialog.ts`, `puzzle-screen.ts`) belong to the app-shell changes.
  The history menu's keyboard gap and `command-link.ts`'s registry are
  `app-shell-one-way`'s tasks 3.2 and 1.6.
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
  `sw.ts`. Nothing in the build reads the dependency list (the license
  notices come from what the bundle holds), so the move changes no output.
- **`sharp` becomes a devDependency of its own.** It came only through
  `@vite-pwa/assets-generator`, and `vite-plugins/optimize-png.ts` imports
  it; the typecheck said so once the generator went. Its `overrides` entry
  goes, being the direct pin now.
- **The install icon's registry entry goes with Material's.** `icons.ts`
  held `install-offline` only so the bundle would carry the icon set's
  license; nothing drew it, and Lucide's license is carried already.
- **A `metrics/` file stays tracked only if something reads it**, per the
  `repo-layout` requirement "`metrics/` holds only live instruments".
  `tier-walk.md` is read by its own test as a baseline, so it stays. Each other
  file: find its reader (`git grep` the file name across `docs/`, `scripts/`,
  `src/`); none means untrack it and gitignore it, with its regenerating
  command named in the gitignore comment.
- **`clamp(value, min, max)`**, in `src/engine/board/clamp.ts`, not
  `src/utils/math.ts`: the engine imports nothing from `src/utils/`, and a
  shared leaf lives under `src/engine/` (`repo-layout`), cataloged, in the
  lowest concern both engine callers reach. When `min > max`, `min` wins, as
  in the old `utils` copy: `viewAt` relies on it for a board smaller than its
  canvas. It has its own test, the probe's clamp case moved to it. Every call site is rewritten by hand and
  the diff read for argument order: a swap type-checks, so a green suite does
  not show it is right (`docs/method.md`, verify a bulk edit by its diff).
- **`checkStatus`'s words**: `play.check` becomes `{ ready, wrong }`, the
  status line's two sentences, in place of `true`, as `play.status` holds its
  own line. "Errors: n" stays the engine's, the count every game words the
  same. Blackbox's statusbar reads the same words, which
  `blackbox.cases.yaml:241` pins.
- **Scripts**: a script stays if `package.json`, `scripts/gate.sh`, `.husky/`,
  `.github/workflows/` or a guide's live instruction runs it. A tool kept for
  occasional use says so in its header. `.mjs` to `.ts` is done in this change
  only if it is mechanical (Node strips the types); a script that cannot run as
  `.ts` keeps `.mjs`, with the reason in its header.

- **Every `metrics/*.md` stays tracked.** Each is the baseline its writer
  reads (`tier-walk`, `deal-walk`), the baseline a session diffs a change
  against (`color-inventory`, `deal-profile`), or a report a guide cites
  (`hint-*`). `metrics/mutation/` is gitignored: `npm run mutation` writes
  it, and the triage tool reads it once after a run. The technique checks'
  results tables are run output; their lasting verdicts are in
  `src/describe/soundness.json`, and `dead-end-check` now runs narrowed with
  no table on disk.
- **Scripts.** `spec-census.mjs` had no caller, and `flip.ts` no work left:
  every game is its description, and no hand-written game module remains.
  `move-modules.mjs` stays, a live instruction of the engine catalog. The
  `.mjs` scripts that typecheck unchanged as `.ts` were renamed; the rest
  would need their types written, and `docs/testing.md` § "A script under
  `scripts/`" says when that happens. `stryker.config.mjs` stays JavaScript
  for Stryker.
- **Found in passing, fixed** (each a player-facing bug the browser check
  showed): the help drawer showed only the anchored heading for a link with
  a `#hash`, since Web Awesome's `wa-include` reads a fragment as the one
  element to include; it is given the page alone now and scrolls itself.
  The saved-game list's arrow keys walked the stored order, not the shown
  one. Enter and Space on a row did nothing; they now do what a
  double-click does. A modified click on a help link opens it in a tab.

## Risks / Trade-offs

- Converting scripts touches the gate's own checks → run each converted check
  once by hand, and plant a defect in one to see it still fails.
- Untracking a `metrics/` file a session relied on → the gitignore comment
  names the command that regenerates it.
