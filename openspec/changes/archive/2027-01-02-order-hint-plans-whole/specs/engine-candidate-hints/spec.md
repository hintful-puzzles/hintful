## MODIFIED Requirements

### Requirement: A candidate hint plan continues from its latest steps where it can

The walk that finds a candidate-elimination hint plan SHALL take, of the
firings available at one position, one whose premise reads a cell that the
firing it took last wrote, and failing that one reading what the firing before
it wrote, up to three firings back. Among the firings that qualify at the same
depth, and when none qualifies, the plan's own rung order SHALL decide.
What the walk finds is then ordered as a whole (`engine-hints`).

#### Scenario: a firing beside the last step is taken over an easier one elsewhere

- **WHEN** a plan has just struck notes in one row, a strike reading that row is
  available, and a naked single sits in a cell sharing no line with anything the step
  wrote
- **THEN** the plan takes the strike next, though the naked single's rung comes first

#### Scenario: a firing continues from the evidence it shades

- **WHEN** two firings are available after a step that wrote one cell, the rung order
  prefers the first, and only the second shades that cell as evidence, acting on a
  cell elsewhere
- **THEN** the plan takes the second

### Requirement: The engine owns the choice and reads a premise off the steps

The engine SHALL own the choice (`HintFrontier`, which the shared
candidate-plan walk drives) and SHALL read each firing's premise off the steps
the firing would push, the `area ∪ hatch ∪ reads ∪ targets` of every one of
them, or off the evidence its legs state, which SHALL be what those steps mark.
The frontier SHALL read what a firing wrote from the `targets` of the steps it
pushed.

#### Scenario: The steps the premise was read from are the steps pushed

- **WHEN** the frontier takes a firing
- **THEN** the steps added to the plan mark what its premise was read from,
  and what the frontier holds as written is their `targets`

#### Scenario: A leg states its evidence

- **WHEN** a firing's legs state their evidence and the frontier weighs it
- **THEN** it is weighed without its steps being worded, and the steps pushed if
  it is taken mark that evidence
