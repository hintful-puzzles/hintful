## Next

Task 1.1: move `CompileError` and `DescriptionError` to
`src/describe/errors.ts`, with an optional path field. Then add positions
in the loader. Coordinate pass names with `ratchet-cognitive-complexity`'s
split of `compileGame` (design.md). Open question: none.

## 1. Positions

- [ ] 1.1 Create `describe/errors.ts`. Give both error classes a path.
- [ ] 1.2 Parse with `parseDocument` in `load.ts`, and keep the range map.
      The rewrites record moved paths.
- [ ] 1.3 Set the path at every `CompileError` site that has one. A site
      that has none names its technique or key.
- [ ] 1.4 The describe script and `vite-plugins/describe.ts` print
      `file:line:col`. Plant errors in a direct technique and in a
      kind-placed one, and check both lines.

## 2. Every error in a run

- [ ] 2.1 Load and compile per file and per technique, and gather the errors.
      A failed file's module is removed.
- [ ] 2.2 Plant two errors in two files, and see both reported.

## 3. Provenance and the expanded view

- [ ] 3.1 Emit the source comments. Write the compiled samples again, and
      read their diff.
- [ ] 3.2 `npm run describe -- --expanded <game>`.
- [ ] 3.3 Add a section to `docs/descriptions.md` on reading a failure.
- [ ] 3.4 Archive.
