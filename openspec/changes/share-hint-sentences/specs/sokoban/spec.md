## MODIFIED Requirements

### Requirement: Hint: A Sokoban hint step says only what judging the barrel's other pushes settled

Where no other push of the barrel would leave a barrel stuck for good, a step SHALL judge
the barrel's other pushes through `judgeRivals` and say only what the judging settled:
that every other push of the barrel leads to a dead end, that only its pushes along the
arrows drawn on it avoid one, or that those do and some others do not.

#### Scenario: Every other push of the barrel is lost

- **WHEN** the judging settles every other push of the offered barrel and none can finish
- **THEN** the step says every other push of the barrel leads to a dead end
