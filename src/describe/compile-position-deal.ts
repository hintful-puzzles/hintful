/**
 * What the engine deals a planning game's board from (`deal`,
 * `engine/position/deal.ts`): where each dealt relation's sets come from, and
 * the start, the finished board scrambled by a move (`scramble`) or shuffled
 * by a number of them (`shuffle`), from a tree of wires where it grows one
 * (`network`), a layer arranged at random (`arrange`), pieces carved
 * (`carve`), paths laid (`lay`), or pieces carved or scattered as the ruleset
 * says (`starts`).
 */

import { need } from "../engine/contract/need.ts";
import { bindingLoops, compileExpr } from "./compile-expr.ts";
import { bareOf, body, bound, ofGrid, param } from "./compile-position-code.ts";
import { journeysMove } from "./compile-position-hint.ts";
import {
  boundTo,
  CompileError,
  type Env,
  expect,
  type Out,
  type Scope,
  type Sort,
  show,
} from "./compile-sorts.ts";
import {
  assignedLayers,
  OPEN_DOMAIN,
  type PiecesStartJson,
  type PlanningApplied,
  piecesStarts,
  type RelationSourceJson,
} from "./description.ts";
import { type Expr, isName, isTree, parse, parseBinders, states } from "./expr.ts";
import {
  densityOf,
  everyCellFrom,
  isBit,
  type MoveBinders,
  networkOf,
  type Turning,
} from "./position/board.ts";
import { gestureOf } from "./position/gestures.ts";
import { freeValues, sizesWritten } from "./position/id-values.ts";
import { rollsOf } from "./position/ids.ts";
import { tiersOf } from "./position/sizes.ts";
import type { SettingOut } from "./settings/setting.ts";

const CELL: Sort = { k: "elem", e: "cell" };

/** The sources of relation `name` in order, and the ruleset setting that
 * chooses among them: one for each of its choices, under its name. */
function sourcesOf(
  name: string,
  how: NonNullable<NonNullable<PlanningApplied["json"]["deal"]>["relations"]>[string],
  settings: readonly SettingOut[],
): { by: string | null; sources: RelationSourceJson[] } {
  if (how === undefined) throw new CompileError(`deal relations ${name}: no source`);
  if (!("by" in how)) return { by: null, sources: [how] };
  const { by, from } = how;
  const s = settings.find((x) => x.id === by);
  if (s?.kind !== "choice" || s.gives !== "ruleset")
    throw new CompileError(`deal relations ${name}: ${by} gives no ruleset`);
  for (const choice of Object.keys(from))
    if (!s.choices.some((c) => c.name === choice))
      throw new CompileError(`deal relations ${name}: ${by} has no choice ${choice}`);
  return {
    by,
    sources: s.choices.map((c) => {
      if (!Object.hasOwn(from, c.name))
        throw new CompileError(`deal relations ${name}: no source for ${c.name}`);
      return from[c.name];
    }),
  };
}

type DealJson = NonNullable<PlanningApplied["json"]["deal"]>;

/** `start` of a scramble. Refused where a layer no move assigns is left
 * unmade. */
function scrambleBlock(
  applied: PlanningApplied,
  scramble: NonNullable<DealJson["scramble"]>,
  moves: readonly MoveBinders[],
): string[] {
  const [[move, odds]] = Object.entries(scramble);
  if (!moves.some((m) => m.name === move))
    throw new CompileError(`deal scramble: no move ${move}`);
  const assigned = assignedLayers(applied);
  for (const layer of Object.keys(applied.json.position))
    if (!assigned.has(layer))
      throw new CompileError(`deal scramble: ${layer}, which no move assigns`);
  return [
    "/** The start the engine deals: its move, played with these odds. */",
    `export const start = ${JSON.stringify({ move, odds })} as const;`,
    "",
  ];
}

/** `valueBounds`, the least and most value of each layer the ID writes as
 * free values, read before there is a position: or nothing where it writes
 * none. */
export function valueBoundsBlock({ json }: PlanningApplied, env: Env): string[] {
  const free = freeValues(json);
  if (free.length === 0) return [];
  const sized: Env = { ...bareOf(env), sizes: env.sizes };
  const lines = body(sized, 1, (out) => {
    const entries = free.map(({ layer, least, most }) => {
      const [a, b] = [least, most].map((e) => {
        const v = compileExpr(e, new Map(), sized, out);
        expect(v, "num", `position ${layer} domain`);
        return v.code;
      });
      return `${layer}: [${a}, ${b}]`;
    });
    out.emit(`return { ${entries.join(", ")} };`);
  });
  const text = lines.join("\n");
  return [
    "/** The least and most value of each layer the ID writes as free values. */",
    `export function valueBounds(${param("sp", text)}: GridSpace, ${param("cl", text)}: Dealt): Readonly<Record<string, readonly [number, number]>> {`,
    ...lines,
    "}",
    "",
  ];
}

/** `network`, or nothing where the description has none. Its `lit` is one of
 * the `views`, of a cell alone. */
export function networkBlock({ json }: PlanningApplied, env: Env): string[] {
  if (json.network === undefined) return [];
  const { source, lit } = json.network;
  if (!(json.views ?? []).includes(lit) || env.defs.get(lit)?.params.length !== 1)
    throw new CompileError(`network: lit by ${lit}, no view of a cell alone`);
  return [
    "/** The board's wires, as the engine deals, finds and draws them. */",
    "export const network = {",
    `  ...${JSON.stringify(networkOf(json))},`,
    `  source: ${ofGrid(bareOf(env), "network source", source, "cell")},`,
    `  lit: (p: Position, sp: GridSpace, cl: Dealt): readonly number[] => views(sp, cl, []).${lit}(p),`,
    "};",
    "",
  ];
}

/** `waveSource`, the cell a board of colors' win flash spreads from, or
 * nothing where its `draw` names none. */
export function waveSourceBlock({ json }: PlanningApplied, env: Env): string[] {
  const from = json.play?.draw?.flatMap((d) =>
    "colors" in d && d.from !== undefined ? [d.from] : [],
  )[0];
  if (from === undefined) return [];
  return [
    "/** The cell a board of colors' win flash spreads from. */",
    `export const waveSource = ${ofGrid(bareOf(env), "play draw from", from, "cell")};`,
    "",
  ];
}

