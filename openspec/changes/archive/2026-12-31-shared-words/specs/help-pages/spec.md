## ADDED Requirements

### Requirement: A page says what the Unreasonable level means in the engine's words

The Hints of every game with an Unreasonable level SHALL end with the engine's
paragraph on it: that deduction runs out there, that the hint says so, and how to
go on. A game's `help.tryFirst` SHALL be its advice on what to try, said within
that paragraph. A page SHALL be refused where `help.hints` names the level
itself, or where `help.tryFirst` is given by a game without the level.

#### Scenario: A game gives no advice

- **WHEN** a game with the level has no `help.tryFirst`
- **THEN** its page has the paragraph whole, advising one of the moves still open
