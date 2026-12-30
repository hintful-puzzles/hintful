# dominosa Specification

## Purpose
Dominosa, the puzzle of tiling a grid of numbers with dominoes so that every
pairing, doubles included, appears exactly once: its rules, its params and
description encodings, its controls, what each tier's solver may use, its
explained deductive hint, its domino reference with a spotlight on where a
pair can go, and the decisions about how its board is drawn.

## Requirements

### Requirement: Rules: Dominosa tiles a grid of numbers with one of every domino

The puzzle SHALL be to partition a grid of numbers, each `0…n`, into 2×1
dominoes so that the placed dominoes are exactly the `(n+1)(n+2)/2` distinct
number-pairs `0-0 … n-n`, one of each, with every domino's two numbers
matching the underlying clues. The grid SHALL be `n+2` wide and `n+1` tall,
turned to `n+1` wide and `n+2` tall by the params' `t`.

#### Scenario: A board that is not tall is the wide one

- **WHEN** a board is built for `6`
- **THEN** it is 8 squares wide and 7 tall

### Requirement: Rules: Dominosa detects completion

The game SHALL mark the board completed when the placed dominoes cover every
square as the full set of `DCOUNT(n)` distinct number-pairs with no repeated
value.

#### Scenario: The last domino of the set completes the board

- **WHEN** every other domino of the set is in place and the player places
  the one still missing
- **THEN** the board is completed

### Requirement: Rules: Dominosa flags a domino the unique solution lacks

The mistake check SHALL flag every domino the board's one solution does not
contain, and every cross on a spot where the solution has a domino. An open
spot SHALL never be flagged.

#### Scenario: A wrong placement is flagged

- **WHEN** the player places a domino that the unique solution does not contain
- **THEN** it is flagged

#### Scenario: A wrong cross is flagged

- **WHEN** the player crosses a spot the solution puts a domino on
- **THEN** it is flagged

### Requirement: Params: Dominosa params are the highest number, a tier and the tall flag

Params SHALL be `n` (maximum face number, default 6), `diff` (Easy / Normal /
Tricky / `Unreasonable`) and `tall`, encoded `"{n}"`, then `"t"` when `tall`,
with a full-form `"d{t|b|h|e}"` difficulty suffix. An encoding without the
`"t"` SHALL decode as the wide board, so that an id with no `"t"` in it names
the board its desc was laid out for.

#### Scenario: Params round-trip

- **WHEN** params `{ n: 6, diff: DIFF_TRICKY, tall: false }` are encoded in
  full
- **THEN** the result is `"6dh"` and decoding it round-trips the params

#### Scenario: An id without the tall flag loads as the wide board

- **WHEN** a params string without a `t`, such as `"6db"`, is decoded
- **THEN** `tall` is false and the board is `n+2` wide and `n+1` tall
- **AND** encoding the result in full gives back `"6db"`

#### Scenario: The default board is dealt tall

- **WHEN** the default params are encoded in full
- **THEN** the result is `"6tdb"` and the board is 7 wide and 8 tall

### Requirement: Params: The fourth Dominosa tier is named Unreasonable and keeps its character

The fourth tier SHALL be named `Unreasonable`, because its boards are dealt by
a search that tries a domino where deduction stops, and its difficulty
character SHALL be `"e"`.

#### Scenario: The fourth tier keeps its difficulty character

- **WHEN** params at the fourth tier are encoded in full
- **THEN** the suffix is `"de"`, so a game ID that says `"de"` names the same
  board whatever the tier is called

### Requirement: Params: An id asking for an unchecked board names no tier

The difficulty suffix `"da"` and the bare `"a"` that upstream writes, which ask
for a board not checked for a unique solution, SHALL name no tier, so the
default tier stands.

#### Scenario: An ambiguous-board id decodes to the default tier

- **WHEN** `"6da"` is decoded
- **THEN** `diff` is the default tier, Normal, and the params are valid

### Requirement: Params: Dominosa refuses params outside its bounds

