/*
 * A ladder is compiled from a description, or it does not run.
 *
 * The runner takes `CompiledTechniques` and a ladder's entries are `Rung`s,
 * both brands only `ladder-runtime.ts` gives, so a technique a game writes by
 * hand does not typecheck. A cast is the one way past that, and this refuses
 * it outside the runtime and the test tools that wrap a compiled ladder.
 *
 * A cast is found in the syntax tree, to either brand as bound through its
 * import, however deep in the asserted type (`as Rung[]`).
 */
import ts from "typescript";
import { type ExportRef, usesOf } from "../../../src/engine/testing/syntax.ts";
import { isTest, type Reading, srcFiles, tree } from "./tree.ts";

const RUNTIME = "src/engine/solve/ladder-runtime.ts";
/** The brands, by the module that declares each. */
const BRANDS: readonly ExportRef[] = [
  { module: "src/engine/solve/deduction-fixpoint.ts", name: "CompiledTechniques" },
  { module: RUNTIME, name: "Rung" },
];
/** Where a brand is given: the runtime, and a tool wrapping what it gave. */
const BRANDING = [RUNTIME, "src/engine/testing/ladder-continuity.ts"];

/** Whether `sf` asserts a value to a type holding either brand. */
function casts(sf: ts.SourceFile): boolean {
  return BRANDS.some((brand) =>
    usesOf(sf, brand).some(({ node }) => {
      let type: ts.Node = node;
      while (ts.isTypeNode(type.parent) || ts.isQualifiedName(type.parent))
        type = type.parent;
      const p = type.parent;
      return (
        (ts.isAsExpression(p) || ts.isTypeAssertionExpression(p)) && p.type === type
      );
    }),
  );
}

export function compiledLadder(): Reading {
  const files = srcFiles().filter((f) => !isTest(f));
  const casting = files.filter((f) => casts(tree(f)));
  const blind = BRANDING.filter((b) => !casting.includes(b)).map(
    (b) => `${b} is where a brand is given, and no cast was found in it`,
  );
  const off = casting
    .filter((f) => !BRANDING.includes(f))
    .map((f) => `${f} casts to a compiled ladder's brand`);
  return {
    files: files.length,
    matches: casting.length,
    problems: [...blind, ...off],
  };
}
