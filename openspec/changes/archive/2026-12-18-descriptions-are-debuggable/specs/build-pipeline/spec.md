## ADDED Requirements

### Requirement: A description's errors name their file, line and column, all of them in one run

`npm run describe` and the dev server SHALL report each schema, formula and compile error of a description at its `file:line:col` in the description as written, following a node the loader moved back to where it was written. An error that nothing places in the file SHALL name the file and no line. One run SHALL report the errors of every description and of every technique in it, and SHALL write no module for a description with an error.

#### Scenario: An error in a technique placed as a kind of rule

- **WHEN** a technique written as a placement of a kind of rule fails to compile
- **THEN** the error names the line of the placement, not of the kind

#### Scenario: Two descriptions are broken

- **WHEN** two descriptions each have an error
- **THEN** one run reports both, and fails

### Requirement: A compiled module names the description line of each block

A module compiled from a description SHALL carry, before each technique, each statement of the rules and each move and claim, a line comment naming the description's file and line and the formula as written, and the same for each definition it reads, so that no text of a description ends a comment.

#### Scenario: A stack trace in a compiled technique

- **WHEN** a compiled technique throws during a hint
- **THEN** the comment above the frame's block names the description line it came from

#### Scenario: A description's text would end a comment

- **WHEN** a formula or a sentence holds `*/`
- **THEN** the compiled module still type-checks
