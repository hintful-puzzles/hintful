## REMOVED Requirements

### Requirement: Rules: A Guess move is a submitted row or a set of marks

**Reason**: The moves are a row board's: a submitted row with its holds, and the
notes moves of every board that keeps candidate notes.
**Migration**: `described-fill-game`, "A kind at the board is probed by rows".

### Requirement: Rules: A row is submittable only when it is markable

**Reason**: The row is judged by the description's blanks variation and its
rules.
**Migration**: `described-fill-game`, "A row is held over and refused" and "A
row may be written with blanks where a variation allows them".

### Requirement: Rules: A mark is state, set by a move

**Reason**: The answer row's marks are the board's candidate notes.
**Migration**: `described-fill-game`, "Beside rows, the candidate notes are the
player's answer row".

### Requirement: Rules: Guess checks the answer row's rule-outs against the code

**Reason**: The check is every row board's.
**Migration**: `described-fill-game`, "Beside rows, the candidate notes are the
player's answer row".

### Requirement: Controls: Guess's pointer acts on the release

**Reason**: A row board takes its presses as every fill board does.
**Migration**: A press acts as it goes down.

### Requirement: Hint: Guess's hint places what the rows prove, then suggests a guess

**Reason**: The hint is a row board's, over the description's techniques and the
player's own notes.
**Migration**: `described-fill-game`, "A row board's hint narrows the notes and
then suggests a row".

### Requirement: Hint: A mark step places what one reading proves

**Reason**: A mark step is one firing of a described technique, which strikes
from the notes the player has.
**Migration**: "Hint: Guess reads one scored row at a time".

### Requirement: Hint: The hint's readings are sound

**Reason**: Every description's techniques are held to soundness together.
**Migration**: `described-fill-game` and `npm run describe-check`.

### Requirement: Hint: Every plan ends with a probe that could win

**Reason**: Every row board's plan does.
**Migration**: `described-fill-game`, "A row board's hint narrows the notes and
then suggests a row".

### Requirement: Hint: Following the hint wins, and the hint refuses only a dead end

**Reason**: The search and its budget are the fill engine's.
**Migration**: `described-fill-game`, and "Hint: Following the hint wins on the
presets".

### Requirement: Hint: A hint's marks on the answer row sit beside the content

**Reason**: The answer row is the board's candidate notes, marked as any
board's.
**Migration**: `engine-hints`.

### Requirement: Hint: Three readings come from one scored row alone

**Reason**: Restated as the description's techniques.
**Migration**: "Hint: Guess reads one scored row at a time".

### Requirement: Hint: A score the settled slots account for rules out the rest

**Reason**: Restated as the description's techniques.
**Migration**: "Hint: Guess reads one scored row at a time".

### Requirement: Hint: A settled color is out of the other slots, and forced blacks settle theirs

**Reason**: Restated as the description's techniques.
**Migration**: "Hint: Guess reads one scored row at a time".

### Requirement: Hint: Guess's readings are tried in one order

**Reason**: The order is the description's order of techniques.
**Migration**: "Hint: Guess reads one scored row at a time".

### Requirement: Hint: The suggested guess is said in one of four ways

**Reason**: The four ways are the description's `suggests` words, said by the
engine's choice.
**Migration**: "Hint: The suggested guess is said in one of four ways, over the
row".

### Requirement: Look: The board draws no palette column

**Reason**: A row board draws rows and a grid.
**Migration**: none.

### Requirement: Look: Guess draws an answer row of the colors still possible

**Reason**: The answer row is the grid's squares and their notes.
**Migration**: "Look: Guess's answer row is the board's squares".

### Requirement: Look: The answer row's blocks stay legible

**Reason**: A note is drawn as the piece, small, in a square.
**Migration**: "Look: Guess's answer row is the board's squares".

### Requirement: Look: Guess draws an empty hole as quiet surface

**Reason**: Holes are the fill board's row drawing.
**Migration**: `described-fill-game`, "Every row a probed board takes is drawn".

### Requirement: Look: Guess's win flash sweeps the whole board

**Reason**: The win effect is the fill board's.
**Migration**: `described-fill-game`.

## ADDED Requirements

### Requirement: Hint: Guess reads one scored row at a time

