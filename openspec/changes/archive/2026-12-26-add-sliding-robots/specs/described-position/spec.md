## ADDED Requirements

### Requirement: An aim may pick one of several tokens

An `aim` MAY name a layer whose values from 1 are each a token on one cell (`among`). A
press on a token SHALL pick it, and Enter and Space SHALL pick the next value's, the
first after the last. What an arrow key or a press beside sends SHALL be the one
picked, the first to begin with, and it SHALL stay picked as it moves. A press on a
token dragged out SHALL send that one. An aim whose neighbor is among four (`adj4`)
SHALL be sent by a press the way its offset is longer.

#### Scenario: The picked token moves on

- **WHEN** on the `stopping` fixture the second mover is pressed, sent right, and the
  left arrow is pressed
- **THEN** the second mover goes left

#### Scenario: A press far along a row

- **WHEN** a square four to the right of the picked mover and one below it is pressed
- **THEN** the mover goes right

### Requirement: Movers are drawn among walls

A board MAY draw `movers`: a layer of values each on one cell, a disc of its own color
with that color's symbol; a layer of walls, 1 on the right of a square and 2 more below
it; and a goal, a square frame of the first mover's color round its symbol, whose
corners show when a mover stands on it. The one picked
SHALL be ringed, and one that is dragged SHALL show an arrow to the square it would
stop on. A move SHALL take the mover across each square on its way.

#### Scenario: A drag before it is let go

- **WHEN** a mover on the `stopping` fixture is dragged a square to its right
- **THEN** an arrow is drawn from it to the square it would stop on, and no move is made

### Requirement: An ID writes the spot of each value

An ID segment `spots` SHALL write the column and row of the cell of each value of a
layer from 1 to the most of its domain, and SHALL refuse a board where two are on one
cell or one is off the board.

#### Scenario: Two movers on one square

- **WHEN** a desc of the `stopping` fixture names one square for both movers
- **THEN** it is refused

### Requirement: Movers are dealt by how far off their goal is

A deal of `movers` SHALL pick a goal the first mover comes to rest on in as many slides
as a setting says and no fewer, which is the board's par. It SHALL keep only a goal the
first mover cannot reach with the others standing still, that is reached in the fewest
in one way but for the order of the slides, and on whose line no mover makes more than
`walk` slides to one purpose.

#### Scenario: A dealt board searched

- **WHEN** every position is listed from a board the `stopping` fixture deals
- **THEN** the nearest finished one is as many slides off as the params say

### Requirement: The planner brings says what each slide is for

The planner `brings` SHALL find a line of the fewest slides, prove a position lost where
its search ends without one, and settle nothing past its `budget`. It SHALL play each
slide as the compiled move and throw where one does not stop where planned. Of a slide
it SHALL say what its mover's slides are for: to end on the goal, to stand where a later
slide stops, or to leave a later slide's way; and whether another slide comes before
they end, or before the one they are for.

#### Scenario: A slide that stops another

- **WHEN** one mover slides to the end of a row, and the marked one's next slide stops
  against it
- **THEN** the first is told as a stop, with the square the marked one then rests on
