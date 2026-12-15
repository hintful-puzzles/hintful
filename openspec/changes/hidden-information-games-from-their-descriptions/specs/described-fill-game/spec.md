## ADDED Requirements

### Requirement: A born game's answer may be held in its description

Where a fill game's clues do not give its answer, the description SHALL
carry it, masked, and status, mistake checking and Solve SHALL be judged
against it, while the ladder, the hint and live errors SHALL read only the
clues the player has revealed. A probe that reveals a clue SHALL be a move
that undo takes back.

#### Scenario: Undo takes back a revealed clue

- **WHEN** the player probes and then undoes
- **THEN** the clue the probe revealed is gone, from the board and from what
  the hint reads

### Requirement: A probed clue kind is revealed a clue at a time

A clue kind the description says is probed SHALL be dealt no clue and written
by no game ID. A press on a slot, by pointer or by the keyboard's cursor,
which SHALL walk the slots round the grid, SHALL reveal the clue the held
answer gives there, and where that names another slot, that slot's too.

#### Scenario: A beam that comes out elsewhere

- **WHEN** the player probes a slot whose clue names another slot
- **THEN** both slots are written with one number, counted in the order the
  pairs were revealed, and one undo takes both back

### Requirement: A checked board is won by its check alone

Where a fill description says its board is checked, the board SHALL be solved
only by a check, and Solve. The check SHALL be offered in the rim's top left
corner, to pointer and keyboard, while the marks break no rule and no clue but
a probed one. A probed clue SHALL NOT be a live error on such a board.

#### Scenario: Marks alone do not win

- **WHEN** the player's marks are the answer and nothing is checked
- **THEN** the board is unsolved

### Requirement: A wrong check shows its evidence and is counted

A wrong check SHALL show one probed clue the marks would give otherwise,
revealing it where it was not, until the board next changes, and SHALL be
counted in a count Undo does not take back and a save keeps.

#### Scenario: A wrong claim

- **WHEN** the player checks marks that send a revealed beam elsewhere
- **THEN** that beam is ringed, the board is unsolved and the error count rises

### Requirement: A slot's line is marked from its slot

On a board with a probed clue kind, the right button on a slot SHALL give
every open square of its line the right button's value, and where none is
open, SHALL take that value off the line.

#### Scenario: Crossing a column

- **WHEN** the player right-clicks the slot above a column with open squares
- **THEN** each open square of the column is crossed out, and marked ones keep
  their marks

### Requirement: A probed board has one answer with every probe made

A fill game whose description probes a clue kind SHALL NOT deal or load a
board on which a second set of marks keeps the rules and every clue its probes
can reveal. A count of answers that passes its budget settles nothing: a deal
places elsewhere, and a loaded board loads.

#### Scenario: A game ID two layouts answer

- **WHEN** a game ID's held answer and another layout send every probe alike
- **THEN** the ID is refused as not having one answer

### Requirement: A probed board's hint probes where its ladder stops

On a board with a probed clue kind, where the ladder has no step, the hint
SHALL ask for a probe of a slot whose answer the squares settled do not give;
where no slot is left to tell more, SHALL offer the values the revealed clues
allow, found by search; and where the board is checked and the marks show the
answer, SHALL ask for the check. It SHALL read only the revealed clues and the
player's marks, and SHALL word each step as the description states
(`probed.says`).

#### Scenario: Nothing is settled yet

- **WHEN** the player asks for a hint on a board with no clue revealed
- **THEN** the hint rings a slot and asks for a press on it

#### Scenario: Squares no single clue settles

- **WHEN** no slot is left to tell more and no technique settles a square
- **THEN** the hint offers, as one run of steps, values that send every probe
  as it was answered

### Requirement: A fewest and a most are one setting

A fill description MAY give two sizes as one range: one Custom field holding
`N` or `N-M`, each end written in the params after its own letter. Params
SHALL refuse a fewest under the least, a fewest over the most, and, where the
description says so, ends not under the board's squares, the most held to that
only where a board is dealt.

#### Scenario: A range typed

- **WHEN** the player types `3-6` in the field
- **THEN** a board is dealt holding from three to six, and its ID states both

### Requirement: A game of one tier names no difficulty

A fill game with one tier SHALL offer no difficulty choice and SHALL write no
tier in its params, and SHALL read an ID that names its one tier.

#### Scenario: Custom on a one-tier game

- **WHEN** the player opens the Custom dialog
- **THEN** it has no difficulty field

### Requirement: A probed clue kind at cells is revealed by opening a square

Where a fill description probes a clue kind at cells, the primary button on an
empty square SHALL open it: reveal its clue and give it the value `opens` for
good, and, where the clue is `floods`, open the empty squares touching it too.
No move but a probe SHALL give a square that value. Once every square whose
held answer is `opens` is open, the others SHALL take the other value and the
board SHALL be solved.

