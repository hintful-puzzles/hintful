## Context

Part of the route `clean-after-the-restructuring`. The midend's earlier
splits (`midend-save.ts`, `midend-params.ts`, `midend-prefs.ts` and
`midend-animation.ts`) show the shape to follow: a module that owns one
concern's state, which `Midend` holds and delegates to.

## Goals / Non-Goals

**Goals:**

- Each piece of engine state has one owner whose lifetime matches it: a
  game session, a board, a space, a set of marks.
- No behavior change, and no measurable cost added to a hint or a deal.

**Non-Goals:**

- Changing `EngineCore`, the surface the UI and the worker call.
- Making the solver runtime thread-safe or re-entrant as a feature. Owned
  scratch removes the hazard as a side effect.

## Decisions

- **Split by concern, as the earlier splits did.**
  - `HintSession` takes the hint display state (`activeHint`, `hintHidden`,
    `hintLook`, `wayForward`, `activeMistakes`, `activeDeadEnd`), the check
    and callout on show, and the methods that set and clear them.
  - `InputSession` takes `press`, `gesture` and `cursorHiddenIn`, and the
    gesture replay. `lastGesture` stays with the history: it is a pair of
    positions in it, set by every commit and dropped by every step, and input
    never reads it. A press keeps the history as a value the session does not
    look into (`InputHost.keepHistory`), so the history stays the midend's.
  - History and draw state stay with `Midend` unless the split shows they
    belong elsewhere.
- **Scratch belongs to what it is computed from.** A cache that is valid
  for one `GridSpace` for its lifetime lives on the space, built lazily.
  One that is valid for a `Marks` at an epoch is keyed on the marks. The
  review saw both patterns, single-slot module variables and `WeakMap`s.
  The session measures both on the hint walk and the deal, and chooses
  one. A `WeakMap` per call site costs a hash lookup per read; a field on
  the owner costs nothing extra but widens the owner's type. Record the
  figures and the choice here.
- **A scoped global stays only where threading a parameter would cross
  every layer for a concern no layer reads.** The deal deadline may
  qualify: every retry loop reads it, and no game passes it. If it stays,
  its declaration says why. The deal census, if only tests read it, moves
  to `engine/testing/` behind a hook the deal calls.
- **The complexity ratchet.** `ratchet-cognitive-complexity` owns
  `maxAllowedComplexity` in `biome.json`. Any change that shrinks a
  function lowers it to the new maximum.

## What was measured and decided (2026-12-17)

Instructions retired, `npm run compare-cost -- --base <HEAD before the change>`,
five rounds, equal steps and technique tries in every line.

- **A field on the owner beats a `WeakMap`.** Dropping the single-slot
  variables from `ray`, `within` and the rectangle lists, for a `WeakMap`
  lookup a read, cost +3.7% of Range's deal and +4.3% of Rect's (one round).
  The owner's field cost less than that everywhere, and the choice is the
  field: `GridSpace.kept` (`space-kept.ts`) for what is valid for a space,
  `Marks.kept` (already the home of `lines.ts`'s chains) for what is valid
  for a set of marks at an epoch.
- **Measured against HEAD:** Slant walk -30.1%, deal -4.2% (its link groups
  were rebuilt whenever another set of marks was read, the thrash the review
  predicted); Rect walk -2.2%, deal none; Range walk +0.5%, deal -0.6%;
  Filling walk -0.2%, deal +0.2%. Range's walk is above its spread
  (±0.001 G) and is accepted: the work is the same, and its deal is
  cheaper by as much.
- **Two shapes cost, and were kept as they were.** An array of the three
  rectangle lists, indexed by part, cost 0.9% of Rect's deal over a field
  each. A ring of joined edge sets on each space, in place of the one ring
  (`kept.ts`), cost 0.4% of it.
- **What stays a variable of its module, and why** (each says so where it is
  declared): the fit tables of `runFits` and the marks of `sets.ts`, dead when
  the call returns and with no space or marks to hang on; the last space
  `describedSpace` gave, which is how a space is found; `stop` in
  `violations.ts`, a return channel read straight after a catch; the check
  switches in `checks.ts`, set by tests.
- **The deal deadline stays a scoped global**, with its reason at its
  declaration: every retry loop reads it and no generator does. The census
  was split: `contract/deal-census.ts` keeps what the deal says (a listener
  that is `null` in the app), and `testing/deal-census.ts` holds the census,
  which only tests and the deal walk read.
- **The cap in `biome.json` stays 40**: other functions score 40, so nothing
  the change shrank was the maximum.

## Risks / Trade-offs

- [The solver caches are on hot paths; moving them changes cost] →
  Measure by instruction count (`npm run compare-cost`, `--predictable`)
  before and after each move. A regression above the noise is fixed
  before the commit.
- [A hint state split changes when the hint is cleared on a move] → The
  hint-resume and hint-walk guards (`npm run test:hint-sweeps`), and the
  app run with a hint shown, a move made and an undo.

## Open Questions

(none at filing)
