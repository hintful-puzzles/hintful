/**
 * One-off: writes a `*.description.yaml` as the TypeScript module beside it
 * that builds the same tree. `describe/converted.test.ts` holds the two equal.
 * Deleted with the YAML.
 *
 * `node scripts/convert-descriptions.ts src/games/mines/mines.description.yaml …`
 */

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, relative } from "node:path";
import { isMap, isScalar, parseDocument, visit, parse as yaml } from "yaml";
import {
  type Binder,
  type Expr,
  isTree,
  parse,
  parseBinders,
} from "../src/describe/expr.ts";
import { KINDS } from "../src/describe/kinds.ts";
import { treesOf } from "../src/describe/load.ts";
import { parseClause } from "../src/language/clause-notation.ts";
import { type Clause, isClause, type Piece } from "../src/language/narration.ts";

type Obj = Record<string, unknown>;

const root = new URL("..", import.meta.url).pathname;

const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isBinders = (v: unknown): v is Binder[] =>
  Array.isArray(v) && v.length > 0 && v.every((b) => isTree((b as Binder | null)?.of));

/** The modules of the language a name is imported from. */
const MODULES: Record<string, readonly string[]> = {
  builtins: [
    ...new Set(
      [
        ...readFileSync(`${root}src/language/builtins.ts`, "utf8").matchAll(
          /export (?:const|function) (\w+)/g,
        ),
      ].map((m) => m[1]),
    ),
  ],
  term: [
    "all",
    "any",
    "call",
    "from",
    "filling",
    "name",
    "not",
    "num",
    "rule",
    "setOf",
    "told",
    "withPlace",
    "Term",
    "Cell",
    "Bool",
    "Num",
    "SetOf",
    "List",
  ],
  say: [
    "say",
    "noun",
    "ring",
    "outline",
    "stripes",
    "strand",
    "strike",
    "numeral",
    "piece",
    "spelled",
    "article",
    "either",
    "shown",
    "has",
    "when",
    "oneOf",
    "firstFit",
    "plural",
    "derived",
    "derivedEach",
    "Words",
    "marked",
    "broke",
    "Ref",
  ],
  game: ["game", "parameter", "clue", "clues", "its", "define", "ClueKind"],
  kinds: ["count", "loop", "one", "area", "peer", "sum"],
  help: ["controls", "hintMarks"],
};
const TYPES: ReadonlySet<string> = new Set([
  "Term",
  "Cell",
  "Bool",
  "Num",
  "SetOf",
  "List",
  "ClueKind",
  "Words",
  "Ref",
]);
const RESERVED = [
  "if",
  "in",
  "of",
  "for",
  "do",
  "new",
  "var",
  "let",
  "const",
  "this",
  "with",
  "default",
  "export",
  "import",
  "switch",
  "case",
  "void",
  "true",
  "false",
  "null",
];

/** The sort of a definition's parameter, by its name, and where a game's
 * differs, under `game.definition.parameter`. */
const PARAMS: Record<string, string> = {
  a: "Cell",
  b: "Cell",
  c: "Cell",
  o: "Cell",
  X: 'Term<SetOf<"cell">>',
  f: 'Term<"face">',
  k: "Num",
};
const OVERRIDES: Record<string, string> = {
  "mines.open.S": 'Term<SetOf<"cell">>',
  "loopy.open.S": 'Term<SetOf<"edge">>',
  "loopy.bare.a": 'Term<"angle">',
  "loopy.holds.S": 'Term<SetOf<"edge">>',
};

/** The sorts the compiler gave each definition parameter where it is called,
 * under `game.definition.parameter`. */
const SEEN: Record<string, string[]> = process.env["SORTS"]
  ? JSON.parse(readFileSync(process.env["SORTS"], "utf8"))
  : {};

interface Sorted {
  k: string;
  e?: string;
  of?: Sorted;
}

/** The type a compiled sort is written as. */
function typeOf(sort: Sorted, places: ReadonlyMap<string, string>): string {
  if (sort.k === "num" || sort.k === "int") return "Num";
  if (sort.k === "bool") return "Bool";
  if (sort.k === "list") return "List";
  if (sort.k === "fill") return 'Term<"fill">';
  if (sort.k === "set")
    return `Term<SetOf<${JSON.stringify(elementOf(sort.of as Sorted, places))}>>`;
  return sort.e === "cell"
    ? "Cell"
    : `Term<${JSON.stringify(elementOf(sort, places))}>`;
}

/** A compiled sort as a term's sort argument, as `name<S>` takes it. */
function sortOf(sort: Sorted, places: ReadonlyMap<string, string>): string {
  if (sort.k === "set") return `SetOf<${sortOf(sort.of as Sorted, places)}>`;
  if (sort.k === "none") return "never";
  return JSON.stringify(elementOf(sort, places));
}

function elementOf(sort: Sorted, places: ReadonlyMap<string, string>): string {
  if (sort.k !== "elem") return sort.k === "int" ? "num" : sort.k;
  const [head, kind] = (sort.e as string).split(" ");
  return head === "clue" ? `clue ${places.get(kind)}` : (sort.e as string);
}

/** The sort of a name no description declares. */
const GLOBALS: Record<string, string> = {
  cells: 'SetOf<"cell">',
  faces: 'SetOf<"face">',
  edges: 'SetOf<"edge">',
  none: "never",
  true: '"bool"',
  angles: 'SetOf<"angle">',
};

/** The sort of a function no description declares, where it is not a number. */
const CALLS: Record<string, string> = {
  corner: 'SetOf<"num">',
  pair: 'SetOf<"num">',
};

const METHODS: Record<string, string> = {
  "=": "eq",
  "!=": "ne",
  "<": "lt",
  "<=": "le",
  ">": "gt",
  ">=": "ge",
  "+": "plus",
  "-": "minus",
  "*": "times",
  "/": "over",
  mod: "mod",
  implies: "implies",
  iff: "iff",
  in: "in",
  notin: "notIn",
  subset: "subsetOf",
};

/** What a formula's names stand for where it is written. */
type Env = ReadonlyMap<string, string>;

/** The names of `env` read while `write` runs. */
function reading(env: Env, write: (env: Env) => string): [string, string[]] {
  const read = new Set<string>();
  const watched = new Map(env);
  watched.get = (k) => {
    const v = env.get(k);
    if (v !== undefined) read.add(k);
    return v;
  };
  const out = write(watched);
  return [out, [...env.keys()].filter((k) => read.has(k))];
}

/** `({ a, b }) => body`, naming only the variables the body reads. */
function lambda(env: Env, write: (env: Env) => string): string {
  const [body, used] = reading(env, write);
  const names = used.map((k) => (env.get(k) === k ? k : `${k}: ${env.get(k)}`));
  const arrow = body.startsWith("{") ? `(${body})` : body;
  return `(${names.length === 0 ? "" : `{ ${names.join(", ")} }`}) => ${arrow}`;
}

const pair = (k: string, v: string): string => (k === v ? k : `${k}: ${v}`);
const quoted = (s: string): string => JSON.stringify(s);
const key = (k: string): string =>
  /^[A-Za-z_]\w*$/.test(k) || /^\d+$/.test(k) ? k : quoted(k);
