/**
 * A planning game's `id:`, the segments its game ID is written by
 * (`engine/position/desc.ts`): together they write each layer and dealt table
 * once. What the compiler reads of a segment kind is a line of
 * {@link SEGMENTS}, keyed as the engine's kinds are, so a kind the compiler
 * cannot read does not compile. The compiler runs under node's type stripping,
 * which cannot load the engine's segment modules, so it reads their types
 * alone.
 */

import type { PositionSegmentKey } from "../../engine/position/desc.ts";
import { CompileError } from "../compile-sorts.ts";
import {
  type LayerJson,
  OPEN_DOMAIN,
  type PlanningJson,
  type PositionSegmentJson,
} from "../description.ts";
import { isName, states } from "../expr.ts";
import {
  checkOpen,
  checkPieces,
  densityOf,
  everyCellFrom,
  hungBy,
  isBit,
  isCount,
  mayRepeat,
  networkOf,
  ropeLayers,
  type Turning,
  UP_TO_AREA,
  upToArea,
} from "./board.ts";
import { containerBounds, sizesWritten } from "./id-values.ts";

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

/** Whether `name` is a relation the board deals. */
const relationIn = (applied: PlanningJson, name: string): boolean =>
  Object.hasOwn(applied.space.relations ?? {}, name);

function checkOnce(at: string, applied: PlanningJson): void {
  const layer = Object.hasOwn(applied.position, at) ? applied.position[at] : null;
  if (layer === null || !isBit(layer) || !states(layer.once ?? null, "1"))
    throw new CompileError(`id: at ${at}, no layer of 0 and 1 that is 1 once`);
}

/** Refuses a pile's layers unless they are pairs, each of every integer a
 * cell, and the relations it reads off the pile unless the board deals
 * them. */
