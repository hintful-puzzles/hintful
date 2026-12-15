# guess Specification

## Purpose
Guess, the Mastermind puzzle of deducing a hidden combination of colors from the
feedback each submitted row earns: its params and obfuscated solution
descriptions, Knuth-style scoring, the row a player composes with keys, taps and
holds, the answer row the player keeps rule-out marks in, the mistake check on
those marks, and the hint that fills the row and suggests a guess.

## Requirements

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

### Requirement: Rules: Guess is won or lost by the rows on the board

Guess SHALL be a Mastermind clone: the player deduces a hidden combination of
`npegs` color pegs drawn from `ncolors` colors within `nguesses` guess rows. The
game SHALL be won when the last submitted row has every peg in the correct
place, and lost, with the solution revealed, when the rows are exhausted
without a win.

#### Scenario: A correct guess wins

- **WHEN** the submitted row equals the solution
- **THEN** the row's feedback is all correct-place, and `status()` returns
  `"solved"`

#### Scenario: Exhausting the rows loses and reveals

- **WHEN** the final available row is submitted without matching the solution
- **THEN** `status()` returns `"lost"` and the solution becomes visible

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

### Requirement: Controls: Guess offers one key per color

Guess SHALL offer an on-screen key for each of its colors, a Clear key, and a
Submit key. Pressing a color key SHALL place that color in the working row and
move the cursor to where the next one will go, exactly as the matching digit on
a physical keyboard does; Clear SHALL rub out a color; Submit SHALL send the row
when it is markable.

#### Scenario: A guess is committed from panel buttons alone

- **WHEN** a color key is pressed once per peg on a fresh board and then the
  submit key, with no pointer input anywhere in the sequence
- **THEN** a guess move is committed

### Requirement: Controls: A key acts whether or not the cursor is shown

Outside notes mode a color key or Clear SHALL act whether or not the cursor is
shown, revealing it, and the Submit key SHALL act whether or not it is shown.
With no cursor a color SHALL go to the first empty slot, so that a player who
has never moved a cursor can fill a row by pressing colors alone.

#### Scenario: The first key of a fresh board

- **WHEN** a color key is pressed on a fresh board whose cursor has never been
  shown
- **THEN** the color lands in the first slot and the cursor is shown on the
  second

### Requirement: Controls: Guess's tenth color is the zero key

The tenth color SHALL be the `'0'` key, which the game reads as ten: its
colors stop at ten, so an `'a'` key would be one the game refuses.

#### Scenario: The tenth color is the zero key

- **WHEN** the keypad is requested for a ten-color game
- **THEN** the tenth key sends `'0'` and the Clear and Submit keys are still the
  last two entries

### Requirement: Controls: The Submit key is always offered and only the panel sends it

The Submit key SHALL carry a button code this frontend's key map does not send,
so that the panel is its only emitter and it cannot collide with a bare-letter
app shortcut. It SHALL be offered unconditionally, because `requestKeys` takes
params alone, and SHALL be declined on a row that is not markable. The status
line SHALL carry the refusal's reason (see "Guess says why a row will not go").

#### Scenario: Submit on a row that is not ready

- **WHEN** the Submit key is pressed on a fresh board with an empty working row
- **THEN** no move and no UI update is produced

### Requirement: Controls: Guess never submits a row on its own

Submitting SHALL NOT happen automatically when the last slot is filled. Undo
cannot give a submitted row back, because `changedState` rebuilds the working
row from the holds alone, so an automatic submission would be a retype rather
than a mistake to correct.

#### Scenario: Filling the last slot waits for Submit

- **WHEN** a color key fills the last empty slot of the working row on a
  Standard board
- **THEN** no guess move is made and the cursor rests on the submit position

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

### Requirement: Controls: The panel is the pointer's only way to choose a color