const escaped = (s: string): string =>
  s.replaceAll("\\", "\\\\").replaceAll("`", "\\`").replaceAll("${", "\\${");

/** Every name a tree binds, which no import or constant may take. */
function bound(v: unknown, into: Set<string>): void {
  if (isBinders(v)) for (const b of v) into.add(b.name);
  if (Array.isArray(v)) for (const x of v) bound(x, into);
  else if (isObj(v)) for (const x of Object.values(v)) bound(x, into);
}

class Writer {
  readonly game: string;
  readonly taken: Set<string>;
  /** Names binders and lambdas take. */
  readonly binders: Set<string>;
  readonly imports = new Map<string, string>();
  readonly consts: string[] = [];
  readonly hoisted = new Map<string, string>();
  readonly shared = new Map<string, string>();
  readonly sharedRead = new Set<string>();
  /** The constant of each size. */
  readonly declared = new Map<string, string>();
  /** The constant of each definition, which may share a size's name. */
  readonly defined = new Map<string, string>();
  /** What the description reads by a call, so no built-in of the name is. */
  readonly layers = new Set<string>();
  /** The words a placement takes, for one a variation adds. */
  placing: Words | null = null;
  readonly defines = new Map<string, readonly string[]>();
  /** The constant each clue kind is declared as. */
  readonly clueKinds = new Map<string, string>();
  /** The clue kinds that read a definition, whose types are stated. */
  readonly cyclic = new Set<string>();
  /** The sort of each clue kind's places. */
  readonly places = new Map<string, string>();
  /** Each phrase's expression, given what the names stand for. */
  readonly said = new Map<string, (env: Env) => string>();

  constructor(game: string, binders: Set<string>) {
    this.game = game;
    this.binders = binders;
    this.taken = new Set([...binders, ...RESERVED]);
  }

  /** The local name of `name`, imported from `module` where two have it. */
  use(name: string, module?: string): string {
    const from =
      module ?? Object.keys(MODULES).find((m) => MODULES[m].includes(name)) ?? "";
    const id = `${from}:${name}`;
    const known = this.imports.get(id);
    if (known !== undefined) return known;
    let as = name;
    for (let i = 0; this.taken.has(as); i++)
      as = i === 0 ? `${name}Of` : `${name}Of${i}`;
    this.taken.add(as);
    this.imports.set(id, as);
    return as;
  }

  fresh(name: string, suffix: string): string {
    const base = name.replace(/\W/g, "_");
    const words = new Set(Object.values(MODULES).flat());
    let as = base;
    for (let i = 0; this.taken.has(as) || words.has(as); i++)
      as = i === 0 ? `${base}${suffix}` : `${base}${suffix}${i}`;
    this.taken.add(as);
    return as;
  }

  /** A constant for a name no lambda binds, stated once at the top. */
  free(name: string, sort: string | null): string {
    const id = `${name}:${sort}`;
    let as = this.hoisted.get(id);
    if (as === undefined) {
      // The board's own sets keep their names free for the functions.
      as = ["cells", "faces", "edges", "angles"].includes(name)
        ? this.fresh(`all${name[0].toUpperCase()}${name.slice(1)}`, "Name")
        : this.fresh(name, "Name");
      this.hoisted.set(id, as);
      this.consts.push(`const ${as} = ${this.nameOf(name, sort)};`);
    }
    return as;
  }

  /** The sort the compiler gave the name or call `name`, where it gave one. */
  seen(kind: "name" | "call", name: string): string | null {
    const found = SEEN[`${kind}:${this.game}.${name}`];
    if (found === undefined || found.length !== 1) return null;
    const sort = sortOf(JSON.parse(found[0]), this.places);
    if (sort.includes("SetOf")) this.use("SetOf");
    return sort;
  }

  nameOf(name: string, known: string | null): string {
    // A name the compiler gave no one sort stands wherever one is wanted.
    const sort = this.seen("name", name) ?? known ?? "never";
    const typed = `<${sort}>`;
    if (sort?.startsWith("SetOf")) this.use("SetOf");
    return `${this.use("name")}${typed}(${quoted(name)})`;
  }

  // Formulas.

  /** `e` where a term or a number may stand. */
  arg(e: Expr, env: Env): string {
    if (e.k === "num") return `${e.v}`;
    if (e.k === "neg" && e.of.k === "num") return `-${e.of.v}`;
    return this.formula(e, env);
  }

  formula(e: Expr, env: Env): string {
    switch (e.k) {
      case "num":
        return `${this.use("num")}(${e.v})`;
      case "name": {
        const found =
          env.get(e.name) ??
          this.declared.get(e.name) ??
          (this.defines.get(e.name)?.length === 0
            ? this.defined.get(e.name)
            : undefined) ??
          this.clueKinds.get(e.name);
        if (found !== undefined) return found;
        // A mark's own place, as a clue's statement reads it.
        if (e.name === "at") return `${this.use("its")}.at`;
        const marked = /^(outline|stripes|ring|strand|strike)[A-Z]/.test(e.name);
        const sort = marked ? "SetOf<never>" : (GLOBALS[e.name] ?? null);
        return this.free(e.name, sort);
      }
      case "call":
        return this.call(e, env);
      case "set":
        return `${this.use("setOf")}${e.elems.every((x) => x.k === "num") ? '<"num">' : ""}(${e.elems.map((x) => this.arg(x, env)).join(", ")})`;
      case "size":
        return `${this.formula(e.of, env)}.size`;
      case "not":
        return `${this.use("not")}(${this.formula(e.of, env)})`;
      case "neg":
        return e.of.k === "num"
          ? `${this.use("num")}(-${e.of.v})`
          : `${this.formula(e.of, env)}.neg()`;
      case "bin":
        return this.binary(e, env);
      case "with":
        return `${this.use("withPlace")}(${this.formula(e.cell, env)}, ${this.arg(e.value, env)}, ${this.formula(e.body, env)})`;
      case "quant":
        return this.quantified(e, env);
      case "agg":
        return this.aggregate(e, env);
    }
  }

  binary(e: Extract<Expr, { k: "bin" }>, env: Env): string {
    if (e.op === "and" || e.op === "or") {
      const each: Expr[] = [];
      let left: Expr = e;
      while (left.k === "bin" && left.op === e.op) {
        each.unshift(left.b);
        left = left.a;
      }
      each.unshift(left);
      const fn = this.use(e.op === "and" ? "all" : "any");
      return `${fn}(${each.map((x) => this.formula(x, env)).join(", ")})`;
    }
    const sets = e.op === "in" || e.op === "notin" || e.op === "subset";
    const b = sets ? this.formula(e.b, env) : this.arg(e.b, env);
    return `${this.formula(e.a, env)}.${METHODS[e.op]}(${b})`;
  }

  quantified(e: Extract<Expr, { k: "quant" }>, env: Env): string {
    const [b] = e.binders;
    const method = e.q === "forall" ? "every" : "some";
    if (e.binders.length === 1 && b.kind === "in" && b.where === null)
      return `${this.formula(b.of, env)}.${method}(${this.one(b.name, e.body, env)})`;
    const [group, vars] = this.group(e.binders, env);
    return `${group}.${method}(${this.over(vars, env, (v) => this.formula(e.body, v))})`;
  }

