## ADDED Requirements

### Requirement: Status bar: Bridges counts the islands left

The status line SHALL read "Clues left: N", N the islands whose lines do not
add up to their number.

#### Scenario: A solved board

- **WHEN** every island has the lines its number asks for
- **THEN** no count is shown

## MODIFIED Requirements

### Requirement: Rules: Bridges draws provably wrong state red

`redraw` SHALL draw in red, as the board is played, what breaks a rule (`Game.rules`): an island its lines can no longer satisfy, on a board that forbids loops a loop's bridges, and a group closed off from the rest, bridges included. A line SHALL read as holding at least the bridges drawn and at most its limit, none past a bridge across it, no more than either island still needs, and what it has at an island marked done.

#### Scenario: A loop is red only where loops are forbidden

- **WHEN** the player's bridges close a loop
- **THEN** the loop's bridges are drawn red on a board that
  forbids loops, and closing a loop is not what turns anything red on a
  board that allows loops

#### Scenario: A limit can leave an island short

- **WHEN** a 3 whose two lines carry 2 and 1 at most has the first limited to one, with no bridge drawn
- **THEN** the 3 is red

#### Scenario: An island marked done holds what it has

- **WHEN** an island is marked done with fewer bridges than its number
- **THEN** it is red, and so is a group it closes off from the rest

### Requirement: Rules: A Bridges limit never drops below the bridges drawn

A limit SHALL never drop below the bridges already drawn on the span: over a
bundle the secondary drag's cycle SHALL stop at the bridges drawn and wrap to
no limit without reaching the cross, and a full bundle with no limit on it
SHALL have nothing to lower.

#### Scenario: A limit never falls below the bridges drawn

- **WHEN** a span carries one bridge on a `maxb = 2` board and the player
  right-drags along it twice
- **THEN** the span is limited to one bridge, then free again, and is never
  crossed

### Requirement: Params: Bridges takes its params, their encoding and its label words from its declarations

Bridges' params (a size, a bridge limit, an island and an expansion percentage,
whether loops are forbidden, and a tier), their bounds, encoding, label words and
menu SHALL be those its description gives. The three numbers SHALL be number
fields, taking any value in their range, and forbidding loops SHALL be a
checkbox. A string that leaves out the tier, the island percentage or the
expansion SHALL decode at Easy, 30% and 10%.

#### Scenario: A short form drops the tier

- **WHEN** `10x10m2L`, the short form of the preset `10x10i30e10m2Ld1`, is
  decoded
- **THEN** it is a 10×10 board with two bridges a line and no loops, at Easy,
  30% islands and 10% expansion

### Requirement: Description: A Bridges description that describes no board is refused

`newState` SHALL refuse a desc that overruns the grid or stops short of it,
that holds a character which is neither a count from 1 to 16 nor a run
length, or whose numbers no board can meet, as two islands side by side.

#### Scenario: A malformed description is rejected

- **WHEN** a desc whose run-lengths overrun the grid is opened
- **THEN** it is refused

### Requirement: Generation: Bridges Normal adds direction counting, loops and sealing off

Normal SHALL additionally run stage 2: a bridge in each direction the island's
count cannot do without, given the most its other directions can hold, and,
when loops are forbidden, no bridge that would complete a premature loop.
Normal SHALL also run sealing off: forbid a first bridge in a direction when
that one bridge would finish the island and its neighbor into a group cut off
from the rest, as two neighboring 1s would.

#### Scenario: Two neighboring 1s are kept apart at Normal

- **WHEN** a Normal board's only way to finish an island is a bridge to a
  neighbor that the same bridge would finish, sealing the pair off
- **THEN** the Normal solver blocks that bridge, and the Normal hint narrates it
  as a finished group sealed off

### Requirement: Hint: Bridges hint resumes from the player's marks

The hint's working copy SHALL resume from the player's marks and SHALL NOT
clear them. The plan SHALL ask for no island to be marked complete.

#### Scenario: An island the player filled and did not mark

