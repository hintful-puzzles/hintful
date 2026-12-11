# subsets Specification

## Purpose
Subsets, the puzzle of placing every set of letters into a grid once, so that
the horseshoe symbols between neighbors state every superset relation there is.
It has an explained hint, a notation for ruling a set out of a cell, and a
two-way reference aid that shows, from the visible board alone, where a set can
go and what a cell can hold.

## Requirements

### Requirement: Rules: Subsets is solved when every set is placed once and every clue holds

The game SHALL be solved when every set is placed exactly once and every clue
holds. A horseshoe between two neighbors says that one cell's set contains the
other's; two neighbors with no horseshoe between them SHALL hold sets neither
of which contains the other.

#### Scenario: Completing the grid wins

- **WHEN** every set is placed exactly once so that all clues hold
- **THEN** the game is reported solved

### Requirement: Rules: Subsets flags mistakes for Check & Save

The game SHALL flag as mistakes for Check & Save: a set-value placed in more
than one cell; any
edge whose horseshoe relation, or missing-horseshoe disjointness relation, the
board already breaks, its live error; and, when the board has a unique
solution, any
letter marked or crossed out against that solution, and any
set ruled out of the cell that solution puts it in, each of which SHALL be
drawn in the mistake color.

#### Scenario: A duplicated placement is flagged as a mistake

- **WHEN** the same set-value is fully placed in two cells and mistakes are checked
- **THEN** both offending cells are reported as mistakes

#### Scenario: A wrong rule-out is a mistake

- **WHEN** a set is ruled out of the cell the unique solution puts it in
- **THEN** `findMistakes` reports that rule-out and the hint refuses

#### Scenario: A wrong letter that breaks no rule

- **WHEN** on `13RD,_,6R,_,_,_,_D,_UL,_R,12D,_,_DL,_UR,_,3U,10`, whose solution
  puts {D} in the second cell, B is marked present there and Check & Save is
  pressed
- **THEN** one mistake is reported, the B is drawn in the mistake color, and
  the board is not saved

#### Scenario: A wrong cross

- **WHEN** a letter the solution holds in a cell is crossed out there
- **THEN** `findMistakes` reports that slot, and its cross is drawn in the
  mistake color

### Requirement: Params: Subsets accepts only the 4×4 board over four letters

Parameters SHALL be a width, a height, a number of letters `n` and a
difficulty tier. Validation SHALL accept only `4×4` with `n = 4`, refusing
any other by the field it breaks.

#### Scenario: Unsupported parameters are rejected

- **WHEN** `6x6n5` and `4x4n3` are validated
- **THEN** they are rejected: "Width must be at most 4." and "Letters must be
  at least 4."

### Requirement: Params: The Custom dialog offers the tier alone

A Custom-parameters dialog SHALL be offered for the tier alone: the board
shape has exactly one legal value, so the tier is the only field.

#### Scenario: The dialog is opened

- **WHEN** the Custom dialog is opened for Subsets
- **THEN** it holds one field, the difficulty, and none for the width, the
  height or the universe size

### Requirement: Params: Subsets params are written `4x4n4` and a difficulty letter

`encodeParams` SHALL write the width, `x`, the height, `n` and the universe
size, and in the full form `d` and the tier's letter after them: `e` for Easy
and `t` for Normal. `decodeParams` SHALL read a width with no `x` as a square,
a string with no `n` as four letters, and a string with no `d` as Easy.

#### Scenario: The Normal preset and its short form

- **WHEN** the Normal preset is encoded in full and without the difficulty
- **THEN** the results are `4x4n4dt` and `4x4n4`
- **AND** `4x4n4` decodes as the Easy board

### Requirement: Params: A Subsets preset is titled by its board and its tier

There SHALL be one preset for each tier, titled `4x4`, the tier's name and
the number of letters the sets are drawn from.

#### Scenario: The Type menu

- **WHEN** the presets are listed
- **THEN** they read "4x4 Easy, 4 letters" and "4x4 Normal, 4 letters", for
  the params `4x4n4de` and `4x4n4dt`

