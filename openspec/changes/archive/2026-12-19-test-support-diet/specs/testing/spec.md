## MODIFIED Requirements

### Requirement: A render test pairs a snapshot with targeted assertions

A render test SHALL carry its guarantee in targeted assertions on the draw
record, each failing on a defect in the drawing it covers. A whole-record
snapshot SHALL be kept small, at most a golden frame per capability and
scheme, as the net for what no assertion names. New rendering behavior
SHOULD ship such a test, with browser automation reserved for genuine
full-integration and real-canvas smoke checks.

#### Scenario: A render regression is a reviewable snapshot diff

- **WHEN** the captured record is compared against its `toMatchSnapshot`
  baseline after a rendering change
- **THEN** an unintended visual change surfaces as a text diff an agent reviews,
  and an intended one is re-baselined with `vitest -u`

#### Scenario: A drawing change moves only what it changed

- **WHEN** a change alters how a lifted piece is drawn
- **THEN** the assertion about the lifted piece fails and names the property,
  and the golden frames of capabilities that do not lift pieces stay put
