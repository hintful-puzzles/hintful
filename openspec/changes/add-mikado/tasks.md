## Next

Task 1.1: generalize the wait marks' blockers, with Thrums kept green. No
question for the owner is open. When Mikado plays, the owner accepts it, as
they asked for it by name.

## 1. Waits off the grid

- [ ] 1.1 `play.waits` names a `blocks(a, b)` definition; the mistake check,
      the snag, `follows`' next blocker and the compiler's checks read it.
      Thrums states its own, and `module.wayOut` derives from it or goes.
- [ ] 1.2 A piece may be a single place of a list board: `pathsOf`,
      `toggleWait`, `waitsLeft`, `wait-input.ts`'s place lookup, and
      `leavesWhole`, which still accepts Thrums' paths.
- [ ] 1.3 Thrums' cases, hint pins and save fixtures pass unchanged.

## 2. The segments board and the scatter deal

- [ ] 2.1 `draw: segments`, painted in stacking order with halos, colors
      from `spreadColors`, knots and arrows, the held-stick trace, and a
      chain's one-at-a-time exit.
- [ ] 2.2 The topmost-segment `TargetGeometry` for taps, and `look.ts` no
      longer requiring `puts` there; keyboard stepping by direction and Tab.
- [ ] 2.3 `deal: scatter`, with its margins and angle bound.
- [ ] 2.4 A capability fixture under `src/engine/testing/fixtures/` for
      2.1-2.3, with waits on.

## 3. Mikado

- [ ] 3.1 `src/games/mikado/`: description, plants, cases; first verdict.
- [ ] 3.2 Measure the deal rate and the cover graph's depth by size; choose
      the size menu.
- [ ] 3.3 Help page, the game's spec, icons, first save.
- [ ] 3.4 Play it in Chrome with mouse, touch and keyboard, and ask for a
      hint at each stage; a subagent reads the hints against the board.
- [ ] 3.5 File `add-tangle` with the curves design (Voronoi corners as
      waypoints, splines through them), then archive this change.
