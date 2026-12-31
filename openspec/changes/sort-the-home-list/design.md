## What the code says, 2027-01-01

- `listedIds` in `src/screens/home-screen.ts` gives the list by name, narrowed by
  the filter, the family chip and the search. The map has an order of its own, so
  the selector belongs to the List alone.
- **Nothing records when a game was added.** The day its description entered git
  is not it: a ported game's was written later than the game (ABCD's says
  2026-10-30). The date goes in `catalog:`, required, so a new game cannot leave it
  out, and is filled in once from the day each game first shipped. The
  games lived under `src/native/games/` before 2026-08-02, and history has to be
  followed there.

## Decided while building

- **A date is the day players first had the game here.** The original collection
  has the day the app began (2025-05-09) and the unreleased one the day it was
  merged (2025-12-22). A game that was hidden as unfinished has the day it was
  finished: Group, Sokoban, Slide, Crossing, Seismic. Separate and every game since
  has the day it was added.
- **A game listed as a ruleset of another has no date.** Nothing would read it: the
  list shows cards, and Slitherlink at the top for a new ruleset would say that
  Slitherlink is new.
- **Three orders: name, newest first, recently played.** The third is the
  quick-switch's, by when a game was last played and not opened. Nothing scores or
  counts play (`docs/doctrine.md`, no progression features).
- **The order is kept.** The view is kept and the filters are not, because a
  forgotten filter looks like missing games; an order hides nothing.
- **A search ranks its results by how well they match**, so the selector is away
  while there is one, as the family chips are.
