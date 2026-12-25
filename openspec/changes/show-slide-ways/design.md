## Context

Read on 2026-12-25; re-check it. Which way a block goes is the formula `lengthwise` in
Slide's description. `play.draw`'s `pieces` paints blocks and knows nothing of moves.

## The mark

What other games of the kind do: a grain or grooves along the block (wood, in most), a
double arrow on it, or a color a direction. To be tried in the app, light and dark, and
on a phone:

- **Grooves or a double arrow along the block's way**, in a shade of the block. It must
  read on a bent block, where a line through the box's middle can miss the block.
- **Two quiet hues as well**, one a direction, desaturated. Never alone.

A hint's ring, outline and stripes must stay readable over it, stripes most of all:
grooves are stripes too.

**The way comes from the move and is not stated twice.** The best form is one where a
description says only that pieces show their ways and the engine reads them off the
move (`shift`'s `when`), so that the mark cannot disagree with what a drag does. What a
block could do with nothing in its way is meant, not what it can do now.

## Bigger boards

`play.bounds.area.max` is 63, the largest a Lengthwise deal was measured at. Of 400
boards at 9x7 the hint's search kept at most 72,000 positions, of a budget of 600,000,
so there is room above. Each step up is to be measured: the deal's median and worst
time, the positions kept, memory, and how long the shortest ways out are. A bigger board
is worth offering only where it plays differently, with longer or more tangled ways out.

"Any direction" keeps its own bound of 48 squares: at 9x6 its deal ran out of 4 GB.
