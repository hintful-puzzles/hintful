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

## REMOVED Requirements

### Requirement: The hint frontier keys on whatever a game's steps act on

**Reason**: Its example was the hand-written Map, whose regions of a graph
were keyed by index; Map is a born board of parts, whose regions are cells
of the shared walk. Replaced by "The hint frontier keys on what a game's
steps act on", which takes Ascent's numbers as the example.

**Migration**: None.
