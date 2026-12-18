/**
 * The built-ins a formula calls, one builder each, under the name the formula
 * calls it by. The compiler's table (`describe/builtins.ts`) is keyed to these
 * names, so a builder with no entry there, or an entry with no builder here,
 * does not typecheck.
 *
 * A sort here says what the editor can tell. What depends on the board (the
 * sort of the answer's elements, what a clue holds) is the compiler's to check.
 */

import type { Loose, SetOf, Term } from "./term.ts";
import { type Arg, type Bool, type Cell, call, type List, type Num } from "./term.ts";

/** What a space numbers. */
export type Element =
  | "cell"
  | "face"
  | "line"
  | "edge"
  | "slot"
  | "corner"
  | "point"
  | "center"
  | "rect"
  | "angle"
  /* A clue the whole board holds. */
  | "board"
  | `clue ${string}`
  | `region ${string}`;

type El = Term<Element>;
type Line = Term<"line">;
type Edge = Term<"edge">;
type Slot = Term<"slot">;
type Point = Term<"point">;
type Rect = Term<"rect">;
type Clue = Term<`clue ${string}`>;
type Cells = Term<SetOf<"cell">>;
type Edges = Term<SetOf<"edge">>;
/** A set of values. */
type Values = Term<SetOf<"num">>;

// Numbers and sets.
export const abs = (n: Arg<"num">): Num => call("abs", n);
export const bits = (n: Num): Values => call("bits", n);
export const range = (lo: Arg<"num">, hi: Arg<"num">): Values => call("range", lo, hi);
export const times = (d: Num): Num => call("times", d);
export const on_grid = (x: Arg<"num">, y: Arg<"num">): Bool => call("on_grid", x, y);
export const subsets = <T>(s: Term<SetOf<T>>): Term<SetOf<SetOf<T>>> =>
  call("subsets", s);
export function first<T>(s: Term<SetOf<T>>): Term<T> {
  return call("first", s);
}
export function nth(L: List, i: Arg<"num">): Num;
export function nth<T>(L: Term<SetOf<T>>, i: Arg<"num">): Term<T>;
export function nth<T>(L: List | Term<SetOf<T>>, i: Arg<"num">): Term<T> {
  return call("nth", L, i);
}
export const index = <T>(x: Term<T>, L: Term<SetOf<Loose<NoInfer<T>>>>): Num =>
  call("index", x, L);
export const before = <T>(
  x: Term<T>,
  L: Term<SetOf<Loose<NoInfer<T>>>>,
): Term<SetOf<T>> => call("before", x, L);

// The space's lookups.
export const row = (c: Cell): Line => call("row", c);
export const col = (c: Cell): Line => call("col", c);
export const peers = (c: Cell): Cells => call("peers", c);
export const adj4 = (c: Cell): Cells => call("adj4", c);
export const adj8 = (c: Cell): Cells => call("adj8", c);
export const units_of = (c: Cell): Term<SetOf<"line">> => call("units_of", c);
export const corners = (c: Cell): Term<SetOf<"corner">> => call("corners", c);
export function sight(s: Slot): Cells;
/** The sightline bent by the clues of a kind. */
export function sight(s: Slot, bent: Term<"clueKind">): Cells;
export function sight(s: Slot, ...bent: Term<"clueKind">[]): Cells {
  return call("sight", s, ...bent);
}
export const opposite = (s: Slot): Slot => call("opposite", s);
export const x = (c: Cell): Num => call("x", c);
export const y = (c: Cell): Num => call("y", c);
export const cell = (column: Arg<"num">, line: Arg<"num">): Cell =>
  call("cell", column, line);
export const across = (corner: Term<"corner">, c: Cell): Cell =>
  call("across", corner, c);

// The board's shape.
export const cells = (of: El): Cells => call("cells", of);
export const ray = (a: Cell, b: Cell): Cells => call("ray", a, b);
export const step = (c: Cell, d: Arg<"num">): Cell => call("step", c, d);
export const compass = (c: Cell, a: Arg<"num">, k: Arg<"num">): Cell =>
  call("compass", c, a, k);
export const within = (c: Cell, r: Arg<"num">): Cells => call("within", c, r);
export const rects = (c: Cell, n: Arg<"num">): Term<SetOf<"rect">> =>
  call("rects", c, n);
