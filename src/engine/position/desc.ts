/** A planning game's desc: what its board deals and the layers of its starting
 * position, by the segments the description's `id:` lists. */

import {
  DESC_MALFORMED,
  DESC_OUT_OF_RANGE,
  DESC_REPEATED,
  DESC_SELF_JOIN,
  DESC_TOO_LONG,
  DESC_UNBALANCED_TUBES,
  type DescParse,
  descNeedsOne,
} from "../contract/desc-error.ts";
import { encodeBitmap, readBitmap } from "../game-id/bitmap.ts";
import { digitValue, isDigit } from "../game-id/decimal.ts";
import { type DescReader, readDesc } from "../game-id/desc-reader.ts";
import type { BoardParams } from "../game-id/settings/setting.ts";
import { type Coordinates, circleOf, extentOf, linesOf } from "../points/points.ts";
import type { Layers } from "../solve/position-runtime.ts";
import { type Across, type Network, readNetwork, writeNetwork } from "./network.ts";
import { type PathLayers, readPaths, writePaths } from "./paths.ts";

/** A segment of the desc, after `before`. */
export type PositionSegment =
  | AtSegment
  | BitsSegment
  | BlankSegment
  | CircleSegment
  | ListSegment
  | NetworkSegment
  | NumberSegment
  | JoinsSegment
  | PathsSegment
  | PiecesSegment
  | TableSegment
  | TubesSegment
  | ValuesSegment;

/** The one cell where layer `at` holds `once`, as its column, a comma and
 * its row, or where `index` (a list board's), its place in the list. Every
 * other cell holds 0. */
interface AtSegment {
  readonly at: string;
  readonly before?: string;
  readonly once: number;
  readonly index?: true;
}

/** Layer `blank`, which the desc does not write: it starts at 0 on every
 * cell, or where it is `board`, of the board's one value, or where it is of
 * `faces`, on each of as many faces as that size; held exactly where its
 * domain is `open`. */
interface BlankSegment {
  readonly blank: string;
  readonly board?: true;
  readonly faces?: string;
  readonly open?: true;
}

/** A dealt relation on a list board as the pairs it joins, `a-b` with commas
 * between, the lower of each first and in order: a board's lines. A pair
 * written the other way round, or out of order, is read as the same one. */
interface JoinsSegment {
  readonly joins: string;
  readonly before?: string;
}

/** The layers `circle` of points' coordinates, which the desc does not write:
 * the points start evenly round a circle (`engine/points/`). `density` is the
 * square's, as the board is drawn. */
interface CircleSegment {
  readonly circle: Coordinates;
  readonly density: number;
}

/** A number: `par`, the fewest moves the deal found finish the board, or a
 * size of the board, from `least` to `most`. One that is `optional` is left
 * out, `before` with it, where it is not known. */
interface NumberSegment {
  readonly number: string;
  readonly least?: number;
  readonly most?: number;
  readonly before?: string;
  readonly optional?: true;
}

/** The largest par read, which only keeps it exact: nothing about a board
 * bounds its par cheaply. */
const MOST = 1_000_000;

/** Each cell's value of layer `values` in reading order, any of its bounds,
 * with commas between them, or one digit each where `digits`, or one of
 * `letters` each, the value's place in them. */
interface ValuesSegment {
  readonly values: string;
  /** Held exactly: a layer of every integer. */
  readonly open?: true;
  readonly digits?: true;
  readonly letters?: string;
  /** The one cell of layer `layer` that holds `once`, written as `letter` in
   * place of value `of`'s own letter. */
  readonly mark?: {
    readonly layer: string;
    readonly letter: string;
    readonly of: number;
    readonly once: number;
  };
  readonly before?: string;
}

/**
 * A letter a cell for the layers `table` lists together: the letter stands for
 * the tuple of their values on that cell, the `rows`' first and the `series`'s
 * after them. A run of one letter is the letter and its count, from 2, and a
 * layer that is held `once` is held by exactly one cell (Sokoban's `swptdbfuv`
 * and a barrel's capital).
 */
