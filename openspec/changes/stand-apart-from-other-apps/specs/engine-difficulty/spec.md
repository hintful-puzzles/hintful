## ADDED Requirements

### Requirement: No parameter or tier deals an unchecked board

No game SHALL offer a parameter or a tier that switches its generator's checks
off: a board that needs trial and error SHALL be dealt only at a tier named
Unreasonable, and every board dealt SHALL have one solution.

#### Scenario: A game ID an earlier build dealt with its checks on

- **WHEN** a desc in `src/guards/__fixtures__/old-ids.json` is loaded
  under the params string it is listed under
- **THEN** the params pass as a written board's do and the desc loads; the
  corpus holds no board with several answers

## REMOVED Requirements

### Requirement: No parameter or tier switches a generator's checks off

**Reason**: Its scenario named a corpus kept for another app's IDs.

**Migration**: "No parameter or tier deals an unchecked board".
