## MODIFIED Requirements

### Requirement: Status bar: The Palisade status bar gives the region size

The status bar SHALL say `Region size: {k}` from the first move to the
last: it is the one place the board shows the size every region must have,
and the help sends the player to it. The count of numbers not yet met
follows it while any is left.

#### Scenario: A board in fives

- **WHEN** the 5×5 board `a1b2c2a1g22d2`, in regions of 5, is opened
- **THEN** the status bar reads "Region size: 5   Clues left: 7"
