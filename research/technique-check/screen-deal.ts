/**
 * The screen's second way to draw a board and count its answers, for a game
 * whose description says how its answer is sampled (`deal.sample`): the
 * engine's own dealer draws, and its search counts, with no technique to help
 * either. It reaches the boards z3 does not draw in time, whose regions are
 * dealt or whose answer is a loop.
 *
 * It runs the module compiled from the description with every technique taken
 * out, so what it finds is what the rules say.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { compileGame } from "../../src/describe/compile.ts";
import type { DescriptionJson, LibraryJson } from "../../src/describe/description.ts";
import { RetryLimitExceeded } from "../../src/engine/contract/retry-limit.ts";
import { ARROW_WAYS } from "../../src/engine/fill/arrow-clue.ts";
import type { Clues } from "../../src/engine/fill/clues.ts";
import type { DealContext, Grown } from "../../src/engine/fill/deal/context.ts";
import { keepingAll } from "../../src/engine/fill/deal/keeping.ts";
import { grownRound } from "../../src/engine/fill/deal/partition.ts";
import { drawSample } from "../../src/engine/fill/deal/samplers.ts";
import {
  growTetrominoRegions,
  layTetrominoes,
  nothingLaid,
} from "../../src/engine/fill/deal/tetromino-regions.ts";
import { fillDraws } from "../../src/engine/fill/deal.ts";
import type { BornModule } from "../../src/engine/fill/game.ts";
import { growPartition } from "../../src/engine/fill/grow.ts";
import { fillPresets } from "../../src/engine/fill/presets.ts";
import type { DrawnSample } from "../../src/engine/fill/sample.ts";
import { searchAgainst, searchedPositions } from "../../src/engine/fill/search.ts";
import { maxOf, partitionOf } from "../../src/engine/fill/segments/segment.ts";
import { growGappedLoop } from "../../src/engine/generate/gapped-loop.ts";
import {
  type MendJudge,
  mendDivision,
} from "../../src/engine/generate/mend-division.ts";
import { type RandomState, randomUpto } from "../../src/engine/random/index.ts";
import { clueList, tetrominoCells } from "../../src/engine/solve/describe-runtime.ts";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

/** `of` without `keys`. */
function without<T extends object>(of: T, keys: readonly string[]): T {
  return Object.fromEntries(Object.entries(of).filter(([k]) => !keys.includes(k))) as T;
}

/** `json` with its rules and its deal's answer, and nothing that names a
 * technique or takes a clue away. */
export function rulesAlone(json: DescriptionJson): DescriptionJson {
  const { deal, play, variations } = json;
  return {
    ...without(json, ["rulesOut"]),
    techniques: [],
    ...(deal && {
      deal: without(deal, ["hide", "thorough", "symmetric", "stripFrom", "refuse"]),
    }),
    ...(play && {
      play: without(play, ["carries", "glance", "askBefore", "reasoning"]),
    }),
    ...(variations && {
      variations: Object.fromEntries(
        Object.entries(variations).map(([n, v]) => [
          n,
          v.add === undefined ? v : { ...v, add: without(v.add, ["techniques"]) },
        ]),
      ),
    }),
  };
}

let scratch: string | null = null;
let modules = 0;

/** `json`'s module, compiled and imported. */
export async function compiledModule(
  json: DescriptionJson,
  libraries: readonly LibraryJson[],
): Promise<BornModule> {
  scratch ??= mkdtempSync(join(tmpdir(), "screen-"));
  // A module is imported once by its path, so each compiled has its own.
  const path = join(scratch, `${json.game}-${modules++}.ts`);
  writeFileSync(
    path,
    compileGame(
      json,
      libraries,
      `${json.game}.description.yaml`,
      `${ROOT}src/engine/solve/describe-runtime.ts`,
      `${ROOT}src/engine/hint/step-voice.ts`,
    ),
  );
  return (await import(path)) as BornModule;
}

/** An answer drawn, the partitions dealt round it and the clues it lays. */
interface Laid {
  g: Int16Array;
  grown: Grown;
  blank?: readonly number[];
  own?: Clues;
}

/** A loop that leaves gaps, and in about half of them a clue pointing a random
 * way that holds. */
