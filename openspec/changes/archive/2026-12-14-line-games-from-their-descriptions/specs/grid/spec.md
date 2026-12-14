## REMOVED Requirements

### Requirement: A bias callback steers loop generation

**Reason**: the set, score, restore protocol scored every candidate twice and
made a bias keep state it had to take back.

**Migration**: "A bias steers loop generation".

## ADDED Requirements

### Requirement: A bias steers loop generation

`generateLoop` SHALL accept an optional bias that lets a consumer steer the
generation toward desirable loops. It SHALL be told of each face colored, the
seed face first, and SHALL be asked what each candidate coloring would score
with the board left as it is. It SHALL consume no randomness.

#### Scenario: A candidate is only asked about

- **WHEN** `generateLoop` scores a candidate face with a bias
- **THEN** it asks what the face colored so would score while the face stays
  uncolored, and tells the bias of the face it colors
