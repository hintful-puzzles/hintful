/**
 * **No game restates the decimal digit fact** (`engine/game-id/decimal.ts`).
 *
 * The rule looks for a digit code in **any operand position in any game
 * source**, so it does not depend on the name the value travels under: a scan
 * keyed on the button's names would miss a helper receiving the button under
 * yet another one. What it cannot see, stated: a constant holding a digit code
 * and passed as an *argument*, which is the same shape one level up.
 */
import ts from "typescript";
import { nodesOf, parsed, shown, where } from "../../../src/engine/testing/syntax.ts";
import { gameCode, type Reading, tree } from "./tree.ts";

/**
 * `'0'`, `'1'` and `'9'` in decimal, and every digit in hex. A range test or an
 * offset always spells the zero code (`48`, or `49` for a range from one), so
 * this loses no real site — while `50`–`56` in decimal are left out on
 * purpose: `if (w > 50)` is a count, and games write one.
 */
const DIGIT_CODE = /^(?:48|49|57|0x3[0-9])$/i;

const K = ts.SyntaxKind;
const RELATIONAL = [
  K.LessThanToken,
  K.GreaterThanToken,
  K.LessThanEqualsToken,
  K.GreaterThanEqualsToken,
];
const OPERAND = [
  ...RELATIONAL,
  K.EqualsEqualsEqualsToken,
  K.ExclamationEqualsEqualsToken,
  K.MinusToken,
  K.PlusToken,
];

/** A digit code as an operand: compared, subtracted, added, or a `case`
 * label (`c >= 48`, `code - 0x30`, `48 + n`, `case 49:`). */
function isCodeOperand(n: ts.Node): boolean {
  const p = n.parent;
  if (!ts.isNumericLiteral(n) || !DIGIT_CODE.test(n.getText())) return false;
  if (ts.isCaseClause(p)) return p.expression === n;
  if (!ts.isBinaryExpression(p)) return false;
  const op = p.operatorToken.kind;
  return (
    (p.right === n && OPERAND.includes(op)) || (p.left === n && op === K.PlusToken)
  );
}

/** A relational comparison against a one-digit string (`c >= "0"`,
 * `tok.value <= "4"`: the range with a bound baked in), or a digit character's
 * code taken by hand (`"0".charCodeAt(0)`). */
function isDigitStringUse(n: ts.Node): boolean {
  if (!ts.isStringLiteral(n) || !/^[0-9]$/.test(n.text)) return false;
  const p = n.parent;
  if (ts.isBinaryExpression(p))
    return p.right === n && RELATIONAL.includes(p.operatorToken.kind);
  return (
    ts.isPropertyAccessExpression(p) &&
    p.expression === n &&
    p.name.text === "charCodeAt"
  );
}

/**
 * Every way a source has restated the digit fact, keyed on the **shape** and
 * never on a name. A digit code that is not an operand is not matched:
 * `PREFERRED_TILE_SIZE = 48`, `autosize: 48`, `ts / 48`, `NK(57)` and `0.48`
 * are sizes, and a plain `=` is an assignment rather than a comparison.
 * Equality against a specific character (`c === "1"`) is a game's own meaning
 * and is not matched either.
 */
const restatements = (root: ts.SourceFile): ts.Node[] =>
  [...nodesOf(root)].filter(
    (n) => n.parent !== undefined && (isCodeOperand(n) || isDigitStringUse(n)),
  );

/** Planted copies of the shapes the sweep removed. */
const RESTATED = [
  "if (button >= 48 && button <= 57) n = button - 48;",
  "if (btn >= 0x30 && btn <= 0x39) number = btn - 0x30;",
  "n = n * 10 + (s.charCodeAt(i) - 48);",
  "v = c.charCodeAt(0) - 0x30;",
  "out += String.fromCharCode(48 + clue);",
  "if (code < 48 || code > 48 + m) return bad;",
  "switch (b) { case 49: break; }",
  'if (c >= "0" && c <= "9") num += c;',
  'if (a) {} else if (tok.value >= "0" && tok.value <= "4") squares++;',
  'const ZERO = "0".charCodeAt(0);',
];

/** Shapes that legitimately remain. */
const ALLOWED = [
  "export const PREFERRED_TILE_SIZE = 48;",
  "x = { autosize: 48, order: 9 };",
  "const pupil = f(ts / 48);",
  "button = NK(57);",
  "if (ratio < 0.48 || ratio > 0.78) x();",
  "if (w > 50) y = 'Width must be at most 50';",
  'grid[i] = c === "1" ? ONE : ZERO;',
  "const digit = digitValue(tok.value);",
  // A typed array's own absent constant, named at the write.
  "clues[pos++] = digitValue(tok.value) ?? -1;",
  "if (button >= 97 && button <= 105) n = button - 97;",
  // A comment is not code: `// 97 = 'a'`, an `untangle.c:57` citation.
  "// if (c >= 48) return c - 48;",
];

function proveShapes(): string[] {
  const restates = (snippet: string): boolean =>
    restatements(parsed(`plant:${snippet}`, snippet)).length > 0;
  return [
    ...RESTATED.filter((s) => !restates(s)).map((s) => `missed the planted ${s}`),
    ...ALLOWED.filter(restates).map((s) => `refused the allowed ${s}`),
  ];
}

export function digitRestatements(): Reading {
  const { files, games } = gameCode();
  // Excusing a site, a pixel offset that happens to be `- 48`, goes in a
  // ledger held exact, never in a narrower shape.
  const hits = files
    .flatMap((f) => restatements(tree(f)))
    .map((n) => `${where(n)}: ${shown(n.parent)} restates a digit code`);
  return {
    files: files.length,
    matches: hits.length,
    problems: [
      ...proveShapes(),
      ...(games >= 57 ? [] : [`read ${games} games, under the floor of 57`]),
      ...hits,
    ],
  };
}
