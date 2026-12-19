## MODIFIED Requirements

### Requirement: The help page and the example say a callout in the same words

A callout SHALL be stated once, in its game's description, as where its part is, what it marks and its words. The help page SHALL say the same sentence as the example view, its references as plain text.

#### Scenario: A game that does not hand its callouts to the engine

- **WHEN** a description states a callout that its game's `callouts` does not speak
- **THEN** the play-out guard fails, since it reads what is owed from the description
