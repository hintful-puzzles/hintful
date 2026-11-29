## ADDED Requirements

### Requirement: The compiler refuses an ill-formed callout

`npm run describe` SHALL compile each callout to a finder that gives what it marks at its first binding that holds, and SHALL refuse one whose formulas name anything the description does not have, whose mark is not a set of elements, whose words name a mark it does not state, or which states a mark no words name. A callout's words SHALL be literal words and references of one form, each of which reads without its mark.

#### Scenario: Words that need the board beside them

- **WHEN** a callout says "{outline number: this number} counts its mines"
- **THEN** `npm run describe` fails, since the help page says the words with no mark beside them

#### Scenario: A mark nothing names

- **WHEN** a callout marks stripes that no reference of its words names
- **THEN** `npm run describe` fails, naming the callout and the mark
