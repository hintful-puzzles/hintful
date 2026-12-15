/**
 * The formula syntax of a description (README.md § "The formula syntax"),
 * parsed to a tree the evaluator walks.
 *
 * It is `language.md`'s expression layer with one change: an aggregate is a
 * call, `count(c in L where P)`, so that how far its body reaches needs no
 * precedence rule.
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
      throw new SyntaxError(`unexpected "${ch}" at ${i} in: ${src}`);
    out.push({ t: "op", s: op, at: i });
    i += op.length;
  }
  out.push({ t: "end", s: "", at: src.length });
  return out;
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
  const toks = tokenize(src);
  let p = 0;
  const peek = (): Token => toks[p];
  const fail = (what: string): never => {
    throw new SyntaxError(`${what} at ${peek().at} ("${peek().s}") in: ${src}`);
  };
  const isOp = (s: string): boolean => peek().t === "op" && peek().s === s;
  const isKw = (s: string): boolean => peek().t === "id" && peek().s === s;
  const eat = (s: string): void => {
    if (!(isOp(s) || isKw(s))) fail(`expected "${s}"`);
    p++;
  };
  const ident = (): string => {
    const tok = peek();
    if (tok.t !== "id" || KEYWORDS.has(tok.s)) fail("expected a name");
    p++;
    return tok.s;
  };

  // The binders of a quantifier or aggregate: `x in S [where P], y = t, ...`.
  // A binder's set is parsed below `in`, so `x in S where P` reads as hoped.
  function binders(): Binder[] {
    const out: Binder[] = [];
    for (;;) {
      const fill = isKw("fill");
      if (fill) p++;
      const name = ident();
      let kind: Binder["kind"];
      if (fill) {
        eat("of");
        kind = "fill";
      } else if (isKw("in")) {
        p++;
        kind = "in";
      } else if (isOp("=")) {
        p++;
        kind = "let";
      } else return fail('expected "in" or "="');
      const of = additive();
      let from: string | null = null;
      if (fill && isKw("from")) {
        p++;
        from = ident();
      }
      let where: Expr | null = null;
      if (isKw("where")) {
        p++;
        where = implication();
      }
      out.push({ name, kind, of, ...(from === null ? {} : { from }), where });
      if (!isOp(",")) return out;
      // A comma inside binders starts another binder only if a name and
      // `in` or `=` follow, or `fill`; otherwise it ends them (an argument
      // list).
      const next = toks[p + 1];
      const after = toks[p + 2];
      if (
        next?.t === "id" &&
        (next.s === "fill" || after?.s === "in" || after?.s === "=")
      )
        p++;
      else return out;
    }
  }

  function expr(): Expr {
    if (isKw("forall") || isKw("exists")) {
      const q = peek().s as "forall" | "exists";
      p++;
      const bs = binders();
      eat(":");
      return { k: "quant", q, binders: bs, body: expr() };
    }
    if (isKw("with")) {
      p++;
      if (!(peek().t === "id" && peek().s === "place")) fail('expected "place"');
      p++;
      eat("(");
      const cell = additive();
      eat(",");
      const value = additive();
      eat(")");
      eat(":");
      return { k: "with", cell, value, body: expr() };
    }
    return iff();
  }
  function iff(): Expr {
    const a = implication();
    if (isKw("iff")) {
      p++;
      return { k: "bin", op: "iff", a, b: implication() };
    }
    return a;
  }
  function implication(): Expr {
    const a = disjunction();
    if (isKw("implies")) {
      p++;
      return {
        k: "bin",
        op: "implies",
        a,
        b: isKw("forall") || isKw("exists") || isKw("with") ? expr() : implication(),
      };
    }
    return a;
  }
  function disjunction(): Expr {
    let a = conjunction();
    while (isKw("or")) {
      p++;
      a = { k: "bin", op: "or", a, b: conjunction() };
    }
    return a;
  }
  function conjunction(): Expr {
    let a = negation();
    while (isKw("and")) {
      p++;
      a = { k: "bin", op: "and", a, b: negation() };
    }
    return a;
  }
  function negation(): Expr {
    if (isKw("not")) {
      p++;
      return { k: "not", of: negation() };
    }
    if (isKw("forall") || isKw("exists") || isKw("with")) return expr();
    return comparison();
  }
  function comparison(): Expr {
    const a = additive();
    const cmp = ["=", "!=", "<=", ">=", "<", ">"].find((o) => isOp(o));
    if (cmp !== undefined) {
      p++;
      return { k: "bin", op: cmp as BinOp, a, b: additive() };
    }
    if (isKw("in")) {
      p++;
      return { k: "bin", op: "in", a, b: additive() };
    }
    if (isKw("not") && toks[p + 1]?.s === "in") {
      p += 2;
      return { k: "bin", op: "notin", a, b: additive() };
    }
    if (isKw("subset")) {
      p++;
      return { k: "bin", op: "subset", a, b: additive() };
    }
    return a;
  }
  function additive(): Expr {
    let a = multiplicative();
    for (;;) {
      if (isOp("+") || isOp("-")) {
        const op = peek().s as "+" | "-";
        p++;
        a = { k: "bin", op, a, b: multiplicative() };
      } else return a;
    }
  }
  function multiplicative(): Expr {
    let a = unary();
    for (;;) {
      if (isOp("*") || isOp("/") || isKw("mod")) {
        const op = peek().s as "*" | "/" | "mod";
        p++;
        a = { k: "bin", op, a, b: unary() };
      } else return a;
    }
  }
  function unary(): Expr {
    if (isOp("-")) {
      p++;
      return { k: "neg", of: unary() };
    }
    return primary();
  }
  function primary(): Expr {
    const tok = peek();
    if (tok.t === "num") {
      p++;
      return { k: "num", v: Number(tok.s) };
    }
    if (isOp("(")) {
      p++;
      const e = expr();
      eat(")");
      return e;
    }
    if (isOp("|")) {
      p++;
      const e = additive();
      eat("|");
      return { k: "size", of: e };
    }
    if (isOp("{")) {
      p++;
      const elems: Expr[] = [];
      // `{x in S where P}` is a comprehension, `set(x over x in S where P)`.
      if (peek().t === "id" && toks[p + 1]?.s === "in") {
        const bs = binders();
        eat("}");
        const last = bs[0];
        return {
          k: "agg",
          fn: "set",
          binders: bs,
          where: null,
          term: { k: "name", name: last.name },
        };
      }
      if (!isOp("}")) {
        elems.push(additive());
        while (isOp(",")) {
          p++;
          elems.push(additive());
        }
      }
      eat("}");
      return { k: "set", elems };
    }
    if (tok.t === "id" && !KEYWORDS.has(tok.s)) {
      p++;
      if (!isOp("(")) return { k: "name", name: tok.s };
      p++;
      if (AGGS.has(tok.s)) return aggregate(tok.s as AggFn);
      const args: Expr[] = [];
      if (!isOp(")")) {
        args.push(expr());
        while (isOp(",")) {
          p++;
          args.push(expr());
        }
      }
      eat(")");
      return { k: "call", fn: tok.s, args };
    }
    return fail("expected a term");
  }
  // After `fn(`: `count(bs [where P])`, `sum(bs of t)`, `distinct(t over bs)`,
  // `word(t over bs)`, `common(t, u over bs)`, whose two terms are kept as a
  // set's members so that every walk of a formula reads both.
  function aggregate(fn: AggFn): Expr {
    if (fn === "common") {
      const a = additive();
      eat(",");
      const term: Expr = { k: "set", elems: [a, additive()] };
      eat("over");
      const bs = binders();
      eat(")");
      return { k: "agg", fn, binders: bs, where: null, term };
    }
    if (fn === "distinct" || fn === "set" || fn === "word") {
      const term = additive();
      eat("over");
      const bs = binders();
      eat(")");
      return { k: "agg", fn, binders: bs, where: null, term };
    }
    const bs = binders();
    let term: Expr | null = null;
    if (isKw("of")) {
      p++;
      term = additive();
    }
    eat(")");
    return { k: "agg", fn, binders: bs, where: null, term };
  }

  const e = expr();
  if (peek().t !== "end") fail("expected the end");
  return e;
}

/** The two terms of a `common(…)`. */
export function commonTerms(e: Extract<Expr, { k: "agg" }>): readonly [Expr, Expr] {
  if (e.term?.k !== "set" || e.term.elems.length !== 2)
    throw new Error("common(…) takes two terms");
  return [e.term.elems[0], e.term.elems[1]];
}
