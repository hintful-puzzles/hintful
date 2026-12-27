/**
 * What a firing of a technique says (`compile-technique.ts`): the arm that
 * holds, its witness and reads, and each arm's terms and marks, read where
 * the firing is made, on the marks before its facts are.
 */

import { compileExpr, witnessOf } from "./compile-expr.ts";
import { drawBrokeSets } from "./compile-growth.ts";
import {
  BOOL,
  CompileError,
  type Env,
  expect,
  isArray,
  Out,
  once,
  type Scope,
  type Shared,
  type Sort,
  show,
  suppliedSort,
  tsType,
  type Val,
} from "./compile-sorts.ts";
import { wordingIndex } from "./compile-stated.ts";
import { freeNames } from "./compile-terms.ts";
import type {
  SaidMark,
  SaidTerm,
  Says,
  SuppliedKind,
  Technique,
} from "./description.ts";
import type { Expr } from "./expr.ts";

/** The element sorts that lie between squares or beyond them, which a role
 * names: their indexes are no square's. */
const OFF_SQUARES: ReadonlySet<string> = new Set([
  "edge",
  "corner",
  "point",
  "center",
  "slot",
]);

type SaysArm = Says["variants"][number];

/** Where a firing's `says` is read: the technique, the binding's scope, and
 * the body the firing is made in. */
export interface SaysSite {
  readonly t: Technique;
  readonly says: Says;
  readonly sc: Scope;
  readonly tenv: Env;
  readonly body: Out;
  /** The terms the firing's premise and conclusion made. */
  readonly shared: Shared;
  /** The module's type for what a firing says. */
  readonly saysType: string;
  readonly readsClues: { yes: boolean };
  /** The mark roles that hold clues, by the kind, which this fills. */
  readonly clueMarks: Record<string, string>;
}

/** The fields of one arm of what a firing says, as the module's type for it. */
export interface SaysVariant {
  name: string | null;
  terms: string[];
  marks: string[];
  sorts: Map<string, Sort>;
  /** The terms the game supplies as words, which have no sort. */
  words: string[];
  /** Whether a firing carries the `wording` that held. */
  worded: boolean;
  /** The fields of the terms and marks the game supplies. */
  supplied: { terms: string[]; marks: string[] };
}

/** Emits `_says`, what the firing speaks of, and returns each arm's fields. */
export function emitSays(site: SaysSite): SaysVariant[] {
  const { t, says, body, tenv } = site;
  const arms = says.variants[0].name !== null;
  if (arms) emitArmThatHolds(site);
  if (tenv.factSays !== undefined)
    body.emit(
      `if (${tenv.factSays.buffer}.length * 3 !== facts.length) throw new Error(${JSON.stringify(`${t.id}: a fact of its conclusion is made where says.fact is not read`)});`,
    );
  if (says.witness) emitWitness(site);
  if (says.reads) emitElementsRead(site);
  if (arms) body.emit(`let _says: ${site.saysType} | null = null;`);
  const variants = says.variants.map((v, i) => emitArm(site, v, arms ? i : null));
  if (arms)
    body.emit(
      `if (_says === null) throw new Error(${JSON.stringify(`${t.id}: no arm of says holds`)});`,
    );
  return variants;
}

/** The arm that holds, the first true one: every condition is read where the
 * others are, on the marks before the facts are made. */
function emitArmThatHolds({ says, sc, tenv, shared, body }: SaysSite): void {
  const holds = says.variants.map((v) => {
    const w = compileExpr(v.when as Expr, sc, { ...tenv, shared }, body);
    expect(w, "bool", `says ${v.name} when`);
    return w.code;
  });
  body.emit(`let _arm = -1;`);
  body.emit(
    holds
      .map((h, i) => `if (${h}) _arm = ${i};`)
      .reduceRight(
        (rest, line, i) => (i === holds.length - 1 ? line : `${line} else ${rest}`),
        "",
      ),
  );
}

/** What held in the technique's `where`s and `premise`, read on the same
 * marks as the terms. */