  one(name: string, body: Expr, env: Env): string {
    const inner = extend(env, name, name);
    const written = this.formula(body, inner);
    return `(${mentions(written, name) ? name : `_${name}`}) => ${written}`;
  }

  aggregate(e: Extract<Expr, { k: "agg" }>, env: Env): string {
    if (e.where !== null) throw new Error(`an ${e.fn} with its own where`);
    const method = this.method(e, env);
    if (method !== null) return method;
    const [group, vars] = this.group(e.binders, env);
    const last = e.binders[e.binders.length - 1].name;
    switch (e.fn) {
      case "count":
        if (e.term !== null) throw new Error("a count with a term");
        return `${group}.count()`;
      case "common": {
        const terms = (e.term as Extract<Expr, { k: "set" }>).elems;
        return `${group}.common(${this.over(vars, env, (v) => `[${terms.map((t) => this.formula(t, v)).join(", ")}] as const`)})`;
      }
      case "the":
        throw new Error("the of several binders");
      default: {
        const term: Expr = e.term ?? { k: "name", name: last };
        return `${group}.${e.fn}(${this.over(vars, env, (v) => this.formula(term, v))})`;
      }
    }
  }

  /** An aggregate of one binder, as the method on its set, where there is one. */
  method(e: Extract<Expr, { k: "agg" }>, env: Env): string | null {
    const [b] = e.binders;
    if (e.binders.length > 1 || b.kind !== "in" || b.from !== undefined) return null;
    const of = this.formula(b.of, env);
    const own = e.term?.k === "name" && e.term.name === b.name;
    const by = (fn: string, body: Expr): string =>
      `${of}.${fn}(${this.one(b.name, body, env)})`;
    if (b.where !== null) {
      if ((e.fn === "count" || e.fn === "the") && e.term === null)
        return by(e.fn, b.where);
      return e.fn === "set" && own ? by("where", b.where) : null;
    }
    if (e.fn === "set") return own || e.term === null ? null : by("map", e.term);
    if (e.fn === "distinct" || e.fn === "word") return by(e.fn, e.term as Expr);
    if (["sum", "prod", "min", "max"].includes(e.fn))
      return by(e.fn, e.term ?? { k: "name", name: b.name });
    return null;
  }

  call(e: Extract<Expr, { k: "call" }>, env: Env): string {
    const [first] = e.args;
    const args = (): string => e.args.map((a) => this.arg(a, env)).join(", ");
    const defined = this.defined.get(e.fn);
    if (defined !== undefined && this.defines.get(e.fn)?.length !== 0)
      return `${defined}(${args()})`;
    const kind = first?.k === "name" ? this.clueKinds.get(first.name) : undefined;
    if (e.fn === "clue" && kind !== undefined)
      return `${kind}.at(${e.args
        .slice(1)
        .map((a) => this.arg(a, env))
        .join(", ")})`;
    if (e.fn === "clues" && kind !== undefined) return `${this.use("clues")}(${kind})`;
    const filled = env.get(e.fn);
    if (filled !== undefined) return `${filled}.of(${args()})`;
    if (MODULES["builtins"].includes(e.fn) && !this.layers.has(e.fn))
      return `${this.use(e.fn, "builtins")}(${args()})`;
    const sort = this.seen("call", e.fn) ?? CALLS[e.fn] ?? "never";
    if (sort.startsWith("SetOf")) this.use("SetOf");
    return `${this.use("call")}<${sort}>(${quoted(e.fn)}, ${args()})`;
  }

  /** A group of binders, and what its variables are called after them. */
  group(binders: readonly Binder[], env: Env): [string, Env] {
    let vars: Env = new Map();
    let out = "";
    binders.forEach((b, i) => {
      const set = (scope: Env): string =>
        `{ ${key(b.name)}: ${this.formula(b.of, scope)} }`;
      const mark = b.from === undefined ? "" : `, ${quoted(b.from)}`;
      if (i > 0)
        out += `.${b.kind}(${lambda(vars, (v) => set(overlay(env, vars, v)))}${mark})`;
      else if (b.kind === "in") out = `${this.use("from")}(${set(env)})`;
      else if (b.kind === "fill") out = `${this.use("filling")}(${set(env)}${mark})`;
      else out = `${this.use("from")}({}).let(() => (${set(env)}))`;
      vars = new Map(vars).set(b.name, b.name);
      const where = b.where;
      if (where !== null)
        out += `.where(${lambda(vars, (v) => this.formula(where, overlay(env, vars, v)))})`;
    });
    return [out, vars];
  }

  /** `({ a }) => …` over what `group` bound, with `env` around it. */
  over(vars: Env, env: Env, write: (env: Env) => string): string {
    return lambda(vars, (bound) => write(overlay(env, vars, bound)));
  }

  // Sentences.

  /** A sentence's reference to `name`. */
  reference(name: string, env: Env, mark = false): string {
    const found = env.get(name);
    if (found !== undefined) return found;
    if (name === "noun") return this.use("noun");
    if (name === "broke") return this.use("broke");
    return mark ? `${this.use("marked")}(${quoted(name)})` : this.nameOf(name, null);
  }

  words(clause: Clause, env: Env): string {
    if (clause.length === 0) return '""';
    const [first] = clause;
    if (clause.length === 1 && "text" in first) return quoted(first.text);
    if (clause.length === 1 && "name" in first && first.role === null)
      if (!this.said.has(first.name))
        return `${this.use("say")}\`\${${this.slot(first, env)}}\``;
    return this.sentence(clause, env);
  }

  sentence(clause: Clause, env: Env): string {
    if (clause.length === 1) {
      const [p] = clause;
      if (!("text" in p)) return this.slot(p, env);
    }
    const parts = clause.map((p) =>
      "text" in p ? { text: p.text } : { slot: this.slot(p, env) },
    );
    const flat = parts
      .map((p) => ("text" in p ? escaped(p.text as string) : `\${${p.slot}}`))
      .join("");
    const say = this.use("say");
    if (flat.length < 70 || /^\s|\s$/.test(flat)) return `${say}\`${flat}\``;
    let line = 0;
    let out = "";
    for (const p of parts) {
      if (!("text" in p)) {
        const slot = p.slot as string;
        const long = slot.length > 60;
        out += long ? `\${\n${slot}\n}` : `\${${slot}}`;
        line = long ? 1 : line + slot.length + 3;
        continue;
      }
      // Break at a single space, which `say` reads a line's end back as.
      const text = escaped(p.text as string);
      for (let i = 0; i < text.length; i++) {
        const next = /^\S*/.exec(text.slice(i + 1))?.[0].length ?? 0;
        const single = text[i] === " " && text[i - 1] !== " " && text[i + 1] !== " ";
        if (single && line > 0 && line + next > 68) {
          out += "\n";
          line = 0;
        } else {
          out += text[i];
          line++;
        }
      }
    }
    return `${say}\`\n${out}\n\``;
  }