The highest number's `bounds` SHALL stop at the largest `n` whose grid, `n+1`
by `n+2`, is within the engine's `MAX_BOARD_AREA`. `validateParams` SHALL
refuse in full form a tier above Easy at `n = 1` and a tier above Normal at
`n = 2`, which no board of that size reaches.

#### Scenario: The largest set

- **WHEN** params with `n = 98` and with `n = 99` are checked
- **THEN** the first is admitted, its grid 9900 squares, and the second is
  refused with "Maximum number on dominoes must be at most 98."

#### Scenario: A tier the smallest set cannot reach is refused

- **WHEN** params with `n = 1` at Normal are checked in full form
- **THEN** `validateParams` returns a non-null error string

### Requirement: Description: Dominosa descriptions carry the clue grid

The desc SHALL be a row-major string of the `w·h` clue numbers, each rendered as
a single digit or, for a number ≥ 10, as `[NN]` in decimal. `newState`
SHALL refuse a desc that is too short or too long, a number out of the range
`0…n`, a missing `]`, and a clue grid in which any number `0…n` does not occur
exactly `n+2` times.

#### Scenario: A description round-trips

- **WHEN** a generated desc is parsed by `newState` and its numbers re-encoded
- **THEN** the re-encoded desc equals the original

#### Scenario: A malformed description is rejected

- **WHEN** a desc whose number balance is wrong is opened
- **THEN** it is refused

### Requirement: Description: A Dominosa description brackets only a number of 10 or more

`newState` SHALL refuse a bracketed number below 10, as it refuses one above
`n`, and SHALL refuse any character that is neither a digit nor a bracket
where a number is due: `newDesc` writes a number under 10 as its one digit
and nothing else.

#### Scenario: A small number in brackets

- **WHEN** `[0]0012113233302132120`, the first preset's board
  `00012113233302132120` with its first number put in brackets, is read for
  `3t`
- **THEN** it is refused as holding a number out of range

### Requirement: Generation: Each Dominosa tier adds its deductions to the tier below

Easy SHALL perform the domino-single-placement and square-single-placement
deductions. Normal SHALL additionally perform square-single-domino,
domino-must-overlap, the two local-duplicate deductions, and the parity
deduction. Tricky SHALL additionally perform set analysis without doubles.
`Unreasonable` SHALL additionally perform set analysis with doubles.

#### Scenario: A cap leaves out the deductions above it

- **WHEN** a board that needs set analysis is solved with the solver capped at
  Normal
- **THEN** the verdict is ambiguous (2)

### Requirement: Generation: A Dominosa board is dealt at the tier that alone finishes it

A board of a tier below Unreasonable SHALL be one the ladder finishes at that
tier and not below it. An `Unreasonable` board SHALL be one the ladder at
Tricky stops on and the search finds one answer for.

#### Scenario: A dealt board is graded at its tier

- **WHEN** a board dealt at a tier is graded
- **THEN** it is graded at that tier and not below it, an Unreasonable board by
  the search

### Requirement: Solver: What the parity and forcing-chain deductions conclude

The solver SHALL run the ladder Dominosa's description states, compiled, each
technique checked sound. The parity deduction SHALL rule out a domino whose
placement would split the unfilled area into two odd-sized regions. Beneath
the ladder, a search SHALL assume a domino on each spot left round the square
with the fewest, and count a board's answers to two; its budget SHALL be
2,000 positions, and SHALL NOT be lowered: a board already dealt, which a
saved game holds, loads only within it.

#### Scenario: A placement that splits the board oddly is ruled out

- **WHEN** a domino on a spot would leave an odd number of unfilled squares on
  each side of it
- **THEN** the parity deduction rules a domino out of that spot

#### Scenario: A board with several answers is told from one with none found

- **WHEN** the board upstream dealt at Ambiguous for the seed `dominosa-a6` is
  loaded at any tier
- **THEN** it is refused as having more than one solution

### Requirement: Controls: Dominosa input places dominoes and barrier edges

