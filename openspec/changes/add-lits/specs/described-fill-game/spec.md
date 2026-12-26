## ADDED Requirements

### Requirement: An answer may be dealt as tetrominoes, a part grown round each

A deal's sample MAY lay its value as `tetrominoes`: all joined side by side, no two of
one shape side by side, and no two by two of them. `deal.grow` SHALL then grow a part of
its partition round each piece and mend the parts for the asked tier. Where the mend
gives up, the parts the ladder decided SHALL be kept and the rest of the board laid
again, a bounded number of times, before the whole is.

#### Scenario: The quartering fixture's deal

- **WHEN** a 7x6 board of the `quartering` fixture is dealt at Normal
- **THEN** Normal's techniques finish it and Easy's do not
- **AND** the shaded squares of each region are one tetromino, never the O

### Requirement: A part's piece may be drawn as one body

A board MAY name the dealt partition whose parts hold a piece each (`play.pieces`), for a
value whose painter joins. Its squares side by side in one part SHALL be drawn as one
body, and never joined to those of the next part.

#### Scenario: Two pieces side by side

- **WHEN** two shaded squares side by side lie in two regions of the `quartering` fixture
- **THEN** each is drawn apart, and joined only to the shaded squares of its own region
