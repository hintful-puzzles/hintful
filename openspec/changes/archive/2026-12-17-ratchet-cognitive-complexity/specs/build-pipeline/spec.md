## MODIFIED Requirements

### Requirement: A complexity ceiling is set from the tree's own distribution

The cognitive-complexity ceiling SHALL equal the highest unsuppressed score in the tree, and a commit that lowers that score SHALL lower the ceiling with it; no commit SHALL raise it. It stops at 40, the owner's choice: below that the branching left is mostly the puzzles' own. A site above the ceiling SHALL be split, or suppressed with a comment stating why its shape is inherent (an input arbitrator, a redraw diff, a deduction loop or a table) or naming the open change that replaces it.

#### Scenario: a new function exceeds the ceiling

- **WHEN** a function is added whose cognitive complexity is above the ceiling
- **THEN** the gate fails, and the author either simplifies it or records at the
  site why the shape is inherent

#### Scenario: a split leaves the ceiling above the tree

- **WHEN** a commit splits the function with the highest score, and leaves the
  ceiling where it was
- **THEN** the ceiling is lowered to the new highest score in that commit

#### Scenario: an existing site is accepted rather than simplified

- **WHEN** a site named by the rule is an input arbitrator, a redraw diff or a
  deduction loop whose branching is inherent
- **THEN** it stays, with a comment at the site stating the reason it is that
  shape
- **AND** the comment states the constraint, not the history of the decision

#### Scenario: a site another change rewrites stands in the ceiling's way

- **WHEN** the ceiling's next value is below a function that an open change
  replaces
- **THEN** the function is suppressed with a comment naming that change, and
  is not split
- **AND** that change deletes the suppression, so its replacement is held to
  the ceiling of the day

## ADDED Requirements

### Requirement: A change's own functions are held under the ceiling

A function a commit or push writes SHALL score at most 25 in cognitive complexity, and a function it edits SHALL score no more than it did at the base. A function is known across the two versions by its name, or by its header line where that declares none, so one moved between files keeps its score and a renamed one is new. A gate step holds this over the change's files; CI's whole-tree run holds the ceiling alone.

#### Scenario: a commit writes a function above 25

- **WHEN** a commit adds a function scoring 26 or more, under the ceiling
- **THEN** the gate fails, and the function is split along a part it names

#### Scenario: a commit edits a function above 25

- **WHEN** a commit edits a function that already scores above 25
- **THEN** the gate passes while its score does not rise, and fails when it
  does

### Requirement: Function length and parameter count are held by the same ratchet

Biome's `noExcessiveLinesPerFunction` and `useMaxParams` SHALL run in the gate with caps that, like the complexity ceiling, equal the tree's highest unsuppressed value and are lowered in the commit that lowers it. Their targets are 80 lines and 6 parameters. Test files are outside the length rule: a `describe` callback is a list of cases, and its length says nothing about a function's shape.

#### Scenario: a function gains a seventh parameter after the target is reached

- **WHEN** the parameter cap is at its target and a function is given a
  seventh parameter
- **THEN** the gate fails, and the parameters are gathered into an options
  object or the function is split

### Requirement: A change's own functions are held to 40 lines

A function a change writes SHALL be at most 40 lines, and one it edits SHALL be no longer than it was, checked over the change's files as its functions' complexity is. Test files are outside this rule, as they are outside the length cap.

#### Scenario: a commit writes a function of 60 lines

- **WHEN** a commit adds a non-test function of 60 lines, under the tree's length cap
- **THEN** the gate fails, naming the function, and the function is split
