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

**This draft is underspecified on purpose.** The owner chose to discuss it
once the rest of the route is clean (owner, 2026-12-15): it changes how the
project's own rules work, which is the owner's call. It has no `tasks.md`,
so no session takes it up before that discussion.

## What Changes

To be decided with the owner. The review's ideas, none of them chosen:

- Prune or squash the change archive, since git history already keeps it.
- Cut the largest specs down to requirements, leaving rationale to the
  code and the guides.
- Fold the prose checks into one docs-lint step.
- Turn `gate.sh` into a declared table of steps (name, cost, scope) that a
  `--dry-run` can print, so what a commit runs can be predicted.

## Capabilities

### New Capabilities

(none until decided)

### Modified Capabilities

(none until decided)

## Impact

Undecided. Possibly `openspec/`, `docs/`, `scripts/gate.sh`, the hooks and
the CI workflows.
