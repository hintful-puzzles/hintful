/**
 * What the compiler of a planning game's play asks of its board, whichever part
 * asks: how a layer's values lie, how its pieces are turned, and what a network
 * or a pile is made of.
 */

import { CompileError, type Sort } from "../compile-sorts.ts";
import {
  type LayerJson,
  OPEN_DOMAIN,
  type PlanningApplied,
  type PlanningJson,
} from "../description.ts";
import {
  type Binder,
  conjuncts,
  type Expr,
  equalTrees,
  filled,
  isName,
  names,
  states,
} from "../expr.ts";

/** A compiled move's binders, and the sort of each. */
export interface MoveBinders {
  readonly name: string;
  readonly binders: readonly Binder[];
  readonly sorts: ReadonlyMap<string, Sort>;
}

type Layers = Readonly<Record<string, LayerJson>>;

/** Whether `b` is `g in cells where L(g) = v`, whose layer `L` holds `v` on
 * one cell of any position: an arrangement of each value once, or the value
 * `L` holds `once`. */
export function positionGives(b: Binder, layers: Layers): boolean {
  if (b.kind !== "in" || b.of.k !== "name" || b.of.name !== "cells") return false;
  if (b.where === null) return false;
  const holdsOnce = (read: Expr, v: Expr): boolean => {
    if (read.k !== "call" || read.args.length !== 1 || names(v, b.name)) return false;
    const [at] = read.args;
    const layer = Object.hasOwn(layers, read.fn) ? layers[read.fn] : null;
    if (at.k !== "name" || at.name !== b.name) return false;
    if (layer === null || layer.over !== undefined) return false;
    if (states(layer.arranged ?? null, "1")) return true;
    const once = layer.once === undefined ? null : layer.once;
    return once?.k === "num" && v.k === "num" && once.v === v.v;
  };
  return conjuncts(b.where).some(
    (e) =>
      e.k === "bin" && e.op === "=" && (holdsOnce(e.a, e.b) || holdsOnce(e.b, e.a)),
  );
}

/** Whether a layer is an arrangement of each of its values on one cell. */
export const isArranged = (layer?: LayerJson): boolean =>
  layer !== undefined &&
  layer.over === undefined &&
  states(layer.arranged ?? null, "1");

/** Whether a layer is an arrangement of values, some maybe on several cells. */
export const mayRepeat = (layer?: LayerJson): boolean =>
  layer?.arranged !== undefined && layer.over === undefined && !isArranged(layer);

/** The layer that says how far each piece of another is turned (`turns`). */
export interface Turning {
  readonly layer: string;
  readonly pieces: string;
  /** How many ways a piece may face. */
  readonly ways: number;
  /** The variation that adds it, or `null` where none does. */
  readonly on: string | null;
}

/** The game's {@link Turning}, or `null` where it has none. Refused unless the
 * pieces are an arrangement that moves permute, and each move that assigns one
 * of the two layers assigns the other. */
export function turningOf({ json, moves }: PlanningApplied): Turning | null {
  const { position, freedom, variations } = json;
  const [first, second] = Object.entries(position).filter(
    ([, l]) => l.turns !== undefined,
  );
  if (first === undefined) return null;
  const [layer, { turns = "", domain, over }] = first;
  const refuse = (why: string): never => {
    throw new CompileError(`position ${layer}: turns ${turns}, and ${why}`);
  };
  if (second !== undefined) refuse(`${second[0]} turns pieces too`);
  if (freedom.kind !== "permute") refuse("freedom is not permute");
  const pieces = Object.hasOwn(position, turns) ? position[turns] : undefined;
  if (!isArranged(pieces) && !mayRepeat(pieces)) refuse("that is no arrangement");
  const last = rangeTop(domain);
  if (over !== undefined || last === null || last === 0)
    return refuse("it is no range of ways to face, from 0");
  for (const { name, set } of moves) {
    const assigns = (l: string): boolean =>
      set.some(({ assign }) => Object.hasOwn(assign, l));
    if (assigns(turns) !== assigns(layer))
      refuse(`move ${name} assigns one of them alone`);
  }
  const by = Object.entries(variations ?? {}).find(([, v]) =>
    Object.hasOwn(v.add?.position ?? {}, layer),
  );
  return { layer, pieces: turns, ways: last + 1, on: by?.[0] ?? null };
}

/** The least value of layer `name`, refused unless it is an arrangement of as
 * many as the cells of the grid, from 0 or from 1. */
export function everyCellFrom(
  where: string,
  name: string,
  { position, space: { grid } }: PlanningJson,
): number {
  const everyCell = ["range(0, W * H - 1)", "range(1, W * H)"];
  const layer = Object.hasOwn(position, name) ? position[name] : undefined;
  const from = everyCell.findIndex(
    (src) =>
      layer && grid && equalTrees(layer.domain, filled(src, { W: grid.w, H: grid.h })),
  );
  if (!isArranged(layer) || from < 0)
    throw new CompileError(
      `${where} ${name}, no arrangement of ${everyCell.join(" or ")}, W and H the grid's sides`,
    );
  return from;
}

/** The definition that says each string's color, where the board's tubes hang,
 * or `null`. */
