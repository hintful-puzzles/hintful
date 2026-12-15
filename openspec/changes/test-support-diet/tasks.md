## Next

Start with 1.1. The schema is independent of the snapshot work. No open
questions.

## 1. Cases schema

- [ ] 1.1 Write `cases.schema.json` from what `parseGameCases` accepts, and
      generate its types.
- [ ] 1.2 Validate with `ajv`, mapping errors to YAML lines. Compare against
      the old messages on five planted errors, then delete the hand checks
      the schema covers.
- [ ] 1.3 Add the `yaml-language-server` line to every cases file.

## 2. Draw snapshots

- [ ] 2.1 tubes, discs, cards: write one assertion per property, plant a
      defect for each, keep one golden per capability and scheme, delete
      the rest of the snapshot.
- [ ] 2.2 Judge `capability-surface` and `note-taking-cell-render` as
      design.md says, and record the verdicts there.

## 3. Helpers and boundaries

- [ ] 3.1 Fold the local `dealt` and `play` helpers into
      `src/engine/testing/`, reading the diff.
- [ ] 3.2 Remove production imports of `testing/`, and add the boundary
      check, seen failing.
- [ ] 3.3 Trim history from test docstrings, and update `docs/testing.md`.
