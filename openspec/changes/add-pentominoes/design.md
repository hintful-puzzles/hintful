## Context

Researched on 2026-12-25; what is said of the code is to be re-checked. `add-lits`
needs the shape of a region too: whichever comes first builds it for both.

## Decisions

- **The answer is the walls**, as Palisade's. A finished piece's shape follows from them.
- **Nothing of The Artisan of Glimmith is copied**: not its name, its rules' names, its
  stained glass, icons, map or levels. The rules themselves and the twelve letters are
  common. Grant Fikes is credited for ruleset 1, as About credits others.

## What it can share

- Palisade and Separate: walls on edges, regions grown and kept apart, equal regions
  sampled. `deal.onceEach`, which only Separate names, is ruleset 3's rule.
- Rectangles is the nearest model for the reasoning: the places a clue's piece can lie,
  the squares all of them cover, and the squares only one can reach.
- Galaxies' note in a square, for a letter the player pencils in.

## What the engine lacks

- The places a pentomino can lie over a square, given the walls and lines drawn.
- The shape of a region, whichever way it is turned or mirrored.
- A sampler of a division into pentominoes that keeps the shape rule.

## The deal, measured

By a throwaway script, checked against the 63 ways the twelve can lie and the 2,339
tilings of 6x10. "One place" is finishing by taking, again and again, a square that
only one place can cover:

| Board | Clue | Dealt | Finish so, every clue shown | Clues left, median |
| --- | --- | ---: | ---: | ---: |
| Apart, 5x5 | letters | 40 | 40 | 5 |
| Apart, 10x6 | letters | 15 | 15 | 13 |
| Apart, 10x10 | letters | 40 | 40 | 23 |
| Each once, 10x6 | letters | 15 | 15 | 11 |
| Each once, 10x6 | walls counted | 40 | 38 | 19 |
| No shape rule, 10x6 | walls counted | 12 | 4 | 29 |

The letter boards took under 50 ms at the median. Any one answer, by whatever
reasoning, left 8 letters on the 10x6 boards and not 13, so there is room for harder
tiers.

## Questions for the prototype

- **Can the hint be followed?** "Only one place is left" is no reason where forty others
  were ruled out unseen. Count how many places each step rules out, and by what: a wall,
  another letter, a square left over. Then see how many boards finish by smaller steps
  about squares and edges: a piece that must grow this way, a square no other piece can
  reach, a pocket whose size is no multiple of five, two letters that cannot be one
  piece.
- **What does the player mark?** Walls, lines that join two squares, and a letter
  penciled into a square, if the hint needs to rest on one.

## Risks

- The hint, above. It decides whether this is built as described.
- Players of the game that inspired it dislike large boards under many rules at once, and
  a board with no clear place to begin. So few rules at a time, and small boards first.
