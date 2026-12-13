## MODIFIED Requirements

### Requirement: Rules: Slant ships findMistakes

The mistake check SHALL flag every square whose placed diagonal differs from
the board's one solution. A blank square SHALL never be a mistake. A mistaken
square SHALL be marked in the error color.

#### Scenario: A wrong diagonal blocks Check & Save

- **WHEN** a square holds the diagonal opposite to the unique solution and the
  player asks to check the board
- **THEN** exactly that square is reported and rendered red

#### Scenario: Blank squares are not mistakes

- **WHEN** the board is partially filled with only correct diagonals
- **THEN** no mistake is reported

### Requirement: Rules: Slant notes mode marks squares that slant alike

The game SHALL offer a same-slant mark between any two squares that share a
side, set or cleared by an absolute `tie` move so that replaying one is
harmless.

#### Scenario: A move log of diagonals alone replays without marks

- **WHEN** a move log holding only diagonals is replayed
- **THEN** it produces the same board, with no marks

### Requirement: Params: A Slant string with no difficulty letter reads as Easy

Slant's params SHALL be a size, each side from 2, and a difficulty, Easy or
Normal, encoded `WxH` with a `d` letter. Normal SHALL keep the letter `h`. A
string with no `d` segment SHALL read as Easy. The menu SHALL offer 5x5, 8x8
and 10x12 at both difficulties, 8x8 Easy the default.

#### Scenario: The short form of a Normal preset

- **WHEN** `5x5`, the short form of the preset `5x5dh`, is decoded
- **THEN** the params are 5 by 5 at Easy, the board `5x5de` names

### Requirement: Description: A Slant clue above 4 is refused

A description holding a number higher than the squares that meet at its point
(4 inside the grid, 2 on the rim, 1 at a corner) SHALL be refused as a number
out of range, and not as an unknown character.

#### Scenario: A 5 where a 0 was

- **WHEN** `1a0a11a22a3b22b1a1g330a1b1a` is loaded on a `5x5de` board with
  its first `0` written `5`
- **THEN** it is refused as holding a number out of range for its board

### Requirement: Solver: Slant's solver is the ladder its description states

The solver, the generator and the hint SHALL run the ladder
`slant.description.yaml` states, compiled, by difficulty, Normal adding to
Easy. A board the ladder fills SHALL be judged by the answer check its rules
compile to.

#### Scenario: Solve recovers from a wrong mid-game state

- **WHEN** the player asks to solve a board holding wrong diagonals
- **THEN** the board is left holding the unique solution

### Requirement: Hint: Each Slant technique is narrated by its own reason

A step that counts a number's lines SHALL outline the number and say why its
count forces the slants, deciding every square it forces in one step. A
loop-avoidance step SHALL say that the ruled-out slant would close a loop, and
a dead-end step that it would seal one; each SHALL outline the squares
involved, since a point with no number draws no mark.

#### Scenario: A clue-counting firing is explained and grouped

- **WHEN** the plan reaches a number whose remaining lines equal its remaining
  empty squares
- **THEN** one step rings all of them, outlines the number and concludes with a
  necessity modal

### Requirement: Hint: A mark the board lacks is placed by a step of its own

Every mark a firing cites that the board does not show SHALL be placed by an
earlier step of its own, narrated by why the two squares slant alike: a clue
with one line left for exactly those two squares, or a pair on a straight line
of 2s (none, between two numbers) capped beyond each end by the same kind of
limit: a 1 or a diagonal meeting the last 2, or a 3 or a diagonal missing
it. No mark SHALL be placed that no firing uses.

#### Scenario: An equivalence rests on a mark the plan placed

- **WHEN** the plan forces a square because it slants the same as a placed one
  and the board lacks a mark the step cites
- **THEN** that mark was placed by an earlier step saying why its two squares
  slant alike

### Requirement: Hint: A Slant hint step is completed only by exactly its move

A step SHALL be completed once every square or mark it names holds what it
asks. A move making part of that SHALL leave the rest to be made, and any
other change SHALL drop the plan.

#### Scenario: The other diagonal in the hinted square

- **WHEN** a step asks for `\` in a square and the player draws `/` there
- **THEN** the step is not completed and the plan is dropped

### Requirement: Look: A clue is drawn on a lifted disc

A clue SHALL be drawn on a disc of the lifted surface of a given, with a ring
and its number in ink. A clue on the outer border of the point grid SHALL be
drawn whole, on the canvas.

#### Scenario: A clue is lifted

- **WHEN** a board with a clue is drawn
- **THEN** the clue's disc is the lifted surface

#### Scenario: Border clue circles draw

- **WHEN** a clue sits on the outer border of the point grid
- **THEN** its circle and number are drawn whole

### Requirement: Look: Slant draws its squares on the collection's quiet surface

`redraw` SHALL draw every square of the grid on the collection's cell surface,
slashed or not, with the surface's thin grid line between squares: the slash is
the content, and a filled square takes no tint of its own. The cursor square
SHALL take the cursor highlight, the whole square in notes mode too. The margin
round the grid, where the outer clues lie, SHALL stay the board's tone.

#### Scenario: A slashed square keeps the surface

- **WHEN** a board holds a slashed square and an empty one
- **THEN** both are drawn on the same cell surface
- **AND** the slashed one holds its diagonal in ink

## REMOVED Requirements

### Requirement: Generation: The Normal solver rules out v-shapes

**Reason**: a v-shape ruled out is nothing a player can mark, and the ladder
now ties a pair whole, by one technique with its own sentence.

**Migration**: "Generation: The Normal solver ties a capped line of 2s"; the
ladder finishes the same boards.

## ADDED Requirements

### Requirement: Generation: The Normal solver ties a capped line of 2s

At Normal the solver SHALL mark as slanting alike a pair of squares side by
side on a straight line of 2s (none, between two numbers) capped beyond each
end by the same kind of limit: a 1 or a diagonal meeting the last 2, or a 3 or
a diagonal missing it.

#### Scenario: A 1 at each end joins the pair

- **WHEN** two side-by-side squares have a 1 at each end of their shared side,
  both ends inside the grid
- **THEN** the two are marked as slanting alike
