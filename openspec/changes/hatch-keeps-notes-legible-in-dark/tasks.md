## Next

Start at 1.1: the measurement across every fill game with notes comes before
any color is chosen (proposal.md says what fails today).

## 1. Measure

- [ ] 1.1 Extend `puzzle/hatch-contrast.test.ts` to every fill game that
      keeps notes: its pencil over its cell surface and each region fill,
      under each stripes color, in both schemes. See it fail on the dark
      pencil (2.68 against 3.92 under stripes 0, 2026-12-11).
- [ ] 1.2 Measure each candidate in proposal.md § "What Changes" against
      both bounds (the stripes' floor of 1.25 on every board and fill, the
      symbol's ceiling), and pick the one that clears both with the most
      margin. Record the figures in a design.md.

## 2. Fix

- [ ] 2.1 Make the change, with the guard green, and look at a striped hint
      step in the dark scheme in the app (a Keen or Solo row with notes).
- [ ] 2.2 The spec delta on `engine-hints`, and `docs/hints-marks.md` §
      "Hatch the line the sentence names" where it states the bounds.
