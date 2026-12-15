## ADDED Requirements

### Requirement: A formula's meaning is stated once and read three ways

Each built-in function and operator of the formula language SHALL be defined once, with its signature in sorts and its three readings side by side: the code the compiler generates, the evaluator's value on a board, and the soundness checker's term. A built-in with a reading missing SHALL fail to type-check, except where the checker is listed as refusing it.

#### Scenario: A new built-in written for the compiler alone

- **WHEN** a built-in is added with a generated-code reading and no
  evaluator reading
- **THEN** it does not type-check

### Requirement: The compiled and evaluated readings of every description agree

For every technique and rule of every description, on dealt boards with partial marks, the compiled code and the evaluator SHALL give the same firings and the same truth values. The check SHALL report how many positions it compared.

#### Scenario: The compiler departs from the evaluator

- **WHEN** a built-in's generated code is changed so that it differs from
  its evaluator on some board
- **THEN** the check fails, naming the technique and the position

### Requirement: Formula operators keep their stated precedence and meaning

A formula written or printed in the notation SHALL read with precedence, lowest first: `forall`/`exists` and `with place`, `iff`, `implies` (right-associative), `or`, `and`, `not`, comparison and membership at one level, `+`/`-`, `*`/`/`/`mod`. `and` and `or` SHALL short-circuit, so a premise guards what it reads. `/` SHALL truncate, and `none` SHALL be the one absent value of an element and of a value.

#### Scenario: A premise guards a read

- **WHEN** a formula reads `known(c) and value(c) = 3` on a cell with no value
- **THEN** it is false, and `value(c)` is never read
