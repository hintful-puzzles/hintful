/**
 * The board of a fill game, laid out from its description: the answer's
 * values on the cells, in the description's own values and the space's own
 * order, the one mark a cell may carry, and the clues the board deals. The
 * ladder reads it as it is, so no game translates between its board and the
 * description's (`openspec/changes/a-game-from-its-description-alone`).
 */

import type { Grid } from "../board/grid/index.ts";
import type { RandomState } from "../random/index.ts";
import type { CellMarks } from "../solve/cell-marks.ts";
import { outlineOn, outlineStore } from "../solve/describe-runtime/outline.ts";
import type { wordList } from "../solve/describe-runtime/worded.ts";
import {
  blocks,
  type CalloutMarks,
  type ClueList,
  describedSpace,
  type EdgeGeometry,
  type GridSpace,
  type ListClues,
  type Partition,
  type StatedCallout,
  tilingSpace,
  type Violation,
} from "../solve/describe-runtime.ts";
import { linesHeld, regionsHeld } from "../solve/described-rules.ts";
import type { CompiledLadder } from "../solve/ladder-runtime.ts";
import type { Checked } from "./check.ts";
import { claimedValues } from "./claims.ts";
import type { Grown } from "./deal/context.ts";
import { elementsOf, onlyValues } from "./domain.ts";
import { readBeside } from "./edge-alone.ts";
import type { FillDeal, Given } from "./game-id.ts";
import { partsStore } from "./parts/parts.ts";
import { type FillPlay, isLineValue } from "./play.ts";
import type { Probed } from "./probe.ts";
import { spanReading } from "./spans/spans.ts";
import {
  geometryOfBoard,
  recordedValues,
  startTurned,
  type Turned,
} from "./turning/turning.ts";

/** What an answer not dealt yet is dealt from. */
export interface Undealt {
  readonly dealtFrom: RandomState;
}

/** The name of a kind of clue, or of a dealt partition: a key of
 * {@link Clues}. */
export type ClueKind = string;

/** A board's clues by kind, a list kind's as lists (Pattern's runs), its
 * dealt partitions by name, the sizes its params give beyond the grid's
 * (Star Battle's `stars`), and a clue at the board with fields, its `n`
 * entries a field (Boats' fleet): a compiled module's `Dealt`. */
export type Clues = {
  readonly [K in ClueKind]: ClueList | ListClues | Partition | number | FieldClue;
};

/** A clue at the board with fields: `n` entries, each field a list of them,
 * a list field's entries each a list (Crossing's digits, a trail's places). */
export interface FieldClue {
  readonly n: number;
  readonly [field: string]:
    | number
    | readonly number[]
    | readonly Int32Array[]
    | readonly (readonly number[])[];
}

/** Whether a kind's clues are a clue at the board's records, not a list. */
export const isFieldClue = (x: ClueList | FieldClue): x is FieldClue =>
  !(x.at instanceof Int32Array);

/** The clues of kind `kind`, which the caller knows is a clue kind and not a
 * partition. */
export const listOf = (dealt: Clues, kind: ClueKind): ClueList =>
  dealt[kind] as ClueList;

/** What a fill game's compiled module offers the engine. Its functions are
 * methods, or a method's type: each takes the module's own `Dealt`, which a
 * function-typed property would refuse as narrower than {@link Clues}. */
