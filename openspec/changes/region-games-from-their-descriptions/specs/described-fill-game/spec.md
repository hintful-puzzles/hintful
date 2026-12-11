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
