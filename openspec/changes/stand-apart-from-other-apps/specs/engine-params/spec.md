## ADDED Requirements

### Requirement: A board whose mistakes are checked loads only with exactly one answer

The engine SHALL refuse a description, whoever wrote it, when the game
implements `findMistakes` and its own `solve`, asked about the board it
builds, proves more than one solution (`DESC_NOT_UNIQUE`) or none
(`DESC_CONTRADICTORY`, or `DESC_NO_SOLUTION` with no difficulty contract).
The verdict
SHALL be part of `loadDesc`, so a pasted game ID, a shared link and a save are
judged alike. A solver that gives up without proving either SHALL leave this
verdict passing.

#### Scenario: A game ID with two answers

- **WHEN** a player opens a Black Box game ID whose lasers allow two layouts
- **THEN** it is refused with `DESC_NOT_UNIQUE`, and nothing throws

#### Scenario: A game with marks and no clues

- **WHEN** a game ID holds two paths that face each other, in a game with no
  difficulty contract whose player marks paths
- **THEN** it is refused with `DESC_NO_SOLUTION`, which speaks of no clues

#### Scenario: A game ID an earlier build dealt

- **WHEN** a desc in `src/guards/__fixtures__/old-ids.json` is loaded
  under the params string it is listed under
- **THEN** it loads

### Requirement: A letter an earlier build wrote is read by name

A letter an earlier build of this app wrote for a setting the game no longer
has SHALL be read by name, change nothing and never be written, so that a game
ID a player holds opens: `unusedLetter` in a declared codec, an arm of its own
in a hand-written one. A `params:` case of the game SHALL hold it. A letter
only another app writes SHALL NOT be read for that app's sake. A float SHALL be read by `parseLeadingFloat`, exponent
included, since `%g` writes `1e-05`.

#### Scenario: A board dealt unchecked

- **WHEN** Pearl decodes `6x6den`, whose `n` asked an earlier build for an
  unchecked board
- **THEN** it is read as a 6×6 Easy board, and encoded back as `6x6de`

#### Scenario: A probability below 1e-4

- **WHEN** Net decodes `5x5b1e-05`
- **THEN** the barrier probability is 0.00001, not 1

### Requirement: A guard refuses every params string a game reads in part

A cross-game test SHALL take each registered game's own encodings from the
derived params corpus and SHALL assert that a character no game's grammar
reads, appended, inserted at every index and written over every character, is
refused with the engine's refusal. It SHALL fail a game with too few
encodings to try.

#### Scenario: A decoder that skips what it does not know

- **WHEN** a game's decoder passes over a character it has no arm for
- **THEN** the guard fails, naming the game and the strings it read

## REMOVED Requirements

### Requirement: A board with a mistake check loads only with exactly one answer

**Reason**: Its scenario named a corpus kept for another app's IDs.

**Migration**: "A board whose mistakes are checked loads only with exactly one answer".

### Requirement: A letter upstream writes is read by name

**Reason**: A letter is read for the IDs players hold from this app, and for no other app.

**Migration**: "A letter an earlier build wrote is read by name".

### Requirement: A guard holds every game to reading its params whole

**Reason**: It also required a record of the strings another app writes.

**Migration**: "A guard refuses every params string a game reads in part".
