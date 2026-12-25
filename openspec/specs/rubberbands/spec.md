# rubberbands Specification

## Purpose
Rubber Bands: tight bands stretched round pegs, laid one on another and seen in one
color, to be told apart by painting each in a color of its own. This spec holds the
rules, the params, the description format, the deal, the tiers, the controls and what
the hint says. The board they are played on is `described-fill-game`'s.

## Requirements

### Requirement: Rules: Every line is painted with its band

The board SHALL be solved when every line is painted, the lines of each band alike
and those of different bands differently. Which color a band has SHALL not matter.

#### Scenario: Two bands' colors are swapped

- **WHEN** a solved board's red lines are painted blue and its blue lines red
- **THEN** it is solved

### Requirement: Rules: A band is tight, and lies whole over or under another

A band SHALL be a closed loop of lines that never bends inward and bends at each peg it touches,
once. A band that lies on top of another at one crossing SHALL lie on top of it at
every one, and no bands SHALL go round in a circle, each on top of the next.

#### Scenario: Two lines that cross

- **WHEN** two lines cross
- **THEN** they are of different bands

#### Scenario: Two lines that run straight on

- **WHEN** two lines share a peg and lie along one straight line through it
- **THEN** they are of different bands

### Requirement: Rules: Only lines wrongly painted alike are a mistake

Check & Save SHALL report lines painted alike that are of different bands. It SHALL
not report two pieces of one band painted differently.

#### Scenario: One band in two pieces

- **WHEN** two lines of a band are red, its two others are blue, and no other line is
  painted
- **THEN** no mistake is reported

### Requirement: Params: Rubber Bands' params are the pegs, the bands and a tier

The params string SHALL be the pegs across and down, `n` and how many bands there
are, then the tier. A lone size SHALL be both sides, an absent `n` 4 bands and an
absent tier Easy. A board SHALL have at most 8 bands, so that the twelve colors
last a player who paints a band in several pieces.

#### Scenario: A size alone

- **WHEN** `4` is read
- **THEN** it is 4 by 4 pegs with 4 bands at Easy, written in full as `4x4n4de`

### Requirement: Description: A Rubber Bands ID is the picture

The description SHALL be the `bands` segment's (`described-fill-game`, "The ID of
a board of bands gives nothing away").

#### Scenario: One band

- **WHEN** `0-1,0-4,1-4_` is read on 4 by 4 pegs
- **THEN** the board is one band round pegs 0, 1 and 4

### Requirement: Generation: Every board has one answer

Every board dealt SHALL have one way to part its lines into bands. No two lines of
it SHALL meet at a peg or cross at an angle too narrow to tell them apart, or run
straight on or nearly so through a peg they share.

#### Scenario: A board whose lines could be paired two ways

- **WHEN** the dealer lays bands whose lines make a second set of bands by the rules
- **THEN** it does not deal that board

### Requirement: Generation: Normal needs the order

An Easy board SHALL be finished by the last two lines at a peg and by shape alone.
A Normal one SHALL need, at some peg, which of two bands lies on top.

#### Scenario: A Normal board under Easy

- **WHEN** a board dealt at Normal is solved with the Easy techniques
- **THEN** they do not finish it

### Requirement: Solver: Rubber Bands' answer is its ladder's

Solve SHALL paint the answer the ladder reaches from the picture alone, a band
keeping the color most of its lines wear. A board the ladder does not finish SHALL
be refused as it is opened.

#### Scenario: Solve on a board partly painted

- **WHEN** three lines of a band are red, and Solve is used
- **THEN** the band is red

### Requirement: Controls: A line is selected and painted, and a drag joins

The clicks, drags and keys SHALL be those of a board of bands
(`described-fill-game`, "A born board of bands is painted by its keys" and "A born
board of bands is joined by drags").

#### Scenario: Two lines not painted yet

- **WHEN** a drag goes from one to the other
- **THEN** both take the first color no line wears

### Requirement: Hint: A step rests on one peg

A step SHALL outline one peg and join two of the lines left there: the last two,
or a line and the only other that keeps its band from bending inward, or, at
Normal, from bending inward or lying both over and under another. In the last two
kinds the step SHALL outline the line with one way on.

#### Scenario: Two lines left

- **WHEN** a peg has two lines not joined there
- **THEN** a step joins them for that alone

### Requirement: Status bar: Rubber Bands counts the bands closed

The status line SHALL say how many bands are painted whole, of how many there are.

#### Scenario: A band in two colors

- **WHEN** every line of a band is painted, in two colors
- **THEN** it is not counted
