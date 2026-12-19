## Why

Measured 2026-12-18: `describe-check` finds `tentLink`, `treesDone`,
`treeSingle` and `treeDiagonal` of Tents unsound
(`CHECK_GAMES=tents CHECK_AGAIN=1`, a few seconds). They passed before
`e23de9891` (2026-12-11), the first failing commit.

That commit changed what Tents' `link` mark means from
`paired(at, at(v))` to "`at` is a tent beside that tree". `paired` is read
only by the z3 checker; the compiler refuses it, and Check & Save compiles
`means`. An answer's values do not say which tent belongs to which tree.

So a player can link a tent to the wrong one of two trees beside it, and
Check & Save passes the link. `treesDone` then reads that tree as served and
may tell the player to mark grass where its tent goes. This follows from the
techniques' statements and the checker's verdict; it has not been reproduced
in the app.

The gate did not ask for a new verdict: the fingerprint in `soundness.json`
did not move when `means` changed.

## What Changes

- A technique's fingerprint covers what the marks it reads mean, so such an
  edit makes the verdict due. See it fail on this case.
- Tents' hint no longer draws a false conclusion from a link Check & Save
  passes. Check & Save judges the link (owner, 2026-12-19).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `described-fill-game`: a technique is sound on every position Check & Save
  passes; an unjudged mark is refused.
- `description-formulas`: `paired(a, b)`, a mark judged over the marks
  together.

## Impact

`src/describe/soundness.ts`, `soundness.json`, the Tents description, and
`research/technique-check/describe-check.ts`.
