# suppose Specification

## Purpose

Suppose is a puzzle of letters that are each black or white, and clues that each
show a few letters in a color, at least one of which holds. The player proves
every letter by trying colors, seeing which clue then can't be met, and keeping
the new clue that says why.

## ADDED Requirements

### Requirement: Rules: A board is won by proof

The game SHALL be solved only once every letter is settled with no try standing.
A board filled in under a try that fits every clue SHALL stay unsolved, and the
board SHALL say that this is no proof and how to take the try back.

#### Scenario: A try that happens to be right
- **WHEN** a try and what follows from it settle every letter, and every clue is
  met
- **THEN** the board is not solved, and taking the try back leaves it open

### Requirement: Rules: Any open letter can be tried at any time

The player SHALL be able to try either color of any letter still open, and any
number of tries SHALL be able to stand at once. A clue down to one letter SHALL NOT
stand in the way, whatever color of that letter is tried. Only a clue being worked
out and a board whose tries are used up SHALL refuse a try.

#### Scenario: A color pressed while a clue is down to one
- **WHEN** clue 4 leaves only white C, and white E is pressed
- **THEN** white E is tried, and clue 4 can still be pressed to prove C white

#### Scenario: A color a clue already rules out
- **WHEN** a clue leaves only white C, and black C is tried and the contradiction
  followed up
- **THEN** C is proved white, no clue is listed for it, and no try is used up

### Requirement: Rules: The player catches the contradiction

Where a clue has nothing left, the board SHALL say that there is one and not which,
and the player SHALL catch it by pressing the clue. Every try made after the last
one it rests on SHALL then be taken back.

#### Scenario: Two clues need E both ways
- **WHEN** white D is tried, and clue 1 is pressed for black E, leaving clue 3 with
  nothing
- **THEN** nothing is worked out until clue 3 is pressed

### Requirement: Rules: A clue that can't be met is worked out to a new one

When no letter of a clue can hold, the player SHALL combine it with a clue that
forced one of its letters, in any order, until one of its letters rests on the
latest try. The new clue SHALL then be kept, and every try it does not rest on
SHALL be taken back. A letter proved the other color SHALL leave the clue. One
press SHALL be able to take every step at once, to the same new clue.

#### Scenario: A try that had no part in it
- **WHEN** A, C and E are tried in turn, and the clue that can't be met is worked
  out to one of B and E, B resting on A
- **THEN** the tries of C and E are taken back and that of A stands

### Requirement: Rules: Two clues combine where they disagree on one letter

With no try standing, the player SHALL be able to combine two
clues that show one letter in both colors, and no other, into a clue of the rest
of their letters. A pair whose clue says no more than one on the board SHALL be
refused.

#### Scenario: Two clues that disagree twice
- **WHEN** a clue of black A or black B and one of white A or white B are combined
- **THEN** no clue is made, and the board says they disagree on more than one
  letter

### Requirement: Rules: Running out of tries does not lose

A board SHALL have no lost state. A player with no try left SHALL still be able to
prove the board by combining clues.

#### Scenario: A hint with no try left
- **WHEN** the board's tries are used up, none stands and nothing is forced
- **THEN** the hint rings two clues to combine, and following it proves the board

### Requirement: Rules: Only a try that fails is used up

A try SHALL count as used only once a clue can't be met under it, and that
says more than a clue on the board does. One that stands,
is taken back, or is undone with the one that failed SHALL NOT be counted.

#### Scenario: A harmless try under one that fails
- **WHEN** a try that leads nowhere stands, and a second one leaves a clue with
  nothing
- **THEN** one try is used

### Requirement: Rules: A new clue of one letter proves it

A new clue that shows one letter alone SHALL settle that letter by the move that
makes the clue.

#### Scenario: A single try that fails
- **WHEN** a try of white D is worked out to a clue of black D alone, and the clue
  is added
- **THEN** D is proved black without another press

### Requirement: Rules: Nothing the player makes can be a mistake

Check & save SHALL report no mistake on any position, since a proved letter and a
kept clue follow from the clues, and a try is no claim.

#### Scenario: Check & save under a wrong try
- **WHEN** a try against the answer stands and the board is checked
- **THEN** no mistake is reported

### Requirement: Params: The tries allowed say how hard a board is

The params SHALL be the number of letters and the number of tries, and no
difficulty tier SHALL be offered beside them.

#### Scenario: A preset's name
- **WHEN** a board of 8 letters and 4 tries is offered
- **THEN** it is named "8 letters, 4 tries"

### Requirement: Description: A game ID writes the clues as letters

