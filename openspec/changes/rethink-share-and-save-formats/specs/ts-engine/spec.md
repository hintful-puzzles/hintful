## ADDED Requirements

### Requirement: A save opens where its moves no longer play

A save SHALL hold, beside its moves, the position at its cursor: every mark the
player made and nothing the board or another mark gives. Where the moves do not
replay, or lead to another position, the game SHALL open at that position with
its time, its help and its solver record, and with no undo to before it, and
the engine SHALL say so. Reading a position SHALL run no rule of the game.

#### Scenario: A move no build plays

- **WHEN** a save holding a move the game no longer reads is opened
- **THEN** the board is as it was left, Undo is not offered, and the engine reports that the moves are gone

#### Scenario: A rule has changed

- **WHEN** a save's moves replay and lead to a board other than the one saved
- **THEN** the board opens as it was left

#### Scenario: The game goes on

- **WHEN** a board opened so is played on, saved and opened again
- **THEN** the moves made since can be undone, and Start over returns to the board as dealt

#### Scenario: A dead board

- **WHEN** a Mines board saved on an opened mine is opened without its moves
- **THEN** it opens as it was before that press, the death still counted

#### Scenario: A save from before positions

- **WHEN** a save holding no position has a move the game no longer reads
- **THEN** it is refused
