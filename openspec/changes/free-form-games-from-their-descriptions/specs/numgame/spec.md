## MODIFIED Requirements

### Requirement: Hint: A lost board is refused with the way back

Where the numbers on the board can no longer make the target, the hint SHALL refuse, saying so and that Undo takes the player back to where they could.

#### Scenario: Multiplying away the target

- **WHEN** on `l4dh:100,75,50,25,6,3=952` the player has made 375000 from 100, 75 and 50
- **THEN** a hint says "The numbers left can no longer make the target. Undo."