#### Scenario: A square with a count of none

- **WHEN** the player opens a square whose clue is `floods`
- **THEN** the squares touching it open, a flagged one excepted

#### Scenario: Flags alone

- **WHEN** the player's marks name the other squares and some square is unopened
- **THEN** the board is unsolved

### Requirement: Opening a square that cannot be opened is a death that undo takes back

Opening a square whose held answer is not `opens` SHALL reveal nothing and
leave the board dead: it takes no move until it is undone or solved, its timer
holds, the square is marked, and the death is counted in a count Undo does not
take back and a save keeps.

#### Scenario: A death undone

- **WHEN** the player opens such a square and then undoes
- **THEN** the board is as it was, and the status line still counts the death

### Requirement: A press on a number whose marks are all placed opens the rest round it

Where a fill description says a probed kind at cells chords, the primary
button on an opened square SHALL open every empty square touching it, once the
squares touching it that hold the right button's value number what its clue
counts, and SHALL otherwise make no move. A drag SHALL chord only from an
opened square to an opened one, and while it is held the squares it would open
SHALL be drawn as opened, with no clue.

#### Scenario: A wrong mark

- **WHEN** the player chords a number one of whose marks is on a safe square
- **THEN** nothing is revealed, the unmarked squares that could not be opened
  are each marked, and one death is counted

### Requirement: An answer may be dealt at the first probe

Where a fill description holds its answer as `bitmap`, a new board SHALL hold
none, only what it is dealt from, and the first probe SHALL deal it round its
cell, so that the cell opens its neighbors. That probe's move SHALL carry the
answer dealt, which a replay takes as written. The answer dealt SHALL be one
whose board the description's techniques finish from that probe.

#### Scenario: The first square opened

- **WHEN** the player opens any square of a new board
- **THEN** it is no death, and the squares touching it open

#### Scenario: No guessing after it

- **WHEN** the player opens only what the techniques prove, from that square on
- **THEN** every square that is to be opened gets opened

#### Scenario: Before the first probe

- **WHEN** no square has been opened, or the opening is undone
- **THEN** the board is unsolved, has no mistake to find and takes no Solve

### Requirement: A board dealt at its first probe is named by its answer from then on

Once such a board is probed, its game ID SHALL be the cell probed and the
answer, and before it, how many cells hold the listed value and what they are
dealt from.

#### Scenario: A shared ID after the first probe

- **WHEN** the board's ID is opened elsewhere
- **THEN** the same answer is held and the same square stands opened

### Requirement: A dug board's hint asks for what its techniques prove safe

On a board whose probed clue kind is at cells, the hint SHALL reason from the
opened squares and their clues alone, never from the player's marks, SHALL ask
for a square proved safe by opening it and read what that opens in the steps
after it, and SHALL give a firing that both marks and opens a step for each.
Before an answer is dealt it SHALL ask for a first square, and on a dead board
it SHALL refuse with the description's words.

#### Scenario: A lucky mark

- **WHEN** the player has marked a square the numbers do not yet prove
- **THEN** no step's reasoning counts it

#### Scenario: A dead board

- **WHEN** the player asks for a hint after a death
- **THEN** the hint refuses and advises undoing

### Requirement: Two clues a sentence names alike are told apart

Where one sentence of a born game's hint names two squares that show the same,
it SHALL name each by where it sits among them.

#### Scenario: Two numbers of one value

- **WHEN** a step reasons from two numbers that both show 3
- **THEN** its sentence names them "the upper 3" and "the lower 3", or by their
  sides

### Requirement: A dug board's game ID is one its techniques dig out

A game ID of such a board that names the square opened first SHALL be refused
where the description's techniques, opening what they prove safe from that
square, do not open every square that is to be opened.

#### Scenario: A board that needs a guess

- **WHEN** an ID's board leaves squares no technique tells apart
- **THEN** it is not loaded as one deduction finishes

### Requirement: A board that opens is drawn and reported as a dug one

Where a fill description says a probed kind at cells opens, a covered square
and an opened one SHALL be drawn on different grounds, an opened square SHALL
show its count in that count's own color, or nothing where the count is one
that floods, and the square a death opened SHALL be drawn with the painter the
description names for it.

#### Scenario: An opened square

- **WHEN** a square is opened
- **THEN** its ground is not a covered square's

### Requirement: A dug board reports its deaths and what is left

On a board that opens, the board SHALL blink at a death, a dead board SHALL
have no mistake to find, and the status line SHALL say the safe squares left
once fewer than ten are, then that the board is dead, then how many deaths
there have been.

#### Scenario: A death