interface TableSegment {
  readonly table: readonly string[];
  /** The tuple of each letter, in the order of `table`. */
  readonly rows: Readonly<Record<string, readonly number[]>>;
  /** More letters: the first's tuple is `row`, and each next one's is the
   * same with `layer` one higher. */
  readonly series?: {
    readonly letters: string;
    readonly layer: string;
    readonly row: readonly number[];
  };
  /** The value each layer held once holds on its one cell. */
  readonly once: Readonly<Record<string, number>>;
  readonly before?: string;
}

/** Each letter of a table, with the tuple it stands for. */
const tableRows = ({
  rows,
  series,
  table,
}: TableSegment): Map<string, readonly number[]> => {
  const all = new Map<string, readonly number[]>(Object.entries(rows));
  if (series !== undefined) {
    const at = table.indexOf(series.layer);
    for (const [i, letter] of [...series.letters].entries())
      all.set(
        letter,
        series.row.map((v, k) => (k === at ? v + i : v)),
      );
  }
  return all;
};

/**
 * Each column of layer `tubes` from its bottom up, one of `letters` a ball,
 * the letter at the value's place from 1, and a column's empty slots, value
 * 0, left out. Columns are split by `break`. Every color a board holds has
 * as many balls as a column does slots.
 */
interface TubesSegment {
  readonly tubes: string;
  readonly letters: string;
  readonly break: string;
  readonly before?: string;
}

/** The least and the most value of each layer a `values` or `tubes` segment writes, on
 * the board being read. */
export type ValueBounds = () => Readonly<Record<string, readonly [number, number]>>;

/** The values of layer `list` in reading order with commas between them: as
 * many as the cells, from `from` up, each once, or where that is absent the
 * finished board's. While the variation `on`, where there is one, is on, the
 * letter of how far each is turned, by layer `turned`, follows it in place
 * of the comma. */
interface ListSegment {
  readonly list: string;
  readonly from?: number;
  readonly turned?: {
    readonly layer: string;
    readonly letters: string;
    readonly on: string | null;
  };
  readonly before?: string;
}

/** The wires of layer `network` and the barriers between them, as upstream's
 * `net.c` writes them (`mechanics/wires.ts`): a hex digit a cell, then `v`
 * for a barrier on its right and `h` for one below it. */
interface NetworkSegment extends Network {
  readonly network: string;
  readonly before?: string;
}

/**
 * The numbered pieces of layer `pieces`, as upstream's `slide.c` writes them:
 * a letter a cell in reading order, `a` a piece's first cell, `e` an empty
 * cell and `w` one of layer `wall`, a run of one letter being the letter and
 * its length, or `d` and how far back its piece's cell before it is. With
 * `main`, piece 1's first cell is `m`, and there is one. `f` before a letter
 * puts its cells in layer `gate`; a `d` takes none, so a gate under a piece's
 * later cell is not written. The other pieces are numbered as they come.
 */
interface PiecesSegment {
  readonly pieces: string;
  readonly main?: 1;
  readonly wall?: string;
  readonly gate?: string;
  readonly before?: string;
}

/** The paths of layers `paths`, `way` and `head` (`paths.ts`): in reading
 * order, `u`, `d`, `l` or `r` for a cell whose path goes on that way, its
 * capital for a head that points that way, and a number for a run of that many
 * empty cells. */
interface PathsSegment extends PathLayers {
  readonly before?: string;
}

/** A bitmap: a layer of 0 and 1, which
 * holds `once`, where given, on exactly one cell; or a `relation` the board
 * deals, a bit for each pair of cells, set where the second is in the first's
 * set. */
interface BitsSegment {
  readonly bits: string;
  /** Written in capitals. */
  readonly upper?: true;
  readonly before?: string;
  readonly once?: number;
  readonly relation?: true;
}

/** How the pieces `s` lists are turned on a board with these variations, or
 * `null` where it does not say. */
const turnedOn = ({ turned }: ListSegment, variations: readonly string[]) =>
  turned !== undefined && (turned.on === null || variations.includes(turned.on))
    ? turned
    : null;

/** How the pieces of layer `layer` are turned on a board with these
 * variations, as the ID that lists them says, or `null` where they are not. */
