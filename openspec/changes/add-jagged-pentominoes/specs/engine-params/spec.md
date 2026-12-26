## MODIFIED Requirements

### Requirement: A checkbox rule modifier has one line of the menu

A checkbox rule modifier SHALL apply on exactly one line of the menu, not counting the
boards of a ruleset that sets it (`Ruleset.only`).

#### Scenario: A modifier on several lines

- **WHEN** a game's menu holds two boards with one checkbox modifier applied,
  or none
- **THEN** the guard fails, naming the modifier by its words

#### Scenario: A ruleset that always has it

- **WHEN** Pentominoes' menu holds six Jagged boards and one Rectangle with each shape once
- **THEN** the guard passes

### Requirement: The engine builds a modifier's help entry and label words

From a modifier's declaration the engine SHALL build the field's entry in the
help's Parameters section, which for a checkbox SHALL state the value the rule
applies at, and a checkbox's label words, said exactly when the rule applies
and left out where the declaration gives them no slot because another field's
words already say them, or where the board's ruleset sets the checkbox, whose name
then says it.

#### Scenario: A modifier's rule applies

- **WHEN** a params label is composed for a board at the value a checkbox
  modifier's rule applies
- **THEN** the label carries the modifier's words, and at the other value it
  does not

#### Scenario: A modifier the ruleset sets

- **WHEN** a Jagged board of Pentominoes is titled
- **THEN** it is "Jagged: 6x10 Easy", with no words for Each shape once

## ADDED Requirements

### Requirement: A checkbox a ruleset always has on need not be written

Where a born game's ruleset leaves a checkbox on alone, its params SHALL be read with it on
whether or not they say so, and its menu boards SHALL have it on.

#### Scenario: A Jagged board named without the modifier

- **WHEN** `8x10jdn` is read as Pentominoes' params
- **THEN** it is the board `8x10jodn` names
