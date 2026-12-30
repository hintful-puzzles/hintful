## MODIFIED Requirements

### Requirement: Status bar: Sixteen's status bar counts the moves

`statusbarText` SHALL return "Moves: N", `N` being the moves made on the board
shown, with ` (min M)` after it where the exact search finds a shortest line of
`M` moves from the board as dealt, and ` (par K)` where it finds none, `K` the
moves of the line the engine finds, or of the shuffle where the params state one
and it is fewer. A Solve SHALL count as one
move, and the target SHALL not be said after it.

#### Scenario: A board shuffled by ten moves

- **WHEN** a 3×3 board dealt with `m10` is opened and its target found
- **THEN** the status bar gives the moves of a shortest line as `min`, no more
  than ten
- **AND** after Solve the game's part of it reads "Moves: 1"
