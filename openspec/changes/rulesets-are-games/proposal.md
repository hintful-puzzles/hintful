## Why

The owner (2026-12-24) asked for "a future game's move between a full game and a
ruleset to be only at the game metadata level, without touching the engine code
at all", and approved the shape below, with the tidying it calls for, "especially
anything that would fit to make things more dynamic later if we add the authoring
interface" (`vision-authoring-platform`).

Today a ruleset lives inside one description, so one compiled game must hold both
puzzles. Folding Skein into Mikado touched 13 engine and compiler files on the
day this was written, for a puzzle that already compiled whole as its own game,
and cost its players their saves.

## What Changes

- **A game may be listed as a ruleset of another by its `catalog:` block
  alone.** It stays a whole game with its own description, id, saves,
  preferences, links and address. The app shows the group as one: one card, one
  Type menu with a section a ruleset, the Custom dialog's Game mode, one set of
  rules in the help.
- **Skein returns as Mikado's ruleset Ropes** under its own id, so what a player
  had of it opens again. What the merge gave the engine for it goes.
- **Sheepfold becomes a ruleset of Loopy** the same way, in place of the modifier
  `sheepfold-into-loopy` planned. Its page, saves and links stay.
- **The app reads the catalog through one module of lookups**, so the list of
  games is no longer a constant every reader indexes.
- Rulesets stated inside a description stay for those that share its board and
  differ by a rule.

## Not in this change

- Modifiers: a rule that goes with a game's other settings shares its board.
- A registry, a sandbox or loading a game at runtime: parked with the vision.

## Capabilities

### Modified Capabilities

- `mikado`, `skein`, `loopy`, `sheepfold`, `described-position`,
  `described-fill-game`, `description-formulas`, `engine-params`, and the
  app's capabilities for the catalog, the Type menu and help. Named exactly with
  the deltas.

## Impact

`src/describe/sources.ts`, `src/describe/help-page.ts`,
`src/engine/contract/catalog.ts`, `src/puzzle/main/`, `src/screens/`,
`src/components/`, `src/dialogs/`, `src/routing.ts`, the two games' descriptions.
No code of the engine that plays a board.