/** The shuffle's `only`: for each move it names, whether a shuffle may make
 * it. */
function onlyLines(
  only: Readonly<Record<string, Expr>>,
  moves: readonly MoveBinders[],
  env: Env,
): string[] {
  // It is read before there is a position.
  const unplayed: Env = { ...env, position: new Map() };
  return Object.entries(only).flatMap(([name, src]) => {
    const at = `deal shuffle only ${name}`;
    const move = moves.find((m) => m.name === name);
    if (move === undefined)
      throw new CompileError(`deal shuffle only: no move ${name}`);
    const scope = new Map(
      [...move.sorts].map(([b, sort]) => [b, { code: `v_${b}`, sort }]),
    );
    const held = body(unplayed, 3, (out) => {
      const v = compileExpr(src, scope, unplayed, out);
      expect(v, "bool", at);
      out.emit(`return ${v.code};`);
    });
    return [
      `    if (m.move === ${JSON.stringify(name)}) {`,
      ...bound([...move.sorts.keys()], held, "      "),
      "    }",
    ];
  });
}

/** Refuse a `times` that is no number only the deal reads, one that may be 0
 * with no start for it, and one never 0 with one. */
function checkTimes(
  settings: readonly SettingOut[],
  times: string,
  { arranged, unset }: { readonly arranged: boolean; readonly unset: boolean },
): void {
  const where = "deal shuffle";
  const s = settings.find((x) => x.id === times);
  if (
    s?.kind !== "number" ||
    s.gives !== undefined ||
    s.none !== undefined ||
    s.decimal === true
  )
    throw new CompileError(`${where}: ${times} is no number only the deal reads`);
  if (unset && arranged)
    throw new CompileError(
      `${where}: ${times} unset is moves, and a start is arranged`,
    );
  if (s.min === 0 && !arranged && !unset)
    throw new CompileError(`${where}: ${times} may be 0, and no start is arranged`);
  if (s.min > 0 && arranged)
    throw new CompileError(`${where}: ${times} is never 0, and a start is arranged`);
  if (s.min > 0 && unset)
    throw new CompileError(`${where}: ${times} is never 0, and unset`);
}

/** `start` of a shuffle. Refused unless every move is legal, and does the
 * same, on every position, the layers are the pieces they move and how far
 * each is turned, `times` is
 * a number only the deal reads, and one that may be 0 has a start for it, or
 * a number of moves. `bare` reads the grid's geometry alone. */
function shuffleBlock(
  applied: PlanningApplied,
  { shuffle, arrange, network }: DealJson,
  moves: readonly MoveBinders[],
  settings: readonly SettingOut[],
  turning: Turning | null,
  { env, bare }: { readonly env: Env; readonly bare: Env },
): string[] {
  const { json } = applied;
  const { times, unset, only = {} } = need(shuffle, "deal shuffle");
  const where = "deal shuffle";
  if (json.freedom.kind !== "permute")
    throw new CompileError(`${where}: the game's freedom is not permute`);
  const layers = Object.keys(json.position);
  const pieces = turning?.pieces ?? layers[0];
  const own = turning === null ? [pieces] : [pieces, turning.layer];
  const assigned = assignedLayers(applied);
  if (layers.length !== own.length || own.some((l) => !assigned.has(l)))
    throw new CompileError(`${where}: the moves move no one layer of pieces`);
  if (turning !== null && network !== undefined)
    throw new CompileError(`${where}: a tree, and its pieces turn`);
  checkTimes(settings, times, {
    arranged: arrange !== undefined,
    unset: unset !== undefined,
  });
  /** The tree the engine grows, whose wires the moves are to move. */
  const grown = (): string => {
    if (network === undefined) return "null";
    if (networkOf(json).wires !== pieces)
      throw new CompileError(`deal network: ${pieces}, not the network's wires`);
    const { barriers } = network;
    const share = settings.find((x) => x.id === barriers);
    if (share?.kind !== "number" || share.decimal !== true || share.max !== 1)
      throw new CompileError(`deal network: ${barriers} is no decimal from 0 to 1`);
    return `{ ...network, barriers: ${JSON.stringify(barriers)} }`;
  };
  const lines = onlyLines(only, moves, env);
  const text = lines.join("\n");
  return [
    ...(arrange === undefined ? [] : arrangeBlock(applied, arrange, env, "arranged")),
    "/** The start the engine deals: as many random moves from the finished",
    " * board as a setting says. */",
    "export const start = {",
    `  times: ${JSON.stringify(times)},`,
    `  pieces: ${JSON.stringify(pieces)},`,
    `  turned: ${turning === null ? "null" : JSON.stringify({ layer: turning.layer, ways: turning.ways })},`,
    `  only: (${param("m", text)}: Move, ${param("sp", text)}: GridSpace, ${param("cl", text)}: Dealt): boolean => {`,
    ...lines,
    "    return true;",
    "  },",
    `  unshuffled: ${arrange === undefined ? "null" : "arranged"},`,
    `  unset: ${unset === undefined ? "null" : ofGrid({ ...bare, sizes: env.sizes }, `${where} unset`, unset, "num")},`,
    `  tree: ${grown()},`,
    "};",
    "",
  ];
}

/** An arrangement, as the constant `as`. Refused where another layer is left
 * unmade, or its claim is not one every board has. */
function arrangeBlock(
  applied: PlanningApplied,
  { layer, mend, swap }: NonNullable<DealJson["arrange"]>,
  env: Env,
  as = "start",
): string[] {
  const { json, deadEnds } = applied;
  const from = everyCellFrom("deal arrange:", layer, json);
  for (const other of Object.keys(json.position))
    if (other !== layer)
      throw new CompileError(`deal arrange: ${other}, which nothing makes`);
  if (!deadEnds.some(({ id, on }) => id === mend && on === null))
    throw new CompileError(`deal arrange: no claim ${mend} of every board`);
  const where = "deal arrange swap";
  const lines = body(env, 2, (out) => {
    out.emit("const out: number[] = [];");
    bindingLoops(parseBinders("c in cells"), new Map(), env, out, (scope) => {
      const holds = compileExpr(swap, scope, env, out);
      expect(holds, "bool", where);
      out.emit(`if (${holds.code}) out.push(${boundTo(scope, "c").code});`);
    });
    out.emit("return out;");
  });
  const text = lines.join("\n");
  return [
    "/** The start the engine deals: its layer in a random order, where it is",
    " * broken mended by exchanging two of the cells it swaps. */",
    `${as === "start" ? "export " : ""}const ${as} = {`,
    `  arrange: ${JSON.stringify(layer)},`,
    `  from: ${from},`,
    `  broken: (p: Position, sp: GridSpace, cl: Dealt): boolean => claims(sp, cl, []).${mend}(p),`,
    `  swaps: (${param("p", text)}: Position, ${param("sp", text)}: GridSpace, ${param("cl", text)}: Dealt): number[] => {`,
    ...lines,
    "  },",
    "};",
    "",
  ];
}