  slot(p: Extract<Piece, { name: string }>, env: Env): string {
    if (p.derived !== undefined) {
      const { derived: _, ...ref } = p;
      return `${this.use(p.derived === "each" ? "derivedEach" : "derived")}(${this.slot(ref, env)})`;
    }
    const numbered = /^\d+$/.test(p.name) ? p.name : null;
    const marks = ["ring", "outline", "stripes", "strand", "strike"];
    const ref = (): string => this.reference(p.name, env, marks.includes(p.role ?? ""));
    const forms = (p.words ?? []).map((w) => this.words(w, env));
    const of = (fn: string, ...args: string[]): string =>
      `${this.use(fn)}(${args.join(", ")})`;
    switch (p.role) {
      case null:
        return this.said.get(p.name)?.(env) ?? ref();
      case "ring":
      case "outline":
      case "stripes":
      case "strand":
      case "strike":
        return `${this.use(p.role, "say")}(${[...(p.name === "" ? [] : [numbered ?? ref()]), ...forms].join(", ")})`;
      case "numeral":
      case "piece":
      case "spelled":
      case "either":
        return of(p.role, ref());
      case "a":
        return of("article", ref());
      case "shown":
        return of("shown", ref(), ...forms);
      case "has":
        return of("has", numbered ?? ref(), ...forms);
      case "if":
        return of("when", ref(), ...forms);
      case "or":
        return of("oneOf", ref(), ...forms);
      case "fit":
        return of("firstFit", ...forms);
      case "count":
        return of("plural", ref(), ...forms);
      default:
        throw new Error(`no builder for the role ${p.role}`);
    }
  }

  // The data around them.

  data(v: unknown, env: Env): string {
    if (isTree(v)) return this.formula(v as Expr, env);
    if (isBinders(v)) return this.group(v, env)[0];
    if (isClause(v)) return this.sentence(v, env);
    if (Array.isArray(v)) return `[${v.map((x) => this.data(x, env)).join(", ")}]`;
    if (isObj(v) && typeof v["kind"] === "string" && v["kind"].includes("."))
      return placement(this, v, this.placing as Words);
    if (isObj(v)) return this.object(v, env);
    if (typeof v !== "string") return JSON.stringify(v);
    const shared = this.shared.get(v);
    if (shared !== undefined) {
      this.sharedRead.add(shared);
      return shared;
    }
    if (v === "{{controls}}" || v === "{{hint-marks}}") return quoted(v);
    if (!v.includes("\n")) return quoted(v);
    const prose = escaped(v)
      .replaceAll("{{controls}}", () => `\${${this.use("controls")}}`)
      .replaceAll("{{hint-marks}}", () => `\${${this.use("hintMarks")}}`);
    return `\`${prose}\``;
  }

  object(v: Obj, env: Env): string {
    const scoped = isBinders(v["for"]) ? v["for"] : null;
    if (scoped !== null) return this.rule(v, scoped, env);
    // A walk's step states each term's sort, and words that read it by name.
    const terms = v["terms"];
    const step =
      isObj(terms) &&
      Object.keys(terms).some((k) => !env.has(k)) &&
      Object.values(terms).every((x) => typeof x === "string");
    if (step) return this.says(v, env);
    const entries = Object.entries(v).map(([k, x]) =>
      env.get(k) === k &&
      isTree(x) &&
      (x as Expr).k === "name" &&
      (x as { name: string }).name === k
        ? k
        : pair(key(k), this.data(x, env)),
    );
    return `{ ${entries.join(", ")} }`;
  }

  /** An object that states something over the variables its `for` binds. */
  rule(v: Obj, binders: Binder[], env: Env): string {
    const [group, vars] = this.group(binders, env);
    const head: string[] = [];
    const body: Obj = {};
    let after = false;
    for (const [k, x] of Object.entries(v)) {
      if (k === "for") {
        head.push(`for: ${group}`);
        after = true;
      } else if (after) body[k] = x;
      else head.push(`${key(k)}: ${this.data(x, env)}`);
    }
    const written = this.over(vars, env, (all) => this.saying(body, all));
    return `${this.use("rule")}({ ${head.join(", ")} }, ${written})`;
  }

  /** `body`, a technique's statement and words. */
  saying(body: Obj, env: Env): string {
    const entries = Object.entries(body).map(([k, x]) =>
      k === "says" && isObj(x)
        ? `says: ${this.says(x, env)}`
        : `${key(k)}: ${this.data(x, env)}`,
    );
    return `{ ${entries.join(", ")} }`;
  }

  /** A technique's or a step's words, its terms named where its own variables
   * do not name them already. */
  says(says: Obj, env: Env): string {
    const { terms, ...rest } = says;
    if (!isObj(terms)) return this.object(says, env);
    const named: Env = new Map(
      Object.keys(terms)
        .filter((k) => !env.has(k))
        .map((k) => [k, k]),
    );
    const [body, read] = reading(named, (bound) =>
      this.object(rest, overlay(env, named, bound)),
    );
    const stated = this.data(terms, env);
    if (read.length === 0)
      return body === "{  }"
        ? `{ terms: ${stated} }`
        : `{ terms: ${stated}, ${body.slice(1)}`;
    return `${this.use("told")}(${stated}, ({ ${read.join(", ")} }) => (${body}))`;
  }
}

/** `env` with `name` called `as`, reading the rest through `env`. */
function extend(env: Env, name: string, as: string): Env {
  const out = new Map(env).set(name, as);
  out.get = (k) => (k === name ? as : env.get(k));
  return out;
}

/** `env` with each of `vars` called what `bound` calls it, read through both so
 * that a lambda learns which it reads. */
function overlay(env: Env, vars: Env, bound: Env): Env {
  const out = new Map([...env, ...vars]);
  out.get = (k) => (vars.has(k) ? bound.get(k) : env.get(k));
  return out;
}

// Kinds of rule.