Guess's description SHALL state, as its techniques and in this order: a row
that scored nothing, a row with no black pegs, a row whose every peg scored, a
color used once where no color repeats, black pegs with nowhere else to go,
black pegs already accounted for, and a whole score already accounted for. Each
SHALL strike colors from the player's notes, leaning on the notes as written
and on no answer.

#### Scenario: A row that scored nothing

- **WHEN** the only scored row is `1, 1, 2, 2` with no black and no white pegs
- **THEN** the first step strikes colors 1 and 2 from all four squares of the
  answer row, and stripes that row

### Requirement: Hint: The suggested guess is said in one of four ways, over the row

The suggestion's words SHALL be one of four: that nothing is scored yet, with
the most the guess can leave; how many answers fit, that the ringed colors are
one, and the most the guess can leave; that only one answer fits; or, where the
answers are too many to count, that only guesses which fit every score can win.

#### Scenario: The opening of a Standard board

- **WHEN** a hint is asked on a fresh board under `c6p4g10Bm`
- **THEN** its one step is the guess `1, 1, 2, 2`, and its words say that at
  most 256 of the 1296 answers will be left

### Requirement: Hint: Following the hint wins on the presets

A player who applies the first step of a freshly computed hint until the game
ends SHALL win within the row limit on the presets.

#### Scenario: A Standard answer

- **WHEN** a Standard board is played by the hint alone
- **THEN** it is won within ten rows

### Requirement: Look: Guess's answer row is the board's squares

Below the rows, Guess SHALL draw one square for each peg of the answer, holding
a small piece for every color the player has not ruled out there, each color in
the same place in every square. The suggestion of a hint SHALL be shown in the
squares of the row being written, a ringed piece of the suggested color in
each.

#### Scenario: A ruled-out color

- **WHEN** a color is ruled out of a square
- **THEN** the square draws every other color's piece and not that one

## MODIFIED Requirements

### Requirement: Rules: Guess scores submitted rows with Knuth feedback

A submitted row SHALL be scored against the answer: a black peg for each square
holding its color of the answer, and a white peg for each further color match,
counted color by color as the smaller of the row's and the answer's count less
the black ones. A blank square SHALL score nothing.

#### Scenario: Feedback counts black then white pegs

- **WHEN** a row with two pegs in the correct place and one further peg of a
  color present elsewhere in the answer is submitted
- **THEN** its score is two black pegs and one white

#### Scenario: A blank peg is refused where blanks are off

- **WHEN** a row with an empty square is submitted where blanks are off
- **THEN** no move is made

### Requirement: Params: Guess's parameters

Params SHALL be the number of colors (`c`), of pegs (`p`) and of rows (`g`),
whether blanks are allowed (`b` or `B`) and whether colors repeat (`m` or `M`),
written `c{colors}p{pegs}g{rows}{b|B}{m|M}`. Decoding SHALL read the fields in
any order, one left out at its default.

#### Scenario: Params round-trip and lenient decode

- **WHEN** params of 8 colors, 5 pegs and 12 rows, with repeats and no blanks,
  are encoded
- **THEN** the result is `c8p5g12Bm`
- **AND** decoding `Mg5p3c4b` opens `c4p3g5bM`

### Requirement: Params: Guess refuses params no board can be dealt for

Guess SHALL take 2 to 10 colors, at least 2 pegs and at least 1 row, and where
no color repeats, at least as many colors as pegs.

#### Scenario: Too few colors to repeat none

- **WHEN** `c3p4M` is read
- **THEN** it is refused as "Colors must be at least 4 with no duplicates."

#### Scenario: Invalid params are rejected

- **WHEN** params repeat no color and hold 3 colors for 4 pegs
- **THEN** they are refused

### Requirement: Description: Guess descriptions are obfuscated solution bitmaps

A desc SHALL be the answer, a byte a peg, masked with the shared
`obfuscateBitmap` and hex-encoded. A desc SHALL be refused that is too short or
too long, holds a color the board does not have, or, where no color repeats,
repeats one.

#### Scenario: A hand-typed answer with a repeat is refused where repeats are off

- **WHEN** a desc holding one color twice is opened where no color repeats
- **THEN** it is refused as contradicting itself

#### Scenario: A description round-trips through obfuscation

