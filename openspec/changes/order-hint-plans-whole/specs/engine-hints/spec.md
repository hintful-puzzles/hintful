## ADDED Requirements

### Requirement: A plan's order SHALL be chosen over the whole plan

The steps of a plan that walks a deduction ladder SHALL be ordered together,
once it is known which of them the plan shows. Every step SHALL follow from the
ones before it. Of the orders that allow, the engine SHALL prefer the one that
least often leaves the ground its latest steps worked on, and the same board
SHALL always be given the same order.

#### Scenario: Two lines of reasoning that do not meet

- **WHEN** a plan holds two runs of steps, neither needing the other, on
  different parts of the board
- **THEN** it gives the whole of one run before the other

#### Scenario: A step that needs another

- **WHEN** a step cannot be made until another has been
- **THEN** the plan gives the other first, though that leaves the ground at hand
