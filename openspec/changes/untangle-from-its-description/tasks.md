## Next

Waits for lines and loops (`describe-the-whole-catalog` task 1.4) to be
archived, by the owner's order of 2026-12-10 (its design.md § "The
order"): its points joined by edges build on the board that group makes
for tilings that are not a square grid. Then 1.1, which reads that
board's fit first.

## 1. The gap list

- [ ] 1.1 Read the list of `free-form-games-from-their-descriptions`'
      design.md § "Untangle" again against the engine as it then is (the list
      board built), mark each need met or new, order the capabilities, and
      draft `id`, `play`, `deal` and `hint` through the schema. Verify: every
      gap is marked, each draft parses.

## 2. The capabilities and the flip

Tasks are added from 1.1, each capability on a fixture of its own with a
plant for `npm run probe`, its schema text and its guide; the last is the
flip (delete its TypeScript, `npm run flip -- untangle`,
`npm run play-smoke -- untangle`, every difference listed).

## 3. Judged

- [ ] 3.1 Judge the flip (lines removed and added, what it used, the walk and
      the deal against the hand-written), recorded in design.md. Verify:
      `npm run test:hint-sweeps`, then the gate, pass.
