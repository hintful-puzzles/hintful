/**
 * A fill game's search tier: where its last tier is named Unreasonable, a
 * board of that tier is one the ladder stops short of and a search by trial
 * and error over the ladder proves has one answer
 * (`engine/solve/answer-search.ts`). The search is the engine's, so the
 * description states only the tier's name. Solve and the mistake check of
 * such a game go by the search's answer at every tier.
 */

import { shuffle } from "../board/shuffle.ts";
import { SEARCH_TIER } from "../contract/difficulty.ts";
import type { RandomState } from "../random/index.ts";
import { type Answer, answerCache, solvedPositions } from "../solve/answer-search.ts";
import type { CellMarks } from "../solve/cell-marks.ts";
import type { ClueList, GridSpace, Partition } from "../solve/describe-runtime.ts";
import { ladderTechniques, runLadder } from "../solve/ladder-runtime.ts";
import { aimBranch } from "./aim-search.ts";
import {
  asDealt,
  decidedValues,
  type FillBoard,
  heldValues,
  type LadderedFillModule,
  spaceOf,
} from "./board.ts";
import type { FillDeal } from "./game-id.ts";
import { capsOf, isAnswerOf, marksOf } from "./solving.ts";

/** A fill module as the search reads it: its ladder, where clues are
 * numbers on their cells the cells each reads, and its deal's partitions. */
export type SearchedFillModule<C> = LadderedFillModule<C> &
  NumberedModule & {
    readonly deal?: FillDeal;
    /** Of a probed clue kind: the open element the meanings of most of its
     * clues stop at, or -1. */
    waitsAt?(g: ArrayLike<number>, sp: GridSpace, cl: C): number;
  };

/** The clue kinds written as numbers on their cells, and the cells each
 * number's meaning reads (`clueCells_<kind>`): its block, which a plain
 * number (`play.plain`) has none of. */
export interface NumberedModule {
  readonly numbers?: readonly string[];
  readonly clueCells?: Readonly<
    Partial<Record<string, (sp: GridSpace, at: number) => readonly number[]>>
  >;
}

/** Whether the module's last tier is the search's. */
export const searches = (module: { readonly tiers: readonly string[] }): boolean =>
  module.tiers.at(-1) === SEARCH_TIER;

/**
 * The positions a search may try before it gives up, each a cell assumed one
 * way and the ladder run from it. It decides which boards of the tier exist:
 * one that needs more is thrown away when dealing and refused when pasted. A
 * dealt board needs `DEALING_BUDGET` at most, so the rest is room for a
 * pasted one. Mosaic's, measured 2026-10-11: running it out on a board with
 * half its clues gone takes 0.06 s at 30x30 and 0.2 s at 100x100.
 */
const SEARCH_BUDGET = 2_000;

/** The groups of cells a search assumes in: each number's cells, its block,
 * and each part of a dealt partition. */
function groupsOf<C>(
  module: SearchedFillModule<C>,
  board: FillBoard<C>,
  sp: GridSpace,
): (readonly number[])[] {
  const out: (readonly number[])[] = [];
  const { clueCells } = module;
  for (const kind of module.numbers ?? []) {
    const cellsOf = clueCells?.[kind];
    if (cellsOf === undefined) continue;
    for (const c of (board.dealt[kind as keyof C] as ClueList).at)
      out.push(cellsOf(sp, c));
  }
  // A turned piece's sides, so the search fills the squares nearest settled.
  if (module.play?.turns !== undefined)
    for (const c of sp.cells) out.push(sp.cellEdges[c]);
  // A partition a variation deals is absent from a board it is off on.
  for (const kind of module.deal?.partitions ?? [])
    out.push(...((board.dealt[kind as keyof C] as Partition | undefined)?.cells ?? []));
  return out;
}

/** The open cell with the fewest values left to assume, the first such in
 * reading order, or -1 where none is open. */
function fewestLeft(m: CellMarks): number {
  let at = -1;
  let fewest = Number.POSITIVE_INFINITY;
  for (let c = 0; c < m.grid.length; c++) {
    if (m.grid[c] !== 0) continue;
    const left = m.candCount(c);
    if (left < fewest) {
      fewest = left;
      at = c;
    }
  }
  return at;
}

