/**
 * An answer drawn at random as a description's `deal.sample` says: a value
 * scattered on a share of the cells, a partner beside each, matched one to
 * one, and the rest one other value. The clues are then the answer's, from
 * each kind's `means` (`deriveClues`), so no game writes its generator
 * (`openspec/changes/a-game-from-its-description-alone`, design.md § 7).
 *
 * The scatter and the matching are upstream's tents.c `new_game_desc`, which
 * is Tents' sample: a random order of the cells, each taken where it keeps
 * `apart` from those taken, and `matching`'s random maximum matching of the
 * scattered cells to the cells beside them.
 */

import { shuffle } from "../board/shuffle.ts";
import type { Symmetry } from "../board/symmetry.ts";
import type { Under } from "../game-id/settings/under.ts";
import { OFF_BOARD } from "../generate/cut-division.ts";
import { type RandomState, randomBits, randomUpto } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import { latinGenerate, matching } from "../solve/latin.ts";
import type { FillDivision } from "./game-id.ts";
import type { GroupSample } from "./group-table.ts";
import type { PiecesSample } from "./sample-pieces.ts";

type Near = "adj4" | "adj8";

/** How a deal draws its answer (`deal/samplers.ts`), each kind's sampler
 * named there: built by the ladder, scattered, as dominoes, a group's table,
 * a count to every line, and the rest. */
export type Sample =
  | BandsSample
  | BuiltSample
  | ClumpsSample
  | LampsSample
  | ScatterSample
  | DominoSample
  | GroupSample
  | AreasSample
  | LinesSample
  | LoopSample
  | PinnedSample
  | PictureSample
  | PiecesSample
  | LatinSample
  | OnceSample
  | PathsSample
  | ThinnedSample
  | TrailSample
  | TourSample
  | TurnedSample
  | SearchSample
  | UniformSample
  | SpansSample
  | TetrominoSample
  | WalkSample
  | WordSample
  | WordsSample
  | WallsSample;

/** A sample whose answer is drawn first and its board made of it; the others
 * are dealt with their whole board. */
export type DrawnSample = Exclude<Sample, BandsSample | LampsSample>;

/** Rubber bands laid one on another (`deal/bands.ts`), as many as the size
 * `count`, on a board of them (`play.bands`). */
export interface BandsSample {
  readonly bands: { readonly count: string };
}

/** Lamps wired round an answer until it is the only one (`deal/lamps.ts`), on a
 * board of them (`play.lamps`). */
export interface LampsSample {
  readonly lamps: "drawn";
}

/** The answer a word of the word list's answers, a letter a cell in reading
 * order (a = 1), each word alike. */
export interface WordSample {
  readonly word: "answers";
}

/** The grid divided into parts no two of which, side by side, are of one
 * size, each cell its part's size, the largest the domain's top
 * (`generate/unlike-areas.ts`: Filling's regions of numbers). */
export interface AreasSample {
  readonly areas: true;
}

/** Clumps of `value` in a joined ground of `rest` that covers no two by two
 * (`deal/clumps.ts`): none of more than `most` squares, a number or a size,
 * and at most the share `alone` of them single squares. */
export interface ClumpsSample {
  readonly clumps: {
    readonly value: number;
    readonly most: number | string;
    readonly alone: number;
  };
  readonly rest: number;
}

/** A partition of the cells, an answer on the edges: the board divided as
 * `walls.division` cuts it, `walls.value` on each edge between two parts and
 * `walls.rest` on each edge inside one (Palisade's regions). */
export interface WallsSample {
  readonly walls: {
    readonly division: FillDivision;
    readonly value: number;
    readonly rest: number;
  };
  /** Whether the division is mended until the lowest tier finishes it with
   * every clue shown (`deal/mend-walls.ts`). */
  readonly mend?: true;
}

/** The walls of `parts`, each cell's part, as `sample` paints them on `sp`'s
 * edges: a cell off the board is walled all round. */
export function wallsOf(
  sample: WallsSample,
  sp: GridSpace,
  parts: Int32Array,
): Int16Array {
  const { value, rest } = sample.walls;
  const g = new Int16Array(sp.edges.length);
  for (const e of sp.edges) {
    const part = parts[sp.edgeEnds[2 * e]];
    g[e] = part !== OFF_BOARD && part === parts[sp.edgeEnds[2 * e + 1]] ? rest : value;
  }
  return g;
}

