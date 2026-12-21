# tangle Specification

## Purpose
Tangle, the puzzle of picking ropes up from a pile whose crossings show no
order, reading which rope lies on top from the dots at the ropes' ends. This
spec holds the rules, the snag, the params, the description format, the
controls, what the hint says, and the status bar.

## Requirements

### Requirement: Rules: A rope comes off when no rope crossing it lies above it

A Tangle board SHALL be a pile of ropes, each a curve with a dot at both
ends, each lying above or below every other in one stacking order. A rope is
covered by each rope that crosses it and lies above it. Picking up a rope
that nothing covers SHALL take it off the board, and no other rope SHALL
move. The board SHALL be solved when no rope is left.

#### Scenario: A rope under one that does not cross it

- **WHEN** a rope is picked up that lies below another rope which does not
  cross it, and is covered by nothing
- **THEN** it comes off

### Requirement: Rules: Picking up a covered rope snags it, and Undo takes that back

Picking up a rope that another covers SHALL snag it: no rope SHALL move,
and the board SHALL be lost, with no move left but Undo. Undo SHALL bring
back the board from before the pick.

#### Scenario: A covered rope is picked up

- **WHEN** a rope is picked up while another covers it
- **THEN** the board is lost with every rope where it was
- **AND** after Undo the board is in play again

### Requirement: Params: Tangle's param is the number of ropes

Tangle's params SHALL be the number of ropes, encoded as its declared codec
gives them. The number of ropes SHALL be what makes a board harder, and
there SHALL be no difficulty setting.

#### Scenario: A params string of one number

- **WHEN** the params string `12` is decoded
- **THEN** the board holds twelve ropes

### Requirement: Description: A Tangle description whose dots do not settle the order is refused

A Tangle description SHALL be refused when two crossing ropes' order is not
settled by the dots, directly or through a chain of ropes each settled so,
when two ropes run along each other, or when a dot lies where two ropes
cross.

#### Scenario: Two ropes that cross and touch no dot

- **WHEN** a description has two ropes that cross, with no dot of either on
  the other and no chain of dots between them
- **THEN** it is refused

### Requirement: Controls: A tap anywhere along a rope picks it up

A left press and release on a rope SHALL pick up the topmost rope under the
pointer, on the release, anywhere along its curve within a reach a finger
can hit. Marks, the arrow keys and Enter SHALL work as in Mikado.

#### Scenario: A tap on a rope's bend

- **WHEN** the player taps a rope where it bends well away from the straight
  line between its dots
- **THEN** that rope is picked up

### Requirement: Hint: The hint names the dots that show why a rope comes off

With no mark to follow, the hint's step for a rope that comes off SHALL
ring that rope. Where ropes cross it, the step SHALL outline the dots that
show each of them lies below it: for each, the dots of a shortest chain of
ropes from the ringed one down to it.

#### Scenario: A free rope crossed by a lower one

- **WHEN** the hint's free rope crosses a rope whose order below it is shown
  by the free rope's dot on a second rope and that rope's dot on the first
- **THEN** the step outlines both dots, and says that going by them each
  rope across the ringed rope lies below it

### Requirement: Status bar: Tangle counts the ropes left and the snags

The status bar SHALL give the number of ropes left and, after the first
snag, how many there have been, kept through Undo, Redo and a save.

#### Scenario: A snag is undone

- **WHEN** a covered rope is picked up, and that is undone
- **THEN** the status bar counts one snag