/** The parameters each kind reads of a game's words. */
const TAKES: Record<string, readonly string[]> = {
  "count.met": [
    "set",
    "need",
    "rest",
    "restMove",
    "has",
    "restWord",
    "restLater",
    "zero",
    "unit",
    "items",
    "mark",
    "marks",
  ],
  "count.exact": [
    "set",
    "need",
    "fill",
    "fillMove",
    "fillWord",
    "fillLater",
    "slots",
    "unit",
    "items",
    "mark",
    "marks",
  ],
  "count.both": [
    "set",
    "need",
    "rest",
    "restMove",
    "has",
    "restWord",
    "restLater",
    "zero",
    "fill",
    "fillMove",
    "fillWord",
    "fillLater",
    "slots",
    "unit",
    "items",
    "mark",
    "marks",
  ],
  "count.compare": [
    "openA",
    "openB",
    "least",
    "most",
    "fill",
    "rest",
    "fillMove",
    "restMove",
    "fillWord",
    "restWord",
    "outsideA",
    "outsideB",
  ],
  "loop.early": [
    "elsewhere",
    "edge",
    "marks",
    "line",
    "off",
    "offWords",
    "edgeWords",
    "lineNoun",
    "leaves",
    "blockWord",
  ],
  "loop.closed": ["lines", "more"],
  "one.cell": ["square", "options", "move"],
  "area.must": [],
  "area.grow": [],
  "area.over": [],
  "area.short": [],
  "area.far": [],
  "peer.placed": ["peer", "move"],
  "sum.last": ["set", "total"],
  "sum.sets": ["set", "total"],
};
/** What each kind binds after the group, which its `says` may read. */
const BINDS: Record<string, readonly string[]> = {
  "count.met": ["n"],
  "count.exact": ["n", "m"],
  "count.both": ["n", "m"],
  "count.compare": ["by", "RA"],
  "loop.early": ["L", "e", "G"],
  "loop.closed": [],
  "one.cell": ["U"],
  "area.must": [],
  "area.grow": [],
  "area.over": [],
  "area.short": [],
  "area.far": [],
  "peer.placed": [],
  "sum.last": ["n", "c"],
  "sum.sets": [],
};
const CLAUSE_PARAMS: ReadonlySet<string> = new Set([
  "has",
  "restWord",
  "restLater",
  "fillWord",
  "fillLater",
  "slots",
  "unit",
  "items",
  "offWords",
  "edgeWords",
  "lineNoun",
  "leaves",
  "blockWord",
  "outsideA",
  "outsideB",
]);
const CLAUSE_KEYS: ReadonlySet<string> = new Set([
  "aim",
  "answers",
  "look",
  "follows",
  "move",
  "effect",
  "again",
  "later",
]);

/** A part of a placement's `says` as written, parsed. */
function parsedSays(v: unknown, k: string | null): unknown {
  if (Array.isArray(v)) return v.map((x) => parsedSays(x, null));
  if (isObj(v)) {
    if (k === "terms")
      return Object.fromEntries(
        Object.entries(v).map(([n, x]) => [n, typeof x === "string" ? parse(x) : x]),
      );
    if (k === "marks") return marks(v);
    return Object.fromEntries(Object.entries(v).map(([n, x]) => [n, parsedSays(x, n)]));
  }
  if (typeof v !== "string") return v;
  if (k !== null && CLAUSE_KEYS.has(k)) return parseClause(v);
  if (k === "when") return parse(v);
  return v;
}

function marks(v: unknown): unknown {
  if (typeof v === "string") return parse(v);
  if (!isObj(v)) return v;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, marks(x)]));
}

interface Words {
  /** The game's `kindWords`, and the constant that states them. */
  words: Obj;
  group: Binder[] | null;
  /** The constants a placement spreads, and the variables they take. */
  groupName: string | null;
}

function param(w: Writer, p: string, v: unknown, env: Env): string {
  if (p === "mark" || p === "line") {
    const [role, over] = (v as string).split(" ");
    const words = w.use("Words");
    const args = [
      ...(over === undefined ? [] : [`${w.use("marked")}(${quoted(over)})`]),
      "words",
    ];
    return `(words: ${words}) => ${w.use(role, "say")}(${args.join(", ")})`;
  }
  if (p === "rest" || p === "fill") return JSON.stringify(v);
  if (p === "peer") return w.group(parseBinders(v as string), env)[0];
  if (CLAUSE_PARAMS.has(p)) return w.words(parseClause(v as string), env);
  if (p === "marks") return w.data(marks(v), env);
  if (p === "lines" || p === "more") {
    const def = w.defined.get(v as string);
    if (def === undefined) throw new Error(`${p}: ${v} is no definition`);
    return def;
  }
  if (typeof v !== "string") throw new Error(`${p}: ${JSON.stringify(v)}`);
  if (p.endsWith("Move")) throw new Error(`${p}: a move is not converted yet`);
  return w.formula(parse(v), env);
}

/** A placement's `with`: its own parameters over the game's words. */
function withArgs(w: Writer, kind: string, words: Words, own: Obj, vars: Env): string {
  const inherited = Object.fromEntries(
    Object.entries(words.words).filter(
      ([p]) =>
        TAKES[kind].includes(p) && !(p in own) && !(p === "zero" && own[p] === "false"),
    ),
  );
  const args: Obj = { ...inherited, ...own };
  if (args["zero"] === "false") delete args["zero"];
  return lambda(vars, (bound) => {
    const env = overlay(new Map(), vars, bound);
    const entries = Object.entries(args).map(
      ([p, v]) => `${p}: ${param(w, p, v, env)}`,
    );
    return `{ ${entries.join(", ")} }`;
  });
}

function saysOfPlacement(
  w: Writer,
  kind: string,
  says: Obj | null,
  terms: Obj,
  vars: Env,
): string | null {
  const merged: Obj = { ...says };
  if (Object.keys(terms).length > 0) merged["terms"] = terms;
  if (Object.keys(merged).length === 0) return null;
  const parsed = parsedSays(merged, null) as Obj;
  const all: Env = new Map([...vars, ...BINDS[kind].map((n) => [n, n] as const)]);
  return lambda(all, (bound) => w.says(parsed, overlay(new Map(), all, bound)));
}

/** What a placement of `kind` binds: the group it states, the variables of
 * the group, and those its parameters and words read. */
function bindingsOf(
  w: Writer,
  kind: string,
  binders: Binder[] | null,
  words: Words,
  ownGroup: unknown,
): { group: string; vars: Env; loopVars: Env } {
  let group = "";
  let vars: Env = new Map();
  if (binders !== null && !/^(loop|area)\./.test(kind)) {
    const [written] = w.group(binders, new Map());
    group =
      ownGroup === undefined && words.groupName !== null
        ? `${words.groupName}()`
        : written;
    vars = new Map(binders.map((b) => [b.name, b.name]));
  }
  // Every square is `one.cell`'s group where the game binds none.
  if (kind === "one.cell" && binders === null) vars = new Map([["c", "c"]]);
  if (kind === "peer.placed" && binders === null)
    vars = new Map([
      ["c", "c"],
      ["n", "n"],
    ]);
  const loopVars: Env =
    kind === "loop.early"
      ? new Map(BINDS[kind].map((n) => [n, n]))
      : kind === "one.cell"
        ? new Map([...vars, ["U", "U"]])
        : vars;
  return { group, vars, loopVars };
}

function placement(w: Writer, t: Obj, words: Words): string {
  if (TAKES[t["kind"] as string] === undefined)
    throw new Error(`no builder for the kind ${t["kind"]}`);
  const {
    kind,
    with: given = {},
    says,
    ...placing
  } = t as Obj & {
    kind: string;
    with?: Obj;
    says?: Obj | false;
  };
  const { terms: ownTerms, group: ownGroup, ...own } = given;
  const binders =
    ownGroup === undefined ? words.group : parseBinders(ownGroup as string);
  const { group, loopVars } = bindingsOf(w, kind, binders, words, ownGroup);
  const stated = withArgs(w, kind, words, own, loopVars);
  const out = Object.entries(placing).map(([k, v]) =>
    pair(key(k), w.data(v, new Map())),
  );
  if (group !== "") out.push(`group: ${group}`);
  // `loop.closed` binds nothing its parameters read.
  const bare = stated.replace(/^\(\) => \((.*)\)$/s, "$1");
  out.push(`with: ${kind === "loop.closed" ? bare : stated}`);
  if (says === false) out.push("says: false");
  else {
    // A kind with no sentence of its own takes only the placement's terms.
    const worded = KINDS[kind].technique.says !== undefined;
    const terms = {
      ...(worded ? (words.words["terms"] as Obj | undefined) : undefined),
      ...(worded ? (ownTerms as Obj | undefined) : undefined),
      ...(says?.["terms"] as Obj | undefined),
    };
    const written = saysOfPlacement(w, kind, says ?? null, terms, loopVars);
    if (written !== null) out.push(`says: ${written}`);
  }
  const [family, method] = kind.split(".");
  return `${w.use(family)}.${method}({ ${out.join(", ")} })`;
}

