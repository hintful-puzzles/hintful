/**
 * What the engine's position board (`engine/position/game.ts`) reads of a
 * planning game's description beside its rules (`play:` and `id:`): a gesture
 * checked to give its move's binders, what is drawn, the menu's boards, and
 * the game ID's segments.
 */

import { CompileError, type Env, type Sort, show } from "./compile-sorts.ts";
import type { LayerJson, PlanningJson, PositionPlayJson } from "./description.ts";
import { type Binder, conjuncts, type Expr, names, parse } from "./expr.ts";
import { Letters } from "./fill/letters.ts";
import { sizeOf } from "./fill/menu.ts";
import {
  choiceOut,
  numberOut,
  type SettingOut,
  type SettingsJson,
} from "./fill/settings.ts";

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

/** The one gesture, which the engine plays. A click on a cell makes one move,
 * so it could not tell a second from the first. */
function gestureOf(gestures: PositionPlayJson["gestures"]) {
  const [first, second] = Object.entries(gestures);
  if (second !== undefined)
    throw new CompileError(
      `play gestures: a tap makes both ${first[0]} and ${second[0]}`,
    );
  const [move, { tap, does }] = first;
  return { move, tap, does };
}

/** What the engine draws: one pair, of a layer of two values, and at most one
 * diagram, of a dealt relation. */
function drawOf(draw: NonNullable<PositionPlayJson["draw"]>, applied: PlanningJson) {
  const pairs = draw.flatMap((d) => ("pair" in d ? [d] : []));
  const diagrams = draw.flatMap((d) => ("diagram" in d ? [d.diagram] : []));
  if (pairs.length !== 1 || diagrams.length > 1)
    throw new CompileError("play draw: one pair, and at most one diagram");
  const [{ pair: layer, first, glyphs }] = pairs;
  const { position, space } = applied;
  if (!Object.hasOwn(position, layer) || !isBit(position[layer]))
    throw new CompileError(`play draw: ${layer} is no layer of 0 or 1 a cell`);
  const [diagram] = diagrams;
  if (diagram === undefined) return { pair: { layer, first, glyphs } };
  if (!Object.hasOwn(space.relations ?? {}, diagram))
    throw new CompileError(`play draw: no relation ${diagram}`);
  return { pair: { layer, first, glyphs }, diagram };
}

/** A planning game's settings, each a number or a choice that gives a size or
 * a ruleset: nothing of such a game reads another. A size no setting gives,
 * or a second ruleset field, is refused. */
export function positionSettings(json: PlanningJson, env: Env): SettingOut[] {
  const letters = new Letters();
  const board = boardJson(json);
  const out = Object.entries(json.settings ?? {}).map(([id, s]) => {
    if (s.gives !== "size" && s.gives !== "ruleset")
      throw new CompileError(`settings ${id}: gives no size or ruleset`);
    if (s.after !== undefined)
      throw new CompileError(`settings ${id}: after a tier, and there is none`);
    return s.kind === "number"
      ? numberOut(board, env, id, s, [], letters)
      : choiceOut(board, env, id, s, [], letters);
  });
  if (out.filter((s) => s.kind === "choice").length > 1)
    throw new CompileError("settings: a game has one field of rulesets");
  if (json.play !== undefined)
    for (const n of env.sizes.names)
      if (!out.some((s) => s.id === n && "gives" in s && s.gives === "size"))
        throw new CompileError(`play: no setting gives the size ${n}`);
  return out;
}

/** What a setting or a menu's board reads of `json`. */
const boardJson = ({ sizes, space, settings }: PlanningJson): SettingsJson => ({
  sizes,
  space,
  ...(settings === undefined ? {} : { settings }),
});

/** Whether a layer holds a value of 0 or 1 a cell. */
export const isBit = (layer: LayerJson): boolean =>
  layer.over === undefined &&
  ["{0,1}", "range(0,1)"].includes(layer.domain.replaceAll(" ", ""));

/** The game ID's segments, refused unless they write each layer once, and
 * nothing the board deals is left unwritten. */
function segmentsOf(json: PlanningJson, applied: PlanningJson) {
  const id = json.id ?? [];
  const isRelation = (name: string): boolean =>
    Object.hasOwn(applied.space.relations ?? {}, name);
  for (const { bits } of id) {
    const layer = Object.hasOwn(applied.position, bits) ? applied.position[bits] : null;
    if (layer === null && !isRelation(bits))
      throw new CompileError(`id: no layer or relation ${bits}`);
    if (layer !== null && isRelation(bits))
      throw new CompileError(`id: ${bits} is both a layer and a relation`);
    if (layer !== null && !isBit(layer))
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
    if (isRelation(s.bits)) return { ...s, relation: true };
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
  settings: readonly SettingOut[],
): string[] {
  const { play } = json;
  if (play === undefined) return [];
  checkGestures(json, applied, play.gestures, moves);
  const { grid } = json.space;
  if (grid === undefined || grid.w === grid.h)
    throw new CompileError("play: a grid with a width and a height of its own");
  const size = json.sizes[grid.w];
  const high = json.sizes[grid.h];
  if (size === undefined || high === undefined || size.step !== undefined)
    throw new CompileError("play: a width and height in steps of 1");
  if (size.min !== high.min || size.max !== high.max || high.step !== undefined)
    throw new CompileError("play: the width and height have one range");
  const { boards, default: byDefault, draw, noMistakes } = play;
  if (boards === undefined || draw === undefined || noMistakes === undefined)
    throw new CompileError(
      "play: a planning game states its boards, draw and noMistakes",
    );
  if (byDefault !== undefined && !boards.includes(byDefault))
    throw new CompileError(`play default: ${byDefault} is not in boards`);
  const id = segmentsOf(json, applied);
  const boardOf = sizeOf(boardJson(json));
  const out = {
    size,
    settings,
    boards: boards.map(boardOf),
    default: boardOf(byDefault ?? boards[0] ?? ""),
    gesture: gestureOf(play.gestures),
    draw: drawOf(draw, applied),
    noMistakes,
    id,
    ...(play.hintMarks === undefined ? {} : { hintMarks: play.hintMarks }),
  };
  return [
    "/** What the engine builds the game from, beside its rules. */",
    `export const play = ${JSON.stringify(out)} as const;`,
    "",
  ];
}