/** Refuses a sprinkle whose two layers are not two of the position's, the
 * second set once, or which leaves a layer over cells unmade. */
function checkSprinkleLayers(
  json: PlanningApplied["json"],
  layer: string,
  once: NonNullable<DealJson["sprinkle"]>["once"],
  faces: readonly string[],
): void {
  const where = "deal sprinkle";
  for (const name of [layer, once.layer])
    if (!Object.hasOwn(json.position, name))
      throw new CompileError(`${where}: no layer ${name}`);
  if (layer === once.layer) throw new CompileError(`${where}: one layer twice`);
  for (const other of Object.keys(json.position))
    if (other !== layer && other !== once.layer && !faces.includes(other))
      throw new CompileError(`${where}: ${other}, which nothing makes`);
  if (!states(json.position[once.layer].once ?? null, "1"))
    throw new CompileError(`${where}: ${once.layer} is not 1 once`);
}

type Sprinkle = NonNullable<DealJson["sprinkle"]>;

/** Refused where a layer beside the two a sprinkled start makes is left
 * unmade, or a view it reads is none of a cell; where a fill comes without its
 * keep, or the other way; or where it is spread over classes off a solid's
 * tiling, or without the words of its room. */
function checkSprinkle(
  json: PlanningApplied["json"],
  { layer, once, fill, keep, spread, room }: Sprinkle,
  faces: readonly string[],
): void {
  const where = "deal sprinkle";
  checkSprinkleLayers(json, layer, once, faces);
  if ((fill === undefined) !== (keep === undefined))
    throw new CompileError(`${where}: a fill and its keep, each with the other`);
  for (const name of [once.on, ...(fill === undefined ? [] : [fill.where])])
    if ((json.views ?? []).includes(name) === false)
      throw new CompileError(`${where}: ${name} is no view`);
  if (spread !== undefined && json.space.tiles === undefined)
    throw new CompileError(`${where}: spread over ${spread}, and no solid's tiling`);
  if (spread !== undefined && room === undefined)
    throw new CompileError(
      `${where}: spread over ${spread}, and no words for its room`,
    );
}

/** The start's `fill`: a value put on cells the rest of the board allows. */
function sprinkledFill(
  fill: NonNullable<Sprinkle["fill"]>,
  keep: NonNullable<Sprinkle["keep"]>,
  {
    own,
    fillLines,
    where,
  }: {
    readonly own: string;
    readonly fillLines: readonly string[];
    readonly where: string;
  },
): string[] {
  return [
    "  fill: {",
    `    value: ${fill.value},`,
    `    count: ${own}: number => {`,
    ...fillLines,
    "    },",
    `    where: ${where},`,
    `    near: ${keep.near},`,
    `    patience: ${keep.patience},`,
    "  },",
  ];
}

/** A sprinkled start, checked by {@link checkSprinkle}. */
function sprinkleBlock(
  applied: PlanningApplied,
  sprinkle: Sprinkle,
  env: Env,
): string[] {
  const { layer, counts, once, fill, keep, spread, room } = sprinkle;
  const { json } = applied;
  const faces = Object.keys(json.position).filter(
    (name) => json.position[name].over === "faces",
  );
  checkSprinkle(json, sprinkle, faces);
  const where = "deal sprinkle";
  const sized: Env = { ...bareOf(env), sizes: env.sizes };
  const num = (at: string, src: Expr, out: Out): string => {
    const v = compileExpr(src, new Map(), sized, out);
    expect(v, "num", at);
    return v.code;
  };
  const countLines = body(sized, 2, (out) => {
    const each = Object.entries(counts).map(
      ([value, src]) => `[${value}, ${num(`${where} counts ${value}`, src, out)}]`,
    );
    out.emit(`return [${each.join(", ")}];`);
  });
  const fillLines =
    fill === undefined
      ? []
      : body(sized, 3, (out) => {
          out.emit(`return ${num(`${where} fill count`, fill.count, out)};`);
        });
  const faceCount = json.space.faces === undefined ? null : parse(json.space.faces);
  const faceLines = body(sized, 2, (out) => {
    const n = faceCount === null ? "0" : num(`${where} faces`, faceCount, out);
    out.emit(
      `return { ${faces.map((name) => `${name}: new Int32Array(${n})`).join(", ")} };`,
    );
  });
  const at = [...countLines, ...fillLines].join("\n");
  const own = `(${param("sp", at)}: GridSpace, ${param("cl", at)}: Dealt)`;
  const view = (name: string): string =>
    `(p: Position, sp: GridSpace, cl: Dealt): readonly number[] => views(sp, cl, []).${name}(p)`;
  return [
    "/** The start the engine deals: counts of each value of a layer shuffled",
    " * over the board, the token on one cell, and a value on cells the rest",
    " * of the board allows. */",
    "export const start = {",
    `  sprinkle: ${JSON.stringify(layer)},`,
    `  counts: ${own}: readonly (readonly [number, number])[] => {`,
    ...countLines,
    "  },",
    `  spread: ${spread !== undefined},`,
    // A layer over the faces starts at 0 on every face.
    `  faces: (${param("cl", faceLines.join("\n"))}: Dealt): Readonly<Record<string, Int32Array>> => {`,
    ...faceLines,
    "  },",
    "  once: {",
    `    layer: ${JSON.stringify(once.layer)},`,
    `    on: ${view(once.on)},`,
    "  },",
    ...(fill === undefined || keep === undefined
      ? ["  fill: null,"]
      : sprinkledFill(fill, keep, { own, fillLines, where: view(fill.where) })),
    `  room: ${room === undefined ? "null" : JSON.stringify(room)},`,
    "};",
    "",
  ];
}