/** One loop through the cells, an answer on the edges, `loop.value` on its
 * edges and `rest` on every other (`loop-sample.ts`). `toward` names the
 * clues whose sites the loop is grown to hold more of, by kind their value
 * or values. */
export interface LoopSample {
  readonly loop: {
    readonly value: number;
    readonly toward?: Readonly<Record<string, number | readonly number[]>>;
    readonly gaps?: LoopGaps;
  };
  readonly rest: number;
}

/** A loop that leaves about `share` of the squares out, few of them side by
 * side, each of those a clue of the arrowed kind `clue` or none, as the ladder
 * needs (`deal/gaps.ts`). */
export interface LoopGaps {
  readonly share: number;
  readonly clue: string;
}

/** One path from the left edge to the bottom edge through every row and
 * column, an answer on the edges, `walk.value` on its edges and `rest` on every
 * other (`generate/rim-walk.ts`). `walk.ends` is the clue kind at a cell that
 * says where the path leaves the board, its value the side as `step` numbers
 * it; with the flag `walk.spread` on, no line it crosses once is first or last
 * in the lines' numbers, or beside another. */
export interface WalkSample {
  readonly walk: {
    readonly value: number;
    readonly ends: string;
    readonly spread?: string;
  };
  readonly rest: number;
}

/** Common words laid as trails, an answer on the edges, `words.forth` on an
 * edge a word reads along from its first square, `words.back` against it and
 * `rest` on every other (`generate/word-list/lay.ts`). The sample deals the
 * words' letters and lengths, the clue kinds `letters` and `lengths`; `count`
 * names the size of how many words there are, each `shortest` to `longest`
 * letters, and together they cover `cover` of the grid. */
export interface WordsSample {
  readonly words: {
    readonly forth: number;
    readonly back: number;
    readonly letters: string;
    readonly lengths: string;
    readonly count: string;
    readonly cover: readonly [number, number];
    readonly shortest: number;
    readonly longest: number;
  };
  readonly rest: number;
}

/** Paths through the cells, an answer on the edges, `paths.value` on their
 * edges and `rest` on every other (`generate/paths.ts`). Many fill the board,
 * each pair of ends taking one number of the kind `paths.number`; under
 * `single.on` one path runs through every cell, numbered along, with `walls`
 * on edges off it. The deal mends and strips what it laid
 * (`deal/paths.ts`). */
export interface PathsSample {
  readonly paths: {
    readonly value: number;
    readonly number: string;
    readonly single?: {
      readonly on: Under;
      /** A wall of this kind, on one edge in `every` cells to start with. */
      readonly walls?: { readonly kind: string; readonly every: number };
    };
  };
  readonly rest: number;
}

/** A trail through every square (`generate/trail.ts`), on a board of linked
 * chains (`play.follow`): the answer links each square to the trail's next,
 * the arrow clue points that way and the number clue numbers it. With the
 * flag `corners` on, or none named, it runs from the top left square to the
 * bottom right one. */
export interface TrailSample {
  readonly trail: { readonly corners?: string };
}

/** One path through every square (`growTour`), an answer on the cells, each
 * square its number along it from 1. `tour.step` is which squares the path
 * may go to from a square, the module's `tourSteps`. */
export interface TourSample {
  readonly tour: { readonly step: true };
}

/** The answer of a board of turned pieces (`play.turns`): a tree of wire,
 * rewired where the ladder cannot settle it (`turning/deal.ts`). `walls` is
 * the number setting giving the share of the sides it leaves unwired that are
 * walled; `quick`, the techniques a search tier's deal rewires and searches
 * by. */
export interface TurnedSample {
  readonly turned: { readonly walls: string; readonly quick: readonly string[] };
}

/** A full answer on a king's space thinned edge by edge
 * (`deal/thinned.ts`): `thinned.value` on each edge the answer keeps and
 * `rest` on each other. */
export interface ThinnedSample {
  readonly thinned: { readonly value: number };
  readonly rest: number;
}

/** An answer on a board of spans: islands grown and joined, `rest` on every
 * edge no line runs along, and each line's edges one more than its lines. */
export interface SpansSample {
  readonly spans: {
    /** The clue kind at a cell that is each island's number. */
    readonly number: string;
    /** The number setting giving the share of the squares that are islands. */
    readonly islands: string;
    /** The number setting giving how far apart islands are grown
     * (`generate/islands.ts`). */
    readonly expansion: string;
    /** The variation under which no lines close a loop. */
    readonly unlooped?: string;
  };
  readonly rest: number;
}

