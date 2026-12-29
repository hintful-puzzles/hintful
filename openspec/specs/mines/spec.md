# mines Specification

## Purpose
Mines (Minesweeper), the puzzle of uncovering every square that is not a mine,
guided by the neighbor counts the uncovered squares reveal. Four guarantees keep
it fair: the first click is never a mine, every board is solvable without
guessing, a death can be undone, and chording never reveals more than it must.
It also holds what a saved game and a game ID depend on, since the board is
laid out by the first click, what the hint reasons from, and how the board
looks.

## Requirements

### Requirement: Rules: The rules of Mines

Mines SHALL be a `w × h` grid concealing `n` mines, in which the player
uncovers squares, deduces from the revealed neighbor counts where the mines
are, and flags them. The board SHALL be solved when every square without a
mine is open.

#### Scenario: The last safe square is opened

- **WHEN** the player opens the last square that holds no mine, on a board
  they have not died on
- **THEN** the board is solved, whether or not the mines are flagged

### Requirement: Rules: Death is recoverable and is not a loss

Clicking a mine SHALL expose only the mine that killed the player, leaving every
other square covered, and SHALL block further moves until the player undoes,
Solve aside: Solve SHALL show the finished board over the opened mine, as it
replaces any wrong entry. The game status SHALL NOT report a loss on death.

#### Scenario: A player dies, undoes, and carries on

- **WHEN** the player clicks a mine and then undoes
- **THEN** play resumes on the same board, the game status is "ongoing" as it
  was on the dead board, and the status bar reports the death

#### Scenario: Solve on a dead board

- **WHEN** the player opens a mine and then uses Solve
- **THEN** the board is completed and the game reports solved-with-help

### Requirement: Rules: Chording never reveals more than it must

Clearing around a satisfied number whose flags are misplaced SHALL uncover only the mined
squares among those it would have opened, rather than the whole neighborhood, revealing as
little additional information as possible.

#### Scenario: A chord on wrongly-flagged squares

- **WHEN** the player chords a number whose flag count is satisfied but whose flags are on the
  wrong squares
- **THEN** only the mine(s) that the chord would have struck are uncovered

### Requirement: Rules: The clock reflects the state of play

Mines SHALL leave when its solve timer runs to the engine's rule, stating only
that a dead board holds it (`timerHolds`): a death is not a loss, yet nobody
is playing a dead board. The timer SHALL stop on death and SHALL run again
when the player undoes it.

#### Scenario: The clock stops on a death

- **WHEN** the player opens a mine, and then undoes
- **THEN** the clock stops while the board is dead, and runs again after the
  undo

### Requirement: Rules: Mines checks flags against its mines

Mines SHALL implement `findMistakes`, reporting every flag on a square with no
mine under it, and nothing before the first click lays the mines out. An opened
mine SHALL NOT be reported: the hint's dead-board refusal answers it. The mistake
SHALL be drawn as a frame in the error color around the flagged square.

#### Scenario: A right flag passes

- **WHEN** every flag on the board sits on a mine
- **THEN** `findMistakes` reports nothing, whether or not the numbers prove those
  mines yet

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

### Requirement: Params: Mines' parameters

Params SHALL be `w`, `h` and `n`, encoded in full as `{w}x{h}n{n}`. The Custom
dialog's mine count SHALL also take the form `n%`, meaning that percentage of
the grid's area.

#### Scenario: Params round-trip

- **WHEN** params `{ w: 16, h: 16, n: 99 }` are encoded in full
- **THEN** the result is `16x16n99` and decoding it round-trips the params

### Requirement: Params: Mines never asks for a board that may need a guess

Decoding params SHALL read past an earlier build's `a`, which asked for a board
that may need a guess, and encoding SHALL never write it. A preliminary description SHALL
be read whether it says `u` or `a`.

#### Scenario: Upstream's may-need-a-guess letter

- **WHEN** `16x16n40a` is decoded
- **THEN** the params are those of `16x16n40`

### Requirement: Params: Mines' parameters leave room for a safe first click

Params SHALL be refused unless `1 ≤ n ≤ w·h − 9`, and, for a board about to be
generated, unless `w > 2 && h > 2`.

#### Scenario: Too many mines for a safe first click