export const hungBy = ({ play }: Pick<PlanningJson, "play">): string | null =>
  (play?.draw ?? []).flatMap((d) =>
    "tubes" in d && d.hangs !== undefined ? [d.hangs] : [],
  )[0] ?? null;

/** The layers a board of hooked ropes has, as its segment or its drawing names
 * them. */
export const ropeLayers = (s: {
  readonly ropes: string;
  readonly tangle: string;
  readonly homes?: string;
  readonly fixed?: string;
}): string[] => [s.ropes, s.tangle, s.homes, s.fixed].filter((n) => n !== undefined);

/** Whether a layer is one number of the board, of any integer. */
export const isCount = (layer: LayerJson): boolean =>
  layer.over === "board" && isName(layer.domain, OPEN_DOMAIN);

/** Whether a layer holds a value of 0 or 1 a cell. */
export const isBit = (layer: LayerJson): boolean =>
  layer.over === undefined &&
  (states(layer.domain, "{0, 1}") || states(layer.domain, "range(0, 1)"));

/** `a`, where `domain` is `range(0, a)` of a number `a`, or `null`. */
function rangeTop(domain: Expr): number | null {
  if (domain.k !== "call" || domain.fn !== "range") return null;
  const [least, most] = domain.args;
  return domain.args.length === 2 &&
    least.k === "num" &&
    least.v === 0 &&
    most.k === "num"
    ? most.v
    : null;
}

export const UP_TO_AREA = "range(0, W * H), W and H the grid's sides";

/** Whether `domain` is the numbers from 0 to one for each cell of the grid. */
export const upToArea = (
  domain: Expr | null,
  grid: PlanningJson["space"]["grid"],
): boolean =>
  domain !== null &&
  grid !== undefined &&
  equalTrees(domain, filled("range(0, W * H)", { W: grid.w, H: grid.h }));

/** Refuses `pieces` at `where` unless its layer holds up to a number a cell
 * of the grid, which the ID's reader gives the pieces, and each layer beside
 * it a bit. */
export function checkPieces(
  where: string,
  {
    pieces,
    wall,
    gate,
    goal,
  }: {
    readonly pieces: string;
    readonly wall?: string;
    readonly gate?: string;
    readonly goal?: string;
  },
  { position, space: { grid } }: PlanningJson,
): void {
  const layer = Object.hasOwn(position, pieces) ? position[pieces] : undefined;
  if (layer?.over !== undefined || !upToArea(layer?.domain ?? null, grid))
    throw new CompileError(`${where}: pieces of ${pieces}, no layer of ${UP_TO_AREA}`);
  for (const bits of [wall, gate, goal])
    if (bits !== undefined && !(Object.hasOwn(position, bits) && isBit(position[bits])))
      throw new CompileError(`${where}: ${bits} beside pieces, not a 0 or 1 a cell`);
}

/** Where a board holds its network, refused unless `network` names what the
 * engine makes it of: a layer of a cell's four sides, the one table, from a
 * cell and a side to a cell, and a size of 0 and 1 that a choice gives. */
export function networkOf({ network, position, space, sizes, settings }: PlanningJson) {
  if (network === undefined) throw new CompileError("network: the game states none");
  const { wires, across, wraps } = network;
  const layer = Object.hasOwn(position, wires) ? position[wires] : undefined;
  if (layer?.over !== undefined || !states(layer?.domain ?? null, "range(0, 15)"))
    throw new CompileError(`network: wires of ${wires}, no layer of range(0, 15)`);
  const tables = Object.entries(space.tables ?? {});
  const [[name, { of, to }] = ["", { of: [], to: "" }]] = tables;
  if (tables.length !== 1 || name !== across || `${of} ${to}` !== "cell,num cell")
    throw new CompileError(
      `network: ${across}, not the one table, of a cell and a number to a cell`,
    );
  const range = Object.hasOwn(sizes, wraps) ? sizes[wraps] : undefined;
  const by = settings?.[wraps];
  if (
    range?.min !== 0 ||
    range.max !== 1 ||
    by?.kind !== "choice" ||
    by.gives !== "size"
  )
    throw new CompileError(
      `network: wraps by ${wraps}, no size of 0 and 1 that a choice gives`,
    );
  return { wires, across, wraps };
}

/** The square's units of area to a point, which the points are drawn and
 * laid on. */
export function densityOf({ play }: PlanningJson): number {
  const [drawn] = (play?.draw ?? []).flatMap((d) => ("points" in d ? [d] : []));
  if (drawn === undefined)
    throw new CompileError("id: a circle is laid on a board of points");
  return drawn.density;
}

/** Refuses a segment `kind` of `layers` unless each is of every integer a
 * cell. */
export function checkOpen(
  kind: string,
  layers: readonly string[],
  { position }: PlanningJson,
): void {
  for (const name of layers) {
    const layer = Object.hasOwn(position, name) ? position[name] : null;
    if (
      layer === null ||
      layer.over !== undefined ||
      !isName(layer.domain, OPEN_DOMAIN)
    )
      throw new CompileError(
        `id: ${kind} of ${name}, no layer of every integer a cell`,
      );
  }
}
