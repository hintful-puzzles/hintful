## MODIFIED Requirements

### Requirement: Generation: An Unreasonable Filling board is a full board with clues hidden while one answer is proved

Filling's Unreasonable boards SHALL be dealt by the engine's deal
(`engine-difficulty`, "The engine deals the Unreasonable board of a game that
searches"): numbers are hidden from a full board while the search still proves
one answer, each region of the answer tried whole before any square of it is
tried by itself.

#### Scenario: The smallest boards carry the tier

- **WHEN** an Unreasonable 1×2, 2×2, 1×5 or 2×3 board is dealt
- **THEN** it is dealt, and the lowest difficulty that solves it is
  Unreasonable

### Requirement: Generation: A Filling board is Easy where the solver and the hint both finish it

A board SHALL count as Easy where the ladder its description states, which
the hint walks, finishes it, and as Unreasonable where it has exactly one
answer that the ladder does not reach.

#### Scenario: A board that needs search opens as Unreasonable

- **WHEN** a 5×5 ID whose board has one answer the solver does not reach is
  entered with no difficulty letter, with `de`, and with `du`
- **THEN** each opens, and the board's params read `5x5du`

### Requirement: Solver: Filling's search assumes each number an empty square can still take

Filling's search for a clue set's answers SHALL be the engine's, over the
ladder: where it stops, it takes the empty square with the fewest numbers
left and assumes each. Its budget SHALL be 2,000 positions, and SHALL NOT be
lowered: a board already dealt, which a saved game holds, loads only within
it.

#### Scenario: The search tells one answer from several and from none

- **WHEN** the search runs on a board the ladder finishes, on a 5×5 with one
  answer that it does not reach, on an empty 3×1 and on a 3×1 of three 2s
- **THEN** it reports one answer for the first two, several for the third and
  none for the fourth

#### Scenario: The search agrees with a count that has no search in it

- **WHEN** small boards, the deal's uncertified draws and the same with clues
  taken away, are counted by an exhaustive count pruned on the rules alone
- **THEN** the search reports one answer exactly where one filling fits,
  several where more do and none where none does

#### Scenario: A board the hand-written game dealt still loads

- **WHEN** an Unreasonable ID the hand-written game dealt is entered
- **THEN** it opens

### Requirement: Controls: Filling fill moves and selection

A digit key SHALL set every selected non-clue cell to that value, or the
cursor's cell when nothing is selected and the cursor is shown, as a single
move, and Backspace SHALL empty them. A value above the board's largest,
`min(max(w,h,3), 9)`, SHALL be rejected. The right button SHALL have no action
of its own: a mouse's right click acts as its left.

#### Scenario: Filling a selection sets every selected cell

- **WHEN** two non-clue cells are selected and the digit `3` is pressed
- **THEN** the emitted move sets both cells to `3`
- **AND** after executing it the selection is cleared

#### Scenario: A digit too large for the board is rejected

- **WHEN** a cell is selected on a 3×3 board and the digit `4` is pressed
- **THEN** no move is emitted
