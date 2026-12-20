/**
 * **No game privately restates what an engine fact module owns.**
 *
 * The defect `src/guards/emittable-keys.test.ts` hunts starts as a local copy
 * of a frontend fact — `const BACKSPACE = 8` beside the code that uses it — and
 * the copies are how the collection drifts. So a game may not declare a name
 * one of the engine's **fact modules** exports. The names are derived from each
 * module's own exports, so a helper added there is guarded the day it lands. A
 * private copy is not wrong today; it is wrong the day the shared one changes,
 * silently, in whichever games kept theirs.
 *
 * A game's code is its compiled module and the engine families it plays on
 * (`tree.ts`'s `gameCode`). The digit keys have no name to shadow, and are
 * `digit-restatements.ts`'s.
 */
import ts from "typescript";
import { nodesOf, where } from "../../../src/engine/testing/syntax.ts";
import { gameCode, type Reading, tree } from "./tree.ts";

/** A module is here because a game restating what it owns is the defect. */
const FACT_MODULES = [
  "src/engine/input/pointer.ts",
  "src/engine/game-id/decimal.ts",
  "src/engine/game-id/desc-alphabet.ts",
];

const isExported = (st: ts.Statement): boolean =>
  ts.canHaveModifiers(st) &&
  (ts.getModifiers(st) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);

/** The names a statement of a fact module exports as values. */
function exportedBy(st: ts.Statement): string[] {
  if (!isExported(st)) return [];
  if (ts.isVariableStatement(st))
    return st.declarationList.declarations.map((d) => d.name.getText());
  if (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st))
    return st.name ? [st.name.text] : [];
  return [];
}

/** A re-export, which `exportedBy` would miss: the module is read for what it
 * declares, so one is refused rather than left unread. */
const reexports = (file: string): string[] =>
  tree(file).statements.some(ts.isExportDeclaration)
    ? [`${file} re-exports, which this rule does not follow`]
    : [];

/** A function or a variable declared under one of `names`, at any depth: a
 * local copy inside a function is as private as one at the top. */
function shadows(file: string, names: ReadonlySet<string>): string[] {
  return [...nodesOf(tree(file))].flatMap((n) =>
    (ts.isFunctionDeclaration(n) || ts.isVariableDeclaration(n)) &&
    n.name !== undefined &&
    ts.isIdentifier(n.name) &&
    names.has(n.name.text)
      ? [`${where(n)}  ${n.name.text} is an engine fact module's: import it`]
      : [],
  );
}

export function factShadows(): Reading {
  const exported = new Set(
    FACT_MODULES.flatMap((f) => tree(f).statements.flatMap(exportedBy)),
  );
  const unread = ["isMouseDown", "isEraseKey", "LEFT_BUTTON", "isDigit", "n2c"]
    .filter((name) => !exported.has(name))
    .map((name) => `did not read ${name} off the fact modules`);
  // A game's own code: its compiled module and the families it plays on.
  const { files } = gameCode();
  return {
    files: files.length,
    matches: exported.size,
    problems: [
      ...unread,
      ...FACT_MODULES.flatMap(reexports),
      ...files.flatMap((f) => shadows(f, exported)),
    ],
  };
}