The primary button on a spot between two squares SHALL place or remove a
domino there, and the secondary button SHALL draw or remove a cross, the mark
that says no domino goes there. Placing a domino SHALL empty every other spot
at its two squares, and no cross SHALL be drawn at a square a domino covers.
A cross SHALL never affect the win condition.

#### Scenario: Placing a domino erases an overlapping one

- **WHEN** a domino is placed on a square already covered by another domino
- **THEN** the previously overlapping domino is removed and the new one placed

#### Scenario: A barrier edge cannot be drawn next to a domino

- **WHEN** the player right-clicks a spot one of whose squares is part of a
  placed domino
- **THEN** nothing is drawn

### Requirement: Hint: Dominosa's hint is seeded from the placed dominoes

The hint SHALL reason from the dominoes and crosses on the board, which the
mistake check vouches for. A step's move, a domino or a cross, SHALL complete
the step.

#### Scenario: The plan solves the board from any mid-game position

- **WHEN** a board the ladder finishes, with no mistake on it, is advanced by
  applying one freshly computed hint step at a time
- **THEN** every step makes progress and the board reaches solved

### Requirement: Hint: A placement step places a domino that has one spot left

A hint step SHALL be a **placement** step when a domino has exactly one
remaining spot, its move placing that domino there, or when a square has only
one neighbor left to pair with.

#### Scenario: A placement hint names the forced domino and explains why

- **WHEN** a domino has exactly one remaining spot on the current board
- **THEN** the next hint step's move places that domino and its explanation
  states, in the necessity voice, that it is the only spot left

### Requirement: Hint: A barrier step draws the edge a technique rules out

A hint step SHALL be a **barrier** step when a deductive technique proves a
spot cannot hold a domino, and its move SHALL draw that barrier edge. The step
SHALL be narrated by the technique: a square that can be part of only one
domino, must-overlap, either duplicate-forcing deduction, odd-region parity, or
set analysis.

#### Scenario: A parity barrier says why the spot is ruled out

- **WHEN** a domino on a spot would split the empty squares into odd-sized
  regions
- **THEN** the step's move draws the barrier edge on that spot and its
  explanation says that dominoes cannot fill such regions

### Requirement: Hint: A barrier the player has already drawn is not shown again

A cross already on the board SHALL be taken as known, and no step SHALL ask
for it.

#### Scenario: A barrier already drawn is not shown again

- **WHEN** one deduction rules out two spots and the player has already crossed
  one of them
- **THEN** the plan shows a step for the other spot only

### Requirement: Hint: A hint is refused on an ambiguous board

`hint()` SHALL refuse (`{ ok: false, error }`) on a board that is not uniquely
solvable, which has no forced deduction to teach.

#### Scenario: A board with two solutions gets no plan

- **WHEN** a hint is requested on a board whose clue grid has more than one
  solution
- **THEN** `hint()` returns a refusal and no step

### Requirement: Hint: Dominosa's hint tries its techniques in one order

Each firing of the hint's plan SHALL be the first that applies of: a domino
with one spot left that is not yet placed there; a square with one neighbor
left to pair with; a square that can only be part of one domino; a spot that
overlaps every spot of a domino; the two duplicate deductions; odd regions;
and set analysis, without doubles and then with them. The hint SHALL try all
of them on every board, whatever tier it was dealt at.

#### Scenario: A placement is taken before a line

- **WHEN** a board holds both a domino with one spot left and a spot that
  set analysis rules out
- **THEN** the plan's first step places the domino

#### Scenario: An Easy board never reaches the later techniques

- **WHEN** the hint is followed from the start of a board dealt at Easy
- **THEN** every step is a domino with one spot left or a square with one
  neighbor left

### Requirement: Hint: A square that takes one domino rules that domino out elsewhere

Where every spot left to a square, more than one, would put the same domino
on it, that domino is used there. The step SHALL rule the domino out of each
spot of its own that does not cover the square, and SHALL outline the square.

#### Scenario: Two ways to pair a square, one domino

- **WHEN** a 2 can still pair with the 4 above it or the 4 beside it, and with
  nothing else, and the 2–4 domino has a third spot across the board
