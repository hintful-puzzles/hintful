## MODIFIED Requirements

### Requirement: Params: The switches and the tier

The params SHALL be `s` and the number of switches, 3 to 10, and a full ID SHALL
add `d` and the tier's letter, `u` being read as Hard. A refusal SHALL name a board by its switches.

#### Scenario: A tier too hard for the size
- **WHEN** a Hard board of 5 switches is asked for
- **THEN** it is refused with "No 5 switches puzzle is Hard."

### Requirement: Generation: Each tier is the notes it takes

Every board SHALL have one answer, with no lamp that the others do without. An
Easy board SHALL take no notes, a Normal one notes of one wire, and a Tricky one
notes of at most two wires and at most six of them. Any other SHALL be
Hard, which SHALL be refused under 6 switches. Above Easy, wherever the
hint has to combine two lamps, no open switch SHALL be wanted one way alone by the lamps
not yet lit.

#### Scenario: A switch only one lamp has
- **WHEN** the lamps drawn for a Normal board leave a switch wired to one lamp
- **THEN** the board is not dealt

#### Scenario: A pasted board
- **WHEN** a game ID gives lamps with one answer that take eight notes
- **THEN** it opens as Hard
