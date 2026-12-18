## REMOVED Requirements

### Requirement: The midend reports a game's saveable Ui with every state change

**Reason**: the app is sent the save's own bytes after every change the midend
reports, and autosaves when they differ, so the `Ui` a save keeps needs no
report of its own.

**Migration**: none for a game; `uiCodec` alone decides what is saved.