export interface FillModule {
  /** The square `c`'s value `d` links it to, -1 for none, on a board of
   * linked chains (`play.follow`). */
  toOf?(sp: GridSpace, dealt: Clues, c: number, d: number): number;
  /** The clue kind the player uncovers a clue at a time (`probe.ts`). */
  readonly probed?: Probed;
  /** Where it is probed by rows (`row-probe.ts`), what a row's record holds
   * beside it, against the whole answer `g`. */
  scoreRow?(
    g: ArrayLike<number>,
    sp: GridSpace,
    dealt: Clues,
    row: readonly number[],
  ): Readonly<Record<string, number | readonly number[]>>;
  /** The clues a whole board of values `g` deals, which a probe reads the
   * answer's by. */
  deriveClues?(
    g: ArrayLike<number>,
    sp: GridSpace,
    grown: Grown,
    given: Given,
    pick?: (n: number) => number,
  ): Clues;
  /** The clues read off the dealt ones as a board loads (`deal.spelled`). */
  spelled?(sp: GridSpace, dealt: Clues): Clues;
  /** The lists a board deals a word from (`deal.sample.word`), which bring
   * their data with them. */
  readonly wordList?: typeof wordList;
  /** The words a dictionary lists of `n` letters, and the records the marks
   * still allow (`play.dictionary`, `word-panel.ts`). */
  readonly commonWords?: (n: number) => readonly string[];
  dictionaryFits?(marks: CellMarks, sp: GridSpace, dealt: Clues): readonly number[];
  /** The sort of element the answer's values sit on: a cell, or the edge
   * between two cells side by side. */
  readonly answerSort: "cell" | "edge";
  /** Which squares an edge joins, where not only those side by side (`king`,
   * corner to corner too). */
  readonly edgeGeometry?: EdgeGeometry;
  /** The units no value repeats in, those of every variation. */
  readonly units: readonly string[];
  /** The unit each variation adds, by the unit's name: a board has it only
   * where the variation is on (Solo's X, the diagonals). */
  readonly unitVariations?: Readonly<Record<string, string>>;
  /** The partition among the units: its name, and where the sizes fix it,
   * its blocks' width and height, each a number or a size the params give
   * (`blocks(r, c)`). A board that deals it reads it off its clues, which a
   * board with blocks does under a ruleset that deals it (Solo's Jigsaw). */
  readonly boxes?: {
    readonly name: string;
    readonly blocks?: readonly [number | string, number | string];
    /** The variation under which a board with blocks deals them instead. */
    readonly dealtBy?: string;
  };
  readonly tiers: readonly string[];
  /** How the board is played: where `dealt` names a clue kind at a cell,
   * the cell is dealt holding it. */
  readonly play?: FillPlay;
  /** The values element `c` of the answer's sort may hold, as a bitmask
   * (bit `d`). */
  domainOf(sp: GridSpace, cl: Clues, c: number): number;
  /** Where the answer's values pass what a mask holds (`wide: true`):
   * `domainOf` answers for none, `holds` says whether element `c` may hold
   * `d`, and `mostAt` the most it may. */
  readonly wideDomain?: boolean;
  domainHolds?(sp: GridSpace, cl: Clues, c: number, d: number): boolean;
  domainMost?(sp: GridSpace, cl: Clues, c: number): number;
  /** Where the answer has a value a unit may hold more than once (Salad's
   * empty square): it, and how many times each unit holds it. */
  repeatOf?(
    sp: GridSpace,
    cl: Clues,
  ): { readonly value: number; readonly times: number };
  /** The answer check and the violations, a variation's rules where
   * `variations` has it on: a module with none takes no such argument. */
  isAnswer(
    g: ArrayLike<number>,
    sp: GridSpace,
    cl: Clues,
    variations: readonly string[],
  ): boolean;
  violations(
    g: ArrayLike<number>,
    sp: GridSpace,
    cl: Clues,
    variations: readonly string[],
    /** The values each element may still hold, where the rules read them. */
    cands?: ArrayLike<number>,
  ): Violation[];
  /** Where the description states callouts, each as stated, and what each
   * marks. */
  readonly CALLOUTS?: readonly StatedCallout[];
  /** The sorts besides squares a technique's step marks. */
  readonly MARKED_SORTS?: readonly string[];
  callouts?(
    g: ArrayLike<number>,
    sp: GridSpace,
    cl: Clues,
    variations: readonly string[],
  ): (CalloutMarks | null)[];
  /** Where the checks read the cells' marks (the element each names, `-1`
   * for none): whether those of a whole board hold of it. */
  marksHold?(
    g: ArrayLike<number>,
    sp: GridSpace,
    cl: Clues,
    variations: readonly string[],
    mark: ArrayLike<number>,
  ): boolean;
  /** Whether the marks naming a clue (the clue each cell names, `-1` for
   * none) hold together of the whole answer `g`: the mark's `means`, by
   * which Check & Save judges each. */
  markHolds?(
    g: ArrayLike<number>,
    sp: GridSpace,
    cl: Clues,
    marks: ArrayLike<number>,
  ): boolean;
  /** Whether the mark on cell `c` may stand on the values `g`: the mark's
   * `while`. A mark with none stands on any. */
  markWhile?(g: ArrayLike<number>, sp: GridSpace, cl: Clues, c: number): boolean;
  /** What each other square of a part played whole (`play.whole`) holds
   * once one holds `d`. */
  wholeOthers?(d: number): number;
  /** The features of value `d` (`play.numbers.features`), bit `k` feature
   * `k`'s. */
  featuresOf?(d: number): number;
  /** Whether cell `c` is washed on the values `g` (`play.wash`): an open one
   * then reads as the secondary value, which a piece there would break. */
  washed?(g: ArrayLike<number>, sp: GridSpace, cl: Clues, c: number): boolean;
  /** Whether a wall is drawn across edge `e` on the values `g`
   * (`play.walls`). */
  walled?(g: ArrayLike<number>, sp: GridSpace, cl: Clues, e: number): boolean;
  /** Whether cell `c` is shaded finished on the values `g`
   * (`play.finished`). */
  finishedCell?(g: ArrayLike<number>, sp: GridSpace, cl: Clues, c: number): boolean;
  /** On an answer on the edges whose primary value is a wall
   * (`play.closed`): whether the group of cells `G`, in reading order, that
   * the walls close off is a single region whatever its open edges hold. */
  oneRegion?(G: readonly number[], sp: GridSpace, cl: Clues): boolean;
  /** Where a mark narrows the answer from off its elements (`marks` with an
   * `of`, on `edge`, or on `cell` where the player places it), every meaning
   * it starts with, as a mask, and what it sits on where that is not the
   * edges. */
  readonly edgeMarkValues?: number;
  readonly edgeMarkOn?: string;
  /** The count the corner notes' mark gives angle `a` on the values `g`
   * (`play.noted`), by which Check & Save judges a note. */
  notedOf?(g: ArrayLike<number>, sp: GridSpace, cl: Clues, a: number): number;
  /** Whether the tie across edge `e` (`play.tie`) holds of the whole answer
   * `g`, by which Check & Save judges it. */
  tieHolds?(g: ArrayLike<number>, sp: GridSpace, cl: Clues, e: number): boolean;
  /** Each highlight's test (`play.highlights`), in their order: whether it
   * holds at cell `c` on the values `g`. */
  readonly highlighted?: readonly {
    holds(g: ArrayLike<number>, sp: GridSpace, cl: Clues, c: number): boolean;
  }["holds"][];
  /** The lines square `c` takes, where each square's clues say
   * (`play.lines.takes`). */
  takesOf?(sp: GridSpace, cl: Clues, c: number): number;
  /** The lines that leave the board at square `c` (`play.lines.exits`). */
  exitsOf?(sp: GridSpace, cl: Clues, c: number): number;
  /** Whether one line runs through the board's numbers in order
   * (`play.trace.redraws.ordered`). */
  ordersLines?(sp: GridSpace, cl: Clues): boolean;
  /** Whether record `k` of the list beneath the board (`play.list`) holds of
   * the values `g` as placed, which strikes it. */
  recordHolds?(g: ArrayLike<number>, sp: GridSpace, cl: Clues, k: number): boolean;
  /** The ordered cells each record of the list is read along, which typing
   * goes along (`play.along`, `along.ts`). */
  recordSites?(sp: GridSpace, cl: Clues): Int32Array[];
  /** The sizes the description reads off the board's clues (`sizes`' `of`),
   * which join what the board is dealt. */
  readSizes?(sp: GridSpace, cl: Clues): Readonly<Record<string, number>>;
  /** The deal, whose partition divided by drawn sizes, where it has one,
   * bounds the keypad of a domain that is a part's numbers. */
  readonly deal?: FillDeal;
  /** The squares a sampled tour may go to from each (`sample.tour.step`), read
   * with the sizes: a path's neighbors on a board numbered along one. */
  tourSteps?(sp: GridSpace, cl: Clues): number[][];
}

