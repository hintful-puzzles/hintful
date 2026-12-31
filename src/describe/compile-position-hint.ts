/**
 * What an engine planner reads of a planning game's description beside its
 * rules (`hint:`): the finished position, read off `finish`, and the step a
 * planned move is said as, which the description picks by the facts the
 * planner gives.
 */

import { entryOf } from "../engine/contract/entry-of.ts";
import { kindsByFirstKey } from "../engine/contract/kinds.ts";
import { need, needAt } from "../engine/contract/need.ts";
import { adjectiveDefect, unboundDefect } from "../engine/contract/wording-rules.ts";
import { calloutPieces } from "../engine/hint/stated-clauses.ts";
import { BUTTON } from "../engine/position/pick-input.ts";
import type { BringsMove } from "../engine/position/planners/brings.ts";
import {
  COORDINATE_SORTS,
  PLANNER_FACTS,
  type PlannerName,
} from "../engine/position/planners.ts";
import { WAIT } from "../engine/position/waits.ts";
import { bindingLoops, compileExpr } from "./compile-expr.ts";
import { bareOf, body, bound, ofGrid, param } from "./compile-position-code.ts";
import {
  BOOL,
  boundTo,
  CompileError,
  type Env,
  elem,
  expect,
  moduleJson,
  NUM,
  Out,
  type Sort,
  show,
  type Val,
} from "./compile-sorts.ts";
import {
  assignedLayers,
  type HintJson,
  type PlanningApplied,
  type Step,
} from "./description.ts";
import { children, conjuncts, type Expr, isName, isTree, nameOf } from "./expr.ts";
import {
  isArranged,
  isBit,
  type MoveBinders,
  mayRepeat,
  positionGives,
  turningOf,
} from "./position/board.ts";
import { drawnMovers, markedOn } from "./position/draw.ts";
import { carryingOf } from "./position/gestures.ts";

/** Whether `e` reads a layer of the position, itself or through a
 * definition. */
function readsLayer(e: Expr, env: Env, seen: ReadonlySet<string> = new Set()): boolean {
  const named = e.k === "call" ? e.fn : e.k === "name" ? e.name : null;
  if (named !== null) {
    if (env.position?.has(named)) return true;
    const def = seen.has(named) ? undefined : env.defs.get(named);
    if (def !== undefined && readsLayer(def.body, env, new Set([...seen, named])))
      return true;
  }
  return children(e).some((x) => readsLayer(x, env, seen));
}

/** Whether anything of the game reads its finished board's layers. */
function readsFinished({ json }: PlanningApplied): boolean {
  const { hint, deal } = json;
  const grown = deal?.network !== undefined;
  const planned =
    hint !== undefined &&
    ["toggles", "homing", "stages", ...(grown ? [] : ["slides"])].some(
      (kind) => kind in hint.planner,
    );
  const shuffled = deal?.shuffle !== undefined && !grown;
  // Its reader takes the pieces from it.
  const listed = (json.id ?? []).some(
    (s) => "list" in s && mayRepeat(entryOf(json.position, s.list)),
  );
  return planned || deal?.scramble !== undefined || shuffled || listed;
}

/** The layer `L` and the term `t` of `forall c in cells: L(c) = t`; `null`
 * for a formula of another shape. */
function layerTerm(
  e: Expr,
): { e: Extract<Expr, { k: "quant" }>; layer: string; t: Expr } | null {
  if (e.k !== "quant" || e.q !== "forall" || e.binders.length !== 1) return null;
  const [c] = e.binders;
  const { body: eq } = e;
  if (
    c.kind !== "in" ||
    c.of.k !== "name" ||
    c.of.name !== "cells" ||
    c.where !== null ||
    eq.k !== "bin" ||
    eq.op !== "=" ||
    eq.a.k !== "call" ||
    eq.a.args.length !== 1 ||
    eq.a.args[0].k !== "name" ||
    eq.a.args[0].name !== c.name
  )
    return null;
  return { e, layer: eq.a.fn, t: eq.b };
}

/**
 * Each layer a move assigns, with the one formula of `finish` that sets it.
 * Refused unless `finish` is, for each of them and no other layer, one formula
 * `forall c in cells: L(c) = t` whose `t` reads no layer. One that a variation
 * adds is of a layer it adds too, which is 0 without it.
 */
function finishTerms(applied: PlanningApplied, env: Env) {
  const refuse = (why: string): never => {
    throw new CompileError(
      `finish: ${why}, and the finished board is read off one "forall c in cells: L(c) = t" for each layer a move assigns, whose t reads no layer`,
    );
  };
  const assigned = assignedLayers(applied);
  const terms = new Map<
    string,
    { e: Extract<Expr, { k: "quant" }>; t: Expr; on: string | null }
  >();
  for (const { src, on } of applied.finish) {
    const stated = layerTerm(src);
    if (stated === null) return refuse("a formula is of another shape");
    const { e, layer, t } = stated;
    const adds = on === null ? {} : applied.json.variations?.[on]?.add?.position;
    if (on !== null && !Object.hasOwn(adds ?? {}, layer))
      refuse(`${on} adds a formula of a layer it does not add`);
    if (!assigned.has(layer)) refuse(`a formula sets no layer a move assigns`);
    if (terms.has(layer)) refuse(`two formulas set ${layer}`);
    if (readsLayer(t, env)) refuse(`a formula reads a layer in its term`);
    terms.set(layer, { e, t, on });
  }
  for (const layer of assigned)
    if (!terms.has(layer)) refuse(`no formula sets ${layer}`);
  return terms;
}

/**
 * `finishedLayers`, the one value each layer a move assigns holds on every
 * finished position ({@link finishTerms}). Nothing where no planner of it, scramble
 * or shuffle reads it: a tree the deal grows is what its shuffle starts from
 * and its slides go to.
 */
export function finishedBlock(applied: PlanningApplied, env: Env): string[] {
  if (!readsFinished(applied)) return [];
  const terms = finishTerms(applied, env);
  const lines = body(env, 1, (out) => {
    for (const [layer, { e, t, on }] of terms) {
      const sort = needAt(env.position, layer, "the layer");
      out.emit(
        `const ${layer} = new ${sort.open ? "Float64Array" : "Int32Array"}(sp.cells.length);`,
      );
      if (on !== null) out.open(`if (variations.includes(${JSON.stringify(on)})) {`);
      bindingLoops(e.binders, new Map(), env, out, (sc) => {
        const v = compileExpr(t, sc, env, out);
        expect(v, "num", `finish ${layer}`);
        out.emit(`${layer}[${boundTo(sc, e.binders[0].name).code}] = ${v.code};`);
      });
      if (on !== null) out.close();
    }
    out.emit(`return { ${[...terms.keys()].join(", ")} };`);
  });
  const text = lines.join("\n");
  const varied = /\bvariations\b/.test(text) ? ", variations: readonly string[]" : "";
  const layers = [...terms.keys()].map((l) => JSON.stringify(l)).join(" | ");
  return [
    "/** Each layer a move assigns, as every finished position holds it. */",
    `export function finishedLayers(${param("sp", text)}: GridSpace, ${param("cl", text)}: Dealt${varied}): Pick<Position, ${layers}> {`,
    ...lines,
    "}",
    "",
  ];
}

/** What a fact of each kind is typed as. */
const TYPES = {
  number: "number",
  flag: "boolean",
  cell: "number",
  cells: "readonly number[]",
  loses: "readonly [number, number] | readonly []",
  relation: "Relation | null",
  spot: "readonly Rational[]",
  crossings: "readonly Crossing[]",
} as const;

/** A fact's kind, or the words it is one of. */
type FactKind = keyof typeof TYPES | readonly string[];

/** What a fact of `kind` is typed as. */
const typeOf = (kind: FactKind): string =>
  typeof kind === "string"
    ? TYPES[kind]
    : kind.map((w) => JSON.stringify(w)).join(" | ");