/** A Latin square on the board, its values `1` to its side. */
export interface LatinSample {
  readonly latin: true;
}

/** An answer the search finds under the partition the deal divides first
 * (`deal.divide`), its values tried in a random order. */
export interface SearchSample {
  readonly search: true;
}

/** A Latin square on the square board `sp`, as upstream's latin.c
 * `latin_generate` draws one, folded to a domain whose top is `top`: each
 * value past it reads as `top`, so a line holds `1` to `top - 1` once and
 * `top` on the rest of its cells (upstream salad.c's, its empty squares). */
export function sampleLatin(sp: GridSpace, rs: RandomState, top: number): Int16Array {
  if (sp.w !== sp.h) throw new Error("sample latin: the board is not square");
  return Int16Array.from(latinGenerate(sp.w, rs), (v) => Math.min(v, top));
}

/** A picture: smoothed noise, `value` at and above its median, `rest` below. */
export interface PictureSample {
  readonly picture: { readonly value: number; readonly rest: number };
}

const f = Math.fround;

/**
 * A picture as upstream's pattern.c `generate` draws one, or `null` where a
 * row or column across a side over two cells is all one value (too easy;
 * upstream's `generate_soluble`). Each cell's noise is averaged with its
 * eight neighbors' once, except along a side of two, where a 2x2 would be
 * four equal cells, and cut at the median. Upstream works in
 * single-precision floats and decides each cell by `>=`, so every step is
 * rounded as it does.
 */
export function samplePicture(
  sample: PictureSample,
  sp: GridSpace,
  rs: RandomState,
): Int16Array | null {
  const { w, h } = sp;
  const n = w * h;
  const noise = new Float64Array(n);
  for (let i = 0; i < n; i++) noise[i] = f(f(randomUpto(rs, 100000000)) / f(100000000));
  const smooth = new Float64Array(n);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let cnt = 0;
      let sum = 0;
      for (let p = -1; p <= 1; p++)
        for (let q = -1; q <= 1; q++) {
          if (y + p < 0 || y + p >= h || x + q < 0 || x + q >= w) continue;
          if ((h === 2 && p !== 0) || (w === 2 && q !== 0)) continue;
          cnt++;
          sum = f(sum + noise[(y + p) * w + (x + q)]);
        }
      smooth[y * w + x] = f(sum / cnt);
    }
  const sorted = Float64Array.from(smooth).sort();
  let index = Math.floor(n / 2);
  if (w & h & 1) index += randomUpto(rs, 2);
  const threshold = index < n ? sorted[index] : f(sorted[n - 1] + 1);
  const { value, rest } = sample.picture;
  const g = Int16Array.from(smooth, (s) => (s >= threshold ? value : rest));
  const mixed = (len: number, at: (i: number) => number): boolean => {
    for (let i = 1; i < len; i++) if (g[at(i)] !== g[at(0)]) return true;
    return false;
  };
  if (w > 2) for (let y = 0; y < h; y++) if (!mixed(w, (i) => y * w + i)) return null;
  if (h > 2) for (let x = 0; x < w; x++) if (!mixed(h, (i) => i * w + x)) return null;
  return g;
}

/** A value dealt on a share of the cells before the rest is drawn, as
 * symmetric as asked, each by the name of the option that gives it, the
 * share going up by `ramp` as draws fail; or on each cell alone at `chance`,
 * the cells drawn again until the share laid is `within`'s; or on every
 * cell `opened` leaves. Of a list of values, each cell is laid one at
 * random. */
export interface FirstCells {
  readonly value: number | readonly number[];
  readonly share?: string;
  readonly symmetry?: string;
  readonly chance?: number;
  /** Cells opened at random until the rest may be laid (`opened.ts`), each
   * with its orbit under `symmetry` where flag `when` is on, or always with
   * no `when`. */
  readonly opened?: {
    readonly symmetry?: Symmetry;
    readonly when?: string;
  };
  /** The walls of crossing runs (`deal/crossed.ts`). */
  readonly crossed?: CrossedWalls;
  readonly within?: { readonly min: number; readonly max: number };
  readonly ramp?: {
    readonly every: number;
    readonly step: number;
    readonly top: number;
  };
}

/** Walls on the first row and column and on about `share` of the rest, as
 * symmetric as `symmetry`, every open square in a run of 2 to `longest`
 * squares each way. */