- **WHEN** a dealt desc is opened
- **THEN** the hidden answer is the one dealt

#### Scenario: A corrupted description is rejected

- **WHEN** a desc of the wrong length, or one unmasking to a color the board
  does not have, is opened
- **THEN** it is refused with its reason

### Requirement: Controls: A tap selects a peg of the working row

A press on a square of the row being written SHALL select it and leave notes
mode, so that a row can be edited rather than only filled, and a deliberate
mid-row blank stays expressible where blanks are allowed. A press on the
square already selected SHALL put the highlight away.

#### Scenario: A tap on an empty slot selects it

- **WHEN** an empty square of the row is tapped and a color key is pressed
- **THEN** that color lands in the square that was tapped

#### Scenario: A tap on a filled slot keeps the cursor

- **WHEN** a filled square of the row is tapped
- **THEN** it keeps its color and the cursor is shown on it

### Requirement: Controls: A hold stays off the panel

A square's hold SHALL stay off the panel: it is a modifier on a peg rather than
an element. It SHALL be reachable by a right click, by a long press on touch,
and by `CURSOR_SELECT2` at the cursor.

#### Scenario: A right click toggles a hold

- **WHEN** a square of the row is right-clicked, and then right-clicked again
- **THEN** it is held after the first and not after the second

### Requirement: Controls: The working row lives in the Ui and is rebuilt only when the row changes

The row being written, its holds, the cursor, the numbering of the pieces and
notes mode SHALL live in the `Ui`; a submitted row SHALL carry its held colors
into the next. The row SHALL be rebuilt only when the number of rows written
changes (a submit, an undo or redo of one, a reveal) and SHALL be left alone
across a change of notes.

#### Scenario: Holds carry pegs to the next guess

- **WHEN** a square is held and a guess that does not win is submitted
- **THEN** the next row already has that color there, and the others are empty

#### Scenario: A mark keeps the half-composed row

- **WHEN** two squares of the row are filled, a color is ruled out of a square
  of the answer row, and that mark is undone
- **THEN** the row still holds both colors after each

### Requirement: Controls: Guess marks an answer slot selected as a whole

A press anywhere on a square of the answer row SHALL select that square and
switch notes mode on; a press on the row being written SHALL switch it off.
Neither a right click nor a held finger on the answer row SHALL mark anything.

#### Scenario: A tap anywhere on an answer slot selects it for marking

- **WHEN** notes mode is off and the third square of the answer row is tapped
- **THEN** notes mode is on, the cursor is shown on that square, no move is
  made, and the row being written is unchanged

#### Scenario: A tap on the working row goes back to entering pegs

- **WHEN** a square of the answer row has been tapped and then the fourth
  square of the row being written is tapped
- **THEN** notes mode is off and the cursor is on the fourth square

#### Scenario: A held finger on the answer row marks nothing

- **WHEN** a square of the answer row is right-clicked, or held by a finger
  past the touch hold
- **THEN** the cursor is shown on that square in notes mode and no color is
  ruled out

### Requirement: Controls: Notes mode is the engine's pencil mode

Notes mode SHALL be the engine's pencil mode, so that the engine supplies the
Marks key and the indicator. In notes mode a shown cursor SHALL be on a square
of the answer row and SHALL NOT rest on the submit position. The Marks key and
`CURSOR_SELECT` SHALL therefore move a shown cursor between the rows in the
same column; the Marks key SHALL NOT itself show a hidden cursor.

#### Scenario: Notes mode keeps the cursor off the submit position

- **WHEN** notes mode is switched on while the cursor rests on the submit
  position
- **THEN** the cursor moves to the last square

#### Scenario: A row submitted in notes mode leaves a slot framed

- **WHEN** every square is held, notes mode is on, and a row that does not win
  is submitted, so that the next row arrives full
- **THEN** the cursor is on the last square of the answer row, and a color key
  rules its color out of that square

### Requirement: Controls: L numbers the colors

`L` SHALL switch numbers on the pieces on and off, each the digit of its
color's key and the tenth `0`, and SHALL act on a finished board too.

#### Scenario: The numbers after a loss

- **WHEN** the rows are exhausted, the answer is revealed and `L` is pressed
- **THEN** the pieces show their digits, and no move is made
