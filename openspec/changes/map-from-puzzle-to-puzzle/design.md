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
its first press chooses. The second press, and **Open**, go where it links.

## What is pressed is in the history entry

Coming back from a puzzle shows the map as it was left, so a player can go on
from there. Pressing replaces the entry and adds none: Back leaves the map, as
before.
