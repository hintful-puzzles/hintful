/**
 * The values a planning game's ID may hold, layer by layer, which its reader
 * bounds them by and its drawing takes its colors from.
 */

import { CompileError } from "../compile-sorts.ts";
import {
  OPEN_DOMAIN,
  type PlanningJson,
  type PositionSegmentJson,
} from "../description.ts";
import { type Expr, equalTrees, isName, names, parse } from "../expr.ts";
import { isBit } from "./board.ts";

/** The sizes the ID writes, each in a `number` segment of its own. */
export const sizesWritten = (
  id: readonly PositionSegmentJson[] = [],
): readonly string[] => id.flatMap((s) => ("number" in s ? [s.number] : []));

/** Refuses letters that do not stand for the values `least` to `most`. */
function checkLetters(
  s: { digits?: unknown; least?: unknown },
  letters: string,
  least: Expr,
  most: Expr,
  where: string,
): void {
  const lower = letters.toLowerCase();
  if (new Set(lower).size !== lower.length)
    throw new CompileError(`${where}, whose letters repeat a letter`);
  if (s.digits !== undefined || s.least !== undefined)
    throw new CompileError(`${where}, whose letters stand for digits or a least`);
  const is = (e: Expr, v: number): boolean => e.k === "num" && e.v === v;
  if (!is(least, 0) || !is(most, letters.length - 1))
    throw new CompileError(
      `${where}, whose domain is not range(0, ${letters.length - 1}) for its letters`,
    );
}

/** The layers the ID writes as free values, each with the least and most a
 * desc holds and its domain's least, refused unless the domain is `range(a,
 * b)` of what the board is read with: numbers, the grid and the sizes no
 * segment writes. A segment's `least` is a number above the domain's. */
export function freeValues({ id = [], position, deal, space }: PlanningJson): {
  readonly layer: string;
  readonly least: Expr;
  readonly most: Expr;
  readonly domainLeast: Expr;
}[] {
  const written = sizesWritten(id);
  return id.flatMap((s) => {
    const contained = containerBounds(s, { position, space }, written);
    if (contained !== null) return contained;
    if (!("values" in s)) return [];
    const where = `id: values of ${s.values}`;
    const layer = Object.hasOwn(position, s.values) ? position[s.values] : null;
    if (layer === null || layer.over !== undefined || layer.arranged !== undefined)
      throw new CompileError(`${where}, no layer of a value a cell`);
    if (isName(layer.domain, OPEN_DOMAIN)) return [dealtBounds(s, deal, where)];
    const domain = layer.domain;
    if (domain.k !== "call" || domain.fn !== "range" || domain.args.length !== 2)
      throw new CompileError(`${where}, whose domain is no range(a, b)`);
    const [least, most] = domain.args;
    if (s.letters !== undefined) checkLetters(s, s.letters, least, most, where);
    for (const size of written)
      if (names(domain, size))
        throw new CompileError(
          `${where}, whose domain reads ${size}, which the id writes`,
        );
    if (s.least === undefined)
      return [{ layer: s.values, least, most, domainLeast: least }];
    if (least.k !== "num" || s.least <= least.v)
      throw new CompileError(`${where}, whose least is not above its domain's number`);
    return [
      {
        layer: s.values,
        least: { k: "num", v: s.least } as Expr,
        most,
        domainLeast: least,
      },
    ];
  });
}

/** The values a `values` segment writes of a layer of every integer: those
 * the cards its decks hold, or up to the most a split board has: the one
 * statement of what a board may start with. */
function dealtBounds(
  s: Extract<PositionSegmentJson, { values: string }>,
  deal: PlanningJson["deal"],
  where: string,
) {
  const split = deal?.split?.layer === s.values ? deal.split : null;
  if (split === null && deal?.cards?.layer !== s.values)
    throw new CompileError(`${where}, of every integer, and no deck deals it`);
  if (s.letters !== undefined || s.digits !== undefined || s.least !== undefined)
    throw new CompileError(`${where}, of every integer, written as more than numbers`);
  // A split board may be written with squares already empty.
  if (split !== null) return boundsOf(s.values, 0, split.most);
  const held = (deal?.cards?.decks ?? []).flatMap((d) => d.values);
  return boundsOf(s.values, Math.min(...held), Math.max(...held));
}

/** The bounds of `layer`'s values in an ID, where its domain has none. */
function boundsOf(layer: string, a: number, b: number) {
  const [least, most] = [a, b].map((v) => ({ k: "num", v }) as Expr);
  return { layer, least, most, domainLeast: least };
}

/** The values a `tubes` segment writes: 1 to the domain's most, since a ball
 * is a color from 1 and an empty slot is the domain's 0. */
