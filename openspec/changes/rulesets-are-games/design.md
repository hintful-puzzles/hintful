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

## To settle

- **What a ruleset's page is called**: its title, its canonical address, whether
  it is in the sitemap, and its help page (its own controls and hints under the
  group's rules, or a section of one page).
- **What a favorite, the switcher's recent list and "continue" key on**: the
  group's card, with the ruleset last played opened from it.
- **What Loopy's own ruleset is called** beside Animals.
- **How the Custom dialog changes engine** when its Game mode is another game's.
- **Whether a description may extend another**, sharing words and techniques:
  nine of Sheepfold's sixteen technique ids are Loopy's. It serves an author who
  starts from a published game too. Decide it from what the two pairs repeat, once
  both are listed; a move does not wait on it.

## What goes with Ropes

Once Skein is its own game again nothing uses `of-ruleset.ts` but
`deal.starts`, nor the `sticks` segment's `through`, the values by ruleset of
`density`, `length` and `left`, or a choice's `bounds.numbers`. They go, as does
`roping`'s second ruleset. The arrow of a mark near its knot (`arrowTo`) stays.

## Risks

- **Boards of Ropes kept or shared as `mikado` with `R`**, from 8f202d5e9 until
  Skein is back, would not open. Shorten it by doing 1 first, and say so to the
  owner.
- **Skein's saves**: nothing in `src/store/` drops a save for having an id the app
  does not know. Read, not tried: try it with a save made before the merge.