/** Where a search starts, how far the ladder runs, and in what order it
 * tries a cell's values. */
interface SearchFrom {
  /** The values to start from; the board as dealt where absent. */
  readonly start?: Int16Array;
  /** The ladder's cap; the whole ladder below a search tier where absent. */
  readonly cap?: number;
  readonly budget?: number;
  /** The techniques the ladder keeps, by id; all of them where absent. */
  readonly techniques?: ReadonlySet<string>;
  /** The value cell `c` is assumed to hold last, so another answer is met
   * before one that has it; the domain's order where absent. */
  readonly last?: (c: number) => number;
  /** Where given, a cell's values are tried in a random order: a search
   * that finds an answer to deal (`sample: { search: true }`). */
  readonly random?: RandomState;
}

/** What a search reads in choosing what to assume. */
interface Assuming<C> {
  readonly module: SearchedFillModule<C>;
  readonly board: FillBoard<C>;
  readonly sp: GridSpace;
  readonly groups: readonly (readonly number[])[];
  readonly from: SearchFrom;
}

/** The open cell a stuck position `m` is branched on, or -1 where none is
 * open. */
function assumedCell<C>(m: CellMarks, cx: Assuming<C>): number {
  const values = m.grid;
  let at = cx.module.waitsAt?.(values, cx.sp, cx.board.dealt) ?? -1;
  let fewest = at < 0 ? Number.POSITIVE_INFINITY : 0;
  for (const group of cx.groups) {
    let open = 0;
    for (const d of group) if (values[d] === 0) open++;
    if (open === 0 || open >= fewest) continue;
    fewest = open;
    at = group.find((d) => values[d] === 0) as number;
  }
  if (at >= 0) return at;
  // A random search draws an answer to deal, and takes the first.
  return cx.from.random === undefined ? fewestLeft(m) : values.indexOf(0);
}

/** The values cell `at` is assumed to hold, in the order they are tried. */
function assumedValues<C>(m: CellMarks, at: number, cx: Assuming<C>): number[] {
  const { from } = cx;
  const vs: number[] = [];
  for (let d = cx.module.domainOf(cx.sp, cx.board.dealt, at); d !== 0; d &= d - 1) {
    const v = 31 - Math.clz32(d & -d);
    if (m.has(at, v)) vs.push(v);
  }
  if (from.random !== undefined) shuffle(vs, from.random);
  const last = from.last?.(at);
  if (last !== undefined && vs.includes(last))
    vs.sort((a, b) => (a === last ? 1 : b === last ? -1 : 0));
  return vs;
}

/**
 * The positions a search by trial and error over the ladder solves, up to
 * `limit`, or `null` where the budget ran out first. Where the ladder stops,
 * an open cell is assumed each value its domain allows. The cell is the
 * first open one of the group with the fewest open, where either way is
 * likeliest to settle the rest of it; with no group open, the open cell with
 * the fewest values left, or in a random search the first.
 *
 * A branch forks its parent's marks, so its ladder goes on from where the
 * parent's stopped, what it struck included, and not from the values alone:
 * a search solved each position afresh took over a third of Light Up's
 * 12x16 Unreasonable deal (2026-11-23), and the hand-written search it
 * replaced forked as well.
 */
