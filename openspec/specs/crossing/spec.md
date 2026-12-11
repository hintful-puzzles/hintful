# crossing Specification

## Purpose
Crossing (Nansuke), the puzzle of writing a list of numbers into a grid
crossword-fashion, so that each appears exactly once reading across or down.
Entry places whole numbers and follows the one being filled, generation leaves
no cell a clue cannot reach, and the hint explains one deduction at a time.

## Requirements

### Requirement: Rules: A full run that reads as no clue number is flagged live

Crossing SHALL show in the error color, as soon as its digits make it
certain and with no mistake check asked for (`Game.rules`), every digit of
a run that can no longer read any listed number: one with a digit that
every number of its length disagrees with, full or not, wherever in the run
that digit stands. A listed number written into two runs, or with no run
left that could read it, SHALL be drawn in the error color in the number
list and shown in conflict in the Numbers panel.

#### Scenario: A run filled with an unlisted number is framed at once

- **WHEN** the last empty cell of a run is filled so that the run reads as a
  number the list does not hold
- **THEN** every digit of the run is drawn in the error color without Check &
  Save being invoked

#### Scenario: A run is framed before it is full

- **WHEN** a digit is written into the middle square of a three-square run,
  whose first square is empty, that no listed three-digit number has in that
  square
- **THEN** that digit and every other digit of the run are drawn in the
  error color

#### Scenario: A number written twice is red in the list

- **WHEN** one listed number is written into two runs
- **THEN** that number is drawn in the error color in the list under the board

### Requirement: Rules: Crossing's findMistakes compares the board with the unique solution

`findMistakes` SHALL flag every placed digit that contradicts the board's one
answer and every empty cell whose pencil notes have crossed out its solution
digit.

#### Scenario: Entering the wrong digit is caught by Check & Save

- **WHEN** the player places a digit that contradicts the unique solution and
  invokes Check & Save
- **THEN** the cell is flagged as a mistake and the save is refused

### Requirement: Rules: Crossing is complete when every clue is placed exactly once

The game SHALL be reported complete when every run matches exactly one clue
number and each clue number is used once.

#### Scenario: Placing every clue exactly once wins

- **WHEN** a move fills the grid so every run matches exactly one clue number and
  each clue number is used once
- **THEN** the game is reported solved

### Requirement: Params: A Crossing params string may leave out its height and its difficulty

