## ADDED Requirements

### Requirement: Numbered discs show their values

A planning game's discs drawn as `numbered` SHALL each show the layer's value on
the disc, at rest, picked up and dragged, in a color of its own: equal values SHALL share
one, and values a doubling apart SHALL differ. An empty square on such a board SHALL be
drawn as bare board with no ring, since nothing may land there, and the compiler
SHALL refuse one that also has a value off the board. The text format SHALL be the
values in columns, a dot for an empty square.

#### Scenario: A merge

- **WHEN** a 1 is dropped on the 1 beside it on a drawn `doubling` board
- **THEN** only those two squares are painted again, one a disc that reads 2 and the
  other bare board with no ring

### Requirement: The planner merges finds the ways to one number

For a game whose one move sums two equal neighbors on one's square and empties the
other for good, the planner `merges` SHALL find a line to one number, prove that there
is none, or say neither past its `budget` of positions. It SHALL try only the merges of
one of the smallest numbers at each position, by the compiled move, and SHALL throw
where that move does anything else.

#### Scenario: Against every merge in every order

- **WHEN** the planner is asked of every position that merges reach from small boards of
  the `doubling` fixture
- **THEN** it finds a line just where trying every merge in every order does, and none,
  one or several ways just where that does

### Requirement: Ways to one number differ in their merges alone

Where the planner `merges` counts the ways to finish a board, lines that make the same
merges in another order SHALL be one way, and so SHALL lines that differ only in which
of the last two numbers is dropped on the other.

#### Scenario: Two numbers left

- **WHEN** a board holds two equal numbers side by side and nothing else
- **THEN** it has one way to finish

### Requirement: A planned merge says why it ends on its square

The planner `merges` SHALL offer the merge of the smallest numbers whose reason takes
the fewest merges tried to see. It SHALL say whether one of the two numbers has no
other equal beside it; whether another merge of that number can still finish; and
where none can, the dead-end claim that ending on the other square breaks, the cells
it names.

#### Scenario: A wrong square that shows at sight

- **WHEN** the board is 1, 1, 2 over two empty squares and a 4, and the hint is asked
- **THEN** it drops the first 1 on the second, and names the claim `alone` and the two
  2s that the other way round would leave with no equal beside them

#### Scenario: A wrong square that shows later

- **WHEN** a step says the other square fails only after more merges
- **THEN** those merges, played from the other square, are legal, and the claim it names
  holds after the last of them and after none before

### Requirement: A start may be split from one number

A deal by `split` SHALL fill the board by halving one number again and again, each half
beside the other, so that every board can be merged back. It SHALL keep a board only
where no number is past `most`, the planner `merges` finds one way to finish it, and the
tier asked for is the first that allows both how many merges have to be looked ahead for
on the hint's own line (`ahead`) and the most merges shown to a dead end for one
(`deep`). A pasted board SHALL be graded alike.

#### Scenario: A dealt board

- **WHEN** a board of the `doubling` fixture is dealt at either tier
- **THEN** it is full, has one way to finish, and is solved at its tier and not below

### Requirement: A planning game says which tiers a size has

A planning game's menu SHALL offer each board of `play.boards` at the tiers `boardTiers`
gives it, or at every tier, and the compiler SHALL refuse a board that names a tier
itself. `play.bounds.tiers` SHALL refuse a tier at the sizes that have no board of it,
where the ID names the tier.

#### Scenario: A menu line

- **WHEN** a description of the tiers Easy and Normal offers 5x5 with `boardTiers` of
  Normal to Normal
- **THEN** the menu has 5x5 Normal and no 5x5 Easy

#### Scenario: A size with no board of a tier

- **WHEN** a full ID asks for `2x2dn` of the `doubling` fixture
- **THEN** it is refused with "No 2x2 puzzle is Normal."

### Requirement: A dead end that comes later is shown by one way to it

Where the other square breaks no claim at once, the planner `merges` SHALL give merges
that lead from it to a claim that holds: one way of those that take the longest to fail,
without any merge the dead end comes without.

#### Scenario: A way on that fails at once is passed over

- **WHEN** the board of the `doubling` fixture is 1, 2, 16 over 1, 2, 4 over 2, 2, 2
- **THEN** the way shown drops the middle 2 on the one below it, and not the 2 beside the
  corner on the 2 that the wrong merge makes there, which is cut off at once

### Requirement: Arrows on numbered discs are numbered in order

On a board of numbered discs, a step's arrows SHALL lie over the line between the two
squares, and SHALL be numbered in the order the merges come where there are several.

#### Scenario: Two merges

- **WHEN** a step outlines two merges
- **THEN** the first one's arrow reads 1 and the second's 2, and a single one has no number
