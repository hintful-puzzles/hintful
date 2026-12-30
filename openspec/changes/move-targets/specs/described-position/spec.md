## ADDED Requirements

### Requirement: A planner says how good a move target its line gives

A planner SHALL say whether the line it finishes a dealt board by is a
shortest one, or is close to one, or SHALL work the target out by a search of
its own. A par SHALL be the same for the same board on every device. A planner
SHALL give none only where the player is told how many pieces are left and each
takes one move. A board
shuffled by a number of moves its params state SHALL have for target the lesser
of that number and the planner's line. No description SHALL state a target.

#### Scenario: A planner of a proved line and one of a good line

- **WHEN** the targets of a dealt `stopping` board and a dealt `pouring` board
  are asked
- **THEN** the first is proved and is the slides its deal asked for, and the
  second is the length of its planner's own line, not proved

#### Scenario: A board as its own line finishes it

- **WHEN** a dealt board of any game with a target is finished by Solve's line,
  or by its hint where Solve has none
- **THEN** that takes as many moves as a `min` says, and no fewer than a `par`

#### Scenario: A board too large to search

- **WHEN** the target of a 6×7 Twiddle board turned by 4×4 blocks is asked
- **THEN** it is a par of about what the count of its arrangements takes

### Requirement: A start dealt at random has any of its values

A deal of `random` SHALL give each cell of a layer the ID writes as free values
a value of its domain at random, and deal again while the board is finished.

#### Scenario: The fixture's deal

- **WHEN** a `pouring` board is dealt
- **THEN** its tints are of its shades, and it is not finished

### Requirement: What an older ID or save held is read and dropped

A planning game's `id` MAY end with an `unusedNumber`, a number older IDs end
with after its mark, which SHALL be read where it is there, change nothing and
never be written. Layers named in `unusedLayers` SHALL be read from a save and
dropped, and the compiler SHALL refuse one the position has. A save whose log
leads to the saved board with another count of moves SHALL keep its log.

#### Scenario: A board with its old number

- **WHEN** `3x2:me5,3` and `3x2:me5` are opened on the `hauling` fixture
- **THEN** both are one board, written `3x2:me5`

#### Scenario: A Sokoban save that counted its walks

- **WHEN** a save made while walks were counted is opened
- **THEN** its history is there to undo, and its count is of the pushes

### Requirement: A move may count for nothing, and the rest are named

Where a move of `play.weighs` weighs 0, `play.counted` SHALL name the moves
that count, one and several, and the status bar and the solved message SHALL
call them so. The compiler SHALL refuse either without the other.

#### Scenario: Sokoban's pushes

- **WHEN** a barrel is pushed after a walk
- **THEN** the status bar begins `Pushes: 1`

## MODIFIED Requirements

### Requirement: Movers are dealt by how far off their goal is

A deal of `movers` SHALL pick a goal the first mover comes to rest on in as many slides
as a setting says and no fewer. It SHALL keep only a goal the
first mover cannot reach with the others standing still, that is reached in the fewest
in one way but for the order of the slides, and on whose line no mover makes more than
`walk` slides to one purpose.

#### Scenario: A dealt board searched

- **WHEN** every position is listed from a board the `stopping` fixture deals
- **THEN** the nearest finished one is as many slides off as the params say

## REMOVED Requirements

### Requirement: A limit the desc writes is said beside the moves

**Reason**: No game is lost on its moves; the engine's target is said there.

**Migration**: See "A planner says how good a move target its line gives".

### Requirement: A start dealt at random may carry its planner's limit

**Reason**: No game has a limit of moves.

**Migration**: See "A start dealt at random has any of its values".
