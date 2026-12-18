## 1. Positions

- [x] 1.1 Create `describe/errors.ts`. Give both error classes a position.
- [x] 1.2 Parse with `parseDocument` in `load.ts`, and register each node.
- [x] 1.3 Blame each `CompileError` on the node being compiled.
- [x] 1.4 The describe script and the dev server print `file:line:col`. Plant
      errors in a direct technique and a kind-placed one, and check both lines.

## 2. Every error in a run

- [x] 2.1 Load and compile per file and per technique, gathering the errors.
      A failed file's module is removed.
- [x] 2.2 Plant two errors in two files, and see both reported.

## 3. Provenance and the expanded view

- [x] 3.1 Emit the source comments. Plant `*/` in a sentence. Write the
      compiled samples again, and read their diff.
- [x] 3.2 `npm run describe -- --expanded <game>`.
- [x] 3.3 A section of `docs/descriptions.md` on reading a failure.
- [x] 3.4 Archive.
