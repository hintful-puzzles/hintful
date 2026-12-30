## MODIFIED Requirements

### Requirement: Status bar: Slide's status bar counts moves beside the minimum

`statusbarText` SHALL read `Moves: {n}`, the displayed move count, followed
by ` (min {m})`, the fewest moves the engine finds for the board as dealt. The
number older descriptions end with SHALL be read, change nothing and never be
written.

#### Scenario: A dealt board before its first move

- **WHEN** the board `w7md1a2w2d5d1a2w2a4w2d6ad6efewd6d6aefew6,4,4,25` has
  just been loaded
- **THEN** the status bar reads "Moves: 0 (min 25)"
- **AND** the same description without its final `,25` reads the same