/** A start of pieces as the engine holds it, `harder` the value of the
 * ruleset a scattered one names. Refused where another layer is left unmade,
 * or the limit is no number that only the deal reads. `cells` compiles a set
 * of cells of the bare grid. */
function piecesStart(
  applied: PlanningApplied,
  json: PiecesStartJson,
  settings: readonly SettingOut[],
  cells: (where: string, src: Expr) => string,
  rulesetValue: (name: string) => number,
): string {
  const how = journeysMove(applied);
  const { pieces } = how.journeys;
  const { position } = applied.json;
  const kind = "carve" in json ? "carve" : "scatter";
  const { main, layers, limit } = "carve" in json ? json.carve : json.scatter;
  const where = `deal ${kind}`;
  if (limit !== undefined) {
    const s = settings.find((x) => x.id === limit);
    if (s?.kind !== "number" || s.gives !== undefined)
      throw new CompileError(
        `${where}: the limit ${limit} is no number only the deal reads`,
      );
  }
  for (const name of Object.keys(layers))
    if (name === pieces || !Object.hasOwn(position, name) || !isBit(position[name]))
      throw new CompileError(
        `${where}: ${name} is no layer of 0 or 1 a cell beside the pieces`,
      );
  for (const name of Object.keys(position))
    if (name !== pieces && !Object.hasOwn(layers, name))
      throw new CompileError(`${where}: ${name}, which nothing makes`);
  const made = Object.entries(layers).map(
    ([name, src]) => `${name}: ${cells(`${where} ${name}`, src)}`,
  );
  const set = (name: string, src: Expr) =>
    `  ${name}: ${cells(`${where} ${name}`, src)},`;
  const own = (): string[] => {
    if ("carve" in json) return [set("singles", json.carve.singles)];
    const { open, crossed, shapes, fill, least, harder } = json.scatter;
    for (const shape of shapes) {
      const rows = shape.split("/");
      if (rows.some((row) => row.length !== rows[0].length))
        throw new CompileError(`${where}: the rows of ${shape} differ in length`);
    }
    return [
      set("open", open),
      set("crossed", crossed),
      `  shapes: ${JSON.stringify(shapes)},`,
      `  fill: ${fill},`,
      `  least: ${least},`,
      `  harder: ${rulesetValue(harder)},`,
    ];
  };
  return [
    "{",
    `  ${kind}: ${JSON.stringify(how)},`,
    `  limit: ${JSON.stringify(limit ?? null)},`,
    set("main", main),
    ...own(),
    `  layers: { ${made.join(", ")} },`,
    "}",
  ].join("\n");
}

/** `start` of pieces: the one a deal states, or one for each ruleset, in
 * their order. Refused where a ruleset has none, or `by` gives no size. */
function piecesBlock(
  applied: PlanningApplied,
  deal: DealJson,
  settings: readonly SettingOut[],
  cells: (where: string, src: Expr) => string,
): string[] {
  const { starts } = deal;
  if (starts === undefined)
    return piecesStarts(deal).flatMap((json) => {
      const none = () => {
        throw new CompileError("deal: a scattered start is of a ruleset");
      };
      const start = piecesStart(applied, json, settings, cells, none);
      return [
        "/** The start the engine deals: its pieces made for its planner. */",
        `export const start = ${start};`,
        "",
      ];
    });
  const { by, from } = starts;
  const s = settings.find((x) => x.id === by);
  if (s?.kind !== "choice" || s.gives !== "size")
    throw new CompileError(`deal starts: ${by} is no choice that gives a size`);
  const names = s.choices.map((c) => c.name);
  for (const name of Object.keys(from))
    if (!names.includes(name))
      throw new CompileError(`deal starts: ${by} has no choice ${name}`);
  const each = names.map((name) => {
    if (!Object.hasOwn(from, name))
      throw new CompileError(`deal starts: none for ${name}`);
    const sizeOf = (other: string): number => {
      if (other === name || !names.includes(other))
        throw new CompileError(`deal scatter: ${other} is no other choice of ${by}`);
      return s.from + names.indexOf(other);
    };
    return piecesStart(applied, from[name], settings, cells, sizeOf);
  });
  return [
    "/** The start the engine deals under each ruleset, its pieces made for its",
    " * planner. */",
    "export const start = {",
    `  by: ${JSON.stringify(by)},`,
    `  from: ${s.from},`,
    `  starts: [${each.join(", ")}],`,
    "};",
    "",
  ];
}

/** `start` of paths laid, each out of the way of those that block it
 * (`play.waits.blocks`). Refused where the player marks no paths, a press
 * does not take a path off by its head, or a layer beside the paths is not
 * blank. */
function layBlock(
  applied: PlanningApplied,
  { longest }: NonNullable<DealJson["lay"]>,
  moves: readonly MoveBinders[],
): string[] {
  const { id, play, position } = applied.json;
  const [segment] = (id ?? []).flatMap((s) => ("paths" in s ? [s] : []));
  if (segment === undefined) throw new CompileError("deal lay: the id has no paths");
  const gesture = gestureOf(play?.gestures ?? {}, applied.json, moves);
  if (!("along" in gesture))
    throw new CompileError("deal lay: no press gives a move its path's head");
  const { paths, way, head } = segment;
  if (play?.waits === undefined)
    throw new CompileError(
      "deal lay: the player marks no paths (play.waits), whose blocks is the way out",
    );
  const blank = (id ?? []).flatMap((s) => ("blank" in s ? [s.blank] : []));
  for (const layer of Object.keys(position))
    if (![paths, way, head, ...blank].includes(layer))
      throw new CompileError(`deal lay: ${layer}, which nothing makes`);
  const start = { lay: { paths, way, head }, longest, leaves: gesture.move, blank };
  return [
    "/** The start the engine deals: paths laid so that each can leave. */",
    `export const start = { ...${JSON.stringify(start)}, out: blockers };`,
    "",
  ];
}

/** `start` dealt at random. Refused unless the ID writes `layer` as free
 * values. */
function randomBlock(applied: PlanningApplied, layer: string): string[] {
  const { json } = applied;
  if (!freeValues(json).some((f) => f.layer === layer))
    throw new CompileError(`deal random: ${layer}, no free values the id writes`);
  const zero = Object.entries(json.position)
    .filter(([name]) => name !== layer)
    .map(([name, l]) => ({ layer: name, board: l.over === "board" }));
  return [
    "/** The start the engine deals: values at random. */",
    `export const start = ${JSON.stringify({ random: layer, zero })} as const;`,
    "",
  ];
}

