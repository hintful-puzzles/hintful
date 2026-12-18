/**
 * A formula as a tree (`openspec/specs/description-formulas`): what the
 * builders make, the notation's parser reads, and the compiler and the
 * soundness checker compile.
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