### Requirement: Description: Subsets descriptions use the per-cell arrow encoding

A Subsets description SHALL encode the grid in row-major order as one
comma-separated token per cell: a decimal set number for a given cell or an
underscore for a blank cell, immediately followed by any of the arrow markers
`U`, `R`, `D`, `L` for the horseshoe clues leaving that cell.

#### Scenario: A generated description round-trips

- **WHEN** a description is generated and then decoded into a board
- **THEN** re-encoding that board yields the identical description

### Requirement: Description: A Subsets description is validated

Validation SHALL reject a description that carries more or fewer cells than
the grid holds (distinguishing which), that contains a set number out of range
for the universe, that omits a required separator, that uses an unexpected
character, that places an arrow pointing off the grid, or that places two
arrows on one edge which contradict each other.

#### Scenario: A description with the wrong number of cells is rejected

- **WHEN** a description carrying more or fewer cells than the grid has is
  validated
- **THEN** it is rejected with a message distinguishing too much data from too
  little

#### Scenario: Contradicting arrows on one edge are rejected

- **WHEN** a description places an arrow from a cell to its neighbor and the
  opposite arrow from that neighbor back
- **THEN** the description is rejected as contradictory

### Requirement: Description: A Subsets set number adds up its letters, and an arrow is written on the bigger set's cell

A given cell's number SHALL be the sum of its set's letters, A as 1, B as 2, C
as 4 and D as 8, so that 0 is the empty set. An arrow letter SHALL be written
on the cell whose set contains its neighbor's, and SHALL name the side that
neighbor is on. A cell's arrow letters SHALL come in the order `U`, `R`, `D`,
`L`, each at most once. `newState` SHALL refuse arrow letters in another
order, and a board giving one set to two cells, which no answer fits.

#### Scenario: A dealt board is read

- **WHEN** `13RD,_,6R,_,_,_,_D,_UL,_R,12D,_,_DL,_UR,_,3U,10` is read
- **THEN** the top-left cell is given the set {A,C,D}, which contains the set
  of the cell to its right and the set of the cell below it
- **AND** the third cell is given {B,C} and the last cell {B,D}

#### Scenario: Letters out of order, and a set given twice

- **WHEN** the `13RD` of that description is changed to `13DR`, or a board
  gives the set 3 to its first two cells
- **THEN** the first is refused as having an `R` where it cannot have one, and
  the second as clues that contradict each other

### Requirement: Generation: Subsets' tiers are its description's techniques

The tiers SHALL be the techniques Subsets' description states: at Easy, a
placed set leaving every other cell, a clue's horseshoe carried into or out
of a cell, a cell with no horseshoe beside it, a cell with one set left, a
set with one cell left, and room for a smaller set inside; at Normal,
additionally, room for a bigger set around. A dealt board SHALL be finished
at its tier and not at the tier below.

#### Scenario: A board that needs a bigger set is not solved at Easy

- **WHEN** a board whose solution needs room for a bigger set around, and
  nothing above it, is solved with the Easy techniques
- **THEN** it is left unfinished, and the Normal techniques finish it

### Requirement: Controls: Subsets' verbs cycle one letter slot, and a given slot does not change

Each verb of Subsets' `targetVerbs` SHALL be aimed at one letter slot of a
cell. The primary verb SHALL cycle a slot unknown → known → cleared → unknown,
the secondary unknown → cleared → known → unknown, and the key-only verb SHALL
reset a slot to unknown. A given (immutable) slot SHALL NOT change.

#### Scenario: Toggling a letter slot cycles its state

- **WHEN** a mutable letter slot is left-clicked repeatedly
- **THEN** it advances unknown → known → cleared and back to unknown, and a given
  slot does not change

### Requirement: Controls: The keyboard cursor walks the letter slots

A keyboard cursor SHALL navigate the letter slots, skipping the gaps between
cell blocks.

#### Scenario: The cursor crosses from one cell to the next

