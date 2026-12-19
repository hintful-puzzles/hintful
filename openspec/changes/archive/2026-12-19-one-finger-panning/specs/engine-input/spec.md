## MODIFIED Requirements

### Requirement: One finger is the game's and two moving fingers are the view's

A one-finger touch, a long press and a two-finger tap SHALL be the game's, except that on a
zoomed board a drag past the threshold whose every release would leave the board drawn as a
tap or no press would SHALL pan, its press canceled. Two fingers that move SHALL zoom and pan
the board together. A second finger that moves past the drag threshold SHALL cancel the stroke
in progress, whether or not its press has reached the game, and neither finger SHALL be the
game's again until both are up.

#### Scenario: A pinch interrupts a stroke

- **WHEN** a second finger lands and moves while the first is drawing a stroke
- **THEN** the game is left as it was before the stroke, and the board zooms

#### Scenario: One finger is left after a pinch

- **WHEN** one finger of a pinch is lifted and the other moves
- **THEN** the game is sent nothing

#### Scenario: One finger pans where a drag means nothing

- **WHEN** the player drags one finger from the water of a zoomed Bridges board, or from an
  island toward no island in view
- **THEN** the board pans with the finger, and no bridge is drawn

#### Scenario: One finger plays where a drag means something

- **WHEN** the player drags one finger from an island of a zoomed Bridges board to another, or
  from one Thrums thread onto another
- **THEN** the bridge is drawn, or the wait is marked, and the board does not pan

#### Scenario: A fitted board

- **WHEN** the board is fitted and the player drags one finger
- **THEN** the drag is the game's, as before
