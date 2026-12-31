/**
 * A planning game's `play.gestures`: each checked to give its move's binders,
 * and to be shown by what is drawn; and the one gesture the engine plays by
 * (`engine/position/gestures/`).
 */

import { entryOf } from "../../engine/contract/entry-of.ts";
import { SIDE_WAYS } from "../../engine/position/tiling.ts";
import { CompileError, type Sort, show } from "../compile-sorts.ts";
import {
  type AimJson,
  type BlockJson,
  type CarryJson,
  type HoldJson,
  OPEN_DOMAIN,
  type PickJson,
  type PlanningJson,
  type PointJson,
  type PositionPlayJson,
  type RunJson,
  type SlideJson,
} from "../description.ts";
import {
  type Binder,
  conjuncts,
  type Expr,
  equalTrees,
  filled,
  isName,
  names,
  parse,
} from "../expr.ts";
import { type MoveBinders, positionGives } from "./board.ts";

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
export function checkGestures(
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
    const gesture = entryOf(gestures, move.name) ?? others.get(move.name);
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

function pickingOf({ pick, noun, does, buttons }: Extract<Gesture, { pick: unknown }>) {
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

function pointingOf(
  move: string,
  { point, at, does, snap }: Extract<Gesture, { point: unknown }>,
) {
  return {
    puts: move,
    point,
    at: [at[0], at[1], at[2]] as const,
    does,
    ...(snap === undefined ? {} : { snap }),
  };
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
    return pickingOf(gesture);
  }
  if ("point" in gesture) return pointingOf(move, gesture);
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

export type Draws = NonNullable<PositionPlayJson["draw"]>;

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
export function shownGesture(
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
