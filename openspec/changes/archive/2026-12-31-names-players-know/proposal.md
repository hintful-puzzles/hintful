# Games are called what players call them

## Why

Many games here carry a name of their own, Solo for Sudoku or Loopy for
Slitherlink. A player looks for a puzzle by the name they know, and the map
shows seventy names at once. The owner asked (2026-12-31) for the better known
name wherever US and EU trademarks leave it free, in the address too, with the
present name kept as a search alias.

## What Changes

- Each game whose better known name is free to use takes it, unless only
  enthusiasts know that name and the present one is clearer. A name somebody
  holds as a trademark for games is not taken.
- A game's page and its help page are at its name (`/sudoku`), and still open at
  the address they had (`/solo`), which becomes the new one in the address bar.
- The name a game had finds it in the search box.
- A game's id does not change, so saves, favorites, preferences, game IDs and
  links are untouched.

## Impact

- Specs: `app-shell`.
- Code: `src/puzzle/catalog-lookups.ts`, `src/routing.ts`, `src/puzzle-page.ts`,
  `vite.config.ts`, the `catalog:` blocks, and the prose that names a game.