/**
 * `start` of cards dealt from decks onto a list board, and the size it aims
 * at. Refused unless the ID writes `layer` as free values that hold every
 * card and every other layer blank; one deck, the rest, names no count and
 * each other a number setting, so every board the settings allow is filled;
 * and an aim's size is one the ID writes, its range within the size's, its
 * counts one a tier, and the hint's planner `folds`, which measures them.
 */
function cardsBlock(
  applied: PlanningApplied,
  { layer, decks }: NonNullable<DealJson["cards"]>,
  settings: readonly SettingOut[],
): string[] {
  const { json } = applied;
  const where = "deal cards";
  const { cells } = json.space;
  if (cells === undefined) throw new CompileError(`${where}: and no list board`);
  const length = json.sizes[cells];
  const free = freeValues(json).find((f) => f.layer === layer);
  if (free === undefined || length === undefined)
    throw new CompileError(`${where}: ${layer}, no free values the id writes`);
  const blank = (json.id ?? []).flatMap((s) => ("blank" in s ? [s.blank] : []));
  const zero = Object.entries(json.position)
    .filter(([name]) => name !== layer)
    .map(([name, l]) => {
      if (!blank.includes(name))
        throw new CompileError(`${where}: ${name}, which the id does not leave blank`);
      return { layer: name, open: isName(l.domain, OPEN_DOMAIN) };
    });
  const [least, most] = [free.least, free.most].map((e) =>
    e.k === "num" ? e.v : null,
  );
  const rest = decks.filter((d) => d.count === undefined);
  if (rest.length !== 1)
    throw new CompileError(`${where}: one deck, the rest, names no count`);
  let counted = { least: 0, most: 0 };
  const out = decks.map(({ values, copies = 1, count }) => {
    for (const v of values)
      if ((least !== null && v < least) || (most !== null && v > most))
        throw new CompileError(`${where}: ${v}, which ${layer} does not hold`);
    const pile = values.length * copies;
    if (count !== undefined) {
      const s = settings.find((x) => x.id === count);
      if (s?.kind !== "number" || s.max === undefined || s.none !== undefined)
        throw new CompileError(
          `${where}: count ${count}, no number setting with a most`,
        );
      if (s.max > pile)
        throw new CompileError(
          `${where}: ${count} may be ${s.max}, past a deck of ${pile}`,
        );
      counted = { least: counted.least + s.min, most: counted.most + s.max };
    }
    return { values, copies, count: count ?? null };
  });
  const [restPile] = rest.map((d) => d.values.length * (d.copies ?? 1));
  const longest = length.max ?? Number.POSITIVE_INFINITY;
  if (counted.most > length.min || (restPile ?? 0) < longest - counted.least)
    throw new CompileError(
      `${where}: decks that do not fill every board from ${length.min} to ${longest} places`,
    );
  return [
    "/** The start the engine deals: cards from decks onto the list. */",
    `export const start = ${JSON.stringify({ cards: layer, open: isName(json.position[layer].domain, OPEN_DOMAIN), decks: out, zero, aim: aimOf(applied) })} as const;`,
    "",
  ];
}

/** The size `deal.aim` deals, or `null` where it aims at none. */
function aimOf({ json }: PlanningApplied) {
  const aim = json.deal?.aim;
  if (aim === undefined) return null;
  const where = "deal aim";
  const { size, within, fewest } = aim;
  const range = json.sizes[size];
  if (!sizesWritten(json.id).includes(size) || range === undefined)
    throw new CompileError(`${where}: ${size}, no size the id writes`);
  const [least, most] = within;
  if (least > most || least < range.min || most > (range.max ?? most))
    throw new CompileError(
      `${where}: within ${least} to ${most}, outside ${size}'s range`,
    );
  if (fewest.length !== tiersOf(json)?.names.length)
    throw new CompileError(`${where}: fewest, one count a tier`);
  if (json.hint === undefined || !("folds" in json.hint.planner))
    throw new CompileError(`${where}: measured by folds, and the hint plans by none`);
  return { size, within: [least, most], fewest };
}

/** `start` built backward. Refused unless the ID writes `layer` as free
 * values whose least is 1, the colors, and the layer is the one the deal
 * fills and every other is of the board. */
function backwardBlock(applied: PlanningApplied, layer: string): string[] {
  const { json } = applied;
  const free = freeValues(json).find((f) => f.layer === layer);
  if (free === undefined)
    throw new CompileError(`deal backward: ${layer}, no free values the id writes`);
  if (free.least.k !== "num" || free.least.v !== 1)
    throw new CompileError(`deal backward: ${layer}, whose values do not start at 1`);
  const zero = Object.entries(json.position)
    .filter(([name]) => name !== layer)
    .map(([name, l]) => ({ layer: name, board: l.over === "board" }));
  return [
    "/** The start the engine deals: a board built backward from the empty one. */",
    `export const start = ${JSON.stringify({ backward: layer, zero })} as const;`,
    "",
  ];
}

/** `start` unplayed. Refused unless the hint's planner pushes by `move`, its
 * ground has a wall value and floor is 0, and every layer it does not read is
 * carried. */
function unplayBlock(
  applied: PlanningApplied,
  { move, budget }: NonNullable<DealJson["unplay"]>,
): string[] {
  const { json } = applied;
  const where = "deal unplay";
  const planner = json.hint?.planner;
  if (planner === undefined || !("pushes" in planner) || planner.pushes !== move)
    throw new CompileError(
      `${where}: ${move}, which the hint's planner pushes by none`,
    );
  const { ground } = planner;
  if (ground.walls.length === 0) throw new CompileError(`${where}: no wall`);
  if ([...ground.walls, ...ground.fills, ...ground.sinks].includes(0))
    throw new CompileError(`${where}: ${ground.layer} 0 is no floor`);
  const token = (json.play?.draw ?? []).find((d) => "mover" in d);
  const read = [ground.layer, planner.goals, planner.pieces, token?.mover];
  const zero = Object.entries(json.position)
    .filter(([name]) => !read.includes(name))
    .map(([name, layer]) => {
      if (layer.carried !== true)
        throw new CompileError(`${where}: ${name}, which nothing makes`);
      return name;
    });
  return [
    "/** The start the engine deals: its planner's pushes played backward. */",
    `export const start = ${JSON.stringify({ unplay: move, budget, zero })} as const;`,
    "",
  ];
}

