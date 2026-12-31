/**
 * What the engine's position board (`engine/position/game.ts`) reads of a
 * planning game's description beside its rules (`play:` and `id:`): a gesture
 * checked to give its move's binders, what a move counts, what is drawn, the
 * menu's boards, and the game ID's segments.
 */

import { MAX_BOARD_AREA } from "../engine/game-id/params.ts";
import type { ListSize } from "../engine/position/params.ts";
import { SIDE_WAYS, SOLID_TILINGS } from "../engine/position/tiling.ts";
import { compileExpr } from "./compile-expr.ts";
import { body, bound, param } from "./compile-position-code.ts";
import {
  CompileError,
  type Env,
  expect,
  moduleJson,
  type Sort,
  show,
} from "./compile-sorts.ts";
import {
  type AimJson,
  type BlockJson,
  type CarryJson,
  type HoldJson,
  type LayerJson,
  OPEN_DOMAIN,
  type PickJson,
  type PlanningApplied,
  type PlanningJson,
  POSITION_PLAY_KEYS,
  type PointJson,
  type PositionPlayJson,
  type PositionSegmentJson,
  piecesStarts,
  type RunJson,
  type SlideJson,
} from "./description.ts";
import {
  type Binder,
  conjuncts,
  type Expr,
  equalTrees,
  filled,
  isName,
  nameOf,
  names,
  parse,
  states,
} from "./expr.ts";
import { Letters } from "./fill/letters.ts";
import { sizeOf, sumTerms, tierBounds } from "./fill/menu.ts";
import { numberOut } from "./fill/number-setting.ts";
import {
  choiceOut,
  flagOut,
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

type Gesture = PositionPlayJson["gestures"][string];

/** What a move's gesture is checked against: the layers as `json` states
 * them and as `applied`, and the gestures by move. */
interface GestureSite {
  readonly json: PlanningJson;
  readonly applied: PlanningJson;
  readonly gestures: PositionPlayJson["gestures"];
  readonly tiled: boolean;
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
  const site: GestureSite = {
    json,
    applied,
    gestures,
    tiled: json.space.tiles !== undefined,
  };
  const others = othersMade(gestures, moves);
  for (const move of moves) {
    const where = `play gestures ${move.name}`;
    const gesture = Object.hasOwn(gestures, move.name)
      ? gestures[move.name]
      : others.get(move.name);
    if (gesture === undefined)
      throw new CompileError(`${where}: the move has no gesture`);
    checkMoveGesture(site, where, gesture, move);
  }
}

/** The gesture that makes each move that is another's `otherwise` or
 * `back`, or a pick's button. */
function othersMade(
  gestures: PositionPlayJson["gestures"],
  moves: readonly MoveBinders[],
): Map<string, Gesture> {
  const others = new Map<string, Gesture>();
  for (const [name, gesture] of Object.entries(gestures)) {
    if ("pick" in gesture) {
      pickButtons(name, gesture, gestures, moves, others);
      continue;
    }
    if (!moves.some((m) => m.name === name))
      throw new CompileError(`play gestures: no move ${name}`);
    const [key, other] = otherNamed(gesture);
    if (other === null) continue;
    if ("keys" in gesture && gesture.otherwise !== undefined) {
      // The other move has a gesture of its own, or the keys alone make it.
      const { keys, toward } = gesture.otherwise;
      const made = moves.find((m) => m.name === other);
      if (made !== undefined)
        checkNamed(
          `play gestures ${name} otherwise`,
          "the keys give",
          [keys, toward],
          made,
        );
      if (Object.hasOwn(gestures, other)) continue;
    }
    if (!moves.some((m) => m.name === other) || other === name)
      throw new CompileError(`play gestures ${name}: ${key} ${other}, no other move`);
    others.set(other, gesture);
  }
  return others;
}

/** The other move a gesture makes, if any, and the key that names it. */
function otherNamed(gesture: Gesture): [string, string | null] {
  if ("block" in gesture) return ["back", gesture.back.move];
  if ("carry" in gesture) return ["takes", gesture.takes?.move ?? null];
  if ("tap" in gesture) return ["otherwise", gesture.otherwise ?? null];
  if ("keys" in gesture) return ["otherwise", gesture.otherwise?.move ?? null];
  return ["otherwise", null];
}

/** A pick is named for itself, and makes the moves of its buttons. */
function pickButtons(
  name: string,
  gesture: Extract<Gesture, { pick: unknown }>,
  gestures: PositionPlayJson["gestures"],
  moves: readonly MoveBinders[],
  others: Map<string, Gesture>,
): void {
  if (moves.some((m) => m.name === name))
    throw new CompileError(
      `play gestures ${name}: a pick names itself, and ${name} is a move`,
    );
  for (const move of Object.keys(gesture.buttons)) {
    if (!moves.some((m) => m.name === move))
      throw new CompileError(`play gestures ${name}: a button for no move ${move}`);
    if (Object.hasOwn(gestures, move) || others.has(move))
      throw new CompileError(`play gestures ${name}: ${move} has a gesture of its own`);
    others.set(move, gesture);
  }
}

/** Checks the gesture that makes one move, by its kind. */
function checkMoveGesture(
  site: GestureSite,
  where: string,
  gesture: Gesture,
  move: MoveBinders,
): void {
  const { json, applied, tiled } = site;
  const { name, binders, sorts } = move;
  const given = (b: Binder): boolean =>
    [json, applied].every(({ position }) => positionGives(b, position));
  if ("point" in gesture) checkPoint(where, gesture, move);
  else if ("hold" in gesture) checkHold(where, gesture, binders, sorts);
  else if ("aim" in gesture)
    checkAim(where, gesture, binders, sorts, [json, applied], tiled);
  else if ("keys" in gesture) {
    if (tiled)
      throw new CompileError(
        `${where}: the keys step to a neighbor among the eight, and a tile's sides are an aim's`,
      );
    // A move only the keys make, as another's otherwise, was checked above.
    if (Object.hasOwn(site.gestures, name))
      checkAim(
        where,
        { aim: gesture.keys, toward: gesture.toward },
        binders,
        sorts,
        [json, applied],
        false,
      );
  } else if ("drag" in gesture) checkRun(where, gesture, move);
  else if ("carry" in gesture) checkCarry(where, gesture, binders, sorts);
  else if ("pick" in gesture) checkPick(where, gesture, binders, sorts, given);
  else if ("line" in gesture) checkSlide(where, gesture, binders, applied);
  else if ("block" in gesture) checkBlock(where, gesture, binders, applied);
  else checkTap(where, gesture, move, json, given);
}

/** Refuses a tap that gives no free cell of its move, or a value of no layer
 * of the cells, and a move with a free binder the tap does not give. */
function checkTap(
  where: string,
  { tap, arrows, of, selects, otherwise }: Extract<Gesture, { tap: string }>,
  { binders, sorts }: MoveBinders,
  { position }: PlanningJson,
  given: (b: Binder) => boolean,
): void {
  if (
    selects !== undefined &&
    (of !== undefined || otherwise !== undefined || arrows !== undefined)
  )
    throw new CompileError(
      `${where}: a press selects ${selects} for one move, and has no of, otherwise or arrows`,
    );
  // A name for a term is given with what the term reads.
  const free = binders.filter((b) => b.kind !== "let" && !given(b));
  if (!free.some((b) => b.name === tap))
    throw new CompileError(`${where}: the tap gives ${tap}, no free binder of it`);
  const sort = sorts.get(tap);
  const shown = sort === undefined ? "none" : show(sort);
  if (
    of !== undefined &&
    !(Object.hasOwn(position, of) && position[of].over === undefined)
  )
    throw new CompileError(
      `${where}: the tap gives a value of ${of}, no layer of the cells`,
    );
  if (of !== undefined && sort?.k !== "num")
    throw new CompileError(
      `${where}: the tap gives a value of ${of}, and ${tap} is ${shown}`,
    );
  if (of === undefined && (sort?.k !== "elem" || sort.e !== "cell"))
    throw new CompileError(`${where}: the tap gives a cell, and ${tap} is ${shown}`);
  for (const b of free)
    if (b.name !== tap)
      throw new CompileError(
        `${where}: neither the gesture nor the position gives ${b.name}`,
      );
  if (
    arrows !== undefined &&
    !binders.some((b) => b.name === arrows.beside && given(b))
  )
    throw new CompileError(
      `${where}: the arrows act beside ${arrows.beside}, no binder the position gives`,
    );
}

/** Whether `b` is `g in cells where L(g) != 0`, any of the tokens of the layer
 * `among` that a press picks from. */
const isPicked = (b: Binder, among?: string): boolean =>
  among !== undefined &&
  b.kind === "in" &&
  isName(b.of, "cells") &&
  b.where !== null &&
  equalTrees(b.where, parse(`${among}(${b.name}) != 0`));

/** The neighbors of the cell `aim` that binder `to` ranges over, the eight, or
 * the four beside it, or `null` where it ranges over neither. */
function neighborsAimed(aim: string, to?: Binder): 4 | 8 | null {
  if (to?.kind !== "in" || to.of.k !== "call") return null;
  const { fn, args } = to.of;
  if (args.length !== 1 || !isName(args[0], aim)) return null;
  return fn === "adj8" ? 8 : fn === "adj4" ? 4 : null;
}

/** Refuses an aim whose binders are not its move's whole binding: a token's
 * cell, which the position gives, or a press picks from several, and a neighbor
 * of it among the eight or the four beside it, or on a `tiled` board a way
 * across a side of its tile. */
function checkAim(
  where: string,
  { aim, toward, among }: AimJson,
  binders: readonly Binder[],
  sorts: ReadonlyMap<string, Sort>,
  positions: readonly PlanningJson[],
  tiled: boolean,
): void {
  const [token, to] = [aim, toward].map((b) => binders.find((x) => x.name === b));
  const sort = sorts.get(aim);
  if (
    token === undefined ||
    sort?.k !== "elem" ||
    sort.e !== "cell" ||
    !(
      isPicked(token, among) ||
      positions.every(({ position }) => positionGives(token, position))
    )
  )
    throw new CompileError(
      among === undefined
        ? `${where}: the aim gives ${aim}, no cell the position gives`
        : `${where}: the aim picks ${aim}, not one of the cells where ${among} is not 0`,
    );
  if (tiled) {
    // A way across a side, numbered as a roll table reads it.
    const sides =
      to?.kind === "in" &&
      to.of.k === "set" &&
      to.of.elems.length === SIDE_WAYS.length &&
      to.of.elems.every((e, i) => e.k === "num" && e.v === i);
    if (!sides)
      throw new CompileError(
        `${where}: the aim goes toward ${toward}, not a side of ${aim}'s tile in {0, 1, 2, 3}`,
      );
  } else if (neighborsAimed(aim, to) === null)
    throw new CompileError(
      `${where}: the aim goes toward ${toward}, not a neighbor of ${aim} among the eight, or the four beside it`,
    );
  for (const b of binders)
    if (b !== token && b !== to)
      throw new CompileError(`${where}: the aim does not give ${b.name}`);
}

/** Refuses a carry whose source or target is not a cell its move binds: the
 * two a press, a drag and an arrow name. The move's other binders are the
 * ones the legal move fixes. */
function checkCarry(
  where: string,
  { from, to }: CarryJson,
  binders: readonly Binder[],
  sorts: ReadonlyMap<string, Sort>,
): void {
  if (from === to) throw new CompileError(`${where}: the carry's source is its target`);
  for (const name of [from, to]) {
    const sort = sorts.get(name);
    if (
      !binders.some((b) => b.name === name) ||
      sort?.k !== "elem" ||
      sort.e !== "cell"
    )
      throw new CompileError(`${where}: the carry gives ${name}, no cell of its move`);
  }
}

/** Refuses a pick whose two binders are not free cells of its move, a move
 * with a free binder the pick does not give, and a key two buttons share. */
function checkPick(
  where: string,
  { pick, buttons }: PickJson,
  binders: readonly Binder[],
  sorts: ReadonlyMap<string, Sort>,
  given: (b: Binder) => boolean,
): void {
  const [a, b] = pick;
  if (a === b) throw new CompileError(`${where}: the pick gives ${a} twice`);
  for (const name of pick) {
    const sort = sorts.get(name);
    const binder = binders.find((x) => x.name === name);
    if (
      binder === undefined ||
      given(binder) ||
      sort?.k !== "elem" ||
      sort.e !== "cell"
    )
      throw new CompileError(
        `${where}: the pick gives ${name}, no free cell of the move`,
      );
  }
  for (const x of binders)
    if (x.kind !== "let" && !given(x) && !pick.includes(x.name))
      throw new CompileError(
        `${where}: neither the pick nor the position gives ${x.name}`,
      );
  const keys = Object.values(buttons).flatMap(({ keys }) => [...keys]);
  const twice = keys.find((k, i) => keys.indexOf(k) !== i);
  if (twice !== undefined)
    throw new CompileError(`${where}: the key ${twice} chooses two buttons`);
}

/** Refuses a gesture's `named` binders where one is not a cell of `move`.
 * The move's other binders are the ones the legal move fixes. */
function checkNamed(
  where: string,
  what: string,
  named: readonly string[],
  { binders, sorts }: MoveBinders,
): void {
  for (const name of named) {
    const sort = sorts.get(name);
    if (
      !binders.some((b) => b.name === name) ||
      sort?.k !== "elem" ||
      sort.e !== "cell"
    )
      throw new CompileError(`${where}: ${what} ${name}, no cell of its move`);
  }
}

/** Refuses a run whose dragged cell and the cell behind it are not two cells
 * of its move, one beside the other: the line the drag goes along. */
function checkRun(where: string, { drag, behind }: RunJson, move: MoveBinders): void {
  checkNamed(where, "the drag gives", [drag, behind], move);
  const besideOf = (a: string, b: string): boolean => {
    const binder = move.binders.find((x) => x.name === a);
    return (
      binder?.kind === "in" &&
      binder.of.k === "call" &&
      binder.of.fn === "adj4" &&
      binder.of.args[0].k === "name" &&
      binder.of.args[0].name === b
    );
  };
  if (!besideOf(drag, behind) && !besideOf(behind, drag))
    throw new CompileError(
      `${where}: the drag goes along ${behind} and ${drag}, not one in adj4 of the other`,
    );
}

/** Refuses a point gesture whose binders are not its move's whole binding:
 * a point, and the three whole numbers that place it. */
function checkPoint(
  where: string,
  { point, at }: PointJson,
  { binders, sorts }: MoveBinders,
): void {
  const sort = sorts.get(point);
  if (!binders.some((b) => b.name === point) || sort?.k !== "elem" || sort.e !== "cell")
    throw new CompileError(`${where}: the point is ${point}, no cell of its move`);
  for (const name of at) {
    const binder = binders.find((b) => b.name === name);
    if (
      binder?.kind !== "in" ||
      binder.of.k !== "name" ||
      binder.of.name !== OPEN_DOMAIN
    )
      throw new CompileError(`${where}: the point goes to ${name}, not in integers`);
  }
  for (const b of binders)
    if (b.name !== point && !at.includes(b.name))
      throw new CompileError(`${where}: the point's gesture does not give ${b.name}`);
}

/** Refuses a hold whose binders are not its move's whole binding, a cell and
 * a neighbor of it: the two the engine makes each step of a journey from. */
function checkHold(
  where: string,
  { hold, toward }: HoldJson,
  binders: readonly Binder[],
  sorts: ReadonlyMap<string, Sort>,
): void {
  const [held, to] = [hold, toward].map((b) => binders.find((x) => x.name === b));
  const sort = sorts.get(hold);
  if (held?.kind !== "in" || sort?.k !== "elem" || sort.e !== "cell")
    throw new CompileError(`${where}: the hold gives ${hold}, no cell of it`);
  const beside =
    to?.kind === "in" &&
    to.of.k === "call" &&
    to.of.fn === "adj4" &&
    to.of.args[0].k === "name" &&
    to.of.args[0].name === hold;
  if (!beside)
    throw new CompileError(
      `${where}: the hold goes toward ${toward}, not a neighbor of ${hold}`,
    );
  for (const b of binders)
    if (b !== held && b !== to)
      throw new CompileError(`${where}: the hold does not give ${b.name}`);
}

/** Refuses a slide whose binders are not its move's whole binding: a line of
 * the grid, a cell of it, and that cell's place along it, which the engine
 * makes the move from. The arrows are drawn for a whole game, so its moves are
 * legal on every position or on none. */
function checkSlide(
  where: string,
  { line, to, by }: SlideJson,
  binders: readonly Binder[],
  { freedom }: PlanningJson,
): void {
  if (freedom.kind !== "permute")
    throw new CompileError(`${where}: a line slides, and freedom is not permute`);
  const [slid, cell, place] = [line, to, by].map((b) =>
    binders.find((x) => x.name === b),
  );
  const is = (name: string, e?: Expr): boolean => e?.k === "name" && e.name === name;
  const isCells = (e?: Expr): boolean =>
    e?.k === "call" && e.fn === "cells" && e.args.length === 1 && is(line, e.args[0]);
  if (slid?.kind !== "in" || !is("lines", slid.of))
    throw new CompileError(`${where}: the slide's line is ${line}, not in lines`);
  if (cell?.kind !== "in" || !isCells(cell.of))
    throw new CompileError(`${where}: the slide goes to ${to}, not in cells(${line})`);
  const along =
    place?.kind === "let" &&
    place.of.k === "call" &&
    place.of.fn === "index" &&
    is(to, place.of.args[0]) &&
    isCells(place.of.args[1]);
  if (!along)
    throw new CompileError(
      `${where}: the slide goes by ${by}, not index(${to}, cells(${line}))`,
    );
  for (const b of binders)
    if (b !== slid && b !== cell && b !== place)
      throw new CompileError(`${where}: the slide does not give ${b.name}`);
}

/** Refuses a block whose move binds anything but its first cell, or binds it
 * to other cells than those where a block of its side fits, each of which the
 * engine takes to be a block of the board. */
function checkBlock(
  where: string,
  { block, side }: BlockJson,
  binders: readonly Binder[],
  { freedom, sizes, space: { grid } }: PlanningJson,
): void {
  if (freedom.kind !== "permute")
    throw new CompileError(`${where}: a block moves, and freedom is not permute`);
  if (
    !Object.hasOwn(sizes, side) ||
    isName(grid?.w ?? null, side) ||
    isName(grid?.h ?? null, side)
  )
    throw new CompileError(`${where}: the block's side is ${side}, no size of its own`);
  const stated = `x(${block}) <= W - ${side} and y(${block}) <= H - ${side}`;
  const fits = grid ? filled(stated, { W: grid.w, H: grid.h }) : null;
  const [b, second] = binders;
  const terms = (e: Expr): string =>
    conjuncts(e)
      .map((c) => JSON.stringify(c))
      .sort()
      .join();
  const isFirst =
    second === undefined &&
    b?.kind === "in" &&
    b.of.k === "name" &&
    b.of.name === "cells" &&
    b.where !== null &&
    fits !== null &&
    terms(b.where) === terms(fits);
  if (!isFirst)
    throw new CompileError(
      `${where}: its one binder is not ${block} in cells where ${stated}, W and H the grid's sides`,
    );
}

/** The layer of pieces that move `name` takes: the one it assigns, on every
 * board. */
function carriedLayer(name: string, { moves, position }: PlanningJson): string {
  const assigned = new Set(
    moves[name].set.flatMap((s) =>
      Object.keys(s).filter((k) => Object.hasOwn(position, k)),
    ),
  );
  const [layer, second] = assigned;
  if (layer === undefined || second !== undefined || position[layer].over !== undefined)
    throw new CompileError(
      `play gestures ${name}: a held piece's move assigns one layer of cells, its pieces`,
    );
  return layer;
}

/** A held piece's move, as the engine takes it. */
export function carryingOf(
  move: string,
  { hold, toward }: HoldJson,
  applied: PlanningJson,
) {
  return { carries: move, pieces: carriedLayer(move, applied), hold, toward };
}

/** The layer of paths that every move `names` binds `tap` to a head of, by
 * `tap in cells where head(tap) = 1`: a press on any of a path's cells then
 * gives its head. `null` where the board has no paths, or one of the
 * moves binds it otherwise. */
function pathsAlong(
  tap: string,
  names: readonly string[],
  { id }: PlanningJson,
  moves: readonly MoveBinders[],
): string | null {
  const [segment] = (id ?? []).flatMap((s) => ("paths" in s ? [s] : []));
  if (segment === undefined) return null;
  const isHead = (e: Expr): boolean =>
    e.k === "bin" &&
    e.op === "=" &&
    e.a.k === "call" &&
    e.a.fn === segment.head &&
    e.a.args[0]?.k === "name" &&
    e.a.args[0].name === tap &&
    e.b.k === "num" &&
    e.b.v === 1;
  const onHeads = names.every((name) => {
    const b = moves
      .find((m) => m.name === name)
      ?.binders.find((other) => other.name === tap);
    return b?.kind === "in" && b.where !== null && conjuncts(b.where).some(isHead);
  });
  return onHeads ? segment.paths : null;
}

type GestureEntries = readonly (readonly [
  string,
  PositionPlayJson["gestures"][string],
])[];

/** What the keys and a drag make beside a tap, where either makes anything. */
function besideTap(keyed: GestureEntries, runs: GestureEntries) {
  const [keys] = keyed.flatMap(([name, g]) =>
    "keys" in g
      ? [
          {
            aims: name,
            aim: g.keys,
            toward: g.toward,
            ...(g.otherwise === undefined
              ? {}
              : {
                  otherwise: {
                    aims: g.otherwise.move,
                    aim: g.otherwise.keys,
                    toward: g.otherwise.toward,
                  },
                }),
          },
        ]
      : [],
  );
  const [run] = runs.flatMap(([name, g]) =>
    "drag" in g ? [{ runs: name, drag: g.drag, behind: g.behind }] : [],
  );
  return {
    ...(keys === undefined ? {} : { keys }),
    ...(run === undefined ? {} : { run }),
  };
}

/** The one gesture, which the engine plays. A press on a cell makes one move,
 * or the one it makes `otherwise`, so it could not tell another from it. A
 * block has one move for each button. Beside a tap, the keys may make a move
 * of their own, and a drag a run of another: each has its own input. */
/** Whether move `move`'s binder `to` is any of the board's cells, read
 * apart from every binder before it: the target of a carry that lands
 * anywhere, which no arrow from the source names. */
function landsAnywhere(
  moves: readonly MoveBinders[],
  move: string,
  to: string,
): boolean {
  const binders = moves.find((m) => m.name === move)?.binders ?? [];
  const at = binders.findIndex((b) => b.name === to);
  const b = binders[at];
  if (b === undefined || b.kind !== "in" || !isName(b.of, "cells")) return false;
  const where = b.where;
  return where === null || binders.slice(0, at).every((e) => !names(where, e.name));
}

/** A carry of `move` as the engine plays it: to a column, a tube, where it
 * names one, and walked to by the cursor where it lands anywhere. */
function liftingOf(
  move: string,
  { from, to, does, target, takes }: Extract<Gesture, { carry: true }>,
  moves: readonly MoveBinders[],
) {
  return {
    lifts: move,
    from,
    to,
    does,
    ...(takes === undefined ? {} : { takes }),
    ...(target === undefined ? {} : { columns: true as const }),
    ...(target === undefined && landsAnywhere(moves, move, to)
      ? { walks: true as const }
      : {}),
  };
}

/** An aim of `move` as the engine plays it, one of `four` ways where its
 * neighbor is among the four beside it. */
function aimingOf(move: string, gesture: AimJson, moves: readonly MoveBinders[]) {
  const to = moves
    .find((m) => m.name === move)
    ?.binders.find((b) => b.name === gesture.toward);
  const four = neighborsAimed(gesture.aim, to) === 4;
  return { aims: move, ...gesture, ...(four ? { four: true as const } : {}) };
}

export function gestureOf(
  gestures: PositionPlayJson["gestures"],
  applied: PlanningJson,
  moves: readonly MoveBinders[],
) {
  const entries = Object.entries(gestures);
  const keyed = entries.filter(([, g]) => "keys" in g);
  const runs = entries.filter(([, g]) => "drag" in g);
  const [first, second] = entries.filter(([, g]) => !("keys" in g || "drag" in g));
  if (first === undefined)
    throw new CompileError("play gestures: the keys and a drag beside no tap");
  if (second !== undefined || keyed.length > 1 || runs.length > 1)
    throw new CompileError(
      `play gestures: a press makes both ${first[0]} and ${(second ?? keyed[1] ?? runs[1])[0]}`,
    );
  const [move, gesture] = first;
  if (
    (keyed.length > 0 || runs.length > 0) &&
    !("tap" in gesture && gesture.arrows === undefined && gesture.selects === undefined)
  )
    throw new CompileError(
      `play gestures ${move}: the keys and a drag stand beside a tap with no arrows and no selection`,
    );
  const beside = besideTap(keyed, runs);
  if ("pick" in gesture) {
    if (keyed.length > 0 || runs.length > 0)
      throw new CompileError(
        `play gestures ${move}: the keys and a drag beside a pick`,
      );
    const { pick, noun, does, buttons } = gesture;
    return {
      picks: [pick[0], pick[1]] as const,
      noun,
      does,
      buttons: Object.entries(buttons).map(([made, { sign, keys }]) => ({
        move: made,
        sign,
        keys,
      })),
    };
  }
  if ("point" in gesture) {
    const { point, at, does, snap } = gesture;
    return {
      puts: move,
      point,
      at: [at[0], at[1], at[2]] as const,
      does,
      ...(snap === undefined ? {} : { snap }),
    };
  }
  if ("hold" in gesture) return carryingOf(move, gesture, applied);
  if ("aim" in gesture) return aimingOf(move, gesture, moves);
  if ("carry" in gesture) return liftingOf(move, gesture, moves);
  if ("line" in gesture) return { slides: move, ...gesture };
  if ("block" in gesture) return { move, ...gesture };
  if ("keys" in gesture || "drag" in gesture)
    throw new Error("position: the keys or a drag taken for the press");
  const { tap, does, otherwise, arrows, of, selects } = gesture;
  const made = otherwise === undefined ? [move] : [move, otherwise];
  const along = pathsAlong(tap, made, applied, moves);
  if (selects !== undefined && along !== null)
    throw new CompileError(
      `play gestures ${move}: a press selects ${selects}, and gives a path's head`,
    );
  return {
    move,
    tap,
    does,
    ...(otherwise === undefined ? {} : { otherwise }),
    ...(of === undefined ? {} : { of }),
    ...(selects === undefined ? {} : { selects }),
    ...(along === null ? {} : { along }),
    ...(arrows === undefined ? {} : { arrows }),
    ...beside,
  };
}

/** `weighs`, what each move adds to the count, or nothing where the
 * description weighs none. */
export function positionWeighsBlock(
  { play }: PlanningJson,
  moves: readonly MoveBinders[],
  env: Env,
): string[] {
  const weighs = play?.weighs;
  if (weighs === undefined) return [];
  const lines = Object.entries(weighs).flatMap(([name, src]) => {
    const where = `play weighs ${name}`;
    const move = moves.find((m) => m.name === name);
    if (move === undefined) throw new CompileError(`play weighs: no move ${name}`);
    const gesture = play?.gestures[name];
    if (gesture !== undefined && "hold" in gesture)
      throw new CompileError(`${where}: a held piece's journey counts 1`);
    const scope = new Map(
      [...move.sorts].map(([b, sort]) => [b, { code: `v_${b}`, sort }]),
    );
    const weighed = body(env, 2, (out) => {
      const v = compileExpr(src, scope, env, out);
      expect(v, "num", where);
      out.emit(`return ${v.code};`);
    });
    return [
      `  if (m.move === ${JSON.stringify(name)}) {`,
      ...bound([...move.sorts.keys()], weighed, "    "),
      "  }",
    ];
  });
  const text = lines.join("\n");
  return [
    "/** What the move `m`, played from `p`, adds to the count. */",
    `export function weighs(${param("p", text)}: Position, m: Move, ${param("sp", text)}: GridSpace, ${param("cl", text)}: Dealt): number {`,
    ...lines,
    "  return 1;",
    "}",
    "",
  ];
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

/** What the board draws that a mark is on: the sort a step's marks name it
 * by, whether it carries stripes, and whether a ring of several sorts may
 * name squares by any other (`null` where not). A piece or a path is named by
 * its layer. */
export function markedOn({ play }: PlanningJson): {
  readonly sort: string;
  readonly striped: boolean;
  readonly squares: true | null;
  /** Whether every mark stands on a cell, drawn alike whatever its sort, so
   * that a step's sort names a set of cells, as a callout's does. */
  readonly onCells: boolean;
} {
  // A block's tiles turn under marks that stand on their cells.
  const blocks = Object.values(play?.gestures ?? {}).some((g) => "block" in g);
  const marked = { squares: null, onCells: false };
  for (const d of play?.draw ?? []) {
    const listed = listedSort(d);
    if (listed !== null)
      return { sort: listed, striped: false, squares: null, onCells: true };
    if ("tiles" in d && blocks)
      return { sort: d.sort, striped: true, squares: null, onCells: true };
    if ("tiles" in d) return { ...marked, sort: d.sort, striped: false, squares: true };
    if ("network" in d) return { ...marked, sort: d.sort, striped: false };
    if ("discs" in d)
      return { sort: d.sort, striped: true, squares: null, onCells: true };
    if ("tubes" in d)
      return { sort: d.tubes, striped: true, squares: null, onCells: true };
    if ("ropes" in d)
      return { sort: d.ropes, striped: true, squares: null, onCells: true };
    // Only an outline stands on a square of cells, which has no stripes.
    // A push stands on two squares, which are striped across.
    if ("cells" in d)
      return {
        sort: "cell",
        striped: (play?.draw ?? []).some((m) => "mover" in m && m.pushes !== undefined),
        squares: null,
        onCells: true,
      };
    if ("pieces" in d) return { ...marked, sort: d.pieces, striped: true };
    if ("paths" in d) return { ...marked, sort: d.paths, striped: true };
  }
  return { ...marked, sort: "cell", striped: true };
}

type DrawJson = NonNullable<PositionPlayJson["draw"]>[number];

/** The sort a step's marks name a piece of a board by, where `d` draws pieces
 * that are no squares of a grid, or movers, and carry no stripes, or `null`. A step's
 * sorts on a board of points name sets of points, and two places of their
 * own. */
function listedSort(d: DrawJson): string | null {
  if ("points" in d) return "point";
  if ("sticks" in d) return "stick";
  if ("movers" in d) return d.movers;
  if ("cards" in d || "tiling" in d) return d.sort;
  return null;
}

/** The pieces the engine draws, refused unless their layer numbers them,
 * each layer beside them is a bit a cell, and a goal is one cell that a main
 * piece is to reach. */
function drawnPieces(drawn: Extract<DrawJson, { pieces: string }>, json: PlanningJson) {
  const { pieces: layer, main, wall, gate, goal } = drawn;
  checkPieces("play draw", drawn, json);
  if (goal !== undefined && main === undefined)
    throw new CompileError(`play draw: ${goal} is a goal, and no piece is main`);
  if (goal !== undefined && !states(json.position[goal].once ?? null, "1"))
    throw new CompileError(`play draw: ${goal} is a goal, and not 1 once`);
  const beside = { main, wall, gate, goal };
  const stated = Object.entries(beside).filter(([, v]) => v !== undefined);
  return { pieces: { layer, ...Object.fromEntries(stated) } };
}

/** A list board's points: refused but on a list board, their coordinates
 * layers of every integer and their lines a dealt relation. */
function drawnPoints(
  drawn: Extract<DrawJson, { points: readonly string[] }>,
  json: PlanningJson,
) {
  const { space } = json;
  if (space.cells === undefined)
    throw new CompileError(
      "play draw: points are a list board's, and cells are a grid",
    );
  checkCircle(drawn.points, json);
  if (!Object.hasOwn(space.relations ?? {}, drawn.lines))
    throw new CompileError(`play draw: no relation ${drawn.lines}`);
  const { points, lines, density, crossed, numbers } = drawn;
  return {
    points: {
      at: [points[0], points[1], points[2]] as const,
      lines,
      density,
      ...(crossed === undefined ? {} : { crossed }),
      ...(numbers === undefined
        ? {}
        : {
            numbers: {
              ...numbers,
              choices: [numbers.choices[0], numbers.choices[1]] as const,
            },
          }),
    },
  };
}

/** A list board's sticks: refused but on a list board, their ends the layers
 * the ID's `sticks` segment writes, and the layers `present` and `lost` of 0
 * and 1 a stick. */
function drawnSticks(
  drawn: Extract<DrawJson, { sticks: readonly string[] }>,
  json: PlanningJson,
) {
  const { position, space, id = [] } = json;
  if (space.cells === undefined)
    throw new CompileError(
      "play draw: sticks are a list board's, and cells are a grid",
    );
  const ends = drawn.sticks;
  const segment = id.find(
    (s) =>
      "sticks" in s &&
      s.sticks.length === ends.length &&
      s.sticks.every((name, k) => name === ends[k]),
  );
  if (segment === undefined)
    throw new CompileError(
      `play draw: sticks ${ends.join(", ")}, no sticks the id writes`,
    );
  for (const name of [drawn.present, ...(drawn.lost === undefined ? [] : [drawn.lost])])
    if (!Object.hasOwn(position, name) || !isBit(position[name]))
      throw new CompileError(`play draw: ${name}, no layer of 0 and 1 a stick`);
  const { present, density, lost } = drawn;
  return {
    sticks: {
      ends,
      present,
      density,
      ...(lost === undefined ? {} : { lost }),
      ...("dots" in segment && segment.dots !== undefined ? { dots: true } : {}),
    },
  };
}

/** A list board's cards: refused but on a list board, its target a size,
 * and each term beneath a card a carried layer, whose glyphs name each value
 * of a domain from 0 where it has them. */
function drawnCards(drawn: Extract<DrawJson, { cards: string }>, json: PlanningJson) {
  const { cards: layer, row, target, beneath = [] } = drawn;
  const { position, space, sizes } = json;
  if (space.cells === undefined)
    throw new CompileError("play draw: cards are a list board's, and cells are a grid");
  if (!Object.hasOwn(position, layer) || position[layer].over !== undefined)
    throw new CompileError(`play draw: ${layer} is no layer of a value a cell`);
  if (target !== undefined && !Object.hasOwn(sizes, target))
    throw new CompileError(`play draw: the target ${target} is no size`);
  const terms = beneath.map((t) => {
    const term = typeof t === "string" ? { layer: t, glyphs: null } : t;
    const held = Object.hasOwn(position, term.layer) ? position[term.layer] : null;
    if (held === null || held.carried !== true || held.over !== undefined)
      throw new CompileError(
        `play draw: ${term.layer} is beneath a card, and no carried layer a cell`,
      );
    if (term.glyphs === null) return term;
    const domain = held.domain;
    const [least, most] =
      domain.k === "call" && domain.fn === "range" ? domain.args : [];
    if (
      least?.k !== "num" ||
      least.v !== 0 ||
      most?.k !== "num" ||
      most.v !== term.glyphs.length - 1
    )
      throw new CompileError(
        `play draw: ${term.layer} has ${term.glyphs.length} glyphs, and they name no range(0, n) of its values`,
      );
    return term;
  });
  return { cards: { layer, row, target: target ?? null, beneath: terms } };
}

/** A tiled board's painted tiles and the solid on them: refused but on a
 * tiled board, its tiles a bit each, the solid one tile once, and its faces
 * a bit a face. */
function drawnTiling(
  drawn: Extract<DrawJson, { tiling: string }>,
  solid: Extract<DrawJson, { solid: string }> | null,
  { position, space }: PlanningJson,
) {
  const { tiling: layer } = drawn;
  if (space.tiles === undefined)
    throw new CompileError(
      "play draw: a tiling is a tiled board's, and cells are not tiles",
    );
  if (!Object.hasOwn(position, layer) || !isBit(position[layer]))
    throw new CompileError(`play draw: ${layer} is no layer of 0 or 1 a cell`);
  if (solid === null) return { tiling: { layer, solid: null } };
  const { solid: at, faces } = solid;
  if (!(Object.hasOwn(position, at) && isBit(position[at])))
    throw new CompileError(`play draw: ${at} is no layer of 0 or 1 a cell`);
  if (!states(position[at].once ?? null, "1"))
    throw new CompileError(`play draw: the solid ${at} is not 1 once`);
  const held = Object.hasOwn(position, faces) ? position[faces] : null;
  if (held === null || !isBit({ ...held, over: undefined }) || held.over !== "faces")
    throw new CompileError(`play draw: ${faces} is no layer of 0 or 1 a face`);
  return { tiling: { layer, solid: { at, faces } } };
}

/** Refuses what no piece of one cell, called `sort`, can be marked as. */
function checkPieceMarks(what: string, sort: string, { help }: PlanningJson): void {
  if (sort === "cell" || sort === "square")
    throw new CompileError(`play draw: a ${what}'s sort is its own, not ${sort}`);
  for (const { marks } of help?.callouts ?? [])
    for (const role of Object.keys(marks))
      if (role !== "outline" && role !== "ring")
        throw new CompileError(
          `play draw: a callout's ${role}, which no ${what} carries`,
        );
}

type Drawn = NonNullable<PositionPlayJson["draw"]>;

/** Refuses a drawing of one kind beside any other. */
function drawnAlone(draw: Drawn, what: string): void {
  if (draw.length > 1) throw new CompileError(`play draw: ${what} drawn alone`);
}

/** The free values a layer is drawn from, from 0. */
function freeFromZero(applied: PlanningJson, layer: string): void {
  const free = freeValues(applied).find((f) => f.layer === layer);
  if (free === undefined)
    throw new CompileError(`play draw: ${layer}, no free values the id writes`);
  if (free.domainLeast.k !== "num" || free.domainLeast.v !== 0)
    throw new CompileError(`play draw: ${layer}'s domain is not from 0`);
}

/** The definition that says each string's color, where the board's tubes hang,
 * or `null`. */
export const hungBy = ({ play }: Pick<PlanningJson, "play">): string | null =>
  (play?.draw ?? []).flatMap((d) =>
    "tubes" in d && d.hangs !== undefined ? [d.hangs] : [],
  )[0] ?? null;

/** Movers on squares with walls between some, drawn alone: refused unless the ID
 * writes the movers' `spots`, the walls are its free values 0 to 3,
 * and the goal is one cell. */
export function drawnMovers(draw: Drawn, applied: PlanningJson) {
  const [drawn] = draw.flatMap((d) => ("movers" in d ? [d] : []));
  if (drawn === undefined) return null;
  drawnAlone(draw, "movers are");
  const { movers: layer, walls, goal } = drawn;
  if (!(applied.id ?? []).some((s) => "spots" in s && s.spots === layer))
    throw new CompileError(
      `play draw: movers ${layer}, no layer the id writes one of each value of`,
    );
  if (!paintsEachValue(applied, walls, 4))
    throw new CompileError(`play draw: ${walls} is no layer of walls, 0 to 3 a cell`);
  const held = Object.hasOwn(applied.position, goal) ? applied.position[goal] : null;
  if (held === null || !isBit(held) || !states(held.once ?? null, "1"))
    throw new CompileError(`play draw: ${goal} is a goal, and not 1 once`);
  return { movers: { layer, walls, goal } };
}

/** What a grid of slots or holes draws alone, tubes or hooked ropes, or
 * `null` where `draw` is neither. */
function drawnContainer(draw: Drawn, applied: PlanningJson) {
  const [tubes] = draw.flatMap((d) => ("tubes" in d ? [d] : []));
  if (tubes !== undefined) {
    drawnAlone(draw, "tubes are");
    freeFromZero(applied, tubes.tubes);
    const { tubes: layer, hangs } = tubes;
    return { tubes: { layer, ...(hangs === undefined ? {} : { hangs }) } };
  }
  const [ropes] = draw.flatMap((d) => ("ropes" in d ? [d] : []));
  if (ropes === undefined) return null;
  drawnAlone(draw, "ropes are");
  const written = (applied.id ?? []).some(
    (s) => "ropes" in s && ropeLayers(s).join() === ropeLayers(ropes).join(),
  );
  if (!written)
    throw new CompileError(
      `play draw: ropes ${ropeLayers(ropes).join(" and ")}, no ropes the id writes`,
    );
  const { ropes: pegs, ...layers } = ropes;
  return { ropes: { pegs, ...layers } };
}

/** What the engine draws: an arranged layer's tiles alone, the network's wires
 * alone, a layer's pieces or paths alone, or one pair, of a layer of two values, and at most one diagram, of a
 * dealt relation. */
function drawOf(draw: Drawn, applied: PlanningJson) {
  const [tiles] = draw.flatMap((d) => ("tiles" in d ? [d] : []));
  if (tiles !== undefined) return drawnTiles(tiles, draw, applied);
  const [wired] = draw.flatMap((d) => ("network" in d ? [d] : []));
  if (wired !== undefined) return drawnNetwork(wired, draw, applied);
  const [pieces] = draw.flatMap((d) => ("pieces" in d ? [d] : []));
  if (pieces !== undefined) {
    drawnAlone(draw, "pieces are");
    return drawnPieces(pieces, applied);
  }
  const [drawn] = draw.flatMap((d) => ("paths" in d ? [d] : []));
  if (drawn !== undefined) return drawnPaths(drawn, draw, applied);
  const [colored] = draw.flatMap((d) => ("colors" in d ? [d] : []));
  if (colored !== undefined) return drawnColors(colored, draw, applied);
  const [discs] = draw.flatMap((d) => ("discs" in d ? [d] : []));
  if (discs !== undefined) return drawnDiscs(discs, draw, applied);
  const cells = draw.flatMap((d) => ("cells" in d ? [d] : []));
  const [mover] = draw.flatMap((d) => ("mover" in d ? [d] : []));
  if (mover !== undefined && cells.length === 0)
    throw new CompileError("play draw: a mover stands on cells, and none are drawn");
  if (cells.length > 0) return drawnCells(cells, mover ?? null, draw, applied);
  const listed = drawnOnList(draw, applied);
  if (listed !== null) return listed;
  const [tiling] = draw.flatMap((d) => ("tiling" in d ? [d] : []));
  const [solid] = draw.flatMap((d) => ("solid" in d ? [d] : []));
  if (solid !== undefined && tiling === undefined)
    throw new CompileError("play draw: a solid rolls over a tiling, and none is drawn");
  if (tiling !== undefined) {
    if (draw.length > (solid === undefined ? 1 : 2))
      throw new CompileError("play draw: a tiling is drawn alone, with its solid");
    return drawnTiling(tiling, solid ?? null, applied);
  }
  const container = drawnContainer(draw, applied) ?? drawnMovers(draw, applied);
  if (container !== null) return container;
  return drawnPair(draw, applied);
}

/** What a list board draws alone, points, sticks or cards, or `null` where
 * `draw` is none of them. */
function drawnOnList(draw: Drawn, applied: PlanningJson) {
  const [points] = draw.flatMap((d) => ("points" in d ? [d] : []));
  if (points !== undefined) {
    drawnAlone(draw, "points are");
    return drawnPoints(points, applied);
  }
  const [sticks] = draw.flatMap((d) => ("sticks" in d ? [d] : []));
  if (sticks !== undefined) {
    drawnAlone(draw, "sticks are");
    return drawnSticks(sticks, applied);
  }
  const [cards] = draw.flatMap((d) => ("cards" in d ? [d] : []));
  if (cards !== undefined) {
    drawnAlone(draw, "cards are");
    return drawnCards(cards, applied);
  }
  return null;
}

function drawnTiles(
  { tiles: layer, hole, sort }: Extract<DrawJson, { tiles: string }>,
  draw: Drawn,
  applied: PlanningJson,
) {
  drawnAlone(draw, "tiles are");
  const held = Object.hasOwn(applied.position, layer)
    ? applied.position[layer]
    : undefined;
  if (!isArranged(held) && !mayRepeat(held))
    throw new CompileError(`play draw: ${layer} is no arranged layer`);
  checkPieceMarks("tile", sort, applied);
  return { tiles: { layer, ...(hole === undefined ? {} : { hole }), sort } };
}

function drawnNetwork(
  { network: layer, sort, count }: Extract<DrawJson, { network: string }>,
  draw: Drawn,
  applied: PlanningJson,
) {
  drawnAlone(draw, "a network is");
  if (layer !== networkOf(applied).wires)
    throw new CompileError(`play draw: ${layer}, not the network's wires`);
  checkPieceMarks("piece", sort, applied);
  return { network: { layer, sort, count } };
}

/** A layer's paths, whose way and head the ID says. */
function drawnPaths(
  drawn: Extract<DrawJson, { paths: string }>,
  draw: Drawn,
  applied: PlanningJson,
) {
  drawnAlone(draw, "paths are");
  const { paths, ...look } = drawn;
  const { lost } = look;
  const { position } = applied;
  if (lost !== undefined && !(Object.hasOwn(position, lost) && isBit(position[lost])))
    throw new CompileError(`play draw: ${lost} is no layer of 0 or 1 a cell`);
  for (const s of applied.id ?? [])
    if ("paths" in s && s.paths === paths)
      return { paths: { paths, way: s.way, head: s.head }, ...look };
  throw new CompileError(`play draw: ${drawn.paths}, no paths the id writes`);
}

/** A layer of colors, its `from` a function of the grid, which
 * `waveSourceBlock` emits. A square's color is its value, so the least is
 * the first color; the engine refuses a board whose most has no color. */
function drawnColors(
  { colors: layer, bounds, empty }: Extract<DrawJson, { colors: string }>,
  draw: Drawn,
  applied: PlanningJson,
) {
  drawnAlone(draw, "colors are");
  freeFromZero(applied, layer);
  if (bounds === "joined" && empty !== 0)
    throw new CompileError(
      `play draw: joined colors leave bare the domain's least, 0, as \`empty: 0\``,
    );
  if (bounds !== "joined" && empty !== undefined)
    throw new CompileError("play draw: only joined colors have an empty value");
  return { colors: { layer, bounds, ...(empty === undefined ? {} : { empty }) } };
}

function drawnDiscs(
  { discs: layer, hole, off, jumps, numbered }: Extract<DrawJson, { discs: string }>,
  draw: Drawn,
  applied: PlanningJson,
) {
  drawnAlone(draw, "discs are");
  freeFromZero(applied, layer);
  if (hole === off)
    throw new CompileError("play draw: discs have a hole that is also off the board");
  // Off the board is never drawn, so a numbered disc's square may not become it.
  if (numbered === true && off !== undefined)
    throw new CompileError("play draw: numbered discs, and a value off the board");
  return {
    discs: {
      layer,
      hole,
      ...(off === undefined ? {} : { off }),
      ...(jumps === undefined ? {} : { jumps }),
      ...(numbered === true ? { numbered } : {}),
    },
  };
}

/** Layers of cells, each a painter a value, and the mover that stands on
 * them. */
function drawnCells(
  cells: readonly Extract<DrawJson, { cells: string }>[],
  mover: Extract<DrawJson, { mover: string }> | null,
  draw: Drawn,
  applied: PlanningJson,
) {
  if (draw.length > cells.length + (mover === null ? 0 : 1))
    throw new CompileError("play draw: cells are drawn alone, with their mover");
  const layers = cells.map(({ cells: layer, painters, letters }) => {
    if (!paintsEachValue(applied, layer, painters.length))
      throw new CompileError(
        `play draw: ${layer} needs one painter for each value of its domain, from 0, and has ${painters.length}`,
      );
    if (letters !== undefined) lettersLayer(applied, layer, letters, painters);
    return { layer, painters, letters: letters ?? null };
  });
  const twice = layers.find((l, i) => layers.findIndex((m) => m.layer === l.layer) < i);
  if (twice !== undefined)
    throw new CompileError(`play draw: ${twice.layer} is drawn twice`);
  // A tile's key holds every layer's value in one word.
  const radix = layers.reduce(
    (n, l) => n * l.painters.length * (l.letters === null ? 1 : 27),
    1,
  );
  if (radix > 1 << 30)
    throw new CompileError("play draw: too many layers of cells for a tile's key");
  if (mover !== null) checkMover(mover, applied);
  const pushes = mover?.pushes;
  return {
    cells: {
      layers,
      mover: mover?.mover ?? null,
      travel: mover?.travel ?? null,
      ...(pushes === undefined ? {} : { pushes }),
    },
  };
}

/** A mover is a layer of 0 or 1 a cell, 1 once, moved by its `travel`. */
function checkMover(
  { mover: held, travel }: Extract<DrawJson, { mover: string }>,
  { position, moves }: PlanningJson,
): void {
  if (!(Object.hasOwn(position, held) && isBit(position[held])))
    throw new CompileError(`play draw: ${held} is no layer of 0 or 1 a cell`);
  if (!states(position[held].once ?? null, "1"))
    throw new CompileError(`play draw: the mover ${held} is not 1 once`);
  if (
    travel !== undefined &&
    !(Object.hasOwn(moves, travel) && moves[travel].set.some((s) => held in s))
  )
    throw new CompileError(
      `play draw: the mover travels by ${travel}, no move that sets ${held}`,
    );
}

/** One pair, of a layer of two values, and at most one diagram, of a dealt
 * relation. */
function drawnPair(draw: Drawn, { position, space }: PlanningJson) {
  const pairs = draw.flatMap((d) => ("pair" in d ? [d] : []));
  const diagrams = draw.flatMap((d) => ("diagram" in d ? [d.diagram] : []));
  if (pairs.length !== 1 || diagrams.length > 1)
    throw new CompileError("play draw: one pair, and at most one diagram");
  const [{ pair: layer, first, glyphs }] = pairs;
  if (!Object.hasOwn(position, layer) || !isBit(position[layer]))
    throw new CompileError(`play draw: ${layer} is no layer of 0 or 1 a cell`);
  const [diagram] = diagrams;
  if (diagram === undefined) return { pair: { layer, first, glyphs } };
  if (!Object.hasOwn(space.relations ?? {}, diagram))
    throw new CompileError(`play draw: no relation ${diagram}`);
  return { pair: { layer, first, glyphs }, diagram };
}

/** Whether a planning game's deal reads setting `id`: the limit it carves to, how
 * many moves it shuffles by or its movers' goal takes, the share of barriers, a
 * deck's count, or how many ropes have a fixed end. */
function readByDeal(deal: PlanningJson["deal"]): (id: string) => boolean {
  const limits = piecesStarts(deal).map(
    (s) => ("carve" in s ? s.carve : s.scatter).limit,
  );
  const { shuffle, network, cards, ropes, movers } = deal ?? {};
  return (id) =>
    limits.includes(id) ||
    shuffle?.times === id ||
    network?.barriers === id ||
    movers?.slides === id ||
    ropes?.fixes?.by === id ||
    (cards?.decks ?? []).some((d) => d.count === id);
}

/** A planning game's settings, each one that gives a size, a ruleset or a
 * variation, or one its deal reads: the limit it carves to, how many moves
 * it shuffles by, the share of barriers, or how many
 * ropes have a fixed end. Nothing of such a game reads
 * another. A size that neither a setting gives nor the ID writes, one that
 * both do, or a second ruleset field, is refused. */
export function positionSettings(json: PlanningJson, env: Env): SettingOut[] {
  const letters = new Letters();
  const board = boardJson(json);
  const dealReads = readByDeal(json.deal);
  const written = sizesWritten(json.id);
  const out = Object.entries(json.settings ?? {}).map(([id, s]) => {
    if (s.gives === "size" && written.includes(id))
      throw new CompileError(`settings ${id}: gives a size the id writes`);
    if (s.decimal === true && json.deal?.network?.barriers !== id)
      throw new CompileError(`settings ${id}: a decimal, and no share of barriers`);
    if (s.gives === undefined && !dealReads(id))
      throw new CompileError(`settings ${id}: gives no size, ruleset or variation`);
    if (s.after !== undefined)
      throw new CompileError(
        `settings ${id}: after a tier, which a planning game writes last`,
      );
    if (s.kind === "flag") return flagOut(board, id, s, [], letters);
    return s.kind === "number"
      ? numberOut(board, env, id, s, [], letters)
      : choiceOut(board, env, id, s, [], letters);
  });
  if (out.filter((s) => s.kind === "choice" && !("kw" in s)).length > 1)
    throw new CompileError("settings: a game has one field of rulesets");
  if (json.play !== undefined)
    for (const n of env.sizes.names)
      if (
        !written.includes(n) &&
        !(n === json.space.cells && fixedLength(json, n) !== null) &&
        // A tiling's sides are the params' `WxH`, it gives the cells, and
        // its solid the faces.
        !(
          json.space.tiles !== undefined &&
          [
            json.space.cells,
            json.space.tiles.w,
            json.space.tiles.h,
            json.space.faces,
          ].includes(n)
        ) &&
        !out.some((s) => s.id === n && "gives" in s && s.gives === "size")
      )
        throw new CompileError(`play: no setting gives the size ${n}`);
  return out;
}

/** The sizes the ID writes, each in a `number` segment of its own. */
export const sizesWritten = (
  id: readonly PositionSegmentJson[] = [],
): readonly string[] => id.flatMap((s) => ("number" in s ? [s.number] : []));

/** The layers the ID writes as free values, each with the least and most a
 * desc holds and its domain's least, refused unless the domain is `range(a,
 * b)` of what the board is read with: numbers, the grid and the sizes no
 * segment writes. A segment's `least` is a number above the domain's. */
/** Whether the values the id writes of `layer` are 0 to `count - 1`: free
 * values from 0, or those of a table's rows. A layer the id writes neither
 * way is no kind of square. */
function paintsEachValue(applied: PlanningJson, layer: string, count: number): boolean {
  const free = freeValues(applied).find((f) => f.layer === layer);
  if (free !== undefined)
    return (
      free.domainLeast.k === "num" &&
      free.domainLeast.v === 0 &&
      free.most.k === "num" &&
      free.most.v === count - 1
    );
  const table = (applied.id ?? []).flatMap((s) => ("table" in s ? [s] : []));
  const [written] = table.filter((s) => s.table.includes(layer));
  if (written === undefined)
    throw new CompileError(
      `play draw: ${layer}, no free values or table the id writes`,
    );
  const column = written.table.indexOf(layer);
  const rows = [
    ...Object.values(written.rows),
    ...(written.series ? [written.series.row] : []),
  ];
  const values = new Set(rows.map((row) => row[column]));
  return values.size === count && [...values].every((v) => v >= 0 && v < count);
}

/** Refuses `letters` as the letters on `layer`'s piece unless it is a layer of
 * a value a cell, 0 to 26 at most, and `layer` paints a barrel. */
function lettersLayer(
  { position }: PlanningJson,
  layer: string,
  letters: string,
  painters: readonly string[],
): void {
  const where = `play draw: ${layer}'s letters ${letters}`;
  if (!painters.includes("barrel"))
    throw new CompileError(`${where}, and it paints no barrel to write them on`);
  const held = Object.hasOwn(position, letters) ? position[letters] : null;
  if (held === null || held.over !== undefined)
    throw new CompileError(`${where}, no layer of a value a cell`);
  const domain = held.domain;
  const [least, most] = domain.k === "call" && domain.fn === "range" ? domain.args : [];
  if (least?.k !== "num" || least.v !== 0 || most?.k !== "num" || most.v > 26)
    throw new CompileError(`${where}, whose domain is no range(0, n) of n up to 26`);
}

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

/** Whether `layer` is a carried value a cell that 0 is a value of, so a
 * board may begin with it 0 everywhere: how a number was made, before it
 * was. */
function isCarriedFromNothing(layer: LayerJson): boolean {
  if (layer.carried !== true || layer.over !== undefined) return false;
  if (isName(layer.domain, OPEN_DOMAIN)) return true;
  const domain = layer.domain;
  if (domain.k !== "call" || domain.fn !== "range") return false;
  const [least] = domain.args;
  return least?.k === "num" && least.v === 0;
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
function containerBounds(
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

/** The layers a board of hooked ropes has, as its segment or its drawing names
 * them. */
const ropeLayers = (s: {
  readonly ropes: string;
  readonly tangle: string;
  readonly homes?: string;
  readonly fixed?: string;
}): string[] => [s.ropes, s.tangle, s.homes, s.fixed].filter((n) => n !== undefined);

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

/** What a setting or a menu's board reads of `json`. */
const boardJson = ({
  sizes,
  space,
  settings,
  variations,
}: PlanningJson): SettingsJson => ({
  sizes,
  space,
  ...(variations === undefined ? {} : { variations }),
  ...(settings === undefined ? {} : { settings }),
});

/** Whether a layer is one number of the board, of any integer. */
const isCount = (layer: LayerJson): boolean =>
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

const UP_TO_AREA = "range(0, W * H), W and H the grid's sides";

/** Whether `domain` is the numbers from 0 to one for each cell of the grid. */
const upToArea = (domain: Expr | null, grid: PlanningJson["space"]["grid"]): boolean =>
  domain !== null &&
  grid !== undefined &&
  equalTrees(domain, filled("range(0, W * H)", { W: grid.w, H: grid.h }));

/** Refuses `pieces` at `where` unless its layer holds up to a number a cell
 * of the grid, which the ID's reader gives the pieces, and each layer beside
 * it a bit. */
function checkPieces(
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

/** Refuses `paths` unless its layers hold what the ID's reader gives them: up
 * to a number a cell of the grid, a way of 1 to 4 or 0, and a bit. */
function checkPaths(
  { paths, way, head }: Extract<PositionSegmentJson, { paths: string }>,
  { position, space: { grid } }: PlanningJson,
): void {
  const layerOf = (name: string): LayerJson | null =>
    Object.hasOwn(position, name) && position[name].over === undefined
      ? position[name]
      : null;
  const domainOf = (name: string) => layerOf(name)?.domain;
  if (!upToArea(domainOf(paths) ?? null, grid))
    throw new CompileError(`id: paths of ${paths}, no layer of ${UP_TO_AREA}`);
  if (
    !["{0, 1, 2, 3, 4}", "range(0, 4)"].some((src) =>
      states(domainOf(way) ?? null, src),
    )
  )
    throw new CompileError(`id: the paths' way ${way}, no layer of 0 to 4`);
  const heads = layerOf(head);
  if (heads === null || !isBit(heads))
    throw new CompileError(`id: the paths' head ${head}, not a 0 or 1 a cell`);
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

/** What a segment accounts for: the layers it writes or leaves blank, a
 * relation, or a network's layer and table. */
function writtenBy(
  s: PositionSegmentJson,
  json: PlanningJson,
  turning: Turning | null,
): readonly string[] {
  if ("network" in s) return [s.network, networkOf(json).across];
  if ("paths" in s) return [s.paths, s.way, s.head];
  if ("blank" in s) return [s.blank];
  if ("unusedNumber" in s) return [];
  if ("joins" in s) return [s.joins];
  if ("circle" in s) return s.circle;
  if ("sticks" in s) return [s.sticks, s.meets ?? [], s.dots ?? []].flat();
  if ("list" in s)
    return s.turned === undefined || turning === null
      ? [s.list]
      : [s.list, turning.layer];
  if ("bits" in s) return [s.bits];
  if ("values" in s)
    return s.mark === undefined ? [s.values] : [s.values, s.mark.layer];
  if ("tubes" in s) return [s.tubes];
  if ("spots" in s) return [s.spots];
  if ("ropes" in s) return ropeLayers(s);
  if ("table" in s) return [...s.table];
  if ("at" in s) return [s.at];
  if ("number" in s) return [s.number];
  return [s.pieces, s.wall, s.gate].filter((n) => n !== undefined);
}

/** Refuses a `mark` unless its layer is of 0 and 1 that is 1 once, `letters`
 * are given, and the letter is the other case of the one at `of`. */
function checkMark(
  s: Extract<PositionSegmentJson, { values: string }>,
  { layer, letter, of }: { layer: string; letter: string; of: number },
  applied: PlanningJson,
): void {
  const where = `id: values of ${s.values}, marked by ${layer}`;
  const marker = Object.hasOwn(applied.position, layer)
    ? applied.position[layer]
    : null;
  if (marker === null || !isBit(marker) || !states(marker.once ?? null, "1"))
    throw new CompileError(`${where}, no layer of 0 and 1 that is 1 once`);
  const place = s.letters?.[of];
  if (place === undefined)
    throw new CompileError(`${where}, which has no letter at place ${of}`);
  if (letter === place || letter.toLowerCase() !== place.toLowerCase())
    throw new CompileError(`${where}, whose letter is not the other case of ${place}`);
}

/** Refuses a table unless its layers are each a value a cell, and its letters
 * each stand for a tuple of them within their domains, no two for one tuple. */
function checkTable(
  s: Extract<PositionSegmentJson, { table: readonly string[] }>,
  applied: PlanningJson,
): void {
  const where = `id: table of ${s.table.join(", ")}`;
  const sets = s.table.map((name) => {
    const layer = Object.hasOwn(applied.position, name) ? applied.position[name] : null;
    if (layer === null || layer.over !== undefined || layer.arranged !== undefined)
      throw new CompileError(`${where}, ${name} no layer of a value a cell`);
    const domain = layer.domain;
    if (domain.k === "call" && domain.fn === "range" && domain.args.length === 2) {
      const [least, most] = domain.args;
      if (least.k === "num" && most.k === "num")
        return (v: number) => v >= least.v && v <= most.v;
    }
    if (domain.k === "set" && domain.elems.every((i) => i.k === "num")) {
      const has = domain.elems.map((i) => (i.k === "num" ? i.v : NaN));
      return (v: number) => has.includes(v);
    }
    throw new CompileError(`${where}, whose ${name} has a domain it cannot read`);
  });
  const rows = Object.entries(s.rows);
  if (s.series !== undefined) {
    const { letters, layer, row } = s.series;
    const at = s.table.indexOf(layer);
    if (at < 0) throw new CompileError(`${where}, whose series is of ${layer}`);
    for (const [i, letter] of [...letters].entries())
      rows.push([letter, row.map((v, k) => (k === at ? v + i : v))]);
  }
  const seen = new Set<string>();
  const tuples = new Set<string>();
  for (const [letter, tuple] of rows) {
    if (seen.has(letter))
      throw new CompileError(`${where}, whose letter ${letter} is twice`);
    seen.add(letter);
    if (tuple.length !== s.table.length)
      throw new CompileError(`${where}, whose ${letter} is not a value for each layer`);
    if (!tuple.every((v, k) => sets[k](v)))
      throw new CompileError(`${where}, whose ${letter} is a value outside a domain`);
    if (tuples.has(tuple.join(",")))
      throw new CompileError(
        `${where}, whose ${letter} stands for a tuple another does`,
      );
    tuples.add(tuple.join(","));
  }
  for (const name of s.table) {
    const once = applied.position[name].once;
    if (once !== undefined && once.k !== "num")
      throw new CompileError(`${where}, whose ${name} is held once by a formula`);
  }
}

/** Refuses letters for how pieces are turned unless `list` is of the pieces
 * a layer turns, with one for each way to face. */
function checkTurned(
  { list, turned }: Extract<PositionSegmentJson, { list: string }>,
  turning: Turning | null,
): void {
  if (turned === undefined) return;
  if (turning?.pieces !== list)
    throw new CompileError(`id: list of ${list}, turned, and no layer turns it`);
  if (turned.length !== turning.ways || new Set(turned).size !== turned.length)
    throw new CompileError(
      `id: list of ${list}, turned by ${turned}, not a letter for each of ${turning.ways} ways`,
    );
}

/** The tables the solid's rolls fill (`deal.rolls`), by the role each plays,
 * or `null` where the deal states none. Refused off a solid's tiling with
 * faces, or where a table is not of the shape its role reads. */
export function rollsOf({ deal, space }: PlanningJson): {
  readonly lands: string;
  readonly carries: string;
  readonly down: string;
} | null {
  const rolls = deal?.rolls;
  if (rolls === undefined) return null;
  const where = "deal rolls";
  if (space.tiles === undefined || space.faces === undefined)
    throw new CompileError(`${where}: and no solid's tiling with faces`);
  const shapes = {
    lands: "cell,num cell",
    carries: "cell,num,face face",
    down: " face",
  } as const;
  for (const role of ["lands", "carries", "down"] as const) {
    const name = rolls[role];
    const table = Object.hasOwn(space.tables ?? {}, name)
      ? space.tables?.[name]
      : undefined;
    if (table === undefined || `${table.of} ${table.to}` !== shapes[role])
      throw new CompileError(`${where}: ${role} ${name}, no table of ${shapes[role]}`);
  }
  return rolls;
}

/** The game ID's segments, refused unless they write each layer once, and
 * nothing the board deals is left unwritten. */
function segmentsOf(
  json: PlanningJson,
  applied: PlanningJson,
  turning: Turning | null,
) {
  const id = json.id ?? [];
  const written = id.flatMap((s) => writtenBy(s, applied, turning));
  for (const name of written)
    if (written.indexOf(name) !== written.lastIndexOf(name))
      throw new CompileError(`id: ${name} is written twice`);
  if (id.filter((s) => "paths" in s).length > 1)
    throw new CompileError("id: a board has one segment of paths");
  checkUnused(id);
  for (const s of id) if (!("unusedNumber" in s)) checkSegment(s, id, applied, turning);
  // The tables a solid's rolls fill are read off the board's params.
  const rolled = Object.values(rollsOf(applied) ?? {});
  const dealt = [
    ...Object.keys(applied.position),
    ...Object.keys(applied.space.relations ?? {}),
    ...Object.keys(applied.space.tables ?? {}).filter((t) => !rolled.includes(t)),
  ];
  for (const name of dealt)
    if (!written.includes(name))
      throw new CompileError(`id: no segment writes ${name}`);
  const hangs = hungBy(applied) !== null;
  return id.map((s) => ({
    ...segmentRead(s, applied, turning),
    ...("tubes" in s && hangs ? { hangs: true as const } : {}),
  }));
}

type Segment = NonNullable<PlanningJson["id"]>[number];

/** Whether `name` is a relation the board deals. */
const relationIn = (applied: PlanningJson, name: string): boolean =>
  Object.hasOwn(applied.space.relations ?? {}, name);

function checkOnce(at: string, applied: PlanningJson): void {
  const layer = Object.hasOwn(applied.position, at) ? applied.position[at] : null;
  if (layer === null || !isBit(layer) || !states(layer.once ?? null, "1"))
    throw new CompileError(`id: at ${at}, no layer of 0 and 1 that is 1 once`);
}

/** Refuses a number nothing reads that does not end the ID, which is where an
 * older one holds it. */
function checkUnused(id: readonly Segment[]): void {
  if (id.slice(0, -1).some((s) => "unusedNumber" in s))
    throw new CompileError("id: an unusedNumber is the last segment");
}

/** Refuses a segment of the ID that does not fit the board. */
function checkSegment(
  s: Exclude<Segment, { unusedNumber: string }>,
  id: readonly Segment[],
  applied: PlanningJson,
  turning: Turning | null,
): void {
  if ("paths" in s) {
    checkPaths(s, applied);
    return;
  }
  if ("joins" in s || "circle" in s || "sticks" in s) {
    checkPlaces(s, applied);
    return;
  }
  if ("blank" in s) {
    checkBlank(s, applied);
    return;
  }
  if ("values" in s) {
    if (s.mark !== undefined) checkMark(s, s.mark, applied);
    return;
  }
  if ("tubes" in s || "ropes" in s || "spots" in s) {
    containerBounds(s, applied, sizesWritten(id));
    return;
  }
  if ("table" in s) {
    checkTable(s, applied);
    return;
  }
  if ("number" in s) {
    checkNumber(s, applied);
    return;
  }
  if ("at" in s) {
    checkOnce(s.at, applied);
    return;
  }
  if ("pieces" in s) {
    checkPieces("id", s, applied);
    return;
  }
  if ("network" in s) {
    if (s.network !== applied.network?.wires)
      throw new CompileError(`id: network of ${s.network}, not the network's wires`);
    return;
  }
  if ("list" in s) {
    const { relations = {}, tables = {} } = applied.space;
    if (!mayRepeat(applied.position[s.list]))
      everyCellFrom("id: list of", s.list, applied);
    else if (Object.keys({ ...relations, ...tables }).length > 0)
      // The reader has only the sizes to build the finished board from.
      throw new CompileError(
        `id: list of ${s.list}, which may repeat, and the board deals more`,
      );
    checkTurned(s, turning);
    return;
  }
  checkBits(s.bits, applied);
}

/** Refuses a segment of a list board's places, its relation's joins, a
 * circle they are laid on or their sticks, on a board that does not fit it. */
function checkPlaces(
  s: Extract<Segment, { joins: string } | { circle: string[] } | { sticks: string[] }>,
  applied: PlanningJson,
): void {
  if ("circle" in s) {
    checkCircle(s.circle, applied);
    return;
  }
  if (applied.space.cells === undefined)
    throw new CompileError("id: joins and sticks are a list board's places");
  if ("sticks" in s) checkSticks(s, applied);
  else if (!relationIn(applied, s.joins))
    throw new CompileError(`id: joins of ${s.joins}, no dealt relation`);
}

/** Refuses a pile's layers unless they are pairs, each of every integer a
 * cell, and the relations it reads off the pile unless the board deals
 * them. */
function checkSticks(
  s: Extract<Segment, { sticks: string[] }>,
  applied: PlanningJson,
): void {
  if (s.sticks.length % 2 !== 0)
    throw new CompileError(
      `id: sticks ${s.sticks.join(", ")}, not an x and a y for each point`,
    );
  checkOpen("sticks", s.sticks, applied);
  for (const name of [s.meets, s.dots])
    if (name !== undefined && !relationIn(applied, name))
      throw new CompileError(`id: sticks reads ${name}, no dealt relation`);
}

/** Refuses a blank layer that cannot be all 0, or all 1 where it starts so. */
function checkBlank(
  { blank, start }: Extract<Segment, { blank: string }>,
  applied: PlanningJson,
): void {
  const layer = Object.hasOwn(applied.position, blank) ? applied.position[blank] : null;
  // A layer over faces of a size: 0 on each.
  const onFaces =
    layer?.over === "faces" &&
    isBit({ ...layer, over: undefined }) &&
    Object.hasOwn(applied.sizes, applied.space.faces ?? "");
  if (
    layer === null ||
    !(onFaces || isBit(layer) || isCount(layer) || isCarriedFromNothing(layer)) ||
    layer.once !== undefined
  )
    throw new CompileError(`id: blank ${blank}, no layer that can be all 0`);
  if (start !== undefined && !isBit(layer))
    throw new CompileError(
      `id: blank ${blank} starts at 1, and is no layer of 0 and 1`,
    );
}

/** Refuses a number segment that is no size of its own. */
function checkNumber(
  { number }: Extract<Segment, { number: string }>,
  applied: PlanningJson,
): void {
  if (Object.hasOwn(applied.position, number) || relationIn(applied, number))
    throw new CompileError(`id: ${number} is a number and what the board holds`);
  const { grid } = applied.space;
  if (
    !Object.hasOwn(applied.sizes, number) ||
    isName(grid?.w ?? null, number) ||
    isName(grid?.h ?? null, number)
  )
    throw new CompileError(`id: ${number}, no size of its own`);
}

/** Refuses a bits segment of neither a 0-or-1 layer nor a relation, or of
 * both. */
function checkBits(bits: string, applied: PlanningJson): void {
  const layer = Object.hasOwn(applied.position, bits) ? applied.position[bits] : null;
  if (layer === null && !relationIn(applied, bits))
    throw new CompileError(`id: no layer or relation ${bits}`);
  if (layer !== null && relationIn(applied, bits))
    throw new CompileError(`id: ${bits} is both a layer and a relation`);
  if (layer !== null && !isBit(layer))
    throw new CompileError(`id: bits of ${bits}, not a 0 or 1 a cell`);
}

/** A segment as the ID's reader takes it: a value a layer holds once, which
 * the reader holds it to, and the range of a size it writes and of a count
 * it leaves blank. */
function segmentRead(s: Segment, applied: PlanningJson, turning: Turning | null) {
  // On a list board the cell is its index, as no column and row are.
  if ("at" in s)
    return {
      ...s,
      once: 1,
      ...(applied.space.cells === undefined ? {} : { index: true }),
    };
  if ("table" in s) {
    // The value each layer holds once is held on one cell.
    const once = Object.fromEntries(
      s.table.flatMap((name) => {
        const held = applied.position[name].once;
        const v = held === undefined ? null : held;
        return v?.k === "num" ? [[name, v.v]] : [];
      }),
    );
    return { ...s, once };
  }
  // `valueBounds` carries the least.
  if ("values" in s) return valuesRead(s, applied);
  if ("blank" in s) {
    const layer = applied.position[s.blank];
    if (layer.over === "board") return { ...s, board: true };
    if (layer.over === "faces") return { ...s, faces: applied.space.faces };
    return isName(layer.domain, OPEN_DOMAIN) ? { ...s, open: true } : s;
  }
  if ("circle" in s)
    // The circle is laid on the square the points are drawn on.
    return { ...s, density: densityOf(applied) };
  if ("number" in s) {
    const { min, max } = applied.sizes[s.number];
    return { ...s, least: min, ...(max === undefined ? {} : { most: max }) };
  }
  if ("list" in s) {
    const { turned: letters, ...list } = s;
    return {
      ...list,
      ...(mayRepeat(applied.position[s.list])
        ? {}
        : { from: everyCellFrom("id: list of", s.list, applied) }),
      ...(letters === undefined || turning === null
        ? {}
        : { turned: { layer: turning.layer, letters, on: turning.on } }),
    };
  }
  if ("network" in s) {
    const { across, wraps } = networkOf(applied);
    return { ...s, across, wraps };
  }
  if (!("bits" in s)) return s;
  if (relationIn(applied, s.bits)) return { ...s, relation: true };
  const { once } = applied.position[s.bits];
  const value = once === undefined ? null : once;
  if (value === null) return s;
  if (value.k !== "num")
    throw new CompileError(`id: ${s.bits} holds once what is no number`);
  return { ...s, once: value.v };
}

/** A segment of free values, open where their domain is, and what its mark is
 * once. */
function valuesRead(
  { least: _, mark, ...plain }: Extract<Segment, { values: string }>,
  { position }: PlanningJson,
) {
  const values = isName(position[plain.values].domain, OPEN_DOMAIN)
    ? { ...plain, open: true as const }
    : plain;
  if (mark === undefined) return values;
  const once = position[mark.layer].once;
  return { ...values, mark: { ...mark, once: once?.k === "num" ? once.v : 1 } };
}

/** The square's units of area to a point, which the points are drawn and
 * laid on. */
export function densityOf({ play }: PlanningJson): number {
  const [drawn] = (play?.draw ?? []).flatMap((d) => ("points" in d ? [d] : []));
  if (drawn === undefined)
    throw new CompileError("id: a circle is laid on a board of points");
  return drawn.density;
}

/** Refuses a circle unless its layers are each a whole number a cell, of
 * every integer, which the coordinates of a point are. */
function checkCircle(layers: readonly string[], applied: PlanningJson): void {
  checkOpen("circle", layers, applied);
}

/** Refuses a segment `kind` of `layers` unless each is of every integer a
 * cell. */
function checkOpen(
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

/** The list among a menu's lists by name whose boards its settings alone
 * name. */
const UNNAMED = "(unnamed)";

/** The boards a menu offers, each with the name of its list, or `null` where
 * its list has none. A board in two lists is refused. */
function offeredBoards(
  boards: NonNullable<PositionPlayJson["boards"]>,
): { readonly board: string; readonly named: string | null }[] {
  if (Array.isArray(boards)) return boards.map((board) => ({ board, named: null }));
  const offered = Object.entries(boards).flatMap(([named, list]) =>
    list.map((board) => ({ board, named: named === UNNAMED ? null : named })),
  );
  for (const [i, { board }] of offered.entries())
    if (offered.findIndex((o) => o.board === board) !== i)
      throw new CompileError(`play boards: ${board} is offered twice`);
  return offered;
}

/**
 * The grid's width and height as sums of sizes, where each is one: the sizes
 * the settings give, the params writing them in place of a width and a
 * height. Nothing where the grid names two sizes of its own. A sum's every
 * term is a size a number setting gives, and the one setting whose letter is
 * `""` is written first (`Letters` holds it to one).
 */
function gridSums(
  grid: { readonly w: Expr; readonly h: Expr },
  json: PlanningJson,
  settings: readonly SettingOut[],
): { readonly sum: { readonly w: string[]; readonly h: string[] } } | null {
  const [w, h] = [sumTerms(grid.w), sumTerms(grid.h)];
  const named = (t: string[] | null) =>
    t !== null && t.length === 1 && Object.hasOwn(json.sizes, t[0]);
  if (named(w) && named(h)) {
    if (settings.some((s) => "letter" in s && s.letter === ""))
      throw new CompileError(
        "settings: a bare letter, where the grid is no sum of sizes",
      );
    return null;
  }
  if (w === null || h === null)
    throw new CompileError("play: a grid whose sides are sizes or sums of sizes");
  const given = (n: string) =>
    settings.some((s) => s.id === n && "gives" in s && s.gives === "size");
  for (const n of [...w, ...h])
    if (!given(n))
      throw new CompileError(`play: the grid's ${n} is no size a setting gives`);
  return { sum: { w, h } };
}

/** What the Custom form says of the tiers of a split deal, by the most merges
 * each has to be looked ahead for. Refused unless there is a most for each
 * tier but the last, each above the one before. */
function splitDoc(
  names: readonly string[],
  {
    ahead,
    deep,
  }: { readonly ahead: readonly number[]; readonly deep: readonly number[] },
): string {
  if (ahead.length !== names.length - 1)
    throw new CompileError("deal split: ahead, a most for each tier but the last");
  if (ahead.some((n, i) => i > 0 && n <= ahead[i - 1]))
    throw new CompileError("deal split: ahead, each tier's most above the last's");
  if (deep.length !== ahead.length || deep.some((n, i) => i > 0 && n < deep[i - 1]))
    throw new CompileError(
      "deal split: deep, a most for each tier but the last, none below the last's",
    );
  const each = ahead.map(
    (n, i) =>
      `at <em>${names[i]}</em>, at most ${n}, by ${deep[i] === 1 ? "one merge" : `up to ${deep[i]}`}`,
  );
  return `<p>The tier is how many times you have to look ahead, and by how many merges: ${each.join("; ")}; at <em>${names[ahead.length]}</em>, more or further.</p>`;
}

/** A planning game's tiers, each written in a full ID as `d` and its first
 * letter, lowercase, or `null` where it has none. Refused where two share a
 * letter, or nothing the deal aims at counts by them. */
export function tiersOf(json: PlanningJson): {
  readonly names: string[];
  readonly letters: string;
  readonly doc: string;
} | null {
  const names = json.tiers ?? [];
  if (names.length === 0) return null;
  const letters = names.map((t) => t[0]?.toLowerCase() ?? "").join("");
  if (!/^[a-z]+$/.test(letters) || new Set(letters).size !== names.length)
    throw new CompileError(`tiers: ${letters} is not one letter a tier`);
  const { aim, split } = json.deal ?? {};
  if (split !== undefined) return { names, letters, doc: splitDoc(names, split) };
  if (aim === undefined)
    throw new CompileError("tiers: and the deal aims at no count by them");
  // The Custom form says what each tier's count is.
  const each = names.map((n, i) => `${aim.fewest[i]} at <em>${n}</em>`);
  const listed =
    each.length === 1 ? each[0] : `${each.slice(0, -1).join(", ")} and ${each.at(-1)}`;
  const doc = `<p>The tier is the fewest moves that make the ${aim.size}: ${listed}.</p>`;
  return { names, letters, doc };
}

/** Board `b` of a menu as its params write it, its tier `d` and a letter
 * taken out, and that tier's index, the first where it names none. */
function boardTier(
  b: string,
  tiers: ReturnType<typeof tiersOf>,
): { readonly board: string; readonly diff: number } {
  const m = tiers === null ? null : /d([a-z])(?![0-9])/.exec(b);
  if (tiers === null || m === null) return { board: b, diff: 0 };
  const diff = tiers.letters.indexOf(m[1]);
  if (diff < 0)
    throw new CompileError(`play boards: ${b}: ${m[1]} is no tier's letter`);
  return { board: b.slice(0, m.index) + b.slice(m.index + 2), diff };
}

/** Size `n`'s one value, where its least and most are one. */
const fixedLength = (json: PlanningJson, n: string): number | null => {
  const { min, max } = json.sizes[n];
  return min === max ? min : null;
};

/**
 * The size a board's list of cells is (`space.cells`), and its length where
 * the size fixes it: what the params write in place of a width and a height.
 * A length that is not fixed is a size a number setting gives, which the
 * params write as that setting (`positionSettings` holds it to one), or the
 * tiling the cells are tiles of gives.
 */
function listSize(cells: string, json: PlanningJson): ListSize {
  const e = parse(cells);
  if (e.k !== "name" || !Object.hasOwn(json.sizes, e.name))
    throw new CompileError(`play: a list board's cells are a size, not ${cells}`);
  const length = fixedLength(json, e.name);
  const { tiles } = json.space;
  if (tiles === undefined)
    return length === null ? { list: e.name } : { list: e.name, length };
  if (length !== null)
    throw new CompileError(`space tiles: the tiling gives ${e.name}, which is fixed`);
  const by = json.settings?.[tiles.by];
  if (by?.kind !== "choice" || by.gives !== "size" || by.letter !== undefined)
    throw new CompileError(
      `space tiles: by ${tiles.by}, no choice of a size written by codes`,
    );
  const solids = (by.choices ?? []).map((c) => {
    const solid = c.name.toLowerCase();
    if (!Object.hasOwn(SOLID_TILINGS, solid))
      throw new CompileError(`space tiles: ${c.name} is no solid whose faces tile`);
    return solid;
  });
  const written = sizesWritten(json.id);
  for (const side of [tiles.w, tiles.h])
    if (
      !Object.hasOwn(json.sizes, side) ||
      [e.name, tiles.by].includes(side) ||
      written.includes(side) ||
      Object.hasOwn(json.settings ?? {}, side)
    )
      throw new CompileError(`space tiles: ${side} is no size of the tiling's own`);
  if (tiles.w === tiles.h)
    throw new CompileError("space tiles: one size for both sides");
  // The solid gives the faces their count, a size no rule's ID or setting
  // writes.
  const { faces } = json.space;
  if (
    faces !== undefined &&
    (!Object.hasOwn(json.sizes, faces) ||
      [e.name, tiles.by, tiles.w, tiles.h].includes(faces) ||
      written.includes(faces) ||
      Object.hasOwn(json.settings ?? {}, faces))
  )
    throw new CompileError(
      `space tiles: the faces ${faces}, no size of the solid's own`,
    );
  const { min, max } = json.sizes[e.name];
  return {
    list: e.name,
    tiles: {
      by: tiles.by,
      solids,
      ...(faces === undefined ? {} : { faces }),
      w: tiles.w,
      h: tiles.h,
      area: { min, max: Math.min(max ?? MAX_BOARD_AREA, MAX_BOARD_AREA) },
    },
  };
}

type PlayJson = NonNullable<PlanningJson["play"]>;
type Draws = NonNullable<PlayJson["draw"]>;

/** What the engine reads of `waits`: what blocks a piece it reads from the
 * module's `blockers`. */
const waitsPlayed = (waits: PlayJson["waits"]) =>
  waits === undefined
    ? undefined
    : {
        noun: waits.noun,
        ...(waits.present === undefined ? {} : { present: waits.present }),
      };

/** The marks a mistake is found among (`waits`), which need pieces, a press
 * that snags and no dead-end claim, or why there are none (`noMistakes`):
 * one of them. The pieces are the id's paths, or else the places on which
 * the layer `present` is not 0. */
function checkMistakes(
  json: PlanningJson,
  applied: PlanningJson,
  waits: boolean,
  noMistakes: boolean,
): void {
  if (waits === noMistakes)
    throw new CompileError(
      "play: the marks a mistake is found among (waits), or why there are none (noMistakes), and not both",
    );
  const present = json.play?.waits?.present;
  const paths = (json.id ?? []).some((s) => "paths" in s);
  if (waits && paths && present !== undefined)
    throw new CompileError(
      `play waits: present ${present}, and paths, which are the pieces`,
    );
  if (waits && !paths && present === undefined)
    throw new CompileError(
      "play waits: no paths, and no layer present of the places that are the pieces",
    );
  if (present !== undefined && !Object.hasOwn(json.position ?? {}, present))
    throw new CompileError(`play waits: present ${present}, no layer of the position`);
  const pressed = Object.values(json.play?.gestures ?? {});
  if (waits && !pressed.some((g) => "tap" in g && g.otherwise !== undefined))
    throw new CompileError(
      "play waits: and a press with no move otherwise, which a circle of marks snags",
    );
  if (waits && Object.keys(applied.deadEnds ?? {}).length > 0)
    throw new CompileError(
      "play waits: and a dead-end claim, where a game with a mistake check proves no solution by Solve",
    );
}

/** What the status bar counts: paths or gems left where the id writes paths
 * or the board draws cells, places left where they are the pieces marked as
 * waiting, only some of the moves where some weigh nothing, and
 * a score that is a count over the board. */
function checkStatusBar(
  json: PlanningJson,
  applied: PlanningJson,
  id: ReturnType<typeof segmentsOf>,
  draw: Draws,
  { left, counted, score, weighs = {} }: PlayJson,
): void {
  if (
    left !== undefined &&
    !id.some((s) => "paths" in s) &&
    !draw.some((d) => "cells" in d) &&
    json.play?.waits?.present === undefined
  )
    throw new CompileError(
      "play left: a count of paths, of gems or of places marked as waiting, and the id writes no paths, the board draws no cells and marks no places",
    );
  const some = Object.values(weighs).some((n) => n.k === "num" && n.v === 0);
  if (some !== (counted !== undefined) || (some && left !== undefined))
    throw new CompileError(
      "play counted: names the moves counted where some weigh 0, and only there, and the status bar counts them",
    );
  if (score !== undefined) {
    const layer = Object.hasOwn(applied.position, score)
      ? applied.position[score]
      : undefined;
    if (layer === undefined || !isCount(layer))
      throw new CompileError(`play score: ${score} is no count over the board`);
  }
}

/** What a gesture needs drawn: tubes for a column carried, tiles or a
 * network for a line slid, cards for a pick, tiles for a block; and a wrap
 * only for a tap's cursor that no arrow moves. */
function checkGestureShown(
  gesture: ReturnType<typeof gestureOf>,
  draw: Draws,
  wrap: boolean,
): void {
  const tubed = draw.some((d) => "tubes" in d);
  const byColumn = "lifts" in gesture && gesture.columns === true;
  if (tubed !== byColumn)
    throw new CompileError(
      "play draw: tubes are carried by column (`target: col`), and a column is carried only between tubes",
    );
  const [drawn] = draw.flatMap((d) => ("movers" in d ? [d.movers] : []));
  const among = "aims" in gesture ? gesture.among : undefined;
  if (among !== drawn)
    throw new CompileError(
      "play draw: an aim picks one of the movers drawn, and movers are aimed by one that picks them",
    );
  if (wrap && (!("tap" in gesture) || gesture.arrows !== undefined))
    throw new CompileError("play wrap: the cursor of a tap, and the arrows move none");
  const wired = draw.some((d) => "network" in d);
  if ("slides" in gesture && !wired && !draw.some((d) => "tiles" in d))
    throw new CompileError(
      "play draw: a line slides, and only tiles and a network show it",
    );
  if (wired && (!("slides" in gesture) || gesture.squares === true))
    throw new CompileError(
      "play draw: a network's lines slide, by their arrows alone, and its squares take no press or cursor",
    );
  if ("picks" in gesture && !draw.some((d) => "cards" in d))
    throw new CompileError(
      "play draw: a pick's buttons are laid under cards, and none are drawn",
    );
  if ("block" in gesture && !draw.some((d) => "tiles" in d))
    throw new CompileError("play draw: a block moves, and only tiles show it");
}

/** What a drag, tap or key of `play` is, shown by `draw`. */
function shownGesture(
  play: NonNullable<PlanningJson["play"]>,
  draw: NonNullable<NonNullable<PlanningJson["play"]>["draw"]>,
  applied: PlanningJson,
  moves: readonly MoveBinders[],
) {
  const moving = gestureOf(play.gestures, applied, moves);
  if ("puts" in moving !== draw.some((d) => "points" in d))
    throw new CompileError(
      "play draw: points are put anywhere by a `point` gesture, and only there",
    );
  // A piece lifted from a board with squares it lacks leaves the cursor off them.
  const [discs] = draw.flatMap((d) => ("discs" in d ? [d] : []));
  // A run is picked up at any bead of a string, and at the top of a tube.
  const [strings] = draw.flatMap((d) =>
    "tubes" in d && d.hangs !== undefined ? [d.tubes] : [],
  );
  const gesture =
    "lifts" in moving && discs?.off !== undefined
      ? { ...moving, off: { layer: discs.discs, value: discs.off } }
      : "lifts" in moving && strings !== undefined
        ? { ...moving, strings }
        : moving;
  checkGestureShown(gesture, draw, play.wrap === true);
  return gesture;
}

/** The menu's boards, each with the tiers it is offered at where `boardTiers`
 * says, and the default board at its tier. */
function boardFields(
  json: PlanningJson,
  boards: NonNullable<NonNullable<PlanningJson["play"]>["boards"]>,
  byDefault: string | null,
  offered: ReturnType<typeof offeredBoards>,
  tiers: ReturnType<typeof tiersOf>,
) {
  const sized = sizeOf(boardJson(json), true);
  const boardOf = (b: string) => {
    const { board, diff } = boardTier(b, tiers);
    return { ...sized(board), ...(diff === 0 ? {} : { diff }) };
  };
  const spans = json.play?.boardTiers ?? {};
  for (const b of Object.keys(spans))
    if (!offered.some(({ board }) => board === b))
      throw new CompileError(`play boardTiers: ${b} is not in boards`);
  const spanOf = (b: string) => {
    const span = spans[b]?.map((name) => {
      const tier = tiers?.names.indexOf(name) ?? -1;
      if (tier < 0) throw new CompileError(`play boardTiers: ${name} is no tier`);
      return tier;
    });
    return span === undefined ? {} : { tiers: span };
  };
  return {
    boards: offered
      .map(({ board, named }) => ({
        ...sized(board),
        ...spanOf(board),
        ...(named === null ? {} : { named }),
      }))
      // Lists by name are offered smallest first, and those of one size in
      // the order of their lists.
      .sort((a, b) => (Array.isArray(boards) ? 0 : a.w * a.h - b.w * b.h)),
    default: boardOf(byDefault ?? offered[0]?.board ?? ""),
  };
}

/** Refuses a menu whose boards name tiers, or that has not the default. */
function checkMenu(
  offered: ReturnType<typeof offeredBoards>,
  byDefault: string | null,
  tiers: ReturnType<typeof tiersOf>,
): void {
  for (const { board } of offered)
    if (boardTier(board, tiers).board !== board)
      throw new CompileError(
        `play boards: ${board} names a tier, which boardTiers gives a board`,
      );
  // The default names its tier, a board of the menu does not.
  if (
    byDefault !== null &&
    !offered.some(({ board }) => board === boardTier(byDefault, tiers).board)
  )
    throw new CompileError(`play default: ${byDefault} is not in boards`);
}

/** The layer Solve places whole, on a game whose planner finds a line that may
 * stop short, or be long and slow to find. */
function placedLayer({ hint }: PlanningJson): string | null {
  const planner = hint?.planner;
  return planner !== undefined && ("slides" in planner || "stages" in planner)
    ? planner.layer
    : null;
}

/** Refuses a key of `play:` a planning game would ignore. */
function checkKeys(play: PositionPlayJson): void {
  const ignored = Object.keys(play).filter(
    (k) => !(POSITION_PLAY_KEYS as readonly string[]).includes(k),
  );
  if (ignored.length > 0)
    throw new CompileError(`play: a planning game takes no ${ignored.join(", ")}`);
}

/** `play`, what the engine builds the game from, or nothing where the
 * description has no `play:`. */
export function positionPlayBlock(
  json: PlanningJson,
  applied: PlanningJson,
  moves: readonly MoveBinders[],
  settings: readonly SettingOut[],
  turning: Turning | null,
): string[] {
  const { play } = json;
  if (play === undefined) return [];
  checkKeys(play);
  checkGestures(json, applied, play.gestures, moves);
  const size = playSize(json, settings);
  const { tiers: byTier, dealt, ...bounds } = play.bounds ?? {};
  const {
    boards,
    default: byDefault,
    draw,
    losses,
    counted,
    score,
    left,
    noMistakes,
    noTranspose,
    waits,
  } = play;
  if ((losses === undefined) !== ((applied.lose ?? []).length === 0))
    throw new CompileError(
      "play losses: what the status bar counts where there is a lose, and only there",
    );
  if (boards === undefined || draw === undefined)
    throw new CompileError("play: a planning game states its boards and draw");
  const offered = offeredBoards(boards);
  checkMistakes(json, applied, waits !== undefined, noMistakes !== undefined);
  const tiers = tiersOf(json);
  const tierless = tierBounds(json.tiers ?? [], byTier);
  checkMenu(offered, byDefault ?? null, tiers);
  const id = segmentsOf(json, applied, turning);
  const shuffles = json.deal?.shuffle?.times;
  checkStatusBar(json, applied, id, draw, play);
  const gesture = shownGesture(play, draw, applied, moves);
  const { wrap } = play;
  const rolls = rollsOf(applied);
  // A field left undefined is left out of the JSON.
  const out = {
    size,
    ...(Object.keys(bounds).length === 0 ? {} : { bounds }),
    ...(dealt === undefined || Object.keys(dealt).length === 0 ? {} : { dealt }),
    settings,
    ...boardFields(json, boards, byDefault ?? null, offered, tiers),
    gesture,
    ...(wrap === true ? { wrap } : {}),
    draw: drawOf(draw, applied),
    noMistakes,
    noTranspose,
    waits: waitsPlayed(waits),
    losses,
    counted,
    score,
    left,
    shuffles,
    places: placedLayer(json) ?? undefined,
    ...retired(json, settings),
    ...(tiers === null ? {} : { tiers }),
    ...(tierless.length === 0 ? {} : { tierBounds: tierless }),
    id,
    ...(rolls === null ? {} : { rolls }),
    hintMarks: play.hintMarks,
  };
  return [
    "/** What the engine builds the game from, beside its rules. */",
    `export const play = ${moduleJson(out)} as const satisfies PositionPlay;`,
    "",
  ];
}

/** The size of a planning game's board: its list, its grid's sums, or its
 * width and height. */
function playSize(json: PlanningJson, settings: readonly SettingOut[]) {
  const { grid, cells } = json.space;
  const list = cells === undefined ? null : listSize(cells, json);
  if (list === null && (grid === undefined || equalTrees(grid.w, grid.h)))
    throw new CompileError("play: a grid with a width and a height of its own");
  const sums = grid === undefined ? null : gridSums(grid, json, settings);
  const w = grid === undefined ? undefined : json.sizes[nameOf(grid.w) ?? ""];
  const h = grid === undefined ? undefined : json.sizes[nameOf(grid.h) ?? ""];
  if (
    list === null &&
    sums === null &&
    (w === undefined || h === undefined || (w.step ?? h.step) !== undefined)
  )
    throw new CompileError("play: a width and height in steps of 1");
  if (list !== null && json.play?.noTranspose !== undefined)
    throw new CompileError("play noTranspose: a list board is never turned");
  return list ?? sums ?? { w, h };
}

/** What an old ID or save may still hold, by where the engine reads it. */
function retired(json: PlanningJson, settings: readonly SettingOut[]) {
  const unused = retiredLetters(json, settings);
  const unusedLayers = unusedLayersOf(json);
  return { ...(unused.length === 0 ? {} : { unused }), unusedLayers };
}

/** The layers an old save may still hold, none of them one the position has. */
function unusedLayersOf({ unusedLayers, position }: PlanningJson) {
  for (const name of unusedLayers ?? [])
    if (Object.hasOwn(position, name))
      throw new CompileError(`unusedLayers: the position has ${name}`);
  return unusedLayers;
}

/** The letters an old ID may still hold, retired, so no setting takes one. */
function retiredLetters(json: PlanningJson, settings: readonly SettingOut[]): string[] {
  return Object.entries(json.unusedLetters ?? {}).map(([letter, after]) => {
    if (after !== "size")
      throw new CompileError(
        `unusedLetters: ${letter} after a tier, which a planning game writes last`,
      );
    if (settings.some((s) => "letter" in s && s.letter === letter))
      throw new CompileError(`unusedLetters: the letter ${letter} is taken`);
    return letter;
  });
}
