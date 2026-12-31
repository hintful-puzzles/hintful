## REMOVED Requirements

### Requirement: Clean TS save format, and future game IDs stay stable

**Reason**: Its live half is about a game ID, and no save of another format is spoken of.

**Migration**: `engine-params`, "A game ID names its board on every build".

### Requirement: A C source kept as a reading reference lives with its change

**Reason**: No change keeps one, and new games are not ported from C.

**Migration**: None.

### Requirement: Upstream's C is a readable reference, not a byte-oracle

**Reason**: The project is not measured against another collection.

**Migration**: `docs/doctrine.md` § "Where the first games came from".

### Requirement: Game work is accepted by exercising it, not by a green suite

**Reason**: It holds of every game, not of a migration.

**Migration**: `game-acceptance`, under the same title.

### Requirement: Touch acceptance happens on a device, and a synthesized pointer is not one

**Reason**: It holds of every game, not of a migration.

**Migration**: `game-acceptance`, under the same title.

### Requirement: Device acceptance carried forward is carried explicitly

**Reason**: It holds of every game, not of a migration.

**Migration**: `game-acceptance`, under the same title.

### Requirement: A device pass records a verdict per item, not an overall impression

**Reason**: It holds of every game, not of a migration.

**Migration**: `game-acceptance`, under the same title.
