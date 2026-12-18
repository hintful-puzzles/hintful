## Next

Take 1.2, then 2.1. The cases schema is withdrawn (design.md § "The cases
file keeps its validator"). No open questions.

## 1. Draw snapshots

- [x] 1.1 tubes, discs, cards: an assertion per property, each seen to fail
      on a plant (the list is in the commit), one golden per capability and scheme.
- [ ] 1.2 Judge `capability-surface` and `note-taking-cell-render` as
      design.md says, and record the verdicts there.

## 2. Helpers and boundaries

- [ ] 2.1 Fold the local `dealt` and `play` helpers into
      `src/engine/testing/`, reading the diff.
- [x] 2.2 Remove production imports of `testing/`, and add the boundary
      check, seen failing (the `test-support` source rule).
- [x] 2.3 Trim history from test docstrings, and update `docs/testing.md`.
