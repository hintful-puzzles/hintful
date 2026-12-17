## Context

One of the changes on the route `clean-after-the-restructuring`. The two checks
already exist and are floored; this change widens what each counts as a
reference, so that what the restructuring left stale shows up.

**Ratchet rule of the route:** a change that shrinks a function lowers
`maxAllowedComplexity` in `biome.json` to the new maximum in the same commit
(owned by `ratchet-cognitive-complexity`).

## The measure

The 2026-12-15 count was taken with this query, from the repository root:

```sh
git grep -ohE '`[a-z][a-zA-Z0-9]*[A-Z][a-zA-Z0-9]*`' -- docs | tr -d '`' | sort -u > ids
git grep -ohE '[a-zA-Z_][a-zA-Z0-9_]*' -- src scripts vite-plugins research \
  ':!src/engine/generate/word-list' ':!*.txt' | sort -u > tree
comm -23 ids tree
```

It keys on shape (camelCase in backticks), so it misses `PascalCase` types and
`snake_case` names. The check covers those too, and is wider than this query.

## Decisions

- **Which names are checked.** Any backticked token in `docs/`, `README.md` and
  `AGENTS.md` that is identifier-shaped and has an internal capital or an
  underscore, plus a `PascalCase` token that contains a lowercase letter. A
  plain lowercase word is not checked, because it cannot be told apart from
  prose (`fill`, `deal`).
- **What resolves a name.** Any occurrence of the token as a whole word in a
  tracked file outside `openspec/changes/archive/`, `docs/` and `metrics/`.
  That includes description YAML keys and `tsconfig.json`.
  - The check does not require a declaration. A name mentioned only in a
    comment still resolves. That is deliberate: what goes stale is a name that
    has gone from the code entirely, and a declaration index would make the
    check cost a TypeScript program.
- **Ledger**, like `NOT_FILES` in `guide-paths.mjs`: an example name or another
  tool's option, each with its reason. It is asserted exactly equal to the
  findings, and floored on the guides and names read.
- **Fixing the stale names.** For each one, decide whether the sentence states
  a detail or a rule.
  - A detail is deleted, per README § "Documentation".
  - A rule names its current home. For example, `forcingPass` was an exemplar
    of a Search: the sentence names the capability that now carries Undead's
    search, found with `git log -S forcingPass` and the commit that removed it.
- **Test-only exports.** An importer is a test when it is a `*.test.ts` file, a
  file under `testing/` or `test-setup/`, or `vitest.config.ts`.
  - An export whose only importers are tests **and which its own file does not
    read** is reported. Measured 2026-12-17: 273 exports had only test
    importers, and 207 of them are read by their own file, so they are live
    code exported for a unit test. A ledger of those would be a skip list, and
    the 66 others are the question this change asks. The skeleton is not
    judged: it is a template, and only its test runs it.
  - It is reported unless it is in
    `KEPT_FOR_TESTS` with a reason.
  - "This lets a test reach an internal" is a valid reason only where no
    public behavior could be asserted instead.
  - A production-dead export is deleted, and its tests with it. Support code
    that tests share moves to `src/engine/testing/`.
- **Seen failing**, per `docs/method.md`:
  - Plant a backticked dead name in a guide and see the gate fail.
  - Plant a test-only export and see the check name it.
  - Then remove both.

## Risks / Trade-offs

- Common words in camelCase (for example `innerHTML`) resolve through
  `node_modules` names that are not in the tree. They go in the ledger as
  "platform API", or the check also accepts a name found in
  `node_modules/typescript/lib/lib.dom.d.ts`. Choose whichever keeps the ledger
  shorter.
- Deleting a test-only export deletes the tests that exercised it. Before
  deleting such a test, check that a test at a public boundary covers the same
  behavior, by planting a defect in the code it covered.
