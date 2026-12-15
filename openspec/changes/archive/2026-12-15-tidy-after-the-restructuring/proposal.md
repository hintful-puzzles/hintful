## Why

A whole-tree review on 2026-12-15, held after every game became its
description, found small things left behind by the restructuring and by the
months before it. Each is cheap, and together they are noise every later
session reads past. All counts below are from 2026-12-15 and are re-checked
before acting on them.

- **Dependencies nothing needs.**
  - `@vite-pwa/assets-generator` is in `package.json` and nowhere else; it
    pulls in `sharp`, which needed an override in
    `2026-11-22-clear-the-dependabot-alerts`.
  - `@material-design-icons/svg` supplies `install_desktop` to `src/icons.ts`,
    and `install_desktop` and `ios_share` to `src/css/help.css`; Lucide
    (`lucide-static`, already a dependency) has equivalents.
  - `@lit/reactive-element` is a devDependency used only for `PropertyValues`,
    which `lit` re-exports.
  - `workbox-core`, `workbox-precaching` and `workbox-window` are bundled into
    the shipped service worker yet listed as devDependencies.
- **Generated output tracked in git.**
  - `metrics/mutation/report.json` (441 KB) was last written 2026-08-02,
    before the tree move, so it describes files that no longer exist; the
    `repo-layout` spec already says `metrics/` holds only live instruments.
  - The other `metrics/*.md` files are written by `scripts/checks/*.test.ts`
    and `scripts/deal-walk.ts`; `tier-walk.test.ts` reads its own last output
    as a baseline, so some are live and some may not be.
  - 153 `research/technique-check/results-*.txt` files are run outputs.
  - `scratchpad/` (agents' logs) is hidden only by `*.log`, so the first
    non-log file written there shows as untracked.
- **One idea, several copies.** `clamp` is defined three times with three
  argument orders: `utils/math.ts` (min, value, max),
  `engine/fill/tiling-geometry.ts` (lo, v, hi), `engine/mechanics/border-grid.ts`
  (v, lo, hi).
- **Player text in engine code.** `checkStatus` in `src/engine/fill/check.ts`
  writes "Wrong! Guess again." and "Press the button to check." itself; the
  only game with `play.check` is Blackbox (and the `sounding` fixture).
- **Comments that narrate removed code**, against `AGENTS.md` § "Code": for
  example `src/store/settings.ts:272` ("No `showIntro`…") and `:520`,
  `src/puzzle/README.md` ("before `group-crowded-source-directories` they
  shared one folder"), and `src/engine/hint/candidate-hint.ts:596`, which
  cites Undead's `MON_NONE`, a name that no longer exists in the tree.
- **37 `TODO` markers under `src/`**, several stale (`saved-game-list.ts`
  asks for `toSorted`, which is Baseline 2023).
- **Scripts nothing runs.** `scripts/checks/spec-census.mjs` is cited only by
  archived changes; `scripts/move-modules.mjs` only by `docs/engine-catalog.md`
  as a one-off; `replace.ts`, `flip.ts`, `spec-delta.mjs` and `metrics-*` are
  reachable from `package.json` or a guide but may be finished tools.
  `scripts/` mixes 35 `.mjs`, 32 `.ts`, 2 `.mts` and 6 `.sh` files with no
  stated rule.

## What Changes

- Remove the three unneeded dependencies, moving the two help icons and the
  install icon to Lucide; move `workbox-*` to `dependencies`.
- Delete `metrics/mutation/report.json`; for each other `metrics/` file, keep
  it if a check or a guide reads it, else stop tracking it and say how it is
  regenerated. Gitignore `research/**/results-*.txt` and `/scratchpad/`.
- One `clamp`, in `src/utils/math.ts`, with one argument order, used by all
  three callers.
- `checkStatus`'s two sentences come from the description (Blackbox's and the
  `sounding` fixture's) through the wording the fill board already reads.
- Delete comments that narrate removed code, and resolve each `TODO` that no
  other change of the route owns: fix it, or delete it with its reason in the
  commit.
- Delete scripts no live path reaches, after checking each; convert the
  remaining `.mjs` scripts to `.ts`, or record in `docs/testing.md` why a file
  stays `.mjs`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none: every rule applied here is already stated)

## Impact

`package.json` and its lockfile, `src/icons.ts`, `src/css/help.css`,
`metrics/`, `.gitignore`, the three `clamp` callers, `src/engine/fill/check.ts`
with Blackbox's description and the `sounding` fixture, comments across `src/`,
`scripts/`. No player-visible change: the status bar reads the same words, and
the icons are equivalents (checked in the running app).