export const turnedOf = (
  id: readonly PositionSegment[],
  layer: string,
  variations: readonly string[],
): { readonly layer: string; readonly letters: string } | null => {
  const listed = id.find((s): s is ListSegment => "list" in s && s.list === layer);
  return listed === undefined ? null : turnedOn(listed, variations);
};

/** Relations a board deals, by name: a set of cells for each cell. */
type Relations = Readonly<Record<string, readonly (readonly number[])[]>>;

/** What a desc says a board deals: its relations, a network's table, and the
 * sizes it writes. */
type Written = Readonly<Record<string, Relations[string] | Across | number>>;

/** What a desc starts a game from: the position, and what the board deals. */
export interface PositionStart<P, B> {
  readonly position: P;
  readonly dealt: B;
  /** The fewest moves the deal found finish it, or `null` where the desc does
   * not say. */
  readonly par: number | null;
}

function writePieces(
  { pieces, main, wall, gate }: PiecesSegment,
  position: Layers,
): string {
  const layer = position[pieces];
  const last = new Map<number, number>();
  const cells = Array.from(layer, (piece, c) => {
    const before = last.get(piece);
    if (piece !== 0) last.set(piece, c);
    if (piece !== 0 && before !== undefined) return `d${c - before}`;
    const f = gate !== undefined && position[gate][c] === 1 ? "f" : "";
    if (piece !== 0) return `${f}${piece === main ? "m" : "a"}`;
    return `${f}${wall !== undefined && position[wall][c] === 1 ? "w" : "e"}`;
  });
  let out = "";
  for (let c = 0; c < cells.length; ) {
    let end = c + 1;
    while (!cells[c].startsWith("d") && cells[end] === cells[c]) end++;
    out += end - c > 1 ? `${cells[c]}${end - c}` : cells[c];
    c = end;
  }
  return out;
}

/** Reads what {@link writePieces} writes, with a run's letters written out
 * or counted, into the layers it names. */
function readPieces(
  r: DescReader,
  { pieces, main, wall, gate }: PiecesSegment,
  size: number,
): Record<string, Int32Array> {
  const piece = new Int32Array(size);
  const walls = new Int32Array(size);
  const gates = new Int32Array(size);
  const letters = `ae${main === undefined ? "" : "m"}${wall === undefined ? "" : "w"}`;
  // Each piece's latest cell, the one its next can follow.
  const latest = new Set<number>();
  let mains = 0;
  let next = main === undefined ? 1 : 2;
  for (let c = 0; c < size; ) {
    if (r.accept("d")) {
      const before = c - r.int(1, Math.max(1, c));
      if (!latest.delete(before)) r.fail(DESC_MALFORMED);
      latest.add(c);
      piece[c++] = piece[before];
      continue;
    }
    const gated = gate !== undefined && r.accept("f") ? 1 : 0;
    const letter = r.char((l) => letters.includes(l));
    // One cell alone is written without a count.
    const end = c + (r.peekIs(isDigit) ? r.int(2, size) : 1);
    if (end > size) r.fail(DESC_TOO_LONG);
    gates.fill(gated, c, end);
    for (; c < end; c++) {
      if (letter === "w") walls[c] = 1;
      if (letter === "m") mains++;
      if (letter === "m" || letter === "a") {
        piece[c] = letter === "m" ? 1 : next++;
        latest.add(c);
      }
    }
  }
  if (r.peekIs((l) => `${letters}df`.includes(l))) r.fail(DESC_TOO_LONG);
  if (main !== undefined && mains !== 1) r.fail(descNeedsOne("main piece", mains));
  return {
    [pieces]: piece,
    ...(wall === undefined ? {} : { [wall]: walls }),
    ...(gate === undefined ? {} : { [gate]: gates }),
  };
}

/** The cells' letters of a table, a run of one letter as the letter and its
 * count. */
