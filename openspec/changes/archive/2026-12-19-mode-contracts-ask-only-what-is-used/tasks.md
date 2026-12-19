## Next

All done. `reasons.fit` stays required: every rung rules out what it does,
and a square whose sides are all known is locked under its technique.

## 1. Sequence

- [x] 1.1 Re-check the counts in proposal.md. Group `SEQUENCE_STEP_IDS` by the
      board feature that speaks them, and require only the groups the
      description turns on, as `describe/fill/reasoning.ts` does for roles.
- [x] 1.2 A fixture of a sequence board with no arrows compiles, deals, hints
      and solves.

## 2. Turning

- [x] 2.1 Make `play.turns.loops` and each `reasons` key optional in the
      schema; require the trap and seal step ids only with them.
- [x] 2.2 Every reader of `loops` and of each reason in `src/engine/fill/turning/`
      reads it only where stated (the loop error color and its preference, the
      reasons' words).
- [x] 2.3 A fixture of a turned board with no loop rule and no `seal` reason
      compiles, deals, hints and solves.

## 3. Close

- [x] 3.1 Ascent and Net unchanged: their compiled modules diff empty, and
      their hint walks are unchanged.
- [x] 3.2 Update `docs/descriptions.md` where it states these keys as required.
