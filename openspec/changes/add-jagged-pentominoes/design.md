## Context

Built and measured on 2026-12-26. The idea is the owner's: a board divided as the plain
game's, the second copies taken off, so that the board's outline is itself a clue.

## Decisions

- **A ruleset, Rectangle or Jagged** (`cut`, written `j`), which always has Each shape once
  on. So that modifier's techniques and faint keys hold as they are, its box shows as set in
  the Custom dialog, and a title says "Jagged: 6x10 Easy" and not "each once" too. Params
  need not say the `o`.
- **The size asked for is the grid it is cut from**, and a board that does not reach all four
  sides is drawn again, so the size is true.
- **Cut at random, round no hole.** Cutting toward a smoother or a more jagged edge keeps
  fewer divisions at the larger sizes and makes no plainer a clue. Of 200 divisions a size,
  kept at random and round no hole: 141 at 6x10, 104 at 8x10, 71 at 10x10, 36 at 10x12. So a
  grid is at most a hundred squares.
- **A square off the board is a dealt clue**, `hole`, a wall on each of its sides, which the
  edge's domain fixes from the start. The board keeps its rectangle of squares, so nothing
  that numbers squares or edges changed. The alternative, a space without them, would have
  made every reader of `y * w + x` ask first.
- **The outline is drawn as the grid's rim is**, the inner half of a wall. Drawn as a wall
  between regions it was heavier inside the grid than along its sides.
- **A shape held near the edge goes to the nearest place it fits**, up to two and a half
  squares off, drawn there as it is held. At one and a half, a shape held by touch, which
  floats above the finger, often showed nowhere.
- **The sixty squares that bound Each shape once** are the division's own refusal now and not
  the flag's, since a Jagged board is not held to them.

## What the outline teaches

Three Easy steps on one idea, on a Jagged board alone so that the plain game's boards and
hints do not move: the squares one region alone joins to the rest are filled in fives.

- `pocketSmall`: fewer than five are all in that region.
- `pocketWhole`: five, ten or fifteen are none of them in it.
- `pocketOver`: of any other number some are, across the one way in.

Each asks for squares on the region's other side too. Without that they fired on a group
closed in with all its squares, and on a region that is itself the dead end, where nothing is
"behind" it: a reader who had not written them found three such in thirteen, with every count
and conclusion true. Asking for it cost no letter.

**Dropped, measured over 20 boards a size**:

- A nook without a letter that one or two shapes can fill, of all twelve. With at most eight
  ways on the bare board it took Normal from 0.60 letters a region to 0.58 at 6x10; to help
  at 8x10 (0.53) it needed up to sixteen ways, too long to follow.
- A region that reaches fewer than five squares without the one beside it: it saved none,
  since the pockets already cover it.

## Measured, 20 boards a line, letters shown

| Cut from | Regions, median | Easy, a region | Easy without the pockets | Normal, a region | Deal, median / most |
| --- | ---: | ---: | ---: | ---: | ---: |
| 6x10 | 8 | 0.81 | 0.90 | 0.60 | 45 / 102 ms |
| 8x10 | 10 | 0.74 | 0.84 | 0.60 | 81 / 195 ms |
| 10x10 | 10 | 0.63 | not run | 0.54 | 155 / 461 ms |
| 6x10 Rectangle | 12 | 1.50 | | 1.16 | 47 / 58 ms |

The plain game's hint walks are the ones it had, step for step
(`hint-walk-fingerprint`), and its IDs and saves are read as they were.

## Found on the way

The soundness checker took the walls round a square off the board as possibly undecided, a
position no board has, and called `pocketSmall` unsound on one. It now takes an edge its
domain leaves one value as placed, as the board does. That only rules positions out, so the
verdicts recorded for other games stand.

## For the owner

- Is it the game you had in mind, and is it worth keeping beside the plain one?
- The steps about squares behind a region would be as true on a Rectangle, once walls close
  some in. They are left off it so that the game you accepted does not change. Should they
  be there too?
- The ground round the board is a close gray to an empty square, so the heavy outline does
  the work of showing the shape. Is that enough?