function gappedLoop(
  cx: DealContext,
  sample: Extract<DrawnSample, { loop: unknown }>,
): Laid {
  const { sp, rs, module } = cx;
  const { gaps, value } = sample.loop;
  if (gaps === undefined) throw new Error("a loop with no gaps");
  const { w, h } = sp;
  const { lines } = growGappedLoop(w, h, gaps.share, rs);
  const g = new Int16Array(sp.edges.length).fill(sample.rest);
  for (const [c, m] of lines.entries()) {
    if (m & 2) g[sp.edgeOf(c, c + 1)] = value;
    if (m & 4) g[sp.edgeOf(c, c + w)] = value;
  }
  const out = [...lines.keys()].filter((c) => lines[c] === 0);
  // A gap with no clue says something too, so half are left without one, but
  // never two side by side.
  const at = out.filter(
    (c, i) =>
      randomUpto(rs, 2) === 0 || out.slice(0, i).some((d) => sp.adj4[c].includes(d)),
  );
  const n = sp.cells.length;
  const placed = {
    ...cx.given,
    [gaps.clue]: clueList(
      at,
      at.map(() => 0),
      n,
    ),
  };
  const v = at.map((c) => {
    const holding = ARROW_WAYS.flatMap((way) => {
      const most = maxOf(module.clueMax, gaps.clue, sp, c, placed);
      for (let x = way - 1; x <= most; x += 4)
        if (module.gapHolds?.(g, sp, placed, c, x)) return [x];
      return [];
    });
    return holding[randomUpto(rs, holding.length)];
  });
  return { g, grown: {}, own: { [gaps.clue]: clueList(at, v, n) } };
}

/** The positions a mend's search may try at each division it asks after. */
const MEND_BUDGET = 5_000;

/** A judge content with any division: the parts stay as they were grown. */
const content = (g: Int16Array): MendJudge<Int16Array> => ({
  deduce: () => ({ open: [], position: g }),
  others: () => [],
  tooEasy: null,
});

/** A judge of the partition `parts` round `g` by the rules alone: what is open
 * is where a second answer differs from `g`. The deal's own judge asks the
 * techniques, which a candidate has none of. */
function byAnswers(
  cx: DealContext,
  { partition, value }: { readonly partition: string; readonly value: number },
  g: Int16Array,
  parts: Int32Array,
): MendJudge<Int16Array> {
  const { module, sp, given, board } = cx;
  return {
    deduce() {
      const grown = { [partition]: partitionOf(parts) };
      const found = searchedPositions(
        module,
        board(module.deriveClues(g, sp, grown, given)),
        { cap: 0, budget: MEND_BUDGET, last: (c) => g[c] },
        1,
      );
      if (found === null) return { open: sp.cells, position: g };
      const [first] = found;
      return { open: sp.cells.filter((c) => first[c] !== g[c]), position: first };
    },
    others: (first) => {
      const cells = sp.cells.filter((c) => first[c] === value && g[c] !== value);
      return cells.length === 0 ? [] : [cells];
    },
    tooEasy: null,
  };
}

/** Tetrominoes laid and a region grown round each, as {@link lay} has it. */
function tetrominoes(
  cx: DealContext,
  sample: Extract<DrawnSample, { tetrominoes: unknown }>,
  grow: NonNullable<DealContext["deal"]["grow"]>,
  mend: boolean,
): Laid | null {
  const { sp, rs } = cx;
  const laid = layTetrominoes(sp, nothingLaid(sp), rs);
  if (laid === null) return null;
  const on = new Set(laid.pieces.flatMap((p) => tetrominoCells(sp, p)));
  growTetrominoRegions(sp, laid.region, rs);
  const g = Int16Array.from(sp.cells, (c) =>
    on.has(c) ? sample.tetrominoes.value : sample.rest,
  );
  const kept =
    !mend ||
    mendDivision({
      grid: { w: sp.w, h: sp.h },
      regions: laid.region,
      fixed: on,
      smallest: 4,
      judge: byAnswers(cx, grow, g, laid.region),
      rng: rs,
      spent: cx.spent,
    });
  return kept ? { g, grown: { [grow.partition]: partitionOf(laid.region) } } : null;
}

/** An answer drawn as the deal draws it, its regions as they were grown, or
 * with `mend`, moved a square at a time until they leave it the only one;
 * `null` where that came to nothing. */
function lay(cx: DealContext, sample: DrawnSample, mend: boolean): Laid | null {
  const { sp, deal, module } = cx;
  if ("loop" in sample && sample.loop.gaps !== undefined) return gappedLoop(cx, sample);
  const { grow } = deal;
  if ("tetrominoes" in sample && grow !== undefined)
    return tetrominoes(cx, sample, grow, mend);
  const got = drawSample(sample, cx);
  if (got === null) return null;
  const { g, own, blank } = got;
  const rest = {
    ...(own === undefined ? {} : { own }),
    ...(blank === undefined ? {} : { blank }),
  };
  if (got.grown !== null) return { g, grown: got.grown, ...rest };
  if (grow === undefined || module.growBy === undefined) {
    const grown = grownRound(cx, g, 0);
    return grown === null ? null : { g, grown, ...rest };
  }
  const parts = growPartition(
    { ...grow, ...module.growBy(sp, cx.sizes) },
    sp,
    g,
    0,
    (grown) => (mend ? byAnswers(cx, grow, g, grown) : content(g)),
    cx,
  );
  return parts === null
    ? null
    : { g, grown: { [grow.partition]: partitionOf(parts) }, ...rest };
}

