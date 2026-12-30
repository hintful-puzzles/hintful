## MODIFIED Requirements

### Requirement: Status bar: Netslide's status bar reads moves, then the target, then the tiles lit

The status bar SHALL read `Moves: {n}`, then ` (par {t})` where the exact
search finds a line of `t` slides or the params say `t` shuffled the board, the
fewer of the two, then, after three spaces, `Active: {lit}/{w·h}`, the tiles
lit from the source over every tile of the grid.

#### Scenario: A game with a move target

- **WHEN** three slides have been made on a game whose par is 20
- **THEN** the status bar gives three moves, the par of 20, and the number
  of active tiles out of all the tiles

#### Scenario: A board as dealt, with and without a target

- **WHEN** `26dh2vhb49cv1` is opened on a 3×3 grid
- **THEN** the status bar reads "Moves: 0   Active: 2/9" until its par is
  found, and then gives that after the moves
- **AND** opened under `3x3b1m7`, the same params shuffled by 7, its
  par is no more than 7
