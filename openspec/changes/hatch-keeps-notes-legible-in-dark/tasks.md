## Next

**Waiting on the owner** (asked 2026-12-11, with a mock): retune the stripes
(design.md § "What does fit every bar": fainter bands in both schemes, dark
stripes 1 and 2 as pastels, a coverage per color), or halo the glyphs over a
hatch (§ "The alternative that changes the bound's premise"). Then 1.1 and
2.1 on the chosen way.

## 1. Measure

- [ ] 1.1 Extend `puzzle/hatch-contrast.test.ts` to every fill game that
      keeps notes: its pencil over its cell surface and each region fill,
      under each stripes color, in both schemes. See it fail on the dark
      pencil (2.68 against 3.92 under stripes 0, 2026-12-11).
- [x] 1.2 Measure each candidate against both bounds; figures in design.md.

## 2. Fix

- [ ] 2.1 Make the change, with the guard green, and look at a striped hint
      step in the dark scheme in the app (a Keen or Solo row with notes).
- [ ] 2.2 The spec delta on `engine-hints`, and `docs/hints-marks.md` §
      "Hatch the line the sentence names" where it states the bounds.
