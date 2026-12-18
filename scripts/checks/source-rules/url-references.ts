/**
 * Every `new URL(<path>, import.meta.url)` names a file or a directory that is
 * there. A reference left behind when its source file moves fails silently in
 * Vite and the browser (the only signal is a runtime 404 on the eventual
 * fetch), and a component's fallback icon can mask even that.
 */
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { nodesOf, shown } from "../../../src/engine/testing/syntax.ts";
import { isTest, type Reading, ROOT, srcFiles, tree } from "./tree.ts";

interface UrlRef {
  where: string;
  rawPath: string;
  /** Repo-relative: the file named, or a template's static directory. */
  target: string;
  isDirectory: boolean;
}

/** Whether `e` is `import.meta.url`. */
const isImportMetaUrl = (e: ts.Expression): boolean =>
  ts.isPropertyAccessExpression(e) &&
  e.name.text === "url" &&
  ts.isMetaProperty(e.expression) &&
  e.expression.keywordToken === ts.SyntaxKind.ImportKeyword;

/** The static part of a path argument, which for a template is what precedes
 * its first substitution. A path computed some other way cannot be checked,
 * and is reported as itself. */
function headOf(p: ts.Expression): { head: string; rawPath: string } {
  if (ts.isStringLiteralLike(p)) return { head: p.text, rawPath: p.text };
  if (ts.isTemplateExpression(p))
    return { head: p.head.text, rawPath: p.getText().slice(1, -1) };
  const rawPath = `<${shown(p)}>`;
  return { head: rawPath, rawPath };
}

function urlRefs(file: string): UrlRef[] {
  const sf = tree(file);
  return [...nodesOf(sf)].flatMap((n) => {
    if (
      !ts.isNewExpression(n) ||
      !ts.isIdentifier(n.expression) ||
      n.expression.text !== "URL"
    )
      return [];
    const [p, base] = n.arguments ?? [];
    if (p === undefined || base === undefined || !isImportMetaUrl(base)) return [];
    const { head, rawPath } = headOf(p);
    const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
    return [
      {
        where: `${file}:${line}`,
        rawPath,
        target: path.join(path.dirname(file), head.replace(/\?[\s\S]*$/, "")),
        isDirectory: !ts.isStringLiteralLike(p),
      },
    ];
  });
}

function resolves({ target, isDirectory }: UrlRef): boolean {
  const full = path.join(ROOT, target);
  return existsSync(full) && statSync(full).isDirectory() === isDirectory;
}

export function urlReferences(): Reading {
  const files = srcFiles().filter(
    (f) => !isTest(f) && !f.includes("/__fixtures__/") && !f.startsWith("src/assets/"),
  );
  const refs = files.flatMap(urlRefs);
  return {
    files: files.length,
    matches: refs.length,
    problems: refs
      .filter((r) => !resolves(r))
      .map((r) => `${r.where}: nothing is at ${r.rawPath} → ${r.target}`),
  };
}
