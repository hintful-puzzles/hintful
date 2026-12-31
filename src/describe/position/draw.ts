/**
 * A planning game's `play.draw`: what the board draws, checked against its
 * layers, as the engine's drawings read it (`engine/position/drawings/`).
 */

import { CompileError } from "../compile-sorts.ts";
import type { PlanningJson, PositionPlayJson } from "../description.ts";
import { states } from "../expr.ts";
import {
  checkOpen,
  checkPieces,
  isArranged,
  isBit,
  mayRepeat,
  networkOf,
  ropeLayers,
} from "./board.ts";
import { freeValues } from "./id-values.ts";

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
  checkOpen("circle", drawn.points, json);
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
export function drawOf(draw: Drawn, applied: PlanningJson) {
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