/** The stored grid of a board of `module`'s that the params `p` ask for:
 * the params' own size, its outline's store, or a board of parts' row of
 * parts. */
export function boardSizeOf(
  module: FillModule,
  p: {
    w: number;
    h: number;
    sizes?: Readonly<Record<string, number>>;
    variations?: readonly string[];
  },
): { w: number; h: number } {
  const parts = module.deal?.parts;
  if (parts !== undefined) return partsStore(parts, p.sizes ?? {});
  const outline = module.deal?.outline;
  if (outline === undefined) return { w: p.w, h: p.h };
  return outlineStore(outlineOn(outline, p.sizes ?? {}, p.variations ?? []), p.w, p.h);
}

/** The board's values with each wall of a claim not yet settled read as
 * none (`claims.ts`) and each open washed cell as the secondary value, as
 * the rules and the live errors read them; the values themselves where
 * neither changes one. */
export function washedValues(module: FillModule, board: FillBoard): Int16Array {
  const { washed } = module;
  const secondary = module.play?.secondary;
  const values = claimedValues(module, board, () => spaceOf(module, board));
  if (washed === undefined || secondary === undefined) return values;
  const sp = spaceOf(module, board);
  return Int16Array.from(values, (v, c) =>
    v === 0 && washed(values, sp, board.dealt, c) ? secondary : v,
  );
}

