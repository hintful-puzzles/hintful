## Next

Each mode is a record in its own directory, with its files, its `Ui` slot
(`fill/slot.ts`) and its preferences. The line drag's `stroke` stays on
`FillUi`, being `mechanics/line-drawing.ts`'s own field. Left of section 2 is
2.4, nesting `FillPlay`'s tiling and trace options: the description's keys
stay, so it is the compiled module's shape that moves. Then 3 (with the
position half of 1.2 first) and 4. Of 4.2, the mode files are renamed; the
other bare names (`along`, `alone`, `tie`, `done`, `click`, `picks`,
`changed`) are not.

## 1. Measure and pin

- [x] 1.1 Re-count `FillUi`, `FillPlay`, the `as keyof C` casts and the
      planner chain at HEAD; correct the proposal if they moved.
- [ ] 1.2 (fill half done: `fill/modes.test.ts`) A test pinning today's mode precedence (which mode claims which
      board) and the planner chosen per position game.

## 2. Fill modes as records

- [x] 2.1 The mode record type and registry; `fillGame` iterates it.
- [x] 2.2 Move each mode into its directory with its Ui slot, input,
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
