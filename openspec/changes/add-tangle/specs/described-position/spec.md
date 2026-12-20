## ADDED Requirements

### Requirement: A board of pieces in stacking order may hold curves

A piece of a board drawn in stacking order SHALL be either a straight stick
or a curve through control points, drawn, tapped, traced and crossed as the
curve it is. A curved piece's end dots SHALL be painted in its place in the
stack, and its crossings SHALL be drawn with no order shown when the
description asks for it.

#### Scenario: A tap on a curve's bend

- **WHEN** a press lands on a curved piece where it bends away from the
  straight line between its ends
- **THEN** the press takes that piece
