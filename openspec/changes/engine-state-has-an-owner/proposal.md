## Why

The architecture review of 2026-12-15 found engine state held in places
wider than the code that uses it. Figures re-checked 2026-12-15:

- **The midend is one class of 2,920 lines** (`src/engine/midend/midend.ts`,
  `Midend` at line 392). Its private state covers history, hint display,
  the check and callout on show, presses and gestures, draw state, timers
  and notification:
  - history: `history`, `moveLog`, `aux`;
  - hint display: `activeHint`, `hintHidden`, `hintLook`, `wayForward`,
    `activeMistakes`, `activeDeadEnd`;
  - check and callout: `activeCheck`, `activeCallout`;
  - presses and gestures: `press`, `gesture`, `lastGesture`,
    `cursorHiddenIn`;
  - draw state: `drawState`, `currentTileSize`, `saidMoved`;
  - notification: `notify`, `notifyTimer`, `notifyRedraw`.

  Save, params, prefs and animation are already split out
  (`midend-save.ts`, `midend-params.ts`, `midend-prefs.ts`,
  `midend-animation.ts`). Hints and input are not, and they are the two
  largest concerns left in the class.
- **44 module-level `let`s in the solver runtime**
  (`src/engine/solve/describe-runtime/`): `links.ts` 11, `reach.ts` 12,
  `clues.ts` 6, `lines.ts` 5, `space.ts` 5, and a few in others.
  - Most are single-slot caches keyed on the identity of a `Marks` or a
    `GridSpace` and an epoch. Some are typed-array scratch, such as
    `linkParent` and `linkSize` in `links.ts:32–39`.
  - They are correct only because calls are single-threaded and never
    re-entrant. Two `Marks` read alternately thrash the cache without a
    sound.
  - The same directory already caches with `WeakMap`s in seven modules
    (`beams`, `clues`, `kept`, `lines`, `marks`, `rects`, `space`), so two
    patterns sit side by side, sometimes in one file.
- **Two dynamically scoped globals in the contract:**
  - `contract/retry-limit.ts`: `deadline` and `unarmedTries`, set by
    `underDealDeadline` with try/finally.
  - `contract/deal-census.ts`: `census`.

  Both are disciplined, but implicit. A census kept only for tests lives in
  the contract layer every game reads.

## What Changes

- **A `HintSession` and an `InputSession` are split out of `Midend`**, the
  way save, params, prefs and animation were. Each owns its state and
  exposes what the midend and the UI call. `Midend` composes them, and its
  public surface (`EngineCore`) does not change.
- **The solver runtime keeps its scratch on its owners.** A cache keyed on
  a `GridSpace` hangs off the space. One keyed on a `Marks` and its epoch
  hangs off the marks, or goes in a `WeakMap` keyed on them. One pattern is
  chosen and used throughout, and design.md records which and why. The
  module-level `let`s go, except for pure constants.
- **The scoped globals are reviewed.** Each either stays, with its reason
  written where it is declared, or becomes a parameter carried by the deal.
  The deal census moves out of `contract/` if nothing but tests reads it.
  Whatever is decided is recorded in design.md.

## Capabilities

### New Capabilities

(none: an internal refactor; nothing a player sees changes)

### Modified Capabilities

(none)

## Impact

`src/engine/midend/`, `src/engine/solve/describe-runtime/`,
`src/engine/contract/retry-limit.ts` and `deal-census.ts`, their callers,
and `docs/engine-catalog.md`. Cost to watch: the solver runtime's caches
are on the hint's and the deal's hot paths, so every move is measured by
instruction count (`npm run compare-cost`).
