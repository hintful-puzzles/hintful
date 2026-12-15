## REMOVED Requirements

### Requirement: Description: A layout with no first square is a board not laid out yet

**Reason**: A layout ID is the layout it names. What it was kept for, an older
save's private description, no longer loads.
**Migration**: "Description: A layout with no first square opens that layout".

### Requirement: Description: Mines finishes by deduction as its hint's plan

**Reason**: The load check of a dug board is the fill board's.
**Migration**: `described-fill-game`.

### Requirement: Controls: A plain left-click chords without a false-uncover preview

**Reason**: Replaced by the chord as the fill board reads it.
**Migration**: "Controls: A chord acts on the square the button is let go on".

### Requirement: Controls: A Mines press opens on its release, and the secondary button flags

**Reason**: The fill board's input is every fill game's.
**Migration**: `described-fill-game`, and "Controls: A chord acts on the square
the button is let go on".

### Requirement: Look: The pressed preview never shows where the release will not chord

**Reason**: A press under way shows nothing of what it would find, on every
dug board.
**Migration**: `described-fill-game`.

### Requirement: Look: Mines tells a covered square from an opened one by two flat surfaces

**Reason**: The squares are the fill board's.
**Migration**: `described-fill-game`.

### Requirement: Look: What Mines draws on its two surfaces

**Reason**: The squares are the fill board's, and a number is not grayed for
having more flags beside it than it counts.
**Migration**: `described-fill-game`.

### Requirement: Look: The Mines cursor and marks sit at the square's edge

**Reason**: The cursor and marks are the fill board's.
**Migration**: `described-fill-game`.

### Requirement: Look: A death's flash fills every square in the error color on its lit beats

**Reason**: A dug board's death blinks as every dug board's does.
**Migration**: `described-fill-game`.

## ADDED Requirements

### Requirement: Controls: A chord acts on the square the button is let go on

A primary release on an opened number SHALL open every unflagged square round
it once as many flags stand round it as it counts, whichever square was
pressed, and a number of none SHALL chord too. The secondary button SHALL flag
a covered square.

#### Scenario: A press on one number let go on another

- **WHEN** the player presses on a number and releases on a second number whose
  flags are all placed
- **THEN** the second number is chorded

#### Scenario: A number short of its flags

- **WHEN** the select key is pressed on a number with fewer flags round it than
  it counts
- **THEN** no move is made

### Requirement: Description: A layout with no first square opens that layout

A description that gives a layout and no first square SHALL open that layout
with every square covered: the first square opened is judged against it, as any
later one is.

#### Scenario: A layout with no first square is typed as a game ID

- **WHEN** a game ID gives a mine layout and no first square (`9x9n10:m…`)
- **THEN** it opens that layout with nothing opened, and opening one of its
  mines is a death

## MODIFIED Requirements

### Requirement: Rules: The first move carries the layout it laid out

The move that opens the first square of a board with no layout SHALL carry the
layout it dealt, and replaying it SHALL take that layout and deal nothing, so a
save restores its board whatever the generator has since become. Such a move
with no layout SHALL be refused, as SHALL one whose layout puts a mine in the
square or beside it.

#### Scenario: A save with the first click undone

- **WHEN** the player undoes their first click and the game is saved and restored
- **THEN** the board is not laid out, and Redo returns the board the click made

#### Scenario: A flag placed before the first click

- **WHEN** the player flags squares before opening one
- **THEN** the layout dealt is the one that square deals with no flag down

### Requirement: Params: Mines never asks for a board that may need a guess

Decoding params SHALL read past upstream's `a`, which asks for a board that may
need a guess, and encoding SHALL never write it. A preliminary description SHALL
be read whether it says `u` or `a`.

#### Scenario: Upstream's may-need-a-guess letter

- **WHEN** `16x16n40aX3Y4` is decoded
- **THEN** the params are those of `16x16n40`

### Requirement: Params: Mines' short params leave out the mine count

The short encoding SHALL be `{w}x{h}` alone, and a string with no `n` SHALL
decode to a mine count of a tenth of the grid's area, rounded down. Upstream's
`X{x}` and `Y{y}`, which name a first square, SHALL be read and dropped.

#### Scenario: A string with no mine count