- **WHEN** the cursor is on the right-hand slot of a cell that has a cell to its
  right, and Right is pressed
- **THEN** it rests on the left-hand slot of that next cell, never on the gap
  between the two

### Requirement: Controls: Subsets offers a two-way placement reference aid

Subsets SHALL let the player explore where sets and cells can go, judged from
the visible board and never from a solver or the solution: each cell's sets
are those its notes still hold, which the player's letters and rule-outs
narrow and every placed set leaves.

#### Scenario: A rule-out leaves the cell's list

- **WHEN** the player rules a set out of the cell in focus
- **THEN** that set is struck in the tally while the cell is in focus, and no
  longer spotlights the cell

#### Scenario: A placed set leaves every other cell

- **WHEN** a set is placed in a cell
- **THEN** no other cell's notes hold it, and a spotlight of it shows the
  cell holding it alone

### Requirement: Controls: Selecting a set shows where it can go

Selecting a **set** from the tally band, with no cell in focus, SHALL
spotlight every cell whose notes still hold it, and the cell holding it where
it is placed.

#### Scenario: Spotlighting a set's placements

- **WHEN** the player clicks an unplaced set in the tally band
- **THEN** every cell where that set can still go is spotlit, and clicking it
  again clears the spotlight

#### Scenario: A placed set shows where it sits

- **WHEN** the player clicks a set that is already placed
- **THEN** the cell holding it is spotlit, and no other, since every other
  cell's notes have lost it

### Requirement: Controls: Focusing a cell shows the sets it can hold

Focusing a **cell** SHALL strike in the tally every set the cell can no
longer hold. A cell SHALL be focused by its dedicated inspect icon, a
touch-sized badge in the margin above the cell block, or by moving the
keyboard cursor down from it into the tally; the badge SHALL do nothing but
focus, never editing.

#### Scenario: A cell shows the sets it can still hold

- **WHEN** the player taps an undecided cell's inspect icon
- **THEN** every set it can no longer hold is struck in the tally band, and
  nothing about the cell is edited

### Requirement: Controls: The aid's two directions are exclusive and ephemeral

The two directions of the reference aid SHALL be mutually exclusive, the
spotlight SHALL update as the board changes, and all of the aid SHALL be
ephemeral UI state, never persisted.

#### Scenario: Inspecting a cell replaces a set's spotlight

- **WHEN** a set is spotlit and the player taps a cell's inspect icon
- **THEN** the set's spotlight is gone and the tally shows the sets that cell
  could hold

### Requirement: Controls: The keyboard reaches the tally band

The keyboard cursor SHALL move from the grid's bottom row down into the tally
band, keeping the cell in focus. In the band the arrows SHALL move between
entries, Enter or Space SHALL press the entry, Backspace SHALL take a rule-out
back, and Up from the band's top row SHALL return to the grid.

#### Scenario: The keyboard reaches the tally

- **WHEN** the cursor is on the grid's bottom row, Down is pressed and then Enter
- **THEN** the cursor is in the tally band and the entry under it is ruled out of
  the cell in focus

### Requirement: Controls: A set is ruled out of a square from the tally

The game SHALL let the player rule any set out of any open square, as a
strike of the square's notes. With an open square in focus, a press on a
tally entry SHALL rule that set out of the square, or give it back; with no
square in focus, or a placed one, it SHALL spotlight the set. A square left
one set SHALL hold it. A save of the hand-written game's moves is not read.

#### Scenario: A tally press rules a set out of the square in focus

- **WHEN** an open square is in focus and a tally entry is pressed
- **THEN** the move rules that set out of the square, and pressing it again
  gives it back

### Requirement: Hint: The Subsets hint is the candidate walk, worded in letters and sets

`hint` SHALL be the described game's candidate walk over each cell's notes,
each step one cell's strike or placement, said by its technique: a letter a
horseshoe carries in or out, a set ruled out beside a missing horseshoe, a
set with no smaller or bigger partner across one, and a set's only cell. A
strike SHALL be said as letters "present" or "crossed out" where it can,
else as its sets ({A,C}). A board of either tier SHALL be walked to its end.

