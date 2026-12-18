/*
 * A game's own description error is about that game.
 *
 * `DescError`'s type already keeps a game from returning a sentence it typed:
 * the only ways to make one are `desc-error.ts`'s kinds and
 * `puzzleDescError`. What the type cannot see is a kind written out as a
 * game's own sentence, and that is the defect this rule's change found about
 * 150 times. So this reads every `puzzleDescError(<sentence>)` in the tree and
 * holds each sentence to what the escape is for:
 *
 *  - **used by one game only.** Two games giving the same reason is a situation
 *    the collection has, which is what a kind is. No roster says which reasons
 *    are genuine; the sharing does.
 *  - **not a kind's words**, and in the kinds' voice: one sentence about "this
 *    game ID", ending in a full stop.
 *  - **not the exactly-one situation**, which `descNeedsOne` words, since two
 *    games wording it differently is still one situation.
 *
 * ON THE INSTRUMENT: keyed on a call of the export, bound through its import,
 * wherever it appears, including
 * the engine (the grid tilings reach a player through Loopy), and a call whose
 * argument is not a plain literal fails, since the sentence could not be read.
 */
import ts from "typescript";
import { nodesOf, usesOf, where } from "../../../src/engine/testing/syntax.ts";
import { gameOf, isTest, type Reading, srcFiles, tree } from "./tree.ts";

const DESC_ERROR = {
  module: "src/engine/contract/desc-error.ts",
  name: "puzzleDescError",
};

const KIND_NAMES = [
  "DESC_CONTRADICTORY",
  "DESC_MALFORMED",
  "DESC_OUT_OF_RANGE",
  "DESC_REPEATED",
  "DESC_TOO_LONG",
  "DESC_TOO_SHORT",
];

const literal = (arg?: ts.Expression): string | null =>
  arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg))
    ? arg.text
    : null;

/** Each kind's sentence, read where it is declared. */
function kindSentences(): string[] {
  return [...nodesOf(tree(DESC_ERROR.module))].flatMap((n) => {
    if (!ts.isVariableDeclaration(n) || !KIND_NAMES.includes(n.name.getText()))
      return [];
    const made = n.initializer;
    const text = made && ts.isCallExpression(made) ? literal(made.arguments[0]) : null;
    return text === null ? [] : [text];
  });
}

interface Call {
  /** The sentence, or `null` when the argument is not a literal. */
  sentence: string | null;
  owner: string;
  where: string;
}

/** The calls in `file`, bound through the import, so a renamed import is read
 * and a local function of the same name is not. */
function callsIn(file: string): Call[] {
  return usesOf(tree(file), DESC_ERROR)
    .filter((u) => u.kind === "call")
    .map(({ node }) => {
      const call = node.parent as ts.CallExpression;
      return {
        sentence: literal(call.arguments[0]),
        owner: gameOf(file) ?? "engine",
        where: where(call),
      };
    });
}

/** A reason two games give. */
function shared(calls: readonly Call[]): string[] {
  const owners = new Map<string, Set<string>>();
  for (const c of calls) {
    if (c.sentence === null) continue;
    const set = owners.get(c.sentence) ?? new Set<string>();
    set.add(c.owner);
    owners.set(c.sentence, set);
  }
  return [...owners]
    .filter(([, games]) => games.size > 1)
    .map(
      ([s, games]) =>
        `${JSON.stringify(s)} is given by ${[...games].sort().join(", ")}: ` +
        "add a kind to desc-error.ts for it",
    );
}

/** What one call's sentence gets wrong. */
function problemsOf({ sentence, where }: Call, kinds: readonly string[]): string[] {
  if (sentence === null) return [`${where}: pass puzzleDescError a string literal`];
  const problems: string[] = [];
  if (
    kinds.includes(sentence) ||
    !/^(This|The) .*game ID/.test(sentence) ||
    !sentence.endsWith(".")
  )
    problems.push(`${where}: ${JSON.stringify(sentence)} is not in the kinds' voice`);
  // Exact matching is blind to this one: games write "has more than one X"
  // each with its own noun. "has more than one", not "more than one": Rome's
  // goal in "a region of more than one square" is a size.
  if (/has more than one /.test(sentence))
    problems.push(`${where}: use descNeedsOne(noun, found)`);
  return problems;
}

export function descSentences(): Reading {
  const files = srcFiles().filter((f) => !isTest(f) && f !== DESC_ERROR.module);
  const calls = files.flatMap(callsIn);
  const kinds = kindSentences();
  const blind: string[] = [];
  if (kinds.length !== KIND_NAMES.length)
    blind.push(`read ${kinds.length} of the ${KIND_NAMES.length} kinds' sentences`);
  // A sentence in the engine, so the call was bound. A game born from its
  // description gives none.
  if (!calls.some((c) => c.owner === "engine"))
    blind.push("found no sentence in the engine");
  return {
    files: files.length,
    matches: calls.length,
    problems: [
      ...blind,
      ...shared(calls),
      ...calls.flatMap((c) => problemsOf(c, kinds)),
    ],
  };
}
