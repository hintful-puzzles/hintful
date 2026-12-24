# sheepfold Specification

## Purpose
Sheepfold, listed as Loopy's ruleset Animals: one closed fence with every sheep
inside it and every wolf outside. This spec holds the rules, the tilings, the
description format, the tiers, the player's marks on cells, what the hint says and
how the animals look.

## Requirements

### Requirement: Rules: Sheepfold is one closed fence with the sheep inside and the wolves outside

Each edge of the tiling SHALL be a line, ruled out or undecided. The lines are to
form one closed loop that neither branches nor crosses itself, with every sheep
inside it and every wolf outside. A number SHALL be how many of its own cell's
edges are lines, and SHALL say nothing of which side its cell is on. A cell
holds a number, an animal or neither.

#### Scenario: A cell with no line round it

- **WHEN** a sheep's four neighbors in a square board are all inside the fence
- **THEN** the sheep is inside with no line round its cell

### Requirement: Rules: Sheepfold is solved by its lines alone

`status` SHALL report `"solved"` exactly when every line lies on one closed loop
and every clue holds. An edge that is no line MAY be ruled out or undecided, and
no mark on a cell counts. The lines SHALL NOT be compared with the board's
answer.

#### Scenario: No cell marked

- **WHEN** the player draws the whole fence and marks no cell
- **THEN** the board is solved

### Requirement: Rules: Sheepfold checks lines and cells against its answer

`findMistakes` SHALL report every line the fence does not use, every edge ruled
out that it does, and every cell marked on the wrong side. An animal SHALL be
drawn in the error color once the lines decide that its cell is on the other
side, which a closed loop always does.

#### Scenario: A wolf shut in

- **WHEN** a loop is closed round a wolf
- **THEN** the wolf is drawn in the error color, with no check requested

### Requirement: Params: Sheepfold's params are a size, a tiling and a tier

The params string SHALL be the width and height, `t` and the tiling's index in
the `type` choices, then the tier. A lone size SHALL be both sides, an absent
`t` Squares and an absent tier Easy. An index is frozen into shared IDs, so a
tiling SHALL only ever be added at the end.

#### Scenario: A size alone

- **WHEN** `7` is read
- **THEN** it is 7 by 7 Squares at Easy, written in full as `7x7t0de`

### Requirement: Description: A Sheepfold ID writes a number or an animal a cell

The description SHALL hold one entry a cell in the tiling's order: a digit for a
number, `S` for a sheep, `W` for a wolf, and a letter `a` to `z` for a run of 1
to 26 cells with neither. One with too few or too many cells SHALL be refused.

#### Scenario: Two animals side by side

- **WHEN** `S1aWaSS2a` is read on 3 by 3 Squares
- **THEN** cells 5 and 6, counted from 0, hold sheep and cell 3 a wolf

### Requirement: Generation: Sheepfold's tiers are the sides, the counts and the gaps

**Easy** SHALL carry a side across an edge and settle an edge between known
sides, with the loop's own rules at a dot and a number. **Normal** SHALL add the
number whose lines fit one side of the fence only. **Tricky** SHALL add the one
cell through which inside cells can meet the rest of the inside, or outside
cells reach the edge of the board. Every board dealt SHALL have one answer and
need its tier.

#### Scenario: A Tricky board under Normal

- **WHEN** a board dealt at Tricky is solved with the Normal techniques
- **THEN** they do not finish it

### Requirement: Solver: Sheepfold's answer is its ladder's

Solve SHALL fill in the answer the ladder reaches from the clues alone at the top
tier, rule out every other edge and remove every mark on a cell. A board the
ladder does not finish SHALL be refused as it is opened.

#### Scenario: Solve on a marked board

- **WHEN** Solve is used on a board with cells marked
- **THEN** the board is solved and no cell is marked

### Requirement: Controls: A Sheepfold cell is marked by its middle

The buttons, drags and keys SHALL be those the fill engine derives from the
description (`described-fill-game`, "A born board on a tiling lets the player
mark its faces"): left for inside and right for outside, and `S` and `W`, the
animals' initials. An animal's cell SHALL take no mark.

#### Scenario: A press between a cell's middle and its edge

- **WHEN** the player presses just inside a cell's edge
- **THEN** the edge is drawn, and the cell is not marked

### Requirement: Preferences: Sheepfold's are the tiling's two

The preferences SHALL be `draw-faint-lines`, whether ruled-out edges are drawn,
and `auto-rule-out`, whether drawing a line rules out the edges that counting
then settles, each on by default.

#### Scenario: The aid turned off

- **WHEN** `auto-rule-out` is off and a dot takes its second line
- **THEN** no edge is ruled out for the player

### Requirement: Hint: A step names a cell's side by what shows it

A step that reads a cell's side SHALL rest on an animal or on a mark the player
can make, and SHALL outline that cell. A cell whose side is found SHALL be a step
that marks it, before any step that rests on it. No step SHALL ask for a mark on
an animal's cell.

#### Scenario: Two sheep side by side

- **WHEN** the edge between two sheep is undecided
- **THEN** the hint rules it out, outlining both cells, and asks for no mark first

### Requirement: Hint: A gap is shown by the cells it lets through

The Tricky steps SHALL outline every cell of the group that has one cell left to
go through, ring that cell, and say whether the group is to meet the rest of the
inside or to reach the edge of the board.

#### Scenario: Wolves shut in but for one cell

- **WHEN** known outside cells touch no edge of the board and one undecided cell
  is all that no line parts from them
- **THEN** the step rings that cell and says it must be outside too

### Requirement: Status bar: Sheepfold counts the clues left

The status line SHALL be the fill engine's count of clues not yet met, the
animals among them.

#### Scenario: An animal settled

- **WHEN** every edge round a sheep's cell is settled and it is inside
- **THEN** the count is one fewer

### Requirement: Look: The two sides differ by more than color

A cell inside SHALL be washed to its edges and one outside washed short of them,
so the two are told apart without their color. An animal's cell SHALL wear its
side from the start.

#### Scenario: A new board

- **WHEN** a board is dealt
- **THEN** each sheep's cell is washed as inside and each wolf's as outside
