## MODIFIED Requirements

### Requirement: Params: Map refuses a tier that a map has no board at

When a board is to be dealt above Easy, the params SHALL be refused, as
having no board at the tier: a map of 7 regions or fewer, a map two squares
wide or tall, a map whose every square is a region, and a map of 8 regions
above Normal. The refusal SHALL be the collection's sentence for a tier with
no such puzzle, naming the map's size, its regions and the tier. None of
these SHALL be refused at Easy.

#### Scenario: Seven regions have only Easy boards

- **WHEN** `5x5n7dn`, a 5x5 map of 7 regions at Normal, is read for a deal
- **THEN** it is refused with "No 5x5 puzzle with 7 regions is Normal."

#### Scenario: Eight regions stop at Normal

- **WHEN** `4x4n8dh`, a 4x4 map of 8 regions at Tricky, is read for a deal
- **THEN** it is refused with "No 4x4 puzzle with 8 regions is Tricky."

#### Scenario: A map two squares wide

- **WHEN** `2x6n9dn` is read for a deal
- **THEN** it is refused with "No 2x6 puzzle is Normal."

### Requirement: Controls: A drag carries a color or its marks

A press SHALL pick up the color of the region under the pointer, or on a
blank region its dots, and draw it under the pointer; the release SHALL drop
the held color onto the region under the pointer (`play.carry`). The region
under a pixel SHALL be found by the quadrant hit-test of a diagonally-split
square.

#### Scenario: A drag colors a region

- **WHEN** the player presses on a colored region and releases on an adjacent
  blank region
- **THEN** the blank region takes the held color

#### Scenario: A no-op drop yields no move

- **WHEN** the player drops a color onto an immutable clue region, or back on
  the region it came from
- **THEN** no move is made, and the release selects as a tap

### Requirement: Controls: Dragging and select work beside the color keys

Dragging a color from one region to another SHALL work as it does without the
keys. The panel is a second way in and SHALL NOT replace it.

#### Scenario: A drag still colors while a region is selected

- **WHEN** a region is selected, notes mode is off, and the player drags a
  color from a second region onto a third, blank one
- **THEN** the third region takes that color

### Requirement: Hint: A blank region's colors are read from its dots

A blank region's colors SHALL be read as its dots, or all four colors when it
has none, less every color a neighbor shows. That is sound because the
mistake check flags any dots leaving out a region's answer. Under the
implicit reading the hint SHALL write dots only where a step rests on them,
so an Easy board's plan places few or none.

#### Scenario: The hint's dots are the next step's premise

- **WHEN** the player follows a step that dots a region and asks for the next
  hint
- **THEN** a later deduction may read that region's colors from those dots, as
  the player can

### Requirement: Hint: The hint's deductions are the solver's three rungs

The hint's deductions SHALL be the techniques the tiers are graded by, each a
firing of the compiled technique: a region whose neighbors leave it one
color, a region with one color left, a pair, and a weighing, in which every
color a middle region can take leaves a region touching the target, or the
middle region itself, that color, so the target cannot be it. The walk's own
steps SHALL clean a color a neighbor shows out of a region's dots, and dot a
region before a step reads it.

#### Scenario: A region whose neighbors show three colors takes the fourth

- **WHEN** a blank region with no dots touches regions of three different colors
  and a hint is requested
- **THEN** the step colors it the fourth, rings it, outlines nothing else, and
  says every other color is beside it

#### Scenario: A three-region chain is a weighing

- **WHEN** a region can be yellow or pink, one neighbor is dotted yellow and
  teal, another pink and teal, and a third region touches both neighbors
- **THEN** the weighing rules teal out of the third region

### Requirement: Hint: A narrowing step says what it does

A narrowing step SHALL color its region when one color is left, and remove
the struck dots when the region has dots, and its sentence SHALL say which.
One firing that narrows several regions SHALL be one journey, a leg per
region.

#### Scenario: A pair strikes dots the player made

- **WHEN** a pair rules a color out of a region that carries a dot of it, and
  more than one color is left to that region
- **THEN** the step removes that dot and its sentence says the dot must go

### Requirement: Hint: A hint step rings the region it acts on

The ring round the region a step acts on SHALL be drawn at its label point,
the point its number is drawn at, and SHALL be the only hint mark on the
region. A region whose neighbors leave it one color SHALL outline nothing
else, because its neighbors' fills are its premise.

#### Scenario: A single's neighbors carry no mark

- **WHEN** a step colors a region whose neighbors leave it one color
- **THEN** the region is ringed and no neighbor is ringed or outlined

### Requirement: Hint: The populate reading opens with the Mark-all press

Under `populate` the plan SHALL open with the Mark-all press's moves, each
only when the board needs it, and SHALL then plan from the dotted board by
the same techniques. A player move equal to a setup step's move, such as the
Mark-all press itself, SHALL complete that step.

#### Scenario: The populate reading opens with the press

- **WHEN** the player has chosen "Every candidate first" and asks for a hint on a
  fresh board
- **THEN** the first step says "Start by penciling every candidate color into
  each empty region." and dots the colors into each blank region, and
  pressing Mark-all while it is shown completes it

