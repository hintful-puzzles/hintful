#!/usr/bin/env node
/**
 * How many casts production code holds, by what each one claims, against a
 * ceiling a kind that only falls (`docs/testing.md` § "Metrics and
 * instruments").
 *
 * A cast is where the code knows more than its types say, and the compiler
 * believes it without checking. So a new one is met with the question of where
 * the type could say it instead, and a change that takes some out lowers the
 * ceiling to what it reached.
 *
 * Every `as` but `as const` is one of these, from the type of the expression
 * and the type it is cast to:
 *
 * - **needless**: each is assignable to the other, so the cast says what the
 *   compiler has already, and would go on compiling when the type changes.
 *   What is left under the ceiling steers an inference.
 * - **absence**: assignable once `null` and `undefined` are taken off, which is
 *   a `!` no lint sees: `need` (`src/engine/contract/need.ts`) is the form that
 *   throws. What is left reads a value of no known type.
 * - **unknown**: a cast of a cast to `unknown`, between types the compiler
 *   would refuse to relate. Judged first by the innermost expression, so one
 *   that needed no detour counts as what it is.
 * - **narrowing**: the rest, a type the expression was not given.
 *
 * A cast to a wider type claims nothing and is not counted.
 *
 * Usage: `node scripts/checks/cast-ceilings.ts`, exit 1 over a ceiling.
 * `--list <kind>` prints the sites of a kind, and `--tests` beside it reads the
 * tests and their support too.
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

type Kind = "needless" | "absence" | "unknown" | "narrowing";

const CEILINGS: Readonly<Record<Kind, number>> = {
  needless: 17,
  absence: 12,
  unknown: 33,
  narrowing: 358,
};
/** Far below what the tree holds: under these, the scan is broken. */
const FLOORS = { files: 500, casts: 200 };

/** The most sites a refusal prints of a kind. */
const SHOWN = 20;

const root = fileURLToPath(new URL("../..", import.meta.url));

/** Casts of each kind, and one that is none, read by the scan
 * below on every run. */
const FIXTURE = `
interface Box { readonly side: number }
export const needless = (b: Box) => b as Box;
export const absence = (b: Box | null) => b as Box;
export const unrelated = (b: Box) => b as unknown as string;
export const narrowing = (b: Box | string) => b as Box;
export const detour = (b: Box | undefined) => b as unknown as Box;
export const wider = (b: Box) => b as Box | string;
export const listed = (b: unknown) => (Array.isArray(b) ? (b as Box[]) : []);
export const constant = () => [1, 2] as const;
`;
const FIXTURE_KINDS: readonly (readonly [number, Kind])[] = [
  [3, "needless"],
  [4, "absence"],
  [5, "unknown"],
  [6, "narrowing"],
  [7, "absence"],
  [9, "narrowing"],
];
const fixtureName = path.join(root, "src", "cast-ceilings-fixture.ts");

interface Site {
  readonly kind: Kind;
  readonly line: number;
  readonly text: string;
}

const bare = (e: ts.Expression): ts.Expression =>
  ts.isParenthesizedExpression(e) ? bare(e.expression) : e;

/** Whether a type is `any`, or a list or the like of it: assignable to
 * everything, and silent about the value. `Array.isArray` gives an `any[]`,
 * whose cast is what keeps the `any` from spreading. */
function holdsAny(type: ts.Type, checker: ts.TypeChecker): boolean {
  if (type.flags & ts.TypeFlags.Any) return true;
  if (type.isUnionOrIntersection()) return type.types.some((t) => holdsAny(t, checker));
  const args = checker.isArrayType(type) || checker.isTupleType(type);
  return (
    args &&
    checker
      .getTypeArguments(type as ts.TypeReference)
      .some((arg) => holdsAny(arg, checker))
  );
}

function kindOf(node: ts.AsExpression, checker: ts.TypeChecker): Kind | null {
  const target = checker.getTypeAtLocation(node.type);
  if (target.flags & ts.TypeFlags.Unknown) return null;
  const direct = bare(node.expression);
  const detour =
    ts.isAsExpression(direct) && direct.type.kind === ts.SyntaxKind.UnknownKeyword;
  const source = checker.getTypeAtLocation(detour ? direct.expression : direct);
  if (holdsAny(source, checker)) return "narrowing";
  if (checker.isTypeAssignableTo(source, target))
    return checker.isTypeAssignableTo(target, source) ? "needless" : null;
  if (checker.isTypeAssignableTo(checker.getNonNullableType(source), target))
    return "absence";
  return detour ? "unknown" : "narrowing";
}

