## MODIFIED Requirements

### Requirement: Hint: Slide has a hint that says why its move is the one to make

Slide SHALL have a hint. Each step SHALL offer a move on a shortest line to
the exit, ring the block it moves, stripe where it goes, and say what the
move is for: the later move that needs the room it makes, outlining that
block, or for the key block, the fewest moves left from where it lands. A
request SHALL offer the moves up to and including the key block's next one.

#### Scenario: A hint on a dealt board

- **WHEN** a player presses Hint on a freshly dealt Slide board
- **THEN** a step rings a block, stripes where it goes, and says what the
  move frees space for

#### Scenario: Room made is room needed

- **WHEN** a step says its move frees space the outlined block needs
- **THEN** that block has a later move in the plan which cannot be made if
  this move is left out

#### Scenario: The key block's count is the fewest

- **WHEN** a step moves the key block and says it can be out in N moves
- **THEN** N is the fewest moves to the exit from the board the move leaves
