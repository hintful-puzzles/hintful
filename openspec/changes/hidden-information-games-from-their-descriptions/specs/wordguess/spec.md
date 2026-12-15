## REMOVED Requirements

### Requirement: Rules: A Wordguess move is a submitted word

**Reason**: The move is a row board's, a submitted row, and what refuses it is
the description's rules.
**Migration**: `described-fill-game`, "A kind at the board is probed by rows"
and "A row may have to spell a word".

## MODIFIED Requirements

### Requirement: Controls: Wordguess remembers a half-written word across a save

The working row SHALL be saved with the game, as every row board's is; a
submitted or undone guess SHALL empty it.

#### Scenario: A half-written word survives a save

- **WHEN** CR has been typed and the game is saved and reloaded
- **THEN** the working row holds CR, with the frame on the third slot

#### Scenario: A whole word brought back from a save goes

- **WHEN** CRANE has been typed, the game is saved and reloaded, and Enter is
  pressed
- **THEN** CRANE is submitted

### Requirement: Controls: A tap selects a slot of the working row

A tap on a slot of the working row SHALL select it, the selection made on the
press and the release doing nothing. A second tap on the chosen slot SHALL put
the selection away. Clear and Backspace SHALL rub out the
selected slot, or the last letter typed.

#### Scenario: A tap then a letter changes one letter

- **WHEN** the working row spells CRANX, its last slot is tapped and K typed
- **THEN** the row spells CRANK

### Requirement: Status bar: Wordguess says why a word will not go

The status bar SHALL count the guesses (`Guess 2 of 6`), add
`ready to submit` when the full working row may go, and otherwise the reason
it may not: that the word is not in the word list, or which revealed letter
hard mode keeps. A hard mode reason SHALL show as soon as the row breaks it,
naming a place in the way before any letter dropped. A won game SHALL say how many guesses it took, and a lost
one the word.

#### Scenario: A full row that is no word

- **WHEN** the working row spells CRNAE on the first guess of six
- **THEN** the status bar reads `Guess 1 of 6: CRNAE is not in the word list.`

#### Scenario: A letter out of its place

- **WHEN** hard mode is on, C has been scored in the first place and a row
  begins with M
- **THEN** the status bar names the C and place 1 before the row is full

### Requirement: Hint: The suggested guess is counted, not argued

The hint SHALL read only the scored rows, never the hidden word, and SHALL
be one step: a guess, shown in the working row's squares and ringed there. The guess SHALL be
a word the board accepts, a common one wherever that is sure to find the
answer in time, and its sentence SHALL name it and claim only what was
counted: how many common words fit every score, and the most the guess can
leave, or that it can't win. Once no common word fits, every word of the
list is counted.

#### Scenario: A guess that cannot win

- **WHEN** the word that leaves the fewest standing is not one that fits
- **THEN** the sentence says how many fit, that the guess can't win,
  and the most it can leave

#### Scenario: The same scores give the same plan

- **WHEN** CRANE is scored against MOUSE on one board and against HOUSE on
  another
- **THEN** the two hints are the same
