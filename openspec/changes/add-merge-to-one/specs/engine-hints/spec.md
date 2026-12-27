## ADDED Requirements

### Requirement: A hint that finds the finish says so to the check

Where every plan of a game's hint is the start of a line its search found to the finish,
the hint SHALL declare it (`GameHint.finds`), and `check()` SHALL report a position it plans
for as one that can be finished. No other sound verdict SHALL claim it.

#### Scenario: A position in the middle of a game

- **WHEN** Check & save is pressed on a position of Pair Down that can be finished, on
  `4x4dn`
- **THEN** it says "Saved. Nothing wrong: this position can still be finished."

#### Scenario: Solve bears it out

- **WHEN** such a hint has a plan for a position
- **THEN** Solve, asked there, goes on from that position to a solved board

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
hint, and report a refusal `isDeadEnd` calls a dead end with its sentence. A search past its reach (`SEARCH_OUT_OF_REACH`) SHALL
be reported apart, since it settles nothing. Every other answer SHALL be
reported sound, saying whether `findMistakes` ran.

#### Scenario: A dead end findMistakes cannot see

- **WHEN** `check()` runs on a board `findMistakes` passes and the game's hint
  refuses it with a dead end (Bricks' wrong-but-legal mark, Pegs' cut-off peg)
- **THEN** the verdict is a dead end, carrying the hint's sentence

#### Scenario: Past the search's reach

- **WHEN** the hint refuses with `SEARCH_OUT_OF_REACH`
- **THEN** the verdict says the check could not settle the position

#### Scenario: A sound board shows no hint

- **WHEN** `check()` runs on a board the hint has a plan for
- **THEN** the verdict is sound and no hint step is displayed
