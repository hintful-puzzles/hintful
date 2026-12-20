## ADDED Requirements

### Requirement: A push that changes the offline updater runs the offline smoke

The pre-push hook SHALL run `npm run offline-smoke` when the push changes a
file that the updater's roots, declared in the smoke, reach by import, and
SHALL fail when it fails. It SHALL refuse to run it over uncommitted changes,
and on any doubt about the reach it SHALL run it. CI does not run it.

#### Scenario: A push changes the service worker

- **WHEN** a push carries a commit that changed `src/sw.ts`
- **THEN** the hook runs the offline smoke, and the push fails if it does

#### Scenario: A push changes only a game

- **WHEN** every path a push changes lies in one game's directory
- **THEN** the hook does not run the offline smoke
