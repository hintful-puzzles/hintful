# mikado Specification

## Purpose
Mikado, the puzzle of picking sticks up from a pile, each only when no stick
that crosses it lies on top. This spec holds the rules, the snag and the
marks, the description format, what a dealt board promises, the controls,
what the hint says and refuses, and how it looks.

## Requirements

### Requirement: Rules: A stick comes off when no stick crossing it lies above it

A Mikado board SHALL be a pile of straight sticks, each lying above or below
every other in one stacking order. A stick is covered by each stick that
crosses it and lies above it. Picking up a stick that nothing covers SHALL
take it off the board, and no other stick SHALL move. The board SHALL be
solved when no stick is left.

#### Scenario: A stick under one that does not cross it

- **WHEN** a stick is picked up that lies below another stick which does not
  cross it, and is covered by nothing
- **THEN** it comes off

### Requirement: Rules: Picking up a covered stick snags it, and Undo takes that back

Picking up a stick that another covers SHALL snag it: no stick SHALL move,
and the board SHALL be lost, with no move left but Undo. Undo SHALL bring
back the board from before the pick.

#### Scenario: A covered stick is picked up

- **WHEN** a stick is picked up while another covers it
- **THEN** the board is lost with every stick where it was
- **AND** after Undo the board is in play again

### Requirement: Rules: A mark says that one stick waits for another

A player SHALL be able to mark that one stick waits for another, whether or
not it does. A mark SHALL go when either of its sticks comes off. Check &
Save SHALL report as a mistake each mark whose second stick does not cover
the first, and nothing else.

#### Scenario: A mark that is not so

- **WHEN** a stick is marked as waiting for one that does not cross it
- **THEN** the mark is made, and Check & Save reports it

### Requirement: Rules: Picking up a marked stick picks up its chain

Picking up a stick joined to others by marks SHALL pick them all up, as one
move, each after the sticks it waits for, taking a stick that nothing covers
before one that would snag. A stick that the order reaches while covered
SHALL snag, and so SHALL a stick of a circle of marks.

#### Scenario: Marks that name only the stick on top

- **WHEN** A and B both wait only for C, B also covers A, and the player
  picks up the chain
- **THEN** C, B and A come off in that order, and none snags

### Requirement: Params: Mikado's param is the number of sticks

Mikado's params SHALL be the number of sticks, encoded as its declared codec
gives them. The number of sticks SHALL be what makes a board harder, and
there SHALL be no difficulty setting.

#### Scenario: A params string of one number

- **WHEN** the params string `30` is decoded
- **THEN** the board holds thirty sticks

### Requirement: Description: A Mikado description gives each stick's ends, from the bottom up

A Mikado description SHALL list the sticks from the bottom of the pile to
the top. Each SHALL be given by the whole-number coordinates of its two ends
on the board's fixed square of coordinates.

#### Scenario: Two sticks

- **WHEN** a description lists two sticks that cross
- **THEN** the second lies above the first and covers it

### Requirement: Description: A Mikado description a player could not read is refused

Mikado SHALL refuse a description in which a stick has an end outside the
board, has no length, has an end on another stick, or overlaps another stick
along its length. Each of these would leave the player unable to see which
stick lies on top.

#### Scenario: Sticks on one line

- **WHEN** a description holds two sticks on one straight line that overlap
- **THEN** it is refused

### Requirement: Generation: Every dealt Mikado board can be emptied in any free order

A dealt board SHALL be one that Mikado's description accepts. Every
crossing SHALL lie far enough from both sticks' ends, and at a wide enough
angle, that the stick on top can be seen at it. Any order that takes only
sticks nothing covers SHALL empty the board.

#### Scenario: Free sticks picked in a random order

- **WHEN** a dealt board's uncovered sticks are picked up one at a time, each
  chosen at random
- **THEN** no pick snags, and the board is emptied

### Requirement: Solver: Solve picks up only sticks nothing covers

Solve SHALL empty the board by picking up one uncovered stick after another,
with no search.

#### Scenario: Solve part way through

- **WHEN** Solve is asked for after some sticks have been picked up
- **THEN** the sticks that are left come off, each while nothing covers it

### Requirement: Controls: A tap anywhere along a stick picks up the topmost one there

A left press and release on a stick SHALL pick up the topmost stick under the
pointer, on the release. A press SHALL count anywhere along a stick, within
a reach of it that a finger can hit.