type SayJson = HintJson["say"][number];
type PlannerJson = HintJson["planner"];
type TogglesJson = Extract<PlannerJson, { toggles: string }>;
type HomingJson = Extract<PlannerJson, { homing: string }>;
type LooksJson = Extract<PlannerJson, { looks: string }>;
type ClearsJson = Extract<PlannerJson, { clears: string }>;
type FinishesJson = Extract<PlannerJson, { finishes: string }>;
type ReachesJson = Extract<PlannerJson, { reaches: string }>;
type MendsJson = Extract<PlannerJson, { mends: string }>;
type MergesJson = Extract<PlannerJson, { merges: string }>;
type BringsJson = Extract<PlannerJson, { brings: string }>;
type ToursJson = Extract<PlannerJson, { tours: string }>;
type PushesJson = Extract<PlannerJson, { pushes: string }>;
type FoldsJson = Extract<PlannerJson, { folds: string }>;
type GathersJson = Extract<PlannerJson, { gathers: string }>;
type SlidesJson = Extract<PlannerJson, { slides: string }>;
type StagesJson = Extract<PlannerJson, { stages: string }>;
type UntanglesJson = Extract<PlannerJson, { untangles: string }>;
type UnhooksJson = Extract<PlannerJson, { unhooks: string }>;

/** Whether a fact is a place on a board of points, which no formula reads. */
const isPlace = (of: string): of is "spot" | "crossings" =>
  of === "spot" || of === "crossings";

/** Refused unless a gesture puts the point the planner plans putting. */
function checkUntangles(
  { json }: PlanningApplied,
  { untangles: name }: UntanglesJson,
): void {
  const gestures = json.play?.gestures ?? {};
  const gesture = entryOf(gestures, name);
  if (gesture === null || !("point" in gesture))
    throw new CompileError(`hint planner: untangles, and no point is put by ${name}`);
}

/** The move `name`, which a planner plans. */
function plannedMove(moves: readonly MoveBinders[], name: string): MoveBinders {
  const move = moves.find((m) => m.name === name);
  if (move === undefined) throw new CompileError(`hint planner: no move ${name}`);
  return move;
}

/** Refuses a `given` that leaves out one of the step's `declared` names, or
 * states one it does not declare. */
function sameNames(
  where: string,
  what: string,
  given: readonly string[],
  declared: readonly string[],
): void {
  for (const n of given)
    if (!declared.includes(n))
      throw new CompileError(`${where}: its step has no ${what} ${n}`);
  for (const n of declared)
    if (!given.includes(n))
      throw new CompileError(`${where}: its step's ${what} ${n} is not given`);
}

/**
 * The binder that is the pressed cell of the move `toggles` plans. Refused
 * unless the move is the game's only one, is `c in cells`, legal whatever the
 * position, and does nothing but flip `layer` on `relation(c)`: the planner
 * solves for that and never plays the move.
 */
function toggledBy(
  applied: PlanningApplied,
  { name, binders }: MoveBinders,
  { layer, relation }: TogglesJson,
  env: Env,
): string {
  const { position, space } = applied.json;
  if (!Object.hasOwn(position, layer) || !isBit(position[layer]))
    throw new CompileError(`hint planner: ${layer} is no layer of 0 or 1 a cell`);
  if (!Object.hasOwn(space.relations ?? {}, relation))
    throw new CompileError(`hint planner: no relation ${relation}`);
  const refuse = (why: string): never => {
    throw new CompileError(
      `hint planner: ${why}, and toggles plans one move, "for: c in cells", legal on every position, that sets ${layer} to 1 - ${layer}(d) for d in ${relation}(c)`,
    );
  };
  const [move, other] = applied.moves;
  if (other !== undefined) refuse(`${other.name} is another move`);
  if ((applied.json.lose ?? []).length > 0) refuse("a lost position has no moves");
  const [c, more] = binders;
  if (
    more !== undefined ||
    c.kind !== "in" ||
    c.of.k !== "name" ||
    c.of.name !== "cells"
  )
    return refuse(`${name} binds otherwise`);
  const guards = [c.where, move.when === null ? null : move.when];
  if (guards.some((e) => e !== null && readsLayer(e, env)))
    refuse(`${name}'s legality reads a layer`);
  const [set, also] = move.set;
  const { for: over, ...terms } = set.assign;
  if (also !== undefined || set.on !== null || Object.keys(terms).join() !== layer)
    refuse(`${name} sets something else`);
  const [d, beyond] = over === undefined ? [] : over;
  const to = terms[layer] as Expr | undefined;
  const reads = (e: Expr, fn: string, arg: string): boolean =>
    e.k === "call" &&
    e.fn === fn &&
    e.args.length === 1 &&
    e.args[0].k === "name" &&
    e.args[0].name === arg;
  if (
    d === undefined ||
    beyond !== undefined ||
    d.kind !== "in" ||
    d.where !== null ||
    !reads(d.of, relation, c.name) ||
    to === undefined ||
    to.k !== "bin" ||
    to.op !== "-" ||
    to.a.k !== "num" ||
    to.a.v !== 1 ||
    !reads(to.b, layer, d.name)
  )
    refuse(`${name} sets ${layer} otherwise`);
  return c.name;
}

/**
 * Refuses the move `homing` plans unless `layer` is arranged, the one layer a
 * move assigns, and gives the move's `hole`, and its one other free binder is
 * the cell `to`. What the move does to a cell beside the hole is for the
 * planner to check, since it plays each move it plans.
 */
function checkHoming(
  applied: PlanningApplied,
  { name, binders, sorts }: MoveBinders,
  { layer, hole, to }: HomingJson,
): void {
  const refuse = (why: string): never => {
    throw new CompileError(
      `hint planner: ${why}, and homing plans a move on a grid that takes the hole of ${layer}, the one layer a move assigns, from ${hole} to the cell ${to}`,
    );
  };
  const { position, space, lose } = applied.json;
  if (space.grid === undefined) refuse("the board is no grid");
  if ((lose ?? []).length > 0) refuse("a lost position has no moves");
  if (!isArranged(entryOf(position, layer)))
    refuse(`${layer} is no layer arranged one a cell`);
  if ([...assignedLayers(applied)].join() !== layer)
    refuse(`the moves assign other than ${layer}`);
  const given = binders.find((b) => b.name === hole);
  if (given === undefined || !positionGives(given, { [layer]: position[layer] }))
    refuse(`${layer} does not give ${hole}`);
  const free = binders.filter((b) => b !== given && b.kind !== "let");
  const sort = sorts.get(to);
  if (
    free.length !== 1 ||
    free[0].name !== to ||
    sort?.k !== "elem" ||
    sort.e !== "cell"
  )
    refuse(`${name} binds otherwise`);
}

/**
 * Refuses the move `looks` plans unless the board is a grid, the move is the
 * game's one, and `layer` holds a value a cell, which its measure compares.
 */
function checkLooks(
  applied: PlanningApplied,
  moves: readonly MoveBinders[],
  { looks, layer }: LooksJson,
): void {
  const refuse = (why: string): never => {
    throw new CompileError(
      `hint planner: ${why}, and looks plans the one move of a game on a grid, measured on a layer of a value a cell`,
    );
  };
  const { position, space } = applied.json;
  if (space.grid === undefined) refuse("the board is no grid");
  if (moves.length !== 1) refuse(`the game has moves beside ${looks}`);
  const of = entryOf(position, layer);
  if (of === null || of.over !== undefined) refuse(`${layer} is no layer of the cells`);
}

/**
 * The binder that is the first square of the group `clears` plans, which the
 * planner gives its move. Refused unless the board is a grid, the move is the
 * game's one and binds one cell, `layer` is a layer of the cells, and
 * `fewest` is a definition of one cell.
 */
function clearedBy(
  applied: PlanningApplied,
  moves: readonly MoveBinders[],
  { clears, layer, fewest }: ClearsJson,
  env: Env,
): string {
  const refuse = (why: string): never => {
    throw new CompileError(
      `hint planner: ${why}, and clears plans the one move of a game on a grid that takes a group of a layer of a value a cell, with a definition of one cell for the cells it prefers fewest of`,
    );
  };
  const { position, space } = applied.json;
  if (space.grid === undefined) refuse("the board is no grid");
  if (moves.length !== 1) refuse(`the game has moves beside ${clears}`);
  const of = entryOf(position, layer);
  if (of === null || of.over !== undefined) refuse(`${layer} is no layer of the cells`);
  if (env.defs.get(fewest)?.params.length !== 1)
    refuse(`${fewest} is no definition of one cell`);
  const [binder, more] = moves[0].binders;
  if (binder === undefined || more !== undefined || binder.kind !== "in")
    return refuse(`${clears} binds otherwise`);
  return binder.name;
}

/**
 * What the planner `finishes` reads beside its budget: the layer of pieces and
 * the values on it, which the discs it is drawn as say. Refused unless the
 * board is a grid, the move is the game's one, `from`, `over` and `to` are
 * binders of it, and the discs have an off value, so that `piece` is the third
 * of the layer's three values.
 */
