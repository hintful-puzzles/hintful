/*
 * A params refusal is a sentence.
 *
 * `paramsError` hands its refusal to the Custom dialog and the Enter Game ID
 * dialog, and both show it as it comes, so every string a game's
 * `validateParams` can return must be a sentence with its full stop. The
 * generated bounds messages are `paramsError`'s own and `params.test.ts` quotes
 * them; this reads the games' half.
 *
 * ON THE INSTRUMENT: keyed on shape, not on a list of games. It finds every
 * function named `validateParams` (a declaration, a method, or a property
 * holding a function) and follows what a `return` hands back: both branches of
 * a conditional, the text of a template with each substitution read as a word,
 * a constant by its declaration, and a call by the returns of the function it
 * names, each name bound in
 * its own file or through its import. An expression it
 * cannot follow fails, since the sentence could not be read. Whether a sentence
 * is a fragment ("Too many mines for grid size") is a matter of reading; what
 * this holds is the form a reader can check at a glance.
 */
import ts from "typescript";
import {
  declarationOf,
  nodesOf,
  parsed,
  where,
} from "../../../src/engine/testing/syntax.ts";
import { isTest, type Reading, read, srcFiles } from "./tree.ts";

type FunctionNode = ts.FunctionLikeDeclaration;

interface Refusal {
  /** The text, a substitution read as `X`; `null` when it could not be read. */
  text: string | null;
  where: string;
}

/** Every `validateParams` across `trees`: a declaration, a method, or a
 * property or constant holding a function. Keyed on the name because it is
 * the `Game` contract's member, which no import binds. */
function validatorsIn(trees: readonly ts.SourceFile[]): FunctionNode[] {
  const out: FunctionNode[] = [];
  for (const sf of trees)
    for (const n of nodesOf(sf)) {
      const named = (name: ts.Node | null): boolean =>
        name !== null && ts.isIdentifier(name) && name.text === "validateParams";
      if (
        (ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n)) &&
        named(n.name ?? null)
      )
        out.push(n);
      else if (
        (ts.isPropertyAssignment(n) || ts.isVariableDeclaration(n)) &&
        named(n.name) &&
        n.initializer !== undefined &&
        (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer))
      )
        out.push(n.initializer);
    }
  return out;
}

/** The expressions `fn` hands back. */
function returned(fn: FunctionNode): ts.Expression[] {
  if (!fn.body) return [];
  if (!ts.isBlock(fn.body)) return [fn.body];
  const out: ts.Expression[] = [];
  const visit = (n: ts.Node): void => {
    if (ts.isFunctionLike(n)) return;
    if (ts.isReturnStatement(n) && n.expression) out.push(n.expression);
    ts.forEachChild(n, visit);
  };
  ts.forEachChild(fn.body, visit);
  return out;
}

/** The expressions `e` is one of, where it chooses among them: brackets, a
 * conditional, or the first of several refusals that is one. */
function branches(e: ts.Expression): ts.Expression[] | null {
  if (ts.isParenthesizedExpression(e)) return [e.expression];
  if (e.kind === ts.SyntaxKind.NullKeyword) return [];
  if (ts.isConditionalExpression(e)) return [e.whenTrue, e.whenFalse];
  if (
    ts.isBinaryExpression(e) &&
    e.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken
  )
    return [e.left, e.right];
  return null;
}

/** The text of a literal or a template, a substitution read as `X`. */
function writtenText(e: ts.Expression): string | null {
  if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text;
  if (ts.isTemplateExpression(e))
    return e.head.text + e.templateSpans.map((s) => `X${s.literal.text}`).join("");
  return null;
}

interface Followed {
  /** What was followed, so that a cycle is followed once. */
  key: ts.Node;
  next: ts.Expression[];
}

/** Where a constant or a call leads: its initializer, or its returns. */
function followed(
  e: ts.Expression,
  treeAt: (path: string) => ts.SourceFile | null,
): Followed | null {
  const sf = e.getSourceFile();
  if (ts.isIdentifier(e)) {
    const bound = declarationOf(sf, e.text, treeAt);
    if (bound?.kind === "const") return { key: bound.init, next: [bound.init] };
  }
  if (ts.isCallExpression(e) && ts.isIdentifier(e.expression)) {
    const bound = declarationOf(sf, e.expression.text, treeAt);
    if (bound?.kind === "function") return { key: bound.fn, next: returned(bound.fn) };
  }
  return null;
}

