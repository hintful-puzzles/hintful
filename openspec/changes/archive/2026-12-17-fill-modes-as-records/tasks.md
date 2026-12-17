## Next

Nothing: archive.

## 1. Measure and pin

- [x] 1.1 Re-count `FillUi`, `FillPlay`, the `as keyof C` casts and the
      planner chain at HEAD; correct the proposal if they moved.
- [x] 1.2 A test pinning today's mode precedence (which mode claims which
      board) and the planner chosen per position game.

## 2. Fill modes as records

- [x] 2.1 The mode record type and registry; `fillGame` iterates it.
- [x] 2.2 Move each mode into its directory with its Ui slot, input,
      render and status hooks: sequence, turning, tiling, spans, follow,
      hubs, parts, then the rest.
- [x] 2.3 Cross-mode name tests (`countsNumbers` and the like) become hooks.
- [x] 2.4 `FillPlay`'s per-mode options under each mode's key.

## 3. Position planners as a registry

- [x] 3.1 Planner registry; `positionHint` keeps the shared walk only.
- [x] 3.2 Planners into `position/planners/`.

## 4. Types and names

- [x] 4.1 `ClueKind` replaces `C` (an alias, not a brand: design.md); the casts
      deleted.
- [x] 4.2 One drawing suffix (a mode's `draw.ts`); bare module names renamed.
- [x] 4.3 The fill/position boundary stated in `docs/engine-catalog.md`.
- [x] 4.4 Lower `maxAllowedComplexity` to the new maximum: measured 2026-12-17,
      still 40, held by functions this change does not touch, so the cap stands.
