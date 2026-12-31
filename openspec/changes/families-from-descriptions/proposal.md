## Why

The owner asked (2026-12-31) whether the capabilities could replace the home
screen's hand-given categories, "Placing objects" among them, and for a picture
of the games and what they share. Shown a map of both, they chose to have the
map on the main page and the computed categories in place of the old ones, and
asked that both be easy to keep up as each new game is added.

`freedom` and `produces`, which every description states, put 62 of the 77
cards where their hand-given `family` did (measured 2026-12-31).

## What Changes

- A card's family is read by the compiler off its description, and
  `catalog.family` goes. An answer with no family is refused by name.
- Eight families replace nine. "Placing objects" goes, and a search for the old
  words still finds the games.
- Net, Rubber Bands and Wordtrail say they produce lines, and Subsets numbers:
  each said regions.
- The home screen shows the catalog as a map or as a list, under the same
  filters, and answers a search with the list. The map is laid out by `npm run describe`, so a
  described game is on it.
- `npm run describe` names each capability that a new game has made a shared one
  and the map has no word for, and a test holds that there is none.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app-shell`: the families are computed, and the home screen has a map.

## Impact

What a player sees on the home screen. No save, link or existing preference
names a family; the view chosen is a new common setting. `src/describe/catalog/`,
`src/engine/contract/`, `src/components/catalog-map.ts`,
`src/screens/home-screen.ts`.