/** `start` of balls shuffled into tubes. Refused unless `layer` is the
 * position's only layer, the ID writes it as tubes, and its values start at 0
 * (an empty slot) and go up by color from 1. */
function tubesBlock(applied: PlanningApplied, layer: string): string[] {
  const { position, id } = applied.json;
  const where = "deal tubes";
  if (Object.keys(position).join() !== layer)
    throw new CompileError(`${where}: ${layer} is not the position's only layer`);
  if (!(id ?? []).some((s) => "tubes" in s && s.tubes === layer))
    throw new CompileError(`${where}: ${layer}, no tubes the id writes`);
  if (!freeValues(applied.json).some((f) => f.layer === layer))
    throw new CompileError(`${where}: ${layer}, no free values the id writes`);
  return [
    "/** The start the engine deals: balls shuffled into tubes. */",
    `export const start = ${JSON.stringify({ tubes: layer })} as const;`,
    "",
  ];
}

/** `start` of movers among walls. Refused unless the board draws movers whose
 * layers are all the position's, and `slides` is a number only the deal reads. */
function moversBlock(
  applied: PlanningApplied,
  { slides, corner, walk }: NonNullable<DealJson["movers"]>,
  settings: readonly SettingOut[],
): string[] {
  const { position, play } = applied.json;
  const where = "deal movers";
  const [drawn] = (play?.draw ?? []).flatMap((d) => ("movers" in d ? [d] : []));
  if (drawn === undefined) throw new CompileError(`${where}: and the board draws none`);
  const { movers, walls, goal } = drawn;
  for (const name of Object.keys(position))
    if (![movers, walls, goal].includes(name))
      throw new CompileError(`${where}: ${name}, which nothing makes`);
  const s = settings.find((x) => x.id === slides);
  if (s?.kind !== "number" || s.gives !== undefined)
    throw new CompileError(`${where}: ${slides} is no number only the deal reads`);
  const start = { movers, walls, goal, slides, corner, walk };
  return [
    "/** The start the engine deals: movers among walls, and a goal the marked one",
    " * takes so many slides to. */",
    `export const start = ${JSON.stringify(start)} as const;`,
    "",
  ];
}

/** `start` of hooked ropes, tangled by random moves. Refused unless the ID
 * writes `layer` as the pegs of its `ropes`, whose layers are all the
 * position's, and ends are fixed by a choice of the deal's, a share a choice,
 * just where the segment has a layer of them. */
function ropesBlock(
  applied: PlanningApplied,
  { layer, fixes }: NonNullable<DealJson["ropes"]>,
  settings: readonly SettingOut[],
): string[] {
  const { position, id } = applied.json;
  const where = "deal ropes";
  const [segment] = (id ?? []).flatMap((s) =>
    "ropes" in s && s.ropes === layer ? [s] : [],
  );
  if (segment === undefined)
    throw new CompileError(`${where}: ${layer}, no ropes the id writes`);
  const { ropes: _, ...layers } = segment;
  if (
    Object.keys(position).sort().join() !==
    [layer, ...Object.values(layers)].sort().join()
  )
    throw new CompileError(
      `${where}: ${layer} and its tangle are not the position's layers`,
    );
  if ((segment.fixed === undefined) !== (fixes === undefined))
    throw new CompileError(
      `${where}: fixes says how many ropes have an end in the segment's fixed, and one is without the other`,
    );
  if (fixes !== undefined) {
    const by = settings.find((s) => s.id === fixes.by);
    if (by?.kind !== "choice" || by.gives !== undefined)
      throw new CompileError(`${where}: fixes by ${fixes.by}, no choice of the deal's`);
    if (by.choices.length !== fixes.shares.length)
      throw new CompileError(`${where}: fixes is not one share a choice`);
  }
  const start = { ropes: layer, ...layers, ...(fixes === undefined ? {} : { fixes }) };
  return [
    "/** The start the engine deals: ropes tangled a move at a time. */",
    `export const start = ${JSON.stringify(start)} as const;`,
    "",
  ];
}

/** `start` of a board of pieces that jump, a shape or jumps undone for each
 * choice of a ruleset. Refused unless the ID writes `layer` as its only layer,
 * each choice has a board, a value is outside the layer's domain, and a
 * reversed move carries a piece from a cell over a cell to a cell. `cells`
 * compiles a set of cells of the bare grid. */
function shapesBlock(
  applied: PlanningApplied,
  json: NonNullable<DealJson["shapes"]>,
  moves: readonly MoveBinders[],
  settings: readonly SettingOut[],
  cells: (where: string, src: Expr) => string,
): string[] {
  const where = "deal shapes";
  const { by, layer, piece, hole, off, from } = json;
  const s = settings.find((x) => x.id === by);
  if (s?.kind !== "choice" || s.gives !== "ruleset")
    throw new CompileError(`${where}: ${by} gives no ruleset`);
  const names = s.choices.map((c) => c.name);
  for (const name of Object.keys(from))
    if (!names.includes(name))
      throw new CompileError(`${where}: ${by} has no choice ${name}`);
  const { position } = applied.json;
  if (Object.keys(position).join() !== layer)
    throw new CompileError(`${where}: ${layer} is not the position's only layer`);
  if (!freeValues(applied.json).some((f) => f.layer === layer))
    throw new CompileError(`${where}: ${layer}, no free values the id writes`);
  if (new Set([piece, hole, off]).size !== 3)
    throw new CompileError(`${where}: a piece, a hole and no square are three values`);
  const each = names.map((name) => {
    const board = from[name];
    if (board === undefined) throw new CompileError(`${where}: none for ${name}`);
    if ("squares" in board)
      return `{ squares: ${cells(`${where} ${name} squares`, board.squares)}, holes: [${board.holes
        .map((h, i) => cells(`${where} ${name} holes ${i}`, h))
        .join(", ")}] }`;
    const move = moves.find((m) => m.name === board.reverse);
    const carry = applied.json.play?.gestures?.[board.reverse];
    if (move === undefined || carry === undefined || !("carry" in carry))
      throw new CompileError(`${where}: ${board.reverse} is no move a press carries`);
    if (move.binders.length !== 3)
      throw new CompileError(
        `${where}: ${board.reverse} binds a source, a cell over and a target, and no more`,
      );
    return `{ seed: ${cells(`${where} ${name} seed`, board.seed)}, spans: ${board.spans === true} }`;
  });
  return [
    "/** The start the engine deals under each ruleset, in their order. */",
    "export const start = {",
    `  shaped: ${JSON.stringify(layer)},`,
    `  by: ${JSON.stringify(by)},`,
    `  piece: ${piece},`,
    `  hole: ${hole},`,
    `  off: ${off},`,
    `  boards: [${each.join(", ")}],`,
    "};",
    "",
  ];
}

