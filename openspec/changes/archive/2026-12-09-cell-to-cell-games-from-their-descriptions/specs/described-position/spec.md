## ADDED Requirements

### Requirement: A move that binds a source and a target is carried

Where a planning game's `play.gestures` names a move's `carry`, the player
SHALL make that move by a drag from the source to the target, by a tap on
each, or by the keyboard.

#### Scenario: A drag makes the jump

- **WHEN** a peg is pressed, dragged and released on the empty hole two
  squares away with a peg between
- **THEN** the jump is made and the peg between is removed

### Requirement: A carry's target is read off the legal moves

A carry's target SHALL be read off the legal moves that have the source, and
a press that fits more than one SHALL make none. A drag SHALL show what is
carried under the pointer, and a tap that cannot put down SHALL pick up the
tapped source instead.

#### Scenario: A press that fits no move makes none

- **WHEN** a peg is dragged to a hole that is not two squares away
- **THEN** no move is made and the peg is put down where it was