/** The board's values as the rules and the live errors read them: each wall
 * of a claim not yet settled as none (`claims.ts`), each open washed cell as
 * the secondary value, and each open edge inside a closed group as none
 * ({@link heldValues}). */
export function ruledValues(module: FillModule, board: FillBoard): Int16Array {
  if (module.play?.spans !== undefined) return spanReading(module, board).values;
  if (module.play?.turns !== undefined) return recordedValues(module, board);
  return heldValues(module, board, washedValues(module, board));
}

/** The lines each square of a board of lines (`play.lines`) can have on the
 * board: what it takes less those leaving the board there, and none where the
 * player marked it to hold none. */
export function takesAt(module: FillModule, board: FillBoard): (c: number) => number {
  const { takesOf, exitsOf } = module;
  const stated = module.play?.lines?.takes;
  if (takesOf === undefined && stated === undefined)
    throw new Error("play lines: no lines a square takes");
  const sp = spaceOf(module, board);
  const none = module.play?.secondary;
  return (c) =>
    board.squares?.[c] === none
      ? 0
      : (takesOf?.(sp, board.dealt, c) ?? (stated as number)) -
        (exitsOf?.(sp, board.dealt, c) ?? 0);
}

/**
 * The values `g` with what a board reads of an open edge and no technique
 * need state: beside a value held alone (`play.alone`), the blank value; on a
 * board of lines (`play.lines`), none at a square holding all the lines it
 * can have, and none anywhere once a piece is complete where the lines are
 * one; on
 * a board whose closed groups are regions (`play.closed`), each open edge
 * inside a group the walls close off as the secondary value, none, since no
 * answer has a wall there. `g` itself where none changes, and a copy where
 * one does.
 */