export interface CrossedWalls {
  readonly share: number;
  readonly longest: number;
  readonly symmetry?: Symmetry;
}

/** An answer drawn a cell at a time: each cell the `first` cells leave a
 * value from 1 to the top of the domain at random, each alike, but those
 * the first cells lay (upstream crossing.c's `crossing_gen_grid`). */
export interface UniformSample {
  readonly uniform: true;
  readonly first?: FirstCells;
  /** With `first`, the clue kinds the answer's domain reads, which the
   * first cells' keep reads alone. */
  readonly reads?: readonly string[];
}

/** `first`'s values, which a uniform sample lays nowhere else. */
const firstValues = (first: FirstCells): readonly number[] =>
  typeof first.value === "number" ? [first.value] : first.value;

/** A uniform sample's answer on `n` cells whose domain tops at `top`, over
 * the cells `first` laid (0 where it laid none). */
export function sampleUniform(
  sample: UniformSample,
  n: number,
  top: number,
  first: Int16Array | null,
  rs: RandomState,
): Int16Array {
  const kept = new Set(sample.first === undefined ? [] : firstValues(sample.first));
  const values = Array.from({ length: top }, (_, i) => i + 1).filter(
    (v) => !kept.has(v),
  );
  if (values.length === 0)
    throw new Error("deal: a uniform sample with no value to lay");
  const g = new Int16Array(n);
  for (let c = 0; c < n; c++)
    g[c] = first?.[c] ? first[c] : values[randomUpto(rs, values.length)];
  return g;
}

/** Every value of the domain once, shuffled over the cells (upstream
 * subsets.c's). */
export interface OnceSample {
  readonly once: true;
}

/** Every value from 1 to `top` once on `n` cells, in a random order. */
export function sampleOnce(n: number, top: number, rs: RandomState): Int16Array {
  if (n !== top)
    throw new Error(`deal: every value once, ${top} of them, on ${n} cells`);
  const values = Array.from({ length: top }, (_, i) => i + 1);
  shuffle(values, rs);
  return Int16Array.from(values);
}

/** An answer the ladder builds: any value of a cell's domain, or `value`
 * alone, placed at random and the rest decided, after the `first` cells. */
export interface BuiltSample {
  readonly build:
    | true
    | {
        readonly value: number;
        /** The cells in turn, the rows from the bottom, each from the left;
         * at random where absent. */
        readonly order?: "upward";
        /** The chance a cell that may hold `value` takes it, every cell then
         * decided in turn; absent, `value` alone is laid. */
        readonly share?: number;
        /** The least share of the open cells the answer gives `value`. */
        readonly least?: number;
        /** Whether the first cells in the order, as many as the module's
         * `buildCount`, take `value`, and the rest any value. */
        readonly count?: true;
        /** With `count`, the values a later cell takes, the first it may. */
        readonly prefer?: readonly number[];
      };
  /** Whether the answer is then mended a value at a time until the ladder
   * finishes its board at the tier (`deal/redrawn.ts`). */
  readonly redrawn?: true;
  /** The value a cell takes where a placement leaves it none, outside its
   * domain if need be; the module's `fallbackMost` the most cells that may. */
  readonly fallback?: { readonly value: number };
  readonly first?: FirstCells;
  /** The sightlines through the clues of `through` given unique fillings
   * before the rest is built, as each derives its `ends` clues
   * (`deal/sightlines.ts`). */
  readonly sightlines?: { readonly through: string; readonly ends: string };
  /** With `first`, the clue kinds the answer's domain reads: of the clues
   * the first cells derive, those the build reads. */
  readonly reads?: readonly string[];
}

/** The share of `first` cells the draw numbered `draw` of a deal takes, from
 * the params' own `asked`: up `ramp.step` after each `ramp.every` draws, and
 * past `ramp.top` from `asked` again, since a small board nine-tenths walls
 * has too few squares to need a tier above the lowest (upstream lightup.c's
 * `new_game_desc` climbs and stays). */
export function rampedShare(
  ramp: FirstCells["ramp"],
  asked: number,
  draw: number,
): number {
  if (ramp === undefined || asked >= ramp.top) return asked;
  const steps = Math.ceil((ramp.top - asked) / ramp.step) + 1;
  return Math.min(
    ramp.top,
    asked + (Math.floor(draw / ramp.every) % steps) * ramp.step,
  );
}

