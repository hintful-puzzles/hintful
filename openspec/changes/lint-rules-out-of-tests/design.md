## Context

This is one of the changes on the route `clean-after-the-restructuring`.

- **Owner of the complexity limit.** `ratchet-cognitive-complexity` owns Biome's
  `noExcessiveCognitiveComplexity` limit, so this change leaves it alone.
- **The route's ratchet rule.** A change that shrinks a function lowers
  `maxAllowedComplexity` in `biome.json` to the new maximum, in the same commit.

## Goals / Non-Goals

**Goals**
- A rule about the shape of our own source is reported where it is written: in
  the editor, through Biome.
- The gate loses the scan pass and its partition machinery.

**Non-Goals**
- Changing what any rule enforces. Each moved rule fails on the same defects as
  before.
- Moving behavioral guards. A test that deals, compiles or draws stays a test.

## Decisions

### What Biome can carry

Biome 2.x accepts linter plugins written in GritQL. `biome.json` lists `.grit`
files under `plugins`, and a plugin reports with `register_diagnostic`.

Before committing to it, check Biome's own documentation for the pinned 2.4.12:
- languages supported (TypeScript),
- whether a plugin can be scoped to paths (`overrides`),
- whether it sees one file at a time.

Then write one rule (`no-module-mocks`) as the probe.

If a capability is missing, the rule goes to the cross-file runner, and this
file says so. Raising Biome's version to get one is in scope; check its
changelog first.

### What counts as each kind

| Kind | The test | Example | Goes to |
| --- | --- | --- | --- |
| lint | Its assertion can be stated per file, as a syntax pattern with no outside data | `vi.mock`, a `Math.random` loop without a bound | a `.grit` plugin |
| cross-file lint | It needs a set across files or a resolved import, but no execution | one cursor vocabulary; a capability with no consumer | `scripts/checks/source-rules.ts` |
| behavioral | It imports engine code and runs it | `spellings` | stays a test |

### The runner

`source-rules.ts` keeps a table, `{ id, reads, check }`.
- It prints, per rule, how many files and matches it read.
- It is floored the way `guide-paths.mjs` is: below the floor the reading is
  broken, not the tree clean.
- It runs in the gate's fast prefix, ahead of the documentation-only shortcut.

One runner keeps the cost of a new rule at one table entry.

### Seen failing before deleted

For each moved rule:
1. Plant the defect its test caught.
2. See the new rule report it, in the editor or the runner.
3. Remove the plant.
4. Delete the test file.

Commits batch by rule kind.

### `syntax.ts`

`src/engine/testing/syntax.ts` is deleted if no behavioral test still uses it.
Otherwise it stays, with only the helpers still used.

## Risks / Trade-offs

**Rules move to a less familiar language.** GritQL is less familiar than a
TypeScript test.
- Mitigation: each `.grit` file opens with a comment stating the rule and its
  reason.
- `docs/testing.md` gets a section on where a rule about source shape goes.

**CI must still fail on a plugin rule.** `biome ci .` already runs in the gate,
so a plugin rule fails CI the same way.
- To confirm, plant a defect and see `npm run gate` fail locally.
