## MODIFIED Requirements

### Requirement: Status bar: The Rectangles status bar gives the size of a dragged rectangle

While a rectangle is being dragged, the status bar SHALL show its size as
width `x` height. It SHALL count the clues without a rectangle as `Rectangles
left: {n}`, until none is left or the board is solved. A clue has its
rectangle once lines close off a region round it that holds no other clue and
has as many squares as its number, any number of squares for a `?`.

#### Scenario: The status bar gives the dragged size

- **WHEN** a drag spans a rectangle three squares wide and two tall
- **THEN** the status bar reads `3x2` before the rectangles left, and the size is
  gone once the drag ends

#### Scenario: A rectangle drawn

- **WHEN** the board `5x5:5d5d5d5d5d` is opened, and one clue's rectangle drawn
- **THEN** the status bar reads "Rectangles left: 5", then "Rectangles left: 4"
