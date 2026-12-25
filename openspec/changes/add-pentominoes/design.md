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

## What the engine gained

- `pentomino(S)` and `pentominoes(c, n)`, over one table of the twelve
  (`engine/board/pentominoes.ts`), which `add-lits` can add its tetrominoes to.
- A division into pentominoes (`walls.pentominoes`), a clue of an alphabet of its own
  (`letters`), and `play.shapes`: a finished region in its shape's color, and the panel
  of the twelve. The `shaping` fixture holds all of them.
- The hint's term for a step that decides several edges (`supplied: several`) was never
  filled for a board drawn by the shared fill hint, so Palisade, Path and Wordtrail said
  "this edge" of two. Found by reading this game's hint, and fixed for all.

**Soundness is checked on 5x3**, the least board pentominoes tile with no two alike side
by side, since five divides no square board of a checked order.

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

## The hint, measured

By a throwaway script (2026-12-25), its answers compared with the division dealt: 194
boards at 5x5, 6x5, 10x6, 8x10 and 10x10, and no edge set wrong. A clue is hidden while the ladder still
finishes, so "letters left" is what that ladder needs.

**Small steps finish every board.** None of these counts the ways a piece can lie:

- a wall between two groups already walled apart, of more than five squares together, or
  of different letters;
- no wall between two groups of one letter that touch: two alike side by side are one piece;
- a group with one way left to grow grows there;
- a square that would give a piece a shape its letter does not have is walled off;
- a square that would bring a piece beside another of its shape, and with it be more than
  five squares, is walled off.

| Board | Letters left, small steps | and one or two ways, at most 6 ruled out | and one or two ways, any ruled out |
| --- | ---: | ---: | ---: |
| 5x5 | 8 | 6 | 5 |
| 10x6 | 21 | 14 | 12 |
| 10x10 | 36 | 26 | 21 |

(Medians; the first column is from other boards than the other two.)

**The second tier's step is "every way this piece can lie"**: at most two ways left, and
each step says so of one lettered piece. What stops the other ways is on the board: a
letter, a wall, or squares already joined. Without a bound on how many are ruled out, one
step in ten rules out 19 or more; with a bound of 6 the median is 2. The bound costs a
few letters and no board.

**Not used**: pockets whose size is no multiple of five, and pieces with no letter. Both
together save one or two letters more, and the second makes a solve thirty times slower
and its steps rule out a hundred ways.

**The player marks walls and squares joined**, as in Palisade. No step above rests on a
penciled letter.

## Risks

- Players of the game that inspired it dislike large boards under many rules at once, and
  a board with no clear place to begin. So few rules at a time, and small boards first.

## For the owner

- **Is it worth more rulesets?** Section 4's order, or another.
- **The tiers**: Normal shows about a third fewer letters than Easy and asks the player to
  count one or two ways a region can lie. Whether that is a step up, or a chore.
