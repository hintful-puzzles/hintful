## Why

The owner (2026-12-24): "I also feel that Skein should possibly be a ruleset of
Mikado", and that what matters is that the collection is consistent. The rule it
is consistent with was adopted on 2026-10-31 (`docs/new-game.md` § "Before you
start"): two games whose techniques each stay sound in the other are rulesets of
one. Skein's moves, finish, losing and freedom are Mikado's word for word
(compared 2026-12-24). What differs is the pieces, curves with dots for straight
sticks, and how a player reads which piece lies on top.

The owner approved the merge and its cost (2026-12-24).

## What Changes

- Mikado gains a second ruleset. The two are **Sticks**, today's Mikado, and
  **Ropes**, today's Skein. "Skein" becomes a search alias of Mikado.
- A Mikado game ID, save, link or preference of today opens as before and is
  written as before: Sticks is the default and writes nothing.
- **Compatibility break, approved by the owner**: Skein's page, icon and catalog
  entry go, and its saves, links, favorites and preferences no longer open.

## Capabilities

### Modified Capabilities

- `mikado`: the ruleset, and what the `skein` spec says of ropes.
- `described-position`: a board whose pieces' shape, look and deal a ruleset
  chooses.

### Removed Capabilities

- `skein`: its requirements move to `mikado` or go.

## Impact

`src/games/mikado/`, `src/games/skein/` (deleted), `src/engine/position/` (the
sticks drawing, the pile deal, the `sticks` ID segment), `src/describe/`, the
guards and fixtures that name Skein, the help page and icons.