/** `count` cells of `value` in every row and column, none within `apart` of
 * another; `rest` on every other cell. `count` is a number, or the name of a
 * size the params give (Star Battle's `stars`). */
export interface LinesSample {
  readonly lines: {
    readonly value: number;
    readonly count: number | string;
    readonly apart: Near;
  };
  readonly rest: number;
}

/** Dominoes of `value`, two cells side by side, no two touching along a
 * side, packed densely; `rest` on every other cell. */
export interface DominoSample {
  readonly dominoes: { readonly value: number };
  readonly rest: number;
}

/** Tetrominoes of `value`, all joined, no two of one shape side by side and
 * none covering a two by two, alone or with others, each in a part of its own
 * that the deal grows round it (`deal/tetrominoes.ts`); `rest` on every other
 * cell. */
export interface TetrominoSample {
  readonly tetrominoes: { readonly value: number };
  readonly rest: number;
}

/** `value` put down a cell at a time, `from` to `to` of them, sizes the
 * params give, each on a random cell where the board so far keeps one answer
 * with every probe made (`probe/answer.ts`), and `rest` on every other cell:
 * an answer probes can pin down (Black Box's balls). Scattering them at once
 * and keeping a board only where it came out with one answer skews a range
 * toward its fewest, since more hide more cells, and past about twelve on 8x8
 * it found none. */
export interface PinnedSample {
  readonly pinned: {
    readonly value: number;
    readonly from: string;
    readonly to: string;
  };
  readonly rest: number;
}

export interface ScatterSample {
  readonly scatter: {
    readonly value: number;
    readonly share: number;
    readonly apart?: Near;
    /** Each cell takes the value at `share`'s chance, so the count varies
     * from answer to answer: a small board then draws from every picture
     * (Mosaic's 3x3 has 512, and those with four shaded cells, 126). */
    readonly each?: true;
    /** The share is of the cells tried, in a random order, each taken where
     * it may be, so how many are taken varies and a draw always has room
     * (upstream's range.c). */
    readonly tried?: true;
    /** A cell is taken only where the cells not taken stay one group. */
    readonly joinedRest?: true;
  };
  readonly partner?: { readonly value: number; readonly along: Near };
  readonly rest: number;
  /** Whether a row or column holding nothing but `rest` is refused: upstream's
   * Tents rejects one as giving nothing away. */
  readonly noBareLine?: boolean;
  /** Whether a cell a rule breaks at takes the other value, until none does
   * (`deal/climb.ts`, `mended`). */
  readonly mend?: true;
  /** Whether a draw after a refused one keeps what the ladder decided on it
   * (`deal/climb.ts`). */
  readonly climb?: true;
  /** The cells dealt a value before the scatter of `each` draws the rest
   * (Sticks' blocks). */
  readonly first?: FirstCells;
}

/** How many cells a share of `n` is: rounded down, a share written as a
 * decimal never losing a cell to its binary fraction. */
const shareOf = (share: number, n: number): number => Math.floor(share * n + 1e-9);

/** An answer as `sample` draws it on `sp`, or `null` where this draw found no
 * room for every scattered cell or no partner for each, or left a line bare
 * that `noBareLine` refuses. Where each cell is drawn alone, a cell `kept`
 * holds a value keeps it. `elements` are those the answer's values sit on:
 * the cells, or the edges, which keep no distance, partner or line. */
export function sampleAnswer(
  sample: ScatterSample,
  sp: GridSpace,
  rs: RandomState,
  kept: Int16Array | null = null,
  elements: readonly number[] = sp.cells,
): Int16Array | null {
  const { scatter, partner } = sample;
  if (
    elements !== sp.cells &&
    (scatter.apart !== undefined ||
      scatter.joinedRest === true ||
      partner !== undefined ||
      sample.noBareLine === true)
  )
    throw new Error("sample: only a cell keeps a distance, a partner or a line");
  if (scatter.each === true) return eachDrawn(sample, rs, kept, elements);
  if (kept !== null) throw new Error("sample: only a cell drawn alone is kept");
  const g = scattered(scatter, sp, rs, elements);
  if (g === null) return null;
  if (partner !== undefined && !partnered(sp, g, scatter.value, partner, rs))
    return null;
  for (const c of elements) if (g[c] === 0) g[c] = sample.rest;
  if (
    sample.noBareLine === true &&
    sp.lines.some((L) => sp.lineCells[L].every((c) => g[c] === sample.rest))
  )
    return null;
  return g;
}

