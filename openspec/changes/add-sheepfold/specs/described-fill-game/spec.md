## ADDED Requirements

### Requirement: A born board on a tiling lets the player mark its faces

Where `play.faces` names a mark on a tiling's faces, a press near a face's
middle SHALL mark that face, 1 by the left button and 2 by the right, and either
SHALL take a mark away; a press anywhere else is the nearest edge's. A drag from
a face SHALL mark the faces that held what the first did. The key of each value
SHALL mark the face beside the cursor's edge, which is outlined while the cursor
shows.

#### Scenario: A drag over marked faces

- **WHEN** a drag starts on an unmarked face and passes a marked one
- **THEN** the unmarked faces it passes are marked, and the marked one and every
  edge stay as they were

### Requirement: A mark on a face is a note

A mark on a face SHALL narrow what the ladder reads, and the hint SHALL place it
as a step. Check & Save SHALL report one the answer does not bear out. A
finished board SHALL be solved whatever its faces are marked, and Solve SHALL
remove the marks.

#### Scenario: A wrong mark on a finished board

- **WHEN** the loop is drawn and one face is marked on the wrong side
- **THEN** the board is solved

### Requirement: A clue may give its face's mark

Where `play.faces` names a kind as `given`, the value of its clue SHALL be its
face's mark: the face SHALL wear it from the start and SHALL take no press, key
or edit.

#### Scenario: A press on a given face

- **WHEN** the player presses the middle of a face whose clue gives its mark
- **THEN** no move is made

### Requirement: A clue at a face may be drawn as a picture

A kind at a tiling's faces that `play.pictures` names SHALL be drawn by the
painter its value is `said` to be, as large as its face takes, in the error role
where its clue is broken. The text copy SHALL write it as its name's capital.
The compiler SHALL refuse a value said as no painter.

#### Scenario: A narrow face

- **WHEN** a board's faces are of two widths and each holds a picture
- **THEN** each picture is sized to its own face

### Requirement: A born game may deal any one kind of clue an element

`deal.oneKind` with `pick: any` SHALL keep, at each element, one of the clues of
its kinds the answer makes there, picked at random, each as likely.

#### Scenario: Two kinds the answer always makes

- **WHEN** the answer makes a number and a picture at every face
- **THEN** each face is dealt one of the two, and a board of many faces holds both