export function searchedPositions<C>(
  module: SearchedFillModule<C>,
  board: FillBoard<C>,
  from: SearchFrom,
  limit: number,
): Int16Array[] | null {
  const cap = from.cap ?? module.tiers.length - 2;
  const dealt = asDealt(board);
  const sp = spaceOf(module, board);
  const groups = groupsOf(module, board, sp);
  const root = marksOf(
    module,
    from.start === undefined ? dealt : { ...dealt, values: from.start },
  );
  const { placing, striking } = root.marks;
  const { techniques } = from;
  const entries =
    techniques === undefined
      ? root.entries
      : root.entries.filter((e) => techniques.has(e.id as string));
  const fork = (m: CellMarks): CellMarks => {
    const next = m.fork();
    next.placing = placing;
    next.striking = striking;
    return next;
  };
  const chains = module.play?.follow !== undefined;
  const aims = aimBranch(module, board, sp, fork, {
    ...(from.last === undefined ? {} : { last: from.last }),
    ...(from.random === undefined ? {} : { random: from.random }),
  });
  /** A solved position's values, each open edge inside a region none. */
  const valuesOf = (m: CellMarks | null): Int16Array =>
    Int16Array.from(m === null ? [] : (decidedValues(module, board, m.grid) ?? m.grid));
  const found = solvedPositions<CellMarks | null, Int16Array>(
    {
      // Marks the dealt values already contradict are a position with no
      // answer.
      start: root.ok ? root.marks : null,
      deduce(m) {
        if (m === null) return "contradiction";
        if (runLadder(m, ladderTechniques(m, entries, capsOf(module, cap), {})))
          return "contradiction";
        const decided = decidedValues(module, board, m.grid);
        // A rule the open position already breaks is broken on every
        // completion of it (`violations`), where the ladder may have no
        // technique that sees it: a group past its size. A board of linked
        // chains is not asked: each read of a chain still open throws, and
        // the check took 7 of 10 parts of Signpost's 6x8 Unreasonable deal
        // to close 151 of 8,341 stuck positions (2026-12-13).
        if (decided === null)
          return !chains &&
            module.violations(
              heldValues(module, board, m.grid),
              sp,
              board.dealt,
              board.variations,
            ).length > 0
            ? "contradiction"
            : "stuck";
        return isAnswerOf(module, board, decided) ? "solved" : "contradiction";
      },
      assume(m) {
        if (m === null) return [];
        const aimed = aims?.(m) ?? null;
        if (aimed !== null) return aimed;
        const at = assumedCell(m, { module, board, sp, groups, from });
        if (at < 0) return [];
        return assumedValues(m, at, { module, board, sp, groups, from }).map((v) => {
          const next = fork(m);
          next.place(at, v);
          return next;
        });
      },
      solution: valuesOf,
      budget: from.budget ?? SEARCH_BUDGET,
    },
    limit,
  );
  return found?.map(valuesOf) ?? null;
}

/** The board's answers up to two, by {@link searchedPositions} from the
 * board as dealt over the whole ladder. */
export function searchBoard<C>(
  module: SearchedFillModule<C>,
  board: FillBoard<C>,
  budget: number = SEARCH_BUDGET,
): Answer<Int16Array> {
  const found = searchedPositions(module, board, { budget }, 2);
  if (found === null) return { kind: "out-of-reach" };
  if (found.length === 0) return { kind: "none" };
  if (found.length > 1) return { kind: "several" };
  return { kind: "one", solution: found[0] };
}

/**
 * {@link searchBoard} of a board dealt round `answer`: whether it is the
 * board's one answer. The search assumes each cell's value in `answer` last,
 * and goes depth first, so it meets `answer` only once every other branch is
 * spent: the first answer it meets is the verdict. A board with one answer
 * takes the whole search either way, but one with several stops at the first
 * other, where asking for two would go on to find `answer` as well (Light
 * Up's 12x16 Unreasonable deal asks some 74 such a deal, 2026-11-23).
 * `cap` is the ladder's, the tiers below the search's where absent.
 */
export function searchAgainst<C>(
  module: SearchedFillModule<C>,
  board: FillBoard<C>,
  answer: ArrayLike<number>,
  budget: number = SEARCH_BUDGET,
  techniques?: ReadonlySet<string>,
  cap?: number,
): Answer<Int16Array> {
  const found = searchedPositions(
    module,
    board,
    {
      budget,
      ...(cap === undefined ? {} : { cap }),
      last: (c) => answer[c],
      ...(techniques === undefined ? {} : { techniques }),
    },
    1,
  );
  if (found === null) return { kind: "out-of-reach" };
  if (found.length === 0) return { kind: "none" };
  const [first] = found;
  for (let c = 0; c < first.length; c++)
    if (first[c] !== answer[c]) return { kind: "several" };
  return { kind: "one", solution: first };
}

/** Keyed on a board's clues, which every state of one game shares. */
const answers = answerCache<object, Int16Array>();

/** What the search established of the board's answers, searched once a
 * deal. The player's values are not read. */
export function answerSearched<C>(
  module: SearchedFillModule<C>,
  board: FillBoard<C>,
): Answer<Int16Array> {
  return answers(board.dealt as object, () => searchBoard(module, board));
}
