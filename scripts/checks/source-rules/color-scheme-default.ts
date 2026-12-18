/**
 * **The two color-scheme defaults must agree**, because they run at different
 * moments and disagreement is visible as a flash.
 *
 * `color-scheme-init.ts` is inlined into every page's `<head>` and runs before
 * anything else, precisely so the first paint is already the right scheme. It
 * cannot read the settings store — that is Dexie, and it is asynchronous — so
 * it carries its own copy of the default. `settings.ts` then loads and applies
 * the stored preference, or the store's default if there is none.
 *
 * If the two copies differ, a player with no stored preference gets the init
 * script's answer painted and the store's answer a moment later: a flash of the
 * wrong scheme on every cold load, for exactly the players who never touched
 * the setting. That is most of them.
 *
 * The check reads both files' syntax trees, because the drift is two
 * spellings of one decision in two files.
 */
import ts from "typescript";
import { nodesOf } from "../../../src/engine/testing/syntax.ts";
import { type Reading, tree } from "./tree.ts";

const INIT = "src/color-scheme-init.ts";
const SETTINGS = "src/store/settings.ts";

/** The init script's default: `defaultIsDark`'s initializer, as written. */
function initDefault(): string | null {
  for (const n of nodesOf(tree(INIT)))
    if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      n.name.text === "defaultIsDark" &&
      n.initializer !== undefined
    )
      return n.initializer.getText();
  return null;
}

/** The `default` a decorator's options name, or `null`. */
function decoratedDefault(d: ts.Decorator): string | null {
  const call = d.expression;
  const [options] = ts.isCallExpression(call) ? call.arguments : [];
  if (options === undefined || !ts.isObjectLiteralExpression(options)) return null;
  for (const p of options.properties)
    if (
      ts.isPropertyAssignment(p) &&
      ts.isIdentifier(p.name) &&
      p.name.text === "default" &&
      ts.isStringLiteral(p.initializer)
    )
      return p.initializer.text;
  return null;
}

/** The store's default: the `default` its `colorScheme` setting is decorated
 * with. */
function storeDefault(): string | null {
  for (const n of nodesOf(tree(SETTINGS)))
    if (
      ts.isPropertyDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      n.name.text === "colorScheme"
    )
      return (
        (ts.getDecorators(n) ?? []).map(decoratedDefault).find((v) => v !== null) ??
        null
      );
  return null;
}

/** `null` in the init script means "ask the system"; "system" is the store's
 * word for the same thing. The mapping is spelled out rather than inferred, so
 * a third value added later fails here. */
const AS_STORE_WORD: Record<string, string> = {
  null: "system",
  true: "dark",
  false: "light",
};

export function colorSchemeDefault(): Reading {
  const init = initDefault();
  const store = storeDefault();
  const problems: string[] = [];
  if (init === null) problems.push(`no \`defaultIsDark\` in ${INIT}`);
  if (store === null) problems.push(`no colorScheme default in ${SETTINGS}`);
  if (init !== null && store !== null && AS_STORE_WORD[init] !== store)
    problems.push(
      `${INIT} defaults to ${init} and ${SETTINGS} to "${store}", so a player with ` +
        "no stored preference sees one scheme painted and the other applied after it",
    );
  return {
    files: 2,
    matches: [init, store].filter((v) => v !== null).length,
    problems,
  };
}