/** Each cell drawn alone, at the share's chance, a cell `kept` holds a value
 * keeping it. */
function eachDrawn(
  sample: ScatterSample,
  rs: RandomState,
  kept: Int16Array | null,
  elements: readonly number[],
): Int16Array {
  const { scatter } = sample;
  if (scatter.apart !== undefined || sample.partner !== undefined)
    throw new Error("sample: a value at each cell's chance keeps no distance");
  const g = new Int16Array(elements.length);
  // A chance in 2^16, the share's own where it is a half.
  const odds = Math.round(scatter.share * 65536);
  for (const c of elements)
    g[c] =
      kept !== null && kept[c] !== 0
        ? kept[c]
        : randomBits(rs, 16) < odds
          ? scatter.value
          : sample.rest;
  return g;
}

/** The scattered cells' share drawn in a shuffled order, each kept apart and
 * the rest joined where the scatter asks; `null` where it found no room. */
function scattered(
  scatter: ScatterSample["scatter"],
  sp: GridSpace,
  rs: RandomState,
  elements: readonly number[],
): Int16Array | null {
  const n = elements.length;
  const g = new Int16Array(n);
  const order = Int32Array.from(elements);
  const share = shareOf(scatter.share, n);
  // Tried, the share is of the cells tried, and none need be taken.
  let left = scatter.tried === true ? 0 : share;
  let taken = 0;
  for (let i = 0; scatter.tried === true ? i < share : left > 0 && i + left <= n; i++) {
    const which = i + randomUpto(rs, n - i);
    [order[i], order[which]] = [order[which], order[i]];
    const c = order[i];
    if (
      scatter.apart !== undefined &&
      sp[scatter.apart][c].some((o) => g[o] === scatter.value)
    )
      continue;
    g[c] = scatter.value;
    if (
      scatter.joinedRest === true &&
      !restJoined(sp, g, scatter.value, n - taken - 1)
    ) {
      g[c] = 0;
      continue;
    }
    taken++;
    left--;
  }
  return left > 0 ? null : g;
}

/** Give each scattered cell (of `value`) a partner beside it, by a matching;
 * whether every one found one. */
function partnered(
  sp: GridSpace,
  g: Int16Array,
  value: number,
  partner: NonNullable<ScatterSample["partner"]>,
  rs: RandomState,
): boolean {
  // The cells that could partner one, numbered for the matching.
  const room = new Int32Array(g.length).fill(-1);
  const rooms: number[] = [];
  const lists: number[][] = [];
  for (const c of sp.cells) {
    if (g[c] !== value) continue;
    const list: number[] = [];
    for (const o of sp[partner.along][c]) {
      if (g[o] === value) continue;
      if (room[o] < 0) {
        room[o] = rooms.length;
        rooms.push(o);
      }
      list.push(room[o]);
    }
    lists.push(list);
  }
  const paired = matching(
    lists.length,
    rooms.length,
    lists,
    lists.map((l) => l.length),
    rs,
  );
  if (paired.includes(-1)) return false;
  for (const r of paired) g[rooms[r]] = partner.value;
  return true;
}

/** Whether the `count` cells of `g` not holding `value` are one group, side
 * by side. */
function restJoined(
  sp: GridSpace,
  g: Int16Array,
  value: number,
  count: number,
): boolean {
  const start = sp.cells.find((c) => g[c] !== value);
  if (start === undefined) return true;
  const seen = new Uint8Array(g.length);
  seen[start] = 1;
  const stack = [start];
  let reached = 0;
  for (let c = stack.pop(); c !== undefined; c = stack.pop()) {
    reached++;
    for (const o of sp.adj4[c])
      if (!seen[o] && g[o] !== value) {
        seen[o] = 1;
        stack.push(o);
      }
  }
  return reached === count;
}

/** A count a deal reads, a number or the name of a size in `sizes`. */
function countOf(n: number | string, sizes: Readonly<Record<string, number>>): number {
  if (typeof n === "number") return n;
  const v = sizes[n];
  if (v === undefined) throw new Error(`deal: no size ${n} in the params`);
  return v;
}

/**
 * Every row and column holding `count` cells of the value, none within
 * `apart` of another, at random; `null` where the grid has no such answer.
 * A search down the rows, each row's ways in a random order, backing up from
 * a row with none left: the fork's own Star Battle generator's. Two cells of
 * the value are never side by side along a line, so a column takes one at
 * most every other row, which prunes a row that leaves a column too few.
 */
