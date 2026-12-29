# lamps Specification

## Purpose

Lamps is a puzzle of switches that are each set up or down, and lamps each wired
to one side of a few of them. The player lights every lamp, and on harder boards
combines two lamps into a note of what they say together.

## ADDED Requirements

### Requirement: Rules: A board is won when every lamp is lit

A lamp SHALL be lit while any switch it is wired to is set the way its wire
wants. The board SHALL be solved exactly while every lamp is lit, in whatever
order the switches were set and whatever notes were made.

#### Scenario: A lucky setting
- **WHEN** the switches are set with no note made, and every lamp is lit
- **THEN** the board is solved

### Requirement: Rules: Two lamps combine into a note

Two lamps that want exactly one switch opposite ways SHALL combine into a note:
a lamp of all their other wires. No other two SHALL combine, nor two whose note
says no more than a lamp on the board. The status line SHALL say why.

#### Scenario: One switch between them
- **WHEN** a lamp of A up and B up is combined with one of A down and C up
- **THEN** a note of B up and C up is added

#### Scenario: Two switches between them
- **WHEN** a lamp of A up and B up is pressed, and then one of A down and B down
- **THEN** no note is made, the status line says that they disagree on more than
  one switch, and the second lamp is the one picked

### Requirement: Params: The switches and the tier

The params SHALL be `s` and the number of switches, 3 to 10, and a full ID SHALL
add `d` and the tier's letter. A refusal SHALL name a board by its switches.

#### Scenario: A tier too hard for the size
- **WHEN** an Unreasonable board of 5 switches is asked for
- **THEN** it is refused with "No 5 switches puzzle is Unreasonable."

### Requirement: Description: A lamp is written as its switches

A game's description SHALL be its lamps with a `.` between two, each the letters
of its switches in order from `a`, small for a wire live where the switch is up
and a capital for down. A lamp with letters out of order, or one switch both
ways, SHALL be refused, as SHALL a letter past the last switch.

#### Scenario: A lamp of two wires
- **WHEN** the description holds `aB`
- **THEN** that lamp lights where the first switch is up or the second is down

### Requirement: Generation: Each tier is the notes it takes

Every board SHALL have one answer, with no lamp that the others do without. An
Easy board SHALL take no notes, a Normal one notes of one wire, and a Tricky one
notes of at most two wires and at most six of them. Any other SHALL be
Unreasonable, which SHALL be refused under 6 switches. Above Easy, wherever the
hint has to make a note, no open switch SHALL be wanted one way alone by the lamps
not yet lit.

#### Scenario: A switch only one lamp has
- **WHEN** the lamps drawn for a Normal board leave a switch wired to one lamp
- **THEN** the board is not dealt

#### Scenario: A pasted board
- **WHEN** a game ID gives lamps with one answer that take eight notes
- **THEN** it opens as Unreasonable

### Requirement: Controls: A press on a side of a switch sets it that way

A press on either half of a switch SHALL set it that way, and on the half it is
set to SHALL let go of it. A press on a lamp SHALL pick it, and on a second one
SHALL combine the two, or pick the second where they make no note. The arrow keys
SHALL reach every side of a switch and every lamp shown.

#### Scenario: Letting go
- **WHEN** a switch that is up is pressed on its top half
- **THEN** it is neither up nor down

### Requirement: Hint: Each step is forced

The hint SHALL work from any position with no switch wrong. It SHALL set a switch
by a lamp with one wire left, and where there is none combine two lamps toward a
switch, each step saying why.

#### Scenario: No lamp has one wire left
- **WHEN** every unlit lamp has two wires or more that are not dead
- **THEN** the hint names a switch, the two lamps that want it opposite ways, and
  what must then hold

### Requirement: Hint: A check names a move the other lamps force

Check & save SHALL say that the last switch set is forced where a lamp had no
other wire left, or where no unlit lamp wants the switch the other way: the board
has one answer, and that way puts no lamp out. The hint SHALL not teach the second.

#### Scenario: A switch wired to one lamp
- **WHEN** a player sets it the way that lamp wants, and checks
- **THEN** the check says "Correct, and forced: no unlit lamp wants it the other way."

### Requirement: Status bar: Why two lamps made no note

The status bar SHALL say why the last two lamps pressed made no note, until
something else is done, and SHALL else be empty. Where a lamp shown already says
what the two would, its row SHALL be outlined for as long. It SHALL NOT count the lamps
lit, which the board shows.

#### Scenario: Two lamps with nothing between them
- **WHEN** two lamps are pressed that want no switch opposite ways
- **THEN** the status bar says that no switch sets those two apart

### Requirement: Look: Combining is shown

Making a note SHALL show the rows of the two lamps slide together onto the note's
row, and the two arrows that point opposite ways vanish where they meet. Undoing
one SHALL be instant.

#### Scenario: Two pairs that make one note
- **WHEN** a note is made that another two lamps would make too
- **THEN** the rows that slide are those of the lamps pressed

### Requirement: Look: A covered lamp is hidden

A lamp SHALL be hidden while a shorter one lights only where it does, and the
shorter one SHALL take its row. Undoing the note SHALL bring it back.

#### Scenario: A note shorter than both its lamps
- **WHEN** a lamp of B up and D down and one of B up and D up are combined
- **THEN** both are hidden, and the note of B up stands where the first was

### Requirement: Look: No state is told by color alone

A live wire's arrow SHALL be filled, a dead one's struck through and any other
hollow, each pointing the way its switch must go. On a lit lamp only the live
arrows SHALL keep their color, and the others SHALL be gray. A lamp with every wire dead
SHALL be crossed, a note SHALL have a dashed row, and a lamp that combines with
the one picked SHALL have a dotted ring.

#### Scenario: A lamp put out
- **WHEN** each switch a lamp is wired to is set against its wire
- **THEN** its arrows are struck through and its bulb is crossed