- **WHEN** a 9×9 board with 73 mines is validated
- **THEN** it is refused, since fewer than nine squares would hold no mine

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

### Requirement: Description: A laid-out Mines description is its first square and a masked layout

Once the first click has laid the board out, the description
`supersededDesc` writes SHALL be `{x},{y},m{hex}`: the first
square, counted from zero, and the layout as one bit a square in reading
order, most significant bit first, masked by the engine's bitmap obfuscation
and written as `⌈w·h/4⌉` lowercase hex digits. `u` in place of `m` SHALL read
the same bits unmasked. `newState` SHALL open the first square, and the
board's mine count SHALL be the layout's, whatever the params' `n`.

#### Scenario: A layout upstream wrote

- **WHEN** `0,8,mff9452e1d83a0a7065160` is read on a 9×9 grid
- **THEN** the board has ten mines, the bottom-left square is opened with the
  squares its flood reaches, and `supersededDesc` answers the same string

#### Scenario: The same layout unmasked

- **WHEN** `0,8,u840900209000001020040`, the bits of that layout with no
  mask over them, is read on a 9×9 grid
- **THEN** the board is the one `0,8,mff9452e1d83a0a7065160` opens, and
  `supersededDesc` answers with the masked string

#### Scenario: The layout's count, not the params'

- **WHEN** `0,8,mff9452e1d83a0a7065160` is read on a 9×9 grid whose params
  ask for 35 mines
- **THEN** the board has ten mines

### Requirement: Description: A Mines layout is read only as the encoder writes it

A layout SHALL be refused where a coordinate of its first square lies outside
the grid, where it has fewer or more hex digits than the grid needs, where a
digit is uppercase or sets a bit past the last square, and where neither `m`
nor `u` leads it. Each SHALL be refused in the collection's words for a
number out of range, a description too short or too long, and a character
where it cannot be.

#### Scenario: Each refusal

- **WHEN** `0,8,mff9452e1d83a0a7065160` is offered on a 9×9 grid with its
  first `0` changed to `9`, with its last digit dropped, with its first `f`
  written `F`, and with its `m` dropped
- **THEN** the first is refused as out of range, the second as too short, and
  the last two as having a character where it cannot be

#### Scenario: A padding bit is set

- **WHEN** `0,8,mff9452e1d83a0a7065160` is offered on a 9×9 grid with its
  last digit changed to `1`, the 81st square being that digit's high bit
- **THEN** it is refused for its `1`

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

### Requirement: Description: A layout with no first square opens that layout

A description that gives a layout and no first square SHALL open that layout
with every square covered: the first square opened is judged against it, as any
later one is.

#### Scenario: A layout with no first square is typed as a game ID

- **WHEN** a game ID gives a mine layout and no first square (`9x9n10:m…`)
- **THEN** it opens that layout with nothing opened, and opening one of its
  mines is a death

### Requirement: Generation: Generated boards are solvable without guessing

The generator SHALL perturb every board until its own solver can complete it by pure
deduction. No parameter SHALL lay out a board that requires a guess.

#### Scenario: Every preset board is deducible

- **WHEN** a board is generated from any preset
- **THEN** the solver completes it with no guessing and no perturbation left outstanding

### Requirement: Generation: The first click is never a mine, and undoing it un-lays the board

The mine layout SHALL NOT exist until the player's first click, and SHALL be
generated around that click so that the clicked square and its eight neighbors
are all free of mines. The layout SHALL belong to the position the first click
made: undoing the first click SHALL return to the board not laid out yet, with
the game ID it started from.

#### Scenario: The first click generates the board

- **WHEN** the player makes their first click on a board whose description names no layout
- **THEN** a layout is generated in which neither the clicked square nor any of its
  neighbors holds a mine, and the game's description is superseded with the real board

### Requirement: Generation: One seed lays out the same board for the same first square

After the first click is undone, the square opened next SHALL lay a board out
around itself from the same seed: the same board for the same square every
time. A player can therefore choose among the boards one seed gives, and is
never left on a board made to be finished from a square other than the one
they opened.

#### Scenario: Undoing the first click un-lays the board

- **WHEN** the player undoes their first click and opens a different square
- **THEN** a board is laid out around that square, with no mine in it or beside
  it, that finishes by deduction from there
- **AND** its game ID names that square, and a save of it restores