export function heldValues<G extends Uint8Array | Int8Array | Int16Array>(
  module: FillModule,
  board: FillBoard,
  g: G,
): G | Int16Array {
  const { oneRegion } = module;
  const wall = module.play?.primary;
  const none = module.play?.secondary;
  const alone = module.play?.alone;
  const blank = module.play?.blank;
  const lines = module.play?.lines;
  if (lines !== undefined && wall !== undefined && none !== undefined) {
    if (!g.includes(0)) return g;
    // Here the left button's value is a line, not a wall (`checkTakes`).
    const sp = spaceOf(module, board);
    const { exitsOf } = module;
    return linesHeld(
      Int16Array.from(g),
      sp,
      (v) => isLineValue(module.play ?? {}, v),
      none,
      {
        takes: takesAt(module, board),
        one: lines.one === true,
        leaves: exitsOf && ((c) => exitsOf(sp, board.dealt, c) > 0),
      },
    );
  }
  if (alone !== undefined && blank !== undefined)
    return readBeside(spaceOf(module, board), g, alone, blank);
  if (oneRegion === undefined || wall === undefined || none === undefined) return g;
  if (!g.includes(0)) return g;
  const sp = spaceOf(module, board);
  return regionsHeld(
    Int16Array.from(g),
    sp,
    (G) => oneRegion(G, sp, board.dealt),
    wall,
    none,
  );
}

/** The values `g` decide in full, each open edge inside a closed group read
 * as none ({@link heldValues}), or `null` where a cell is still open. A
 * ladder that has placed every wall has then finished, though it opened no
 * edge inside a region, as the player who drew them has won. */
export function decidedValues<G extends Uint8Array | Int8Array | Int16Array>(
  module: FillModule,
  board: FillBoard,
  g: G,
): G | Int16Array | null {
  const held = heldValues(module, board, g);
  return held.includes(0) ? null : held;
}

/** A fill module with its ladder, as `describedLadder` reads it. Its ids are
 * any string, and a technique runs as a rung or on a cell by the list its id
 * is in (Light Up's bulb shines as it is placed), which `describedLadder`
 * reads apart; the type cannot say so for an id that is any string. */
export type LadderedFillModule = FillModule &
  Pick<CompiledLadder<string, never>, "ladder"> & {
    /** The scales it grades on besides `tiers`, each its tiers lowest first
     * (Solo's killer scale). */
    readonly scales?: Readonly<Record<string, readonly string[]>>;
    readonly placing: readonly {
      readonly id: string;
      readonly variation?: string;
    }[];
    readonly striking: readonly {
      readonly id: string;
      readonly variation?: string;
    }[];
    /** Each of the description's own techniques: whether it reads the
     * clues; the terms its firings say that name slots, which its words mark
     * in the margin beyond a line's end, and those that name a clue, by its
     * kind, which they mark where it is drawn; whether it places reading no notes,
     * so the walk offers it before they are set up; whether its steps
     * strike a value each, from every square it strikes it in, or a cell
     * each, its words being one cell's; whether it concludes a truth alone,
     * placing and striking nothing, so it is never a step; the one
     * rung its steps are recorded under, where that is not its id; and the
     * kind of rule it was placed as, by which the walk knows its own
     * singles. */
    readonly techniques: Readonly<
      Record<
        string,
        {
          readonly dealt: boolean;
          readonly kind?: string;
          readonly slotTerms?: readonly string[];
          readonly clueTerms?: Readonly<Record<string, string>>;
          /** And the mark roles that hold clues, by the kind. */
          readonly clueMarks?: Readonly<Record<string, string>>;
          readonly leads?: boolean;
          readonly byValue?: boolean;
          readonly byCell?: boolean;
          readonly whole?: boolean;
          readonly check?: boolean;
          readonly rung?: string;
        }
      >
    >;
  };

