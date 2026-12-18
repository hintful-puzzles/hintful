/**
 * `game()`, which makes the tree of what a description states, and the names a
 * description declares. A size, a clue kind and a definition are constants,
 * named by the key `game()` finds them under, so no name is written twice.
 */

import type { Game } from "./description.ts";
import type { Binder, Expr } from "./formula.ts";
import type { Piece } from "./narration.ts";
import { rewritten } from "./rewrites.ts";
import { clauseOf, Said } from "./say.ts";
import { call, Group, type Num, name, parameters, type SetOf, Term } from "./term.ts";

/** What `game()` reads of a declared name. */
interface Declaration {
  /** Names every use of it `key`, and returns the key its statement is under. */
  declare(key: string): string;
  /** What is stated under that key. */
  readonly stated: unknown;
}

const declarations = new WeakMap<object, Declaration>();

/** One name, given once to the nodes that use it. */
function naming(rename: (to: string) => void): (key: string) => void {
  let given: string | null = null;
  return (key) => {
    if (given !== null && given !== key)
      throw new Error(`one declaration is stated as ${given} and as ${key}`);
    given = key;
    rename(key);
  };
}

/** A term that is a declared name, stating `stated`. */
function declared<T extends Term<unknown>>(t: T, stated: unknown): T {
  const node = t.node as Extract<Expr, { k: "name" }>;
  const give = naming((to) => {
    node.name = to;
  });
  declarations.set(t, {
    declare: (key) => {
      give(key);
      return key;
    },
    stated,
  });
  return t;
}

/** A number the board's parameters give. */
export const parameter = (stated: object): Term<"num"> =>
  declared(name<"num">(""), stated);

/** A kind of clue, at places of sort `P`. */
export class ClueKind<P extends string> extends Term<"clueKind"> {
  protected declare readonly place?: P;

  /** The number, or numbers, the clue of this kind at `x` holds: the `k`th,
   * where a place holds several. */
  at<S = "num">(
    x: Term<P | `region ${P}`>,
    ...k: (Term<"num"> | number)[]
  ): Term<NoInfer<S>> {
    return call("clue", this, x, ...k);
  }
}

/** A place is an element of the board, or a region the description names. */
type ClueStated<P> = { at: P } & Record<string, unknown>;

/** A kind of clue. One whose statement reads its own kind states it as a
 * function of it. */
export function clue<P extends string>(
  stated: ClueStated<P> | ((self: ClueKind<P>) => ClueStated<P>),
): ClueKind<P> {
  const kind = new ClueKind<P>({ k: "name", name: "" });
  return declared(kind, typeof stated === "function" ? stated(kind) : stated);
}

/** The clues of a kind. */
export const clues = <P extends string>(kind: ClueKind<P>): Term<SetOf<`clue ${P}`>> =>
  call("clues", kind);

/** What a clue kind's statement reads: the clue's place and what it holds. Of
 * no sort, so each stands where its kind's is wanted. */
export const its = { at: name<never>("at"), v: name<never>("v") };

type Lambda = (...args: never[]) => Term<unknown>;

/** A use's arguments, where a number may stand for a number. */
type Given<A> = { [K in keyof A]: A[K] extends Num ? A[K] | number : A[K] };

/**
 * A definition: a term, or a function of terms whose parameters are its own.
 * A use of it is a call, as the notation reads it, and not the body in place.
 */
export function define<S>(body: Term<S>): Term<S>;
export function define<A extends Term<unknown>[], R>(
  body: (...args: A) => Term<R>,
): (...args: Given<A>) => Term<R>;
export function define(body: Term<unknown> | Lambda): unknown {
  if (body instanceof Term) return declared(name(""), body);
  const params = parameters(body);
  const uses: Extract<Expr, { k: "call" }>[] = [];
  let called = "";
  const give = naming((to) => {
    called = to;
    for (const use of uses) use.fn = to;
  });
  const use = (...args: Term<unknown>[]): Term<unknown> => {
    const t = call(called, ...args);
    uses.push(t.node as Extract<Expr, { k: "call" }>);
    return t;
  };
  // The body is read by `game()`, when every constant it reads exists: a
  // definition may read itself, or a clue kind that reads it.
  let read: Term<unknown> | null = null;
  declarations.set(use, {
    declare: (key) => {
      give(key);
      return `${key}(${params.join(", ")})`;
    },
    get stated() {
      read ??= (body as (...args: Term<unknown>[]) => Term<unknown>)(
        ...params.map((p) => name(p)),
      );
      return read;
    },
  });
  return use;
}

