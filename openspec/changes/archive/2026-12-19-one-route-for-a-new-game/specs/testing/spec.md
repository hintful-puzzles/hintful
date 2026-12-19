## REMOVED Requirements

### Requirement: A firing census certifies a solver's ladder

**Reason**: The census walked a hand-written game's solver over boards its
test file named, and the skeletons were its last callers. No game has a solver
or a test file of its own.

**Migration**: A described game's `cases.yaml` pins a position for every rung
its hint speaks, and a kind with no pin fails ("A rung with no pin fails its
hint test, not the typecheck").

### Requirement: A census file deals no board while it loads

**Reason**: It held a census file's loading, and there is no census.

**Migration**: None. The cost budget still charges a file for what it deals.