export interface FillBoard {
  readonly w: number;
  readonly h: number;
  readonly dealt: Clues;
  /** The variations on, by name: the params', which no move changes. */
  readonly variations: readonly string[];
  /** Each element's value, the description's, 0 where it has none: an
   * element of the answer's sort (`elementsOf`), numbered as the space
   * numbers it. */
  readonly values: Int16Array;
  /** The answer the desc holds, on a board whose clues do not give it
   * (`segments/held.ts`): what the board is judged by, which no technique,
   * hint or live error reads. `null` where the clues give the answer. */
  readonly held: Int16Array | null;
  /** On a board whose answer is dealt at the first probe (`first-deal.ts`)
   * and is not probed yet, what it is dealt from; `null` once it is, and on
   * every other board. */
  readonly undealt: Undealt | null;
  /** The cell the held answer was dealt round, which the board's desc then
   * names; `null` where it was dealt round none. */
  readonly first: number | null;
  /** What the last change said of the board, where it was a check
   * (`check.ts`); `null` otherwise. */
  readonly checked: Checked | null;
  /** The squares the last probe died on (`probe.ts`), until the board next
   * changes; `null` otherwise. */
  readonly dead: readonly number[] | null;
  /** On a board probed by rows, the squares the last row held over into the
   * next; none on every other board. */
  readonly kept: readonly number[];
  /** 1 where the element's domain leaves it one value, placed as the board
   * is dealt: no edit changes it. */
  readonly fixed: Uint8Array;
  /** The element each cell's mark names, `-1` where it has none. */
  readonly mark: Int32Array;
  /** Each open cell's candidate notes, bit `v` for value `v`, where the board
   * keeps them (`play.notes`, `notes.ts`); `null` where it keeps none. The
   * ladder never reads them. */
  readonly pencil: Int32Array | null;
  /** On a board of spans (`play.spans`), for each edge one more than the
   * most lines the player lets its span carry, 0 where they set no limit;
   * `null` on a board that keeps none. */
  readonly limits: Uint8Array | null;
  /** On a board on a tiling with corner notes (`play.noted`), for each angle
   * the counts the player's note leaves open, a mask of 0, 1 and 2, 0 where
   * there is none (`tiling/notes.ts`); `null` on a board that keeps none. */
  readonly corners: Uint8Array | null;
  /** On such a board with pair notes, the relation noted of each pair of
   * edges, by `pairKey`; `null` on a board that keeps none. */
  readonly pairs: ReadonlyMap<number, number> | null;
  /** 1 an edge the player tied (`play.tie`, `tie-notes.ts`), by the space's own
   * numbering; `null` on a board that keeps none. The ladder never reads
   * them. */
  readonly tie: Uint8Array | null;
  /** Of each clue kind the player may mark done (`play.done`, `clues-done.ts`),
   * 1 a clue they marked, by its index in the kind's list. */
  readonly done: Readonly<Record<string, Uint8Array>>;
  /** The player's mark on each square beside an answer on the edges
   * (`play.squares`), 0 where it has none; `null` on a board that keeps
   * none. */
  readonly squares: Uint8Array | null;
  /** On a square board the player divides (`play.dividers`, `dividers.ts`),
   * for each line the line its divider waits for, `-1` where it has none;
   * `null` on a board that keeps none. */
  readonly dividers: Int32Array | null;
  /** On a square board whose lines the player orders (`play.order`,
   * `order.ts`), the line drawn at each place, rows and columns alike;
   * `null` on a board that keeps none, and on the view of one drawn in its
   * order. */
  readonly order: Int32Array | null;
  /** On a board of linked chains (`play.follow`, `follow.ts`), each square's
   * number, derived from its links and the numbers it showed before; `null`
   * on any other board. */
  readonly chain: Int32Array | null;
  /** On a board numbered along one path (`play.sequence`), the lines the
   * player drew between squares (`sequence.ts`); `null` on any other. */
  readonly joins: ReadonlySet<number> | null;
  /** On a board of turned pieces (`play.turns`, `turning.ts`), each square's
   * wires and lock; `null` on any other. */
  readonly turned: Turned | null;
  /** On a board on a tiling (`tessellation.ts`), its grid, which every state
   * of one game shares; absent on a board of squares. */
  readonly tiling?: Grid;
}

/** What a board's space is built from: its stored size, its clues, among
 * them the sizes its params give beyond the grid's, and its variations. */