export const width = (r: Rect): Num => call("width", r);
export const height = (r: Rect): Num => call("height", r);
export const inner = (r: Rect): Edges => call("inner", r);
export const rim = (r: Rect): Edges => call("rim", r);
export const points = (c: Cell): Term<SetOf<"point">> => call("points", c);
export const slash = (c: Cell, k: Point): Num => call("slash", c, k);
export const straight = (j: Point, k: Point): Term<SetOf<"point">> =>
  call("straight", j, k);
export function linked(k: Point): Term<SetOf<"point">>;
export function linked(k: Point, way: Arg<"num">): Term<SetOf<"point">>;
export function linked(k: Point, ...way: Arg<"num">[]): Term<SetOf<"point">> {
  return call("linked", k, ...way);
}
export const path = (a: Cell, b: Cell, E: Edges): Edges => call("path", a, b, E);
export const through = (c: Cell, E: Edges): Cells => call("through", c, E);
export const cut_edges = (E: Edges): Edges => call("cut_edges", E);
export const connected = (S: Cells): Bool => call("connected", S);
export const cuts = (S: Cells): Cells => call("cuts", S);
export const reaches = (c: Cell, S: Cells, t: Cell): Num => call("reaches", c, S, t);
export const matched = (A: Cells, B: Cells): Bool => call("matched", A, B);
export const edge = (a: Cell, b: Cell): Edge => call("edge", a, b);
export const crossedBy = (e: Edge): Edge => call("crossedBy", e);
export const ends = (e: Edge): Cells => call("ends", e);
export const end1 = (e: Edge): Cell => call("end1", e);
export const end2 = (e: Edge): Cell => call("end2", e);
export const other = (e: Edge, c: Cell): Cell => call("other", e, c);
export const opp = (c: Cell, p: Term<"center">): Cell => call("opp", c, p);
export const mark = (c: Cell, q: Clue): Bool => call("mark", c, q);
export const edges = (of: Cell | Term<"face"> | Term<"angle">): Edges =>
  call("edges", of);
export const angles = (of: Cell | Term<"face">): Term<SetOf<"angle">> =>
  call("angles", of);
export const faces = (e: Edge): Term<SetOf<"face">> => call("faces", e);
export const apex = (a: Term<"angle">): Cell => call("apex", a);

// The marks and the answer.
export const known = (at: El): Bool => call("known", at);
export const value = (at: El): Num => call("value", at);
export const cand = (at: El): Values => call("cand", at);
/** A clue's place. */
export const at = <K extends `clue ${string}`>(
  k: Term<K>,
): Term<K extends `clue ${infer P}` ? P : never> => call("at", k);
export const per = (k: Clue): Num => call("per", k);
/** A clue's value, which is a number or a list of them. */
export const v = <S extends "num" | "list" = "num">(k: Clue): Term<NoInfer<S>> =>
  call("v", k);
export const strike = (at: El, d: Arg<"num">): Bool => call("strike", at, d);
export const place = (at: El, d: Arg<"num">): Bool => call("place", at, d);
export const related = (e: Edge): Edges => call("related", e);
export const relate = (e: Edge, f: Edge, way: Arg<"num">): Bool =>
  call("relate", e, f, way);
export const to = (c: Cell): Cell => call("to", c);
export const chain = (c: Cell): Cells => call("chain", c);
export const onward = (c: Cell, links: Arg<"num">): Cell => call("onward", c, links);
export const last = (c: Cell): Cell => call("last", c);
export function beam(s: Slot): Num;
export function beam(s: Slot, c: Cell, d: Arg<"num">): Num;
export function beam(s: Slot, ...as: [] | [Cell, Arg<"num">]): Num {
  return call("beam", s, ...as);
}
export const ahead = (s: Slot): Cell => call("ahead", s);
export const stretch = (L: Line, c: Cell, S: Cells): Cells => call("stretch", L, c, S);
export const run_lengths = (L: Line, S: Cells): List => call("run_lengths", L, S);
export const least_start = (L: Line, R: List, k: Arg<"num">, d: Arg<"num">): Num =>
  call("least_start", L, R, k, d);
export const greatest_start = (L: Line, R: List, k: Arg<"num">, d: Arg<"num">): Num =>
  call("greatest_start", L, R, k, d);