Crossing's params, a size, a symmetric-walls flag and a difficulty, SHALL be
bounded and encoded as its `paramConfig` and its declared codec give
(`engine-params`, "A game declares its params encoding once, and both codec
halves are derived"), and its menu SHALL be what `presets` builds. A params
string that omits the height SHALL decode as a square board, and one with no
difficulty letter SHALL decode as Easy.

#### Scenario: A string that leaves a field out

- **WHEN** `7x4S`, written before the game had tiers, is decoded
- **THEN** it decodes as Easy
- **AND** a string omitting the height is read as a square board

### Requirement: Params: Crossing refuses a board with no side of 4

`validateParams` SHALL refuse a board whose width and height are both below
4, and a board with a side below 2, whether it is to be dealt or comes with
its description.

#### Scenario: Both sides below the minimum

- **WHEN** parameters are validated with both width and height below 4
- **THEN** `validateParams` refuses them with "Width or height must be at
  least 4."

#### Scenario: A side of one square

- **WHEN** a 1x9 board is validated
- **THEN** it is refused with "Width must be at least 2."

### Requirement: Params: A symmetric size with no board is refused

A symmetric-walls size with no joined layout that has one answer SHALL be
refused, for a deal and in the Custom dialog, with a sentence naming it: a
board two squares wide and an even number long, either way round, and 4×4.
The same sizes without symmetric walls SHALL be dealt.

#### Scenario: The sizes with no symmetric board

- **WHEN** `2x6Sde`, `8x2Sde` and `4x4Sde` are validated
- **THEN** each is refused, "No 2x6 puzzle has symmetric walls." for the
  first
- **AND** `2x6de`, `4x4de` and `2x7Sde` are accepted

### Requirement: Description: Crossing descriptions use the upstream run-length encoding

A Crossing description SHALL encode the walls in row-major order as alternating
runs, a decimal count for a run of open cells and a letter `a` to `z` for a run
of 1 to 26 wall cells, followed by a comma and the list of clue numbers as
decimal digits separated by commas. The clue numbers SHALL be stored sorted by
length and then lexicographically, the order the description emits.

#### Scenario: A generated description round-trips

- **WHEN** a description is generated and then decoded into a board and re-encoded
- **THEN** the resulting description is identical

### Requirement: Description: A Crossing description is validated against its board

Reading a description SHALL reject a character its place cannot hold, in the
wall section or in a clue number, whose digits are `1` to `9`. It SHALL reject
wall data that covers more cells than the board holds or fewer, a duplicate
clue number, and a clue list that the board's runs cannot read one for one,
a number too long for any run included. It SHALL reject a board with more
than one answer. An open square in no run, which upstream dealt, SHALL be
read as a wall.

#### Scenario: Upstream's open square in no run loads as a wall

- **WHEN** upstream's `4x4de:1a2a2a2a1a3,12,16,55,65,66,528,846`, whose top
  left square is open with a wall right of it and below it, is loaded
- **THEN** it loads, that square is drawn as a wall, and the board is
  finished without a digit there

#### Scenario: A description with an unknown wall character is rejected

- **WHEN** a description whose wall section contains a character outside the
  digit and `a` to `z` runs is validated
- **THEN** it is rejected as containing an invalid character

#### Scenario: A description with a duplicate clue number is rejected

- **WHEN** a description whose clue list repeats a number is validated
- **THEN** it is rejected as clues that contradict each other

#### Scenario: A description cut short is rejected

- **WHEN** a description ends before its wall section has covered the board
- **THEN** it is rejected as too short

#### Scenario: Two runs that read either number

- **WHEN** `4x3:4d4,1234,5678`, two four-square runs and two four-digit
  numbers, is read
- **THEN** it is refused as having more than one solution

### Requirement: Generation: Crossing's generator deals only uniquely solvable boards

A dealt board SHALL have one answer, and an Easy one SHALL be finished by the
description's techniques alone. On a dealt board no 2×2 block SHALL be fully
closed, the open cells SHALL be connected, and every open cell SHALL lie in a
run of two squares or more. Symmetric walls SHALL be the same turned half
round.

#### Scenario: A generated board is valid and connected

- **WHEN** an Easy board is generated
- **THEN** the description's techniques finish it, no 2×2 block of it is
  fully closed, and its open cells are connected

### Requirement: Solver: Crossing's techniques are its description's

Crossing's solver and hint SHALL run the techniques its description states,
each checked sound by the soundness check with a planted defect it finds:
a run only one number fits, a number only one run fits, a digit every fitting
number shares, crossing runs, the digits a run's numbers allow, and the two
checks that make the marks inconsistent, a full run that reads no number and
a number read twice. A check that only finds the marks inconsistent SHALL
never be a hint step.

#### Scenario: The soundness of each technique

- **WHEN** the soundness check runs on Crossing
- **THEN** each of its seven techniques is sound, and each planted defect is
  found unsound

### Requirement: Controls: Crossing is played by selecting a cell and entering a digit

Crossing SHALL be played by selecting an open cell and entering a digit, with a
separate pencil-mark mode for candidate notes. A press on a cell SHALL be the
engine's note-taking cell's (`engine-notes`, "The note-taking cell is one
shared mechanic"), but for the repeat click that turns the fill direction and
the clicks a held clue takes, which the requirements below state.

#### Scenario: A right click is the way into pencil marks

- **WHEN** an empty open cell is right-clicked while digit entry is the mode
- **THEN** pencil mode is on and the cell is selected for a note

### Requirement: Controls: A digit key enters, and Backspace, Space or 0 clears

With a cell selected, a digit key `1` to `9` SHALL place that digit, or in
pencil mode toggle that note, and Backspace, Space or `0` SHALL clear. Walls
SHALL NOT be editable.

#### Scenario: A no-op entry makes no move

- **WHEN** the player edits a wall cell
- **THEN** no move is made and the history is unchanged

### Requirement: Controls: Crossing advances the selection along the number being filled

Entering a digit SHALL move the selection to the next cell of the run being
filled, also where the cell already held that digit and no move is made. The
behavior SHALL be the `auto-advance` preference, on by default. The selection
SHALL NOT advance after clearing a cell or after a pencil mark. After the
run's last digit the cursor SHALL stay in the run, and a highlight the pointer
placed SHALL be put away, as after any pointer entry; a keyboard cursor stays
shown.

#### Scenario: A number typed over a cell that already holds its digit

- **WHEN** a run's first cell holds a 4 and the player selects it and types 4
  and then 7
- **THEN** the 4 makes no move and the selection steps on, and the 7 goes in
  the second cell

#### Scenario: A whole number is typed after one selection

- **WHEN** a cell at the start of a run is selected and digits are typed
- **THEN** each digit fills the next cell of that run in turn, and the selection
  remains visible throughout

#### Scenario: The selection stops at the end of the run

- **WHEN** the first cell of a run is clicked and every digit of the run is
  typed
- **THEN** the cursor does not leave the run, and after the last digit no cell
  is highlighted, no run is marked and no clue is colored

#### Scenario: Auto-advance switched off

- **WHEN** `auto-advance` is off, a run's first cell is selected with the
  keyboard cursor and `4` and then `7` are typed
- **THEN** the cell holds 7 and the cursor has not moved

### Requirement: Controls: The fill direction is remembered and set by three gestures

The direction the selection advances in SHALL be remembered between entries. It
SHALL be set by the arrow key last used, by selecting a cell that belongs to
only one run, which snaps it to that run, and by clicking an already-selected
cell that belongs to both a horizontal and a vertical run, which toggles it.
Where a repeat click has no direction to toggle, it SHALL deselect the cell.

#### Scenario: Clicking a crossing cell again changes direction

- **WHEN** the already-selected cell lies in both a horizontal and a vertical run
  and is clicked again
- **THEN** the fill direction changes between across and down and the cell stays
  selected

### Requirement: Controls: Crossing places whole clue numbers from the list

The clue list SHALL be interactive. Clicking a clue SHALL pick it up, and
clicking a run that can still take it SHALL write the whole clue in as a single
move. With a cell already selected for digit entry, clicking a clue that can go
in a run through it SHALL place it immediately.

#### Scenario: A clue is placed into the selected cell's run

- **WHEN** a cell is selected and a clue that can go in its run is clicked
- **THEN** the whole clue is written into that run as one move

### Requirement: Controls: A clue that fits both runs goes to the more written-in one

Where both runs through the selected cell can take the clue, it SHALL be placed
in the run whose squares are already the more written-in, and only a tie SHALL
be settled by the current fill direction: a blank run admits every unused clue
of its length and so is no evidence of which run the player meant.

#### Scenario: A clue completes the partly-written run rather than the blank one

- **WHEN** one run through the selected cell already carries digits the clue
  agrees with, the crossing run is blank, and both could take the clue
- **THEN** the clue is written into the partly-written run, whichever way the
  fill direction happens to be pointing

### Requirement: Controls: A clue's availability is decided from the player's entries alone

A clue can go in a run when it is the run's length, agrees with every digit
already entered there, and is not already written into another run.
Availability SHALL be decided from the player's own entries alone, and SHALL
NOT take the solution or the satisfiability of crossing runs into account, so
that the aid does not perform the puzzle's deduction.

#### Scenario: A clue used elsewhere is not offered again

- **WHEN** a clue has been written into one run
- **THEN** no other run offers or accepts it

### Requirement: Controls: A held clue is put down by a second click, a click where it cannot go, or an entry

Clicking the held clue again SHALL put it down, and clicking another clue
SHALL act on that one as on any clue. Clicking an open square none of whose runs
can take the held clue SHALL put it down and select the square as any click
does. A digit or a clearing key pressed with a cell selected SHALL put it
down. A clue dropped into a run SHALL leave the clicked square selected. A click on
a wall, a right-click, an arrow and Enter SHALL leave the clue held.

#### Scenario: A click where the clue cannot go

- **WHEN** a three-digit clue is held and a square whose runs are both of
  other lengths is clicked
- **THEN** no clue is held, nothing is written, and that square is selected

#### Scenario: A click on a wall

- **WHEN** 871 is held on `2d2a1a1a5a2a3,16,18,64,88,94,871,893,4687,6633`,
  a `5x5` board whose top row is two open squares and then three walls, and
  the third square of that row is clicked
- **THEN** 871 is still held, and it is still held after a right-click on the
  first square and after an arrow

#### Scenario: A drop leaves the square selected

- **WHEN** a clue is held with no cell selected and a square of a run that can
  take it is clicked
- **THEN** the clue is written into the run and that square is selected

### Requirement: Controls: Crossing's reference lists the numbers and those that fit the selected square

Crossing's reference SHALL be titled "Numbers" and list every clue number
under its length: placed where it is written into one run, in conflict where
it is written into more, outstanding where it fits, and ruled out otherwise.
With a square selected for digit entry, a number SHALL fit where a click on
the list would write it into a run through that square; with none, where
some run can still take it. The reference SHALL follow the selection as it
moves.

#### Scenario: The numbers that fit a selected crossing

- **WHEN** a square at the crossing of a five-square run and a two-square run
  is selected on a bare board
- **THEN** the reference shows every five- and two-digit number outstanding
  and every other number ruled out

### Requirement: Controls: Crossing's reference searches, filters and takes a number as the list does

Crossing's reference SHALL ask for a search box, with a "Fits" filter for
outstanding numbers and "Placed" for placed ones and those in conflict.
Selecting a number SHALL do what a click on it in the list under the board
does: write it into a run through the selected square that takes it, and
otherwise pick it up.

#### Scenario: Picking a number up from the reference

- **WHEN** no square is selected and the player selects 54384 in the
  reference
- **THEN** 54384 is held, the board previews it in every run that can take
  it, and a click on such a run writes it in

#### Scenario: Writing a number in from the reference

- **WHEN** a square is selected for digit entry and the player selects, in
  the reference, a number that fits a run through it
- **THEN** the number is written into that run as one move

### Requirement: Preferences: Marking the runs on the board is a preference

Marking the runs through the selected cell on the board (`highlight-runs`)
SHALL be available as a preference, on by default. The clue list SHALL NOT be
colored by where each clue fits: that is the reference's "Fits".

#### Scenario: The board marking follows its preference

- **WHEN** the preference for marking runs on the board is turned off
- **THEN** the board is no longer marked when a cell is selected

### Requirement: Hint: The hint names the technique, not the candidate elimination

The hint SHALL say the named technique of each step: that only one listed
number still fits the run, that a listed number still fits one run only,
that every still-fitting number agrees on a digit in this position, or that
the across and down numbers crossing in a square have only one digit in
common there. A note struck from a square SHALL be said as the digits no
still-fitting number of its run puts there.

#### Scenario: A positional deduction names what the fitting numbers agree on

- **WHEN** every listed number that still fits a run carries the same digit at
  one position
- **THEN** that cell is offered as that digit, and the explanation states that
  every number still fitting the run has it there

#### Scenario: Two crossing numbers agreeing on one digit is offered as its own deduction

- **WHEN** the numbers that can still go in a square's across run and those
  that can still go in its down run share exactly one digit there
- **THEN** that square is offered as that digit, and the explanation says the
  across and down numbers have only that digit in common

#### Scenario: A run determined by a single remaining number is offered whole

- **WHEN** exactly one unplaced listed number matches a run's length and agrees
  with the digits and notes already in it
- **THEN** the hint offers that number as a single placement filling the whole
  run, and the explanation states that only one number still fits

#### Scenario: A number with one run left is offered whole

- **WHEN** a listed number not yet written in still fits exactly one run as the
  board shows it, and that run still fits other numbers
- **THEN** the hint offers that number as a single placement filling the run,
  and the explanation states that it still fits only that run

### Requirement: Hint: A number still fits a run only as the board shows it

A listed number SHALL count as still fitting a run only as the board shows it:
the number is the run's length, is not written into another run, and agrees
with every square of the run, with the square's entered digit, or else with its
pencil notes when it has any. Every step's premise SHALL hold under that
reading of the board it is shown on.

#### Scenario: A note rules a number out of the fitting set

- **WHEN** a square of a run carries pencil notes that leave out the digit a
  listed number would put there
- **THEN** the hint does not count that number among those still fitting the run

### Requirement: Hint: The narration states the elimination that does the work

Where one named technique can be forced by more than one kind of elimination,
the narration SHALL state the one that actually rules the other candidates out,
and SHALL NOT cite entries the board does not carry.

#### Scenario: A placement whose premise lives in the notes says so

- **WHEN** only one listed number fits a run because the notes in its squares rule
  the others out
- **THEN** the explanation states that it is the notes in the run that only one
  number fits

### Requirement: Hint: Crossing's marks are its legend's, on the clue list as on the grid

Every step's explanation SHALL name the run its deduction reasons over. A
role of `hint.marks` SHALL mark a number in the clue list below the grid as it
marks a square, so a premise about which listed numbers still fit a run is
visible where the numbers are.

#### Scenario: The evidence includes the numbers the deduction reasons over

- **WHEN** a hint is displayed whose premise is which listed numbers still fit a
  run
- **THEN** those numbers are highlighted in the clue list as well as the run
  being highlighted on the grid

### Requirement: Hint: Each kind of hinted action has its own mark

The four kinds of action Crossing admits, placing a whole number into a run,
entering a single digit, writing notes into a cell, and ruling a candidate out
of a cell's notes, SHALL each be marked in the shape of the action it
represents, so that one hint color cannot stand for two different actions. A
ruled-out candidate SHALL be marked on the candidate itself and not on the
whole cell.

#### Scenario: A ruled-out note is struck where it stands

- **WHEN** a hint rules a digit out of a cell's pencil notes
- **THEN** a line is drawn through that digit among the cell's notes

### Requirement: Hint: A displayed hint owns the board's coloring

While a hint is displayed, the wash that marks the runs through the selected
square SHALL be suppressed, so that a washed square never means two things at
once. The selected square SHALL still be shown, on a square the hint marks
and off it.

#### Scenario: Clicking into the hint keeps it, and shows where the cursor is

- **WHEN** a hint is displayed and the player selects a square, one it marks
  or another
- **THEN** the hint stays displayed, the selected square shows its cue, and
  the runs through it are not washed until the hint is put away

### Requirement: Hint: Crossing's hint finishes an Unreasonable board from digits tried rightly

On an Unreasonable board the hint's steps SHALL be those its deductions force
from the player's digits and notes, and with a digit entered as the solution
has it wherever the hint stops, the hint SHALL finish the board.

#### Scenario: The hint goes on from a digit tried rightly

- **WHEN** the hint is followed on an Unreasonable board until it refuses, and
  a digit is entered as the solution has it wherever the hint stops
- **THEN** the hint finishes the board

### Requirement: Hint: A number's one run is shown by the squares that rule it out elsewhere

A step that gives a listed number the one run it still fits SHALL mark that
number in the clue list and the run's empty squares as what it decides, the
run as the one its sentence names, and, as its evidence, the squares of every
other unfilled run of that length whose digit or pencil notes the number
disagrees with. Its premise SHALL hold as the board shows it: the number SHALL
fit no other run under the reading every step is held to.

#### Scenario: The squares that keep a number out are outlined

- **WHEN** the hint is asked on the 4×2 board `a5a1,26,41,46,414` with 414
  written in
- **THEN** it offers 26 for the two-square across run, and its evidence is the
  two squares holding a 4 at the head of the down runs

#### Scenario: A number's one run waits for the notes that show it

- **WHEN** the hint is followed on a board the solver's first two deductions
  stop on, where each number still fits several runs as the board is dealt
- **THEN** note steps come before the step that gives a number its one run,
  and at that step the number fits no other run as the board then shows it

### Requirement: Hint: Crossing's hint looks for a whole run first and a note last

Each step SHALL be the first the board shows of: a run only one listed number
still fits; a number that still fits only one run; a square all of a run's
still-fitting numbers agree on; a square whose across and down numbers share
one digit; and a strike of the digits no still-fitting number of a run puts
in one of its squares, its notes written first where the square has none.

#### Scenario: A whole run before a single square

- **WHEN** the board shows both a run that only one number still fits and, in
  another run, a square every still-fitting number agrees on
- **THEN** the plan's first step writes the number into its run

#### Scenario: A note nothing supports, where deduction has run out

- **WHEN** no placement follows on an Unreasonable board, and a square's notes
  hold a digit that no number still fitting its across run has in that place
- **THEN** the hint's step strikes that digit from the square's notes

### Requirement: Hint: A Crossing step about both runs through a square stripes both

A step that reasons from the across run and the down run through one square
SHALL stripe both runs, which cross at the ringed square, and SHALL name each
by its direction.

#### Scenario: Two runs crossing at the square

- **WHEN** the numbers still fitting a square's across run and those still
  fitting its down run share exactly one digit there
- **THEN** the step rings the square and stripes both runs
- **AND** its sentence names one as the across run and the other as the down
  run

### Requirement: Hint: A number written whole is one step

A single deduction that forces several cells SHALL be presented as one hint and
not as one hint per cell, most importantly a whole run determined by the
single remaining number that fits it. The step SHALL stay on track while the
player types the number in a digit at a time.

#### Scenario: A run filled by one deduction is a single hint

- **WHEN** a deduction determines every cell of a run at once
- **THEN** one hint is presented covering the whole run, not one hint per cell

#### Scenario: A whole number typed by hand

- **WHEN** the hint offers a five-digit number for a run and the player types
  its digits along the run one at a time
- **THEN** the step stays displayed with its remaining squares ringed, and
  the last digit completes it

### Requirement: Look: Selecting a cell marks its runs and leaves the list plain

Selecting a cell SHALL mark the runs through it on the board, and the clue
list SHALL stay in its plain ink: which clues fit is the reference's to show.
A clue already written into the grid SHALL remain struck off.

#### Scenario: Both runs through the selected cell are answered for

- **WHEN** a cell lying in both a horizontal and a vertical run is selected
- **THEN** both runs are marked on the board, each in its direction's color,
  and every clue not yet written into the grid is in the plain ink

#### Scenario: A clue on the board stays distinguishable from an unavailable one

- **WHEN** one clue has been written into the grid and another simply cannot go
  in the selected run
- **THEN** the first is struck off and the second is in the plain ink

#### Scenario: The same cell selected for pencil marks

- **WHEN** a cell lying in both a horizontal and a vertical run is selected
  while pencil mode is on
- **THEN** the other cells of both runs are marked, each in its direction's
  color, the selected cell carries the pencil selection on its own surface, and
  every clue not yet written into the grid is in the plain ink

### Requirement: Look: Pencil marks and the pencil selection stay visible on a marked run

Pencil marks in a cell of a marked run SHALL remain legible, and a cell
selected for pencil marks SHALL show that selection whether or not it holds a
digit.

#### Scenario: Candidates in a marked run can be read

- **WHEN** a run is marked and one of its empty cells holds pencil marks
- **THEN** those marks are drawn in the ink a placed digit takes on the run's
  color, not in the pencil ink

#### Scenario: A filled cell selected for pencil marks

- **WHEN** a cell holding a digit is selected while pencil mode is on
- **THEN** the cell shows the pencil selection

### Requirement: Look: Across and down each have one color

Horizontal and vertical runs SHALL be distinguished by color. The color SHALL
denote the run's direction and not whether it is the one being filled, so
that changing the fill direction does not change what any color means.

#### Scenario: Changing the fill direction leaves each run its color

- **WHEN** a cell lying in both runs is selected and the fill direction is
  toggled
- **THEN** the horizontal run is still marked in the across color and the
  vertical run in the down color

### Requirement: Look: The two direction colors are of equal strength

The two direction colors SHALL be of equal strength, so that neither direction
reads as more important: equal in perceived lightness and colorfulness, not
merely in their color components, and judged on the colors actually rendered.

#### Scenario: Neither direction's color is stronger than the other's

- **WHEN** the colors the renderer emits for the two directions are measured
  perceptually
- **THEN** they have the same lightness and the same colorfulness

### Requirement: Look: A held clue shows every run it could go in

A held clue SHALL be previewed by indicating every run that can still take it.
The preview SHALL distinguish what it knows from what it is guessing: the
clue's digits SHALL be shown in place only when exactly one such run remains. A
clue already written into the board SHALL indicate the run it occupies.

#### Scenario: A picked-up clue shows every run it could go in

- **WHEN** a clue is clicked with no cell selected
- **THEN** it is shown as held, and every run that could still take it is
  indicated, without its digits being written into any of them

#### Scenario: A clue with one remaining run is previewed in place

- **WHEN** only one run can still take the held clue
- **THEN** its digits are previewed in that run's empty cells

#### Scenario: A clue already on the board shows where it is

- **WHEN** a clue that has been written into a run is clicked
- **THEN** the run it occupies is indicated

### Requirement: Look: A wash replaces a square's surface, empty or filled

A run's direction wash SHALL replace the surface of an empty square and of a
square holding a digit alike. A digit on it SHALL be drawn in the paper color,
which reads on that wash in both schemes where ink does not. The keyboard
cursor on a wall SHALL be corner brackets in a color that stands off the wall
in both schemes.

#### Scenario: A filled square in a marked run takes the run's wash

- **WHEN** a cell is selected for digit entry with the board marking on and no
  hint displayed, and another square of one of its runs holds a digit
- **THEN** that square is filled with the run's direction color in place of the
  lifted surface

### Requirement: Look: The completion flash lights the squares holding digits and never a wall

The completion flash SHALL sweep the squares holding digits, and a wall SHALL
never be lit.

#### Scenario: A wall takes no part in the flash

- **WHEN** the completion flash runs
- **THEN** squares holding digits are lit in turn, and each wall keeps its fill

### Requirement: Look: The number list sits below the grid and shows how often each clue is placed

`redraw` SHALL draw pencil marks in an empty square and a number-list panel
below the grid, with each clue colored by how many times it is placed: plain
ink where it is in no run, struck off in the used-up color where it is in
one, and in the error color where it is in more.

#### Scenario: A clue written into the grid is drawn as used up

- **WHEN** exactly one run on the board reads as a listed number
- **THEN** that number is drawn in the list in the used-up color

### Requirement: Look: Crossing's squares are flat, a digit told by its ink

`redraw` SHALL draw the board without a bevel: nothing on it is a thing the
player moves. An open square SHALL be the collection's cell surface, a digit
on it in the entry ink, and a wall SHALL be one flat, strong fill that is told
from the surface in both schemes.

#### Scenario: Nothing on the board is beveled

- **WHEN** a board holding walls and digits is drawn
- **THEN** each wall is one flat fill and each open square one flat fill of
  the cell surface
- **AND** no filled polygon is drawn
