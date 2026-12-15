## REMOVED Requirements

### Requirement: A color keypad is built by the shared builder

**Reason**: No game writes a color keypad; the fill engine builds it from the
description's pictures, each key labeled by what it sends.
**Migration**: `described-fill-game`.

### Requirement: A color keypad may spell its tenth value zero

**Reason**: A description states that its numbers count from zero, and the fill
engine labels the tenth key `0` from that.
**Migration**: `described-fill-game`.
