## Next

Done. Nothing waits on the owner.

## 1. Measure and shape

- [x] 1.1 Re-run the query in proposal.md, and list each mode-keyed branch by
      what it does (state, edit, answer, text, settle, capability test). A test
      of a capability that is not a mode stays.
- [x] 1.2 Write the hook set on `FillMode` in design.md, from that list.

## 2. Modes own their board

- [x] 2.1 Board state in a keyed slot per mode; `FillBoard` and `Edit` lose
      their one-mode fields.
- [x] 2.2 `applyEdit`, answer fill and judging, text copy and settling call
      the mode's hook; the branches go. Made as one commit: the modes share the
      registry, so no one of them moves alone.

## 3. Marks

- [x] 3.1 One record per kind of mark (board field, edit, judge, clear);
      `FillMistake.kind` and `clearMistakes` derive from them. Plant a mark
      kind with no judge and see the compile fail.

## 4. Modes that may share a board

- [x] 4.1 Derive the refusal from `FILL_MODES`; delete the lists in
      `describe/fill/lines.ts` and `turns.ts`. A description with `turns` and
      `follow` is refused.

## 5. Close

- [x] 5.1 The query in proposal.md finds none outside capability tests;
      `docs/engine-catalog.md` says how a mode owns its board.
- [x] 5.2 The save guard passes; run the app on one game of each mode.
      Done 2026-12-19: net, ascent, loopy, signpost, spokes, bridges, path,
      map, abcd and lightup.
- [x] 5.3 Lower the function-shape caps to the new maxima.
      Measured 2026-12-19: other code still reaches both (complexity 40,
      lines 80), so they stay.
