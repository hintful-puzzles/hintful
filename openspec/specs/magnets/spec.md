# magnets Specification

## Purpose
Magnets, the puzzle of filling each domino with a magnet or a neutral piece so
that no two like poles are orthogonally adjacent and each row and column meets
its clued pole counts: its description encoding and what its params refuse,
input that cycles a domino's contents and marks clues done, mistake checking
against the unique solution, the two solver tiers, the board's look, and an
explained hint whose sentences and marks are read off the board.

## Requirements

### Requirement: Rules: What a Magnets board asks, and when it is solved

A Magnets board SHALL be a `w × h` grid of pre-laid 2×1 dominoes, solved when
each domino is either a magnet (one `+` cell and one `−` cell) or neutral (both
cells blank), no two orthogonally adjacent cells share a polarity, and each row
and column contains exactly its clue count of `+` and of `−` cells. A layout
SHALL be able to hold singleton squares, which are fixed and permanently
neutral.

#### Scenario: A filled board is solved

- **WHEN** every domino is set, every clue count is met and no two like poles
  touch
- **THEN** the game reports the board solved

### Requirement: Rules: Magnets flags mistakes against the unique solution

Because a generated board is uniquely solvable, the game SHALL implement
`findMistakes`: re-solve from the tiles and the row and column counts, and
return every square the player set whose value contradicts the unique
solution, and every open square whose notes strike its value in it, since the
hint reads the notes as facts. Empty squares, and notes that keep the
square's value, SHALL never be flagged.

#### Scenario: A wrong placement is flagged

- **WHEN** the player sets a tile to a polarity the unique solution
  contradicts, without yet violating adjacency or a count
- **THEN** `findMistakes` includes that square and Check & Save refuses to save

#### Scenario: A `?` on a neutral domino is flagged

- **WHEN** the player marks `?`, neutral struck from both ends, on a tile
  that is neutral in the unique solution
- **THEN** `findMistakes` includes its squares, and the hint refuses until the
  mark is fixed

### Requirement: Params: A Magnets params string is its declared codec's, and a board too small for its tier is refused