export interface SpaceOf {
  readonly w: number;
  readonly h: number;
  readonly dealt: unknown;
  readonly variations: readonly string[];
  readonly tiling?: Grid;
}

/** Each module's units by the variations on, kept, since a space is found
 * again by its units' identity first. */
const unitsKept = new WeakMap<object, Map<string, readonly string[]>>();

/** The space a board of `module`'s is read on: the units its variations
 * have, its boxes cut as its sizes say. */
export function spaceOf(module: FillModule, b: SpaceOf): GridSpace {
  // A tiling's space is its grid's alone: it has no lines or partitions.
  if (b.tiling !== undefined) return tilingSpace(b.tiling);
  // So are turned pieces' squares, wrapping or not.
  if (module.play?.turns !== undefined) return geometryOfBoard(module, b).sp;
  const by = module.unitVariations;
  let units = module.units;
  if (by !== undefined) {
    let kept = unitsKept.get(module);
    if (kept === undefined) {
      kept = new Map();
      unitsKept.set(module, kept);
    }
    const key = b.variations.join();
    const known = kept.get(key);
    if (known === undefined) {
      units = module.units.filter(
        (u) => by[u] === undefined || b.variations.includes(by[u]),
      );
      kept.set(key, units);
    } else units = known;
  }
  const { boxes } = module;
  if (boxes === undefined)
    return describedSpace(units, b.w, b.h, [], module.edgeGeometry);
  const sizes = b.dealt as Readonly<Record<string, unknown>>;
  const dealt = sizes[boxes.name] as Partition | undefined;
  if (dealt !== undefined) return describedSpace(units, b.w, b.h, dealt.cells);
  // Before the deal divides it, a board has no boxes yet.
  if (
    boxes.blocks === undefined ||
    (boxes.dealtBy !== undefined && b.variations.includes(boxes.dealtBy))
  )
    return describedSpace(units, b.w, b.h);
  const [bw, bh] = boxes.blocks.map((a) => {
    const v = typeof a === "number" ? a : sizes[a];
    if (typeof v !== "number") throw new Error(`boxes: no size ${a} on the board`);
    return v;
  });
  if (bw * bh !== b.w || b.w !== b.h)
    throw new Error(`boxes: blocks ${bw} by ${bh} do not tile a ${b.w}x${b.h} board`);
  return describedSpace(units, b.w, b.h, blocks(bw, bh));
}

/** The space a board of the params `p` is read on, before it is dealt. */
export const paramSpaceOf = (
  module: FillModule,
  p: {
    w: number;
    h: number;
    sizes?: Readonly<Record<string, number>>;
    variations?: readonly string[];
  },
): GridSpace =>
  spaceOf(module, {
    ...boardSizeOf(module, p),
    dealt: p.sizes ?? {},
    variations: p.variations ?? [],
  });

/** A fresh `w` by `h` board on the clues `dealt` with `variations` on, each
 * element its domain leaves one value, and each cell the `play.dealt` kind
 * sits at, holding it. */
