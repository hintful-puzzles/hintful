## ADDED Requirements

### Requirement: A born game numbered along one path may be dealt links

A board that states `play.sequence.links` SHALL be dealt links, clues at a king's
edges, each between a number's square and the next's. The board SHALL draw them,
and the input SHALL count them as sides of the path the player neither draws nor
takes away. The hint SHALL read them by the links' three `readings` and their
`place`. The compiler SHALL refuse `links` of any other clue.

#### Scenario: The winding fixture's linked boards

- **WHEN** the `winding` fixture deals a `Linked` board and its hint is walked
- **THEN** the board is solved, each step resting on links the board was dealt

### Requirement: A modifier's clues are dealt only where it is on

A clue kind that a variation adds SHALL be dealt, written and read only on a board
with the variation on. The compiler SHALL refuse one that the ID would write as
something where there is none. `deal.hide`'s `when` SHALL take such a variation by
its name, whatever setting turns it on.

#### Scenario: An ID with the clues of a modifier that is off

- **WHEN** a `winding` ID whose params are not `Linked` holds links
- **THEN** it is refused

### Requirement: An unreached tier may be stated without several variations

`deal.unreached` SHALL take in `without` one variation or a list of them, and hold
only where every one of them is off.

#### Scenario: Ascent's small Classic boards

- **WHEN** a 3×3 Classic board is asked for at Normal, plain and with Links
- **THEN** only the plain one is refused

## MODIFIED Requirements

### Requirement: A born game's hidden clues may keep a symmetry

Where `deal.symmetric` is `halfTurn`, the clues of the first hidden kind, which
SHALL be at cells, SHALL be dealt symmetric under a half turn: a clue whose partner
square has none SHALL go before any is hidden, and each other SHALL be hidden, and
kept, with its partner, at every tier and by the search tier's strip. A clue of any
other hidden kind SHALL be hidden by itself.

#### Scenario: Range's deal

- **WHEN** a Range board is dealt at either tier
- **THEN** each numbered square's partner under a half turn holds a number

#### Scenario: Two hidden kinds

- **WHEN** a `Linked` board of the `winding` fixture is dealt with its symmetric
  flag on
- **THEN** its numbers are symmetric and its links need not be

### Requirement: A born game numbered along one path keeps the player's lines

A drag between empty squares the path may step between SHALL draw a line, and
the same drag again SHALL take it away. No line SHALL join two numbered
squares or give a square a third side of the path, a line out of a numbered
square SHALL number the squares it forces, and the open end of a line that
leads to a number SHALL show the numbers it can take, none that is on the board
already. A drag from such an end SHALL draw the line on.

#### Scenario: A line out of a number

- **WHEN** lines run through three empty squares and one of them is joined to
  the 1
- **THEN** they are numbered 2, 3 and 4, and the lines are gone

#### Scenario: A line drawn on from its end

- **WHEN** a line leads from a number to an empty square, and the player drags
  from that square to the next
- **THEN** the two are joined, and no number is placed
