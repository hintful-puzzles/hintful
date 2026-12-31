## MODIFIED Requirements

### Requirement: The engine owns the candidate encoding

A candidate value `n` SHALL be bit `n` of a 32-bit mask, through the engine's
`valueBit` (`engine/board/candidate-bits.ts`), which SHALL refuse a
value the mask cannot hold rather than wrap. A game's largest value SHALL be at
most `MAX_CANDIDATE_VALUE`.

An `OverlaySidecar` SHALL keep a step's struck marks in a lane of their own, in
the game's encoding, never in the word that carries the target and evidence
roles, and its stale test SHALL cover that lane.

#### Scenario: The highest values of a 31-value game

- **WHEN** a hint strikes candidate 30 or 31 from a cell
- **THEN** the struck lane holds that value's bit, the role word is untouched,
  and swapping a struck 30 for a target on the same cell makes the cell stale

#### Scenario: A value past the mask

- **WHEN** code asks for the bit of value 32
- **THEN** it throws a `RangeError` instead of returning another value's bit

## REMOVED Requirements

### Requirement: A note encoding states a cell's full candidate set

**Reason**: Notes have one encoding, a bit a value, and every plan is given each cell's full set, so no default remains.

**Migration**: "A candidate hint is given each cell's full note set".

### Requirement: A per-cell candidate set agrees with the game's own fill-all

**Reason**: It spoke of the encoding a game supplied.

**Migration**: "A candidate hint is given each cell's full note set".

## ADDED Requirements

### Requirement: A candidate hint is given each cell's full note set

A candidate hint SHALL be given, per cell, every note a blank cell could carry
(`FullNotes`), and that set SHALL be the one the board's own fill-all puts
there. Every shared helper that fills notes SHALL read it and SHALL NOT compute
a board-wide mask of its own. A hint plan that populates more than the player's
own control does goes on to teach strikes on notes the player's board never had.

#### Scenario: A per-cell candidate set reaches the plan's populate

- **WHEN** a board whose blank cells differ in what they may hold (its edges or
  its region sizes bound them) runs a hint plan
- **THEN** the plan's populate step fills each cell with exactly that cell's set,
  and the plan never offers a strike on a note outside it
