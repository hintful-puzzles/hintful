## RENAMED Requirements

- FROM: `### Requirement: The site-level help documents the features this fork adds`
- TO: `### Requirement: The site-level help documents the features every puzzle shares`

## MODIFIED Requirements

### Requirement: The site-level help documents the features every puzzle shares

The help pages the app serves SHALL describe the features every puzzle
shares that a player can invoke from the app's own controls: at minimum the
explained hint, including its stepper and continuous modes, mistake checking,
the one-slot save the mistake check gates, and the controls that have no
keyboard equivalent a touch player can reach. A feature the app ships a control
for SHALL NOT be undiscoverable from the help.

#### Scenario: A player can find out what the Hint button does

- **WHEN** the help is searched for the hint feature
- **THEN** a section describes it, distinguishes it from a move-reveal, and
  covers both the step-at-a-time and the continuous modes

### Requirement: The help says why the hint differs, and when it refuses

The hint's description SHALL say what distinguishes it from a move-reveal: that it
explains why a move is forced rather than only revealing the move. It SHALL
state that a hint requested on a board that contradicts its own clues refuses
and surfaces the offending squares instead of deducing onward from a wrong
position.

#### Scenario: A refused hint is explained before the player meets one

- **WHEN** the help describes the hint
- **THEN** it states that a board contradicting its clues gets a refusal with
  the offending squares highlighted, rather than a deduction
- **AND** it distinguishes that refusal from the one that means deduction has
  run out, which the player otherwise cannot tell apart