// Declarations.

interface Declaring {
  /** The name it is declared under, which the order of constants reads. */
  name: string;
  reads: unknown;
  /** A definition is read by a call, a size or a clue kind by its name. */
  define?: boolean;
  /** A function's body is read late, so what it reads may follow it. */
  late?: boolean;
  write: () => string;
}

/** `entries` with each after those it reads. */
function ordered(entries: readonly Declaring[]): Declaring[] {
  const readBy = (d: Declaring): Declaring[] => {
    const read = JSON.stringify(d.reads);
    return entries.filter((o) =>
      new RegExp(`"${o.define ? "(name|fn)" : "name"}":"${o.name}"`).test(read),
    );
  };
  const reaches = (from: Declaring, to: Declaring, past: Set<Declaring>): boolean =>
    from === to ||
    (!past.has(from) && readBy(from).some((o) => reaches(o, to, past.add(from))));
  const out: Declaring[] = [];
  const seen = new Set<Declaring>();
  const visitOne = (d: Declaring): void => {
    if (seen.has(d)) return;
    seen.add(d);
    // Where two read each other, the one read late is written second.
    for (const other of readBy(d))
      if (other !== d && !(d.late && reaches(other, d, new Set()))) visitOne(other);
    out.push(d);
  };
  for (const d of entries) visitOne(d);
  return out;
}

/** The names the slots of `clause` are over, and the phrases it says. */
function slotNames(clause: Clause, names: Set<string>, said: Set<string>): void {
  for (const p of clause) {
    if ("text" in p) continue;
    if (p.role === null && p.words === null) said.add(p.name);
    if (p.name !== "") names.add(p.name);
    for (const form of p.words ?? []) slotNames(form, names, said);
  }
}

/** Every key any `terms` states. */
function termKeys(v: unknown, into: Set<string>): void {
  if (Array.isArray(v)) for (const x of v) termKeys(x, into);
  if (!isObj(v)) return;
  for (const [k, x] of Object.entries(v)) {
    if (k === "terms" && isObj(x)) for (const t of Object.keys(x)) into.add(t);
    termKeys(x, into);
  }
}

/** The sort a slot of `role` reads its term as. */
const READS: Record<string, string> = { if: "Bool", numeral: "Num", count: "Num" };

/** The sorts the slots of `clause` read their terms as. */
function slotSorts(clause: Clause, into: Map<string, string>): void {
  for (const p of clause) {
    if ("text" in p) continue;
    const sort = READS[p.role ?? ""];
    if (sort !== undefined) into.set(p.name, sort);
    for (const form of p.words ?? []) slotSorts(form, into);
  }
}

/** Writes each phrase as a constant, or as a function of the terms it names. */
function phrases(
  w: Writer,
  stated: Record<string, string>,
  terms: ReadonlySet<string>,
): void {
  const taken = new Map<string, ReadonlyMap<string, string>>();
  const state = (name: string): ReadonlyMap<string, string> => {
    const known = taken.get(name);
    if (known !== undefined) return known;
    const clause = parseClause(stated[name]);
    const names = new Set<string>();
    const said = new Set<string>();
    slotNames(clause, names, said);
    const sorts = new Map<string, string>();
    slotSorts(clause, sorts);
    const params = new Map(
      [...names]
        .filter((n) => terms.has(n) && !(n in stated))
        .map((n) => [n, sorts.get(n) ?? "Ref"]),
    );
    // What the phrases inside take, this one takes and passes on.
    for (const n of said)
      if (n in stated)
        for (const [p, sort] of state(n))
          if (params.get(p) === undefined || sort !== "Ref") params.set(p, sort);
    taken.set(name, params);
    phrase(w, name, clause, params);
    return params;
  };
  for (const name of Object.keys(stated)) state(name);
}

function phrase(
  w: Writer,
  name: string,
  clause: Clause,
  params: ReadonlyMap<string, string>,
): void {
  const list = [...params.keys()];
  const as = w.fresh(name, "Words");
  const body = w.sentence(clause, new Map(list.map((p) => [p, p])));
  const typed = [...params].map(([p, sort]) => `${p}: ${w.use(sort)}`);
  w.consts.push(
    `const ${as} = ${typed.length === 0 ? body : `(${typed.join(", ")}) => ${body}`};`,
  );
  w.said.set(name, (at) =>
    list.length === 0 ? as : `${as}(${list.map((p) => w.reference(p, at)).join(", ")})`,
  );
}

/** `code` without the text of its strings and templates. */
function identifiers(code: string): string {
  let out = "";
  // The brace depth each open template's `${` was at.
  const open: number[] = [];
  let depth = 0;
  let text: '"' | "`" | null = null;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (text !== null) {
      if (ch === "\\") i++;
      else if (ch === text) text = null;
      else if (text === "`" && ch === "$" && code[i + 1] === "{") {
        open.push(depth++);
        text = null;
        out += " ";
        i++;
      }
      continue;
    }
    if (ch === '"' || ch === "`") text = ch;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === open[open.length - 1]) {
      open.pop();
      text = "`";
    }
    out += text === null ? ch : " ";
  }
  return out;
}

const mentions = (code: string, name: string): boolean =>
  new RegExp(`(?<![\\w.])${name}(?![\\w]|\\s*:)`).test(identifiers(code));

/** The constants `body` reads, itself or through another. */
function used(consts: readonly string[], body: string): string[] {
  let kept = [...consts];
  for (;;) {
    const next = kept.filter((c) => {
      const [, name] = /^const (\w+)/.exec(c) as RegExpExecArray;
      return mentions([body, ...kept.filter((other) => other !== c)].join("\n"), name);
    });
    if (next.length === kept.length) return kept;
    kept = next;
  }
}

/** Where a walk of a module's code is, among its templates and brackets. */
class Indenter {
  out = "";
  /** The templates open, each with the brace depth its `${` was at. */
  readonly open: { say: boolean; base: string; at: number | null }[] = [];
  depth = 0;
  /** The brackets open since the outermost template. */
  brackets = 0;
  quote = false;

  /** A character of a template's own text, and whether it took the next. */
  text(ch: string, next: string): boolean {
    const top = this.open[this.open.length - 1];
    if (ch === "`") this.open.pop();
    else if (ch === "$" && next === "{") {
      top.at = this.depth++;
      return true;
    }
    return false;
  }

