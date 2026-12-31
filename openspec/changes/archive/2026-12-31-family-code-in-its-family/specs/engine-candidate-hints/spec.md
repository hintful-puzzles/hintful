## REMOVED Requirements

### Requirement: The default reach is the cell's regions

**Reason**: Every plan is built by the fill engine, which reads the reach off the description's rules, so there is no default to fall back on.

**Migration**: "A plan is given its reach" holds what stays true of a reach.

## ADDED Requirements

### Requirement: A plan is given its reach

A candidate plan SHALL be given the reach of a placed value: the cells it is
ruled out of, by the value. It SHALL keep `regionsOf` for the regions a hidden
single is classified in, whatever the reach. A reach SHALL be symmetric: an `n`
at one cell rules out an `n` at another exactly when the reverse holds.

#### Scenario: A reach that depends on the value

- **WHEN** a Seismic board places a 2 on the walk
- **THEN** the cull, the obvious clean and the implied candidates strike the 2
  from the cells within two of it along its row and column, and a hidden single
  is still classified in the board's regions