#### Scenario: A tap where two sticks cross

- **WHEN** the player taps at the crossing of two sticks
- **THEN** the stick on top is the one picked up

### Requirement: Controls: A right drag or two right-clicks mark that one stick waits for another

A drag of the right button from one stick to another, or a touch long press
and then the drag, SHALL make the mark that the first waits for the second,
or take it off where it is there; while the drag is over the second, that
mark SHALL be drawn. So SHALL a right-click or touch long press on the first
and then on the second. A left drag SHALL make no mark and pick up no
stick, so that it moves a zoomed board.

#### Scenario: A left drag from one stick onto another

- **WHEN** a left drag begins on a stick and is let go on another
- **THEN** no stick comes off and no mark is made

### Requirement: Controls: The keyboard steps through the sticks

The arrow keys SHALL move the cursor to the nearest stick in that direction,
and SHALL reach every stick of a pile from any other. Tab SHALL leave the
board, as in every game. Enter SHALL pick up the stick at the cursor. Space on one stick and then on another SHALL mark
the first as waiting for the second, and Escape SHALL call off a mark begun.

#### Scenario: A mark made from the keyboard

- **WHEN** the player presses Space on one stick, moves the cursor to another
  and presses Space
- **THEN** the first is marked as waiting for the second

### Requirement: Hint: The hint follows what a stick waits for to one nothing covers

Each hint step SHALL say, with nothing a player could not see or mark, that
a stick covers another, which makes that mark, or that nothing covers a
stick, which picks it up with its chain. Where the player has marks, the
hint SHALL go on from a stick one says is waited for, marking what covers it
until it reaches an uncovered stick. Before picking up, it SHALL mark what
each stick of the chain still waits for. With no marks, it SHALL pick up an
uncovered stick.

#### Scenario: A marked stick is itself covered

- **WHEN** the one mark says that stick A waits for stick B, and stick C
  covers B
- **THEN** the hint says that C covers B, and marks B as waiting for C

### Requirement: Hint: The hint refuses a snagged board and a false mark

On a snagged board the hint SHALL ask the player to undo. Where Check & Save
would report a mark, the hint SHALL refuse and show that mark as it does.

#### Scenario: A false mark

- **WHEN** a hint is asked for with a mark whose second stick does not cover
  the first
- **THEN** the hint refuses, and the mark is shown as a mistake

### Requirement: Status bar: Mikado counts the sticks left and the snags

The status bar SHALL give the number of sticks left and, after the first
snag, how many there have been. Undo and Redo SHALL NOT change the count of
snags, and a save SHALL keep it.

#### Scenario: A snag is undone and redone

- **WHEN** a covered stick is picked up, and that is undone and then redone
- **THEN** the status bar counts one snag

### Requirement: Look: Sticks are drawn from the bottom up, as they lie

Sticks SHALL be painted from the bottom of the pile to the top, each edged
in a dark line, so that at every crossing the stick on top runs whole over
the one below, with no gap between them. Sticks that cross SHALL be told
apart by color. The game SHALL take no other game's art, boards or name.

#### Scenario: Two sticks cross

- **WHEN** two sticks cross
- **THEN** the upper one's edge runs unbroken across the lower one, and the
  lower one shows on either side of it

### Requirement: Look: Every mark joins its two sticks, and a held stick is traced

Each stick marked as waiting SHALL have a knot on it, clear of every stick
crossing it, and each mark SHALL be drawn at all times as the collection's path arrow, from the knot
onto the stick it waits for, however near the knot that stick lies. While the player holds a press on a stick, and
has not dragged from it, that stick's whole length SHALL be traced above the
pile, so that it can be followed under the sticks that cover it.

#### Scenario: A press held on a buried stick

- **WHEN** the player holds the left button on a stick that others cover
- **THEN** a line traces it end to end over the sticks above it, until the
  button lifts

#### Scenario: A knot close beside the stick waited for

- **WHEN** a stick's knot lies so near the stick it waits for that no arrow
  fits straight between them
- **THEN** the arrow runs to a farther point of that stick

### Requirement: Look: A pick-up of several sticks shows them leaving one at a time

A pick-up that takes several sticks SHALL show them leaving one after
another, in the order they come off, and Undo SHALL bring them back in the
reverse order.

#### Scenario: A chain of three is picked up

- **WHEN** a chain of three sticks is picked up
- **THEN** each is seen leaving after the one before it has gone
