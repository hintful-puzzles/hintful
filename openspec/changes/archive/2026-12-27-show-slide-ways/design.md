## Context

Read on 2026-12-25; re-check it. Which way a block goes is the formula `lengthwise` in
Slide's description. `play.draw`'s `pieces` (`src/engine/position/pieces.ts`) paints blocks and knows nothing of moves.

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

**Settled (2026-12-25): a double arrow, in the block's own lowlight, along its longest
straight run of squares.** All three were drawn in the app on 7x9 boards:

- The arrow needs no key, and a ring, an outline and stripes all read over it.
- Three grooves along the block read as a texture before they read as a way, and look
  like the hint's stripes.
- A sand and a teal tint with the arrow are found a little faster on a full board. But
  the sand is near the hint's stripes, and the spec keeps hue for the key block and the
  exit ("Look: Only the key block and the exit carry a hue"). Not taken; it is the
  owner's to ask for.

No description says anything for it: any board of `pieces` whose move keeps one to an
axis shows it (`onlyAxis` in `src/engine/position/journey.ts`). The move is asked of the
piece alone with the walls gone too, or a block as long as the board is wide would show
an arrow in any direction.

## Bigger boards

`play.bounds.area.max` is 63, the largest a Lengthwise deal was measured at. Of 400
boards at 9x7 the hint's search kept at most 72,000 positions, of a budget of 600,000,
so there is room above. Each step up is to be measured: the deal's median and worst
time, the positions kept, memory, and how long the shortest ways out are. A bigger board
is worth offering only where it plays differently, with longer or more tangled ways out.

"Any direction" keeps its own bound of 48 squares: at 9x6 its deal ran out of 4 GB.

**Settled (2026-12-25): at most 90 squares, and 8x10 and 9x10 in the menu.** The numbers
are beside the bound in Slide's description. 10x10 takes over twice as long to deal as
10x9 for boards no longer to play. 10x9 has the longest ways out, but the menu's boards
are portrait (`src/guards/orientation.test.ts`), so it is for the Custom dialog. A deal
walks every position its blocks can reach within the hint's budget, so the hint
finishes from anywhere on a dealt board of any size.