/** What `validateParams` can return, followed through the constants and the
 * calls each name is bound to: a declaration in the same file, or the one its
 * import leads to (`syntax.ts`'s `declarationOf`). */
function refusals(files: Record<string, string>): {
  refusals: Refusal[];
  validators: number;
} {
  const trees = new Map(
    Object.entries(files).map(([path, text]) => [path, parsed(path, text)]),
  );
  const treeAt = (path: string) => trees.get(path) ?? null;
  const out: Refusal[] = [];

  const readOne = (e: ts.Expression, seen: ReadonlySet<ts.Node>): void => {
    const among = branches(e);
    if (among !== null) {
      for (const b of among) readOne(b, seen);
      return;
    }
    const text = writtenText(e);
    const to = text === null ? followed(e, treeAt) : null;
    if (to === null || seen.has(to.key)) {
      out.push({ text, where: where(e) });
      return;
    }
    for (const n of to.next) readOne(n, new Set([...seen, to.key]));
  };

  const validators = validatorsIn([...trees.values()]);
  for (const fn of validators) for (const e of returned(fn)) readOne(e, new Set());
  return { refusals: out, validators: validators.length };
}

/** One sentence: it opens as a sentence does and ends with its full stop. */
function isSentence(text: string): boolean {
  return (
    /^[A-Z0-9%]/.test(text) && /[^.!?][.!?]$/.test(text) && !/\s{2}|\s$/.test(text)
  );
}

/** The instrument on a known positive: each route the tree uses, with one
 * fragment planted on each. A name is followed to what it is bound to:
 * `helper` in `a.ts` is its own, not `c.ts`'s, and `b.ts` reaches `c.ts`'s
 * through a renamed import. */
const PLANTED: Record<string, string> = {
  "src/plant/a.ts": `
        const TOO_BIG = "Grid is too big";
        function helper(n: number): string | null {
          return n > 2 ? "Helper refusal." : "helper fragment";
        }
        export function validateParams(p: { w: number }): string | null {
          if (p.w < 0) return TOO_BIG;
          if (p.w > 9) return \`Width must be at most \${9}\`;
          return p.w === 3 ? helper(p.w) : null;
        }`,
  "src/plant/b.ts": `import { helper as shared } from "./c.ts";
        export const game = {
          validateParams: (p: { w: number }) => (p.w ? shared() : "Fine."),
        };`,
  "src/plant/c.ts": `export function helper(): string {
          return "c's own fragment";
        }`,
};

/** What each planted refusal reads as, and whether it is a sentence. */
const PLANTED_READS = [
  "Grid is too big: false",
  "Width must be at most X: false",
  "Helper refusal.: true",
  "helper fragment: false",
  "c's own fragment: false",
  "Fine.: true",
];

function proveRoutes(): string[] {
  const planted = refusals(PLANTED);
  const reads = planted.refusals.map(
    (r) => `${r.text}: ${r.text !== null && isSentence(r.text)}`,
  );
  return planted.validators === 2 && reads.join("|") === PLANTED_READS.join("|")
    ? []
    : [`the planted validators read as ${reads.join("; ")}`];
}

export function paramsRefusal(): Reading {
  const files = srcFiles().filter(
    (f) => /^src\/(games|engine)\//.test(f) && !isTest(f),
  );
  const found = refusals(Object.fromEntries(files.map((f) => [f, read(f)])));
  const unread = found.refusals
    .filter((r) => r.text === null)
    .map((r) => `${r.where}: return a literal, a template, a constant or a call`);
  // A shared constant is reached from every game that returns it, and is named
  // once, where it is written.
  const off = new Set(
    found.refusals.flatMap(({ text, where }) =>
      text !== null && !isSentence(text)
        ? [`${where}: ${JSON.stringify(text)} is not a sentence with its full stop`]
        : [],
    ),
  );
  // No floor on the count of refusals, which falls as games are born from
  // descriptions: the fill engine's validator refuses every born game.
  const fill = found.refusals.some((r) => r.where.startsWith("src/engine/fill/"));
  return {
    files: files.length,
    matches: found.validators,
    problems: [
      ...proveRoutes(),
      ...(fill ? [] : ["read no refusal of the fill engine's validator"]),
      ...unread,
      ...off,
    ],
  };
}
