## Next

Start with task 1.1: list the files and classify each one.
- The list is `git grep -lE '\?raw|from "typescript|testing/syntax' -- '*.test.ts'`.
- Then do task 1.2. It decides whether Biome plugins carry the per-file rules.
- No open questions.

## 1. Classify and probe

- [ ] 1.1 Classify every listed file as lint, cross-file or behavioral. Put the table in design.md.
- [ ] 1.2 Write `no-module-mocks` as a GritQL plugin, then:
  - plant `vi.mock` in a test and see it reported in `biome ci .`;
  - record in design.md what the plugin API could and could not do.

## 2. Move the rules

- [ ] 2.1 Move each per-file rule to a `.grit` plugin. For each one: plant the defect, see it fail, then delete the test.
- [ ] 2.2 Add `scripts/checks/source-rules.ts` with its rule table and floors.
- [ ] 2.3 Move each cross-file rule into the runner the same way.

## 3. Retire the scan pass

- [ ] 3.1 Remove from `gate.sh` and `vitest.config.ts`:
  - the scan pass;
  - `source-scans.ts`;
  - the partition check;
  - `GATE_TEST_PASS=scan`.
- [ ] 3.2 Delete the helpers in `syntax.ts` that nothing uses any more.
- [ ] 3.3 In `docs/testing.md`, say where a rule about source shape goes.
