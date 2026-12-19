## REMOVED Requirements

### Requirement: A scaffolding script stamps out a new game from the skeleton

**Reason**: Every game is its description alone, and a new game is written as
one (owner, 2026-12-19). A skeleton of hand-written TypeScript is a second way
no game takes.

**Migration**: A new game starts from its description (`docs/new-game.md`). A
kind of game the engine cannot carry gains an engine capability, tested on a
fixture under `src/engine/testing/fixtures/`.