export function newBoard(
  module: FillModule,
  w: number,
  h: number,
  dealt: Clues,
  variations: readonly string[] = [],
  tiling?: Grid,
): FillBoard {
  const sp =
    tiling !== undefined
      ? tilingSpace(tiling)
      : module.play?.turns !== undefined
        ? geometryOfBoard(module, { w, h, dealt }).sp
        : describedSpace(module.units, w, h, [], module.edgeGeometry);
  if (module.readSizes !== undefined)
    dealt = { ...dealt, ...module.readSizes(sp, dealt) };
  const elements = elementsOf(module, sp);
  const values = new Int16Array(elements.length);
  const oneValue = onlyValues(module, sp, dealt);
  const fixed = new Uint8Array(elements.length);
  for (const c of elements) {
    const only = oneValue(c);
    if (only === 0) continue;
    // A square with one square to link to is the player's to link; only one
    // that links nowhere is held from the start.
    if (module.play?.follow !== undefined && module.toOf?.(sp, dealt, c, only) !== -1)
      continue;
    values[c] = only;
    fixed[c] = 1;
  }
  const kind = module.play?.dealt ?? module.play?.sequence?.number;
  if (kind !== undefined) {
    const given = dealt[kind] as ClueList;
    given.at.forEach((c, k) => {
      values[c] = given.v[k];
      fixed[c] = 1;
    });
  }
  const noted = module.play?.tiling?.noted;
  return {
    w,
    h,
    dealt,
    variations,
    held: null,
    undealt: null,
    first: null,
    checked: null,
    dead: null,
    kept: [],
    values,
    fixed,
    mark: new Int32Array(sp.cells.length).fill(-1),
    ...(tiling === undefined ? {} : { tiling }),
    pencil:
      module.play?.notes !== true
        ? null
        : notesDealtFull(module)
          ? Int32Array.from({ length: w * h }, (_, c) =>
              values[c] === 0 ? module.domainOf(sp, dealt, c) : 0,
            )
          : new Int32Array(w * h),
    limits: module.play?.spans === undefined ? null : new Uint8Array(sp.edges.length),
    corners: noted?.corners === true ? new Uint8Array(sp.angles.length) : null,
    pairs: noted?.pairs === true ? new Map() : null,
    tie: module.play?.tie === undefined ? null : new Uint8Array(sp.edges.length),
    squares: module.play?.squares === undefined ? null : new Uint8Array(w * h),
    done: Object.fromEntries(
      Object.keys(module.play?.done ?? {}).map((k) => [
        k,
        new Uint8Array(listOf(dealt, k).at.length),
      ]),
    ),
    dividers: module.play?.dividers === true ? new Int32Array(w).fill(-1) : null,
    chain: module.play?.follow === undefined ? null : new Int32Array(w * h),
    joins: module.play?.sequence === undefined ? null : new Set(),
    turned: module.play?.turns === undefined ? null : startTurned(dealt),
    order:
      module.play?.order === true ? Int32Array.from({ length: w }, (_, i) => i) : null,
  };
}

/** Whether the player writes rows and never places a value: the board's
 * candidate notes are then their own record of what each square can still be,
 * full as dealt and narrowed only by them. */
export const writesRows = (module: {
  readonly probed?: { readonly row?: string };
}): boolean => module.probed?.row !== undefined;

/** Whether the board's notes are dealt full: kept so as values are placed
 * (`play.fullNotes`), or beside rows. A square left no note is then one the
 * player emptied, and never one not yet noted. */
export const notesDealtFull = (module: {
  readonly play?: { readonly fullNotes?: true };
  readonly probed?: { readonly row?: string };
}): boolean => module.play?.fullNotes === true || writesRows(module);

/** The board as dealt: its fixed cells alone, and no marks, notes, clues
 * marked done, dividers or order of the player's. */
export function asDealt(board: FillBoard): FillBoard {
  return {
    ...board,
    values: Int16Array.from(board.values, (v, c) => (board.fixed[c] ? v : 0)),
    mark: new Int32Array(board.mark.length).fill(-1),
    pencil: board.pencil === null ? null : new Int32Array(board.pencil.length),
    limits: board.limits === null ? null : new Uint8Array(board.limits.length),
    corners: board.corners === null ? null : new Uint8Array(board.corners.length),
    pairs: board.pairs === null ? null : new Map(),
    tie: board.tie === null ? null : new Uint8Array(board.tie.length),
    squares: board.squares === null ? null : new Uint8Array(board.squares.length),
    done: Object.fromEntries(
      Object.entries(board.done).map(([kind, flags]) => [
        kind,
        new Uint8Array(flags.length),
      ]),
    ),
    dividers: board.dividers === null ? null : board.dividers.slice().fill(-1),
    order: board.order === null ? null : board.order.map((_, i) => i),
    joins: board.joins === null ? null : new Set(),
  };
}
