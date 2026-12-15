## Next

Start with 1.1. The cases schema is withdrawn (design.md § "The cases
file keeps its validator"). No open questions.

## 1. Draw snapshots

- [ ] 1.1 tubes, discs, cards: write one assertion per property, plant a
      defect for each, keep one golden per capability and scheme, delete
      the rest of the snapshot.
- [ ] 1.2 Judge `capability-surface` and `note-taking-cell-render` as
      design.md says, and record the verdicts there.

## 2. Helpers and boundaries

- [ ] 2.1 Fold the local `dealt` and `play` helpers into
      `src/engine/testing/`, reading the diff.
- [ ] 2.2 Remove production imports of `testing/`, and add the boundary
      check, seen failing.
- [ ] 2.3 Trim history from test docstrings, and update `docs/testing.md`.
