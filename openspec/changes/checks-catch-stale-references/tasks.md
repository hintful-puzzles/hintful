## Next

Start with 1.1. Re-run the measure in design.md first, since the count may
have moved since 2026-12-15. No open questions.

## 1. Cited names

- [ ] 1.1 Extend `guide-paths.mjs` (or add a sibling check to the fast
      prefix) to resolve identifier-shaped names, with a ledger and floors.
- [ ] 1.2 Plant a dead name in a guide, see the gate fail, remove it.
- [ ] 1.3 Fix each stale name: delete the detail, or correct the rule to
      name what carries it now.

## 2. Test-only exports

- [ ] 2.1 Make `unused-exports.mjs` report exports with only test importers,
      backed by a `KEPT_FOR_TESTS` ledger.
- [ ] 2.2 Plant a test-only export, see it reported, remove it.
- [ ] 2.3 Delete the production-dead exports and their tests, or move shared
      support into `src/engine/testing/`. Plant a defect in the covered code
      before deleting a test.
