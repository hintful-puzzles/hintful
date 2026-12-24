## ADDED Requirements

### Requirement: A ruleset may choose what a pile's pieces are

Where a planning game with rulesets draws a pile, its description SHALL be able
to give, by each ruleset's name, how many points a piece runs through, how
close the pile is drawn, how long the deal's pieces are and what the status bar
calls them. The id SHALL write only the points a ruleset's pieces have, the
layers of the rest being 0. The compiler SHALL refuse a value for a name that is
no ruleset, and a ruleset left without one.

#### Scenario: A ruleset of sticks beside one of ropes

- **WHEN** a game whose ropes run through three points has a ruleset of two
- **THEN** a board of that ruleset is written as two points a piece, dealt
  and drawn as straight sticks with no dots, and its order shows at the crossings

#### Scenario: A ruleset without a value

- **WHEN** a description gives the deal's lengths for one of two rulesets
- **THEN** it does not compile, and the message names the other

### Requirement: A ruleset may narrow a number setting

A ruleset SHALL be able to bound a size a number setting gives more closely
than the setting does, and params outside it SHALL be refused with the ruleset
and the setting named.

#### Scenario: More ropes than the ruleset takes

- **WHEN** params ask 101 pieces of a ruleset that takes at most 100, in a
  setting that takes 500
- **THEN** they are refused, and the message names the ruleset and the bound
