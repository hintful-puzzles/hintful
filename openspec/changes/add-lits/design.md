## Context

Nothing is prototyped. What is said of the code was read or inferred on 2026-12-25:
re-check it.

## What it can share

- **Norinori's deal**: the answer first, then a region grown round each piece and mended
  until the board finishes at the tier (`deal.grow`).
- **Range's and Singles' joined squares**, for the shaded squares in one piece.

## What the engine lacks

- A sampler of four-square pieces, no two of one shape side by side, all joined and with
  no 2×2.
- A formula for the shape of a piece, whichever way it lies, and for the places a piece
  can still lie in a region.

## Questions for the prototype

- **Do the boards finish without trial?** The one public generator found
  (<https://github.com/sen-ltd/lits>) checks for one answer, and its strongest rules try a
  piece and look for a contradiction. A tier here needs reasons a person can hold: a
  square every place left covers, a square none does, a piece that would close a 2×2 or
  cut the rest off. A place ruled out by its shape needs its neighbor's shape known.
- **How are the places left shown?** A hint uses only marks the player can make, and
  "the three places left" is no mark. It may have to rest on squares alone.

## Risks

- Too much trial for a clear hint. If only small or dull boards finish without it, stop.
- It may feel like Norinori with a longer rule.
