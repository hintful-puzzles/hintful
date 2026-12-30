## MODIFIED Requirements

### Requirement: Status bar: The Twiddle status bar shows a move count that never resets

The status bar SHALL show the move count, which never freezes and never resets,
with the ` (par K)` suffix, `K` the turns of the line the engine finds, or of
the shuffle where the params state one and it is fewer.

#### Scenario: The count keeps running after a win

- **WHEN** a rotation executes on a board that is already solved
- **THEN** the move count shown is one higher than before