function checkSticks(s: SegmentOf<"sticks">, applied: PlanningJson): void {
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
function checkBlank({ blank, start }: SegmentOf<"blank">, applied: PlanningJson): void {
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
function checkNumber({ number }: SegmentOf<"number">, applied: PlanningJson): void {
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

/** A segment of free values, open where their domain is, and what its mark is
 * once. */
function valuesRead(
  { least: _, mark, ...plain }: SegmentOf<"values">,
  { position }: PlanningJson,
) {
  const values = isName(position[plain.values].domain, OPEN_DOMAIN)
    ? { ...plain, open: true as const }
    : plain;
  if (mark === undefined) return values;
  const once = position[mark.layer].once;
  return { ...values, mark: { ...mark, once: once?.k === "num" ? once.v : 1 } };
}

/** What a segment is read against: the whole `id:` and where in it the segment
 * is, the board, and how its pieces are turned. */
interface IdCheck {
  readonly id: readonly PositionSegmentJson[];
  readonly i: number;
  readonly applied: PlanningJson;
  readonly turning: Turning | null;
}

type SegmentOf<K extends PositionSegmentKey> = Extract<
  PositionSegmentJson,
  Record<K, unknown>
>;

/** What the compiler reads of a segment kind, `S` its entry. */
interface SegmentRead<S> {
  /** What `seg` accounts for: the layers it writes or leaves blank, a relation,
   * or a network's layer and table. */
  names(seg: S, cx: IdCheck): readonly string[];
  /** Refuses `seg` where it does not fit the board. */
  check(seg: S, cx: IdCheck): void;
  /** `seg` as the ID's reader takes it, with what the board says of it: a value
   * a layer holds once, which the reader holds it to, the range of a size. */
  read(seg: S, cx: IdCheck): object;
}

const asWritten = (seg: object): object => seg;

const given = (n?: string): n is string => n !== undefined;

/** Refuses a container whose values {@link containerBounds} cannot read. */
const checkContainer = (seg: PositionSegmentJson, { id, applied }: IdCheck): void => {
  containerBounds(seg, applied, sizesWritten(id));
};

function checkOnList({ applied }: IdCheck): void {
  if (applied.space.cells === undefined)
    throw new CompileError("id: joins and sticks are a list board's places");
}

/** Refuses a list unless the reader can bound it: an arrangement of a number a
 * cell, or values that repeat on a board that deals nothing more. */
function checkList(seg: SegmentOf<"list">, { applied, turning }: IdCheck): void {
  const { relations = {}, tables = {} } = applied.space;
  if (!mayRepeat(applied.position[seg.list]))
    everyCellFrom("id: list of", seg.list, applied);
  else if (Object.keys({ ...relations, ...tables }).length > 0)
    // The reader has only the sizes to build the finished board from.
    throw new CompileError(
      `id: list of ${seg.list}, which may repeat, and the board deals more`,
    );
  checkTurned(seg, turning);
}

/** The value each of a table's layers holds once, which is held on one cell. */
const onceEach = ({ table }: SegmentOf<"table">, { position }: PlanningJson) =>
  Object.fromEntries(
    table.flatMap((name) => {
      const { once } = position[name];
      return once?.k === "num" ? [[name, once.v]] : [];
    }),
  );

const SEGMENTS: {
  readonly [K in PositionSegmentKey]: SegmentRead<SegmentOf<K>>;
} = {
  blank: {
    names: (seg) => [seg.blank],
    check: (seg, { applied }) => checkBlank(seg, applied),
    read(seg, { applied }) {
      const layer = applied.position[seg.blank];
      if (layer.over === "board") return { ...seg, board: true };
      if (layer.over === "faces") return { ...seg, faces: applied.space.faces };
      return isName(layer.domain, OPEN_DOMAIN) ? { ...seg, open: true } : seg;
    },
  },
  circle: {
    names: (seg) => seg.circle,
    check: (seg, { applied }) => checkOpen("circle", seg.circle, applied),
    // The circle is laid on the square the points are drawn on.
    read: (seg, { applied }) => ({ ...seg, density: densityOf(applied) }),
  },
  sticks: {
    names: (seg) => [...seg.sticks, seg.meets, seg.dots].filter(given),
    check(seg, cx) {
      checkOnList(cx);
      checkSticks(seg, cx.applied);
    },
    read: asWritten,
  },
  ropes: { names: ropeLayers, check: checkContainer, read: asWritten },
  joins: {
    names: (seg) => [seg.joins],
    check(seg, cx) {
      checkOnList(cx);
      if (!relationIn(cx.applied, seg.joins))
        throw new CompileError(`id: joins of ${seg.joins}, no dealt relation`);
    },
    read: asWritten,
  },
  number: {
    names: (seg) => [seg.number],
    check: (seg, { applied }) => checkNumber(seg, applied),
    read(seg, { applied }) {
      const { min, max } = applied.sizes[seg.number];
      return { ...seg, least: min, ...(max === undefined ? {} : { most: max }) };
    },
  },
  unusedNumber: {
    names: () => [],
    // The end of the ID is where an older one holds it.
    check(_, { id, i }) {
      if (i !== id.length - 1)
        throw new CompileError("id: an unusedNumber is the last segment");
    },
    read: asWritten,
  },
  values: {
    names: (seg) => [seg.values, seg.mark?.layer].filter(given),
    check(seg, { applied }) {
      if (seg.mark !== undefined) checkMark(seg, seg.mark, applied);
    },
    read: (seg, { applied }) => valuesRead(seg, applied),
  },
  table: {
    names: (seg) => seg.table,
    check: (seg, { applied }) => checkTable(seg, applied),
    read: (seg, { applied }) => ({ ...seg, once: onceEach(seg, applied) }),
  },
  tubes: {
    names: (seg) => [seg.tubes],
    check: checkContainer,
    read: (seg, { applied }) =>
      hungBy(applied) === null ? seg : { ...seg, hangs: true },
  },
  at: {
    names: (seg) => [seg.at],
    check: (seg, { applied }) => checkOnce(seg.at, applied),
    // On a list board the cell is its index, as no column and row are.
    read: (seg, { applied }) => ({
      ...seg,
      once: 1,
      ...(applied.space.cells === undefined ? {} : { index: true }),
    }),
  },
  spots: { names: (seg) => [seg.spots], check: checkContainer, read: asWritten },
  list: {
    names: (seg, { turning }) =>
      seg.turned === undefined ? [seg.list] : [seg.list, turning?.layer].filter(given),
    check: checkList,
    read: ({ turned: letters, ...seg }, { applied, turning }) => ({
      ...seg,
      ...(mayRepeat(applied.position[seg.list])
        ? {}
        : { from: everyCellFrom("id: list of", seg.list, applied) }),
      ...(letters === undefined || turning === null
        ? {}
        : { turned: { layer: turning.layer, letters, on: turning.on } }),
    }),
  },
  network: {
    names: (seg, { applied }) => [seg.network, networkOf(applied).across],
    check(seg, { applied }) {
      if (seg.network !== applied.network?.wires)
        throw new CompileError(
          `id: network of ${seg.network}, not the network's wires`,
        );
    },
    read(seg, { applied }) {
      const { across, wraps } = networkOf(applied);
      return { ...seg, across, wraps };
    },
  },
  pieces: {
    names: (seg) => [seg.pieces, seg.wall, seg.gate].filter(given),
    check: (seg, { applied }) => checkPieces("id", seg, applied),
    read: asWritten,
  },
  paths: {
    names: (seg) => [seg.paths, seg.way, seg.head],
    check(seg, { id, i, applied }) {
      if (id.slice(0, i).some((s) => "paths" in s))
        throw new CompileError("id: a board has one segment of paths");
      checkPaths(seg, applied);
    },
    read: asWritten,
  },
  bits: {
    names: (seg) => [seg.bits],
    check: (seg, { applied }) => checkBits(seg.bits, applied),
    read(seg, { applied }) {
      if (relationIn(applied, seg.bits)) return { ...seg, relation: true };
      const { once } = applied.position[seg.bits];
      if (once === undefined) return seg;
      if (once.k !== "num")
        throw new CompileError(`id: ${seg.bits} holds once what is no number`);
      return { ...seg, once: once.v };
    },
  },
};

const KEYS = Object.keys(SEGMENTS) as PositionSegmentKey[];

/** What the compiler reads of the kind `seg` is. */
function readOf(seg: PositionSegmentJson): SegmentRead<PositionSegmentJson> {
  const key = KEYS.find((k) => k in seg);
  if (key === undefined)
    throw new CompileError(`id: no segment kind for ${JSON.stringify(seg)}`);
  // `key` is in `seg`, so `seg` is the kind's own entry.
  return SEGMENTS[key] as SegmentRead<PositionSegmentJson>;
}

/** The game ID's segments, refused unless they write each layer once, and
 * nothing the board deals is left unwritten. */
export function segmentsOf(
  json: PlanningJson,
  applied: PlanningJson,
  turning: Turning | null,
) {
  const id = json.id ?? [];
  const each = id.map((seg, i) => ({
    seg,
    kind: readOf(seg),
    cx: { id, i, applied, turning },
  }));
  const written = each.flatMap(({ seg, kind, cx }) => kind.names(seg, cx));
  for (const name of written)
    if (written.indexOf(name) !== written.lastIndexOf(name))
      throw new CompileError(`id: ${name} is written twice`);
  for (const { seg, kind, cx } of each) kind.check(seg, cx);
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
  return each.map(({ seg, kind, cx }) => kind.read(seg, cx));
}