function writeTable(s: TableSegment, position: Layers): string {
  const letterOf = new Map<string, string>();
  for (const [letter, tuple] of tableRows(s)) letterOf.set(tuple.join(","), letter);
  const layers = s.table.map((name) => position[name]);
  const cells = Array.from(layers[0], (_, c) => {
    const letter = letterOf.get(layers.map((layer) => layer[c]).join(","));
    if (letter === undefined)
      throw new Error(`position: a cell no letter of ${s.table.join(", ")} writes`);
    return letter;
  });
  let out = "";
  for (let c = 0; c < cells.length; ) {
    let end = c + 1;
    while (cells[end] === cells[c]) end++;
    out += end - c > 1 ? `${cells[c]}${end - c}` : cells[c];
    c = end;
  }
  return out;
}

/** Reads what {@link writeTable} writes into the layers `table` lists, and the check of the cells it holds once, for after the end. */
function readTable(r: DescReader, s: TableSegment, size: number) {
  const rows = tableRows(s);
  const layers = s.table.map(() => new Int32Array(size));
  const held = s.table.map((name) => s.once[name] ?? null);
  const counts = s.table.map(() => 0);
  for (let c = 0; c < size; ) {
    const tuple = rows.get(r.char((l) => rows.has(l))) as readonly number[];
    // One cell alone is written without a count.
    const end = c + (r.peekIs(isDigit) ? r.int(2, size) : 1);
    if (end > size) r.fail(DESC_TOO_LONG);
    for (const [k, layer] of layers.entries()) {
      layer.fill(tuple[k], c, end);
      if (tuple[k] === held[k]) counts[k] += end - c;
    }
    c = end;
  }
  // A desc too long is the more obvious fault, so the cells held once are
  // counted after the reader has found the end.
  const check = () => {
    for (const [k, name] of s.table.entries())
      if (held[k] !== null && counts[k] !== 1)
        r.fail(descNeedsOne(`starting square for the ${name}`, counts[k]));
  };
  return {
    layers: Object.fromEntries(s.table.map((name, k) => [name, layers[k]])),
    check,
  };
}

/** The relation {@link JoinsSegment} writes, on `size` points: each point's
 * set in order. */
function readJoins(r: DescReader, size: number): number[][] {
  const sets = Array.from({ length: size }, () => new Set<number>());
  do {
    const a = r.int(0, size - 1);
    r.expect("-");
    const b = r.int(0, size - 1);
    if (a === b) r.fail(DESC_SELF_JOIN);
    if (sets[a].has(b)) r.fail(DESC_REPEATED);
    sets[a].add(b);
    sets[b].add(a);
  } while (r.accept(","));
  return sets.map((set) => [...set].sort((a, b) => a - b));
}

/** A layer the desc does not write, at 0 on a board of `size` cells. */
function blankLayer(
  s: BlankSegment,
  size: number,
  sizes?: Readonly<Record<string, number>>,
): Int32Array | Float64Array {
  if (s.board === true) return new Float64Array(1);
  if (s.faces !== undefined) return new Int32Array(sizes?.[s.faces] ?? 0);
  return s.open === true ? new Float64Array(size) : new Int32Array(size);
}

/** The layers a {@link CircleSegment} lays on `size` points. */
function circleLayers(
  { circle: [x, y, d], density }: CircleSegment,
  size: number,
): Record<string, Float64Array> {
  const laid = circleOf(size, extentOf(size, density));
  return {
    [x]: Float64Array.from(laid, (p) => p.x),
    [y]: Float64Array.from(laid, (p) => p.y),
    [d]: Float64Array.from(laid, (p) => p.d),
  };
}

/** A number the board was dealt, or its par, after its prefix; nothing
 * where the board has none and the desc may leave it out. */
function writeNumber(s: NumberSegment, dealt: object, par: number | null): string {
  const n =
    s.number === "par"
      ? par
      : ((dealt as Readonly<Record<string, number>>)[s.number] ?? null);
  if (n !== null) return `${s.before ?? ""}${n}`;
  if (s.optional === true) return "";
  throw new Error(`position: a board with no ${s.number}, which its desc states`);
}

/** A layer of values a cell: letters, the marked cell's its own; digits; or
 * numbers between commas. */
