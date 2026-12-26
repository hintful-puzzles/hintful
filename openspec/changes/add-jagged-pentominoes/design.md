## Context

The code was read on 2026-12-26; re-check it. Each shape once is built
(`openspec/changes/add-each-once-to-pentominoes`), and its techniques and its faint keys hold
here as they are.

## Measured, 2026-12-26

By a throwaway script, 20 boards a size: a division as the plain game deals it,
then second copies taken off at random while the rest stays joined. "Letters needed" is for
one answer by whatever reasoning, not for the hint's ladder, which will need more.

| Cut from | Regions left, median | Answers with no letter, median | Letters needed, median |
| --- | ---: | ---: | ---: |
| 6x10 | 8 | 45 | 3 |
| 7x10 | 8 | 31 | 2 |
| 8x10 | 9 | 6 | 2 |
| 10x10 | 10 | 4 | 1 |
| 6x10 rectangle, each once | 12 | not counted | 4 |

- **The outline is a real clue**: of the 70 boards that could be cut, 8 have one answer with
  no letter at all.
- 10 of the 80 could not be cut so, a second copy holding the board together; those are drawn
  again.
- **The engine lacks**: a division on a board with holes, walls round squares off the board on
  a board of borders, an ID that says which squares are off, and an outline drawn round them.
  Ascent has all but the first for a board of numbers (`space.grid.outline`).
- **The hint lacks** what the outline teaches: every step now starts from a letter or from
  five squares. New ones would be a pocket whose size says where a wall is, and a nook only
  one shape can fill. The second was too long to follow on a rectangle; a jagged edge leaves
  fewer ways, which is to be measured.

## To decide by measuring

- **How it is a ruleset beside a modifier.** On a jagged board each shape is once always, so
  the modifier is on or has no meaning there (`only` ties one setting to another).
- **The cut.** At random, or toward a smoother or a more jagged edge, and whether an enclosed
  hole is allowed. Smaller and nearer square shows larger squares on a phone.
- **The size the player asks for**: the rectangle it is cut from, trimmed of empty rows and
  columns, or the number of regions. The first is what the engine's sizes are.
- **What the outline teaches**, each a step that says why and none that restates a rule:
  a pocket cut off by a neck, whose size says where a wall is; a nook only one shape can fill,
  with a bound on the ways ruled out, as `everyWay` has.
- **Where the edge is drawn**: the area as a board of its own, not a rectangle with squares
  shaded, so that the shape is seen first.

## Risks

- A board that needs no letter may need reasoning no step gives. The ladder decides the
  letters, so such a board shows some.
- The plain game's walks, and every other board of borders, must not move.