- **WHEN** `9x9`, the short encoding of the preset `9x9n10`, is decoded
- **THEN** the params are a 9×9 grid with 8 mines, whose full encoding is
  `9x9n8`

#### Scenario: The first-square letters

- **WHEN** `30x16n99aX12Y7` is decoded and encoded again
- **THEN** the full encoding is `30x16n99` and the short one `30x16`

### Requirement: Description: A Mines description before the first click is a mine count and a seed

The description of a new board SHALL be `r{n},u,{state}`: the mine count, the
letter `u`, and the random state the first click lays the board out from, in
lowercase hex at the length the engine encodes a random state to. It SHALL be
refused where `n` leaves fewer than nine squares without a mine, where the
letter is neither `u` nor `a`, and where the state is shorter, longer or other
than what the encoder writes, each in the collection's words.

#### Scenario: A dealt description opens a board not laid out

- **WHEN**
  `r10,u,6a340dba8566f93f26b22672ce7dc53b17088d5ef6df68c873a45e1d18f41ba695c44fc5a74fe45cb7bf25462e8aafc6fdf89ace35538a69440ad3ec02`
  is opened on a 9×9 grid
- **THEN** every square is covered, and the description names no other board
  until one is opened

#### Scenario: Too many mines, and a state cut short

- **WHEN** that description is offered with its `r10` changed to `r73`, and
  again with its last digit dropped
- **THEN** the first is refused as contradicting itself and the second as too
  short

### Requirement: Description: A Mines description's first square has no mine in it or beside it

A laid-out description whose first square holds a mine or has one beside it
SHALL be refused as contradicting itself. No generator writes one: upstream's
and this one keep that 3×3 block clear.

#### Scenario: A mine beside the first square

- **WHEN** `1,0,u800000000000000000000`, one mine at the top-left square, is
  read on a 9×9 grid
- **THEN** it is refused

#### Scenario: The first square is the mine

- **WHEN** `0,0,u800000000000000000000` is read on a 9×9 grid
- **THEN** it is refused with the same sentence, and not as a board that needs
  trial and error

#### Scenario: A mine two squares away

- **WHEN** `2,0,u800000000000000000000` is read on a 9×9 grid
- **THEN** it reads

### Requirement: Hint: One Mines number alone settles its squares

A number that already touches as many proved mines as it counts SHALL make its
other unopened squares safe. A number with exactly as many unopened, unproved
squares as mines still to place SHALL make them all mines.

#### Scenario: A number with just enough room

- **WHEN** the hint is asked on `0,8,mff9452e1d83a0a7065160`
- **THEN** its first step flags one square, saying "The outlined 1 has exactly
  1 unopened square around it, so this square must be a mine."

### Requirement: Hint: Mines counts the mines left

Where every mine left is accounted for by up to five numbers whose unopened
squares do not overlap, every other unopened square SHALL be safe; where the
squares outside them number exactly the mines they leave over, those SHALL all
be mines. With no number counted the same SHALL hold of the whole board: all
mines found, or as many squares as mines.

#### Scenario: Every mine is found

- **WHEN** the proved mines number the board's count and unopened squares
  remain that no deduction has proved
- **THEN** the step rings them as safe, saying that all the mines are found

### Requirement: Hint: The Mines hint's first square is the middle one

Before the first click the hint SHALL ring the square at `⌊w/2⌋, ⌊h/2⌋`, or
the first after it with no flag on it, and its move SHALL open that square.

#### Scenario: The opening step of a 9×9 board

- **WHEN** the hint is asked on a 9×9 board not laid out yet
- **THEN** it rings the square at column 4 of row 4, counted from zero, and
  says "No mine is ever laid in the first square you open or beside it, so this
  square can't hold one: open it to begin."

### Requirement: Status bar: The Mines status bar counts flags against mines

The status bar SHALL read `Marked: {flags} / {mines}`. Where one to nine safe
squares are still covered it SHALL say how many remain, a dead board SHALL say
`DEAD!`, and once the player has died it SHALL count the deaths, each after a
` · `. A won board SHALL leave the win's words to the engine.

#### Scenario: Before and after a death

- **WHEN** the player opens a mine on a ten-mine board with no flag down, and
  then undoes
- **THEN** the status bar reads "Marked: 0 / 10 · DEAD! · Deaths: 1" on the
  dead board and "Marked: 0 / 10 · Deaths: 1" after the undo
