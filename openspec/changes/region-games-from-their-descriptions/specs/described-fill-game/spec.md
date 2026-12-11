## ADDED Requirements

### Requirement: A division sampled as walls is mended until the ladder finishes

Where a fill game's answer is a partition sampled as walls, the deal SHALL
mend a division its ladder leaves unfinished by dividing again, whole, the
parts round where the ladder stopped, keeping each step unless it leaves
the board further from finished, so that a board whose random divisions
the ladder almost never finishes is still dealt. A mended part SHALL keep
the size the division gives it. Each flip of
`region-games-from-their-descriptions` refines this with what its game
adds.

#### Scenario: A 9x9 Palisade board is dealt

- **WHEN** a 9x9 board in parts of three is dealt at the lowest tier
- **THEN** a division is returned whose walls the ladder places every one
  of, every part three squares, within the deal's bar

### Requirement: A group the walls close off is read as one region where the description says

Where a fill game's answer is a partition as walls, its description SHALL
be able to state when a group the walls close off is a single region. The
live errors SHALL read every open edge inside such a group as no wall, so a
number it cannot meet, or a wall inside it, shows at once; and the board
SHALL shade such a group finished where no rule breaks in it, judged on its
own, so an error in a neighbor does not take the shade from it.

#### Scenario: A row of three is walled off with a wrong number inside

- **WHEN** walls alone close off three squares in a row, regions holding
  three, and the middle square's number says 3 while it has two walls
- **THEN** the number shows broken, though the two edges inside the row
  are unmarked
- **AND** the row is not shaded finished, while a closed row beside it
  whose rules hold is

### Requirement: A described status line states a size

A fill game's description SHALL be able to state its status line as text
naming the board's sizes, each replaced by the board's own (Palisade's
`Region size: {k}`), shown before the count of clues left where the board
has one.

#### Scenario: A board's status line names its region size

- **WHEN** a board of regions of five is played
- **THEN** its status line says `Region size: 5`
