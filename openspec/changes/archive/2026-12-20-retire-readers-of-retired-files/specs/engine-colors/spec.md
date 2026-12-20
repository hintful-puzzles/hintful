## MODIFIED Requirements

### Requirement: A game contains no color value

A game SHALL NOT contain a color value. Every color a game shows SHALL be a
named reference to a shared color token, or the result of a shared function
whose inputs are such tokens or the background the game was handed, the form
for a color relative to another: a bevel highlight to its surface, a ramp to
its endpoints. A game SHALL NOT read a channel of the background or combine
colors itself. A scheme SHALL therefore be restyled or added in the token
table alone, with no change to any game.

#### Scenario: An undeclared color fails the suite

- **WHEN** an engine module that draws a game gains a color written as a value
  (a description names its colors and has no field that holds one)
- **THEN** the suite fails, naming the file and the line
- **AND** it passes once the color is a reference to a role, a named color or a
  material

#### Scenario: A relative color is derived from tokens

- **WHEN** a color's meaning is defined relative to another color, such as a bevel
  against its surface
- **THEN** it is produced by a shared function
- **AND** it is not authored as an independent value per game

#### Scenario: A scheme is added

- **WHEN** a new color scheme is introduced
- **THEN** it is defined by giving tokens their values for that scheme
- **AND** no game source is modified
