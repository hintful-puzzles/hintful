# Proposal

## Why

The owner chose (2026-12-21) to add a game in which ropes hooked round each
other are freed by moving their ends between sockets: a game about
untangling. Beside Untangle, a game called Tangle that is about picking ropes
off a pile in order would be easy to mix up with both. The owner chose to
rename Tangle to Skein, id included, while it was a day old and next to no
saves or links to it existed.

## What Changes

- **Tangle is Skein**: its name, its id (`skein`), its directory, icons,
  spec, cases, pins and save fixture. Its catalog line says "Rope pile
  puzzle", leaving "untangling" to the new game.
- **Compatibility break, approved by the owner**: a save, shared link or
  preference under the id `tangle` no longer opens. No alias is kept: the
  game was public for under a day.

## Capabilities

### New Capabilities

(none: the `tangle` spec is moved to `skein` unchanged but for the name)

### Modified Capabilities

(none)

## Impact

`src/games/skein/`, `openspec/specs/skein/`, `src/assets/icons/skein-*`,
the guards that name the game, and their snapshots.
