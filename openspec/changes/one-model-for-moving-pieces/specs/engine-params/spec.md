## MODIFIED Requirements

### Requirement: A board with a mistake check loads only with exactly one answer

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

#### Scenario: A game ID upstream's generator wrote

- **WHEN** a desc in `src/guards/__fixtures__/upstream-descs.json` is loaded
  under the params string it is listed under
- **THEN** it loads
