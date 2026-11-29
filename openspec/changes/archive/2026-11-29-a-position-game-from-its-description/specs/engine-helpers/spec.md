## REMOVED Requirements

### Requirement: The engine provides a shared permutation-parity helper

**Reason**: No game calls it. A sliding-tile game's parity is a dead-end claim its description states, which the checker checks and the deal mends by.
**Migration**: `deadEnds` in the description, and `deal.arrange`, which names the claim.
