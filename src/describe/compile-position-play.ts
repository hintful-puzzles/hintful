/**
 * What the engine's position board (`engine/position/game.ts`) reads of a
 * planning game's description beside its rules (`play:` and `id:`): a gesture
 * checked to give its move's binders, the menu's boards, and the game ID's
 * segments.
 */

import { CompileError, type Sort, show } from "./compile-sorts.ts";
import type { LayerJson, PlanningJson, PositionPlayJson } from "./description.ts";
import { type Binder, conjuncts, type Expr, names, parse } from "./expr.ts";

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
function positionGives(b: Binder, layers: Layers): boolean {
  if (b.kind !== "in" || b.of.k !== "name" || b.of.name !== "cells") return false;
  if (b.where === null) return false;
  const holdsOnce = (read: Expr, v: Expr): boolean => {
    if (read.k !== "call" || read.args.length !== 1 || names(v, b.name)) return false;
    const [at] = read.args;
    const layer = Object.hasOwn(layers, read.fn) ? layers[read.fn] : null;
    if (at.k !== "name" || at.name !== b.name) return false;
    if (layer === null || layer.over !== undefined) return false;
    if (layer.arranged?.trim() === "1") return true;
    const once = layer.once === undefined ? null : parse(layer.once);
    return once?.k === "num" && v.k === "num" && once.v === v.v;
  };
  return conjuncts(b.where).some(
    (e) =>
      e.k === "bin" && e.op === "=" && (holdsOnce(e.a, e.b) || holdsOnce(e.b, e.a)),
  );
}

/**
 * Refuses a move with no gesture, a gesture for no move, and one that leaves
 * a binder of its move neither it nor the position gives. The layers are read
 * both as `json` states them and as `applied`, with every variation on: a
 * binder the position gives is given on every board.
 */
function checkGestures(
  json: PlanningJson,
  applied: PlanningJson,
  gestures: PositionPlayJson["gestures"],
  moves: readonly MoveBinders[],
): void {
  for (const name of Object.keys(gestures))
    if (!moves.some((m) => m.name === name))
      throw new CompileError(`play gestures: no move ${name}`);
  for (const { name, binders, sorts } of moves) {
    const where = `play gestures ${name}`;
    if (!Object.hasOwn(gestures, name))
      throw new CompileError(`${where}: the move has no gesture`);
    const { tap } = gestures[name];
    // A name for a term is given with what the term reads.
    const free = binders.filter(
      (b) =>
        b.kind !== "let" &&
        ![json, applied].every(({ position }) => positionGives(b, position)),
    );
    if (!free.some((b) => b.name === tap))
      throw new CompileError(`${where}: the tap gives ${tap}, no free binder of it`);
    const sort = sorts.get(tap);
    if (sort?.k !== "elem" || sort.e !== "cell")
      throw new CompileError(
        `${where}: the tap gives a cell, and ${tap} is ${sort === undefined ? "none" : show(sort)}`,
      );
    for (const b of free)
      if (b.name !== tap)
        throw new CompileError(
          `${where}: neither the gesture nor the position gives ${b.name}`,
        );
  }
}

/** A planning game's `boards:` entry, its width and height alone. */
function boardOf(b: string): { w: number; h: number } {
  const m = /^(\d+)x(\d+)$/.exec(b);
  if (m === null) throw new CompileError(`play boards: ${b} is not WxH`);
  return { w: Number(m[1]), h: Number(m[2]) };
}

/** Whether a layer holds a value of 0 or 1 a cell. */
export const isBit = (layer: LayerJson): boolean =>
  layer.over === undefined &&
  ["{0,1}", "range(0,1)"].includes(layer.domain.replaceAll(" ", ""));

/** The game ID's segments, refused unless they write each layer once, and
 * nothing the board deals is left unwritten. */
function segmentsOf(json: PlanningJson, applied: PlanningJson) {
  const id = json.id ?? [];
  for (const { bits } of id) {
    const layer = Object.hasOwn(applied.position, bits) ? applied.position[bits] : null;
    if (layer === null) throw new CompileError(`id: no layer ${bits}`);
    if (!isBit(layer))
      throw new CompileError(`id: bits of ${bits}, not a 0 or 1 a cell`);
    if (id.filter((s) => s.bits === bits).length > 1)
      throw new CompileError(`id: ${bits} is written twice`);
  }
  const dealt = [
    ...Object.keys(applied.position),
    ...Object.keys(applied.space.relations ?? {}),
    ...Object.keys(applied.space.tables ?? {}),
  ];
  for (const name of dealt)
    if (!id.some((s) => s.bits === name))
      throw new CompileError(`id: no segment writes ${name}`);
  // A value a layer holds once, which the ID's reader holds it to.
  return id.map((s) => {
    const { once } = applied.position[s.bits];
    const value = once === undefined ? null : parse(once);
    if (value === null) return s;
    if (value.k !== "num")
      throw new CompileError(`id: ${s.bits} holds ${once} once, which is no number`);
    return { ...s, once: value.v };
  });
}

/** `play`, what the engine builds the game from, or nothing where the
 * description has no `play:`. */
export function positionPlayBlock(
  json: PlanningJson,
  applied: PlanningJson,
  moves: readonly MoveBinders[],
  sizesBeyondGrid: readonly string[],
): string[] {
  const { play } = json;
  if (play === undefined) return [];
  checkGestures(json, applied, play.gestures, moves);
  const { grid } = json.space;
  if (grid === undefined || grid.w === grid.h)
    throw new CompileError("play: a grid with a width and a height of its own");
  if (sizesBeyondGrid.length > 0)
    throw new CompileError(`play: no setting gives the size ${sizesBeyondGrid[0]}`);
  const size = json.sizes[grid.w];
  const high = json.sizes[grid.h];
  if (size === undefined || high === undefined || size.step !== undefined)
    throw new CompileError("play: a width and height in steps of 1");
  if (size.min !== high.min || size.max !== high.max || high.step !== undefined)
    throw new CompileError("play: the width and height have one range");
  const { boards, default: byDefault, noMistakes } = play;
  if (boards === undefined || noMistakes === undefined)
    throw new CompileError("play: a planning game states its boards and noMistakes");
  if (byDefault !== undefined && !boards.includes(byDefault))
    throw new CompileError(`play default: ${byDefault} is not in boards`);
  const out = {
    size,
    boards: boards.map(boardOf),
    default: boardOf(byDefault ?? boards[0] ?? ""),
    noMistakes,
    id: segmentsOf(json, applied),
  };
  return [
    "/** What the engine builds the game from, beside its rules. */",
    `export const play = ${JSON.stringify(out)} as const;`,
    "",
  ];
}
