## ADDED Requirements

### Requirement: A position game whose places are not a grid is played from its description

Where a planning game's description names places that no rule reads as a
rectangle, the board SHALL draw, deal, play and hint it from the description
alone, and a move SHALL be the description's own. Task 1.1 of the change
refines this with the gap lists.

#### Scenario: A list board's params name no width or height

- **WHEN** a description's cells are a size and not a grid, and it states
  `play`
- **THEN** the params write that size only where a setting gives it, a board
  of a fixed length is named by its settings alone, and the board is never
  turned on its side

#### Scenario: A list board laid out as a solid's tiling

- **WHEN** a description's cells are the tiles of a tiling a choice of
  regular solids names, its two sides sizes of its own
- **THEN** the board is a grid of squares under the cube and a patch of
  triangles under the other three, its tiles in upstream's order and as
  many as the sides make; the params write the choice's code then the
  sides (`c4x4`, a bare `4x4` the cube's), and a menu's board is named by
  its solid, with its sides where they are not that solid's menu board's;
  a grid of squares narrower than 2, a patch of triangles with no side and
  more tiles than the cells' size allows are refused; and a grid of squares
  is turned on its side, a patch of triangles never

#### Scenario: A solid's rolls and its board dealt from the solid

- **WHEN** such a description has faces and states `deal.rolls`, and
  sprinkles a layer spread over the classes of tile
- **THEN** the faces are as many as the solid's, the roll tables are read
  off its geometry for every board, loaded or dealt, and are written in no
  ID; each class of tile the solid's faces rest on gets its share of each
  count, and the token a cell left 0; a board with a class short of its
  share, or no cell left over, is refused as too small to place what the
  description names, which the Custom form says; and the ID writes the painted tiles in capital hex,
  the token's tile as its index and the faces as nothing, as upstream
  cube.c does, so every ID it writes loads as the same board

#### Scenario: A token is aimed across a side of its tile

- **WHEN** such a description's move is aimed, toward a side numbered 0 to
  3 as its roll tables read them
- **THEN** an arrow key or a number-pad digit makes the move across the
  side that lies that way, a triangle's diagonal the side it leans toward
  and a square's none; a press anywhere but the exact center of the token's
  tile makes the move across the side whose sector, parted by the rays to
  the tile's corners, it falls in; a side with no tile beyond makes none;
  and a hint's gesture is a click on the center of the tile beyond the side

#### Scenario: A hint gathers a tiling's paint onto the solid

- **WHEN** a description's planner is `gathers`, naming the one move, an
  aim that rolls the solid drawn on a tiling
- **THEN** the hint shows a plan of rolls that gathers every painted tile
  onto the solid, in legs that each end by picking a tile up, each roll
  ringing the tile it lands on and outlining the leg's painted tile; every
  roll it offers lowers one number, so a hint asked again never leads the
  solid in circles and following it finishes the board; Solve plays the plan where it
  reaches the finish; and the hint throws where the compiled roll and the
  planner's own differ on the board

#### Scenario: A move on places without a grid is made

- **WHEN** the player picks the places and the move a legal move binds
- **THEN** that move is made and the board shows its result

#### Scenario: A list board's numbers are drawn as cards

- **WHEN** a description draws a list board's layer as `cards`, with a
  target and carried layers beneath
- **THEN** each place is a card in its row showing its number and, where its
  carried layers are not all 0, the line they write beneath it; the target
  is shown above; and a move that empties one place and changes another
  shows the emptied card sliding onto the other

#### Scenario: Two places and a button pick a move

- **WHEN** a description's moves bind the same two places and its gesture
  is a `pick` with a button for each move
- **THEN** a place picked, a button chosen and the other place picked make
  that button's legal move on the two, in whichever order the places were
  picked; a button's key chooses it, picking the place at the cursor first;
  and while a button is chosen, the places no move of it joins with the
  picked one are dimmed

#### Scenario: A hint folds two places into one on a shortest line

- **WHEN** a description's planner is `folds`, naming a pick whose buttons
  are every move, each folding two places' values into one, and `finish`
  asks for a value on some place
- **THEN** the hint makes the first fold of a shortest line whose two values
  are on the board, the one on the biggest value, ringing the two places and
  the move's button, and says how many moves are left and how many folds
  start a line as short; Solve plays the whole line; and a board whose
  values can no longer make the value is proved to have no solution

#### Scenario: Numbers dealt as cards, with a target the planner measures

- **WHEN** a description deals a list board's layer as `cards` from decks,
  and aims a size the ID writes at a value `folds` makes in a count for each
  of its `tiers`
- **THEN** each deck gives its setting's count of cards drawn without
  replacement and the rest deck the places left; the size is a value in its
  range that the cards make in exactly the tier's count, and the hint's walk
  takes that many moves; a board is solved at its tier and not below it; and
  a full ID writes the tier as `d` and its letter, a brief one leaving it
  out; the Custom form says each tier's count

#### Scenario: Cards of every integer, read from an ID within the decks

- **WHEN** the dealt layer's domain is `integers` and the ID writes it as
  values
- **THEN** every value it holds, a product past 32 bits included, is held
  exactly, and an ID's value outside the least and most card is refused

#### Scenario: A lost board refused in the description's words

- **WHEN** the planner proves nothing finishes from the board and the
  description's `hint.lost` gives words
- **THEN** the hint refuses with those words and "Undo."
