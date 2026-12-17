## Context

This change is part of the route `clean-after-the-restructuring`. Of the
route's refactors it does the most to lower the cost of the next game: a
new mode becomes one directory and one registration, and no longer edits
`play.ts`, `game.ts`, `game-inputs.ts` and the render hub.

## Goals / Non-Goals

**Goals:**

- Adding a fill mode or a position planner touches its own directory and
  one registration line.
- A mode cannot read or overwrite another mode's Ui state: the types
  prevent it.
- No player-visible difference. The repaint differential, the input probes
  and the hint walk fingerprints show none.

**Non-Goals:**

- One shared drag primitive. That is `one-primitive-per-idea`, which goes
  after this change (see "Order").
- Changing what a description says. A description's keys stay as they are;
  only the engine's internal shape moves.

## Decisions

- **Order: this change goes before `one-primitive-per-idea`.** Both touch
  fill input. Once each mode owns its Ui slot and its input hook, a shared
  drag primitive can be written once and adopted mode by mode, each
  replacing a state machine inside a single directory. Done the other way
  round, the primitive would be threaded through today's shared `FillUi`
  and hub, then moved again here.
- **Mode order is declared, not implied.** Today's `shaped()` and input
  precedence is behavior: the first mode that claims a board wins. The
  registry keeps that order as an explicit list in one place, with the
  reason for each position in the list. A test pins the order against
  today's.
- **A cross-mode question becomes a hook, never a name test.**
  `countsNumbers` asks each mode whether its numbers are ever done with.
  It no longer tests `play.sequence` and `play.turns`.
- **The position registry mirrors the fill one**, so both engines read the
  same way. A planner's record holds its hint, and its input, drawing and
  deal hooks where it has them.
- **The generic `C` goes, and `ClueKind` names a key of one `Clues`
  record.** `C` was threaded through every signature only so that a kind
  string could index the clue record, which the casts then did anyway.
  `ClueKind` is an alias of `string` and not a brand: the kinds are
  literals in the compiled modules' `play` and `deal`, so a brand would
  put a cast on every one of them. A compiled `Dealt` is a type alias, so
  that it is a record, and the module's functions of it are methods, so that
  one taking its own `Dealt` is assignable. A test that reads a clue by name
  casts `dealt` to its fixture's `Dealt`.
- **Rename only where the new name says more.** `fill/` and `position/`
  may stay if `docs/engine-catalog.md` states the boundary. Recording that
  decision is part of the work.
- **`fill/` and `position/` keep their names.** Each is already the word
  its code and its compiled modules use for the family, and what was missing
  was the sentence: `docs/engine-catalog.md` § "`fill/`" states the boundary.
- **The complexity ratchet.** `ratchet-cognitive-complexity` owns
  `maxAllowedComplexity` in `biome.json`. Any change that shrinks a
  function lowers it to the new maximum, so `fillGame`'s and
  `positionHint`'s splits lower the cap in the same commit.

## Risks / Trade-offs

- [Moving 100+ files breaks every path cited in guides and specs] → The
  `guide-paths` and `engine-catalog` checks name each stale one. Move with
  `scripts/move-modules.mjs`, which rewrites imports, and verify the move
  by the shape of its diff.
- [A subtle precedence change between modes] → The pinned order test, plus
  the repaint differential and input probes across every game before and
  after.
- [`fill-lines` holds every fill file under 800 lines] → A split that
  lands a file over it splits further.

## Open Questions

(none at filing)
