# Design

## Traits beside capabilities

`src/describe/capabilities.ts` is what a second game could adopt, and the
fixtures and the count of single-user capabilities rest on it. What the rules
ask is another thing, so it is read apart (`src/describe/catalog/traits.ts`) and
the two are joined only for the map.

A trait is a shape in the formulas, never a field a description states, so a new
game has its traits by being described and none can disagree with its rules.

## Opening a puzzle

The cell stays a link, so a new tab, a long press and the address still work;
its first press chooses. The chosen cell is drawn as a Play button, since that is
where the player is looking and will press next. A card beside the cell would
cover what has just lit up, and a button above the map can be scrolled away. It
keeps the puzzle's picture, which is what a player knows the puzzle by.

## Words as large as their cell has room for

A cell is any convex shape, so `src/components/cell-fit.ts` tries the shape for
where the picture and the words can stand and how large, and how to break a
name. Every name had one size before, too small on a phone and at 1100 pixels.

## What is pressed is in the history entry

Coming back from a puzzle shows the map as it was left, so a player can go on
from there. Pressing replaces the entry and adds none: Back leaves the map, as
before.

## Near what is shared, across a border too

The cells of a country trade places to shorten the distance from each puzzle to
what it shares. Only what stood in the same country counted, so nothing drew
Kakuro toward Calcudoku's side. Each country is now laid out twice, the second
time against where the others' cells stand. Over the 276 links (2027-01-02) the
mean length fell from 293 to 251 units, and that of the 73 across a border from
648 to 420. More rounds changed nothing.