function tubesBounds(
  s: Extract<PositionSegmentJson, { tubes: string }>,
  position: PlanningJson["position"],
  written: readonly string[],
) {
  const where = `id: tubes of ${s.tubes}`;
  const layer = Object.hasOwn(position, s.tubes) ? position[s.tubes] : null;
  if (layer === null || layer.over !== undefined || layer.arranged !== undefined)
    throw new CompileError(`${where}, no layer of a value a cell`);
  const domain = layer.domain;
  if (domain.k !== "call" || domain.fn !== "range" || domain.args.length !== 2)
    throw new CompileError(`${where}, whose domain is no range(a, b)`);
  const [least, most] = domain.args;
  if (least.k !== "num" || least.v !== 0)
    throw new CompileError(`${where}, whose domain is not from 0`);
  if (new Set(s.letters).size !== s.letters.length)
    throw new CompileError(`${where}, whose letters repeat a letter`);
  if (s.break.length === 0 || s.letters.includes(s.break))
    throw new CompileError(`${where}, whose break is a letter or nothing`);
  for (const size of written)
    if (names(domain, size))
      throw new CompileError(
        `${where}, whose domain reads ${size}, which the id writes`,
      );
  return {
    layer: s.tubes,
    least: { k: "num", v: 1 } as Expr,
    most,
    domainLeast: least,
  };
}

/** The values a segment of tubes or of hooked ropes writes, refused where
 * its layers do not fit it, or `null` for a segment of another kind. */
export function containerBounds(
  s: PositionSegmentJson,
  json: Pick<PlanningJson, "position" | "space">,
  written: readonly string[],
) {
  if ("tubes" in s) return [tubesBounds(s, json.position, written)];
  if ("ropes" in s) return ropesBounds(s, json, written);
  if ("spots" in s) return [spotsBounds(s, json, written)];
  return null;
}

/** The values a `spots` segment writes, each once, of a layer of a grid whose
 * domain is `range(0, n)` of what the board is read with. */
function spotsBounds(
  { spots }: Extract<PositionSegmentJson, { spots: string }>,
  { position, space }: Pick<PlanningJson, "position" | "space">,
  written: readonly string[],
) {
  const where = `id: spots of ${spots}`;
  if (space.grid === undefined) throw new CompileError(`${where}, on no grid`);
  const layer = Object.hasOwn(position, spots) ? position[spots] : null;
  const domain = layer?.domain;
  if (
    layer === null ||
    layer.over !== undefined ||
    domain?.k !== "call" ||
    domain.fn !== "range" ||
    domain.args.length !== 2 ||
    !equalTrees(domain.args[0], parse("0"))
  )
    throw new CompileError(`${where}, no layer of range(0, n) a cell`);
  const [least, most] = domain.args;
  for (const size of written)
    if (names(most, size))
      throw new CompileError(
        `${where}, whose domain reads ${size}, which the id writes`,
      );
  return { layer: spots, least, most, domainLeast: least };
}

/** The values a `ropes` segment writes of its pegs: 1 to the domain's most,
 * `2 * n` for `n` ropes, since 0 is an empty hole; and of its sockets, 0 to the
 * ropes', or to 0 on a board of none. Refused unless each is a value a cell of a
 * grid from 0, `tangle` is the layer of the ropes' bends and crossings, and
 * `fixed` is of 0 and 1. */
function ropesBounds(
  s: Extract<PositionSegmentJson, { ropes: string }>,
  { position, space }: Pick<PlanningJson, "position" | "space">,
  written: readonly string[],
) {
  const where = `id: ropes of ${s.ropes}`;
  if (space.grid === undefined) throw new CompileError(`${where}, on no grid of holes`);
  const tangle = Object.hasOwn(position, s.tangle) ? position[s.tangle] : null;
  if (tangle?.over !== "tangle")
    throw new CompileError(
      `${where}, whose tangle ${s.tangle} is no layer over tangle`,
    );
  const { fixed } = s;
  if (
    fixed !== undefined &&
    !(Object.hasOwn(position, fixed) && isBit(position[fixed]))
  )
    throw new CompileError(`${where}, whose fixed ${fixed} is no layer of 0 and 1`);
  const most = (name: string) =>
    mostFromZero(`id: ropes of ${name}`, name, position, written);
  const from = (v: number) => ({ k: "num", v }) as Expr;
  const pegs = {
    layer: s.ropes,
    least: from(1),
    most: most(s.ropes),
    domainLeast: from(0),
  };
  if (s.homes === undefined) return [pegs];
  return [
    pegs,
    { layer: s.homes, least: from(0), most: most(s.homes), domainLeast: from(0) },
  ];
}

/** The most of layer `name`'s domain, refused unless it is a value a cell of
 * `range(0, n)`, and `n` reads no size the id writes. */
function mostFromZero(
  where: string,
  name: string,
  position: PlanningJson["position"],
  written: readonly string[],
): Expr {
  const layer = Object.hasOwn(position, name) ? position[name] : null;
  if (layer === null || layer.over !== undefined || layer.arranged !== undefined)
    throw new CompileError(`${where}, no layer of a value a cell`);
  const domain = layer.domain;
  if (domain.k !== "call" || domain.fn !== "range" || domain.args.length !== 2)
    throw new CompileError(`${where}, whose domain is no range(a, b)`);
  const [least, most] = domain.args;
  if (least.k !== "num" || least.v !== 0)
    throw new CompileError(`${where}, whose domain is not from 0`);
  for (const size of written)
    if (names(domain, size))
      throw new CompileError(
        `${where}, whose domain reads ${size}, which the id writes`,
      );
  return most;
}