- **WHEN** the player opens a square that cannot be opened
- **THEN** the board blinks, the square shows what the description names, and
  the status line says the death and the count

#### Scenario: A wrong mark on a dead board

- **WHEN** the board is dead and holds a wrong mark
- **THEN** no mistake is reported, and the hint refuses with the death's words

### Requirement: A count of pieces says what it leaves clear

Where a fill description's setting that sizes a board says a number of squares
it spares, params leaving fewer SHALL be refused; where it says it reads a
share of the area, a percentage typed in the Custom dialog SHALL give that
share of the squares, rounded down. A size the desc's own answer counts SHALL
be left out of a brief game ID. An old ID's unused letter written with a
number SHALL be read with its number and dropped.

#### Scenario: A share typed

- **WHEN** the player types `20%` in the field on a 9x9 board
- **THEN** the board's size is 16


### Requirement: A kind at the board is probed by rows

A fill description SHALL be able to probe a clue kind at the board: a move
writes one value a cell, kept as a record whose other fields are scored against
the held answer as the kind's `means` states them. A row equal to the answer
SHALL win, the board SHALL be lost at the described limit of rows without one,
Solve SHALL write the answer as a row, and no scored row SHALL be a live
error.

#### Scenario: A row scored

- **WHEN** the player writes a row holding two of the answer's values in their
  places and one more elsewhere
- **THEN** the record holds the row, two, and three

#### Scenario: The last row

- **WHEN** the last row the board takes is not the answer
- **THEN** the board is lost and takes no further row

### Requirement: A formula counts the values two terms share

A formula SHALL be able to count, as `common(t, u over B)`, how many values the
two terms take over the bindings in common, each value counted as often as both
take it, and SHALL count no pair for a value that is none.

#### Scenario: A value held twice by one side

- **WHEN** a row holds a value twice and the answer holds it once
- **THEN** that value is counted once

### Requirement: Beside rows, the candidate notes are the player's answer row

A board probed by rows that keeps candidate notes SHALL deal every square its
whole domain and SHALL place no value: a square narrowed to one value keeps
that note. Emptying a square SHALL give it back its whole domain. The mistake
check SHALL report a square whose notes leave out its answer, or hold nothing,
and nothing once the board is won or lost, and clearing that mistake SHALL give
the square back its whole domain.

#### Scenario: One value left

- **WHEN** the player narrows a square to one value
- **THEN** the square holds that note and no value

#### Scenario: Every value ruled out

- **WHEN** every value is ruled out of a square and the player checks
- **THEN** the square is reported

### Requirement: The row being written is edited above the grid

A board probed by rows SHALL draw the row being written above its grid, with a
button that submits it. Outside notes a value SHALL be written into the chosen
square, else the first empty one, and in notes it SHALL be noted in the square
below; a tap on either row SHALL set the mode to match. Backspace SHALL rub
out the chosen value or the last one written, passing held squares.

#### Scenario: A row sent

- **WHEN** every square holds a value and the player presses Enter on the button
- **THEN** the row is scored and an empty row is offered

### Requirement: A row is held over and refused

A held square SHALL carry its value into the next row, and undo SHALL give back
the holds that row had. A row with an empty square, or one breaking a rule of
the board, SHALL not be submitted, and the status line SHALL say which rule.

#### Scenario: A held square

- **WHEN** the player holds a square and submits
- **THEN** the next row already has that square's value

#### Scenario: A repeated value where none may repeat

- **WHEN** the row repeats a value under a rule that forbids it
- **THEN** the status line says so and the row is not submitted

### Requirement: Every row a probed board takes is drawn

A board probed by rows SHALL draw, above the row being written, every row it
has written with its scores as pegs, a peg a value scored in its place apart
from a peg a value scored elsewhere, and below it the rows it still takes.
Once the board is won or lost the grid SHALL show the answer, and the text copy
SHALL hold the written rows with their scores.

#### Scenario: A lost board

- **WHEN** the last row the board takes is not the answer
- **THEN** every written row stands with its pegs and the grid shows the answer

#### Scenario: Numbered pieces

- **WHEN** the description's pictures may be numbered and the player presses L
- **THEN** every piece shows its value's glyph, on a finished board too

### Requirement: A row may be written with blanks where a variation allows them

A board probed by rows SHALL be able to name a variation under which a row may
leave squares empty, as long as one holds a value. The answer SHALL never hold
an empty square, and an empty square of a row SHALL score nothing and repeat
nothing.

#### Scenario: One value sent

- **WHEN** the variation is on and the player submits a row holding one value
- **THEN** the row is scored by that value alone

### Requirement: A row may be scored a place at a time

