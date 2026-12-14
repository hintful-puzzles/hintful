## MODIFIED Requirements

### Requirement: Rules: A diagonal line automatically rules out its crossing

Spokes SHALL read a diagonal's crossing as ruled out while the diagonal holds
a line, because a drawn diagonal visibly blocks the other diagonal of the same
square. No mark SHALL be stored on the crossing, so erasing the line leaves it
as the player had it. A crossing so blocked SHALL be inert to input while the
line stands, and the hint SHALL never propose ruling it out.

#### Scenario: Drawing a diagonal blocks its crossing, erasing it unblocks

- **WHEN** the player draws a diagonal line across a square
- **THEN** the crossing diagonal's dots show as unused without any further
  action, and neither button changes it while the line remains
- **AND WHEN** the player erases the diagonal line
- **THEN** the crossing is open again

#### Scenario: The player's own mark outlives the line drawn over it

- **WHEN** the player rules out one diagonal of a square, draws the other
  diagonal as a line, and erases that line
- **THEN** the first diagonal is still ruled out

### Requirement: Params: Spokes' top tier is named Unreasonable

The top tier SHALL be named `Unreasonable`, because a board of it has one
answer that only a search by trial and error finds. Its encoded difficulty
character SHALL be `h`, so that a game ID carrying that character names the
same board whatever the tier is called.

#### Scenario: The top tier keeps its difficulty character

- **WHEN** a parameter set at `Unreasonable` is encoded to a game ID
- **THEN** its difficulty is written with the character `h`

### Requirement: Controls: Spokes is played by dragging between hubs or with a keyboard cursor

Spokes' two verbs, a line and a ruled-out mark, SHALL be applied by a drag
between two adjacent hubs or by the select keys on a cursor that walks the
dots' half-grid. Either verb on a spoke that already holds a line or a mark
SHALL clear it, except a crossing a diagonal line blocks. No line SHALL be
drawn from a hub that already carries as many as its number. A drag or key
that resolves to no valid change SHALL leave the board unchanged.

#### Scenario: A left drag over a ruled-out spoke clears the mark

- **WHEN** the player left-drags along a horizontal spoke that holds a ruled-out
  mark
- **THEN** the mark is cleared and no line is drawn

#### Scenario: A line past a hub's number

- **WHEN** the player drags a line from a hub that has all its lines
- **THEN** nothing changes

### Requirement: Hint: A recomputed Spokes plan resumes a journey part-way

A hint step SHALL ask for every spoke its deduction decides, and a plan
computed again after the player has set some of them SHALL still ask for the
rest, and nothing that contradicts what was followed.

#### Scenario: A journey resumes where the player left it

- **WHEN** the player draws one of the lines a saturated hub's step asks for
  and the hint is asked again
- **THEN** the step still asks for that hub's remaining spokes as lines

## REMOVED Requirements

### Requirement: Solver: Spokes solves with a tiered deductive solver

**Reason**: It promised the boards of the hand-written ladder; a described game deals its own.

**Migration**: see the requirement added in its place.

### Requirement: Solver: Easy's rungs read a hub's count

**Reason**: A full hub's links are read as closed, so no rung rules them out.

**Migration**: see the requirement added in its place.

### Requirement: Hint: Spokes' hint tries its techniques in one order

**Reason**: No step rules out a full hub's links.

**Migration**: see the requirement added in its place.

## ADDED Requirements

### Requirement: Solver: Spokes solves with its described ladder

Spokes' ladder SHALL be its description's compiled ladder, each technique checked sound, and the hint SHALL walk the same ladder. Easy SHALL hold the rules a hub's count gives; Normal SHALL add its Check on one link. At `Unreasonable` a board SHALL be solved where the engine's search over the ladder finds it one answer.

#### Scenario: The solver deduces the unique solution

- **WHEN** a generated board is solved at its difficulty
- **THEN** the solver reaches a single fully connected, fully satisfied configuration of lines

### Requirement: Solver: Easy reads a hub's count

Easy SHALL draw the links of a hub with only as many left as lines it still
needs, and rule out the link between two 1-hubs where the board has another
hub. A link to a hub with all its lines, or across a drawn diagonal, SHALL
read as closed, as a player sees it, and no step SHALL ask to rule it out.

#### Scenario: A finished hub asks for no marks

- **WHEN** a hint's lines give a hub all the lines its number asks for
- **THEN** no step asks the player to rule out that hub's other spokes

### Requirement: Hint: Spokes' techniques have one order

The plan's next step SHALL be the first of these that the board gives: a hub
with exactly as many free spokes as lines it still needs; two neighboring
1-hubs that both still need their line; then Normal's Check, which tries each
free spoke as a line, and last each hub with one spoke to spare without each of
its spokes.

#### Scenario: Two 1-hubs come before a Check

- **WHEN** no hub's count forces a line and two neighboring 1-hubs both still
  need their line
- **THEN** the plan's next step rules out the spoke between the 1-hubs