function finishedJumps(
  applied: PlanningApplied,
  moves: readonly MoveBinders[],
  { finishes, from, over, to, frozen, alone }: FinishesJson,
  env: Env,
  deadEnds: readonly { readonly id: string }[],
): { layer: string; piece: number; hole: number; off: number } {
  const refuse = (why: string): never => {
    throw new CompileError(
      `hint planner: ${why}, and finishes plans the one move of a game on a grid drawn as discs, that takes the piece on from, over the piece beside it on over, into the hole beyond on to`,
    );
  };
  const { space, play } = applied.json;
  if (space.grid === undefined) refuse("the board is no grid");
  if (moves.length !== 1) refuse(`the game has moves beside ${finishes}`);
  const names = moves[0].binders.map((b) => b.name);
  for (const b of [from, over, to])
    if (!names.includes(b)) refuse(`${finishes} binds no ${b}`);
  if (new Set([from, over, to]).size !== 3) refuse("from, over and to are not three");
  if (!deadEnds.some((c) => c.id === frozen))
    refuse(`${frozen} is no dead-end claim of the description`);
  if (env.defs.get(alone)?.params.length !== 1)
    refuse(`${alone} is no definition of one cell`);
  const discs = (play?.draw ?? []).flatMap((d) => ("discs" in d ? [d] : []))[0];
  if (discs === undefined) return refuse("the board is not drawn as discs");
  const { discs: layer, hole, off } = discs;
  if (off === undefined) refuse("the discs have no off value");
  const piece = [0, 1, 2].find((v) => v !== hole && v !== off);
  if (piece === undefined || need(off, "the discs' off value") > 2 || hole > 2)
    return refuse("the layer is not of three values from 0");
  return { layer, piece, hole, off: need(off, "the discs' off value") };
}

/**
 * What the planners `reaches` and `mends` read beside their budget: the layer
 * of the tubes it is drawn as, and what colors the strings among them. Refused unless the board is a grid drawn as tubes, the move
 * is the game's one, and `from` and `to` are two of its binders.
 */
function reachedTubes(
  applied: PlanningApplied,
  moves: readonly MoveBinders[],
  planner: ReachesJson | MendsJson,
): { layer: string; own?: string } {
  const kind = "mends" in planner ? "mends" : "reaches";
  const move = "mends" in planner ? planner.mends : planner.reaches;
  const { from, to } = planner;
  const refuse = (why: string): never => {
    throw new CompileError(
      `hint planner: ${why}, and ${kind} plans the one move of a game on a grid drawn as tubes, that takes from the column of the cell on from and lands in the column of the cell on to`,
    );
  };
  const { space, play } = applied.json;
  if (space.grid === undefined) refuse("the board is no grid");
  if (moves.length !== 1) refuse(`the game has moves beside ${move}`);
  const names = moves[0].binders.map((b) => b.name);
  for (const b of [from, to]) if (!names.includes(b)) refuse(`${move} binds no ${b}`);
  if (from === to) refuse("from and to are one");
  const tubes = (play?.draw ?? []).flatMap((d) => ("tubes" in d ? [d] : []))[0];
  if (tubes === undefined) return refuse("the board is not drawn as tubes");
  const { tubes: layer, hangs } = tubes;
  return { layer, ...(hangs === undefined ? {} : { own: hangs }) };
}

/**
 * The layer of numbers the planner `merges` reads, which the discs it is drawn
 * as say. Refused unless the board is a grid drawn as numbered discs, 0 an
 * empty square, the move is the game's one, `from` and `to` are its binders
 * and no more, and the description states a dead-end claim, which is what the
 * planner says a wrong merge springs. That the move merges two equal numbers
 * is for the planner to check, since it plays each move it plans.
 */
function mergedNumbers(
  applied: PlanningApplied,
  moves: readonly MoveBinders[],
  { merges, from, to }: MergesJson,
): { layer: string } {
  const refuse = (why: string): never => {
    throw new CompileError(
      `hint planner: ${why}, and merges plans the one move of a game on a grid drawn as numbered discs, that drops the number on from onto the equal one on to`,
    );
  };
  const { space, play } = applied.json;
  if (space.grid === undefined) refuse("the board is no grid");
  if (moves.length !== 1) refuse(`the game has moves beside ${merges}`);
  const names = moves[0].binders.map((b) => b.name);
  if (from === to || [...names].sort().join() !== [from, to].sort().join())
    refuse(`${merges} binds other than ${from} and ${to}`);
  if (applied.deadEnds.length === 0) refuse("the description states no dead-end claim");
  const discs = (play?.draw ?? []).flatMap((d) => ("discs" in d ? [d] : []))[0];
  if (discs?.numbered !== true || discs.hole !== 0)
    return refuse(
      "the board is not drawn as numbered discs, a hole where a square is 0",
    );
  return { layer: discs.discs };
}

/**
 * What the planner `unhooks` reads beside its budget: the layers the ID writes
 * as `ropes`. Refused unless the board is drawn
 * as those ropes, the moves are the game's two, and `from` and `to` are two
 * of each one's binders.
 */
function unhookedRopes(
  applied: PlanningApplied,
  moves: readonly MoveBinders[],
  { unhooks, takes, from, to }: UnhooksJson,
): object {
  const refuse = (why: string): never => {
    throw new CompileError(
      `hint planner: ${why}, and unhooks plans the two moves of a board drawn as ropes, one that carries the peg on from to the empty hole on to and one that takes out the rope on from and to`,
    );
  };
  if (unhooks === takes) refuse(`${unhooks} is both moves`);
  for (const name of [unhooks, takes]) {
    const move = moves.find((m) => m.name === name);
    if (move === undefined) return refuse(`the game has no move ${name}`);
    const names = move.binders.map((b) => b.name);
    for (const b of [from, to]) if (!names.includes(b)) refuse(`${name} binds no ${b}`);
  }
  if (moves.length !== 2) refuse(`the game has moves beside ${unhooks} and ${takes}`);
  if (from === to) refuse("from and to are one");
  const [ropes] = (applied.json.play?.draw ?? []).flatMap((d) =>
    "ropes" in d ? [d] : [],
  );
  if (ropes === undefined) return refuse("the board is not drawn as ropes");
  const { ropes: pegs, ...layers } = ropes;
  return { pegs, ...layers };
}

/**
 * What the planner `folds` reads beside the pick it names: the pick's two
 * places and its buttons' moves and signs, the layer of the cards drawn, and
 * the value `finish` asks for, as code of the space and what is dealt.
 * Refused unless the pick is a gesture of the game whose buttons are every
 * move, the board draws cards, each move binds the pick's places alone, and
 * `finish` is the one formula `exists c in cells: L(c) = t` over the cards'
 * layer, whose `t` reads no layer.
 */
function folded(
  applied: PlanningApplied,
  moves: readonly MoveBinders[],
  { folds }: FoldsJson,
  env: Env,
): {
  told: {
    layer: string;
    binders: readonly [string, string];
    moves: string[];
    signs: string[];
  };
  goal: string;
} {
  const refuse = (why: string): never => {
    throw new CompileError(
      `hint planner: ${why}, and folds plans the moves of a pick on a list board drawn as cards, each folding two places' values into one, to a value finish asks for on some place`,
    );
  };
  const { play } = applied.json;
  const gesture = entryOf(play?.gestures ?? {}, folds);
  if (gesture === null || !("pick" in gesture)) return refuse(`${folds} is no pick`);
  const buttons = Object.entries(gesture.buttons);
  for (const m of moves)
    if (!Object.hasOwn(gesture.buttons, m.name))
      refuse(`${m.name} is no button of ${folds}`);
  const [a, b] = gesture.pick;
  for (const m of moves) {
    const names = m.binders.map((x) => x.name);
    if (names.length !== 2 || !names.includes(a) || !names.includes(b))
      refuse(`${m.name} binds ${names.join(", ")}, not ${a} and ${b} alone`);
  }
  const cards = (play?.draw ?? []).flatMap((d) => ("cards" in d ? [d] : []))[0];
  if (cards === undefined) return refuse("the board is not drawn as cards");
  const layer = cards.cards;
  if (applied.finish.length !== 1) return refuse("finish is not one formula");
  const [{ src, on }] = applied.finish;
  const e = src;
  const [c] = e.k === "quant" ? e.binders : [];
  const eq = e.k === "quant" ? e.body : null;
  if (
    on !== null ||
    e.k !== "quant" ||
    e.q !== "exists" ||
    e.binders.length !== 1 ||
    c.kind !== "in" ||
    c.of.k !== "name" ||
    c.of.name !== "cells" ||
    c.where !== null ||
    eq === null ||
    eq.k !== "bin" ||
    eq.op !== "=" ||
    eq.a.k !== "call" ||
    eq.a.fn !== layer ||
    eq.a.args.length !== 1 ||
    eq.a.args[0].k !== "name" ||
    eq.a.args[0].name !== c.name
  )
    return refuse("a formula is of another shape");
  if (readsLayer(eq.b, env)) refuse(`a formula reads a layer in its term`);
  const unplaced = {
    ...env,
    position: new Map(),
    relations: new Set<string>(),
    tables: new Map(),
  };
  return {
    told: {
      layer,
      binders: [a, b],
      moves: buttons.map(([move]) => move),
      signs: buttons.map(([, { sign }]) => sign),
    },
    goal: ofGrid(unplaced, "hint planner goal", eq.b, "num"),
  };
}

