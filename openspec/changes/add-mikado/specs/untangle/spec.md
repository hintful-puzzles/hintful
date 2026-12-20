## MODIFIED Requirements

### Requirement: Controls: The keyboard selects, holds, nudges and cycles a vertex

An arrow key SHALL select the nearest vertex in that direction. Space SHALL
step the selection through the vertices in turn, backwards with Shift, and
SHALL do nothing while a vertex is held; Tab SHALL leave the board, as in
every game. Enter SHALL pick the selected vertex up, the arrow keys SHALL then
nudge it, and Enter again SHALL put it down where the nudges left it. A vertex
put down where it was picked up SHALL go back exactly as it was, not rounded
to a pixel, and Undo gains no step.

#### Scenario: A held vertex is nudged and dropped

- **WHEN** the player selects a vertex away from the border, presses the select
  key, presses an arrow, and presses the select key again, with snapping off
- **THEN** a move is committed placing that vertex one nudge away in the
  arrow's direction

### Requirement: Controls: Untangle's keyboard starts from point 0

With no point selected, Enter or Space SHALL select point 0, and an arrow key
SHALL select the point nearest point 0 in its direction, or point 0 where none
lies that way. A point SHALL lie in an arrow's direction when it is within 45°
of it. A nudge SHALL move a held point half a board unit.

#### Scenario: Up on a board just opened

- **WHEN** Up is pressed on a board just opened, whose point 0 is at the top
  of the circle
- **THEN** point 0 is selected, no point lying above it
