## Why

The review of 2026-12-15 (`clean-after-the-restructuring`) found that the
prose, specs and checks around the code have become the largest thing to
maintain. Its figures, as of that date:

- `openspec/changes/archive/`: 840 changes, 35 MB, about 405k lines.
- `openspec/specs/`: 98 specs, about 59k lines; `described-fill-game` alone
  is about 5.7k and `engine-hints` about 3.1k.
- `docs/`: about 18.5k lines; `descriptions.md` about 3.5k and
  `engine-catalog.md` about 2.5k.
- `scripts/gate.sh`: 815 lines, 26 steps, 12 of which check prose, and 9
  environment variables that scope it.

The owner took it up on 2026-12-19 (design.md § "Decisions").

## What Changes

- The local hooks log each refusal.
- The change archive is pruned.
- After a few weeks of log, the checks that never refused are cut.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

`build-pipeline`, where a requirement names a check that is cut: each cut
carries its delta.

## Impact

`openspec/changes/archive/`, `scripts/gate.sh`, `scripts/checks/`, the hooks
and the CI workflows. No player-visible change.
