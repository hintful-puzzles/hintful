/**
 * The formula notation of a description, parsed to the tree the compiler and
 * the soundness checker read (`openspec/specs/description-formulas`).
 *
 * An aggregate is written as a call, `count(c in L where P)`, so that how far
 * its body reaches needs no precedence rule.
 */

export type Expr =
  | { k: "num"; v: number }
  | { k: "name"; name: string }
  | { k: "call"; fn: string; args: Expr[] }
  | { k: "set"; elems: Expr[] }
  | { k: "size"; of: Expr }
  | { k: "not"; of: Expr }
  | { k: "neg"; of: Expr }
  | { k: "bin"; op: BinOp; a: Expr; b: Expr }
  | { k: "quant"; q: "forall" | "exists"; binders: Binder[]; body: Expr }
  /** `with place(c, d): P`: `P` read on the marks with `c` holding `d`,
   * nothing else changed and nothing propagated. */
  | { k: "with"; cell: Expr; value: Expr; body: Expr }
  | {
      k: "agg";
      fn: AggFn;
      binders: Binder[];
      /** `where`: which bindings count. */
      where: Expr | null;
      /** `of` (sum, prod, min, max) or `over` (distinct, set): the term. */
      term: Expr | null;
    };

export type BinOp =
  | "and"
  | "or"
  | "implies"
  | "iff"
  | "="
  | "!="
  | "<"
  | "<="
  | ">"
  | ">="
  | "in"
  | "notin"
  | "subset"
  | "+"
  | "-"
  | "*"
  | "/"
  | "mod";

export type AggFn =
  | "count"
  | "sum"
  | "prod"
  | "min"
  | "max"
  | "distinct"
  | "set"
  | "the"
  | "word"
  | "common";

/** `x in S`, `S` evaluated with the binders before it in scope; `x = t`, a
 * name for a term; or `fill f of S [from m]`, each assignment of a value to
 * every element of `S`, from the mark `m` where it is said, read `f(x)`.
 * Any may be followed by `where P`, which filters. */
export interface Binder {
  name: string;
  kind: "in" | "let" | "fill";
  of: Expr;
  /** A filling's mark function, which its values are drawn from. */
  from?: string;
  where: Expr | null;
}

const AGGS: ReadonlySet<string> = new Set([
  "count",
  "sum",
  "prod",
  "min",
  "max",
  "distinct",
  "set",
  "the",
  "word",
  "common",
]);
const KEYWORDS: ReadonlySet<string> = new Set([
  "and",
  "or",
  "not",
  "implies",
  "iff",
  "in",
  "subset",
  "forall",
  "exists",
  "where",
  "of",
  "over",
  "mod",
  "fill",
  "from",
  "with",
]);

interface Token {
  t: "num" | "id" | "op" | "end";
  s: string;
  at: number;
}

function tokenize(src: string): Token[] {
  const out: Token[] = [];
  const ops = [
    "<=",
    ">=",
    "!=",
    "=",
    "<",
    ">",
    "+",
    "-",
    "*",
    "/",
    "(",
    ")",
    "{",
    "}",
    ",",
    ":",
    "|",
  ];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      const m = /^[0-9]+/.exec(src.slice(i));
      if (m === null) throw new Error("unreachable");
      out.push({ t: "num", s: m[0], at: i });
      i += m[0].length;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
      if (m === null) throw new Error("unreachable");
      out.push({ t: "id", s: m[0], at: i });
      i += m[0].length;
      continue;
    }
    const op = ops.find((o) => src.startsWith(o, i));
    if (op === undefined)
      throw new FormulaError(`unexpected "${ch}" at ${i} in: ${src}`, i);
    out.push({ t: "op", s: op, at: i });
    i += op.length;
  }
  out.push({ t: "end", s: "", at: src.length });
  return out;
}

/** A formula that does not parse, at the character `at`. */
export class FormulaError extends SyntaxError {
  readonly at: number;
  constructor(message: string, at: number) {
    super(message);
    this.at = at;
  }
}

/** The terms directly under `e`. */
export function children(e: Expr): Expr[] {
  switch (e.k) {
    case "num":
    case "name":
      return [];
    case "call":
      return e.args;
    case "set":
      return e.elems;
    case "size":
    case "not":
    case "neg":
      return [e.of];
    case "bin":
      return [e.a, e.b];
    case "with":
      return [e.cell, e.value, e.body];
    case "quant":
      return [
        ...e.binders.flatMap((b) => [b.of, ...(b.where ? [b.where] : [])]),
        e.body,
      ];
    case "agg":
      return [
        ...e.binders.flatMap((b) => [b.of, ...(b.where ? [b.where] : [])]),
        ...(e.where ? [e.where] : []),
        ...(e.term ? [e.term] : []),
      ];
  }
}

