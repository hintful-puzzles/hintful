## MODIFIED Requirements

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

## ADDED Requirements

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

## REMOVED Requirements

### Requirement: Controls: The Magnets cursor walks onto the clues

**Reason**: A clue is marked done by the engine's done keys, Shift or Ctrl with
an arrow beside the selection, as on every game with done marks; the cursor
stays on the squares.

**Migration**: Shift or Ctrl and an arrow marks the clue beside the cursor.

### Requirement: Hint: A Magnets firing the player can write is one journey of legs

**Reason**: The hint is the candidate walk: every fact is a note the player
can make, so a "cannot be neutral" fact is a struck neutral note, drawn as `?`
across a tile where both ends hold it. Stated in "Hint: A Magnets hint teaches
with the notes".

**Migration**: None.

### Requirement: Hint: A Magnets firing the board already says is not shown

**Reason**: The walk shows every strike as a step the player can repeat, the
owner's choice of notes on every square (design.md § "Decisions" 15).

**Migration**: None.

### Requirement: Hint: A Magnets count premise shows why the rest of its line is ruled out

**Reason**: Each square's notes say what it can still be, so a count step
reads the notes it counts and outlines the clue, as the description words it.

**Migration**: None.

### Requirement: Hint: A Magnets count premise marks what rules each square out

**Reason**: Replaced by the notes the count reads, struck by earlier steps.

**Migration**: None.

### Requirement: Hint: A domino along a counted Magnets line gives its far end's reason in its own leg

**Reason**: A tile's end ruling out of the other end is the `tile` technique's
step of its own.

**Migration**: None.

### Requirement: Hint: A Magnets hint hatches the line its sentence names

**Reason**: Held for every game by `engine-hints`, "A hint hatches the one
line its sentence names".

**Migration**: None.

### Requirement: Hint: A met Magnets line cited as a reason is marked by its clue digit

**Reason**: A step outlines the clue it counts, as the description's marks
say; a met line is read through the notes it struck.

**Migration**: None.

### Requirement: Hint: A Magnets domino step gives each pole its own reason

**Reason**: Each pole struck from a square is its own step, with its reason.

**Migration**: None.

### Requirement: Hint: Magnets' hint settles one tile from what its ends cannot hold

**Reason**: Replaced by "Hint: Magnets' techniques are its description's":
the `tile` and `pair` techniques, and a square with one value left.

**Migration**: None.

### Requirement: Hint: Magnets' hint counts a line's neutral squares

**Reason**: Replaced by the `fullNeutral`, `roomNeutral` and `oneNeutral`
techniques.

**Migration**: None.

### Requirement: Hint: Magnets' hint counts the squares that can still take a line's pole

**Reason**: Replaced by the `room` technique.

**Migration**: None.

### Requirement: Hint: Magnets' hint counts the tiles that can still give a line its pole

**Reason**: Replaced by the `everyTile` and `onlyEnd` techniques.

**Migration**: None.

### Requirement: Hint: Magnets' hint starts a line's one odd gap with the pole it has more of

**Reason**: Replaced by the `oddGap` technique.

**Migration**: None.

### Requirement: Hint: Magnets' hint tries one tile first, then the lines, columns before rows

**Reason**: The walk's order is the ladder's, for every born game.

**Migration**: None.
