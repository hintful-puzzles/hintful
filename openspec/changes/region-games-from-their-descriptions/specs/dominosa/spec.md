## MODIFIED Requirements

### Requirement: Rules: Dominosa tiles a grid of numbers with one of every domino

The puzzle SHALL be to partition a grid of numbers, each `0…n`, into 2×1
dominoes so that the placed dominoes are exactly the `(n+1)(n+2)/2` distinct
number-pairs `0-0 … n-n`, one of each, with every domino's two numbers
matching the underlying clues. The grid SHALL be `n+2` wide and `n+1` tall,
turned to `n+1` wide and `n+2` tall by the params' `t`.

#### Scenario: A board that is not tall is the wide one

- **WHEN** a board is built for `6`
- **THEN** it is 8 squares wide and 7 tall

### Requirement: Rules: Dominosa flags a domino the unique solution lacks

The mistake check SHALL flag every domino the board's one solution does not
contain, and every cross on a spot where the solution has a domino. An open
spot SHALL never be flagged.

#### Scenario: A wrong placement is flagged

- **WHEN** the player places a domino that the unique solution does not contain
- **THEN** it is flagged

#### Scenario: A wrong cross is flagged

- **WHEN** the player crosses a spot the solution puts a domino on
- **THEN** it is flagged

### Requirement: Controls: Dominosa input places dominoes and barrier edges

The primary button on a spot between two squares SHALL place or remove a
domino there, and the secondary button SHALL draw or remove a cross, the mark
that says no domino goes there. Placing a domino SHALL empty every other spot
at its two squares, and no cross SHALL be drawn at a square a domino covers.
A cross SHALL never affect the win condition.

#### Scenario: Placing a domino erases an overlapping one

- **WHEN** a domino is placed on a square already covered by another domino
- **THEN** the previously overlapping domino is removed and the new one placed

#### Scenario: A barrier edge cannot be drawn next to a domino

- **WHEN** the player right-clicks a spot one of whose squares is part of a
  placed domino
- **THEN** nothing is drawn

### Requirement: Hint: Dominosa's hint is seeded from the placed dominoes

The hint SHALL reason from the dominoes and crosses on the board, which the
mistake check vouches for. A step's move, a domino or a cross, SHALL complete
the step.

#### Scenario: The plan solves the board from any mid-game position

- **WHEN** a board the ladder finishes, with no mistake on it, is advanced by
  applying one freshly computed hint step at a time
- **THEN** every step makes progress and the board reaches solved

### Requirement: Hint: A barrier the player has already drawn is not shown again

A cross already on the board SHALL be taken as known, and no step SHALL ask
for it.

#### Scenario: A barrier already drawn is not shown again

- **WHEN** one deduction rules out two spots and the player has already crossed
  one of them
- **THEN** the plan shows a step for the other spot only

### Requirement: Hint: A later line of one firing does not repeat its reason

Where one deduction rules out several spots, the first step SHALL give the
reason and each later one SHALL say only that its spot can't hold a domino
either, naming the outlined squares where it names a reason again.

#### Scenario: The second line of an odd region

- **WHEN** an odd region, or any other reason, rules out a spot
- **THEN** a step after it for the same deduction does not give the reason
  over again

## REMOVED Requirements

### Requirement: Controls: A right-click on a number or a digit key toggles a value highlight

**Reason**: Dominosa is its description, and this is the engine's to state.

**Migration**: `described-fill-game`, the numbers a player picks (`play.picks`).

### Requirement: Controls: The Dominosa keyboard cursor walks the half-grid

**Reason**: Dominosa is its description, and this is the engine's to state.

**Migration**: the engine's cursor over squares and edges, `described-fill-game`.

### Requirement: Controls: Dominosa provides a domino reference with pair-occurrence highlight

**Reason**: Dominosa is its description, and this is the engine's to state.

**Migration**: `described-fill-game`, "A board may list every set the deal deals".

### Requirement: Controls: A reference item's status counts the player's own dominoes

**Reason**: Dominosa is its description, and this is the engine's to state.

**Migration**: the same requirement.

### Requirement: Controls: The highlighted pair clears on completion and survives a move

**Reason**: Dominosa is its description, and this is the engine's to state.

**Migration**: the same requirement.

### Requirement: Controls: Any pointer tap on the board dismisses the spotlight

**Reason**: Dominosa is its description, and this is the engine's to state.

**Migration**: the same requirement.

### Requirement: Look: A flagged cell is drawn distinctly from a clash

**Reason**: Dominosa is its description, and this is the engine's to state.

**Migration**: the engine draws every fill game's mistakes and broken rules.

### Requirement: Look: The spotlight boxes every candidate placement of the pair

**Reason**: Dominosa is its description, and this is the engine's to state.

**Migration**: the engine lights a picked set's squares.

### Requirement: Look: Dominosa renders dominoes, barriers and overlays under the web geometry

**Reason**: Dominosa is its description, and this is the engine's to state.

**Migration**: the engine draws the board; the domino and cross are its painters.

### Requirement: Look: Dominosa draws a domino as a piece in the theme pair's first color

**Reason**: Dominosa is its description, and this is the engine's to state.

**Migration**: the `domino` edge painter.

### Requirement: Look: A highlighted number on a domino sits on a disc of the board's color

**Reason**: Dominosa is its description, and this is the engine's to state.

**Migration**: `described-fill-game`, the numbers a player picks.

### Requirement: Look: Dominosa draws in red where the board breaks a rule

**Reason**: Dominosa is its description, and this is the engine's to state.

**Migration**: the engine draws every rule the description states, `described-fill-game`.
