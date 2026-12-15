## Next

Task 1.1: re-measure the proposal's figures at HEAD, then pin today's mode
precedence (1.2) before moving anything. This change goes before
`one-primitive-per-idea` (design.md, "Order").

## 1. Measure and pin

- [ ] 1.1 Re-count `FillUi`, `FillPlay`, the `as keyof C` casts and the
      planner chain at HEAD; correct the proposal if they moved.
- [ ] 1.2 A test pinning today's mode precedence (which mode claims which
      board) and the planner chosen per position game.

## 2. Fill modes as records

- [ ] 2.1 The mode record type and registry; `fillGame` iterates it.
- [ ] 2.2 Move each mode into its directory with its Ui slot, input,
      render and status hooks: sequence, turning, tiling, spans, follow,
      hubs, parts, then the rest.
- [ ] 2.3 Cross-mode name tests (`countsNumbers` and the like) become hooks.
- [ ] 2.4 `FillPlay`'s per-mode options under each mode's key.

## 3. Position planners as a registry

- [ ] 3.1 Planner registry; `positionHint` keeps the shared walk only.
- [ ] 3.2 Planners into `position/planners/`.

## 4. Types and names

- [ ] 4.1 Branded `ClueKind` replaces `C`; the casts deleted.
- [ ] 4.2 One drawing suffix; bare module names renamed.
- [ ] 4.3 The fill/position boundary stated in `docs/engine-catalog.md`.
- [ ] 4.4 Lower `maxAllowedComplexity` in `biome.json` to the new maximum.
