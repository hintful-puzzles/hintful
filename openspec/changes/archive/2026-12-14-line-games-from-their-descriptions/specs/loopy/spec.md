## MODIFIED Requirements

### Requirement: Params: Loopy offers every tiling the geometry module provides

Loopy SHALL support every grid type the geometry module provides, each a choice of its `type` setting.

#### Scenario: Every grid type produces a playable board

- **WHEN** a new game is generated for any grid type at a legal size and any
  difficulty
- **THEN** a board is produced whose clues admit exactly one solution at that
  difficulty

### Requirement: Params: Loopy's grid ordering is the wire format

Loopy SHALL keep its own grid ordering, the order of its `type` setting's choices, which is distinct from the geometry module's ordering; each choice SHALL name its grid type. A choice's index in that ordering is frozen into saved game IDs: a new entry SHALL be
appended at the end, and entries SHALL NOT be reordered or inserted.

#### Scenario: A game ID round-trips through Loopy's own grid ordering

- **WHEN** a game ID naming a grid type is encoded and decoded
- **THEN** the same grid type is selected, by Loopy's ordering rather than the
  geometry module's

### Requirement: Params: Loopy enforces each tiling's minimum size

Each tiling's minimum size (of the shorter side, and for some of the longer) SHALL be stated on its `type` choice and enforced by Loopy, not by the geometry layer, which refuses no size. Loopy SHALL also refuse a Penrose
(kite/dart) board narrower than 4, at any height, since every patch drawn at
that width is degenerate and no redraw recovers it.

#### Scenario: A Cairo board needs one side of four

- **WHEN** Cairo params of 3 by 3 and of 3 by 4 are validated
- **THEN** the first is refused, since neither side reaches the tiling's minimum for its longer side, and the second is accepted

#### Scenario: A narrow kite/dart board is refused by its width alone

- **WHEN** Penrose (kite/dart) params of 3 by 8 and of 4 by 3 are validated
- **THEN** the first is refused with "Penrose (kite/dart): width must be at least 4." and the second is accepted

### Requirement: Params: Each row of LOOPY_GRIDS states whether its tiling turns

Each `type` choice SHALL state whether its tiling `turns`, and exactly those SHALL be turned to fit a wide area. A tiling turns when a patch `h`
wide and `w` tall is the same tiling on its side: the square-lattice ones
(Squares, Snub-Square, Cairo, Octagonal, Compass-Dodecagonal) and the aperiodic
tilings whose patch fills its box alike both ways (both Penroses, Spectres). A
triangle or hexagon lattice turned is another tiling and a Hats patch is not
the same shape turned: those SHALL NOT turn.

#### Scenario: A hexagonal tiling is dealt as chosen

- **WHEN** a Honeycomb board is dealt to fit a wide area
- **THEN** it is dealt at the size chosen, because Honeycomb does not turn

### Requirement: Params: A Loopy params string may leave out its height, its tiling and its tier

Loopy's params are a size, a tiling and a tier, the tiling written as its `type` choice's index. Reading them SHALL take a lone size as both sides, and SHALL
keep Squares where `t` is absent and Easy where `d` is absent.

#### Scenario: A part left out keeps its default

- **WHEN** `7x7t0dh` is given with its `t0` removed, as `7x7dh`, or `7` is
  given alone
- **THEN** the first decodes to Squares at Hard and encodes in full as
  `7x7t0dh`, and the second to 7 by 7 Squares at Easy, `7x7t0de`

### Requirement: Controls: Loopy's keyboard coverage is proven over every preset

Coverage SHALL be proven mechanically over every tiling, in two halves. The
walk alone SHALL reach every edge of every tiling except Penrose kite/dart,
whose degree-5 dots leave a small residue that no tie-break reaches. Walk plus
aim SHALL reach every edge of that one, with the residue pinned so that it
cannot grow.

#### Scenario: Every edge is walkable, or aimable where the walk cannot reach

- **WHEN** the walk rule is applied from every dot of a patch of every tiling
- **THEN** every edge of every tiling except Penrose kite/dart is the edge some
  arrow walks from one of its endpoints, every dot is reachable by walking
  from the cursor's start, and no walk moves against its arrow
- **AND** on Penrose kite/dart the unwalkable edges number no more than nine and each is aimable from an endpoint, with `degree` aim
  presses of one arrow visiting each incident edge exactly once

## REMOVED Requirements

### Requirement: Controls: Loopy's cursor is held under ui.cursor in its own shape

**Reason**: the cursor of a board on a tiling is the engine's dot cursor,
which the engine holds and tests for every such board.

**Migration**: none. The keys do as before.

### Requirement: Solver: The dline index is the same from the dot and from the face

**Reason**: there is no dline index. A corner is an angle of the space the
ladder and the drawing both read (`described-fill-game`).

**Migration**: none. Saved notes are dropped with the rest of an old save.