function writeValues(s: ValuesSegment, position: Layers): string {
  const values = Array.from(position[s.values]);
  if (s.digits === true && values.some((v) => v < 0 || v > 9))
    throw new Error(`position: ${s.values} past a digit, which its desc writes`);
  if (s.letters === undefined) return values.join(s.digits === true ? "" : ",");
  const { letters, mark } = s;
  if (values.some((v) => v < 0 || v >= letters.length))
    throw new Error(`position: ${s.values} past its letters, which its desc writes`);
  const marked = mark === undefined ? null : position[mark.layer].indexOf(mark.once);
  return values
    .map((v, c) => (c === marked && mark !== undefined ? mark.letter : letters[v]))
    .join("");
}

/** Tubes of balls on a board `w` wide, each a column from the bottom. */
function writeTubes(s: TubesSegment, position: Layers, w: number): string {
  const { letters } = s;
  const layer = position[s.tubes];
  const h = layer.length / w;
  const tubes = Array.from({ length: w }, (_, x) => {
    let tube = "";
    for (let y = h - 1; y >= 0; y--) {
      const v = layer[y * w + x];
      if (v < 0 || v > letters.length)
        throw new Error(`position: ${s.tubes} past its letters, which its desc writes`);
      if (v !== 0) tube += letters[v - 1];
    }
    return tube;
  });
  return tubes.join(s.break);
}

/** A list of values, between commas, or each followed by its turn's letter
 * where a variation turns it. */
function writeList(
  s: ListSegment,
  position: Layers,
  variations: readonly string[],
): string {
  const turned = turnedOn(s, variations);
  const values = Array.from(position[s.list]);
  if (turned === null) return values.join(",");
  return values
    .map((v, c) => `${v}${turned.letters[position[turned.layer][c]]}`)
    .join("");
}

/** The desc of a board `w` wide that starts so, `dealt` with its sizes, with
 * these `variations` on. */
export function encodePosition(
  id: readonly PositionSegment[],
  w: number,
  {
    position,
    dealt,
    par,
    variations = [],
  }: PositionStart<Layers, object> & { readonly variations?: readonly string[] },
): string {
  const bitsOf = ({ bits, relation }: BitsSegment): ArrayLike<number> => {
    if (relation !== true) return position[bits];
    const sets = (dealt as Relations)[bits];
    return sets.flatMap((set) => sets.map((_, d) => (set.includes(d) ? 1 : 0)));
  };
  return id
    .map((s) => {
      if ("blank" in s || "circle" in s) return "";
      if ("joins" in s) {
        const lines = linesOf((dealt as Relations)[s.joins]);
        return `${s.before ?? ""}${lines.map(({ a, b }) => `${a}-${b}`).join(",")}`;
      }
      if ("number" in s) return writeNumber(s, dealt, par);
      if ("values" in s) return `${s.before ?? ""}${writeValues(s, position)}`;
      if ("table" in s) return `${s.before ?? ""}${writeTable(s, position)}`;
      if ("tubes" in s) return `${s.before ?? ""}${writeTubes(s, position, w)}`;
      if ("at" in s) {
        const c = position[s.at].indexOf(s.once);
        return `${s.before ?? ""}${s.index === true ? c : `${c % w},${Math.floor(c / w)}`}`;
      }
      if ("list" in s) return `${s.before ?? ""}${writeList(s, position, variations)}`;
      if ("network" in s) {
        // A network's layer is of 0 to 15, so it is no `Float64Array`.
        const wires = position[s.network] as Int32Array;
        return `${s.before ?? ""}${writeNetwork(s, w, wires, dealt)}`;
      }
      if ("pieces" in s) return `${s.before ?? ""}${writePieces(s, position)}`;
      if ("paths" in s) return `${s.before ?? ""}${writePaths(s, position)}`;
      const bits = bitsOf(s);
      return `${s.before ?? ""}${encodeBitmap(bits, bits.length, s.upper === true)}`;
    })
    .join("");
}

/** A layer of values a cell: letters, digits, or numbers between commas, of
 * `least` to `most`; and the layer its marked letter's one cell holds. */
