/**
 * The rules about the shape of our own source that no lint plugin can state:
 * each needs a set across files, a resolved import, or a ledger of exceptions.
 * A rule a pattern over one file can state is a Biome plugin under `lint/`
 * instead, so that the editor reports it (`docs/testing.md`).
 *
 * A gate step, ahead of the documentation-only shortcut, since some of these
 * rules read the gate's own scripts and the build side.
 *
 * **A rule that looks at nothing finds nothing.** So each states a floor under
 * what it read and what it found, and a rule whose shape could stop matching
 * puts planted cases through the same code on every run.
 *
 * Usage: `node scripts/checks/source-rules.ts`. Exit 1 on any report.
 */
import { citedPathsRule } from "./source-rules/cited-paths.ts";
import { colorSchemeDefault } from "./source-rules/color-scheme-default.ts";
import { compiledLadder } from "./source-rules/compiled-ladder.ts";
import { controlCharacters } from "./source-rules/control-characters.ts";
import { coordConversion } from "./source-rules/coord-conversion.ts";
import { descSentences } from "./source-rules/desc-sentences.ts";
import { dialogDismissal } from "./source-rules/dialog-dismissal.ts";
import { digitRestatements } from "./source-rules/digit-restatements.ts";
import { factShadows } from "./source-rules/fact-shadows.ts";
import { gamesHoldYaml } from "./source-rules/games-hold-yaml.ts";
import { gateScope } from "./source-rules/gate-scope.ts";
import { globMatches } from "./source-rules/glob-matches.ts";
import { paramsRefusal } from "./source-rules/params-refusal.ts";
import { retryBound } from "./source-rules/retry-bound.ts";
import { testSupport } from "./source-rules/test-support.ts";
import { tierConstants } from "./source-rules/tier-constants.ts";
import type { Reading } from "./source-rules/tree.ts";
import { urlReferences } from "./source-rules/url-references.ts";

interface Rule {
  readonly id: string;
  /** Below these, the reading is broken rather than the tree clean. */
  readonly floor: { readonly files: number; readonly matches: number };
  readonly check: () => Reading;
}

const RULES: readonly Rule[] = [
  { id: "cited-paths", floor: { files: 1500, matches: 300 }, check: citedPathsRule },
  {
    id: "color-scheme-default",
    floor: { files: 2, matches: 2 },
    check: colorSchemeDefault,
  },
  { id: "compiled-ladder", floor: { files: 300, matches: 2 }, check: compiledLadder },
  {
    id: "control-characters",
    floor: { files: 700, matches: 0 },
    check: controlCharacters,
  },
  { id: "coord-conversion", floor: { files: 300, matches: 4 }, check: coordConversion },
  { id: "desc-sentences", floor: { files: 300, matches: 1 }, check: descSentences },
  { id: "dialog-dismissal", floor: { files: 200, matches: 8 }, check: dialogDismissal },
  {
    id: "digit-restatements",
    floor: { files: 250, matches: 0 },
    check: digitRestatements,
  },
  { id: "fact-shadows", floor: { files: 1, matches: 20 }, check: factShadows },
  { id: "games-hold-yaml", floor: { files: 150, matches: 150 }, check: gamesHoldYaml },
  { id: "gate-scope", floor: { files: 200, matches: 6 }, check: gateScope },
  { id: "glob-matches", floor: { files: 700, matches: 50 }, check: globMatches },
  { id: "params-refusal", floor: { files: 300, matches: 2 }, check: paramsRefusal },
  { id: "retry-bound", floor: { files: 300, matches: 2 }, check: retryBound },
  { id: "test-support", floor: { files: 700, matches: 500 }, check: testSupport },
  { id: "tier-constants", floor: { files: 1, matches: 0 }, check: tierConstants },
  { id: "url-references", floor: { files: 200, matches: 1 }, check: urlReferences },
];

let refused = 0;
for (const { id, floor, check } of RULES) {
  const { files, matches, problems } = check();
  if (files < floor.files)
    problems.push(`read ${files} files, under the floor of ${floor.files}`);
  if (matches < floor.matches)
    problems.push(`found ${matches} matches, under the floor of ${floor.matches}`);
  const ok = problems.length === 0;
  console.log(`${ok ? "✓" : "✗"} ${id}: ${files} files, ${matches} matches`);
  for (const p of problems) console.error(`    ${p}`);
  if (!ok) refused++;
}
if (refused > 0) {
  console.error(`source-rules: ${refused} of ${RULES.length} rules refused`);
  process.exit(1);
}