  code(ch: string): void {
    const inside = this.open.length > 0 ? 1 : 0;
    const top = this.open[this.open.length - 1];
    if (ch === '"') this.quote = true;
    else if (ch === "`") this.template();
    else if (ch === "(" || ch === "[") this.brackets += inside;
    else if (ch === ")" || ch === "]") this.brackets -= inside;
    else if (ch === "{") this.depth++;
    else if (ch === "}") {
      this.depth--;
      if (top !== undefined && top.at === this.depth) top.at = null;
    }
  }

  template(): void {
    const line = this.out.slice(this.out.lastIndexOf("\n") + 1);
    const outer = this.open.find((o) => o.say);
    this.open.push({
      say: this.out.slice(0, -1).endsWith("say"),
      base: outer?.base ?? (/^ */.exec(line) as RegExpExecArray)[0],
      at: null,
    });
  }

  /** The indentation a sentence's line takes, `rest` being what it holds, or
   * `null` outside a sentence, where the line's spaces are its own. */
  indent(rest: string): string | null {
    const top = this.open[this.open.length - 1];
    if (!top?.say) return null;
    const closes = /^[`})\]]/.test(rest) ? 1 : 0;
    return top.base + "  ".repeat(this.open.length + this.brackets - closes);
  }
}

/** `code` with each sentence's lines indented under the line it opens on,
 * which `say` reads as the single spaces they were. Other templates hold prose
 * whose lines are its own. */
function indented(code: string): string {
  const at = new Indenter();
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    const top = at.open[at.open.length - 1];
    at.out += ch;
    const text = top !== undefined && top.at === null;
    if (ch === "\\" && (at.quote || text)) at.out += code[++i];
    else if (at.quote) at.quote = ch !== '"';
    else if (text) {
      if (at.text(ch, code[i + 1])) at.out += code[++i];
    } else at.code(ch);
    if (ch !== "\n") continue;
    const rest = code.slice(i + 1).replace(/^ */, "");
    const indent = at.indent(rest);
    if (indent === null) continue;
    at.out += indent;
    i = code.length - rest.length - 1;
  }
  return at.out;
}

/** `define`'s key as its name and parameters. */
function head(h: string): [string, string[]] {
  const [, name, params] = /^(\w+)(?:\((.*)\))?$/.exec(h) as RegExpExecArray;
  return [name, params === undefined ? [] : params.split(",").map((p) => p.trim())];
}

function readsDefinition(w: Writer, stated: unknown): boolean {
  const read = JSON.stringify(stated);
  return [...w.defines.keys()].some((n) => new RegExp(`"(name|fn)":"${n}"`).test(read));
}

function clueKind(w: Writer, name: string, stated: Obj): string {
  // One that reads itself is stated as a function of itself.
  const own = JSON.stringify(stated).includes(`"name":"${name}"`);
  const constant = w.clueKinds.get(name) as string;
  if (own) w.clueKinds.set(name, "self");
  const its = new Map([
    ["at", `${w.use("its")}.at`],
    ["v", `${w.use("its")}.v`],
  ]);
  const env = new Map<string, string>();
  env.get = (k) => (k === "at" || k === "v" ? its.get(k) : undefined);
  const entries = Object.entries(stated).map(([k, x]) =>
    k === "at" ? `at: ${JSON.stringify(x)}` : `${key(k)}: ${w.data(x, env)}`,
  );
  // A kind a definition reads, which reads it, states its own type.
  const typed = w.cyclic.has(name)
    ? `: ${w.use("ClueKind", "game")}<${JSON.stringify(stated["at"])}>`
    : "";
  const body = `{ ${entries.join(", ")} }`;
  w.clueKinds.set(name, constant);
  const self = `(self: ${w.use("ClueKind", "game")}<${JSON.stringify(stated["at"])}>) => (${body})`;
  return `const ${constant}${typed} = ${w.use("clue")}(${own ? self : body});`;
}

function definition(w: Writer, h: string, body: Expr): string {
  const [name, params] = head(h);
  const env = new Map(params.map((p) => [p, p]));
  const [stated, read_] = reading(env, (e) => w.formula(body, e));
  const typed = params.map((p) => {
    const id = `${w.game}.${name}.${p}`;
    const seen = SEEN[id]?.map((x) => typeOf(JSON.parse(x), w.places));
    const sort = OVERRIDES[id] ?? seen?.join(" | ") ?? PARAMS[p];
    if (sort === undefined) throw new Error(`${name}: no sort for ${p}`);
    for (const t of sort.match(/\b(Term|SetOf|Cell|Num|Bool|List)\b/g) ?? []) w.use(t);
    return `${read_.includes(p) ? p : `_${p}`}: ${sort}`;
  });
  // A definition that reads itself, or a clue kind, states what it returns.
  const read = JSON.stringify(body);
  const circular =
    read.includes(`"fn":"${name}"`) ||
    [...w.clueKinds.keys()].some(
      (k) => w.cyclic.has(k) && read.includes(`"name":"${k}"`),
    );
  const returns = circular ? w.seen("call", name) : null;
  const result =
    returns === null
      ? ""
      : `: ${w.use(returns === '"bool"' ? "Bool" : "Term")}${returns === '"bool"' ? "" : `<${returns}>`}`;
  const fn =
    params.length === 0 ? stated : `(${typed.join(", ")})${result} => ${stated}`;
  return `const ${w.defined.get(name)} = ${w.use("define")}(${fn});`;
}

/** Writes the constants of the sections that declare names, and returns the
 * names each section states, in its order. */
function declare(w: Writer, trees: Obj): Record<string, readonly string[]> {
  const sizes = (trees["sizes"] ?? {}) as Record<string, unknown>;
  const clueKinds = (trees["clues"] ?? {}) as Record<string, Obj>;
  const define = (trees["define"] ?? {}) as Record<string, unknown>;
  const breaks = (trees["breaks"] ?? {}) as Record<string, Obj>;
  // A break is a definition too, with the words that say it.
  const defines: Record<string, unknown> = {
    ...define,
    ...Object.fromEntries(Object.entries(breaks).map(([h, b]) => [h, b["when"]])),
  };
  // The names are all known before any formula is written.
  for (const name of Object.keys(sizes)) w.declared.set(name, w.fresh(name, "Size"));
  for (const name of Object.keys(clueKinds)) {
    w.clueKinds.set(name, w.fresh(`${name}Clue`, "Of"));
    w.places.set(name, clueKinds[name]["at"] as string);
  }
  for (const h of Object.keys(defines)) {
    const [name, params] = head(h);
    w.defined.set(name, w.fresh(name, "Def"));
    w.defines.set(name, params);
  }
  for (const [name, stated] of Object.entries(clueKinds))
    if (readsDefinition(w, stated)) w.cyclic.add(name);
  const declarations: Declaring[] = [];
  for (const [name, stated] of Object.entries(sizes))
    declarations.push({
      name,
      reads: stated,
      write: () =>
        `const ${w.declared.get(name)} = ${w.use("parameter")}(${w.data(stated, new Map())});`,
    });
  for (const [name, stated] of Object.entries(clueKinds))
    declarations.push({ name, reads: stated, write: () => clueKind(w, name, stated) });
  for (const [h, stated] of Object.entries(defines))
    declarations.push({
      name: head(h)[0],
      reads: stated,
      define: true,
      late: head(h)[1].length > 0,
      write: () => definition(w, h, stated as Expr),
    });
  for (const d of ordered(declarations)) w.consts.push(d.write());
  return {
    sizes: Object.keys(sizes),
    clues: Object.keys(clueKinds),
    define: Object.keys(define).map((h) => head(h)[0]),
  };
}

/** The description's own object, its sections in the file's order. */
function sectionsOf(
  w: Writer,
  raw: Obj,
  trees: Obj,
  declared: Record<string, readonly string[]>,
  techniques: readonly string[],
): string[] {
  return Object.keys(raw).flatMap((k): string[] => {
    if (k === "phrases" || k === "kindWords") return [];
    if (Object.hasOwn(declared, k)) {
      const names =
        k === "clues" ? w.clueKinds : k === "define" ? w.defined : w.declared;
      const of = declared[k].map((name) => {
        const as = names.get(name) as string;
        return pair(key(name), as);
      });
      return [`${k}: { ${of.join(", ")} }`];
    }
    if (k === "breaks") {
      const each = Object.entries(trees[k] as Record<string, Obj>).map(([h, b]) => {
        const [name, params] = head(h);
        const env = new Map(
          params.map((p) => [p, `${w.use("name")}<never>(${quoted(p)})`]),
        );
        const words = Object.entries(b).map(([n, x]) =>
          n === "when"
            ? `when: ${w.defined.get(name)}`
            : n === "look"
              ? `look: ${w.words(parseClause(x as string), env)}`
              : `${key(n)}: ${w.data(x, env)}`,
        );
        return `${key(name)}: { ${words.join(", ")} }`;
      });
      return [`breaks: { ${each.join(", ")} }`];
    }
    if (k === "techniques") return [`techniques: [${techniques.join(", ")}]`];
    return [`${key(k)}: ${w.data(trees[k], new Map())}`];
  });
}

function imported(w: Writer, file: string, code: string): string[] {
  const from = relative(dirname(file), "src/language");
  return Object.entries(MODULES).flatMap(([module, names]) => {
    const wanted = names.filter((n) => {
      const as = w.imports.get(`${module}:${n}`);
      return as !== undefined && mentions(code, as);
    });
    if (wanted.length === 0) return [];
    const each = wanted.map((n) => {
      const as = w.imports.get(`${module}:${n}`) as string;
      const type = TYPES.has(n) ? "type " : "";
      return as === n ? `${type}${n}` : `${type}${n} as ${as}`;
    });
    return [`import { ${each.join(", ")} } from "${from}/${module}.ts";`];
  });
}

/** The file's sections, its formulas parsed, and every name it binds. */
function read(file: string, text: string) {
  const raw = yaml(text, { version: "1.2", schema: "core" }) as Obj;
  const {
    phrases: said = {},
    kindWords = {},
    techniques,
    ...rest
  } = raw as Obj & {
    phrases?: Record<string, string>;
    kindWords?: Obj;
    techniques?: Obj[];
  };
  // A placement's strings are parsed by its kind's parameters, not the schema.
  const plain = techniques?.filter((t) => !("kind" in t));
  const trees = treesOf<Obj>(
    { ...rest, ...(plain === undefined ? {} : { techniques: plain }) },
    file,
  );
  const binders = new Set<string>(["words"]);
  bound(trees, binders);
  for (const t of (techniques ?? []).filter((t) => "kind" in t)) {
    const g = (t["with"] as Obj | undefined)?.["group"];
    if (typeof g === "string") bound(parseBinders(g), binders);
  }
  const group =
    typeof kindWords["group"] === "string" ? parseBinders(kindWords["group"]) : null;
  bound(group, binders);
  for (const names of Object.values(BINDS)) for (const n of names) binders.add(n);
  // A step's words take its terms by name, so no constant may take one.
  termKeys(raw, binders);
  return { raw, said, kindWords, techniques, trees, binders, group };
}

/** Words the file states once under a YAML anchor stay stated once. */
function shared(w: Writer, text: string): void {
  visit(parseDocument(text), (_, node) => {
    if (isScalar(node) && node.anchor !== undefined && typeof node.value === "string") {
      const as = w.fresh(node.anchor, "Words");
      w.shared.set(node.value, as);
      w.consts.push(`const ${as} = ${quoted(node.value)};`);
    }
    if (isMap(node) && node.anchor !== undefined)
      throw new Error("a map with an anchor");
  });
}

/** Records what `raw` reads by a call, so that no built-in takes its name. */
function layersOf(w: Writer, raw: Obj): void {
  for (const section of ["position", "answer", "marks", "tables"])
    for (const n of Object.keys((raw[section] ?? {}) as Obj)) w.layers.add(n);
  for (const kind of Object.values((raw["clues"] ?? {}) as Record<string, Obj>))
    for (const n of Object.keys((kind["fields"] ?? {}) as Obj)) w.layers.add(n);
}

/** Writes the module beside `file`, stating `entries`. */
function write(w: Writer, file: string, entries: readonly string[]): void {
  const body = `export default ${w.use("game")}({ ${entries.join(", ")} });`;
  // An anchor whose words are read parsed is written where it stands.
  const unread = new Set([...w.shared.values()].filter((n) => !w.sharedRead.has(n)));
  const consts = used(
    w.consts.filter((c) => !unread.has((/^const (\w+)/.exec(c) as RegExpExecArray)[1])),
    body,
  );
  const imports = imported(w, file, `${consts.join("\n")}\n${body}`);
  const to = file.replace(/\.yaml$/, ".ts");
  writeFileSync(
    `${root}${to}`,
    `${imports.join("\n")}\n\n${consts.join("\n")}\n\n${body}\n`,
  );
  execFileSync("npx", ["biome", "check", "--write", to], {
    cwd: root,
    stdio: "inherit",
  });
  writeFileSync(`${root}${to}`, indented(readFileSync(`${root}${to}`, "utf8")));
}

function convert(file: string): void {
  const text = readFileSync(`${root}${file}`, "utf8");
  const { raw, said, kindWords, techniques, trees, binders, group } = read(file, text);

  const w = new Writer(raw["game"] as string, binders);
  w.use("game");

  layersOf(w, raw);

  const sections = declare(w, trees);

  shared(w, text);

  const terms = new Set<string>();
  termKeys(raw, terms);
  phrases(w, said, terms);

  const words: Words = { words: kindWords, group, groupName: null };
  if (group !== null && (techniques ?? []).some((t) => "kind" in t)) {
    const [written] = w.group(group, new Map());
    words.groupName = w.fresh("clueGroup", "Of");
    w.consts.push(`const ${words.groupName} = () => ${written};`);
  }

  w.placing = words;
  const plain = [...((trees["techniques"] as Obj[] | undefined) ?? [])];
  const written = (techniques ?? []).map((t) => {
    if ("kind" in t) return placement(w, t, words);
    const tree = plain.shift() as Obj;
    return isBinders(tree["for"]) ? w.data(tree, new Map()) : w.saying(tree, new Map());
  });

  write(w, file, sectionsOf(w, raw, trees, sections, written));
}

for (const file of process.argv.slice(2)) convert(file);
