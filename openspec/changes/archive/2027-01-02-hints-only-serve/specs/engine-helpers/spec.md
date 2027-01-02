## MODIFIED Requirements

### Requirement: The driver returns a firing the player cannot see

The driver SHALL return every firing, including one that changed nothing the
player can see. Whether a firing is shown SHALL be the plan's decision, made
over the whole walk.

#### Scenario: A firing with nothing to show is still returned

- **WHEN** a technique fires but records no move the player could make
- **THEN** the driver returns it like any other firing
