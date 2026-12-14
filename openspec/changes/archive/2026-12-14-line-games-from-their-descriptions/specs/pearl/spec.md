## MODIFIED Requirements

### Requirement: Rules: Pearl reports completion and mistakes

The game SHALL report the board solved exactly while its lines are an answer
of `pearl.description.yaml`: one closed loop through every pearl, with every
clue's meaning holding. It SHALL show always-on error marks where the board
breaks a rule (`Game.rules`), reading every side not yet decided as none
once a loop closes.

#### Scenario: A loop that misses a pearl is not solved

- **WHEN** the lines form one closed loop that leaves a pearl's square empty
- **THEN** the board is not reported solved, and that pearl carries an error
  mark

#### Scenario: Lines a square cannot hold

- **WHEN** a square holds three lines, or one line with its other sides
  crossed
- **THEN** its lines are drawn in the error color

#### Scenario: A loop closed with a line apart

- **WHEN** a loop round four squares is closed and one line stands elsewhere
- **THEN** the loop's lines and the lone line are all drawn in the error
  color

### Requirement: Generation: Pearl's generator gates every board on the solver

The generator SHALL grow a loop leaning to squares where a pearl of either
color would stand, keep it only where its full set of pearls passes the
collection's two-way gate (`engine-difficulty`, "A difficulty tier binds the
board it generates"), a tier being the rungs of "Solver: Pearl's solver is a
certified deduction ladder", and SHALL then take white pearls away, one at a
time in a shuffled order, while the board still passes. It SHALL remove no
black pearl.

#### Scenario: A pearl is taken away after the gate

- **WHEN** a loop's full set of pearls has passed the gate and a white pearl
  is removed
- **THEN** the removal stands only where the solver still finds the one
  solution at the tier asked for

### Requirement: Generation: Pearl's menu boards deal promptly

Every board on Pearl's preset menu SHALL deal in about a second or less at the median of fifty deals at each tier it is offered at, and at least half of the menu's sizes SHALL be upright rectangles. A size that the generator cannot deal that promptly SHALL be left to the Custom dialog.

#### Scenario: A slow size is left off the menu

- **WHEN** the median deal of a size at a tier takes several seconds
- **THEN** the menu does not offer that size at that tier, and the Custom dialog still deals it

### Requirement: Solver: Pearl's solver is a certified deduction ladder

Pearl's solver SHALL deduce only, as the ladder `pearl.description.yaml`
states, over the edges alone: at Easy, a square read off its own edges, a
black pearl's turn one axis at a time, its run-on and the run-on it cannot
take, a white pearl that cannot turn, turns opposite or runs straight
through, and a closed loop; at Normal, an edge or a way through a square that
would close a loop early. Each technique SHALL be checked sound on square
boards, and a planted defect of each found unsound.

#### Scenario: A mis-tiered shortcut rung fails

- **WHEN** the early-loop technique is declared at Easy
- **THEN** boards that need it pass as Easy, and the tier gate fails or the
  hint-walk snapshots move

#### Scenario: A silenced rung fails

- **WHEN** a technique no longer fires, and `pearl.cases.yaml` does not list
  it as unreached
- **THEN** the game's cases fail

### Requirement: Controls: Pearl draws the loop by dragging along grid edges

Pearl SHALL draw its loop with the description's line drawing (`play.trace`), each square taking two lines and a drag back onto its first square closing the loop where that leaves no square more than two, and SHALL save the release as the edges it sets. A drag SHALL keep the lines it passes, take them up only where it passes nothing else, and stop at a crossed edge or before a square's third line; a click or Ctrl+arrow that would draw a third line SHALL make no move.

#### Scenario: A drag draws a loop path

- **WHEN** the player left-drags along a sequence of grid edges
- **THEN** the release makes one move that draws those edges

#### Scenario: Tracing the loop's end carries it on

- **WHEN** a drag starts along a stretch of loop already drawn and goes on past its end
- **THEN** the stretch is kept and the loop carried on along the drag

#### Scenario: No square takes a third line

- **WHEN** a square has two lines and the player clicks a third edge of it
- **THEN** no move is made

### Requirement: Controls: Pearl marks no-line crosses with the secondary drag

The secondary (right) click and drag SHALL mark "no-line" crosses. Laying a
line over a cross SHALL be refused.

#### Scenario: A line is refused on a crossed edge

- **WHEN** the player left-clicks an edge that holds a no-line cross
- **THEN** no move is made, and the cross stays

### Requirement: Hint: Pearl's hint draws a black pearl's arm whole

A hint step SHALL also draw, in the same step and the same move, every open
edge the pearls' rules carry on from the lines it draws, and from those in
turn: a line leaving a black pearl runs on through the next square, and a line
entering a white pearl leaves by the opposite edge.

#### Scenario: A black pearl's forced edge comes with its run-on

- **WHEN** a hint step decides that the edge beside a black pearl must be a line,
  and the far edge of the square past it is open
- **THEN** the step asks for both lines, and its sentence says the next ringed
  edge straight on must be a line too

### Requirement: Hint: Pearl's hint names every line it carries on

Where a hint step draws a line the pearls' rules carry on, the step SHALL say
so in a clause after its own move, naming the pearl's color whose rule carries
it. No step SHALL draw a carried line its sentence does not name.

#### Scenario: A line into a white pearl comes out the other side

- **WHEN** a hint step draws a line into a white pearl whose opposite edge is open
- **THEN** the step also asks for that opposite edge, and its explanation ends
  ", and so must the next ringed edge through a white pearl."

### Requirement: Hint: Pearl's hint tries a square, then a pearl, then an early loop

At each step the hint SHALL take, of every firing the ladder could make, the
one that continues from the latest steps, the ladder's order breaking ties: a
square, then a pearl, then a closed loop, all at Easy, and an early loop only
where no Easy technique fires anywhere.

#### Scenario: A loop rule waits for the plainer steps

- **WHEN** some square can be read off its own edges and some edge would also
  close a loop early
- **THEN** the step is not the early loop's

## REMOVED Requirements

### Requirement: Controls: Pearl leaves the H key to the app

**Reason**: a born board binds no `H`, so nothing is particular to Pearl, and
no saved game holds upstream's in-place autosolve move once the game's moves
are the description's.
**Migration**: none; `H` still reaches the app's Next hint.