function castsOf(sf: ts.SourceFile, checker: ts.TypeChecker): Site[] {
  const sites: Site[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isAsExpression(node) && !ts.isConstTypeReference(node.type)) {
      const kind = kindOf(node, checker);
      if (kind) {
        const { line } = sf.getLineAndCharacterOfPosition(node.type.getStart(sf));
        const text = node.getText(sf).replace(/\s+/g, " ");
        sites.push({ kind, line: line + 1, text });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return sites;
}

function fail(message: string): never {
  console.error(`✗ cast-ceilings: ${message}`);
  process.exit(1);
}

function appProgram(): ts.Program {
  const { config } = ts.readConfigFile(
    path.join(root, "tsconfig.json"),
    ts.sys.readFile,
  );
  const { fileNames, options } = ts.parseJsonConfigFileContent(config, ts.sys, root);
  const host = ts.createCompilerHost(options, true);
  const read = host.getSourceFile.bind(host);
  host.getSourceFile = (name, ...rest) =>
    name === fixtureName
      ? ts.createSourceFile(name, FIXTURE, ts.ScriptTarget.Latest, true)
      : read(name, ...rest);
  return ts.createProgram([...fileNames, fixtureName], options, host);
}

const isTest = (file: string): boolean =>
  file.endsWith(".test.ts") || /^src\/(guards|engine\/testing)\//.test(file);

/** What the working tree or the push changed, where a refusal most likely is. */
function changedFiles(): Set<string> {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" }).split("\n");
  return new Set([
    ...git("diff", "--name-only", process.env["GATE_SINCE"] || "HEAD"),
    ...git("ls-files", "--others", "--exclude-standard"),
  ]);
}

const args = process.argv.slice(2);
const listed = args.includes("--list") ? args[args.indexOf("--list") + 1] : null;
if (listed !== null && !Object.hasOwn(CEILINGS, listed))
  fail(`--list takes one of ${Object.keys(CEILINGS).join(", ")}`);

const program = appProgram();
const checker = program.getTypeChecker();

const fixture = program.getSourceFile(fixtureName);
const planted = fixture
  ? castsOf(fixture, checker).map(({ line, kind }) => [line, kind])
  : [];
if (JSON.stringify(planted) !== JSON.stringify(FIXTURE_KINDS))
  fail(`the planted casts were read as ${JSON.stringify(planted)}`);

let files = 0;
const sites: (Site & { readonly file: string })[] = [];
for (const sf of program.getSourceFiles()) {
  const file = path.relative(root, sf.fileName);
  const ours = file.startsWith("src/") && !sf.isDeclarationFile && sf !== fixture;
  if (!ours || file.startsWith("src/generated/")) continue;
  if (isTest(file) && !args.includes("--tests")) continue;
  files++;
  for (const site of castsOf(sf, checker)) sites.push({ ...site, file });
}
if (files < FLOORS.files || sites.length < FLOORS.casts)
  fail(`read ${files} files and ${sites.length} casts, under the floor`);

const show = (s: (typeof sites)[number]) => `  ${s.file}:${s.line}  ${s.text}`;
if (listed !== null) {
  for (const s of sites) if (s.kind === listed) console.log(show(s));
  process.exit(0);
}

let refused = false;
const counts: string[] = [];
for (const [kind, ceiling] of Object.entries(CEILINGS)) {
  const found = sites.filter((s) => s.kind === kind);
  counts.push(`${found.length} ${kind} (${ceiling})`);
  if (found.length <= ceiling) continue;
  refused = true;
  console.error(
    `✗ cast-ceilings: ${found.length} ${kind} casts, over the ceiling of ${ceiling}. Those in files this tree changes:`,
  );
  const changed = changedFiles();
  const near = found.filter((s) => changed.has(s.file));
  for (const s of near.slice(0, SHOWN)) console.error(show(s));
  if (near.length > SHOWN) console.error(`  and ${near.length - SHOWN} more`);
  console.error(
    `  Mend the type where it is made. \`node scripts/checks/cast-ceilings.ts --list ${kind}\` prints them all.`,
  );
}
console.log(
  `${refused ? "✗" : "✓"} cast-ceilings: ${files} files; ${counts.join(", ")}.`,
);
process.exit(refused ? 1 : 0);