/** `T`, as the builders write it: a term where a formula stands, a group where
 * binders do and a sentence where a clause does. */
export type Authored<T> = T extends Expr
  ? Term<unknown> | number
  : T extends Binder[]
    ? // Any group, whatever it binds.
      { readonly binders: readonly Binder[] }
    : T extends Piece[]
      ? Said
      : T extends readonly (infer U)[]
        ? Authored<U>[]
        : T extends object
          ? { [K in keyof T]: Authored<T[K]> }
          : T;

/** The sections whose entries are declarations. */
type Declaring = "sizes" | "clues" | "define";

/** A description as a module writes it. */
export type Stated<T> = T extends object
  ? {
      [K in keyof T]: K extends Declaring
        ? Record<string, unknown>
        : K extends "variations" | "breaks"
          ? Record<string, unknown>
          : Authored<T[K]>;
    }
  : never;

const DECLARING: ReadonlySet<string> = new Set(["sizes", "clues", "define"]);

/** `part`, a description or what a variation adds to one, with each declared
 * name given and each declaration replaced by what it states. */
function declaring(part: Record<string, unknown>): Record<string, unknown> {
  const out = { ...part };
  for (const section of DECLARING) {
    const entries = out[section] as Record<string, unknown> | undefined;
    if (entries === undefined) continue;
    out[section] = Object.fromEntries(
      Object.entries(entries).map(([key, value]) => {
        const d = declarations.get(value as object);
        return d === undefined ? [key, value] : [d.declare(key), d.stated];
      }),
    );
  }
  // A break is a definition under `when`, and is named as one.
  const breaks = out["breaks"] as Record<string, { when: object }> | undefined;
  if (breaks !== undefined)
    out["breaks"] = Object.fromEntries(
      Object.entries(breaks).map(([key, value]) => {
        const d = declarations.get(value.when);
        return d === undefined
          ? [key, value]
          : [d.declare(key), { ...value, when: d.stated }];
      }),
    );
  const variations = out["variations"] as
    | Record<string, Record<string, Record<string, unknown> | undefined>>
    | undefined;
  if (variations !== undefined)
    out["variations"] = Object.fromEntries(
      Object.entries(variations).map(([of, v]) => [
        of,
        Object.fromEntries(
          Object.entries(v).map(([k, x]) => [
            k,
            (k === "add" || k === "replace") && x !== undefined ? declaring(x) : x,
          ]),
        ),
      ]),
    );
  return out;
}

/** The terms a sentence may name, each under its key: those of every `terms`
 * the sentence stands under. */
type Scope = readonly (readonly [string, unknown])[];

function nameOf(scope: Scope, t: Term<unknown>): string {
  const own = t.node.k === "name" ? t.node.name : null;
  if (own !== null && scope.some(([key]) => key === own)) return own;
  const key = scope.find(([, term]) => term === t)?.[0] ?? own;
  if (key === null)
    throw new Error("a sentence names a formula no term holds: state it in terms");
  return key;
}

/** A copy of the formula `e`, sharing no node with another. */
function copy<T extends Expr | Binder[]>(e: T): T {
  return JSON.parse(JSON.stringify(e), (key, v: unknown) => {
    if ((key === "name" || key === "fn") && v === "")
      throw new Error("a declaration is used and stated under no key");
    return v;
  }) as T;
}

/** `v` as the tree it states. */
function tree(v: unknown, scope: Scope): unknown {
  if (v instanceof Term) return copy(v.node);
  if (v instanceof Group) return copy([...v.binders]);
  if (v instanceof Said)
    return clauseOf(v, (t) => {
      const n = nameOf(scope, t);
      if (n === "") throw new Error("a declaration is used and stated under no key");
      return n;
    });
  if (typeof v === "function")
    throw new Error("a function stands where no definition is stated");
  if (Array.isArray(v)) return v.map((x) => tree(x, scope));
  if (v === null || typeof v !== "object") return v;
  const terms = (v as { terms?: unknown }).terms;
  const inner =
    typeof terms === "object" && terms !== null
      ? [...Object.entries(terms), ...scope]
      : scope;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tree(x, inner)]));
}

/** The tree of a description. */
export function game(stated: Stated<Game>): Game {
  return rewritten(tree(declaring(stated as Record<string, unknown>), []));
}