A tap SHALL select a slot, of the working row or of the answer row (see "Guess
marks an answer slot selected as a whole"), and never a color inside one. The
key panel SHALL be the pointer's only way to choose a color, so a player who
turns the on-screen keypad off (`showPuzzleKeyboard`) SHALL enter pegs and marks
with the physical keyboard's digits.

#### Scenario: A tap on one color's block chooses no color

- **WHEN** an answer slot is tapped on the block of one of its colors
- **THEN** the slot is selected, no mark move is made, and no peg is placed

### Requirement: Controls: Guess's keyboard cursor is one-dimensional

The keyboard cursor SHALL be one-dimensional: the peg the next color will fill,
or, in notes mode, the answer slot the next mark goes in. `CURSOR_SELECT` SHALL
submit from the submit position and SHALL toggle notes mode on a slot; with the
cursor hidden it SHALL be declined. A digit SHALL name a color in one press,
from the keyboard and from the panel both, so that no game state is reachable
only by walking a list.

#### Scenario: Enter on a slot toggles notes mode

- **WHEN** the cursor is shown on a peg of the working row and `CURSOR_SELECT`
  is pressed twice
- **THEN** notes mode is switched on by the first press and off by the second,
  and no move is made

### Requirement: Controls: A hold stays off the panel

A square's hold SHALL stay off the panel: it is a modifier on a peg rather than
an element. It SHALL be reachable by a right click, by a long press on touch,
and by `CURSOR_SELECT2` at the cursor.

#### Scenario: A right click toggles a hold

- **WHEN** a square of the row is right-clicked, and then right-clicked again
- **THEN** it is held after the first and not after the second

### Requirement: Controls: Guess remembers a half-composed row across a save

Guess SHALL provide `uiCodec.encode` and `uiCodec.decode`, carrying the working row and the
live holds, which replaying the move log cannot recover. The encoding SHALL be
one field per slot, comma-separated: the peg's color number, `0` for an empty
slot, followed by `_` when the slot is held (`3_,0,5,2`). `uiCodec.decode` SHALL
treat a peg the params have no color for as an empty slot, and SHALL leave the
cursor where the next color will go.

#### Scenario: A half-composed row survives a save

- **WHEN** a working row is partly filled with a hold set, encoded through
  `uiCodec.encode`, and decoded into a freshly built `Ui`
- **THEN** the restored row and holds equal the originals and the restored
  cursor rests on the first empty slot

#### Scenario: A peg no color exists for is dropped

- **WHEN** `uiCodec.decode` is given a peg outside `1..ncolors`
- **THEN** that slot is left empty and the rest of the row still decodes

### Requirement: Controls: Guess leaves the hint letters to the app

Guess SHALL NOT consume `'h'`, `'H'` or `'?'`, which reach the app's Hint
command.

#### Scenario: The hint letters reach the app

- **WHEN** `'h'`, `'H'` or `'?'` is pressed on a board in play
- **THEN** `interpretMove` returns `null`

### Requirement: Controls: A color lands in the selected slot, else the first empty one

A color the player enters SHALL land in the slot they have selected, and, when
none is selected, in the first empty slot of the working row, because holds
carry a row pre-filled out of order. After any transition that changes the row
being played, and after every entry, the cursor SHALL rest on the first empty
slot. With none it SHALL rest on the last slot in notes mode, else on the submit
position when the row is markable, else on the slot just entered, or the first
after a transition.

#### Scenario: The first key after a submit does not overwrite a held peg

- **WHEN** a row is submitted with holds on pegs 0 and 2, leaving the next
  working row pre-filled at those two slots, and a color key is then pressed
- **THEN** the color lands in slot 1 and both held pegs keep their colors

#### Scenario: A full row that cannot go keeps the cursor on a slot

- **WHEN** the last slot of a row is filled with a color the row already holds,
  in a game with `allowMultiple: false`
- **THEN** the cursor rests on that slot and not on the submit position

### Requirement: Controls: A color is declined when the row is full and no slot is selected

A color SHALL be declined when the row is full and no slot is selected: there
is nowhere for it to go, and overwriting a slot the player did not name would be
a guess about which one they meant.

#### Scenario: A color key on a full row

- **WHEN** the working row is full, no slot is selected, and a color key is
  pressed
- **THEN** no move and no UI update is produced and the row is unchanged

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

### Requirement: Controls: In notes mode a color key rules its color out

In notes mode a color key or digit SHALL rule its color out of the selected
slot, or back in when it is already out, and Clear SHALL put every color back in
that slot. With no slot selected, both SHALL be declined.

#### Scenario: A color key marks the selected slot

- **WHEN** the third answer slot has been tapped and the fifth color key is
  pressed
- **THEN** a mark move rules color 5 out of the third answer slot

#### Scenario: Notes mode with no cursor shown

- **WHEN** notes mode is switched on by the Marks key on a board whose cursor
  has never been shown, and a color key is pressed
- **THEN** no move and no UI update is produced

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

### Requirement: Controls: Guess's rub-out keys act on the row the frame is on

Outside notes mode the erase key SHALL clear the selected slot when it holds a
color, and otherwise SHALL backspace: rub out the rightmost filled slot the
player is not holding. Backspacing SHALL walk past a held slot, which was
carried over rather than typed, and SHALL be declined when every filled slot is
held. The key SHALL never write past the last peg. `D` and `d` SHALL do what
the erase key does in either mode, and in notes mode touch no peg.

#### Scenario: Clearing on the submit position backspaces

- **WHEN** the working row is full, so the cursor sits on the submit position,
  and the clear key is pressed
- **THEN** the last color the player typed is rubbed out, the row keeps its
  length, and the guess submitted next executes

#### Scenario: Backspace leaves a held peg alone

- **WHEN** the only filled slots left are held ones and the clear key is pressed
  with nothing selected
- **THEN** no move and no UI update is produced and the held colors are kept

#### Scenario: The letter key clears the framed slot's marks in notes mode

- **WHEN** notes mode is on with the frame on the second answer slot, which has
  a color ruled out, the working row is full, and `d` is pressed
- **THEN** the color is put back in the second answer slot, no peg of the
  working row changes, and notes mode stays on

#### Scenario: The letter key rubs out a peg outside notes mode

- **WHEN** notes mode is off, the cursor is on the second slot of a full
  working row, and `d` is pressed
- **THEN** the second peg of the working row is rubbed out

### Requirement: Controls: L numbers the colors

`L` SHALL switch numbers on the pieces on and off, each the digit of its
color's key and the tenth `0`, and SHALL act on a finished board too.

#### Scenario: The numbers after a loss

- **WHEN** the rows are exhausted, the answer is revealed and `L` is pressed
- **THEN** the pieces show their digits, and no move is made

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

### Requirement: Status bar: Guess says why a row will not go

While the game is in play the status line SHALL name the guess in progress and
the number available, and, when the working row cannot be submitted because a
color repeats under `allowMultiple: false`, SHALL read `Guess N of M: this
game allows no repeated colors.`: a submit that is silently declined reads to
a player as a broken key.

#### Scenario: A repeat under no-duplicates is explained

- **WHEN** the working row is filled with a repeated color in a game with
  `allowMultiple: false`
- **THEN** the submit key produces no move and the status line ends `: this
  game allows no repeated colors.`

#### Scenario: The explanation goes when the repeat does

- **WHEN** the repeated color is replaced by one the row does not already hold
- **THEN** the status line no longer mentions repeated colors and the submit key
  produces a guess move

### Requirement: Status bar: Guess's status bar counts the guesses and says how the game ended

While the game is in play the status bar SHALL read `Guess N of M`, N being
the row being composed and M the rows allowed, followed by `: ready to
submit.` when the working row can be submitted. A won game's own words SHALL
be `Solved in N guesses.`, or `Solved in 1 guess.`, which follow the engine's
completion words, and a lost game SHALL read `Out of guesses: the answer is
revealed.`

#### Scenario: A fresh Standard board

- **WHEN** a board is opened under `c6p4g10Bm`
- **THEN** the status bar reads `Guess 1 of 10`

#### Scenario: The answer is the third row

- **WHEN** two wrong rows and then the answer are submitted
- **THEN** the status bar reads `COMPLETED! Solved in 3 guesses.`

#### Scenario: Solve on a fresh board

- **WHEN** Solve plays the answer as the first row
- **THEN** the status bar reads `Auto-solved. Solved in 1 guess.`

#### Scenario: The rows run out

- **WHEN** the last row allowed is submitted and is not the answer
- **THEN** the status bar reads `Out of guesses: the answer is revealed.`,
  with no word of the engine's before it

### Requirement: Look: Guess's answer row is the board's squares

Below the rows, Guess SHALL draw one square for each peg of the answer, holding
a small piece for every color the player has not ruled out there, each color in
the same place in every square. The suggestion of a hint SHALL be shown in the
squares of the row being written, a ringed piece of the suggested color in
each.

#### Scenario: A ruled-out color

- **WHEN** a color is ruled out of a square
- **THEN** the square draws every other color's piece and not that one
