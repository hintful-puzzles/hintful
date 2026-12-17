## ADDED Requirements

### Requirement: The shared track and refresh read a fill board's moves

The engine SHALL provide `keepCandidateHintTrack` and
`refreshCandidateHintStep` over a fill board's moves and
`CandidateHighlights`: the note-taking cell's moves (`set`, `pencilAll`,
`pencilStrike`, `pencilAdd`), and an edit that only places values as several
values placed at once.

#### Scenario: A move that is neither is off the plan

- **WHEN** a plan's step is a strike and the player makes a move that is none
  of the note-taking cell's
- **THEN** the verdict is `off`

## REMOVED Requirements

### Requirement: The shared track and refresh read a game's move dialect

**Reason**: Candidate notes have one producer, the fill board, whose moves the
helpers read directly.

**Migration**: "The shared track and refresh read a fill board's moves".
