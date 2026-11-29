## ADDED Requirements

### Requirement: The compiler refuses an ill-formed callout

`npm run describe` SHALL compile each callout to a finder that gives what it marks at its first binding that holds, and SHALL refuse one whose formulas name anything the description does not have, whose mark is not a set of elements, whose words name a mark it does not state, or which states a mark no words name. A callout's words SHALL be literal words and references of one form, each of which reads without its mark.

#### Scenario: Words that need the board beside them

- **WHEN** a callout says "{outline number: this number} counts its mines"
- **THEN** `npm run describe` fails, since the help page says the words with no mark beside them

#### Scenario: A mark nothing names

- **WHEN** a callout marks stripes that no reference of its words names
- **THEN** `npm run describe` fails, naming the callout and the mark

### Requirement: A callout may be a variation's alone

A callout that names a variation in `on` SHALL be found only on boards with that variation. The compiler SHALL refuse an `on` that is none of the description's variations.

#### Scenario: A cage on a board without cages

- **WHEN** Solo's example is a board without Killer
- **THEN** the callout for a cage, stated `on: Killer`, is not among its callouts

#### Scenario: A variation the game does not have

- **WHEN** a callout's `on` names no variation of its description
- **THEN** `npm run describe` fails, naming the callout and the variation
