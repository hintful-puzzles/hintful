## ADDED Requirements

### Requirement: The engine draws an arrow between two sprites edge to edge

The engine SHALL draw an arrow from one sprite to another given each one's
outline, a disc, a rectangle or a stroked line, starting at the edge of the
first and with its tip at the edge of the second, a gap of the engine's own
from each; where the outlines overlap it SHALL draw nothing. A game SHALL NOT
choose where an arrow between sprites starts or ends.

#### Scenario: An arrow onto a thread

- **WHEN** a game joins a knot's disc to a thread's stroke
- **THEN** the arrow starts at the edge of the knot and its tip meets the
  thread's edge nearest the knot

#### Scenario: Two discs that overlap

- **WHEN** a game joins two discs that overlap
- **THEN** no arrow is drawn
