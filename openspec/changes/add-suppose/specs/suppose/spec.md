# suppose Specification

## Purpose

Suppose is a puzzle of letters that are each black or white, and cards that
each show a few stones, at least one of them right. The player proves every
letter by supposing colors, seeing which card breaks, and keeping the card
that says why.

## ADDED Requirements

### Requirement: Rules: A board is won by proof

The game SHALL be solved only once every letter is settled with no guess
standing. A board filled in under a guess that fits every card SHALL stay
unsolved, and the status bar SHALL say that it rests on a guess.

#### Scenario: A guess that happens to be right
- **WHEN** a guess and what follows from it settle every letter, and no card
  breaks
- **THEN** the board is not solved, and taking the guess back leaves it open

### Requirement: Rules: A letter is supposed only where nothing is forced

The game SHALL refuse a guess while a card has one stone left that can be
right, while a card is being traced, and once the board's guesses are used, so
that every letter that follows rests on the guess that led to it.

#### Scenario: A stone pressed while a card has one left
- **WHEN** a card has one stone left that can be right, and an open letter's
  stone is pressed
- **THEN** no guess is made, and the status bar says to fill the card in first

### Requirement: Rules: A broken card is traced to one that is kept

When no stone of a card can be right, the player SHALL combine it with a card
that settled one of its letters, in any order, until one of its stones rests on
the latest guess. The card SHALL then be kept, and every guess it does not rest
on SHALL be taken back. A stone proved wrong SHALL leave the card.

#### Scenario: A guess that had no part in it
- **WHEN** A, C and E are supposed in turn, and the card that breaks is traced
  to one of B and E, B resting on A
- **THEN** the guesses of C and E are taken back and that of A stands

### Requirement: Rules: Two cards combine where they disagree about one letter

With no guess standing, the player SHALL be able to combine two cards that show
one letter each way, and no other, into a card of the rest of their stones. A
pair whose card says no more than one on the board SHALL be refused.

#### Scenario: Two cards that disagree twice
- **WHEN** a card of a black A and a black B and one of a white A and a white B
  are combined
- **THEN** no card is made, and the status bar says they disagree about more than
  one letter

### Requirement: Rules: Running out of guesses does not lose

A board SHALL have no lost state. A player with no guess left SHALL still be
able to prove the board by combining cards.

#### Scenario: A hint with no guess left
- **WHEN** the board's guesses are used, none stands and no card can be filled in
- **THEN** the hint rings two cards to combine, and following it proves the board

### Requirement: Rules: Taking back a guess is free only where nothing followed

A guess taken back SHALL count as used unless no letter was filled in from it.
Undo SHALL take back a guess and its cost together, with any card it led to.

#### Scenario: A guess pressed by accident
- **WHEN** a letter is supposed and the guess is taken back at once
- **THEN** the guesses used are as before it

### Requirement: Rules: Nothing the player makes can be a mistake

Check & save SHALL report no mistake on any position, since a proved letter and
a kept card follow from the cards, and a guess is no claim.

#### Scenario: Check & save under a wrong guess
- **WHEN** a guess against the answer stands and the board is checked
- **THEN** no mistake is reported

### Requirement: Params: The guesses allowed say how hard a board is

The params SHALL be the number of letters and the number of guesses, and no
difficulty tier SHALL be offered beside them.

#### Scenario: A preset's name
- **WHEN** a board of 8 letters and 4 guesses is offered
- **THEN** it is named "8 letters, 4 guesses"

### Requirement: Description: A game ID writes the cards as letters

A game ID SHALL write each card as the letters it shows, in order, a small
letter for black and a capital for white, with a period between two cards. It
SHALL refuse a card whose letters are out of order or repeated, a letter the
board does not have, and cards that leave no answer or several.

#### Scenario: Cards with several answers
- **WHEN** a game ID whose cards leave two answers is loaded
- **THEN** it is refused

### Requirement: Generation: A board takes one guess fewer than it allows

A dealt board SHALL have one answer, no card that the rest do without, and a
line of the hint's that proves it in one guess fewer than the board allows.

#### Scenario: A board of three guesses
- **WHEN** a board that allows three guesses is dealt and the hint followed
- **THEN** the board is proved with two guesses used

### Requirement: Solver: Solve plays the line that proves the board

Solve SHALL prove the board from the player's position, keeping the cards and
the letters they have proved, within the guesses that are left.

#### Scenario: Solve under a guess
- **WHEN** Solve is asked for with a guess standing
- **THEN** every letter is proved and no guess stands

### Requirement: Controls: A press that can do nothing says why

A press on a stone, a card or the card being traced that makes no move SHALL
change nothing on the board and cost no guess, and the status bar SHALL say why
it made none.

#### Scenario: A card with two stones open under a guess
- **WHEN** a guess stands and a card with two stones that can be right is pressed
- **THEN** the board does not change, and the status bar says how many it has

### Requirement: Hint: A forced step says why, and a guess counts

The hint SHALL say of every filled letter, combined card and kept card what
forces it. In suggesting a guess it SHALL say only how many letters follow and
whether a card then breaks, and never that the guess is right.

#### Scenario: A guess that breaks a card
- **WHEN** the hint suggests a guess from which two letters follow and a card
  breaks
- **THEN** it says that two more letters follow, and then a card breaks

### Requirement: Hint: A suggested guess leaves a card behind

The hint SHALL suppose a letter against the board's answer, taking one that
breaks a card soonest where one does, so that following it always ends in a new
card. Once the guesses are used it SHALL combine cards instead.

#### Scenario: A board filled in by a lucky guess
- **WHEN** every letter is settled under a guess and a hint is asked for
- **THEN** it asks for the guess to be taken back, and then supposes a letter
  against what the board showed

### Requirement: Status bar: The guesses used, and why a press did nothing

The status bar SHALL show the guesses used and allowed, and after them the
reason the last press made no move, until the next move.

#### Scenario: A press and then a move
- **WHEN** a press that did nothing is followed by one that makes a move
- **THEN** the status bar shows the guesses alone

### Requirement: Look: A letter shows what it rests on

A settled letter SHALL say beneath it whether it is proved, which guess it is or
which card settled it, and a proved letter SHALL be boxed more heavily. Nothing
SHALL be told by color alone.

#### Scenario: A letter that follows from a guess
- **WHEN** card 2 settles B under the first guess
- **THEN** "by card 2" is written beneath B, and "guess 1" beneath the letter
  supposed

### Requirement: Look: A card ready to settle a letter is not marked

The board SHALL draw a card with one stone left like any other, since finding
it is the player's part.

#### Scenario: A guess that leaves a card one stone
- **WHEN** a guess leaves a card one stone that can be right
- **THEN** its wrong stones are struck through and its border is as before
