## MODIFIED Requirements

### Requirement: A hint refusal SHALL be one of the collection's own

`HintResult`'s error SHALL be a `HintRefusal`: the union of the literal types
of the collection's refusal constants, plus a sentence made by
`markedDeadEnd`, the named escape. A game SHALL NOT be able to return a
sentence of its own wording. The type is of literals, so a string spelling a
constant's text exactly is that constant to it, and the player reads the same
sentence.

#### Scenario: Two games refuse for the same reason

- **WHEN** two games decline to hint because no further move can be deduced
- **THEN** the player reads the same sentence in both

#### Scenario: A new phrasing cannot arrive unnoticed

- **WHEN** a game's `hint` returns a sentence that is neither a refusal constant
  nor made by an escape
- **THEN** the typecheck fails

## ADDED Requirements

### Requirement: A step may preview what its move would put inside its ring

A bound step MAY draw what its move would put somewhere, inside a ring its
words name. The binding walk SHALL count content drawn within such a ring as
that reference's, gone with it.

#### Scenario: A piece previewed inside a ring

- **WHEN** a step draws the piece its move would place inside a ring its words
  name
- **THEN** the walk passes, and it fails for such a piece drawn outside every
  ring