#### Scenario: The same square lays out the same board

- **WHEN** the player undoes their first click and opens the same square again
- **THEN** the board is the one that square laid out before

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

### Requirement: Hint: Mines ships an explained deductive hint from proved facts

Mines SHALL offer a hint that reasons only from what the board proves, the
opened numbers and squares, and never from the player's flags. The midend asks
it only about a board whose flags all sit on mines, but a flag the numbers have
not proved may be a guess, and the hint SHALL NOT teach from it.

#### Scenario: A lucky flag is not a premise

- **WHEN** the player has flagged a mine no opened number touches
- **THEN** the hint's first step reads as it would without the flag

### Requirement: Hint: Each Mines hint step names its numbers and its reason

Each step of the hint SHALL name the number or numbers it reasons from and why
the ringed squares must be safe or must be mines: one number on its own, two
numbers sharing squares, a number whose squares sit inside another's, or the
count of mines left. Where a step reads four numbers and their names would
take its sentence past the limit, it SHALL name each two as a number inside
another, outlined.

#### Scenario: A satisfied number frees its other squares

- **WHEN** an opened number already touches all its mines
- **THEN** the hint marks that number and rings its other unopened squares as safe,
  saying so

### Requirement: Hint: The Mines hint refuses a dead or exhausted board

On a board whose last move opened a mine, the hint SHALL refuse and tell the
player to undo it. On a board deduction cannot advance, it SHALL refuse with
the collection's deduction-exhausted words.

#### Scenario: A dead board

- **WHEN** a hint is asked for after the player opened a mine
- **THEN** the hint refuses, telling the player to undo that move

### Requirement: Hint: One Mines number alone settles its squares

A number that already touches as many proved mines as it counts SHALL make its
other unopened squares safe. A number with exactly as many unopened, unproved
squares as mines still to place SHALL make them all mines.

#### Scenario: A number with just enough room

- **WHEN** the hint is asked on `0,8,mff9452e1d83a0a7065160`
- **THEN** its first step flags one square, saying "The outlined 1 has exactly
  1 unopened square around it, so this square must be a mine."

### Requirement: Hint: Two Mines numbers that share squares settle the squares they do not

Where two numbers share unopened squares, and the first needs as many more
mines than the second as it has unopened squares the second does not touch,
those squares SHALL be mines and the second's squares the first does not
touch SHALL be safe. Where every unopened square of one number is also
another's, the other's remaining squares hold exactly the difference of what
the two need, and that set SHALL take a number's place in the comparison. No
set SHALL be taken from another set.

#### Scenario: Two numbers that need the same

- **WHEN** two numbers need one mine each and every unopened square of the
  first is also the second's
- **THEN** the second's other unopened squares are ringed as safe, and no
  square is flagged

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

### Requirement: Hint: Mines' hint takes the simplest deduction the board supports

Each step SHALL be the first deduction found in this order: one number alone,
the numbers taken in reading order; two numbers that share squares; a nested
set against a number, then against another set; the count of the mines left.
The plan SHALL look again from the top after every step, with the numbers the
step opened. A deduction that proves both SHALL flag its mines and then open
its safe squares, as one journey, and one that changes nothing on the board
SHALL NOT be shown.

#### Scenario: Single numbers come before a pair

- **WHEN** the hint's plan is read on `0,8,mff9452e1d83a0a7065160`
- **THEN** its first eight steps each rest on one number, and the ninth is the
  first to compare two

### Requirement: Hint: The Mines hint's first square is the middle one

Before the first click the hint SHALL ring the square at `⌊w/2⌋, ⌊h/2⌋`, or
the first after it with no flag on it, and its move SHALL open that square.

#### Scenario: The opening step of a 9×9 board

- **WHEN** the hint is asked on a 9×9 board not laid out yet
- **THEN** it rings the square at column 4 of row 4, counted from zero, and
  says "No mine is ever laid in the first square you open or beside it, so this
  square can't hold one: open it to begin."

### Requirement: Status bar: The count of deaths persists

The count of deaths SHALL persist in the status bar for the rest of the game,
through an undo of the death, and SHALL survive a save.

#### Scenario: A death is still counted after a save

- **WHEN** the player clicks a mine, undoes, and the game is saved and restored
- **THEN** the status bar still reports the death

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