/**
 * What the planner `tours` reads beside what the description gives it: the
 * binders of the aim that makes its move, and the layers of the token and of
 * the cells it collects, which a `cells` draw names. Refused unless the board
 * is a grid, the move is the game's one and is an aim, the board draws a
 * token over cells, and `strands`, where it is given, is a dead-end claim.
 */
function toured(
  applied: PlanningApplied,
  moves: readonly MoveBinders[],
  { tours, strands }: ToursJson,
): { from: string; to: string; token: string; layer: string } {
  const refuse = (why: string): never => {
    throw new CompileError(
      `hint planner: ${why}, and tours plans the one move of a game on a grid that aims a token over cells it draws, which the token collects`,
    );
  };
  const { space, play } = applied.json;
  if (space.grid === undefined) refuse("the board is no grid");
  if (moves.length !== 1) refuse(`the game has moves beside ${tours}`);
  const gestures = play?.gestures ?? {};
  const gesture = entryOf(gestures, tours);
  if (gesture === null || !("aim" in gesture)) return refuse(`no aim makes ${tours}`);
  const drawn = play?.draw ?? [];
  const layers = drawn.flatMap((d) => ("cells" in d ? [d] : []));
  const [cells] = layers;
  const mover = drawn.flatMap((d) => ("mover" in d ? [d] : []))[0];
  if (cells === undefined || mover === undefined)
    return refuse("the board draws no token over cells");
  if (layers.length > 1)
    refuse("the board draws its cells in layers, of which it collects one");
  if (strands !== undefined && !applied.deadEnds.some((c) => c.id === strands))
    refuse(`${strands} is no dead-end claim`);
  const { aim, toward } = gesture;
  return { from: aim, to: toward, token: mover.mover, layer: cells.cells };
}

/**
 * What the planner `brings` reads beside its budget: the binders of the aim that
 * makes its move, and the layers of the movers, the walls and the goal, which the
 * board draws. Refused unless the move is the game's one, the board draws movers,
 * and a position is lost by no move.
 */
function broughtTo(
  applied: PlanningApplied,
  moves: readonly MoveBinders[],
  { brings }: BringsJson,
): Pick<BringsMove, "from" | "to" | "movers" | "walls" | "goal"> {
  const refuse = (why: string): never => {
    throw new CompileError(
      `hint planner: ${why}, and brings plans the one move of a game on a grid that aims one of the movers it draws`,
    );
  };
  const { play, lose } = applied.json;
  if (moves.length !== 1) refuse(`the game has moves beside ${brings}`);
  if ((lose ?? []).length > 0) refuse("a lost position has no moves");
  const gestures = play?.gestures ?? {};
  const gesture = entryOf(gestures, brings);
  if (gesture === null || !("aim" in gesture)) return refuse(`no aim makes ${brings}`);
  const drawn = drawnMovers(play?.draw ?? [], applied.json);
  if (drawn === null) return refuse("the board draws no movers");
  const { layer: movers, walls, goal } = drawn.movers;
  return { from: gesture.aim, to: gesture.toward, movers, walls, goal };
}

/**
 * What the planner `pushes` reads beside what the description gives it: the
 * binders of its move, the square pushed from and the piece's, as the drag
 * that makes it names them, and the one beyond, the move's third; and the
 * token, the `mover` of a `cells` draw. Refused unless the board is a grid,
 * the move is made by a drag from the piece with the token behind it, and
 * the layers named are the position's.
 */
function pushedBy(
  applied: PlanningApplied,
  move: MoveBinders,
  { pushes, pieces, goals, ground }: PushesJson,
): { from: string; piece: string; to: string; token: string } {
  const refuse = (why: string): never => {
    throw new CompileError(
      `hint planner: ${why}, and pushes plans a move of a game on a grid that a drag makes from the piece, the token behind it, drawn over cells`,
    );
  };
  const { space, play, position } = applied.json;
  if (space.grid === undefined) refuse("the board is no grid");
  for (const layer of [pieces, goals, ground.layer])
    if (!Object.hasOwn(position, layer)) refuse(`${layer} is no layer of the position`);
  const gestures = play?.gestures ?? {};
  const gesture = entryOf(gestures, pushes);
  if (gesture === null || !("drag" in gesture) || !("behind" in gesture))
    return refuse(`no drag makes ${pushes}`);
  const { drag, behind } = gesture;
  const binders = [...move.sorts.keys()];
  const to = binders.filter((b) => b !== drag && b !== behind);
  if (binders.length !== 3 || to.length !== 1)
    refuse(`${pushes} has binders beside ${behind}, ${drag} and the square beyond`);
  const mover = (play?.draw ?? []).flatMap((d) => ("mover" in d ? [d] : []))[0];
  if (mover === undefined) return refuse("the board draws no token");
  return { from: behind, piece: drag, to: to[0], token: mover.mover };
}

/**
 * What the planner `gathers` reads beside its budget: the binders of the aim
 * that makes its move, the tile rolled from and the side crossed, and the
 * layers of the painted tiles, the solid's tile and its painted faces, which
 * the `tiling` and `solid` draws name. Refused unless the board is a tiling,
 * the move is the game's one and is an aim, and the board draws its solid.
 * That the move rolls as the planner does is for the planner to check, on
 * the board.
 */
function gathered(
  applied: PlanningApplied,
  moves: readonly MoveBinders[],
  { gathers }: GathersJson,
): { at: string; toward: string; layer: string; solid: string; faces: string } {
  const refuse = (why: string): never => {
    throw new CompileError(
      `hint planner: ${why}, and gathers plans the one move of a game on a tiling, an aim that rolls the solid drawn on it`,
    );
  };
  const { space, play } = applied.json;
  if (space.tiles === undefined) refuse("the board is no tiling");
  if (moves.length !== 1) refuse(`the game has moves beside ${gathers}`);
  const gestures = play?.gestures ?? {};
  const gesture = entryOf(gestures, gathers);
  if (gesture === null || !("aim" in gesture)) return refuse(`no aim makes ${gathers}`);
  const drawn = play?.draw ?? [];
  const tiling = drawn.flatMap((d) => ("tiling" in d ? [d] : []))[0];
  const solid = drawn.flatMap((d) => ("solid" in d ? [d] : []))[0];
  if (tiling === undefined || solid === undefined)
    return refuse("the board draws no solid on its tiling");
  const { aim, toward } = gesture;
  return {
    at: aim,
    toward,
    layer: tiling.tiling,
    solid: solid.solid,
    faces: solid.faces,
  };
}

/** What the planner `journeys`, and a deal that carves for it, read: the
 * held piece's move, the main piece and the budget. Refused unless the move is
 * one a `hold` makes, and the ID's pieces have a main one. */
export function journeysMove({ json }: PlanningApplied): {
  readonly journeys: ReturnType<typeof carryingOf>;
  readonly main: number;
  readonly budget: number;
} {
  const planner = json.hint?.planner;
  if (planner === undefined || !("journeys" in planner))
    throw new CompileError("deal carve: and the planner is not journeys");
  const { journeys: move, budget } = planner;
  const gestures = json.play?.gestures ?? {};
  const gesture = entryOf(gestures, move);
  if (gesture === null || !("hold" in gesture))
    throw new CompileError(`hint planner: no hold makes ${move}`);
  if ((json.lose ?? []).length > 0)
    throw new CompileError("hint planner: journeys, and a lost position has no moves");
  const journeys = carryingOf(move, gesture, json);
  for (const s of json.id ?? [])
    if ("pieces" in s && s.pieces === journeys.pieces && s.main !== undefined)
      return { journeys, main: s.main, budget };
  throw new CompileError(`hint planner: no main piece of ${journeys.pieces} in id`);
}