A game ID SHALL write each clue as the letters it shows, in order, a small
letter for black and a capital for white, with a period between two clues. It
SHALL refuse a clue whose letters are out of order or repeated, a letter the
board does not have, and clues that leave no answer or several.

#### Scenario: Clues with several answers
- **WHEN** a game ID whose clues leave two answers is loaded
- **THEN** it is refused

### Requirement: Generation: A board takes one try fewer than it allows

A dealt board SHALL have one answer, no clue that the rest do without, and a line
of the hint's that proves it with one failed try fewer than the board allows and
no two clues combined by hand.

#### Scenario: A board of three tries
- **WHEN** a board that allows three tries is dealt and the hint followed
- **THEN** the board is proved with two tries used

### Requirement: Solver: Solve plays the line that proves the board

Solve SHALL prove the board from the player's position, keeping the clues and the
letters they have proved, within the tries that are left.

#### Scenario: Solve under a try
- **WHEN** Solve is asked for with a try standing
- **THEN** every letter is proved and no try stands

### Requirement: Controls: A press that can do nothing says why

A press on a color, a clue or the clue being worked out that makes no move SHALL
change nothing on the board and use no try, and the board SHALL say why it made
none, in the place where it says what to do next.

#### Scenario: A clue with two letters open under a try
- **WHEN** a try stands and a clue with two letters that can hold is pressed
- **THEN** no letter changes, and the board says how many the clue still has

### Requirement: Hint: Every step says where to look, then why, then what to do

The hint SHALL name letters by their color and clues by their number. It SHALL
begin with the clues or the letter a step rests on, and give the move last. Of a
try it SHALL name every clue the try runs through, what each needs, and the one
left with nothing.

#### Scenario: Two clues that a color sets against each other
- **WHEN** clue 1 shows black D or black E, clue 3 shows black D or white E, and
  the hint suggests a try
- **THEN** clues 1 and 3 are outlined first, and the hint says that they clash if D
  is white, one needing black E and the other white E, so white D can't hold

### Requirement: Hint: A suggested try leaves a new clue behind

The hint SHALL suggest a try that leaves a clue with nothing soonest, and where
none does, a color against the board's answer under which one more try does. Where
there is neither, it SHALL combine clues instead.

#### Scenario: A board filled in by a lucky try
- **WHEN** every letter is settled under a try and a hint is asked for
- **THEN** it asks for the try to be taken back, and then tries a color that fails

### Requirement: Status bar: The tries left and the letters proved

The status bar SHALL show the tries left and how many letters are proved, and
nothing else, so that its length never moves the board.

#### Scenario: A press that does nothing
- **WHEN** a press makes no move
- **THEN** the status bar is as it was

### Requirement: Look: A made clue is told from a given one

A clue the player made SHALL be shown with its number on a badge that no given clue
has. A made clue of one letter SHALL be shown only as that letter proved.

#### Scenario: White D ruled out
- **WHEN** working out a contradiction proves D black
- **THEN** D is shown as proved and no clue is added to the list

### Requirement: Look: A letter shows what it rests on

A settled letter SHALL say beneath it whether it is proved, a try, or forced by
which clue, and a proved letter SHALL be boxed more heavily. Nothing SHALL be told
by color alone.

#### Scenario: A letter that follows from a try
- **WHEN** clue 2 settles B under the only try
- **THEN** "by clue 2" is written beneath B, and "your try" beneath the letter
  tried

### Requirement: Look: The board says what to do and not where

The board SHALL always say, between the letters and the clues, what the player can
do next. Where a clue is down to one it SHALL say that there is one and not which,
and SHALL draw that clue like any other, since finding it is the player's part.

#### Scenario: A try that leaves a clue one letter
- **WHEN** a try leaves clue 3 one letter that can hold
- **THEN** the board says that a clue has only one left, and clue 3's border is as
  before

### Requirement: Look: A new clue moves no other

Once the board's places are full, a new clue SHALL take the place of one that says
nothing more, and no other clue SHALL move.

#### Scenario: A clue made on a full board
- **WHEN** every place is taken, one by a clue that a proved letter meets, and a
  clue is made
- **THEN** it is shown in that place, and the rest stay where they are

### Requirement: Look: A contradiction is good news

Where a try leaves a clue with nothing, the board SHALL say that the player caught
a contradiction and what it rules out, and SHALL mark nothing as an error or a
mistake.

#### Scenario: White D leaves clue 3 with nothing
- **WHEN** white D is the only try, and clue 3 has no letter left that can hold
- **THEN** the board says that a contradiction was caught and that D can't be white,
  and clue 3 is outlined in no error color