/** `start` of a planar graph. Refused unless the board is a list of points,
 * the ID writes the graph's relation as `joins` and lays every layer on a
 * circle, and the board draws points, whose square the graph is scattered on. */
function graphBlock(
  { json }: PlanningApplied,
  { relation, degree }: NonNullable<DealJson["graph"]>,
): string[] {
  const where = "deal graph";
  if (json.space.cells === undefined)
    throw new CompileError(`${where}: and no list board`);
  const id = json.id ?? [];
  if (!id.some((s) => "joins" in s && s.joins === relation))
    throw new CompileError(`${where}: ${relation}, no joins the id writes`);
  const laid = id.flatMap((s) => ("circle" in s ? s.circle : []));
  for (const layer of Object.keys(json.position))
    if (!laid.includes(layer))
      throw new CompileError(`${where}: ${layer}, which the id lays on no circle`);
  const start = { graph: relation, degree, density: densityOf(json) };
  return [
    "/** The start the engine deals: a planar graph, laid round a circle. */",
    `export const start = ${JSON.stringify(start)};`,
    "",
  ];
}

/** `start` of a pile of sticks. Refused unless the board draws sticks, whose
 * square the pile is laid on, the ID writes their ends, and every other layer
 * is blank. */
function pileBlock(
  { json }: PlanningApplied,
  { length }: NonNullable<DealJson["pile"]>,
): string[] {
  const where = "deal pile";
  const [drawn] = (json.play?.draw ?? []).flatMap((d) => ("sticks" in d ? [d] : []));
  if (drawn === undefined) throw new CompileError(`${where}: and no sticks drawn`);
  const id = json.id ?? [];
  const blank = id.flatMap((s) => ("blank" in s ? [s.blank] : []));
  for (const layer of Object.keys(json.position))
    if (!drawn.sticks.includes(layer) && !blank.includes(layer))
      throw new CompileError(
        `${where}: ${layer}, which is no stick's end, and not blank`,
      );
  if (length[0] < 1 || length[0] > length[1])
    throw new CompileError(`${where}: length ${length.join(" to ")}, no span of tiles`);
  // A pile whose order shows at its dots is laid as ropes tied by them.
  const dots = id.some(
    (s) =>
      "sticks" in s && s.dots !== undefined && s.sticks.join() === drawn.sticks.join(),
  );
  if (dots && drawn.sticks.length < 6)
    throw new CompileError(
      `${where}: dots, and no point for a dot to lie on between a stick's ends`,
    );
  const start = {
    pile: drawn.sticks,
    density: drawn.density,
    length,
    ...(dots ? { dots } : {}),
  };
  return [
    "/** The start the engine deals: sticks in a pile, in a random order. */",
    `export const start = ${JSON.stringify(start)} as const;`,
    "",
  ];
}

/** `start` of a board split from one number. Refused unless `layer` is the
 * position's only one, the ID writes it as free values, and the hint's planner
 * `merges` its numbers, which finds the ways to finish a board; and unless
 * there are tiers just where `ahead` parts them. */
function splitBlock(
  { json }: PlanningApplied,
  { layer, most, ahead, deep }: NonNullable<DealJson["split"]>,
): string[] {
  const where = "deal split";
  if (Object.keys(json.position).join() !== layer)
    throw new CompileError(`${where}: ${layer} is not the position's only layer`);
  if (!freeValues(json).some((f) => f.layer === layer))
    throw new CompileError(`${where}: ${layer}, no free values the id writes`);
  if (json.hint === undefined || !("merges" in json.hint.planner))
    throw new CompileError(
      `${where}: kept where merges finds one way, and the hint plans by none`,
    );
  if (ahead.length > 0 && tiersOf(json) === null)
    throw new CompileError(`${where}: ahead, and no tiers it parts`);
  return [
    "/** The start the engine deals: one number split until the board is full. */",
    `export const start = ${JSON.stringify({ split: layer, most, ahead, deep })} as const;`,
    "",
  ];
}

/** `start` that reads nothing of the description but its own fields and the
 * board's layers: unplayed, built backward, in tubes, split, of ropes or of movers; `null`
 * where `deal` states none of them. */
function ownStartBlock(
  applied: PlanningApplied,
  deal: DealJson,
  settings: readonly SettingOut[],
): string[] | null {
  if (deal.unplay !== undefined) return unplayBlock(applied, deal.unplay);
  if (deal.backward !== undefined) return backwardBlock(applied, deal.backward);
  if (deal.tubes !== undefined) return tubesBlock(applied, deal.tubes);
  if (deal.split !== undefined) return splitBlock(applied, deal.split);
  if (deal.ropes !== undefined) return ropesBlock(applied, deal.ropes, settings);
  if (deal.movers !== undefined) return moversBlock(applied, deal.movers, settings);
  return null;
}

/** `start` of a list board's places laid out at random, a graph's points or
 * a pile's sticks, or `null` where `deal` lays out neither. */
function listStartBlock(applied: PlanningApplied, deal: DealJson): string[] | null {
  if (deal.graph !== undefined) return graphBlock(applied, deal.graph);
  if (deal.pile !== undefined) return pileBlock(applied, deal.pile);
  return null;
}

/** Whether `deal` states a start, refused where it states two, or a part of
 * a start it does not state. */
