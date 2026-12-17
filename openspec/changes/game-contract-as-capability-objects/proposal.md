## Why

The architecture review of 2026-12-15 (route: `clean-after-the-restructuring`)
found the `Game` contract still shaped for the hand-written games it was
built for. No such game remains. Every game is now a description, so
`Game` is an internal interface between the engine's builders and the
midend. Its width costs every builder and every reader, and buys no
flexibility anyone uses.

Measured 2026-12-15:

- **Width.** `src/engine/contract/game.ts` is 1,045 lines. `interface Game`
  has 51 members, and 32 of them are optional.
- **Implementers.** There are four builders: `engine/fill/game.ts` (and its
  `probe-game.ts` variant), `engine/position/game.ts`,
  `skeleton/grid/index.ts` and `skeleton/edges/index.ts`. Several hooks
  have one builder each:
  - `supersededDesc` and `timerHolds`: `fill/probe-game.ts`.
  - `revealOne`: `fill/game.ts`.
  - `notesWithoutMode`: `fill/game-inputs.ts`.
  - `keyStatus`: `fill/render/rows.ts`.
  - `hasNoSolution`: `position/game.ts`.
- **Rules checked at run time that a type could state.**
  `midend/registry.ts` `assertRegistrable` throws at registration for six
  combinations:
  - a hint with both `gesture` and `targets`, or neither;
  - `targets` without `targetVerbs`;
  - `difficulty` and `finishesByDeduction` both present, or both absent;
  - `hasNoSolution` together with `findMistakes`;
  - `findMistakes` without `clearMistakes`;
  - a search tier without `revealOne`.
- **A dialect abstraction for games that are gone.**
  `engine/hint/candidate-hint.ts:675` `CandidateMoveAdapter<M>` lets "a
  game" read and build candidate moves in "its own move shape". Its
  comments name Rome's `kind`-keyed moves, Undead's `MON_NONE` and Salad's
  CROSS. None of these exists any more: `MON_NONE` appears nowhere else in
  `src`. Its production implementer is `fill/notes.ts`
  `fillCandidateMoves`, and its default `typeKeyedCandidateMoves` is
  reached through `as unknown as CandidateMoveAdapter<M>` (`:725`).
- **Generics undone by casts.** The hint layer is generic over a move type
  `M`, then builds concrete shapes and casts them back. There are 23
  `as unknown as`/`as M` casts in `engine/hint/*.ts`, 10 of them in
  `candidate-hint.ts`.
- **Two `AnyGame` types.** `testing/enrollment.ts:45` is
  `Game<any, any, any, any, any, any>`, against the project's no-`any`
  rule, and `testing/input-probe.ts:45` is `Game<unknown, …>` with five
  arguments.
- **`contract` is not the bottom of the engine.** `contract/game.ts`
  imports types from `render` (`win-wave`, `ring`), `input` (`target-verb`,
  `hint-gesture`), `game-id` (`ruleset`, `only`, `modifier`) and `random`.
  `contract/hint-words.ts` imports from `hint/rival-judging.ts`, and
  `contract/rules.ts` from `solve/describe-runtime.ts`.
  `scripts/checks/module-layering.ts` holds only runtime edges to the
  layer order, so these type edges are allowed and unseen.

## What Changes

- **`Game` is grouped into capability objects.** Each object has its own
  either/or shape as a discriminated union:
  - `deal: { tiers } | { finishesByDeduction }`;
  - `mistakes: { find, clear }`, or a `noSolution` proof, or neither;
  - `hint.play: { gesture } | { targets, verbs }`;
  - `search: { revealOne }` wherever a tier allows trial and error.

  The six registration throws then become compile errors in the builders,
  and `assertRegistrable` shrinks to what no type can say.
- **Hooks with one builder are folded into the object they belong to**, or
  into the builder itself, where the midend has no need to see them. Each
  is kept only if the midend or the app reads it (`ts-engine` "The Game
  contract carries no capability without a consumer").
- **`CandidateMoveAdapter` is deleted.** The candidate hint reads and
  builds `FillMove` directly, and the dialect comments go with it.
- **The hint layer's move generics are dropped where only one move type
  reaches them**, and the casts that undid them go too.
- **One `AnyGame`**, with no `any`.
- **The types `contract` needs move down into `contract`**:
  - `PointerAction`, `TargetVerbs`, `RingClear`, `Flash`, `Modifier`,
    `Ruleset`, `OnlyOf`;
  - the hint-words dependency on `rival-judging`;
  - the rules dependency on `describe-runtime`.

  `module-layering.ts` gains a rule that `contract` imports nothing from
  another engine directory, types included.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `engine-hints`: a hint's gesture-or-targets rule is held by the type,
  not by a registration throw.
- `engine-candidate-hints`, `engine-notes`: the move-dialect requirements go
  with the adapter.
- `engine-params`: the tiers-or-`finishesByDeduction` rule is held by the
  type.
- `repo-layout`: `contract/` imports from no other engine directory, types
  included.

## Impact

- `src/engine/contract/`, `src/engine/midend/` (registry, and the call
  sites of the grouped hooks).
- `src/engine/fill/game.ts`, `probe-game.ts` and `notes.ts`;
  `src/engine/position/game.ts`; `src/skeleton/*/index.ts`.
- `src/engine/hint/candidate-*.ts`, `src/engine/testing/` (`AnyGame`,
  `fake-game.ts`), `scripts/checks/module-layering.ts`.
- `docs/mechanics.md`, which names the hooks.

No player-visible behavior, save format or game ID changes.
