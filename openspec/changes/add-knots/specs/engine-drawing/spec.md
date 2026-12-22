## ADDED Requirements

### Requirement: A stall pauses an animation and skips none of it

Where the frontend was kept from painting, by a move's or a hint's own
computing among others, the next frame SHALL run a move's animation on by at
most a twentieth of a second. The solve timer SHALL count the whole time that
passed.

#### Scenario: A hint applied on a slow phone

- **WHEN** applying a hint takes longer to compute than its move takes to show,
  while the solve timer runs
- **THEN** the move is still animated from its start
- **AND** the solve timer has counted the time it took