function emitWitness({ t, sc, tenv, body }: SaysSite): void {
  tenv.used.add("type Witness");
  tenv.used.add("witnessAll");
  const held = [
    ...t.binders.flatMap((b) => (b.kind === "fill" ? [] : [b.where])),
    t.premise,
  ].filter((x): x is Expr => x !== null);
  const parts = held
    // Its buffers are declared where it is read, not once a call.
    .map((x) =>
      witnessOf(x, sc, { ...tenv, shared: { made: new Map() }, scratch: null }, body),
    )
    .filter((w): w is string => w !== null);
  const witness =
    parts.length === 0
      ? "null"
      : parts.length === 1
        ? parts[0]
        : `witnessAll(${parts.join(", ")})`;
  body.emit(`const _w: Witness | null = ${witness};`);
}

/** The elements those same formulas read, a second time on the same marks,
 * recording each read of a mark. */
function emitElementsRead({ t, sc, tenv, body }: SaysSite): void {
  tenv.used.add("type Reads");
  body.emit(`const _rc: number[] = [];`);
  body.emit(`const _re: number[] = [];`);
  const readEnv: Env = {
    ...tenv,
    shared: { made: new Map() },
    scratch: null,
    // In place: a read moved out of its loop would run before `_rc` is
    // declared, and one shared with the solve path's is not made.
    hoist: null,
    boardRoot: null,
    reads: { cells: "_rc", edges: "_re" },
  };
  // What a binder is drawn from or defined as is read too: a number's lines
  // left are the marks round it, bound before any `where`.
  for (const x of [
    ...t.binders.flatMap((b) => (b.kind === "fill" ? [] : [b.of, b.where])),
    t.premise,
  ]) {
    if (x === null) continue;
    const v = compileExpr(x, sc, readEnv, body);
    if (x === t.premise || t.binders.some((b) => b.where === x)) {
      expect(v, "bool", "reads");
      once(v, body);
    } else if (/_r[ce]\.push\(/.test(v.code)) {
      // A value is wanted for its reads alone.
      body.emit(`void (${v.code});`);
    }
  }
  body.emit(
    `const _r: Reads = { cells: [...new Set(_rc)], edges: [...new Set(_re)] };`,
  );
}

/** One arm while its terms and marks are read. */
interface ArmReading {
  readonly site: SaysSite;
  readonly fields: { terms: string[]; marks: string[] };
  readonly supplied: { terms: string[]; marks: string[] };
  readonly words: string[];
  readonly sorts: Map<string, Sort>;
  /** A term read inside an arm is not in scope in another. */
  readonly inArm: Shared;
  /** Where the step has wordings, each term and mark is bound once, for their
   * `when`s to read by name in `named`. */
  readonly worded: boolean;
  readonly named: Map<string, Val>;
  /** A break's set of elements, by term, which its words may draw. */
  readonly brokeSets: Map<string, string>;
  /** The break that held, once a term of a break has read it. */
  brokeAt: string | null;
}

/** Emits one arm's `_says`, inside its `_arm` test where there are arms. */
function emitArm(site: SaysSite, v: SaysArm, arm: number | null): SaysVariant {
  const { t, says, tenv, body } = site;
  const a: ArmReading = {
    site,
    fields: { terms: [], marks: [] },
    supplied: { terms: [], marks: [] },
    words: [],
    sorts: new Map(),
    inArm: { made: new Map(site.shared.made) },
    worded: v.words.length > 1,
    named: new Map(site.sc),
    brokeSets: new Map(),
    brokeAt: null,
  };
  if (arm !== null) body.open(`if (_arm === ${arm}) {`);
  const terms = v.terms.map((x) => saidTerm(a, x));
  const marks = saidMarks(a, v);
  drawBrokeSets(t.id, v, a.brokeSets, marks, a.fields.marks);
  const own =
    tenv.factSays === undefined ? "" : `, facts: ${tenv.factSays.buffer}.slice()`;
  const wording = a.worded ? `, wording: ${armWording(a, v)}` : "";
  body.emit(
    `${arm !== null ? "" : "const "}_says = { ${arm !== null ? `arm: ${JSON.stringify(v.name)}, ` : ""}terms: { ${terms.join(", ")} }, marks: { ${marks.join(", ")} }${wording}${own}${says.witness ? ", witness: _w" : ""}${says.reads ? ", reads: _r" : ""} };`,
  );
  if (arm !== null) body.close();
  return {
    name: v.name,
    ...a.fields,
    sorts: a.sorts,
    words: a.words,
    worded: a.worded,
    supplied: a.supplied,
  };
}

function saidTerm(a: ArmReading, x: SaidTerm): string {
  if (x.spells === true) return spelledTerm(a, x);
  if (x.broke !== null) return brokeTerm(a, x.broke, x.name);
  if (x.supplied !== null) return suppliedField(a, x.supplied, "terms", x.name);
  return readField(a, x.expr as Expr, "terms", x.name);
}

/** The value a field of `sort` has where nothing holds it. */
function noneOf(sort: Sort): string {
  if (isArray(sort)) return "[]";
  if (sort.k === "bool") return "false";
  return sort.k === "elem" ? "-1" : "0";
}

/** A term or mark the arm reads off the board. */
function readField(
  a: ArmReading,
  e: Expr,
  group: "terms" | "marks",
  name: string,
): string {
  const { t, sc, tenv, body } = a.site;
  const r = compileExpr(e, sc, { ...tenv, shared: a.inArm }, body);
  if (group === "marks" && !isArray(r.sort))
    throw new CompileError(`${t.id}: says marks ${name} is not a set of elements`);
  const of = r.sort.k === "set" && r.sort.of.k === "elem" ? r.sort.of.e : "";
  // A role of one set is drawn by index, as squares are; an element of
  // {@link OFF_SQUARES} is not where a square is, so its sort is named, for
  // the engine to draw it where it lies.
  if (group === "marks" && OFF_SQUARES.has(of))
    throw new CompileError(
      `${t.id}: says marks ${name} is a set of ${of}s: name its sort, \`${name}: { ${of}: … }\``,
    );
  // A role of clues is marked where each is drawn, as a term naming one is,
  // and not at the square of the clue's index.
  if (group === "marks" && of.startsWith("clue "))
    a.site.clueMarks[name] = of.slice("clue ".length);
  // A set of values is a mask, which the words say as the values in it.
  const values = r.sort.k === "set" && r.sort.of.k === "num" && !isArray(r.sort);
  if (values) tenv.used.add("valuesOf");
  const said = (code: string): string => (values ? `valuesOf(${code})` : code);
  a.fields[group].push(`${name}: ${values ? "readonly number[]" : tsType(r.sort)};`);
  if (group === "terms") a.sorts.set(name, r.sort);
  // A set is a buffer the next binding refills.
  const code = isArray(r.sort) ? `${r.code}.slice()` : r.code;
  if (!a.worded) return `${name}: ${said(code)}`;
  const bound = `_sw_${name}`;
  body.emit(`const ${bound} = ${code};`);
  a.named.set(name, { code: bound, sort: r.sort });
  return `${name}: ${said(bound)}`;
}

/** What the game supplies is a placeholder here, which its hook for the
 * technique replaces; a wording's `when` cannot read it, for the wording is
 * chosen before the game supplies it. */
function suppliedField(
  a: ArmReading,
  kind: SuppliedKind,
  group: "terms" | "marks",
  name: string,
): string {
  const sort = suppliedSort(kind);
  a.fields[group].push(`${name}: ${tsType(sort)};`);
  if (kind !== "several") a.supplied[group].push(`${name}: ${tsType(sort)};`);
  if (group === "terms") a.sorts.set(name, sort);
  return `${name}: ${noneOf(sort)}`;
}

/** A term of a break (`{broke}`, `load.ts`) is read off the witness: whether
 * the break that held is this one, or its term where it is, the placeholder
 * elsewhere. */
function brokeTerm(
  a: ArmReading,
  b: NonNullable<SaidTerm["broke"]>,
  name: string,
): string {
  const { t, says, tenv, body } = a.site;
  if (!says.witness)
    throw new CompileError(
      `${t.id}: ${name} is a break's, read off a witness it does not say`,
    );
  const at = brokeAt(a);
  const sort = b.term === null ? BOOL : tenv.breaks.sorts.get(`${b.name}.${b.term}`);
  if (sort === undefined)
    throw new CompileError(
      `${t.id}: its witness never holds break ${b.name}, whose ${b.term} it says`,
    );
  a.fields.terms.push(`${name}: ${tsType(sort)};`);
  a.sorts.set(name, sort);
  const held = `${at}?.name === ${JSON.stringify(b.name)}`;
  const code =
    b.term === null
      ? held
      : `(${held} ? (${at}.says[${JSON.stringify(b.term)}] as ${tsType(sort)}) : ${noneOf(sort)})`;
  if (isArray(sort) && b.term !== null) a.brokeSets.set(name, `_sw_${name}`);
  if (!a.worded && !isArray(sort)) return `${name}: ${code}`;
  body.emit(`const _sw_${name} = ${code};`);
  a.named.set(name, { code: `_sw_${name}`, sort });
  return `${name}: _sw_${name}`;
}

/** The break that held, read once an arm. */
function brokeAt(a: ArmReading): string {
  if (a.brokeAt !== null) return a.brokeAt;
  const { t, tenv, body } = a.site;
  tenv.used.add("brokeAt");
  const at = Out.fresh("_bk");
  body.emit(
    `const ${at} = brokeAt(_w, ${JSON.stringify([...tenv.breaks.of.keys()])});`,
  );
  // Its words would say the last break's, with none of its terms.
  body.emit(
    `if (${at} === null) throw new Error(${JSON.stringify(`${t.id}: its witness holds no break`)});`,
  );
  a.brokeAt = at;
  return at;
}

/** The words a set of a spelled clue's records spell. */
function spelledTerm(a: ArmReading, x: SaidTerm): string {
  const { t, sc, tenv, body } = a.site;
  const r = compileExpr(x.expr as Expr, sc, { ...tenv, shared: a.inArm }, body);
  const of = r.sort.k === "set" && r.sort.of.k === "elem" ? r.sort.of.e : "";
  const kind = of.startsWith("clue ") ? of.slice("clue ".length) : "";
  const from = tenv.spelled?.[kind];
  if (from === undefined)
    throw new CompileError(
      `${t.id}: ${x.name} spells ${show(r.sort)}, no set of a spelled clue's records`,
    );
  a.site.readsClues.yes = true;
  a.fields.terms.push(`${x.name}: readonly string[];`);
  a.words.push(x.name);
  return `${x.name}: spelledWords(cl.${kind}, cl.${from.letters}, ${r.code})`;
}

/** The arm's marks, a field each role. */
function saidMarks(a: ArmReading, v: SaysArm): string[] {
  const marks: string[] = [];
  for (const role of new Set(v.marks.map((m) => m.role))) {
    const ofRole = v.marks.filter((m) => m.role === role);
    const [first] = ofRole;
    if (first.sort !== null) marks.push(sortedMark(a, role, ofRole));
    else if (first.expr === null)
      marks.push(suppliedField(a, "elements", "marks", role));
    else marks.push(readField(a, first.expr, "marks", role));
  }
  return marks;
}

/** A role holding several sorts is an object of a set by sort. A wording's
 * `when` reads each by the role and the sort, `outlineFace`. */
function sortedMark(a: ArmReading, role: string, ofRole: readonly SaidMark[]): string {
  const { t, sc, tenv, body } = a.site;
  const parts = ofRole.map((m) => {
    const r = compileExpr(m.expr as Expr, sc, { ...tenv, shared: a.inArm }, body);
    if (r.sort.k !== "set" || r.sort.of.k !== "elem" || r.sort.of.e !== m.sort)
      throw new CompileError(
        `${t.id}: says marks ${role} ${m.sort} is not a set of ${m.sort}s, but ${show(r.sort)}`,
      );
    const code = `${r.code}.slice()`;
    if (!a.worded) return { sort: m.sort, code };
    const name = `${role}${(m.sort as string).replace(/^./, (c) => c.toUpperCase())}`;
    body.emit(`const _sw_${name} = ${code};`);
    a.named.set(name, { code: `_sw_${name}`, sort: r.sort });
    return { sort: m.sort, code: `_sw_${name}` };
  });
  a.fields.marks.push(
    `${role}: { ${parts.map((p) => `${JSON.stringify(p.sort)}: readonly number[];`).join(" ")} };`,
  );
  return `${role}: { ${parts.map((p) => `${JSON.stringify(p.sort)}: ${p.code}`).join(", ")} }`;
}

/** The index of the wording that holds, each `when` read on the terms and
 * marks bound by name. */
function armWording(a: ArmReading, v: SaysArm): string {
  const { t, tenv, body } = a.site;
  return wordingIndex(
    v.words,
    `${t.id}: says${v.name === null ? "" : ` ${v.name}`}`,
    (e) => {
      readsSupplied(t.id, v, e);
      return compileExpr(e, a.named, { ...tenv, shared: a.inArm }, body);
    },
  );
}

/** Refuses a wording's `when` that reads a term the game supplies. */
function readsSupplied(id: string, v: SaysArm, e: Expr): void {
  const free = new Set<string>();
  freeNames(e, free, new Set());
  const name = v.terms.find((x) => x.supplied !== null && free.has(x.name))?.name;
  if (name !== undefined)
    throw new CompileError(
      `${id}: a wording's when reads ${name}, which is supplied after the wording is chosen: choose by {if ${name}: …} in the clause`,
    );
}

type FactSays = NonNullable<Env["factSays"]>;

const WORDING_FIELD = [
  "  /** The index of the wording that held (`STATED`). */",
  "  wording: number;",
];

/** The module's types for what a firing of a technique says: what each fact
 * has of its own, the step's terms and marks, and what the game supplies. */
export function saysDeclarations(
  id: string,
  says: Says,
  variants: readonly SaysVariant[],
  factSays: FactSays | null,
  saysType: string,
  suppliedType: string,
): string[] {
  const armed = variants[0].name !== null;
  return [
    ...(factSays === null ? [] : factDeclaration(factSays, saysType)),
    `/** What a step for a firing of it speaks of: its terms, and the elements it marks by role${armed ? "; the arm that holds says which way it reads" : ""}${factSays === null ? "" : "; and `facts`, what each of its facts has of its own"}. */`,
    ...(armed
      ? armedDeclaration(says, variants, factSays, saysType)
      : plainDeclaration(says, variants[0], factSays, saysType)),
    "",
    ...suppliedDeclaration(id, variants, suppliedType),
  ];
}

function factDeclaration(factSays: FactSays, saysType: string): string[] {
  return [
    `/** What a square the firing decides has of its own, read where it is made. */`,
    `export interface ${saysType}Fact {`,
    ...(factSays.says.words.length > 1 ? WORDING_FIELD : []),
    `  terms: { ${factSays.fields.terms.join(" ")} };`,
    `  marks: { ${factSays.fields.marks.join(" ")} };`,
    "}",
    "",
  ];
}

function plainDeclaration(
  says: Says,
  v: SaysVariant,
  factSays: FactSays | null,
  saysType: string,
): string[] {
  return [
    `export interface ${saysType} {`,
    `  terms: { ${v.terms.join(" ")} };`,
    `  marks: { ${v.marks.join(" ")} };`,
    ...(v.worded ? WORDING_FIELD : []),
    ...(factSays === null ? [] : [`  facts: ${saysType}Fact[];`]),
    ...(says.witness ? ["  witness: Witness | null;"] : []),
    ...(says.reads ? ["  reads: Reads;"] : []),
    "}",
  ];
}

function armedDeclaration(
  says: Says,
  variants: readonly SaysVariant[],
  factSays: FactSays | null,
  saysType: string,
): string[] {
  const rest = `${factSays === null ? "" : `; facts: ${saysType}Fact[]`}${says.witness ? "; witness: Witness | null" : ""}${says.reads ? "; reads: Reads" : ""}`;
  return [
    `export type ${saysType} =`,
    ...variants.map(
      (v) =>
        `  | { arm: ${JSON.stringify(v.name)}; terms: { ${v.terms.join(" ")} }; marks: { ${v.marks.join(" ")} }${v.worded ? "; wording: number" : ""}${rest} }`,
    ),
    ";",
  ];
}

/** What the game's hook supplies. It supplies a technique's terms whichever
 * arm held, so every arm supplies the same. */
function suppliedDeclaration(
  id: string,
  variants: readonly SaysVariant[],
  suppliedType: string,
): string[] {
  const [first] = variants;
  const key = JSON.stringify(first.supplied);
  if (variants.some((v) => JSON.stringify(v.supplied) !== key))
    throw new CompileError(
      `${id}: its arms supply different terms or marks: declare what the game supplies on its says, for every arm`,
    );
  const { terms, marks } = first.supplied;
  if (terms.length + marks.length === 0) return [];
  return [
    "/** What the game's hook for it supplies: the terms and marks it declares `supplied`. */",
    `export interface ${suppliedType} {`,
    ...(terms.length === 0 ? [] : [`  terms: { ${terms.join(" ")} };`]),
    ...(marks.length === 0 ? [] : [`  marks: { ${marks.join(" ")} };`]),
    "}",
    "",
  ];
}
