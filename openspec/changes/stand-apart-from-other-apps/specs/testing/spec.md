## ADDED Requirements

### Requirement: A recording of upstream's C is kept only where an ID this app wrote depends on it

A recording of upstream's C SHALL be kept only where a game ID a player holds
depends on what it records: a tiling's incidence numbering, which a Loopy game
ID indexes its clues by, and the descs this app's first ports dealt as
upstream did, which keep loading. Neither can be re-recorded.
Which board a seed deals, the RNG stream and a tier upstream graded SHALL NOT
be held to a recording.

#### Scenario: A seed's board is not held to upstream's

- **WHEN** a test would assert that a seed deals the desc upstream dealt for it
- **THEN** it is not written, since which board a seed deals is free to change

#### Scenario: A recorded desc stops loading

- **WHEN** a change makes a desc in `src/guards/__fixtures__/old-ids.json`
  fail to load
- **THEN** the change is a compatibility break for the owner to decide, and the
  desc is not removed from the corpus to make the guard pass

## REMOVED Requirements

### Requirement: A recording of upstream's C is kept only where a game ID depends on it

**Reason**: It kept other apps' IDs loading for their own sake.

**Migration**: "A recording of upstream's C is kept only where an ID this app wrote depends on it".