Magnets' params and their encoding SHALL be those its description's `id` and
settings give, with no departure from the codec grammar. `w` and `h` SHALL
each stop at 61, the largest count one description character writes.
`validateParams` SHALL refuse a board unless `w ≥ 3` or `h ≥ 3` and, of full
params only, Normal unless `w ≥ 5` or `h ≥ 5`, and Normal at 3×6 and 6×3,
where no deal finds a board (`play.bounds`' tier `none`).

#### Scenario: Params round-trip

- **WHEN** params of a 10×9 board at Normal with its clues stripped are
  encoded in full
- **THEN** the result is `10x9dtS` and decoding it round-trips the params

#### Scenario: Invalid params are rejected

- **WHEN** `validateParams` is given a 4×4 grid at Normal difficulty to deal
- **THEN** it returns "No 4x4 puzzle is Normal."
- **AND** the same params beside a description are accepted

#### Scenario: A 3×6 Normal board that arrives written still loads

- **WHEN** a game ID carries a 3×6 Normal board with its description
- **THEN** the params are accepted, and the same params are refused when a
  board is to be dealt, as "No 3x6 puzzle is Normal."

### Requirement: Params: A Magnets params string with no tier is Normal, and with no S keeps its clues

A params string with no `d` SHALL decode as Normal, the tier of the default
params, and one with no `S` as a board whose clues are not stripped, whatever
the default holds.

#### Scenario: The short form of the Easy preset

- **WHEN** `5x6`, the short form of `5x6de`, is decoded
- **THEN** it is a 5×6 board at Normal with its clues not stripped

### Requirement: Description: Magnets descriptions carry the clues and domino layout

The desc SHALL encode, comma-separated: the `w` column `+` counts, the `h` row
`+` counts, the `w` column `−` counts, the `h` row `−` counts (each a digit or
letter, or `.` for a stripped or absent clue), then a `w·h`-character row-major
string of domino orientations: `L`, `R`, `T` or `B` for the left, right, top or
bottom half of a domino, and `*` for a singleton square.

#### Scenario: A description round-trips

- **WHEN** a generated desc is parsed by `newState` and re-encoded
- **THEN** the re-encoded desc equals the original

### Requirement: Description: A malformed Magnets description is refused

The game's reading of a desc SHALL refuse a short desc, a
character out of range, an inconsistent domino description (an end not pointing
back at its partner), and a count that exceeds its row's or column's size.

#### Scenario: A malformed description is rejected

- **WHEN** a desc whose domino ends are inconsistent is validated
- **THEN** it is refused with a non-null error string

### Requirement: Generation: Magnets' ladder keeps a tile's two ends opposite

Magnets' ladder SHALL be compiled from its description, and every technique SHALL be checked sound. At either tier, as a value is placed, the other end of its tile SHALL take the opposite and a pole SHALL leave the squares beside it; as a value is struck from one end of a tile, the opposite SHALL be struck from the other.

#### Scenario: A pole placed

- **WHEN** the solver places `+` at one end of a tile
- **THEN** the other end holds `−`, `+` is ruled out of the squares beside the first end, and `−` out of those beside the other

### Requirement: Generation: The deductions of Magnets' Easy tier

The Easy tier SHALL perform: a square down to one value takes it; a line's count of a value, read for each value in turn, rules the value out of its open squares once met, and places it in each square that can take it once just reachable; and a line with every neutral square placed, needing one more of a pole than of the other, places that pole at the start of its one odd-length stretch of open squares.

#### Scenario: A met count clears its line

- **WHEN** a column already holds all the `+` its clue allows
- **THEN** the solver at Easy rules `+` out of the column's other squares

### Requirement: Generation: The deductions of Magnets' Normal tier

The Normal tier SHALL add: a line whose count of a pole the magnets lying along it make up rules the pole out of its other open squares; a line with room for one more neutral square rules neutral out of every open tile along it; a line needing as many of a pole as it has open tiles rules neutral out of its open squares; and where those tiles are the ones able to bring the pole, a tile with one end in the line able to take it takes it there.

#### Scenario: Easy stops short of them

- **WHEN** the solver is run at Easy
- **THEN** none of the deductions the Normal tier adds is applied

### Requirement: Generation: Strip clues removes each number a Magnets board does not need

With `stripclues` set, `newDesc` SHALL take the board's `+` and `−` numbers in
a random order and remove each one without which the solver at the board's
difficulty still reaches the same answer, so a row or column may carry no
number for a pole. A removed number SHALL be written `.` in the description.

#### Scenario: A stripped preset and a board of it

- **WHEN** the preset whose params are `5x6dtS` is read
- **THEN** it is titled "5x6 Normal, strip clues", and on a board of it such
  as `..31.,...2..,.0...,.2..3.,LRLRTTLRTBBLRBTLRLRBTTTTTBBBBB` only the third
  and fourth of the five columns have a `+` number, 3 and 1

### Requirement: Controls: Magnets input cycles domino contents and toggles clue aids

Outside Marks, a left press on a square SHALL go round empty, `+` there, `−`
there and empty again, its tile's other end taking the opposite, and SHALL
leave a neutral tile as it is; a right press SHALL go round empty, neutral and
`?` (neutral struck from both ends' notes), and SHALL leave a magnet as it is.
A press on a border clue number SHALL toggle that clue's "done" gray, an aid
that never affects the win condition.

#### Scenario: Marks and the keys place and note

- **WHEN** Marks is on and the player presses a square, then `1`, `2` or `3`
- **THEN** the square is selected, and the key notes `+`, neutral or `−` in
  it; with Marks off, the key places that value

#### Scenario: The magnet cycle sets both domino ends

- **WHEN** the player left-clicks the left square of a horizontal tile twice
- **THEN** after the first click that square is `+` and its partner `−`, and
  after the second the square is `−` and its partner `+`

#### Scenario: Clue-done toggle does not affect completion

- **WHEN** the player clicks a border clue number
- **THEN** that clue renders grayed and the board's solved status is unchanged

### Requirement: Controls: A Magnets singleton square takes no input

A click or cursor action on a singleton square SHALL do nothing.

#### Scenario: A singleton is clicked

- **WHEN** the player left-clicks or right-clicks a singleton square
- **THEN** no move is made and the board is unchanged

### Requirement: Controls: A Magnets drag repeats its press across tiles or across clues

What a square holds, for a drag (`engine-input`, "A drag on from a press
repeats the press"), SHALL be its value and its notes together, so a `?`
tile is told from an empty one. A drag on from a press on a square SHALL pass
over every clue. A drag on from a press on a clue SHALL repeat it on each clue
whose done mark matched, and SHALL pass over every square. A lone square SHALL
never be swept.

#### Scenario: A drag off the grid marks no clue

- **WHEN** the player presses an empty tile, which puts a `+` there, and drags
  across a neutral tile, another empty tile and out over a clue
- **THEN** the second empty tile takes a `+` in the square the pointer crossed,
  and the neutral tile and the clue are left as they were

### Requirement: Hint: Following a Magnets leg through its press cycle keeps the plan

Following a leg through the game's own press cycle SHALL keep the plan: a
press that leaves the leg's square at another value of the cycle that goes
round to the leg's (a `+` before a `−`), pressed there or on its tile's other
end, SHALL hold the leg, and the press that lands it SHALL complete the leg.
The hint's gesture SHALL place a value by the fewest presses on either end of
its tile.

#### Scenario: Placing a − through its cycle keeps the plan

- **WHEN** a leg asks for a − and the player presses the square once, making it
  a +
- **THEN** the leg is held, and the second press completes it

#### Scenario: A − is shown as a press on the other end

- **WHEN** a leg asks for a − on an empty tile
- **THEN** its gesture is one left press on the tile's other end, which makes
  a + there and the − at the leg's square

### Requirement: Hint: Magnets calls its pieces tiles when a player reads about them

Every Magnets hint sentence and the Magnets help page SHALL call the
two-square piece a tile, and a filled one a magnet or a neutral tile; they
SHALL NOT call it a domino. A tile's halves SHALL be its ends or squares. A
game ID whose layout is inconsistent SHALL be refused in the words of the
engine's pairs layout, for every game that deals one. The code's names for the
layout are not player vocabulary and are outside this requirement.

#### Scenario: No sentence says domino

- **WHEN** every sentence the Magnets hint can speak is produced, at every value
  that changes its words
- **THEN** none contains "domino"

#### Scenario: The help page says tile

- **WHEN** the Magnets help page is read
- **THEN** it describes filling each tile with a magnet or a neutral tile, and
  never says "domino"

#### Scenario: A game ID whose layout is inconsistent

- **WHEN** a game ID is opened in which one square's letter does not point back
  at its partner
- **THEN** the player reads "This game ID has a pair of squares that don't
  point at each other."

### Requirement: Hint: Magnets' techniques are its description's

Magnets' solver and hint SHALL run the techniques its description states,
each checked sound by the soundness check with a planted defect it finds, and
each step worded by the description, with the line it reads striped and the
clue it counts outlined.

#### Scenario: The Easy techniques

- **WHEN** the description's Easy techniques are listed
- **THEN** they are a placed end's partner taking the opposite, a pole leaving
  the squares beside it, a tile's end ruling out of the other what it cannot
  be, a square with one value left, a line with all of a pole or all its
  neutral squares, a line with just enough room for a pole or for its neutral
  squares, and a line's one odd gap

#### Scenario: The Normal techniques

- **WHEN** the description's Normal techniques are listed
- **THEN** they add the magnets already counted along a line, room for just
  one more neutral square, a pole needed from every tile, and the only end
  that can give a pole

#### Scenario: The soundness of each technique

- **WHEN** the soundness check runs on Magnets
- **THEN** each of its thirteen techniques is sound, and each planted defect is
  found unsound

### Requirement: Hint: A Magnets hint teaches with the notes

The hint SHALL be the candidate walk over notes on every open square, `+`,
neutral and `−`: it pencils every candidate in first, then strikes a value
with a step the player can repeat, and places a value where one is left. A
placement SHALL write the tile's other end as the player's press does, and no
later step SHALL place it again.

#### Scenario: Every step changes the board

- **WHEN** a Magnets hint plan is followed step by step on a dealt board
- **THEN** no step is a no-op when it is reached, a tile's second end
  included

### Requirement: Status bar: Magnets counts the tiles left

The status bar SHALL read `Tiles left: {n}`, n being the tiles neither a
magnet nor neutral. A tile marked `?` is still counted. It SHALL say nothing
once none is left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `5x6de:23322,213222,23232,212322,TTLRTBBLRBTLRTTBTTBBTBBLRBLRLR` is opened
- **THEN** the status bar reads "Tiles left: 15", then "Tiles left: 14" once
  the first is placed, and nothing of its own once the board is solved

### Requirement: Look: A Magnets mistake is drawn apart from the live errors

The renderer SHALL overlay the cells `findMistakes` flags distinctly from the
live error highlighting. That highlighting SHALL always be on, in red, where
the board breaks a rule (`Game.rules`): two touching identical poles, and a
clue whose count is exceeded, or can no longer be reached by the undecided
squares left in its line.

#### Scenario: A live error needs no check

- **WHEN** the player places two `+` poles side by side
- **THEN** both are drawn as errors at once, with no mistake check asked for
- **AND** each pole's symbol sits on a red disc rimmed in ink, which reads on
  the red `+` pole

#### Scenario: A count with too little room is red

- **WHEN** a line's undecided squares are too few for its `+` count
- **THEN** the count is drawn red while the line still has open squares

### Requirement: Look: Magnets renders under the web geometry

The canvas SHALL be `(w+2) × (h+2)` tiles: a one-tile clue margin on each side
and no border beyond it. The renderer SHALL draw the `+` and `−` clue counts on
all four borders (top: column `+`; bottom: column `−`; left: row `+`; right:
row `−`) with the corner `+` and `−` symbols.

#### Scenario: A board's canvas

- **WHEN** a 5×6 board is drawn at a tile size
- **THEN** its canvas is 7 tiles wide and 8 tiles high

### Requirement: Look: What Magnets draws in a square

The renderer SHALL draw a placed tile as one rounded piece, its squares the
`+` and `−` poles or the neutral cross; each open square's notes small, a
pole's note its mark alone in its color; and a tile whose two ends note just
`+` and `−` as one bold blue `?` across both, except where a hint step rings or
outlines one of its squares, which shows the notes. A lone square SHALL be
drawn as a given neutral square, as it counts in its line's numbers.

#### Scenario: A marked domino

- **WHEN** the player marks a tile `?`
- **THEN** one blue `?` is drawn across the line between its two squares

#### Scenario: A lone square

- **WHEN** a board whose layout has a square alone is drawn
- **THEN** that square is drawn as a neutral tile, and takes no press

### Requirement: Look: An undecided Magnets domino is the collection's cell surface

`redraw` SHALL fill a domino the player has not decided with the collection's
cell surface, so the board recedes and a decided domino is told by its pole
colors or its neutral color and never by a step of gray. The pole colors, the
neutral color and the `?` mark SHALL keep their colors, which the game names.

#### Scenario: An undecided domino is surface

- **WHEN** an opening board is drawn
- **THEN** every domino is filled with the cell surface

#### Scenario: A decided domino carries the color

- **WHEN** the player sets a domino to a magnet
- **THEN** its two squares are filled with the two pole colors

### Requirement: Look: Magnets' win flash lights a domino whole

The win flash's elements SHALL be the dominoes, a domino's position being the
middle of its two squares, so both squares light and go dark together. A
lit domino's ground SHALL be filled with a flash color in place of its
pole's, and SHALL keep its symbols.

#### Scenario: A domino across two diagonals

- **WHEN** the flash's highlight reaches a horizontal domino
- **THEN** both of its squares are lit in the same frame, though one is a
  diagonal ahead of the other