/** An answer and its clues, a board the rules allow. */
interface Dealt {
  readonly g: Int16Array;
  readonly clues: Clues;
}

/** The digits a mend may redraw on one board. */
const REDRAWN = 200;

/** `drawn` with its digits redrawn one at a time, each where another answer
 * differs and kept where the two then differ no more than before, until its
 * clues leave it the only answer; `null` where they do not in
 * {@link REDRAWN}. `deals` is a board of the digits given, where the rules
 * allow it. */
function redrawn(
  cx: DealContext,
  drawn: Dealt,
  deals: (g: Int16Array) => Dealt | null,
): Dealt | null {
  const { module, sp, rs } = cx;
  const open = ({ g, clues }: Dealt): number[] | null => {
    const from = { cap: 0, budget: MEND_BUDGET, last: (c: number) => g[c] };
    const other = searchedPositions(module, cx.board(clues), from, 1)?.[0];
    return other === undefined ? null : [...g.keys()].filter((c) => other[c] !== g[c]);
  };
  let at = drawn;
  let differ = open(at);
  for (let k = 0; k < REDRAWN && differ !== null; k++) {
    if (differ.length === 0) return at;
    const c = differ[randomUpto(rs, differ.length)];
    const mask = module.domainOf(sp, at.clues, c) & ~(1 << at.g[c]);
    const values = [...Array(32).keys()].filter((v) => (mask >>> v) & 1);
    if (values.length === 0) continue;
    const next = deals(at.g.with(c, values[randomUpto(rs, values.length)]));
    if (next === null) continue;
    const left = open(next);
    if (left === null || left.length > differ.length) continue;
    at = next;
    differ = left;
  }
  return null;
}

/** What a search found of a board: its one answer, several, or neither in the
 * positions it was given. */
export type Count = "one" | "several" | "open";

/** A game's boards of `w` by `h`: a draw with every clue shown, or `null`
 * where the rules refuse what was drawn, and the count of its answers. */
export function dealer(module: BornModule, w: number, h: number, rs: RandomState) {
  const p = { ...fillPresets(module).defaultParams(), w, h, diff: 0 };
  const { cx, dealt, sample } = fillDraws(module, module.deal, p, rs);
  const digits = "uniform" in sample;
  const deals = (laid: Laid): Dealt | null => {
    try {
      return dealt(laid.g, laid.grown, 0, laid.blank ?? [], laid.own);
    } catch (e) {
      // A deal gives up where its first hundred answers break a rule; the
      // screen's own bounds say when to.
      if (e instanceof RetryLimitExceeded) return null;
      throw e;
    }
  };
  return {
    /** What a draw may mend: the regions the deal grows, or the digits it
     * draws each by itself; `null` where neither. */
    mends: module.deal.grow !== undefined ? "regions" : digits ? "digits" : null,
    /** A board drawn, or `null` where the rules refuse what was. */
    draw(): Dealt | null {
      const laid = lay(cx, sample, false);
      return laid === null ? null : deals(laid);
    },
    /** A board drawn and mended until it has one answer: `null` where the
     * rules refuse what was drawn, and `"unmended"` where no mend settled it. */
    mended(): Dealt | "unmended" | null {
      const laid = lay(cx, sample, !digits);
      if (laid === null) return digits ? null : "unmended";
      const drawn = deals(laid);
      if (drawn === null || !digits) return drawn;
      return redrawn(cx, drawn, (g) => deals({ ...laid, g })) ?? "unmended";
    },
    board: (clues: Clues) => cx.board(clues),
    count(g: Int16Array, clues: Clues, budget: number): Count {
      const { kind } = searchAgainst(module, cx.board(clues), g, budget, undefined, 0);
      if (kind === "none") throw new Error("the search refuses the answer dealt");
      return kind === "out-of-reach" ? "open" : kind;
    },
    /** The control: whether the board with every clue hidden still has one
     * answer; `null` where it deals no clues to hide. */
    bare(g: Int16Array, clues: Clues, budget: number): boolean | null {
      const { deal } = module;
      const kinds = Object.keys(deal.universes);
      if (kinds.length === 0) return null;
      const board = cx.board(keepingAll(clues, deal, kinds, cx.sp, []));
      return searchAgainst(module, board, g, budget, undefined, 0).kind === "one";
    },
  };
}