function statesStart(deal: PlanningApplied["json"]["deal"]): boolean {
  // A shuffle's arrangement is its start where it plays no move.
  const starts = [
    deal?.scramble,
    deal?.shuffle ?? deal?.arrange,
    deal?.sprinkle,
    deal?.unplay,
    deal?.carve,
    deal?.lay,
    deal?.starts,
    deal?.random,
    deal?.backward,
    deal?.tubes,
    deal?.split,
    deal?.ropes,
    deal?.movers,
    deal?.shapes,
    deal?.cards,
    deal?.graph,
    deal?.pile,
  ];
  const stated = starts.filter((s) => s !== undefined).length;
  if (stated > 1)
    throw new CompileError(
      "deal: a start is one a ruleset, or scrambled, shuffled, arranged, sprinkled, unplayed, carved, laid, random, built backward, split, shaped, dealt as cards, as a graph, as a pile, as ropes or as movers, one of them",
    );
  if (deal?.aim !== undefined && deal.cards === undefined)
    throw new CompileError("deal aim: and no cards dealt");
  if (stated === 0 && deal?.relations !== undefined)
    throw new CompileError("deal relations: and nothing deals the start");
  return stated > 0;
}

/** Refuses a start that leaves a table or a dealt relation unmade. */
function checkAllMade(
  json: PlanningApplied["json"],
  deal: NonNullable<PlanningApplied["json"]["deal"]>,
): void {
  if (deal.network !== undefined && deal.shuffle === undefined)
    throw new CompileError("deal network: and nothing shuffles it");
  const rolled = Object.values(rollsOf(json) ?? {});
  for (const table of Object.keys(json.space.tables ?? {}))
    if (
      !rolled.includes(table) &&
      (deal.network === undefined || table !== networkOf(json).across)
    )
      throw new CompileError(`deal: nothing makes the table ${table}`);
  const made = deal.relations ?? {};
  const dealt = Object.keys(json.space.relations ?? {});
  const graph = deal.graph?.relation;
  if (graph !== undefined && (!dealt.includes(graph) || Object.hasOwn(made, graph)))
    throw new CompileError(
      `deal graph: ${graph}, no dealt relation that nothing else makes`,
    );
  // A pile's relations are read off its pieces by the id.
  const read = (json.id ?? []).flatMap((s) =>
    "sticks" in s ? [s.meets, s.dots].filter((r) => r !== undefined) : [],
  );
  for (const name of read)
    if (Object.hasOwn(made, name))
      throw new CompileError(
        `deal relations: ${name}, which the id reads off the pile`,
      );
  for (const name of dealt)
    if (name !== graph && !read.includes(name) && !Object.hasOwn(made, name))
      throw new CompileError(`deal relations: nothing makes ${name}`);
  for (const name of Object.keys(made))
    if (!dealt.includes(name))
      throw new CompileError(`deal relations: no relation ${name}`);
}

/**
 * `start` and `relations`, or nothing where the description deals no start.
 * Refused where the deal leaves anything the board holds unmade: a layer, a
 * relation with no source, or a table.
 */
export function positionDealBlock(
  applied: PlanningApplied,
  moves: readonly MoveBinders[],
  settings: readonly SettingOut[],
  turning: Turning | null,
  env: Env,
): string[] {
  const { deal } = applied.json;
  const made = deal?.relations ?? {};
  if (!statesStart(deal) || deal === undefined) return [];
  checkAllMade(applied.json, deal);

  const bare = bareOf(env);
  /** `src`, a set of cells, as a function's lines. */
  const setLines = (where: string, src: Expr, scope: Scope): string[] =>
    body(bare, 3, (out) => {
      const v = compileExpr(src, scope, bare, out);
      if (v.sort.k !== "set" || v.sort.of.k !== "elem" || v.sort.of.e !== "cell")
        throw new CompileError(`${where}: a set of cells, and this is ${show(v.sort)}`);
      out.emit(`return ${v.code};`);
    });
  /** `src` as a function of cell `over` to a set of cells. */
  const cells = (where: string, src: Expr, over: string): string => {
    const lines = setLines(
      where,
      src,
      new Map([[over, { code: `v_${over}`, sort: CELL }]]),
    );
    return `(${param(`v_${over}`, lines.join("\n"))}: number) => {\n${lines.join("\n")}\n    }`;
  };
  /** `src` as a function of the grid to a set of cells. */
  const cellsOfGrid = (where: string, src: Expr): string => {
    const text = setLines(where, src, new Map()).join("\n");
    return `(${param("sp", text)}: GridSpace): readonly number[] => {\n${text}\n    }`;
  };
  const startOf = (): string[] => {
    if (deal.scramble !== undefined)
      return scrambleBlock(applied, deal.scramble, moves);
    if (deal.shuffle !== undefined)
      return shuffleBlock(applied, deal, moves, settings, turning, { env, bare });
    if (deal.arrange !== undefined) return arrangeBlock(applied, deal.arrange, env);
    if (deal.sprinkle !== undefined) return sprinkleBlock(applied, deal.sprinkle, env);
    if (deal.lay !== undefined) return layBlock(applied, deal.lay, moves);
    if (deal.random !== undefined) return randomBlock(applied, deal.random);
    const own = ownStartBlock(applied, deal, settings);
    if (own !== null) return own;
    if (deal.cards !== undefined) return cardsBlock(applied, deal.cards, settings);
    if (deal.shapes !== undefined)
      return shapesBlock(applied, deal.shapes, moves, settings, cellsOfGrid);
    const listed = listStartBlock(applied, deal);
    return listed ?? piecesBlock(applied, deal, settings, cellsOfGrid);
  };
  const lines = body(bare, 1, (out) => {
    const entries = Object.entries(made).map(([name, how]) => {
      const { by, sources } = sourcesOf(name, how, settings);
      const where = `deal relations ${name}`;
      const each = sources.map((s) => {
        if (isTree(s)) return `{ each: ${cells(where, s, "c")} }`;
        const add = compileExpr(s.add, new Map(), bare, out);
        expect(add, "num", `${where} add`);
        return `{
      grow: ${cells(`${where} grow`, s.grow, "c")},
      beside: ${cells(`${where} beside`, s.beside, "d")},
      within: ${cells(`${where} within`, s.within, "c")},
      add: ${add.code},
      distinct: ${s.distinct === true},
    }`;
      });
      return `${name}: { by: ${JSON.stringify(by)}, sources: [${each.join(", ")}] }`;
    });
    out.emit(`return { ${entries.join(", ")} };`);
  });
  return [
    ...startOf(),
    "/** How the engine makes each relation the board deals. */",
    `export function relations(${param("sp", lines.join("\n"))}: GridSpace): Readonly<Record<string, RelationDeal>> {`,
    ...lines,
    "}",
    "",
  ];
}