- **WHEN** the player has drawn every bridge of an island, left it unmarked,
  and asks for a hint
- **THEN** the plan is deduced from the player's bridges, crosses and limits as
  they stand, and never asks for the mark

### Requirement: Hint: No Bridges hint step leans on a fact the player cannot see

No step SHALL lean on a fact the player cannot see. The limit stage 3 derives
is a mark the player can write ("Rules: Bridges lets the player limit a
span"), so the hint SHALL write it as a step of its own, and the board the
deduction reasons from SHALL never hold a bridge, a cross or a limit the
player's board does not.

#### Scenario: A hint writes the limit a later step counts

- **WHEN** a Tricky board's plan concludes that a span can take at most one
  bridge, and a later step counts the room that leaves
- **THEN** the limit is a step of its own that writes "≤1" on the span in the
  action color, with a sentence of the shape "Two bridges on the ringed line
  would shut these 2 islands off as a finished group, so the line can take at
  most one.", and every later step's board matches the player's in bridges,
  crosses and limits

### Requirement: Hint: Bridges marks a hint in its own vocabulary

A step SHALL ring each line it decides with the engine's ring, the bars it adds,
its crosses or its limit inside in the ring's color, and SHALL outline the
bridges a sentence reasons from. An island SHALL be marked on its own rim and
number. A step SHALL only add ink: drawn bridges stay where they are, added ones
go beside them, and the board is patched under a new limit only where it already
writes one.

#### Scenario: Raising a span leaves the bridges already there in board ink

- **WHEN** a step raises a span that already carries a bridge
- **THEN** that bridge is drawn where it was, in the board's ink, and only the
  added bars are in the action color

#### Scenario: A limit on a bridged span leaves the bridge

- **WHEN** a step limits a span that carries a bridge
- **THEN** the bridge stays whole, and the limit is written clear of it in the
  ring's color

### Requirement: Hint: A Bridges hint asks its stages in order after every step

The hint SHALL ask the description's techniques in the order it lists them and
take the first that fires, starting again from the first after each firing, none
above the tier the hint has reached: an island with no room to spare, an island
needing every neighbor, an island its other lines cannot satisfy, a bridge that
would cut a group off, avoiding a loop, too many bridges for one line, and an
island that must reach out.

#### Scenario: An Easy deduction is spoken before a Normal one

- **WHEN** on a Normal board one island has exactly enough room left, and
  another needs a bridge one way by counting its other directions
- **THEN** the step is the first island's

### Requirement: Hint: A Bridges hint recolors an island's rim and clue digit as an outline

An island SHALL be marked by recoloring its own rim and clue digit, which is a
ring and not a fill, in the outline's color: the island a sentence names is a
reference of its own, and the islands it merely counts another. A premise
that counts a group the island belongs to, and does not name the island,
SHALL mark every member alike, so "these N islands" points at N marks of one
reference and not at one mark of each.

#### Scenario: A sealed group is marked as one reference

- **WHEN** a step blocks a bridge because it would shut a group of islands
  into a finished group of their own
- **THEN** every island of that group, the one the bridge would start from
  included, is recolored as one reference

#### Scenario: A hint explains an island with exactly enough room left

- **WHEN** an island's remaining count equals the bridges it can still take and a
  hint is requested
- **THEN** the step's narration states that count, its move draws exactly that
  many bridges, and the island it names is the one the hint recolors

## REMOVED Requirements

### Requirement: Params: Bridges refuses a percentage past its last choice when dealing

**Reason**: the percentages are number fields, whose ranges the engine refuses past for every game.
**Migration**: none.

### Requirement: Solver: Bridges grades a board the same however its islands are listed

**Reason**: a born board holds its islands in its squares, so there is no list of islands whose order could differ.
**Migration**: none.

### Requirement: Hint: Bridges hint hides the bookkeeping mark

**Reason**: no technique marks an island, so there is no bookkeeping step to hide.
**Migration**: none.
