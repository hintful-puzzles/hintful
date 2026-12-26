## Measured, 2026-12-26

In the app, 1,200 runs of real hint prose a length and width, each with three references:

| Width, px | 120 to 145 | 150 | 155 | 160 |
| ---: | --- | --- | --- | --- |
| 320 | 12% take a 4th row at 145 | 40% | 77% | 96% |
| 344 | three rows | 0.3% | 5% | 25% |
| 360 | three rows | three | three | 1% |
| 375 to 412 | three rows | three | three | 0.1% at 375, else three |

- A journey's label ("Step 2 of 3") is a row of its own above the sentence.
- The room kept already held the label and three rows at 360 px and more, and four rows at
  320, so no board shrinks.
- A row holds no fixed count of characters, as the letters differ in width.

- With the sample sentence at 150 and no margin, every board is the size it was at 120, at
  all six widths tried, on Bypass 10x10 and Beadwork 6x6.

## Decisions

- **150, and nothing past it** (the owner). A sentence that needs more has two reasons in
  it, or names what a mark shows.
- **The ledger went with the first step**: nothing on it is past 150.

## What is still past it

By the compiler, at the shortest reading: Mines `region` (155 to 184) and `regions` (228 to
255), all three arms of each; Clusters `countFull` and `countShort` where two tiles are alike
(151); Boats `shared` with a hidden number (164); Rectangles `line` with both reasons (163).

By a walk of 1,018 boards of all 77 hinting games, 43,473 steps: Net `sealLock` 195 and
`sealNote` 156, Mosaic `compared.more` 186, Clusters 165 to 184, Pearl `blackPearl` 176 where
it says what the line carries. The pins hold Net `strandLock` 187 and Mines up to 301.

Some more could pass it only at their longest reading, each number of two digits and each list
of three: Ascent `pointers` and `lines`, Rectangles `fit`, and Net's whole trap family. A
`{fit: …}` form is the way to hold those. To list them, print each wording whose `longest` in
`wordingFindings` (`src/describe/lint.ts`) is past the limit.

**Reword, do not trim.** A `long:` gives the reason its wording needs the room, and some of
those are the owner's: Boats `shared` read as unsound without the middle boat's line
(2026-10-22), and Net's bare "seal off" as opaque (2026-09-30). Keep what the reason names
and find the room elsewhere: a mark that already shows a thing, a phrase said once for two
numbers, or a chain said as two steps.
