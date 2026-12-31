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

## To decide while building

- **Other orders.** Recently played is the likely third: the app already keeps when
  a game was last opened. Nothing that scores or counts play
  (`docs/doctrine.md`, no progression features).
- **Whether the order is kept.** The view is kept and the filters are not, because a
  forgotten filter looks like missing games. An order hides nothing, so keeping it
  is the default answer.
- **What a search does with it.** A search ranks its results by how well they match;
  that ranking should win while there is a search.
