# Design

## Context (read 2026-12-24)

- A description compiles to one `Game` (`positionGame` or `fillGame`), loaded by
  id (`src/generated/game-loaders.ts`).
- A page is one `Puzzle`, a worker holding one game (`Puzzle.create(puzzleId)`),
  under a `GameSession`. Saves, autosaves, kept boards, preferences and addresses
  are keyed by that id.
- The catalog is written from the descriptions (`indexFiles`). Its readers index
  `puzzleDataMap` or walk `puzzleIds`: `git grep -n "puzzleDataMap\|puzzleIds"`.

## Decided

- **A ruleset is a game with other metadata.** `catalog:` is either a game's entry
  or `ruleset: { of: <game>, name, rule }`. The game it is listed under states the
  name and rule of its own puzzle the same way. Turning one into the other edits
  these blocks and nothing else. A test holds that by doing it to a fixture.
- **The id never changes**, listed either way: it is what a player's data is kept
  under. So a move never breaks compatibility.
- **Choosing a type of another ruleset goes to that ruleset's page**, whose title
  and card are the group's. Each ruleset keeps its board as an autosave, so going
  back finds the one left. The engine never holds two rulesets.
- **No nesting**: a ruleset is of a game that is not one.
- **Rulesets inside a description stay, and the two kinds look the same** to a
  player. The rule for choosing, which goes in `docs/new-game.md` § "Before you
  start": a rule that goes with a game's other settings is a modifier; a puzzle
  that shares the board and most techniques is a ruleset in the description; one
  that brings pieces, marks, a deal or a hint of its own is a game listed as a
  ruleset.
- **Sheepfold is a ruleset though it only adds a clue** (the owner,
  2026-12-24): as a modifier, three kinds of mark would have to live on one board.
  The cost is its own tilings and tiers, with no switch on any Loopy board.
- **The catalog is asked, not indexed.** Lookups (a game's entry, its group, the
  cards, whether an id is known) in `src/puzzle/main/catalog.ts`, and no other
  module reads the generated map. A list that grows while the app runs, which the
  vision needs, then changes one module.

## Settled while building 1 (2026-12-24)

- **A ruleset's page** keeps its own address, its canonical and its place in the
  sitemap: it is another puzzle, and links to it exist. It is headed by the card's
  name; the browser's title, its help page, its first-open card and its saves in a
  list say "Mikado: Ropes".
- **Its help is its own page**, its rules, controls and hints as they were, and
  each page of a group lists every ruleset's rule. One page would mix the controls
  of two games.
- **A favorite, a recent game and one in progress are kept by the game's id** and
  shown by the card where any of its games has it (`src/store/cards.ts`), so
  listing a game either way loses nothing. The card opens the game last opened or
  played, which a new `lastOpened` in a puzzle's settings says.
- **Another ruleset's presets and Custom fields are asked of a second puzzle**, a
  worker with no board (`src/puzzle/main/other-rulesets.ts`), not written at build
  time: a game that arrived while the app ran would answer the same way.
- **A type chosen on another ruleset goes in the address as `choose`**, not `type`:
  a type link leaves the game in progress alone and deals beside it, where a choice
  does on the page it reaches what that page's own menu does.
- **A game's own rulesets come before those listed under it**, at the same places,
  so a game that states rulesets may have others listed too. The compiler writes
  them into the catalog, as the page of a listed one must name them without loading
  their game.
- **The label leaves the ruleset off where its words say it**: "20 ropes", not
  "Ropes: 20 ropes".
- **`collection`, `aliases` and `similar` stay a listed game's own**: Sheepfold is
  no part of Simon Tatham's collection though Loopy is.
- **Preferences stay each game's own**: a preference is a field of one game's
  description.

## Settled while listing Sheepfold (2026-12-24)

- **Loopy's own ruleset is Numbers**, beside Animals. The two `catalog:` blocks were
  the whole of the move.
- **A game's own menu section says whose it is** ("Numbers: More..."), as the headings
  of the menu are one level.
- **A description does not extend another for now.** Measured over the values of the
  two descriptions, by path: of Sheepfold's help 2% are Loopy's and of its
  techniques 23% (four of twelve the same whole), and of Skein's help 2% are
  Mikado's. What repeats whole is the rules, moves and shape, a few lines each. The
  words, which are most of a description, differ by design. A technique two games
  share has a home already, a library. Ask again of a pair that repeats its words.

## What goes with Ropes

Once Skein is its own game again nothing uses `of-ruleset.ts` but
`deal.starts`, nor the `sticks` segment's `through`, the values by ruleset of
`density`, `length` and `left`, or a choice's `bounds.numbers`. They go, as does
`roping`'s second ruleset. The arrow of a mark near its knot (`arrowTo`) stays.

## Risks

- **Boards of Ropes kept or shared as `mikado` with `R`**, made between 8f202d5e9
  and Skein's return on the same day, do not open.
