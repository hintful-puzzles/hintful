## ADDED Requirements

### Requirement: A born game can hold its hint to winning every listed answer

A born game's cases SHALL be able to name params of a board whose answer is a
word of a list, and the engine SHALL follow the hint from the first step on
boards hiding those words, failing on any it does not win: a spread of the
list on every run, and every word of it in the slow tier.

#### Scenario: Too few rows

- **WHEN** the params give fewer rows than the hint needs
- **THEN** the test fails naming the words it did not win