/** The binder of the line that `slides` slides. Refused unless a gesture slides
 * it by the move, and `layer` is the one layer, its pieces, which Solve
 * places: each of them once, or the wires of a tree the deal grows. Those may
 * be alike, so none has the one place a tangle is told by. */
function slidLine(
  applied: PlanningApplied,
  { slides: name, layer, distance }: SlidesJson,
): string {
  const { position, play, lose, deal, network } = applied.json;
  const refuse = (why: string): never => {
    throw new CompileError(`hint planner: slides, and ${why}`);
  };
  if ((lose ?? []).length > 0) refuse("a lost position has no moves");
  const grown = deal?.network !== undefined && network?.wires === layer;
  const [pieces, other] = Object.keys(position);
  if (
    other !== undefined ||
    pieces !== layer ||
    [...assignedLayers(applied)].join() !== layer ||
    !(isArranged(entryOf(position, layer)) || grown)
  )
    refuse(
      `${layer} is not the one layer, arranged one a cell or the wires of a tree the deal grows, that a move assigns`,
    );
  if (grown && distance !== "travel")
    refuse(`tangles, and pieces of ${layer} may be alike`);
  const gestures = play?.gestures ?? {};
  const gesture = entryOf(gestures, name);
  if (gesture === null || !("line" in gesture))
    return refuse(`no gesture slides a line by ${name}`);
  return gesture.line;
}

/** The move that takes back the block `stages` moves. Refused unless a
 * gesture moves a block by the move, and the layers a move assigns are
 * `layer`, its pieces, each once or alike, and the one that turns them. That
 * the move back undoes the move is for the planner to check, on their
 * effects. */
function stagedBack(
  applied: PlanningApplied,
  { stages: name, layer }: StagesJson,
): string {
  const { position, play, lose } = applied.json;
  const refuse = (why: string): never => {
    throw new CompileError(`hint planner: stages, and ${why}`);
  };
  if ((lose ?? []).length > 0) refuse("a lost position has no moves");
  const held = entryOf(position, layer);
  const turning = turningOf(applied);
  const moved = new Set([layer, ...(turning === null ? [] : [turning.layer])]);
  if (
    !(isArranged(held) || mayRepeat(held)) ||
    (turning !== null && turning.pieces !== layer) ||
    [...assignedLayers(applied)].some((l) => !moved.has(l))
  )
    refuse(
      `${layer} is not the layer of pieces, each once or alike, that a move assigns beside the one that turns them`,
    );
  const gestures = play?.gestures ?? {};
  const gesture = entryOf(gestures, name);
  if (gesture === null || !("block" in gesture))
    return refuse(`no gesture moves a block by ${name}`);
  return gesture.back.move;
}

/** The binder `follows` gives the head of the path that leaves. Refused unless
 * the player marks paths, and the move is the press's own. */
function followsHead({ json }: PlanningApplied, name: string): string {
  const refuse = (why: string): never => {
    throw new CompileError(`hint planner: follows, and ${why}`);
  };
  if (json.play?.waits === undefined) refuse("the player marks no pieces (play.waits)");
  if (markedOn(json).sort === WAIT.name)
    refuse(`the paths are called ${WAIT.name}, as the marks between them are`);
  const gestures = json.play?.gestures ?? {};
  const gesture = entryOf(gestures, name);
  if (gesture === null || !("tap" in gesture)) return refuse(`no press makes ${name}`);
  return gesture.tap;
}

/** What a step's marks and terms are given by: an entry of `say`, or a term
 * that is another step's clause. */
type GivenJson = Pick<SayJson, "marks" | "terms">;

/** A term of an entry of `say` that is another step's clause. */
type ClauseJson = GivenJson & { readonly step: string };

/** What an entry of `say` is compiled in. */
interface Speaking {
  readonly game: string;
  readonly marked: ReturnType<typeof markedOn>;
  /** Whether the planner follows paths, so a step marks between them. */
  readonly waiting: boolean;
  /** The planner's facts that are one of several words, by name. */
  readonly wordFacts: ReadonlyMap<string, readonly string[]>;
  /** Whether the planner gives the relation of a step's look to its move: the
   * one its rivals' judging makes, or of a planner that has told a run, the
   * move's place in it. */
  readonly related: boolean;
  /** The moves of the pick the planner plans, its buttons', where it plans
   * one. */
  readonly buttons: readonly string[] | null;
  /** The planner's facts that are places on a board of points, by name. */
  readonly places: ReadonlyMap<string, string>;
  readonly steps: readonly Step[];
  readonly scope: Map<string, Val>;
  readonly env: Env;
}

/** The step `entry` gives, as `step-voice.ts` is told it, its marks on what
 * stands on each cell, as `marked` says, or, where it is `waiting`, between
 * the path its ring is on and the one on each cell. */
function spoken(
  entry: SayJson,
  step: Step,
  where: string,
  speaking: Speaking,
  out: Out,
): string {
  const { marked, wordFacts } = speaking;
  const v: Voice = { speaking, where, out };
  // On a board of tiles, a ring of several sorts may hold squares beside them.
  if (typeof step.ring !== "string" && marked.squares === null && !marked.onCells)
    throw new CompileError(`${where} ring: its step decides several sorts`);
  drawable(speaking, step, typeof step.ring === "string" ? [step.ring] : [], where);
  const said = [`ring: ${ringOf(v, entry, step)}`];
  said.push(...toldBy(v, entry, step, where));

  if (entry.relation === "judged") {
    if (!speaking.related || wordFacts.has("told"))
      throw new CompileError(
        `${where} relation: judged, and the planner judges no rival`,
      );
    said.push("...(f_relation === null ? {} : { relation: f_relation })");
  } else if (entry.relation === "planned") {
    if (!wordFacts.has("told"))
      throw new CompileError(
        `${where} relation: planned, and the planner plans no run`,
      );
    said.push("...(f_relation === null ? {} : { relation: f_relation })");
  } else if (entry.relation !== undefined)
    said.push(`relation: { kind: ${JSON.stringify(entry.relation)} }`);
  return `return { step: ${JSON.stringify(step.id)}, said: { ${said.join(", ")} } };`;
}

/** What a step of `say` is compiled in: the planner's facts and the board's
 * marks, the step's entry's place, and the code it is written into. */
interface Voice {
  readonly speaking: Speaking;
  readonly where: string;
  readonly out: Out;
}

/** The formula `src`, part `part` of the step, compiled. */
function termOf({ speaking, where, out }: Voice, src: Expr): Val {
  const { wordFacts, scope, env } = speaking;
  return compileExpr(wordsRead(src, where, wordFacts, scope), scope, env, out);
}

/** The formula `src`, part `part` of the step, a set of cells. */
function cellSet(v: Voice, part: string, src: Expr): string {
  const t = termOf(v, src);
  if (t.sort.k !== "set" || t.sort.of.k !== "elem" || t.sort.of.e !== "cell")
    throw new CompileError(
      `${v.where} ${part}: its step marks a set of cells, and this is ${show(t.sort)}`,
    );
  return t.code;
}

/** Refuses a step that marks a sort the board does not draw, or in a role it
 * does not show. */
function drawable(
  { waiting, marked }: Speaking,
  of: Step,
  ownRing: readonly string[],
  at: string,
): void {
  // The board draws one only as an outline.
  const drawn = of.marks.filter(
    ({ role, sort }) => !(waiting && role === "outline" && sort === WAIT.name),
  );
  for (const sort of [...ownRing, ...drawn.map((m) => m.sort)])
    if (sort !== marked.sort && !marked.onCells)
      throw new CompileError(`${at}: the board marks ${marked.sort}s, and no ${sort}`);
  if (!marked.striped)
    for (const { role } of of.marks)
      if (role !== "outline")
        throw new CompileError(
          `${at}: its step's ${role}, which no ${marked.sort} carries`,
        );
}

/** The set `src` marks as `sort`: on a board of points, a place is the
 * planner's fact of that sort, and any other is a set of cells. */
