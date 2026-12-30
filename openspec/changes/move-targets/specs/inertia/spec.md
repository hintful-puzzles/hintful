## MODIFIED Requirements

### Requirement: Status bar: Inertia's status bar

Inertia's `statusbarText` SHALL give the remaining gem count, or `DEAD!` when
dead, then the slides made with their par, and a running deaths tally, and no
gem count once none remains. The words that open the bar on a finished board, or
after Solve, are the engine's and the same in every game. The deaths tally SHALL
be incremented only for a death caused by a move the player just made on an
unfinished board, so that undoing and redoing a fatal move does not re-count it.

#### Scenario: The slides are counted

- **WHEN** a board of two gems that one slide collects is opened
- **THEN** the bar reads `Gems: 2   Moves: 0 (par 1)`

#### Scenario: Undo and redo do not re-count a death

- **WHEN** the player dies, undoes the fatal move, and redoes it
- **THEN** the deaths tally still reads 1

#### Scenario: The last gem is collected after a death

- **WHEN** a player who has died once and undone it collects the last gem
- **THEN** the bar reads the engine's completion words, the moves and then
  `Deaths: 1`, with no gem count
