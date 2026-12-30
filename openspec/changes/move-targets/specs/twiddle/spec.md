## MODIFIED Requirements

### Requirement: Status bar: The Twiddle status bar shows a move count that never resets

The status bar SHALL show the move count, which never freezes and never resets,
with the `(par K)` suffix on a board dealt by `K` shuffling turns. It SHALL read
`Moves: N`, or `Moves: N (par K)`.

#### Scenario: The count keeps running after a win

- **WHEN** a rotation executes on a board that is already solved
- **THEN** the move count shown is one higher than before