function marking(v: Voice, at: string, sort: string, src: Expr): string {
  const { places } = v.speaking;
  const kind = entryOf(COORDINATE_SORTS, sort);
  if (kind === null || places.size === 0) return cellSet(v, at, src);
  const fact = nameOf(src);
  if (fact === null || places.get(fact) !== kind)
    throw new CompileError(
      `${v.where} ${at}: a ${sort} is given by the planner's fact of ${kind}, and this is none`,
    );
  // A place where the step's type has a cell's index: the engine's speaker
  // draws this sort as it is.
  return `(f_${fact} as unknown as readonly number[])`;
}

/** The step's ring as `entry` gives it: one set, or a set of each sort. */
function ringOf(v: Voice, entry: SayJson, step: Step): string {
  const { where } = v;
  const { buttons } = v.speaking;
  const { ring } = entry;
  const ringSorts = typeof step.ring === "string" ? null : step.ring;
  if (ringSorts === null) {
    if (!isTree(ring))
      throw new CompileError(`${where} ring: its step decides one sort`);
    return marking(v, "ring", step.ring as string, ring);
  }
  if (isTree(ring))
    throw new CompileError(`${where} ring: its step decides several sorts`);
  sameNames(where, "ring", Object.keys(ring), ringSorts);
  const sets = ringSorts.map((s) => {
    if (s !== BUTTON.name) return `${s}: ${marking(v, `ring ${s}`, s, ring[s])}`;
    // A button is the move's own, by its index in the row.
    if (buttons === null)
      throw new CompileError(`${where} ring ${s}: the planner plans no pick's buttons`);
    if (!isName(ring[s], "move"))
      throw new CompileError(
        `${where} ring ${s}: a button is the move's own, given as move`,
      );
    return `${s}: [${JSON.stringify(buttons)}.indexOf(m.move)]`;
  });
  return `{ ${sets.join(", ")} }`;
}

/** The marks and terms `entry` gives the step `of`, at `where`. */
function toldBy(v: Voice, entry: GivenJson, of: Step, where: string): string[] {
  const told: string[] = [];
  const given = Object.entries(entry.marks ?? {}).flatMap(([role, sets]) =>
    Object.entries((sets ?? {}) as Readonly<Record<string, Expr>>).map(
      ([sort, src]) => ({ role, sort, src }),
    ),
  );
  const named = (m: { role: string; sort: string }) => `${m.role} ${m.sort}`;
  sameNames(where, "mark", given.map(named), of.marks.map(named));
  const roles = [...new Set(given.map((m) => m.role))].map((role) => {
    const sets = given
      .filter((m) => m.role === role)
      .map((m) => `${m.sort}: ${marking(v, `marks ${named(m)}`, m.sort, m.src)}`);
    return `${role}: { ${sets.join(", ")} }`;
  });
  if (roles.length > 0) told.push(`marks: { ${roles.join(", ")} }`);

  const terms = entry.terms ?? {};
  sameNames(
    where,
    "term",
    Object.keys(terms),
    of.terms.map((t) => t.name),
  );
  const asked: Told = { v, terms, where };
  const values = of.terms.map(({ name, kind }) => {
    if (Array.isArray(kind))
      return `${name}: ${isTree(terms[name]) ? factTerm(asked, name, kind) : wordTerm(asked, name, kind)}`;
    if (typeof kind === "object" && "clause" in kind)
      return `${name}: ${clauseTerm(asked, name, kind.clause)}`;
    const given = terms[name];
    if ((kind !== "number" && kind !== "flag") || !isTree(given))
      throw new CompileError(`${where}: no formula gives its step's term ${name}`);
    const t = termOf(v, given);
    // A number held exactly is said as a number while a layer holds it.
    if (kind === "number" && t.sort.k === "int") {
      v.speaking.env.used.add("held");
      return `${name}: held(${t.code})`;
    }
    expect(t, kind === "flag" ? "bool" : "num", `${where} terms ${name}`);
    return `${name}: ${t.code}`;
  });
  if (values.length > 0) told.push(`terms: { ${values.join(", ")} }`);
  return told;
}

/** The terms an entry gives a step, at `where`. */
interface Told {
  readonly v: Voice;
  readonly terms: NonNullable<GivenJson["terms"]>;
  readonly where: string;
}

/** The first of a term's words whose formula holds, as a name. Each formula
 * is computed only where none before it holds. */
function wordTerm(
  { v, terms, where }: Told,
  name: string,
  words: readonly string[],
): string {
  const { out } = v;
  const { wordFacts, scope, env } = v.speaking;
  const at = `${where} terms ${name}`;
  const given = terms[name];
  if (given === undefined || isTree(given))
    throw new CompileError(`${at}: its step says one of several words`);
  const each = Object.entries(given as Readonly<Record<string, Expr>>);
  sameNames(at, "word", Object.keys(given), words);
  if (each.findIndex(([, src]) => isName(src, "true")) !== each.length - 1)
    throw new CompileError(`${at}: its last word's formula is true, and only its`);
  const said = Out.fresh("_w");
  out.emit(`let ${said}: ${words.map((w) => JSON.stringify(w)).join(" | ")};`);
  each.forEach(([w, src], i) => {
    const says = `${said} = ${JSON.stringify(w)};`;
    if (i === each.length - 1) {
      out.emit(says);
      return;
    }
    const holds = compileExpr(wordsRead(src, where, wordFacts, scope), scope, env, out);
    expect(holds, "bool", `${at} ${w}`);
    out.open(`if (${holds.code}) {`);
    out.emit(says);
    out.close();
    out.open("else {");
  });
  for (let i = 1; i < each.length; i++) out.close();
  return said;
}

/** The fact a term of words is given by name, held to have no word the term
 * lacks. */
function factTerm(
  { v, terms, where }: Told,
  name: string,
  words: readonly string[],
): string {
  const given = nameOf(terms[name] as Expr);
  const said = given === null ? undefined : v.speaking.wordFacts.get(given);
  if (said === undefined)
    throw new CompileError(
      `${where} terms ${name}: its step says one of several words, and ${given} is no fact of them`,
    );
  for (const w of said)
    if (!words.includes(w))
      throw new CompileError(
        `${where} terms ${name}: ${given} may be ${w}, no word of its`,
      );
  return `f_${given}`;
}

/** The clause a term says in place: one of the steps `ids`, told by its own
 * marks and terms. */
function clauseTerm(
  { v, terms, where }: Told,
  name: string,
  ids: readonly string[],
): string {
  const at = `${where} terms ${name}`;
  const given = terms[name];
  if (typeof given !== "object" || !("step" in given))
    throw new CompileError(`${at}: its step says another step's clause`);
  const { step: id } = given as ClauseJson;
  const inner = ids.includes(id)
    ? v.speaking.steps.find((s) => s.id === id)
    : undefined;
  if (inner === undefined) throw new CompileError(`${at}: ${id} is no step it may say`);
  drawable(v.speaking, inner, [], at);
  const said = toldBy(v, given as ClauseJson, inner, at);
  return `{ step: ${JSON.stringify(id)}, said: { ${said.join(", ")} } }`;
}

/**
 * `when` with each comparison of a fact that is one of several words to one
 * of them (`springs = last`) read as the flag it is, which `scope` is given.
 * Every other part of the formula is as written.
 */
function wordsRead(
  e: Expr,
  where: string,
  wordFacts: ReadonlyMap<string, readonly string[]>,
  scope: Map<string, Val>,
): Expr {
  const again = (x: Expr) => wordsRead(x, where, wordFacts, scope);
  if (e.k === "not") return { k: "not", of: again(e.of) };
  if (e.k !== "bin") return e;
  if (
    (e.op === "=" || e.op === "!=") &&
    e.a.k === "name" &&
    wordFacts.has(e.a.name) &&
    e.b.k === "name"
  ) {
    const [fact, word] = [e.a.name, e.b.name];
    if (!wordFacts.get(fact)?.includes(word))
      throw new CompileError(`${where} when: ${word} is no word of ${fact}`);
    const name = `$is_${fact}_${word}`;
    scope.set(name, {
      code: `(f_${fact} === ${JSON.stringify(word)})`,
      sort: BOOL,
    });
    const is: Expr = { k: "name", name };
    return e.op === "=" ? is : { k: "not", of: is };
  }
  return { ...e, a: again(e.a), b: again(e.b) };
}

/**
 * `undo`, the words the hint refuses with where a dead-end claim holds, by
 * the claim's id. Refused unless each is a claim's, its words those a callout
 * may say, a `{one | several}` reference too, with at most one name, in the
 * role `outline`, and a reference only on a claim that names cells: one whose
 * last conjunct is `exists` with one binder, as `claimWitnesses` reads it.
 */
