## MODIFIED Requirements

### Requirement: Hint: A way of turning is ruled out for four reasons only

In Net's hint a way of turning a tile SHALL be ruled out only by a known side
it contradicts, a loop it would close through wires already known, a group of
tiles it would seal off from the rest of the grid, or a tile beside it that it
would leave no way to turn. The step's words SHALL name each reason it rests
on, but that the known sides rule the other ways out MAY go unsaid beside
another reason where the sentence would pass the limit with it.

#### Scenario: A tile against the wall

- **WHEN** a straight on the edge of a bounded grid is turned into the wall, and the player asks for a hint
- **THEN** the step rings the straight, says it must fit the wall so only one way fits, turns it, and then locks it

### Requirement: Hint: A turning that leaves the tile beside it no way is ruled out

Where no step follows from the facts as recorded, a way of turning a tile
SHALL be ruled out when, with the tile held that way, every way of a tile
beside it contradicts a known side or closes a loop through known wires, the
held tile's sides and wires among the known. A way of the tile beside it SHALL
NOT be ruled out there by a group it would seal off. The step SHALL outline
the tile beside it and stripe the squares the loops run through.

#### Scenario: A T that leaves a straight no way

- **WHEN** the hint is followed on `5x5:81924a3be3be5731bb848cca2` to the T at
  column 2 of row 3, whose ways but two contradict locked tiles
- **THEN** the step rings the T and says that, pointing up, down and left, it
  would force the outlined straight into a loop, whose squares are striped
- **AND** the straight beside it is outlined, and the four squares the loop
  runs through are striped
