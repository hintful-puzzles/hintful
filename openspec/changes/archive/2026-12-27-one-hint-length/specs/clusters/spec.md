## MODIFIED Requirements

### Requirement: Hint: A count step names each tile by its piece and dot

A count step SHALL ring the cell it fills and outline the two tiles it reads,
named by piece and dot, or as one and the other where those agree, and SHALL
say how many more of a piece the first must touch, how many the second
allows, and which of them the square is beside.

#### Scenario: Two dotted blocks

- **WHEN** one dotted block must touch two more blocks, another allows at most
  one beside it, and the square is beside only the first
- **THEN** the step says "One outlined dotted block must touch two more
  blocks, the other outlined block at most one, so this square, beside only
  the first, must be a block."
