/**
 * Every literal glob pattern matches at least one file: each pattern of an
 * `import.meta.glob`, and of a `globSync` whose `cwd` is the repository's
 * root. A glob whose files are gone reads an empty population without a
 * sound, so a guard built on one passes and a reader of one serves nothing.
 *
 * Read from the syntax tree, as `reach.ts` reads the same calls: a pattern on
 * the line after its call's name, and the calls the comments mention, are
 * both what a regular expression gets wrong. A pattern computed at run time,
 * or a `globSync` under the build's output, is not one this can resolve.
 */
import { globSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { nodesOf, parsed } from "../../../src/engine/testing/syntax.ts";
import { listedFiles } from "../listed-files.mjs";
import { type Reading, ROOT, read, srcFiles } from "./tree.ts";

/** A literal pattern, and the directory a relative one is read from. */
interface Pattern {
  where: string;
  pattern: string;
  /** Repo-relative. */
  from: string;
}

const literals = (e?: ts.Expression): string[] | null => {
  if (e === undefined) return null;
  if (ts.isStringLiteralLike(e)) return [e.text];
  if (ts.isArrayLiteralExpression(e) && e.elements.every(ts.isStringLiteralLike))
    return e.elements.map((x) => (x as ts.StringLiteralLike).text);
  return null;
};

/** Whether `options` sets `cwd` to a name that is the repository's root. */
function rootedAt(options?: ts.Expression): boolean {
  if (options === undefined || !ts.isObjectLiteralExpression(options)) return false;
  return options.properties.some(
    (p) =>
      ts.isPropertyAssignment(p) &&
      p.name.getText() === "cwd" &&
      ts.isIdentifier(p.initializer) &&
      /^root$/i.test(p.initializer.text),
  );
}

/** The literal glob patterns written in `file`, whose text is `text`. */
function globPatterns(file: string, text: string): Pattern[] {
  if (!text.includes("import.meta.glob") && !text.includes("globSync")) return [];
  const sf = parsed(file, text);
  const out: Pattern[] = [];
  for (const n of nodesOf(sf)) {
    if (!ts.isCallExpression(n)) continue;
    const callee = n.expression.getText(sf);
    const [first, options] = n.arguments;
    let from: string;
    if (callee === "import.meta.glob") from = path.dirname(file);
    else if (callee === "globSync" && rootedAt(options)) from = "";
    else continue;
    const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
    // A negated pattern only removes files.
    for (const pattern of literals(first) ?? [])
      if (!pattern.startsWith("!"))
        out.push({
          where: `${file}:${line}`,
          pattern: pattern.replace(/\?.*$/, ""),
          from,
        });
  }
  return out;
}

/** Whether `pattern`, read from `from` (repo-relative), matches a file. A
 * pattern starting `/` is the repository's, as Vite reads it. */
function matchesAFile({ pattern, from }: Pattern): boolean {
  const [cwd, rest] = pattern.startsWith("/")
    ? [ROOT, pattern.slice(1)]
    : [path.join(ROOT, from), pattern];
  return globSync(rest, { cwd, withFileTypes: true }).some((d) => d.isFile());
}

const PLANTED = "scripts/checks/source-rules/planted.ts";

/** Patterns the rule must refuse and pass, through the same code. */
function misjudged(): string[] {
  const cases: [string, number][] = [
    ['import.meta.glob("./*/gone-for-good.ts", { eager: true });', 1],
    ['import.meta.glob(\n  ["./glob-matches.ts", "./no-such-*.ts"],\n);', 1],
    ['globSync("src/**/no-such-file.yaml", { cwd: root });', 1],
    ['import.meta.glob("./*.ts");', 0],
    ['import.meta.glob("/scripts/checks/source-rules/glob-*.ts");', 0],
    ['globSync("**/*.html", { cwd: outDir });', 0],
    ['// import.meta.glob("./gone.ts")', 0],
  ];
  return cases.flatMap(([text, want]) => {
    const got = globPatterns(PLANTED, text).filter((p) => !matchesAFile(p)).length;
    return got === want ? [] : [`planted \`${text}\`: ${got} refused, not ${want}`];
  });
}

export function globMatches(): Reading {
  const files = [
    ...srcFiles(),
    ...listedFiles(["scripts/*.ts", "scripts/*.mts", "vite-plugins/*.ts"]),
  ];
  const patterns = files.flatMap((f) => globPatterns(f, read(f)));
  const problems = [
    ...misjudged(),
    ...patterns
      .filter((p) => !matchesAFile(p))
      .map((p) => `${p.where}: \`${p.pattern}\` matches no file`),
  ];
  return { files: files.length, matches: patterns.length, problems };
}
