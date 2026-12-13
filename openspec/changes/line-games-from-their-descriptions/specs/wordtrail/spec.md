## MODIFIED Requirements

### Requirement: Params: Wordtrail refuses a board its words cannot fill

A board SHALL hold between six tenths (rounded up) and eight tenths (rounded
down) of its squares as letters, and between three and eight letters a
word. Params where no count of letters meets both SHALL be refused, naming
the size and the number of words. A side SHALL be between two and eight, and
the words between one and sixteen.

#### Scenario: Five words are too many for four by four

- **WHEN** a four by four board of five words is asked for
- **THEN** it is refused: no 4x4 puzzle has 5 words

#### Scenario: Four words are too few for eight by eight

- **WHEN** an eight by eight board of four words is asked for
- **THEN** it is refused: no 8x8 puzzle has 4 words

### Requirement: Solver: The ladder is the description's, and Solve plays its answer

The solver SHALL be the ladder `wordtrail.description.yaml` states, run to
a fixpoint, and Solve SHALL play the answer: each of its lines the way it
runs, and a cross on every other edge. Every trail of letters that spells a
word of a listed length SHALL be dealt to the ladder with the board, which is
how a technique reads the word list; letters that spell a word each way round
are two trails.

#### Scenario: Solve finishes the board

- **WHEN** Solve is chosen on `4x3n2de:45,namedlgo3p`
- **THEN** the board is solved

### Requirement: Controls: Wordtrail's dictionary lists every word of the asked lengths

Wordtrail's reference SHALL be titled "Dictionary" and list every common
word of each length the board asks for, under letter headings, a group a
length: placed where a drawn piece spells it, outstanding where a trail of
it still fits the player's lines and crosses, and ruled out otherwise. It
SHALL ask for a search box, with a "Fits" filter for outstanding words and
"Found" for placed ones. Selecting a word SHALL light the squares of its
trails that still fit, until the board is touched.

#### Scenario: A word no trail spells

- **WHEN** the board asks for four-letter words and no trail spells ABLE
- **THEN** ABLE is listed in the "4 letters" group, ruled out, and hidden
  under "Fits"

#### Scenario: A crossed edge rules a word out

- **WHEN** the only trail spelling TAN runs across an edge the player has
  crossed
- **THEN** TAN is shown ruled out, and an undo of the cross shows it
  outstanding again
