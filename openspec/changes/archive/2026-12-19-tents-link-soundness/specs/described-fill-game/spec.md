## ADDED Requirements

### Requirement: A technique is sound on what Check & Save passes

A fill game's technique SHALL draw no false conclusion from any position that
Check & Save passes, and a change to what a mark means SHALL make the verdicts
of its description's techniques due.

#### Scenario: A mark's meaning is weakened

- **WHEN** a description changes what a cell mark naming a clue means
- **THEN** the gate names its techniques as unchecked

### Requirement: A mark Check & Save judges no way of is refused

A description SHALL be refused where it states a mark that is none of
candidate notes, a mark with an `of`, the relation over the edges, or the
cell mark naming a clue by its `means`.

#### Scenario: A mark naming a clue with no meaning

- **WHEN** a description states a mark of `one of clues(kind)` with no
  `means`
- **THEN** it is refused

## MODIFIED Requirements

### Requirement: Check & Save judges a mark naming a clue by its meaning

A cell mark naming a clue SHALL be found a mistake where its `means`, read
of the answer with `at` the square and `v` the clue, is false; it SHALL be
drawn red, and cleared by the mistakes' clearing. A `means` SHALL read only
what one answer holds. A `means` of `paired(a, b)` SHALL be judged over the
marks together: a mark is a mistake where no one pairing of the answer holds
it with the marks before it that passed.

#### Scenario: A wrong arrow on the orbiting fixture

- **WHEN** square 5 of the 4x4 desc `idxD` names the top right dot, whose
  region it is not in
- **THEN** Check & Save finds that mark alone wrong, draws its arrow red,
  and clears it

#### Scenario: A Tents link from grass

- **WHEN** a Tents link stands on a square the answer holds as grass
- **THEN** Check & Save finds the link wrong as well as the tent

#### Scenario: A Tents link to the wrong tree

- **WHEN** a tent of the answer beside two trees is linked to one that no
  pairing of the answer gives it
- **THEN** Check & Save finds the link wrong
