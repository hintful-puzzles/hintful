## Why

The cleanup route (`clean-after-the-restructuring`) is archived, and the owner
asked (2026-12-19) whether the engine needs anything more before work on games
goes on. An architecture review that day (five area reviewers plus the
whole-tree instruments, headline numbers re-checked) found the general health
good: 1.1% textual duplication, no runtime import cycles, the engine reaching
outside itself in 7 imports and touching no DOM, the complexity cap at its
planned stop of 40, a technique added in three YAML files and no TypeScript.

What the three games in `next-games` would pay for, measured 2026-12-19:

- **A fill mode is a record on the letter only.** 16 shared files of
  `src/engine/fill/` name a mode key 58 times (`board.ts` 17, `answer.ts` 8,
  `hint.ts` 6); `text-copy.ts` is an if-chain over the modes.
  `docs/engine-catalog.md` says the shared modules name none.
- **Two modes demand their one game's vocabulary.** `describe/fill/sequence.ts`
  requires all 25 sequence step ids worded, and `describe/fill/turns.ts` all 27
  turning ids, a loop rule and four connectivity reasons.
- **The guide routes a new game to hand-written TypeScript.** All 67 games are
  their description, yet `docs/new-game.md` sends two kinds to
  `scripts/new-game.sh` and `src/skeleton/`.
- **No check that an old save still opens.** Saves hold the raw move log, move
  shapes are the engine's and unversioned, and the save guard round-trips
  within one build.
- **Built-ins are classified in seven hand-kept sets** in `src/describe/`, so a
  new built-in left out of one compiles and is misclassified.
- **Guards keep 13 hand-kept tables keyed by game id.**

## What Changes

- **The route** (design.md): the six changes below, their order, and what
  every one of them does.
- `mode-contracts-ask-only-what-is-used`, `old-saves-keep-opening`,
  `fill-modes-own-their-board`, `builtins-declare-their-classes`,
  `one-route-for-a-new-game`, `guard-exemptions-live-with-the-game`.
- `next-games` stays blocked until this route is archived too, and its design
  gains each game's engine needs that belong inside that game's own change.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `help-pages`: every game hands its callouts to the engine.
- `build-pipeline`: a game's deep tier is asked for by its id.

## Impact

`openspec/changes/` only. Over the route: `src/engine/fill/`, `src/describe/`,
`src/engine/midend/`, `src/guards/`, `src/skeleton/` (deleted), `scripts/`,
and the guides those bind. Nothing a player holds changes without the owner's
ask.