A kind probed by rows SHALL be able to name a field that marks each place of a
row: in place where the answer has the row's value there, elsewhere where it
has it in another place and no earlier mark has claimed every copy, and neither
otherwise. Each written square SHALL show its mark by shape as well as color,
with no score or button past the row. Such a square has one action, so a board
of them with no notes SHALL ignore the secondary button.

#### Scenario: A value the answer holds once, guessed twice

- **WHEN** the answer holds a value once and a row holds it twice, neither in
  its place
- **THEN** the earlier square is marked elsewhere and the later one neither

### Requirement: A board of marked rows stands alone

A board whose rows are scored by place and which keeps no notes SHALL draw no
grid under them, offer no mistake check and name the answer in a lost board's
status. With a typist's keyboard each letter's key SHALL show the best mark
that letter has had, and a letter typed onto a full row SHALL be consumed and
change nothing, unless the player chose a square for it.

#### Scenario: A letter past a full row

- **WHEN** the row is full, no square is chosen and a letter is typed
- **THEN** the key is consumed and the row is unchanged

### Requirement: A row may have to spell a word

A fill description SHALL be able to deal its answer as a word of the answers
list, to hold a row to spelling a word of the guess list, and to refuse a row
in words naming the row, or the letter and place that broke a rule. Words that
name the row SHALL wait until every square of it is written.

#### Scenario: Half a word

- **WHEN** a row holds some of its letters
- **THEN** the status line does not say it is missing from the list

#### Scenario: No word

- **WHEN** the player sends a full row that spells no word of the list
- **THEN** the row is not scored and the status line says so, naming it

#### Scenario: A revealed letter left out

- **WHEN** a variation holds rows to what earlier marks showed and a row drops
  a letter marked in place
- **THEN** the status line names the letter and its place

### Requirement: Rows of words have a dictionary

A board whose rows spell words SHALL be able to offer a dictionary of every
answer of the row's length and every other word fitting every score, ruling out
those that no longer fit, and a picked word SHALL be written into the row as if
typed.

#### Scenario: A word picked

- **WHEN** the player picks a word from the dictionary
- **THEN** the row holds it and can be submitted

### Requirement: A board of words suggests the word that splits best

The hint of a board whose rows spell words SHALL suggest one word, chosen from
the scored rows alone, to leave the fewest words standing and, where a bounded
search shows one does, to find the answer within the rows left. It SHALL say
how many words fit and the most that can be left, SHALL say so where the word
cannot win, and SHALL argue the one word that fits as the only one.

#### Scenario: A word that cannot win

- **WHEN** a word that no longer fits leaves fewer than any that does
- **THEN** the step suggests it and says it cannot win

#### Scenario: One word fits

- **WHEN** one word fits every score
- **THEN** the step says it is the only one

### Requirement: A board of one row is sized by a setting that gives its width

A fill description of a one-row board SHALL be able to write its width by a
letter, as a setting in the params and the Custom dialog, in place of the
grid's `WxH`, with no transpose offered. It SHALL be able to read its params
fields in any order, to write a variation by one letter where it is on and
another where it is off, to hold a number to at least the width under a
variation, to hold the width times another size to the most squares a board may
have, and to name boards of its menu.

#### Scenario: Fields out of order

- **WHEN** a params string writes its fields in another order than the game's
- **THEN** it opens the board it names

#### Scenario: Too few values to fill the row without repeating

- **WHEN** a board that repeats no value has fewer values than squares
- **THEN** it is refused, naming the least there may be

### Requirement: A row board's hint narrows the notes and then suggests a row

The hint of a board probed by rows SHALL step the description's deductions from
the scores as strikes on the player's notes, placing no value, and SHALL then
suggest a whole row in the description's words. Of the rows that fit every
score so far it SHALL suggest one leaving the fewest, within a stated budget,
choosing from the scores alone, and past the budget it SHALL refuse. A board
that is won or lost SHALL have no hint.

#### Scenario: Nothing scored yet

- **WHEN** the player asks for a hint before any row is written
- **THEN** one step rings an opening row's values in the squares' notes

#### Scenario: A row other than the one suggested

- **WHEN** the player submits another row
- **THEN** the hint is left, and asking again plans from the new score

### Requirement: A hint marks a clue where the board draws it

A technique's mark role that holds clue records SHALL be drawn where the board
draws each record, and never at the square of the record's index.

#### Scenario: A listed number

- **WHEN** a step's outline role holds entries of a listed clue
- **THEN** the entries are outlined in the list

### Requirement: A row board's suggestion is shown in the row

A suggested row SHALL be shown in the row being written, a ringed piece of its
value in each square. A value typed there SHALL stay, with a differing
suggestion beside it.

#### Scenario: Another value typed

- **WHEN** a square of the row holds another value than the one suggested
- **THEN** it shows the typed piece with the suggested one ringed in its corner