#### Scenario: A carried letter

- **WHEN** a hint step carries into a horseshoe's open end the letters B and
  C, which every set its closed end can hold has
- **THEN** it says "This square's set holds its neighbor's, whose sets all
  contain {B,C}, so B and C must be present.", and crosses out in the tally
  each set it strikes

#### Scenario: A preset's board walked to its end

- **WHEN** a hint plan is computed from the opening position of each preset's
  first board
- **THEN** the plan solves the board

### Requirement: Look: Subsets draws its letter slots, its horseshoes and a tally of every set

Rendering SHALL show each cell's letter slots, the horseshoe arrows, and a
tally of every set-value that tells whether it is placed never, once or more
than once.

#### Scenario: A set placed twice shows in the tally

- **WHEN** the same set is fully placed in two cells
- **THEN** its tally entry is drawn in the mistake color, unlike an entry placed
  once or not at all

### Requirement: Look: The tally strikes through what is ruled out of its cell

While a cell is in focus, the tally SHALL draw every set its notes no longer
hold struck through; while a hint step is shown, it SHALL cross out each set
the step rules out.

#### Scenario: A rule-out is struck through while its cell is in focus

- **WHEN** a set is ruled out of the open cell in focus
- **THEN** the set's tally entry is drawn struck through while the cell is in
  focus

### Requirement: Look: A slot's surface says who decided its cell

`redraw` SHALL draw every letter slot of a cell the player fills on the
collection's cell surface, and every slot of a cell whose set the puzzle gave
on the collection's lifted surface of a given.

#### Scenario: A given cell is told by the surface under it

- **WHEN** the opening frame is drawn
- **THEN** every slot of a given cell is the lifted surface and every other
  slot is the plain cell surface

### Requirement: Look: Subsets tells a slot's state by a letter, a cross or nothing

A slot's state SHALL be what it holds and never the surface under it: a letter
marked present is drawn, in ink for a given and in the entry color for the
player's; a letter cleared holds the collection's ruled-out cross; an unknown
slot holds nothing. No state SHALL be told by a step of gray.

#### Scenario: A cleared letter holds the cross

- **WHEN** the opening frame is drawn
- **THEN** each letter absent from a given set holds the ruled-out cross, and no
  unknown slot holds one

### Requirement: Look: A used-up entry takes the used-up clue color

A tally entry placed once and the idle inspect badge SHALL be drawn in the
collection's color for a clue that is used up.

#### Scenario: A set is placed once

- **WHEN** a set is fully placed in exactly one cell
- **THEN** its tally entry is drawn in the color for a clue that is used up

### Requirement: Look: The Subsets completion flash fills a cell's slots together

The completion flash SHALL give a position to a cell and not to a slot, the
cell's place in the grid, so that every slot of a lit cell is the same flash
color and a cell lights as one piece.

#### Scenario: The flash is on a cell

- **WHEN** a solved board is drawn while the flash is on a cell
- **THEN** every slot of that cell is the same flash color, with its letter or
  cross
- **AND** once the flash has left the cell each slot is on its own surface
  again, plain or lifted

### Requirement: Look: Subsets draws in red where the board breaks a rule

The renderer SHALL draw in the error color, always and with no mistake check
asked for (`Game.rules`), every horseshoe and every gap the board already
breaks: a horseshoe whose open end cannot hold a different set holding its
closed end's, and a gap beside which one set holds the other, drawn as a red
cross. A cell counts once its letters are all decided, and an edge is red
once its rules break whatever an undecided neighbor comes to hold.

#### Scenario: The empty set beside a gap

- **WHEN** the player clears every letter of a cell beside a gap
- **THEN** a red cross is drawn in the gap

#### Scenario: Two equal sets across a horseshoe

- **WHEN** the same set is placed on both ends of a horseshoe
- **THEN** the horseshoe is drawn red
