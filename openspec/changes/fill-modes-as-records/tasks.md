## Next

The mode registry is in (`fill/mode.ts`, `fill/modes.ts`, a `mode.ts` per
directory). Left of section 2: move each mode's other files into its
directory (`scripts/move-modules.mjs`), give each mode its `Ui` slot, move
the mode prefs (`prefs.ts`) into the modes, and nest `FillPlay`'s tiling and
trace options. `cancelDrags` looks one level deep and `SpanDrag` is a
`GridDrag`, so the spans slot needs it to look into slots. Then 3 and 4.

## 1. Measure and pin

- [x] 1.1 Re-count `FillUi`, `FillPlay`, the `as keyof C` casts and the
      planner chain at HEAD; correct the proposal if they moved.
- [ ] 1.2 (fill half done: `fill/modes.test.ts`) A test pinning today's mode precedence (which mode claims which
      board) and the planner chosen per position game.

## 2. Fill modes as records

- [x] 2.1 The mode record type and registry; `fillGame` iterates it.
- [ ] 2.2 Move each mode into its directory with its Ui slot, input,
      render and status hooks: sequence, turning, tiling, spans, follow,
      hubs, parts, then the rest.
- [x] 2.3 Cross-mode name tests (`countsNumbers` and the like) become hooks.
- [ ] 2.4 `FillPlay`'s per-mode options under each mode's key.

## 3. Position planners as a registry

- [ ] 3.1 Planner registry; `positionHint` keeps the shared walk only.
- [ ] 3.2 Planners into `position/planners/`.

## 4. Types and names

- [ ] 4.1 Branded `ClueKind` replaces `C`; the casts deleted.
- [ ] 4.2 One drawing suffix; bare module names renamed.
- [ ] 4.3 The fill/position boundary stated in `docs/engine-catalog.md`.
- [ ] 4.4 Lower `maxAllowedComplexity` in `biome.json` to the new maximum.