function undoBlock(applied: PlanningApplied): string[] {
  const { game, hint } = applied.json;
  const undo = hint?.undo ?? {};
  for (const [id, says] of Object.entries(undo)) {
    const where = `${game} hint undo ${id}`;
    const claim = applied.deadEnds.find((c) => c.id === id);
    if (claim === undefined)
      throw new CompileError(`${where}: no dead-end claim ${id}`);
    let pieces: ReturnType<typeof calloutPieces>;
    try {
      pieces = calloutPieces(says, true);
    } catch (e) {
      throw new CompileError(`${where}: ${(e as Error).message}`);
    }
    const names = new Set<string>();
    for (const { text, several, ref } of pieces) {
      for (const words of [text, ...(several === undefined ? [] : [several])]) {
        const why =
          ref === null ? unboundDefect(words) : adjectiveDefect(ref.role, words);
        if (why !== null) throw new CompileError(`${where}: ${why}`);
      }
      if (ref === null) continue;
      if (ref.role !== "outline")
        throw new CompileError(`${where}: a dead end outlines, and says {${ref.role}}`);
      names.add(ref.name);
    }
    if (names.size > 1)
      throw new CompileError(
        `${where}: names ${[...names].join(" and ")}, not one mark`,
      );
    const parts = conjuncts(claim.src);
    const last = parts[parts.length - 1];
    const witnessed =
      last.k === "quant" && last.q === "exists" && last.binders.length === 1;
    if (names.size > 0 && !witnessed)
      throw new CompileError(
        `${where}: outlines what the claim names, and it names no cell: its last conjunct is no exists of one binder`,
      );
  }
  const lost = hint?.lost;
  if (lost !== undefined) {
    const why = unboundDefect(lost);
    if (why !== null) throw new CompileError(`${game} hint lost: ${why}`);
  }
  return [
    ...(Object.keys(undo).length === 0
      ? []
      : [
          "/** The words the hint refuses with where a dead-end claim holds. */",
          `export const undo: Readonly<Partial<Record<DeadEndId, string>>> = ${moduleJson(undo)};`,
          "",
        ]),
    ...(lost === undefined
      ? []
      : [
          "/** The words the hint refuses with where the planner proves the board lost. */",
          `export const lost = ${JSON.stringify(lost)};`,
          "",
        ]),
  ];
}

/** The planner a description's hint runs, as the module writes it: the
 * planner's own fields and those of the grid, and the planned move's fields
 * that `say` reads, by the binder each gives, with the move's type. */
interface PlannerTold {
  readonly kind: PlannerName;
  /** The moves of the pick it plans, its buttons', where it plans one. */
  readonly buttons: readonly string[] | null;
  /** Whether it follows paths, so a step marks between them. */
  readonly waiting: boolean;
  /** The words of its facts that are the description's, by the fact. */
  readonly words: Readonly<Record<string, readonly string[]>>;
  readonly move: MoveBinders;
  readonly told: object;
  /** Fields of `told` that are functions of the grid, as their code. */
  readonly ofTheGrid: readonly string[];
  readonly binds: readonly { name: string; field: string; sort: Sort }[];
  readonly type: string;
}

/** `planner`, `rungs` and `say`, or nothing where the description has no
 * `hint:`. `stepVoice` is the specifier the module imports
 * `step-voice.ts` by. */
export function positionHintBlock(
  applied: PlanningApplied,
  moves: readonly MoveBinders[],
  steps: readonly Step[],
  env: Env,
  stepVoice: string,
): string[] {
  const { hint } = applied.json;
  if (hint === undefined) return [];
  const { say } = hint;
  const plan = plannerTold(applied, hint.planner, moves, env);
  const facts = plannerFacts(plan);
  const speaking = speakingOf(applied, plan, facts, steps, env);
  const lines = body(env, 1, (out) => {
    for (const [i, entry] of say.entries())
      sayEntry(speaking, plan.kind, { entry, i, last: i === say.length - 1 }, out);
  });
  const read = bound(
    plan.binds.map(({ field }) => field),
    bound(
      facts.map(([name]) => name),
      lines,
      "  ",
      "f",
      "f_",
    ),
    "  ",
  );
  const rungs = [...new Set(say.map((s) => JSON.stringify(s.step)))];
  const ringed = say.flatMap(
    ({ step }) => steps.find((s) => s.id === step)?.ring ?? [],
  );
  const squares =
    speaking.marked.squares === null
      ? []
      : [...new Set(ringed)].filter((sort) => sort !== speaking.marked.sort);
  return [
    ...undoBlock(applied),
    ...(squares.length === 0
      ? []
      : [
          "/** The sorts of a step's ring that are squares, and not tiles. */",
          `export const squareSorts = ${JSON.stringify(squares)} as const;`,
          "",
        ]),
    ...sayDeclarations({
      plan,
      facts,
      rungs,
      read,
      places: speaking.places,
      stepVoice,
    }),
  ];
}

/** Each planner as a description writes it, by the key that names its move. */
type Planners = {
  readonly [K in PlannerName]: Extract<PlannerJson, Readonly<Record<K, string>>>;
};

/** What a planner's entry in `PLANNERS` reads: the description, and the move
 * the planner names, with its binders and type as `plannerTold` gives them. */
interface Planning<K extends PlannerName> {
  readonly applied: PlanningApplied;
  readonly planner: Planners[K];
  readonly moves: readonly MoveBinders[];
  readonly env: Env;
  readonly move: MoveBinders;
  readonly binds: PlannerTold["binds"];
  readonly type: string;
}

/** What each planner checks of the description, and what it changes in what
 * the module tells the engine: the planner as it is written, with every
 * binder of its move. */
const PLANNERS: {
  readonly [K in PlannerName]: (c: Planning<K>) => Partial<PlannerTold>;
} = {
  toggles: ({ applied, planner, move, env }) => ({
    told: { ...planner, cell: toggledBy(applied, move, planner, env) },
  }),
  homing: ({ applied, planner, move }) => {
    checkHoming(applied, move, planner);
    return {};
  },
  journeys: ({ applied, binds }) => {
    const told = journeysMove(applied);
    return {
      told,
      binds: binds
        .filter(({ name }) => name === told.journeys.hold)
        .map((b) => ({ ...b, field: "hold" })),
      type: "{ readonly hold: number; readonly to: number }",
    };
  },
  follows: ({ applied, planner, type }) => ({
    told: { ...planner, head: followsHead(applied, planner.follows) },
    waiting: true,
    // A mark has none of them, and the facts say what both moves are of.
    binds: [],
    type: `${type} | { readonly wait: number; readonly on: number }`,
  }),
  slides: ({ applied, planner, binds }) => {
    const line = slidLine(applied, planner);
    // The player's slide has a way, which the compiled distance has not.
    return {
      binds: binds
        .filter(({ name }) => name === line)
        .map((b) => ({ ...b, field: "slide" })),
      type: "{ readonly slide: number; readonly by: number }",
    };
  },
  stages: ({ applied, planner, moves, move }) => {
    const back = plannedMove(moves, stagedBack(applied, planner));
    return { type: movesType([move.name, back.name]) };
  },
  clears: ({ applied, planner, moves, env }) => ({
    told: { ...planner, cell: clearedBy(applied, moves, planner, env) },
    // The claim a rival springs is one of the description's, or none.
    words: { springs: ["none", ...applied.deadEnds.map((c) => c.id)] },
  }),
  finishes: ({ applied, planner, moves, env }) => ({
    told: {
      ...planner,
      ...finishedJumps(applied, moves, planner, env, applied.deadEnds),
    },
  }),
  reaches: ({ applied, planner, moves }) => ({
    told: { ...planner, ...reachedTubes(applied, moves, planner) },
  }),
  mends: ({ applied, planner, moves, env }) => {
    if (env.defs.get(planner.astray)?.params.length !== 1)
      throw new CompileError(
        `hint planner: ${planner.astray} is no definition of one cell`,
      );
    return { told: { ...planner, ...reachedTubes(applied, moves, planner) } };
  },
  merges: ({ applied, planner, moves }) => ({
    told: { ...planner, ...mergedNumbers(applied, moves, planner) },
    // The claim the wrong square springs is one of the description's, or none.
    words: { springs: ["none", ...applied.deadEnds.map((c) => c.id)] },
  }),
  brings: ({ applied, planner, moves }) => ({
    told: { ...planner, ...broughtTo(applied, moves, planner) },
  }),
  tours: ({ applied, planner, moves }) => ({
    told: { ...planner, ...toured(applied, moves, planner) },
  }),
  pushes: ({ applied, planner, move }) => ({
    told: { ...planner, ...pushedBy(applied, move, planner) },
  }),
  folds: ({ applied, planner, moves, env }) => {
    const { told, goal } = folded(applied, moves, planner, env);
    return {
      told: { ...planner, ...told },
      buttons: told.moves,
      words: { sign: told.signs },
      ofTheGrid: [`goal: ${goal}`],
      type: movesType(told.moves),
    };
  },
  gathers: ({ applied, planner, moves }) => ({
    told: { ...planner, ...gathered(applied, moves, planner) },
  }),
  untangles: ({ applied, planner }) => {
    checkUntangles(applied, planner);
    return {};
  },
  // It plans the carry and the take-out, which binds the rope's two holes as
  // the carry binds its two.
  unhooks: ({ applied, planner, moves, move, binds }) => ({
    told: { ...planner, ...unhookedRopes(applied, moves, planner) },
    binds: binds.filter(({ name }) => name === planner.from || name === planner.to),
    type: movesType([move.name, planner.takes]),
  }),
  looks: ({ applied, planner, moves, env }) => {
    const { from, ...told } = planner;
    checkLooks(applied, moves, planner);
    return {
      told,
      ofTheGrid: [`from: ${ofGrid(bareOf(env), "hint planner from", from, "cell")}`],
    };
  },
};

