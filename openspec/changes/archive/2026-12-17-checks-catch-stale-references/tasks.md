## Next

Everything is implemented. Commit, push, archive.

## 1. Cited names

- [x] 1.1 A sibling check in the fast prefix, `scripts/checks/guide-names.mjs`.
- [x] 1.2 Planted a dead name in `docs/input.md`; the gate refused it.
- [x] 1.3 Each stale name deleted, or its rule names what carries it now.

## 2. Test-only exports

- [x] 2.1 `unused-exports.mjs` reports them, with `KEPT_FOR_TESTS`.
- [x] 2.2 Planted one in `wall-runs.ts`; reported.
- [x] 2.3 Deleted, inlined into their tests or moved to `src/engine/testing/`.
      `regionDuplicateMarks` kept its own tests (seen failing on a plant).