- **THEN** the technique's step draws a line on that third spot, and its
  sentence says the outlined square can only be part of the 2–4 domino

### Requirement: Hint: A spot that overlaps every spot of a domino is ruled out

Where one spot overlaps every spot left to some domino, a domino on it would
leave that one nowhere to go. The step SHALL rule the spot out, and SHALL
outline the squares of the spots left to the domino it protects. The spots
need share no one square for it to overlap them all.

#### Scenario: Two spots end to end

- **WHEN** a row reads 3, 5, 5, 3 and the 3–5 domino has only the first pair
  and the last pair left
- **THEN** the step draws a line between the two 5s, whose spot overlaps both

### Requirement: Hint: A spot that would force a domino twice is ruled out

A step SHALL rule a spot out where a domino on it would leave a square beside
it with no spot left but ones of that same domino, which would then be on the
board twice, and SHALL outline that square. It SHALL rule a spot out where a
domino on it would leave two squares beside it each with only spots of one
and the same domino, none of them covering both, and SHALL outline the two.

#### Scenario: One square forced to repeat the domino

- **WHEN** a 1–6 domino on a spot would take from the 6 beside it every pairing
  but ones with a 1
- **THEN** the step draws a line on the spot, and its sentence says a 1–6
  there would force a second 1–6 at the outlined square

#### Scenario: Two squares forced to share a domino

- **WHEN** a domino on a spot would leave a 0 beside one of its squares and a 0
  beside the other each able to pair only with a 3
- **THEN** the step draws a line on the spot, and its sentence says both
  outlined squares would need one and the same domino

### Requirement: Hint: Set analysis rules a group's dominoes out of every other spot

Among the squares showing one number, where a group, no two of which the
number's double could still cover, can between them be part of only as many
different dominoes as the group has squares, each of those dominoes is used
on the group. The step SHALL rule each out of every spot that covers no
square of the group, and SHALL outline the group. A group of one domino, and
one leaving out fewer than two of the number's squares, SHALL NOT fire.

#### Scenario: Two 4s that share two partners

- **WHEN** two of the 4s on the board, not adjacent, can each still pair only
  with a 1 or a 6
- **THEN** the technique rules 1–4 and 4–6 out of every spot away from those
  two squares, one line a step

### Requirement: Hint: Set analysis with doubles lets the double cover two of the group

The hint SHALL then try a group two of whose squares the number's double
could still cover. Where the group can hold one domino fewer than
it has squares, the step SHALL rule the double out of every spot covering
fewer than two of the group, and the others out of every spot covering none.
Where it can hold as many as it has squares, the step SHALL rule out only the
double, from every spot covering none. A group that can hold one domino, or
every domino showing the number, SHALL NOT fire.

#### Scenario: Three 2s and two dominoes

- **WHEN** three 2s, two of them adjacent, can between them be part of only
  the 2–2 and the 2–5
- **THEN** the technique rules the 2–2 out of every spot but ones covering
  two of the three, and the 2–5 out of every spot away from them

### Requirement: Hint: A later line of one firing does not repeat its reason

Where one deduction rules out several spots, the first step SHALL give the
reason and each later one SHALL say only that its spot can't hold a domino
either, naming the outlined squares where it names a reason again.

#### Scenario: The second line of an odd region

- **WHEN** an odd region, or any other reason, rules out a spot
- **THEN** a step after it for the same deduction does not give the reason
  over again

### Requirement: Status bar: Dominosa counts the dominoes left

The status bar SHALL read `Dominoes left: {n}`, n being the dominoes of the
set not yet placed, right or wrong. It SHALL say nothing once none is left or
the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `4dt:401110342210234030414234130223` is opened
- **THEN** the status bar reads "Dominoes left: 15", then "Dominoes left: 14" once
  the first is placed, and nothing of its own once the board is solved

#### Scenario: A domino in the wrong place

- **WHEN** a player places a domino where the answer has none
- **THEN** the count goes down by one all the same
