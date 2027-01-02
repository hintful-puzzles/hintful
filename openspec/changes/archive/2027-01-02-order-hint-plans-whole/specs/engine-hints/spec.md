## ADDED Requirements

### Requirement: A plan's order SHALL be chosen over the whole plan

The steps of a plan that walks a deduction ladder SHALL be ordered together,
once it is known which of them the plan shows. Every step SHALL follow from the
ones before it. Of the orders that allow, the engine SHALL prefer the one that
least often leaves the ground its latest steps worked on, and it SHALL put no
step before an easier one that could be given then. The same board SHALL always
be given the same order.

#### Scenario: Two lines of reasoning that do not meet

- **WHEN** a plan holds two runs of steps, neither needing the other, on
  different parts of the board
- **THEN** it gives the whole of one run before the other

#### Scenario: A step that needs another

- **WHEN** a step cannot be made until another has been
- **THEN** the plan gives the other first, though that leaves the ground at hand

## MODIFIED Requirements

### Requirement: A deduction ladder's hint plan continues from its latest steps

The walk that finds a deduction ladder's hint plan SHALL take, at each step, a firing that continues from what its latest steps wrote where one is available at no harder a tier than the ladder's order would fire, the rung order breaking ties, and otherwise the first firing of the first rung that has one. Each technique SHALL offer its firings with what each reads and writes, keyed on what the player follows; a firing writing nothing keyed SHALL leave the plan where it was.

#### Scenario: A plan never reaches for a harder tier to continue

- **WHEN** an easy firing is available across the board and only a harder one continues from the latest step
- **THEN** the plan takes the easy firing

#### Scenario: A Path plan finishes the line it is working on

- **WHEN** a Path plan has drawn a line from the 3 and the crosses beside that line and the join of the 3 follow
- **THEN** the plan takes them before any step on another number's line

### Requirement: Every step a hint shows SHALL bring the player closer to the answer

A hint that walks a deduction ladder SHALL show a deduction only where it makes
some of the answer, or is a note that a later such deduction of the plan cannot
be made without. The engine SHALL prove the need by making that deduction again
with the note left out, and SHALL NOT infer it from what a step says it read. A
game SHALL have no way to turn this off or to answer it itself. Where deduction
has only notes left to give, the plan SHALL give every one before the hint
refuses.

#### Scenario: A note nothing rests on

- **WHEN** a walk makes a note, and every later deduction that makes some of
  the answer is still made with that note left out
- **THEN** the plan does not show the note

#### Scenario: A note an answer rests on

- **WHEN** a walk makes a note without which a later line of the answer is not
  forced
- **THEN** the plan shows the note before the line

#### Scenario: Only notes are left

- **WHEN** no deduction left on the board makes any of the answer
- **THEN** the plan shows the notes deduction still gives