/** The type of a move that is one of those named. */
const movesType = (names: readonly string[]): string =>
  `Extract<Move, { move: ${names.map((m) => JSON.stringify(m)).join(" | ")} }>`;

const planners = kindsByFirstKey<Planners>(
  PLANNERS,
  () => new CompileError("hint planner: no planner named"),
);

/** The planner the hint names, checked against the description, with what
 * the module tells the engine of it. */
function plannerTold(
  applied: PlanningApplied,
  planner: PlannerJson,
  moves: readonly MoveBinders[],
  env: Env,
): PlannerTold {
  return planners.read(planner, (kind, how) => {
    // Each planner is the key that names its move.
    const named: string = how[kind];
    // A pick plans the moves of its buttons, which bind its places alike.
    const pick = applied.json.play?.gestures[named] ?? null;
    const buttons = pick !== null && "pick" in pick ? Object.keys(pick.buttons) : null;
    const move = plannedMove(moves, buttons?.[0] ?? named);
    const binds = [...move.sorts].map(([name, sort]) => ({ name, field: name, sort }));
    const type = movesType([move.name]);
    return {
      kind,
      buttons: null,
      waiting: false,
      words: {},
      move,
      told: how,
      ofTheGrid: [],
      binds,
      type,
      ...PLANNERS[kind]({ applied, planner: how, moves, env, move, binds, type }),
    };
  });
}

/** What the planner says of each move, by name, with the words or sort of
 * each. */
const plannerFacts = ({ kind, words }: PlannerTold): [string, FactKind][] =>
  Object.entries(PLANNER_FACTS[kind]).map(([name, of]) => [name, words[name] ?? of]);

/** What `say`'s entries are compiled in: the planned move's binders and the
 * planner's facts in scope, the facts of words, and those of places. */
function speakingOf(
  applied: PlanningApplied,
  plan: PlannerTold,
  facts: readonly [string, FactKind][],
  steps: readonly Step[],
  env: Env,
): Speaking {
  const wordFacts = new Map(
    facts.flatMap(([name, of]) =>
      typeof of === "string" ? [] : [[name, of] as const],
    ),
  );
  const scope: Map<string, Val> = new Map(
    plan.binds.map(({ name, field, sort }) => [name, { code: `v_${field}`, sort }]),
  );
  const cell = elem("cell");
  const sorts = {
    number: NUM,
    flag: BOOL,
    cell,
    cells: { k: "set", of: cell },
    loses: { k: "set", of: cell },
  } as const;
  for (const [name, of] of facts) {
    if (scope.has(name))
      throw new CompileError(
        `hint planner: ${name} is both a binder of ${plan.move.name} and a fact`,
      );
    // Formulas have no words, and read no relation.
    if (typeof of === "string" && of !== "relation" && !isPlace(of))
      scope.set(name, { code: `f_${name}`, sort: sorts[of] });
  }
  const places = new Map(
    facts.flatMap(([name, of]) =>
      typeof of === "string" && isPlace(of) ? [[name, of] as const] : [],
    ),
  );
  return {
    game: applied.json.game,
    marked: markedOn(applied.json),
    waiting: plan.waiting,
    wordFacts,
    related: facts.some(([, of]) => of === "relation"),
    buttons: plan.buttons,
    places,
    steps,
    scope,
    env,
  };
}

/** The statements one entry of `say` compiles to: its step, said where its
 * part and its `when` hold. */
function sayEntry(
  s: Speaking,
  kind: PlannerName,
  at: { entry: SayJson; i: number; last: boolean },
  out: Out,
): void {
  const { entry, last } = at;
  const where = `hint say ${at.i} (${entry.step})`;
  const { part } = entry;
  const guarded = entry.when !== undefined || part !== undefined;
  if (last && guarded)
    throw new CompileError(
      `${where}: the last entry has no when or part, so every move has a step`,
    );
  if (!last && !guarded)
    throw new CompileError(
      `${where}: only the last entry has no when or part, or none after it is said`,
    );
  const parted = s.wordFacts.get("part");
  if (part !== undefined && !parted?.includes(part))
    throw new CompileError(
      `${where} part: ${part} is no part ${kind} gives (${(parted ?? []).join(", ") || "none"})`,
    );
  const step = s.steps.find((st) => st.id === entry.step);
  if (step === undefined) throw new CompileError(`${where}: no such step`);
  const said = () => spoken(entry, step, where, s, out);
  if (!guarded) {
    out.emit(said());
    return;
  }
  // The part is tested first, so a formula of another part's step is
  // never computed.
  if (part !== undefined) out.open(`if (f_part === ${JSON.stringify(part)}) {`);
  if (entry.when !== undefined) {
    const when = wordsRead(entry.when, where, s.wordFacts, s.scope);
    const holds = compileExpr(when, s.scope, s.env, out);
    expect(holds, "bool", `${where} when`);
    out.open(`if (${holds.code}) {`);
  }
  out.emit(said());
  if (entry.when !== undefined) out.close();
  if (part !== undefined) out.close();
}

/** The module's planner, its rungs, the facts' type, and `say` around the
 * statements `read`. */
function sayDeclarations(c: {
  plan: PlannerTold;
  facts: readonly [string, FactKind][];
  rungs: readonly string[];
  read: readonly string[];
  places: ReadonlyMap<string, string>;
  stepVoice: string;
}): string[] {
  const { plan, stepVoice } = c;
  const text = c.read.join("\n");
  return [
    "/** The planner the engine runs for the hint, and what it reads. */",
    plan.ofTheGrid.length === 0
      ? `export const planner = ${JSON.stringify(plan.told)} as const;`
      : `export const planner = { ...${JSON.stringify(plan.told)} as const, ${plan.ofTheGrid.join(", ")} };`,
    "",
    "/** The steps `say` gives, each a rung. */",
    `export const rungs = [${c.rungs.join(", ")}] as const;`,
    "",
    "/** What the planner says of each move. */",
    "export interface PlannerFacts {",
    ...c.facts.map(([name, of]) => `  readonly ${name}: ${typeOf(of)};`),
    "}",
    "",
    `import type { StepClause as SaidStep${"relation" in PLANNER_FACTS[plan.kind] ? ", Relation" : ""} } from "${stepVoice}";`,
    ...(c.places.size === 0
      ? []
      : [
          `import type { Crossing, Rational } from "${stepVoice.replace("hint/step-voice.ts", "points/points.ts")}";`,
        ]),
    "",
    "/** The step the planner's move `m` is said as, on the position before it. */",
    `export function say(${[
      ["p", "Position"],
      ["m", plan.type],
      ["f", "PlannerFacts"],
      ["sp", "GridSpace"],
      ["cl", "Dealt"],
    ]
      .map(([name, type]) => `${param(name, text)}: ${type}`)
      .join(", ")}): SaidStep<StepsById<number>, ${c.rungs.join(" | ")}, number> {`,
    ...c.read,
    "}",
    "",
  ];
}
