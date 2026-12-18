## Next

**Paused on the owner's question (2026-12-18): which is the source, YAML or
TypeScript?** Convert and delete nothing until they answer; design.md
§ "Open: which is the source" has what they were told.

If TypeScript: continue 3.1 and 3.2 from design.md § "What the rest of the
conversion waits on", and carry the YAML's comments over before 3.3.

`src/describe/zz-diff.test.ts` and `zz-diff2.test.ts`, untracked, are a
session's scratch; the owner was asked whether to delete them.

## 1. Trees into the compiler

- [x] 1.1 Re-measure the proposal's figures.
- [x] 1.2 The compiler takes `Expr` trees where it took formula strings,
      and the loader parses. Compiled samples' diff empty.
- [x] 1.3 The compiler takes narration trees (`language/narration.ts`) and
      prints them into the modules: six differ, in a slot's spacing.

## 2. The language module

- [x] 2.1 `src/language/` as a leaf, and its `module-layering.ts` rules; the
      formulas' types are in `language/formula.ts`.
- [x] 2.2 The types, the builders, `game()`, `define()`, `say`, and the kinds
      Mines and Loopy place. The other kinds convert with their first game.
- [x] 2.3 The converter and the equality guard; Mines and Loopy converted.
      Typecheck, 2026-12-18: the two add 33k instantiations to 985k; 26 more
      copies of them take check time from 2.4 s to 2.8 s.
- [x] 2.4 Show the owner Mines and Loopy, and wait for their word.

## 3. The conversion

- [ ] 3.1 The Latin library, the fixtures and the skeletons.
- [ ] 3.2 The games, a family at a time, each green under the guard.
- [ ] 3.3 Delete the YAML, the schema, the generated types, the loader and
      the converter and its tests. Point `scripts/describe.ts`, the dev server
      plugin and
      `research/` at the modules. Lower the complexity ceiling.

## 4. Declarative, debuggable, plain data

- [ ] 4.1 The lint. Plant every forbidden form and see each fail. Measure
      what it costs the gate.
- [ ] 4.2 Call sites, `errors.ts`, and gathered errors at `file:line:col`.
      Plant two errors in two descriptions, one in a kind's placement, and
      see all of them reported at the right lines.
- [ ] 4.3 The printer, provenance comments and `--expanded`. Rewrite the
      compiled samples and read their diff. The parser goes if nothing
      reads the notation.
- [ ] 4.4 The plain-data properties: the `language` version, the JSON round
      trip, no Node-only imports, one escaping function (plant `*/`, a
      backtick and `${` in a name).

## 5. The record

- [ ] 5.1 Rewrite `docs/descriptions.md` by its sections. Update
      `new-game.md`, `help-pages.md` and the other guides that name a
      description file, and add the tree-is-the-language decision to
      `doctrine.md`.
- [ ] 5.2 Re-point the game specs and `help-pages` that name
      `<id>.description.yaml`. Credit Ludii's class grammar in `CREDITS.md`
      and About.
- [ ] 5.3 Archive.