function readValues(
  r: DescReader,
  s: ValuesSegment,
  size: number,
  [least, most]: readonly [number, number],
): Record<string, Int32Array | Float64Array> {
  const layer = s.open === true ? new Float64Array(size) : new Int32Array(size);
  let marked: number | null = null;
  for (let c = 0; c < size; c++) {
    if (s.letters !== undefined) {
      const { letters, mark } = s;
      const l = r.char(
        (l) => letters.includes(l) || (mark !== undefined && l === mark.letter),
      );
      if (mark !== undefined && l === mark.letter) {
        if (marked !== null) r.fail(DESC_REPEATED);
        marked = c;
        layer[c] = mark.of;
      } else layer[c] = letters.indexOf(l);
      continue;
    }
    if (s.digits === true) {
      layer[c] = digitValue(r.char(isDigit)) as number;
      if (layer[c] < least || layer[c] > most) r.fail(DESC_OUT_OF_RANGE);
      continue;
    }
    if (c > 0) r.expect(",");
    layer[c] = r.int(least, most);
  }
  if (s.mark === undefined) return { [s.values]: layer };
  if (marked === null) r.fail(DESC_MALFORMED);
  const on = new Int32Array(size);
  on[marked ?? 0] = s.mark.once;
  return { [s.values]: layer, [s.mark.layer]: on };
}

/** Tubes of balls, each a column read from the bottom, and the check, once
 * the reader has found the end, that each color fills a tube: a desc too
 * long is the more obvious fault, so the balls are counted after. */
function readTubes(
  r: DescReader,
  s: TubesSegment,
  { w, h }: Pick<BoardParams, "w" | "h">,
  most: number,
): { layer: Int32Array; check: () => void } {
  const letters = s.letters.slice(0, most);
  const layer = new Int32Array(w * h);
  const counts = new Array<number>(most + 1).fill(0);
  for (let x = 0; x < w; x++) {
    if (x > 0) r.expect(s.break);
    for (let y = h - 1; y >= 0; y--) {
      const l = r.peek();
      if (l === null || !letters.includes(l)) break;
      r.char();
      const v = letters.indexOf(l) + 1;
      layer[y * w + x] = v;
      counts[v]++;
    }
  }
  const check = (): void => {
    if (counts.some((n, v) => v > 0 && n !== h)) r.fail(DESC_UNBALANCED_TUBES);
  };
  return { layer, check };
}

/** A layer holding `once` at one cell, read as its index or as `x,y`. */
function readAt(
  r: DescReader,
  s: AtSegment,
  { w, h }: Pick<BoardParams, "w" | "h">,
): Int32Array {
  const layer = new Int32Array(w * h);
  if (s.index === true) layer[r.int(0, w * h - 1)] = s.once;
  else {
    const x = r.int(0, w - 1);
    r.expect(",");
    layer[r.int(0, h - 1) * w + x] = s.once;
  }
  return layer;
}

/** A list's pieces a cell, each as many times as the list holds it, and
 * where they turn, each piece's turn. */
function readList(
  r: DescReader,
  s: ListSegment,
  size: number,
  turned: ReturnType<typeof turnedOn>,
  finished: () => Layers,
): Record<string, Int32Array> {
  const { list, from } = s;
  const pieces =
    from === undefined
      ? finished()[list]
      : Array.from({ length: size }, (_, c) => from + c);
  // How many of each piece are still to be read.
  const left = new Map<number, number>();
  for (const v of pieces) left.set(v, (left.get(v) ?? 0) + 1);
  const least = Math.min(...left.keys());
  const most = Math.max(...left.keys());
  const layer = new Int32Array(size);
  const turns = new Int32Array(size);
  for (let c = 0; c < size; c++) {
    if (c > 0 && turned === null) r.expect(",");
    layer[c] = r.int(least, most);
    const more = left.get(layer[c]) ?? 0;
    if (more === 0) r.fail(DESC_REPEATED);
    left.set(layer[c], more - 1);
    if (turned !== null)
      turns[c] = turned.letters.indexOf(r.char((l) => turned.letters.includes(l)));
  }
  return s.turned === undefined
    ? { [list]: layer }
    : { [list]: layer, [s.turned.layer]: turns };
}

