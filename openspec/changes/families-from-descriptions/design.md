## The families

Latin squares, Numbers & letters, Marking squares, Lines & loops, Regions,
Moves & plans, Sliding into order, Hidden answers. `freedom` decides the last
three and `produces` the rest (`src/describe/catalog/family.ts`).

Declined: keeping "Placing objects" as a second label read off a piece's look,
which would put a game under two chips; and naming families by hand, as before.

"Moves & plans" is the largest, and no capability yet splits it in a way a
player would name.

## The map

- **Laid out when the descriptions are compiled**, not in the browser: the app
  draws paths, and a player's phone does no layout.
- **Places are stable.** Countries start from written places and cells from
  places their ids give, so a new game moves its neighbors a little.
- **A search is answered with a list** (owner, on seeing it), since a player who
  types a name wants the puzzle and not its place.
- **Dimmed, never moved.** A filter dims the puzzles it leaves out,
  so a player learns where things are.
- **No chips on the map** (owner, on seeing it): the countries say the same.
- **A narrow window opens the map on the families' names**, and pressing one
  shows it close up (owner, on a phone). The country shown is in the history
  entry, so Back undoes it and coming back from a puzzle restores it.
- **The list stays, and the map is what every window opens on** until the list is
  chosen (owner).
- **A capability is drawn once two cards have it and it has a player's word**
  (`labels.ts`). Those that tell a player nothing are listed there as left out,
  so a new one is always decided on.
