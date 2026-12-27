## MODIFIED Requirements

### Requirement: A save's confirmation is announced with the check's result

A successful Check & save SHALL say what the check found in the words area under
the board, a live region, whenever a check ran: its verdict on the last move, or,
where it has none, "Saved." and that nothing wrong was found, claiming no mistakes
only where `findMistakes` ran. Where no check ran, "Saved." SHALL be announced.

#### Scenario: A screen reader hears the check and the save

- **WHEN** Check & save saves a clean board on a game that implements
  mistake-checking
- **THEN** a screen reader is told the board had no mistakes and was saved, or
  what the check found of the last move

#### Scenario: A move with nothing to judge still gets words

- **WHEN** the player's last move added a pencil note, or turned a square of Net,
  then activates Check & save on a sound board
- **THEN** the words under the board say it was saved and nothing on it is wrong so
  far

### Requirement: Check & save judges the last move

Where the check behind Check & save finds no mistakes and no dead end, and
the game judges moves (`judgeMove`), the check SHALL judge the player's last
move against the position before it, by the game's own deductions, and SHALL
NOT gate the save on the verdict. A move that followed SHALL be told, by
name, every deduction that makes it from the board where there is room. A
move no deduction reached SHALL be told it is correct but not yet forced. A
verdict SHALL mark nothing on the board.

#### Scenario: A reasoned move is named

- **WHEN** the player places a value one of the game's deductions makes from
  the position before it, then activates Check & save
- **THEN** the board is saved, and the words under the board say "Correct, and
  forced:" and that deduction's name, and nothing on the board is marked for it

#### Scenario: A move two deductions make names both

- **WHEN** the player's last move is one two of the game's deductions each
  make from the position before it, then activates Check & save
- **THEN** the words name both

#### Scenario: A lucky move is told so

- **WHEN** the player places a correct value no deduction reaches from the
  position before it, then activates Check & save
- **THEN** the board is saved, and the words say the move is correct but
  nothing on the board forces it yet

#### Scenario: A cross and a struck candidate are judged

- **WHEN** the player's last move crossed out a square, or struck a
  candidate, then activates Check & save
- **THEN** the move is judged as a placed value is

#### Scenario: A mark the board already shows is told so

- **WHEN** the player's last move marked what the marks already on the
  board decide (a Tracks side a square's two rails close), then activates
  Check & save
- **THEN** the words say the move is correct and the board already shows it

### Requirement: A chained verdict names where its chain began

Where Check & save judges a move that follows from the board only after
other deductions, the verdict SHALL name the deduction the chain began with
wherever a replay of the game's walk finds the earliest deduction the move
cannot be made without, and SHALL NOT name a deduction the chain does not
rest on. It SHALL say that the move takes more than one step to force, and not
that it was near.

#### Scenario: A chain's start is named

- **WHEN** the player's last move follows from the board in several steps,
  then activates Check & save
- **THEN** the words name the deduction the first of those steps took

#### Scenario: No start is named that the chain does not rest on

- **WHEN** the walk cannot tell which deduction the chain began with
- **THEN** the words say the move takes more than one step to force, and name none

#### Scenario: A guess is not told it nearly followed

- **WHEN** the player's last move is right by luck, and the game's deductions reach it
  only at the end of the board
- **THEN** the words say it takes more than one step to force