/** A dealt relation, a bitmap of pairs: each cell's cells. */
function readRelation(r: DescReader, s: BitsSegment, size: number): number[][] {
  const pairs = readBitmap(r, size * size, s.upper === true);
  const cells = Array.from({ length: size }, (_, c) => c);
  return cells.map((c) => cells.filter((d) => pairs[c * size + d] === 1));
}

/** A layer of bits a cell; where it holds `once`, at one cell alone, for a
 * gesture finds the one cell that holds it. */
function readBits(r: DescReader, s: BitsSegment, size: number): Int32Array {
  const layer = Int32Array.from(readBitmap(r, size, s.upper === true));
  if (s.once !== undefined && layer.filter((v) => v === s.once).length !== 1)
    r.fail(DESC_MALFORMED);
  return layer;
}

/** What `desc` starts a board of these sizes and variations from, whose
 * finished layers `finished` gives where a list's pieces are theirs, and whose
 * free values `bounds` bounds. */
export const decodePosition = (
  id: readonly PositionSegment[],
  board: Pick<BoardParams, "w" | "h" | "sizes" | "variations">,
  desc: string,
  finished: () => Layers = () => ({}),
  bounds: ValueBounds = () => ({}),
): DescParse<PositionStart<Layers, Written>> =>
  readDesc(desc, (r) => {
    const read: Read = { position: {}, dealt: {}, par: null, afterEnd: [] };
    const size = board.w * board.h;
    for (const s of id) {
      if ("blank" in s) read.position[s.blank] = blankLayer(s, size, board.sizes);
      else if ("circle" in s) Object.assign(read.position, circleLayers(s, size));
      else if (!("number" in s && s.optional === true && r.peek() === null)) {
        r.expect(s.before ?? "");
        readSegment(r, s, read, { board, finished, bounds });
      }
    }
    r.end();
    for (const check of read.afterEnd) check();
    return { position: read.position, dealt: read.dealt, par: read.par };
  });

/** What a desc's segments have read: the layers of its position, what it
 * deals, its par, and the checks that wait on its end. */
interface Read {
  readonly position: Record<string, Int32Array | Float64Array>;
  readonly dealt: Record<string, number[][] | number>;
  par: number | null;
  readonly afterEnd: (() => void)[];
}

/** Segment `s`, written in the desc, read into `read`. */
function readSegment(
  r: DescReader,
  s: PositionSegment,
  read: Read,
  {
    board,
    finished,
    bounds,
  }: {
    board: Pick<BoardParams, "w" | "h" | "sizes" | "variations">;
    finished: () => Layers;
    bounds: ValueBounds;
  },
): void {
  const { position, dealt, afterEnd } = read;
  const size = board.w * board.h;
  if ("joins" in s) dealt[s.joins] = readJoins(r, size);
  else if ("number" in s) {
    if (s.number === "par") read.par = r.int(0, MOST);
    else dealt[s.number] = r.int(s.least ?? 0, s.most ?? Number.MAX_SAFE_INTEGER);
  } else if ("values" in s)
    Object.assign(position, readValues(r, s, size, bounds()[s.values]));
  else if ("table" in s) {
    const { layers, check } = readTable(r, s, size);
    Object.assign(position, layers);
    afterEnd.push(check);
  } else if ("tubes" in s) {
    const { layer, check } = readTubes(r, s, board, bounds()[s.tubes][1]);
    position[s.tubes] = layer;
    afterEnd.push(check);
  } else if ("at" in s) position[s.at] = readAt(r, s, board);
  else if ("list" in s)
    Object.assign(
      position,
      readList(r, s, size, turnedOn(s, board.variations ?? []), finished),
    );
  else if ("network" in s) {
    const { wires, across } = readNetwork(r, s, board);
    position[s.network] = wires;
    dealt[s.across] = across;
  } else if ("pieces" in s) Object.assign(position, readPieces(r, s, size));
  else if ("paths" in s) Object.assign(position, readPaths(r, s, board.w, size));
  else if ("blank" in s || "circle" in s)
    throw new Error("a blank or circle segment is not written in the desc");
  else if (s.relation === true) dealt[s.bits] = readRelation(r, s, size);
  else position[s.bits] = readBits(r, s, size);
}
