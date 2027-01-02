## ADDED Requirements

### Requirement: Every step a hint shows SHALL bring the player closer to the answer

A hint that walks a deduction ladder SHALL show a deduction only where it makes
some of the answer, or is a note that a later such deduction of the plan cannot
be made without. The engine SHALL prove the need by making the plan's
deductions again with the note left out, and SHALL NOT infer it from what a
step says it read. A game SHALL have no way to turn this off or to answer it
itself. Where deduction has only notes left to give, the plan SHALL give every
one before the hint refuses.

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

### Requirement: A description SHALL NOT state a technique that concludes what is known already

A technique with a sentence that a game's own description states, and that its
cases file excuses from a pin, SHALL be one the solver takes on a dealt board,
starting from the marks the engine seeds. A technique that concludes only what
those marks hold SHALL be refused by the check, whatever reason the excuse
gives.

#### Scenario: A technique for the inside of a region

- **WHEN** a description states a technique concluding that no wall stands
  inside one region, and excuses it from its pin
- **THEN** the check names the technique and says to remove it

## REMOVED Requirements

### Requirement: A hint SHALL show only steps the player's board does not already decide

**Reason**: the judgment was each game's to supply, so a game that supplied none showed useless steps

**Migration**: "Every step a hint shows SHALL bring the player closer to the answer", which the engine holds for every game

### Requirement: Hidden firings spend the step budget and not the plan cap

**Reason**: the plan loop hides nothing

**Migration**: None.

### Requirement: What is evident is the game's judgment, held to move legality

**Reason**: it is no longer the game's to judge

**Migration**: A fact that always holds is seeded in the marks by the engine.
