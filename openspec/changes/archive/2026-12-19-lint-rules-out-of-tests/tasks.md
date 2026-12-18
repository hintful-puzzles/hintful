## Next

Nothing: commit, then archive.

## 1. Classify and probe

- [x] 1.1 Classify every listed file as lint, cross-file or behavioral. Put the table in design.md.
- [x] 1.2 Write `no-module-mocks` as a GritQL plugin, then:
  - plant `vi.mock` in a test and see it reported in `biome ci .`;
  - record in design.md what the plugin API could and could not do.

## 2. Move the rules

- [x] 2.1 Move each per-file rule to a `.grit` plugin. For each one: plant the defect, see it fail, then delete the test.
- [x] 2.2 Add `scripts/checks/source-rules.ts` with its rule table and floors.
- [x] 2.3 Move each cross-file rule into the runner the same way.

## 3. Retire the scan pass

- [x] 3.1 Remove the scan pass, `source-scans.ts` and the partition check.
- [x] 3.2 Delete the helpers in `syntax.ts` that nothing uses any more.
- [x] 3.3 In `docs/testing.md`, say where a rule about source shape goes.