export function sampleLines(
  sample: LinesSample,
  sp: GridSpace,
  sizes: Readonly<Record<string, number>>,
  rs: RandomState,
): Int16Array | null {
  const { w, h } = sp;
  const { value, apart } = sample.lines;
  const count = countOf(sample.lines.count, sizes);
  // Every way to take `count` cells of a row, none side by side.
  const ways: number[][] = [];
  const extend = (from: number, chosen: number[]): void => {
    if (chosen.length === count) {
      ways.push(chosen);
      return;
    }
    for (let x = from; x < w; x++) extend(x + 2, [...chosen, x]);
  };
  extend(0, []);
  // How far apart two cells of rows side by side must be, across.
  const reach = apart === "adj8" ? 1 : 0;
  const held = new Int32Array(w);
  const placed: number[][] = [];
  const fill = (y: number): boolean => {
    if (y === h) return true;
    const above = placed[y - 1] ?? [];
    const left = h - y;
    for (let x = 0; x < w; x++) {
      const room = above.includes(x) ? left - 1 : left;
      if (count - held[x] > Math.ceil(room / 2)) return false;
    }
    const order = ways.filter((row) =>
      row.every(
        (x) => held[x] < count && above.every((a) => a < x - reach || a > x + reach),
      ),
    );
    shuffle(order, rs);
    for (const row of order) {
      for (const x of row) held[x]++;
      placed.push(row);
      if (fill(y + 1)) return true;
      placed.pop();
      for (const x of row) held[x]--;
    }
    return false;
  };
  if (!fill(0)) return null;
  const g = new Int16Array(w * h).fill(sample.rest);
  placed.forEach((row, y) => {
    for (const x of row) g[y * w + x] = value;
  });
  return g;
}

/** The rounds of {@link sampleDominoes}' refill. A greedy fill alone stops
 * at about 36% of the cells in dominoes at any size; 300 rounds reach about
 * 45% in under 10 ms at 10x10, and 1,500 only 48% for five times the cost
 * (measured on Norinori, 2026-11-16). */
const REFILL_ROUNDS = 300;

/**
 * Dominoes at random, no two side by side, packed as densely as
 * {@link REFILL_ROUNDS} rounds of a refill get them: take one domino away,
 * fill the grid again greedily, and keep the result where no fewer come
 * back. `null` where no domino fits.
 *
 * Density is what makes a partition grown round them come right: each of
 * Norinori's regions holds two of their cells, so the denser the dominoes the
 * smaller the regions, and a region's room for other answers grows with its
 * size. Packed so, a 10x10 Easy board deals in under a second where it took a
 * minute and more (2026-11-16). The refill is sen-ltd/norinori's
 * (`inducedMatching`, MIT).
 */
export function sampleDominoes(
  sample: DominoSample,
  sp: GridSpace,
  rs: RandomState,
): Int16Array | null {
  const beside = sp.adj4;
  const held = new Uint8Array(sp.cells.length);
  // A cell is free while neither it nor a cell beside it is held.
  const free = (i: number): boolean =>
    held[i] === 0 && beside[i].every((j) => held[j] === 0);
  /** Dominoes in random order wherever one fits; how many. */
  const fill = (): number => {
    const order = Array.from(sp.cells);
    shuffle(order, rs);
    let placed = 0;
    for (const i of order) {
      if (!free(i)) continue;
      const partners = beside[i].filter(
        (j) => free(j) && beside[j].every((k) => k === i || held[k] === 0),
      );
      if (partners.length === 0) continue;
      held[i] = 1;
      held[partners[randomUpto(rs, partners.length)]] = 1;
      placed++;
    }
    return placed;
  };
  let count = fill();
  for (let round = 0; round < REFILL_ROUNDS && count > 0; round++) {
    const was = held.slice();
    const cells = sp.cells.filter((i) => held[i] === 1);
    const taken = cells[randomUpto(rs, cells.length)];
    // Its partner is the one held cell beside it.
    for (const j of [taken, ...beside[taken]]) held[j] = 0;
    const placed = fill();
    if (placed >= 1) count += placed - 1;
    else held.set(was);
  }
  if (count === 0) return null;
  return Int16Array.from(held, (x) => (x === 1 ? sample.dominoes.value : sample.rest));
}
