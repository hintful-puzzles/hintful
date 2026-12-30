# Spec Delta

## MODIFIED Requirements

### Requirement: A shared role is an absolute color or a function of the background

A role SHALL be declared in one of two forms: an absolute color, for a role
whose purpose is to be unmistakable regardless of the board (the error color);
or a function of the board's color, for a role that must stay a stated step
off it (a cell, a grid line, a retired clue).

#### Scenario: A role that must stay legible is derived from the background

- **WHEN** a board-derived role is resolved in the light and the dark scheme
- **THEN** the resulting color is visibly distinct from the board in both

### Requirement: A game's palette depends on nothing but the frontend background

A game's palette SHALL depend on nothing but the board's color it is handed: no
game computes a color from its parameters or its state. A game that picks which
token to draw with by its state is selecting, not computing, and this
requirement does not forbid it.

#### Scenario: A state picks between two tokens

- **WHEN** a game draws a cell in one color or another according to its state
- **THEN** both colors are entries of the one palette built from the board's color
- **AND** the palette is the same for every parameter set and every position

### Requirement: A meaning holds no value of its own

A meaning SHALL be defined in terms of a color from the named set and SHALL
hold no value of its own, so that changing a color changes every meaning built
on it. Three kinds of meaning are outside this: the board, which every other
surface is a step off; ink and paper, which are contrast against it; and a
meaning that is a function of the board.

#### Scenario: A meaning resolves to a named color

- **WHEN** the meaning for something being wrong is resolved
- **THEN** it is a color from the named set, by reference
- **AND** restyling that color restyles the meaning

## ADDED Requirements

### Requirement: What the player enters is the color of what the player places

A digit, letter or arrow the player enters SHALL be drawn in the strong step of
the two-state pair's first hue, the hue of a placed piece, and a given one in
ink, so that one hue says "you made this" on every board. A line the player
draws stays in ink, since beside a hint's line of the same width a hue alone
would not tell the two apart.

#### Scenario: An entry on each surface

- **WHEN** an entry is drawn on a plain cell in either scheme
- **THEN** it has the contrast body text needs against the cell

### Requirement: The bevel trio is the engine's

The engine SHALL provide the bevel trio once. `mkhighlight` returns the board
it is given with a highlight shifted toward white and a lowlight shifted toward
black, each saturating at its extreme when the board is too near it. A game
SHALL take the trio from this helper, from `bevelOn` for a face that authors
both its values, or from `mkhighlightSpecific` for any other base, and SHALL NOT re-derive either locally.

#### Scenario: A board near white

- **WHEN** the board is too near white for a full step toward it
- **THEN** the highlight is pure white
- **AND** the lowlight keeps its full step, so the bevel is still seen

### Requirement: The engine owns the board's color

The engine SHALL own the board's color, one authored value for each scheme:
pale blue paper in the light one and deep navy in the dark one. It SHALL hand
that color to every game's `colors()` from a single resolution point
(`resolvePalette`), and the color a game paints its board with SHALL be it. The
page a board is shown on SHALL NOT change it.

#### Scenario: Every registered game paints the collection's board

- **WHEN** every registered game's palette is resolved in either scheme
- **THEN** the color at each game's board index is the engine's board color in
  that scheme

#### Scenario: A game that takes the bevel trio

- **WHEN** a game assigns `mkhighlight(...).background` as its board
- **THEN** its board is the same color as that of a game that assigns the color
  it was handed

## REMOVED Requirements

### Requirement: The bevel trio comes from the shared mkhighlight helpers

**Reason**: the board is no longer shifted to make room for a highlight.
**Migration**: "The bevel trio is the engine's".

### Requirement: Every game's board sits at one tone

**Reason**: the board is not computed from the page any more.
**Migration**: "The engine owns the board's color".
