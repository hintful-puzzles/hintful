## ADDED Requirements

### Requirement: A committed position opens where its log does not

The repository SHALL hold, for every committed save, the same game saved with
its position and a log no build plays, and a guard SHALL open each and find
the position recorded for that save. Every layer the engine's codecs name SHALL
be in some committed position. A position read back SHALL be the whole state it
was written from, but for what only the last move showed.

#### Scenario: A layer is renamed

- **WHEN** a change renames a layer a committed position holds
- **THEN** the guard fails until the old name is read as well

#### Scenario: A board gains a mark

- **WHEN** a mode's board gains a mark its codec leaves out
- **THEN** a guard fails naming the state that did not come back
