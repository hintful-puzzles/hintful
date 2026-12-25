## ADDED Requirements

### Requirement: A born board may be rubber bands across pegs

A description with `play.bands` SHALL be played on lines laid across pegs. The
answer, on the edges, SHALL be which two lines at a peg are one band, and SHALL
be read off the paint: two lines alike at a peg are joined, once a line is
joined at a peg its other pairs there are not, and two lines painted differently
say nothing. The board SHALL be solved when every line is painted, the joined
pairs keep the rules, and no two bands wear one color.

#### Scenario: Two bands that share no peg in one color

- **WHEN** every band is painted whole and two that share no peg are alike
- **THEN** the board is not solved

### Requirement: A born board of bands is painted by its keys

A click SHALL select a line, and a color's key, `1` to `9`, `A`, `B` or `C`, SHALL
paint that line alone (`engine-input`, "A target is selected and then given its
value"). The right button SHALL paint a line in a color no line has, or take a
painted line's paint off. The selected line SHALL have a halo in the cursor's
color.

#### Scenario: One line of a piece

- **WHEN** a line of a piece of two is clicked and another color's key pressed
- **THEN** that line changes color and the other does not

#### Scenario: A right click on a line not painted

- **WHEN** one band is painted and the player right-clicks a line of another
- **THEN** the line takes a second color

### Requirement: A born board of bands shows a piece pale until it closes

A painted line SHALL be pale in its color until its band is closed, every line of
the piece joined at both its pegs and no other line of its color, and whole in it
from then on. Its symbol SHALL be on a disc of the whole color in both. A drag
SHALL show the board its release would make.

#### Scenario: The last line of a band

- **WHEN** a drag not yet let go takes in the last line of a band
- **THEN** every line of the band is drawn in its whole color

### Requirement: A born board of bands is joined by drags

A drag from a line SHALL make each line it is traced along alike with it, or,
where it is traced along none, the one it ends on. A painted line joined so SHALL
bring its whole piece. Where no line of the drag is painted, they SHALL take a
color no line wears.

#### Scenario: A drag between two painted pieces

- **WHEN** a drag goes from a line of one piece to a line of another
- **THEN** every line of the second piece takes the first one's color

#### Scenario: A drag across other lines

- **WHEN** a drag from one line to another crosses a third
- **THEN** the third is not painted

### Requirement: A born board of bands judges likeness alone

Check & Save SHALL report, of the lines of one color, those outside the band most
of them are of, and SHALL report no line for a difference in color. The live
errors SHALL be the rules', at the lines painted alike.

#### Scenario: One band in three colors

- **WHEN** each line of a band has a color of its own
- **THEN** no mistake is reported

### Requirement: A born board of bands is dealt from bands laid one on another

`deal.sample`'s `bands` SHALL lay as many bands as its size `count` says, each
convex, sharing as many pegs with those laid as the best of many tries, and SHALL
keep a board where the asked tier finishes it and the tier below does not. No two
lines SHALL meet at a peg or cross within 15° of one line, straight on
through a peg included, and no line SHALL be over five
pegs long.

#### Scenario: A board of the lowest tier asked at the next

- **WHEN** the bands laid make a board the lowest tier finishes
- **THEN** a deal of the next tier lays others

### Requirement: The ID of a board of bands gives nothing away

The `bands` segment SHALL write each line as its two pegs, the lesser first, the
lines in the order of their pegs, then for each two lines that cross, in the same
order, `o` where the first lies over the second and `u` where under. It SHALL
refuse a line with a peg between its ends, a peg with an odd number of lines, and
crossings that go round in a circle.

#### Scenario: The same picture laid in another order

- **WHEN** two bands that do not cross are laid the other way about
- **THEN** the ID is the same

### Requirement: A born board of bands shows order at crossings alone

Each line SHALL be drawn whole over those it crosses over. A peg SHALL cover the
ends of its lines, and beside it two lines too close to stand apart SHALL share
the space between them, neither over the other. A painted line SHALL wear its
color's symbol, and a peg no line goes to SHALL be drawn smaller and under the
lines.

#### Scenario: Two lines that leave a peg close together

- **WHEN** two lines leave a peg at 16°
- **THEN** neither is drawn over the other

### Requirement: A born hint of bands joins two lines

Every step SHALL ask for two lines at one peg to be painted alike, and SHALL ring
them. What follows from the paint, the other pairs at the peg and a band closed
by its last line, SHALL be no step. A move that paints one of the two, neither
being painted, SHALL keep to the step.

#### Scenario: The last line of a band

- **WHEN** a step paints the last line of a band, whose other end meets the band
  too
- **THEN** no further step joins it there
