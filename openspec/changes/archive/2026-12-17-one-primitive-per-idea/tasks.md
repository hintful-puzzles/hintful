## 1. One drag primitive

- [x] 1.1 Re-list the machines (input modules handling `LEFT_DRAG` /
      `RIGHT_DRAG`); write down what each tracks.
- [x] 1.2 Grow `GridDrag` in `engine/input/pointer.ts`: button, anchor,
      current point, left-the-anchor, cancel; tests on a small description.
- [x] 1.3 Adopt it in the fill machines, one per commit, probes run on
      their games and each drag tried in the app.
- [x] 1.4 Adopt it in the position machines, the same way.

## 2. One segment codec

- [x] 2.1 An ID parity harness: every game's example IDs and a sweep of
      fresh deals, encoded and decoded, compared before and after.
- [x] 2.2 Move the `SegmentKind` registry where both families read it.
- [x] 2.3 Position's segments become registrations; `decodePosition` and
      `encodePosition` read the registry.

## 3. Tiling and aim

- [x] 3.1 Compare `fill/tiling/geometry.ts` with `position/tiling.ts`, and
      `fill/aim-drag.ts` with `position/aim-input.ts`; move any shared
      part; record the finding in design.md.

## 4. Close

- [x] 4.1 `docs/input.md` and `docs/engine-catalog.md` name the primitive
      and the registry; lower `maxAllowedComplexity` to the new maximum.
