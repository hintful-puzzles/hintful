## MODIFIED Requirements

### Requirement: Hint: A Sokoban hint step says only what judging the barrel's other pushes settled

Where no other push of the barrel would leave a barrel stuck for good, a step SHALL judge
the barrel's other pushes through `judgeRivals` and say only what the judging settled:
that every other push of the barrel leads to a dead end, or that those striped would.

#### Scenario: Every other push of the barrel is lost

- **WHEN** the judging settles every other push of the offered barrel and none can finish
- **THEN** the step says every other push of the barrel leads to a dead end

#### Scenario: One of the barrel's other pushes is lost

- **WHEN** the barrel can be pushed three ways, and one of the two not offered is proved lost
- **THEN** the step stripes that push, says it would lead to a dead end, and offers its own as
  one way to avoid it
