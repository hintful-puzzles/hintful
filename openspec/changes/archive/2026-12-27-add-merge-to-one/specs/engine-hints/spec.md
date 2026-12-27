## ADDED Requirements

### Requirement: The check says a board is solvable wherever anything shows it

`check()` SHALL report a board with nothing wrong as solvable where its marks were compared
with its one answer; where the game's hint, which declares that each of its plans starts a
line found to the finish (`GameHint.finds`), plans for it; or where Solve, asked there, goes
on from it to a solved board. Else it SHALL report the board unsettled.

#### Scenario: A position in the middle of a game

- **WHEN** `check()` runs on any hinting game's board, as dealt or some way along its hint
- **THEN** the verdict is solvable

#### Scenario: Solve only knows the deal

- **WHEN** a hint cannot say and Solve answers from the board as dealt (`fromDeal`)
- **THEN** the verdict is unsettled

## MODIFIED Requirements

### Requirement: A narration identifies every element it refers to

Where a deductive game's displayed step marks more than one element, its narration
SHALL NOT refer to the acted-on element by a bare deictic alone ("this cell",
"this square", "here"). It SHALL tie the acted-on element to the others by a
relation, by a value or other concrete identifier the player can read off the
board, or by a role word tied to the mark's shape where the game's other marks
use distinct ones.

#### Scenario: A step showing two marks says which one it is acting on

- **WHEN** a displayed hint step marks both the cell it acts on and a second
  element it reasons from
- **THEN** its narration ties the two together, by a relation the code
  guarantees, by a concrete value, or by distinct role words, and does not
  refer to the acted-on cell as "this cell" alone

### Requirement: The check asks the hint whether a position is a dead end

The `Midend` SHALL offer `check()`, the one check behind Check & save and Check
without saving. It SHALL ask `findMistakes` first, displaying any mistakes. On
a board with none, it SHALL ask the game's `hint` for its verdict, showing no
hint, and report a refusal `isDeadEnd` calls a dead end with its sentence. Any other board SHALL be reported solvable or unsettled
("The check says a board is solvable wherever anything shows it").

#### Scenario: A dead end findMistakes cannot see

- **WHEN** `check()` runs on a board `findMistakes` passes and the game's hint
  refuses it with a dead end (Bricks' wrong-but-legal mark, Pegs' cut-off peg)
- **THEN** the verdict is a dead end, carrying the hint's sentence

#### Scenario: Past the search's reach

- **WHEN** the hint refuses with `SEARCH_OUT_OF_REACH`, and Solve finds no way on
- **THEN** the verdict is unsettled

#### Scenario: A sound board shows no hint

- **WHEN** `check()` runs on a board the hint has a plan for
- **THEN** no hint step is displayed
