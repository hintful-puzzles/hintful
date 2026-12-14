## MODIFIED Requirements

### Requirement: A game reads and writes a digit character through the engine

A game SHALL read a digit character through `isDigit` and `digitValue` and
SHALL write a single digit as `String(n)`. It SHALL NOT declare its own
`isDigit`, compare a character against a one-digit string with a relational
operator, subtract a digit code from a character code, or add one to build a
character. A hex nibble read case-insensitively (a bitmap of mines or lit
cells) is not a decimal digit and is read with `Number.parseInt(c, 16)`.

#### Scenario: A private copy fails the build

- **WHEN** a game source declares an `isDigit`, `digitValue`,
  `parseLeadingInt`, `n2c`, `c2n`, `n2cUpper` or `c2nUpper` of
  its own
- **THEN** a guard reports it, the reserved names being read from the fact
  modules' own export lists
