## ADDED Requirements

### Requirement: The hint frontier keys on what a game's steps act on

`HintFrontier` SHALL take a key naming what a step reads and writes, and SHALL
NOT assume a cell of a grid: a grid game SHALL pass `gridKey(w, h)`, under which
a cell off the board keys to nothing, and a game whose steps act on something
other than cells SHALL pass its own, as Ascent, whose steps place numbers of
its sequence, keys each number as itself. The key SHALL NOT change the
continue rule.

#### Scenario: A game continues from the number it just placed

- **WHEN** an Ascent hint step places a number, and the next step is chosen
  among firings of one rung
- **THEN** the step taken reads a number the last firing placed

### Requirement: A firing whose placements are one act is one step

A described technique on a board of notes MAY say `shown: whole`: the walk
SHALL then show the values a firing places as one step, whose move places
them all and whose sentence is the firing's, every square it places ringed.
The step SHALL stay on track while the player places some of its values,
typed one at a time or in one move, and SHALL be completed once all are
placed; any other placement SHALL leave it. Shown again, it SHALL be
narrowed to the squares still open.

#### Scenario: A number only one run fits is written in one step

- **WHEN** the `running` fixture's hint fires `onlyRun` for a four-digit
  number
- **THEN** one step writes the number down its run, and typing its digits
  one at a time keeps that step on track until the last completes it

### Requirement: A step placing values at once is only where it culls nothing

The compiler SHALL refuse `shown: whole` on a board that keeps no notes, on
a board with units, and on a technique that strikes, since the step's move
culls nothing a placed value rules out.

#### Scenario: A board with units refuses a whole placement

- **WHEN** the `running` fixture is compiled with rows as its units
- **THEN** the compiler refuses `onlyRun`'s `shown: whole`

### Requirement: A technique that concludes a truth alone is never a rung

A description's technique whose conclusion places and strikes nothing, a
check that can only find the marks inconsistent (Crossing's full run that
reads no number), SHALL be compiled as such (`check`), and the candidate
walk SHALL leave it out of its rungs, so no scan asks a board to fire it and
no hint step is of it. The solver's ladder SHALL still run it.

#### Scenario: Crossing's checks are no rung

- **WHEN** Crossing's hint rungs are listed
- **THEN** `misread` and `twice` are not among them, and its other five
  techniques are

## REMOVED Requirements

### Requirement: The hint frontier keys on whatever a game's steps act on

**Reason**: Its example was the hand-written Map, whose regions of a graph
were keyed by index; Map is a born board of parts, whose regions are cells
of the shared walk. Replaced by "The hint frontier keys on what a game's
steps act on", which takes Ascent's numbers as the example.

**Migration**: None.
