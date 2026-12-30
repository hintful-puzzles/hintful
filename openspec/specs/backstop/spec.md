# backstop Specification

## Purpose
Backstop, the puzzle of sliding pucks, each until something stops it, to bring the marked
one to its target. This spec holds the slide, the params and description, what a deal
promises, the search behind Solve and the hint, the controls, what a hint says a slide is
for, and how the pucks look.

## Requirements

### Requirement: Rules: A puck slides until something stops it

A move SHALL send any one puck up, right, down or left, on to the last square before a
wall, the edge of the board or another puck. A puck that cannot leave its square that
way SHALL have no such move. The board SHALL be solved when the marked puck, the first,
comes to rest on the target; passing over it, or another puck resting there, SHALL NOT
solve it.

#### Scenario: Stopped by a puck

- **WHEN** on `5x5p2m3:0,2,3,2,4,4,0100000200000000000000000` the marked puck is sent right
- **THEN** it rests on the third square of its row, beside the other

### Requirement: Rules: A slide is never a mistake

Backstop SHALL mark no mistakes, since any slide can be undone. Check & save SHALL
refuse a position proved to have no way to the target.

#### Scenario: Saving where the target is out of reach

- **WHEN** Check & save is pressed on
  `5x5p2m3:4,4,4,1,3,1,0010032002002000010001000`
- **THEN** it is not saved

### Requirement: Params: Size, pucks and fewest moves

The params SHALL be `WxH` from 5 to 12 a side, then `p` and the pucks, 2 to 4, then `m`
and the fewest moves that solve the board, 2 to 8. A missing `p` SHALL read as 3 and a
missing `m` as 5. Every such board SHALL be dealt, so none is refused for its sizes.

#### Scenario: Params that leave fields out

- **WHEN** `7` is read as params
- **THEN** it is 7 by 7, three pucks and five moves

### Requirement: Description: Pucks, target, walls and fewest moves

A description SHALL be the column and row of each puck, the marked one first, then the
target's, all split by commas, then a comma and a digit a square in reading order, 1 for
a wall on its right and 2 more for one below it. A comma and a number after them, the
fewest moves older IDs state, SHALL be read, change nothing and never be written. It
SHALL be refused where no slides bring the marked puck to the target.

#### Scenario: A board with no count

- **WHEN** a description ends after its walls, or with a number after them
- **THEN** it opens as the same board, and the status bar says the fewest moves the
  engine finds

### Requirement: Generation: A board is dealt by its fewest moves

The generator SHALL lay one right-angled pair of walls to 14 squares, no two touching,
and a stub of wall out from each side, and pick the target as the engine deals movers
(`described-position`, "Movers are dealt by how far off their goal is"), with at most 3
slides to one purpose. The game has no difficulty tiers, since the fewest moves say how
hard a board is, and the menu SHALL go up by them as by size.

#### Scenario: A preset is dealt

- **WHEN** any preset is dealt
- **THEN** the board takes as many moves as its params say, and the marked puck cannot
  get to the target alone

### Requirement: Solver: The fewest slides from any position

The search SHALL be the engine's `brings`, and Solve SHALL play its line from the
player's position, or from the deal where that position is lost.

#### Scenario: Solve from a position played on

- **WHEN** Solve is chosen after some slides
- **THEN** the board is solved from where the pucks stand

### Requirement: Controls: One puck is picked and sent

The controls SHALL be those of an aim that picks (`described-position`, "An aim may pick
one of several tokens"), the marked puck picked at first, with no departure.

#### Scenario: Enter and an arrow

- **WHEN** Enter and then the right arrow is pressed on a new board
- **THEN** the second puck slides right, if it can

### Requirement: Hint: Each slide says what it is for

The hint SHALL ring the next slide's puck and the square it stops on, and say that it
puts the marked puck on the target; that it will stop another puck, named by its color,
on the outlined square; that it gets out of the way of another puck; or, where its puck
needs more slides, which of these it will then go on to. Each puck SHALL be named by its
color.

#### Scenario: A puck set down as a stop

- **WHEN** a hint is asked on
  `6x6p2m4:4,1,2,0,2,0,000100020002210200021000010000000100,4`
- **THEN** it says that the slide will stop yellow on the outlined square

### Requirement: Hint: One puck's slides are one hint

Slides of one puck to one purpose, with no other puck's between, SHALL be shown as one
hint of several steps. Where other pucks are sent before that puck goes on, or before
the one it is to stop, the step SHALL say "later".

#### Scenario: Two slides to a stop

- **WHEN** a hint is asked on
  `6x6p2m4:1,1,4,5,4,1,000100120002201200000000001200001000,4`
- **THEN** it is shown as the first step of two

### Requirement: Hint: A position with no way to the target is refused

Where the search proves that no slides bring the marked puck to the target, the hint
SHALL say the board has no solution from there. Past its budget it SHALL say the
position is out of its reach.

#### Scenario: A lost position

- **WHEN** a hint is asked where the other puck can no longer stop the marked one
- **THEN** it says there is no solution from here

### Requirement: Status bar: Moves beside the fewest

The game's own words SHALL be `Moves: ` and the slides made, with the fewest that solve
the board after them, which the engine finds. How a player compares SHALL NOT be
kept.

#### Scenario: One slide on a dealt board

- **WHEN** one slide is made on a board of three moves
- **THEN** the status bar reads `Moves: 1 (min 3)`

### Requirement: Look: A puck wears its color and its symbol

Pucks SHALL be told apart by a symbol as well as a color, and the target SHALL wear the
marked puck's, as `described-position`, "Movers are drawn among walls", has it.

#### Scenario: A board seen in gray

- **WHEN** a board is seen without color
- **THEN** the marked puck is the one with the target's symbol