/** A formula's conjuncts, in order. */
export function conjuncts(e: Expr): Expr[] {
  return e.k === "bin" && e.op === "and" ? [...conjuncts(e.a), ...conjuncts(e.b)] : [e];
}

/** Whether `e` names `x` anywhere in it, a binder of its own of that name
 * included. */
export function names(e: Expr, x: string): boolean {
  switch (e.k) {
    case "name":
      return e.name === x;
    case "num":
      return false;
    default:
      return JSON.stringify(e).includes(`"name":"${x}"`);
  }
}

export function parse(src: string): Expr {
  const parser = new Parser(src);
  const e = parser.expr();
  if (parser.peek().t !== "end") parser.fail("expected the end");
  return e;
}

/** A recursive-descent parse of one formula's tokens, one method a level of
 * precedence, loosest first. */
class Parser {
  readonly #src: string;
  readonly #toks: Token[];
  #p = 0;

  constructor(src: string) {
    this.#src = src;
    this.#toks = tokenize(src);
  }

  peek(): Token {
    return this.#toks[this.#p];
  }
  /** The token `ahead` past the next. */
  #after(ahead: number): Token | null {
    return this.#toks[this.#p + ahead] ?? null;
  }
  fail(what: string): never {
    throw new FormulaError(
      `${what} at ${this.peek().at} ("${this.peek().s}") in: ${this.#src}`,
      this.peek().at,
    );
  }
  #isOp(s: string): boolean {
    return this.peek().t === "op" && this.peek().s === s;
  }
  #isKw(s: string): boolean {
    return this.peek().t === "id" && this.peek().s === s;
  }
  #eat(s: string): void {
    if (!(this.#isOp(s) || this.#isKw(s))) this.fail(`expected "${s}"`);
    this.#p++;
  }
  #ident(): string {
    const tok = this.peek();
    if (tok.t !== "id" || KEYWORDS.has(tok.s)) this.fail("expected a name");
    this.#p++;
    return tok.s;
  }
  #quantifierAhead(): boolean {
    return this.#isKw("forall") || this.#isKw("exists") || this.#isKw("with");
  }

  // The binders of a quantifier or aggregate: `x in S [where P], y = t, ...`.
  // A binder's set is parsed below `in`, so `x in S where P` reads as hoped.
  #binders(): Binder[] {
    const out: Binder[] = [];
    for (;;) {
      out.push(this.#binder());
      if (!this.#isOp(",")) return out;
      // A comma inside binders starts another binder only if a name and
      // `in` or `=` follow, or `fill`; otherwise it ends them (an argument
      // list).
      const next = this.#after(1);
      const after = this.#after(2);
      if (
        next?.t === "id" &&
        (next.s === "fill" || after?.s === "in" || after?.s === "=")
      )
        this.#p++;
      else return out;
    }
  }
  #binder(): Binder {
    const fill = this.#isKw("fill");
    if (fill) this.#p++;
    const name = this.#ident();
    let kind: Binder["kind"];
    if (fill) {
      this.#eat("of");
      kind = "fill";
    } else if (this.#isKw("in")) {
      this.#p++;
      kind = "in";
    } else if (this.#isOp("=")) {
      this.#p++;
      kind = "let";
    } else return this.fail('expected "in" or "="');
    const of = this.#additive();
    let from: string | null = null;
    if (fill && this.#isKw("from")) {
      this.#p++;
      from = this.#ident();
    }
    let where: Expr | null = null;
    if (this.#isKw("where")) {
      this.#p++;
      where = this.#implication();
    }
    return { name, kind, of, ...(from === null ? {} : { from }), where };
  }

  expr(): Expr {
    if (this.#isKw("forall") || this.#isKw("exists")) {
      const q = this.peek().s as "forall" | "exists";
      this.#p++;
      const bs = this.#binders();
      this.#eat(":");
      return { k: "quant", q, binders: bs, body: this.expr() };
    }
    if (this.#isKw("with")) {
      this.#p++;
      if (!(this.peek().t === "id" && this.peek().s === "place"))
        this.fail('expected "place"');
      this.#p++;
      this.#eat("(");
      const cell = this.#additive();
      this.#eat(",");
      const value = this.#additive();
      this.#eat(")");
      this.#eat(":");
      return { k: "with", cell, value, body: this.expr() };
    }
    return this.#iff();
  }
  #iff(): Expr {
    const a = this.#implication();
    if (this.#isKw("iff")) {
      this.#p++;
      return { k: "bin", op: "iff", a, b: this.#implication() };
    }
    return a;
  }
  #implication(): Expr {
    const a = this.#disjunction();
    if (this.#isKw("implies")) {
      this.#p++;
      return {
        k: "bin",
        op: "implies",
        a,
        b: this.#quantifierAhead() ? this.expr() : this.#implication(),
      };
    }
    return a;
  }
  #disjunction(): Expr {
    let a = this.#conjunction();
    while (this.#isKw("or")) {
      this.#p++;
      a = { k: "bin", op: "or", a, b: this.#conjunction() };
    }
    return a;
  }
  #conjunction(): Expr {
    let a = this.#negation();
    while (this.#isKw("and")) {
      this.#p++;
      a = { k: "bin", op: "and", a, b: this.#negation() };
    }
    return a;
  }
  #negation(): Expr {
    if (this.#isKw("not")) {
      this.#p++;
      return { k: "not", of: this.#negation() };
    }
    if (this.#quantifierAhead()) return this.expr();
    return this.#comparison();
  }
  #comparison(): Expr {
    const a = this.#additive();
    const cmp = ["=", "!=", "<=", ">=", "<", ">"].find((o) => this.#isOp(o));
    if (cmp !== undefined) {
      this.#p++;
      return { k: "bin", op: cmp as BinOp, a, b: this.#additive() };
    }
    if (this.#isKw("in")) {
      this.#p++;
      return { k: "bin", op: "in", a, b: this.#additive() };
    }
    if (this.#isKw("not") && this.#after(1)?.s === "in") {
      this.#p += 2;
      return { k: "bin", op: "notin", a, b: this.#additive() };
    }
    if (this.#isKw("subset")) {
      this.#p++;
      return { k: "bin", op: "subset", a, b: this.#additive() };
    }
    return a;
  }
  #additive(): Expr {
    let a = this.#multiplicative();
    while (this.#isOp("+") || this.#isOp("-")) {
      const op = this.peek().s as "+" | "-";
      this.#p++;
      a = { k: "bin", op, a, b: this.#multiplicative() };
    }
    return a;
  }
  #multiplicative(): Expr {
    let a = this.#unary();
    while (this.#isOp("*") || this.#isOp("/") || this.#isKw("mod")) {
      const op = this.peek().s as "*" | "/" | "mod";
      this.#p++;
      a = { k: "bin", op, a, b: this.#unary() };
    }
    return a;
  }
  #unary(): Expr {
    if (this.#isOp("-")) {
      this.#p++;
      return { k: "neg", of: this.#unary() };
    }
    return this.#primary();
  }
  #primary(): Expr {
    const tok = this.peek();
    if (tok.t === "num") {
      this.#p++;
      return { k: "num", v: Number(tok.s) };
    }
    if (this.#isOp("(")) {
      this.#p++;
      const e = this.expr();
      this.#eat(")");
      return e;
    }
    if (this.#isOp("|")) {
      this.#p++;
      const e = this.#additive();
      this.#eat("|");
      return { k: "size", of: e };
    }
    if (this.#isOp("{")) {
      this.#p++;
      return this.#braces();
    }
    if (tok.t === "id" && !KEYWORDS.has(tok.s)) {
      this.#p++;
      return this.#named(tok.s);
    }
    return this.fail("expected a term");
  }
  /** After `{`: a set's members, or a comprehension. */
  #braces(): Expr {
    // `{x in S where P}` is a comprehension, `set(x over x in S where P)`.
    if (this.peek().t === "id" && this.#after(1)?.s === "in") {
      const bs = this.#binders();
      this.#eat("}");
      const last = bs[0];
      return {
        k: "agg",
        fn: "set",
        binders: bs,
        where: null,
        term: { k: "name", name: last.name },
      };
    }
    const elems: Expr[] = [];
    if (!this.#isOp("}")) {
      elems.push(this.#additive());
      while (this.#isOp(",")) {
        this.#p++;
        elems.push(this.#additive());
      }
    }
    this.#eat("}");
    return { k: "set", elems };
  }
  /** After a name: the name alone, a call, or an aggregate. */
  #named(name: string): Expr {
    if (!this.#isOp("(")) return { k: "name", name };
    this.#p++;
    if (AGGS.has(name)) return this.#aggregate(name as AggFn);
    const args: Expr[] = [];
    if (!this.#isOp(")")) {
      args.push(this.expr());
      while (this.#isOp(",")) {
        this.#p++;
        args.push(this.expr());
      }
    }
    this.#eat(")");
    return { k: "call", fn: name, args };
  }
  // After `fn(`: `count(bs [where P])`, `sum(bs of t)`, `distinct(t over bs)`,
  // `word(t over bs)`, `common(t, u over bs)`, whose two terms are kept as a
  // set's members so that every walk of a formula reads both.
  #aggregate(fn: AggFn): Expr {
    if (fn === "common") {
      const a = this.#additive();
      this.#eat(",");
      const term: Expr = { k: "set", elems: [a, this.#additive()] };
      this.#eat("over");
      const bs = this.#binders();
      this.#eat(")");
      return { k: "agg", fn, binders: bs, where: null, term };
    }
    if (fn === "distinct" || fn === "set" || fn === "word") {
      const term = this.#additive();
      this.#eat("over");
      const bs = this.#binders();
      this.#eat(")");
      return { k: "agg", fn, binders: bs, where: null, term };
    }
    const bs = this.#binders();
    let term: Expr | null = null;
    if (this.#isKw("of")) {
      this.#p++;
      term = this.#additive();
    }
    this.#eat(")");
    return { k: "agg", fn, binders: bs, where: null, term };
  }
}

/** Whether `e` is the tree `src` states. */
export const states = (e: Expr | null, src: string): boolean =>
  e != null && JSON.stringify(e) === JSON.stringify(parse(src));

/** Whether `e` is the bare name `name`. */
export const isName = (e: Expr | null, name: string): boolean =>
  e?.k === "name" && e.name === name;

/** The name `e` is, or `null` where it is no bare name. */
export const nameOf = (e: Expr | null): string | null =>
  e?.k === "name" ? e.name : null;

/** The kinds of a tree's nodes. */
const KINDS: Readonly<Record<Expr["k"], true>> = {
  num: true,
  name: true,
  call: true,
  set: true,
  size: true,
  not: true,
  neg: true,
  bin: true,
  with: true,
  quant: true,
  agg: true,
};

/** Whether `x` is a parsed formula, where it may also be a map of them by
 * tier, sort or term: told by its shape, since a map may name an entry `k`. */
export function isTree(x: unknown): x is Expr {
  if (typeof x !== "object" || x === null) return false;
  const node = x as Record<string, unknown>;
  const { k } = node;
  if (typeof k !== "string" || !Object.hasOwn(KINDS, k)) return false;
  if (k === "num") return typeof node["v"] === "number";
  if (k === "name") return typeof node["name"] === "string";
  return Object.values(node).some((v) => typeof v === "object" && v !== null);
}

/** Whether two trees state the same. */
export const equalTrees = (a: Expr, b: Expr): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

/** The tree `src` states, each name of `parts` replaced by its tree. */
export function filled(src: string, parts: Readonly<Record<string, Expr>>): Expr {
  return JSON.parse(JSON.stringify(parse(src)), (_, v) =>
    v?.k === "name" && Object.hasOwn(parts, v.name) ? parts[v.name] : v,
  ) as Expr;
}

/** Binders written alone, as after `forall`. */
export function parseBinders(src: string): Binder[] {
  const before = "exists ";
  let e: Expr;
  try {
    e = parse(`${before}${src}: true`);
  } catch (error) {
    if (!(error instanceof FormulaError)) throw error;
    // Said of `src` as written, not of the quantifier it was parsed as.
    const at = Math.min(Math.max(error.at - before.length, 0), src.length);
    const what = error.message.slice(0, error.message.indexOf(" at "));
    throw new FormulaError(`${what} at ${at} in: ${src}`, at);
  }
  if (e.k !== "quant") throw new SyntaxError(`not binders: ${src}`);
  return e.binders;
}

/** The two terms of a `common(…)`. */
export function commonTerms(e: Extract<Expr, { k: "agg" }>): readonly [Expr, Expr] {
  if (e.term?.k !== "set" || e.term.elems.length !== 2)
    throw new Error("common(…) takes two terms");
  return [e.term.elems[0], e.term.elems[1]];
}
