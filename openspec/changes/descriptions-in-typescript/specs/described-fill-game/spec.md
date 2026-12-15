## REMOVED Requirements

### Requirement: The description's shape has one source

**Reason**: Its one source was `description.schema.json`, with types
generated from it. The schema is gone, and its scenario of a schema edit
regenerating types cannot arise.
**Migration**: "The description's shape is the language module's types".

## ADDED Requirements

### Requirement: The description's shape is the language module's types

The shape of a game's description SHALL be stated once, as the language module's TypeScript types, which the builders return and the compiler reads. Nothing SHALL be generated from those types or kept beside them, so code that reads a field the language lacks, or a description that writes one, fails the typecheck.

#### Scenario: Code reads a field the language lacks

- **WHEN** the compiler reads a description field that the language's types
  do not state
- **THEN** the typecheck fails, naming the field

#### Scenario: A description writes a field the language lacks

- **WHEN** a description passes `game()` a key its type does not have
- **THEN** the typecheck fails at that line of the description
