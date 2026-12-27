## MODIFIED Requirements

### Requirement: Hint: Facing Towers clues that sum to one more than the grid size place the tallest tower

Where the clues at the two ends of a row or column sum to one more than the
grid size, the line climbs to its tallest tower from both ends, so a step SHALL
place the tallest height in the cell that is as many cells from a clue as that
clue's number. It SHALL outline both clues, stripe their line and say "These
facing clues sum to one more than the grid size, so the tallest in their line is
as many cells from each as that clue says".

#### Scenario: A 2 facing a 3 on a 4×4 board

- **WHEN** a row of a 4×4 board has 2 at its left end and 3 at its right, as
  the top row of `2/1/2/4/2/4/2/1/2/3/1/3/3/2/2/1` has
- **THEN** the facing pair puts height 4 in that row's second cell from the
  left