### Requirement: Hint: The weighing step names its middle region and its ends

The weighing step SHALL name the middle region and the ends, each a reference
of its own, and say that whatever color the middle region takes, the ringed
region touches it or an outlined region that must then be the struck color.
The ends SHALL take no noun of their own. The dots its regions show are the
ways, and the sentence SHALL NOT recite them color by color.

#### Scenario: A weighing is named by its parts

- **WHEN** a weighing step is spoken
- **THEN** pressing "the middle region" finds that region alone, and pressing
  "a region" finds the ends

## ADDED Requirements

### Requirement: Generation: Map's tiers are its description's techniques

The tiers SHALL be the techniques Map's description states: at Easy, a
region whose neighbors show every color but one takes that one, and a
region with one color left takes it; at Normal, additionally, two touching
regions down to the same two colors use both, so a region touching both can
be neither; at Tricky, additionally, the weighing of every color a middle
region can take; at Unreasonable, the engine's answer search.

#### Scenario: A board that needs a pair is not solved at Easy

- **WHEN** a board whose solution needs the shared-pair deduction, and nothing
  above it, is solved with the Easy techniques
- **THEN** they do not finish it
- **AND** with the Normal techniques they do

### Requirement: Controls: A press off the map picks nothing up, and a blank region's dots are carried

A press that is on no region SHALL pick up nothing, and its release SHALL
make no move. A press on a blank region SHALL pick up no color and that
region's dots.

#### Scenario: A press off the map picks nothing up

- **WHEN** the player presses outside the grid and releases on a region they
  colored earlier
- **THEN** the region keeps its color

#### Scenario: A blank region's dots are copied

- **WHEN** the player drags from a blank region showing two dots onto another
  blank region showing none
- **THEN** the second region shows the same two dots and the first keeps its
  own

### Requirement: Controls: In notes mode every drop is a pencil drop

While notes mode is on, the release of a left-drag SHALL drop what is carried
as a right-drag's release does: a carried color toggles its dot on a blank
region, and nothing is changed on a colored one. Enter, like the Marks key,
SHALL switch the mode, as on every board of numbers, and SHALL make no move.

#### Scenario: A left-drag dots while the mode is on

- **WHEN** the Marks key has been pressed and the player left-drags from a
  colored region onto a blank one
- **THEN** the blank region gains a dot of that color and stays blank

### Requirement: Hint: A step first dots the undotted regions it reads

Under the implicit reading, a pair or weighing firing SHALL open its journey
with a leg for each blank region without dots that its premise outlines or
reads, or that it strikes from, dotting the colors its neighbors leave it, so
that when the pair or weighing step is spoken every one of those regions
shows its colors and the deduction can be followed on the board without
being worked out.

#### Scenario: A pair's undotted region is dotted before the pair is stated

- **WHEN** the next deduction is a pair one of whose regions shows no dots
- **THEN** the journey's first step rings that region and dots the two
  colors its neighbors leave it, and the pair step follows with both regions
  showing their two dots

## REMOVED Requirements

### Requirement: Generation: Map's solver is graded by tier

**Reason**: Replaced by "Generation: Map's tiers are its description's
techniques". A board's ID no longer opens at a tier other than its own, so
the forcing-chain scenario has no subject.

**Migration**: None.

### Requirement: Controls: A drag from off the map or from a blank region carries no color

**Reason**: Replaced by "Controls: A press off the map picks nothing up, and
a blank region's dots are carried": a born carry picks up only what a region
shows, so a press off the map erases nothing.

**Migration**: Clear erases a region.

### Requirement: Controls: Notes mode makes every drop a pencil drop

**Reason**: Replaced by "Controls: In notes mode every drop is a pencil
drop", without the drag from off the map, which picks nothing up.

**Migration**: None.

### Requirement: Hint: A pair or weighing first dots its premise

**Reason**: Replaced by "Hint: A step first dots the undotted regions it
reads": the walk's note legs dot what a step reads, and a weighing's
conclusion is its strike, not a dotting of the struck region.

**Migration**: None.

### Requirement: Controls: The keyboard cursor picks and drops

**Reason**: Map is a born board of numbers, on which Enter switches notes
mode and picks nothing up; a region is colored from the keyboard by its
digit, as on every board of numbers.

**Migration**: Select the region with the arrows and press its color's digit
`1`–`4`.

### Requirement: Controls: A second select where the color was picked up erases, and the secondary select dots

**Reason**: The keyboard's pick and drop is gone (see "Controls: The keyboard
cursor picks and drops").

**Migration**: Clear erases a region; a digit typed in notes mode dots it.

### Requirement: Preferences: The `l` key shows and hides the region numbers

**Reason**: A born board of parts offers upstream map.c's display preferences
from Preferences, and no game's letter key switches a preference.

**Migration**: The `show-numbers` preference, in Preferences.

### Requirement: Look: A color carried by the keyboard sits in the triangle the cursor names

**Reason**: The keyboard carries nothing (see "Controls: The keyboard cursor
picks and drops").

**Migration**: None.
