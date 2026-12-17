## MODIFIED Requirements

### Requirement: A hint step is played by the pointer gesture that makes it

Every written hint SHALL be played in exactly one of two ways, stated as the two arms of a union in its type: a gesture `(state, ui, ds, move, step)`, the taps, drags and on-screen keys by which a pointer alone makes a step's move, or targets `(state, move, step)` with the verbs the engine clicks them through. A gesture may ask the hint's `keepTrack` about the step on display. A key in it SHALL be one the game's on-screen keypad offers, or the mark-all control.

#### Scenario: A hint that names neither, or both

- **WHEN** a builder writes a hint with both a gesture and targets, or
  neither, or targets without their verbs
- **THEN** it does not type-check

#### Scenario: A step the pointer cannot make fails the walk

- **WHEN** a hinted game's plan contains a step whose move no tap, drag or
  on-screen key makes
- **THEN** its gesture either makes some other move, which `hint.keepTrack`
  calls off, or makes none, and the gesture walk fails for that game
