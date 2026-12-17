/**
 * A fill game's hint, built from its board: the compiled ladder walked from
 * the player's own values and marks, a step a firing, each worded by what the
 * description's `says` states (`engine/hint/described-firing-hint.ts`). The
 * walk begins at the lowest tier that finishes the board as dealt, so a hint
 * teaches what the board needs. No game writes a hook
 * (`openspec/changes/a-game-from-its-description-alone`, design.md § 5).
 *
 * A step decides values and, where the game's mark is a link, marks: a link
 * the step asks for is ringed as `LINK`, and drawn by the link's drag. Where
 * the description reads some links at a glance (`play.glance`), the walk
 * reads them before each step and asks only for a deeper one that a step
 * rests on (`engine/hint/glance.ts`).
 */

import type { RulesOut } from "../contract/game.ts";
import { CELL, type MarkKind } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import {
  describedFiringHint,
  type FiringHint,
  type FiringHintParts,
  type FiringHintSpec,
  type MarkedSort,
} from "../hint/described-firing-hint.ts";
import { premiseOf } from "../hint/described-hint.ts";
import type { DescribedRulesOut } from "../hint/described-rules-out.ts";
import { glanceWalk } from "../hint/glance.ts";
import type { MovedFact } from "../hint/move-judge.ts";
import type { Clauses } from "../hint/stated.ts";
import type { PairIndex } from "../render/piece.ts";
import { PAINTERS, type PainterName } from "../render/pieces/index.ts";
import type { CellMarks } from "../solve/cell-marks.ts";
import { type ClueList, MARK, PLACE, STRIKE_EDGE } from "../solve/describe-runtime.ts";
import { besideAlone } from "./alone.ts";
import {
  asDealt,
  type FillBoard,
  type FillModule,
  heldValues,
  type LadderedFillModule,
  spaceOf,
} from "./board.ts";
import type { CandidateFillHint } from "./candidates.ts";
import { dig } from "./dig.ts";
import { discPoint } from "./discs.ts";
import {
  elementAtPoint,
  pointOfElement,
  pointOfSquare,
  squareAtPoint,
} from "./edge-target.ts";
import { chainsOf, settleFollow } from "./follow/follow.ts";
import { aimedKind } from "./game-id.ts";
import { isSign, numberWords } from "./glyphs.ts";
import { lineAt } from "./line-room.ts";
import {
  AIM,
  ASKED_ARROW,
  ASKED_EDGE,
  ASKED_TIE,
  CENTER,
  FACE,
  type FillAim,
  type FillLink,
  LINK,
  POINT,
  SIDE,
} from "./marks.ts";
import { applyMove, type FillMove } from "./notes.ts";
import { lineContinuity } from "./numbered.ts";
import type { FillPlay } from "./play.ts";
import type { SequenceHighlights } from "./sequence/hint.ts";
import { slotPoint } from "./slots.ts";
import { capsOf, isAnswerOf, marksOf, marksSort, solveBoard } from "./solving.ts";
import type { SpansHighlights } from "./spans/hint.ts";
import { tiledPoint } from "./tessellation.ts";
import type { TurnedHighlights } from "./turning/hint.ts";

/** A square a step decides, and the value it asks; or, as a `mark`, the
 * element it asks the square's mark to name. On an answer on the edges, the
 * point is the edge's half-grid point (`edge-target.ts`). */
export interface FillTarget extends Point {
  readonly value: number;
  readonly mark?: true;
  /** As a `tie`, the side the point is on, to be tied (`play.tie`). */
  readonly tie?: true;
}

/** What a step of the fill walk marks. */
export type FiringFillHint = FiringHint<FillTarget>;

/** A step's marks: the fill walk's, or on a board that keeps notes the
 * candidate walk's (`candidates.ts`). */
export type FillHint =
  | FiringFillHint
  | CandidateFillHint
  | SpansHighlights
  | SequenceHighlights
  | TurnedHighlights;

/** What the hint reads of a fill game's compiled module beside its ladder. */
export interface FillHintModule<C> extends LadderedFillModule<C> {
  /** Every kind of step a firing can be: none where the description words
   * no technique of its own. */
  readonly SAYS_KINDS?: readonly string[];
  readonly STATED?: Readonly<
    Record<
      string,
      { readonly step?: readonly Clauses[]; readonly fact?: readonly Clauses[] }
    >
  >;
  readonly SAYS_SPELLS?: Readonly<Record<string, readonly string[]>>;
  readonly SAYS_EACH?: readonly string[];
  readonly SAYS_LEGS?: readonly string[];
  readonly RULES_OUT?: DescribedRulesOut;
  /** How the game is played: where a cell's mark is a link, the kind of clue
   * it names. */
  readonly play?: FillPlay;
  /** The kinds of clue written as a number on their cell, which a step
   * names a square by ("this 2"). */
  readonly numbers?: readonly string[];
}

/** A fill game's `Game.hint`, but for its legend of marks, its gesture, and
 * what a placement rules out where the description says. */
export interface FillHintHooks<C>
  extends Omit<
    FiringHintParts<FillBoard<C>, FillMove, FiringFillHint, string>,
    "judgeMove"
  > {
  readonly rungs: readonly string[];
  /** Absent where a move is opened by its answer, and so none is judged. */
  judgeMove?: FiringHintParts<
    FillBoard<C>,
    FillMove,
    FiringFillHint,
    string
  >["judgeMove"];
}

/** A square as a step names it, from what its clues say (`said`), each a
 * word, a sign or a numeral: the words, then the numerals; a sign beside a
 * word is left out, and a name ending in a word or a sign is followed by
 * "clue", since a shape or a `?` alone reads as no clue ("tall 4", "tall
 * clue", "? clue"). */
export function squareName(says: readonly (string | number)[]): string {
  const words = says.filter((s) => typeof s === "string" && !isSign(s));
  const numerals = says.filter((s) => typeof s === "number");
  const signs = says.filter((s) => typeof s === "string" && isSign(s));
  const name = [...words, ...(words.length > 0 ? [] : signs), ...numerals];
  return numerals.length > 0 ? name.join(" ") : `${name.join(" ")} clue`;
}

/** The element of clue `q` of the kind `links` names, a link's far end: a
 * cell, or a center where the link is an arrow. */
export function linkedCell<C>(
  board: FillBoard<C>,
  links: { readonly clue: string },
  q: number,
): number {
  return (board.dealt[links.clue as keyof C] as ClueList).at[q];
}

/** The member of the pair each value's piece is, where every value's piece
 * is one, so that a step names it by the pair's word for it ("a block");
 * `null` where any is not. */
export function pairPieces(
  play?: Pick<FillPlay, "values">,
): Readonly<Record<number, PairIndex>> | null {
  const pairs = Object.entries(play?.values ?? {}).map(
    ([v, { paint }]) =>
      [
        Number(v),
        paint in PAINTERS ? PAINTERS[paint as PainterName].pair : undefined,
      ] as const,
  );
  return pairs.length > 0 && pairs.every(([, p]) => p !== undefined)
    ? Object.fromEntries(pairs as (readonly [number, PairIndex])[])
    : null;
}

/**
 * What a step or a callout marks beside squares, by the sort's name: a clue
 * at a center, drawn at its half-grid point, and an edge, each where a step
 * or a callout marks it (`marksSort`). The hint and the solved board's
 * callouts draw each the same way.
 */
export function markedSorts<C>(
  module: FillModule<C>,
): Readonly<Record<string, MarkedSort<FillBoard<C>>>> {
  if (module.deal?.tiling !== undefined)
    return {
      cell: { at: (_, c) => tiledPoint(c), kind: CELL },
      edge: { at: (_, e) => tiledPoint(e), kind: SIDE },
      face: { at: (_, f) => tiledPoint(f), kind: FACE },
    };
  return {
    cell: { at: (b, c) => ({ x: c % b.w, y: Math.floor(c / b.w) }), kind: CELL },
    ...(!marksSort(module, "center")
      ? {}
      : {
          center: {
            at: (b: FillBoard<C>, p: number) => ({
              x: (p % (2 * b.w - 1)) + 1,
              y: Math.floor(p / (2 * b.w - 1)) + 1,
            }),
            kind: CENTER,
          },
        }),
    // A clue at a slot is marked past the edge of the board its line meets.
    ...(!marksSort(module, "slot")
      ? {}
      : {
          slot: {
            at: (b: FillBoard<C>, s: number) => slotPoint(b.w, b.h, s),
            kind: CELL,
          },
        }),
    ...(!marksSort(module, "point")
      ? {}
      : {
          point: {
            at: (b: FillBoard<C>, k: number) => discPoint(b.w, "points", k),
            kind: POINT,
          },
        }),
    ...(!marksSort(module, "edge")
      ? {}
      : {
          edge: {
            at: (b: FillBoard<C>, e: number) => pointOfElement(spaceOf(module, b), e),
            kind: SIDE,
          },
        }),
  };
}

/** A board's tier: the lowest at which the ladder finishes it as dealt,
 * which a hint teaches nothing past. */
export function tierOfBoard<C extends object>(
  module: LadderedFillModule<C>,
): (board: FillBoard<C>) => number {
  // A board's tier is its deal's, which no move changes: every board of one
  // game shares its `dealt`.
  const lowest = new WeakMap<C, number>();
  return (board) => {
    const known = lowest.get(board.dealt);
    if (known !== undefined) return known;
    const top = module.tiers.length - 1;
    const dealt = asDealt(board);
    let tier = 0;
    while (tier < top && solveBoard(module, dealt, tier).verdict !== "solved") tier++;
    lowest.set(board.dealt, tier);
    return tier;
  };
}

/** What the fill walk gives the firing hint, a part at a time. */
type FillSpec<C> = FiringHintSpec<
  FillBoard<C>,
  FillMove,
  FillTarget,
  Record<string, never>,
  FiringFillHint
>;

type Walked<C> = ReturnType<FillSpec<C>["walk"]>;

export function fillHint<C extends object>(
  module: FillHintModule<C>,
): { hint: FillHintHooks<C>; rulesOut?: RulesOut<FillBoard<C>, FillMove> } {
  const pieces = pairPieces(module.play);
  const tierOf = tierOfBoard(module);
  // A board opened a square at a time is walked from what it has opened.
  const opens = module.probed?.opens;
  const described = describedFiringHint<
    FillBoard<C>,
    FillMove,
    FillTarget,
    Record<string, never>,
    string
  >({
    name: "fill hint",
    ...(module.probed === undefined || opens !== undefined
      ? {}
      : { searching: true as const }),
    caps: (cap) => capsOf(module, cap),
    walk: (board, cap) => fillWalk(module, board, cap),
    ...doneOf(module),
    tiers: { lowest: tierOf, count: module.tiers.length },
    // What a placement decides on is washed, which the board already shows: a
    // bulb lights its lines, and a player does not cross each.
    ...(module.washed === undefined ? {} : { consequences: false }),
    ...(module.play?.trace?.carries === undefined || module.play.primary === undefined
      ? {}
      : { carries: { line: module.play.primary, clauses: module.play.trace.carries } }),
    ...(module.SAYS_SPELLS === undefined ? {} : { spells: module.SAYS_SPELLS }),
    ...(module.SAYS_EACH === undefined ? {} : { each: module.SAYS_EACH }),
    ...(module.SAYS_LEGS === undefined ? {} : { legs: module.SAYS_LEGS }),
    ...(module.RULES_OUT === undefined ? {} : { rulesOut: module.RULES_OUT }),
    width: (b) => b.w,
    sorts: markedSorts(module),
    ...ringSortsOf(module),
    ...answerElements(module),
    ...boardReads(module),
    size: (b) => b.values.length + (b.squares?.length ?? 0),
    valueAt: (b, c) =>
      c < b.values.length ? b.values[c] : (b.squares?.[c - b.values.length] ?? 0),
    execute: (b, m) => applyMove(module, b, m),
    ...notThePlayers(module),
    // A board opened a square at a time marks first, then opens.
    ...(opens === undefined
      ? {}
      : {
          split: (targets: readonly FillTarget[]) =>
            [
              targets.filter((t) => t.value !== opens),
              targets.filter((t) => t.value === opens),
            ].filter((group) => group.length > 0),
        }),
    // Every move may be part of a step: one that sets no value the step asks
    // for, a note's, is judged off by what it changed.
    foreign: () => false,
    target: (at, n) => ({ ...at, value: n }),
    want: (t) => t.value,
    ...linkMarks(module),
    ...tieMarks(module),
    move: (targets, b) => fillMoveOf(module, targets, b),
    ...(module.STATED === undefined ? {} : { stated: module.STATED }),
    ...(pieces === null ? {} : { piece: (n: number) => pieces[n] }),
    // A number term said as the board writes its numbers: a letter where they
    // are letters.
    ...(module.deal?.lettered === undefined
      ? {}
      : { value: numberWords(module.deal, module.numbers ?? []) }),
    shows: (b, at) => showsOf(module, b, at),
    say: {},
  });
  return {
    hint: { ...described.hint, rungs: module.SAYS_KINDS ?? [] },
    ...(described.rulesOut === undefined ? {} : { rulesOut: described.rulesOut }),
  };
}

/** A mark naming a clue at a center is an arrow aimed at it. */
const aimsOf = <C extends object>(module: FillHintModule<C>): boolean =>
  aimedKind(module) !== null;

/** The squares a link to clue `q` reaches: the clue's square, or those under
 * the center an arrow aims at. */
function linkedCells<C extends object>(
  module: FillHintModule<C>,
  board: FillBoard<C>,
  on: { readonly clue: string },
  q: number,
): readonly number[] {
  return aimsOf(module)
    ? spaceOf(module, board).centerCells[linkedCell(board, on, q)]
    : [linkedCell(board, on, q)];
}

/** The edge a step's point names: a tiling's by its number. */
function edgeOf<C extends object>(
  module: FillHintModule<C>,
  b: FillBoard<C>,
  p: Point,
): number {
  return b.tiling === undefined ? elementAtPoint(spaceOf(module, b), p) : p.x;
}

/** The walk of `board` at tier `cap`: from the board as the player has it, or
 * as a probed board has opened it, or along its chains, its numbered lines or
 * its links read at a glance. */
function fillWalk<C extends object>(
  module: FillHintModule<C>,
  board: FillBoard<C>,
  cap: number,
): Walked<C> {
  const opens = module.probed?.opens;
  // The player's marks are no premise, and each square the walk proves safe
  // is opened for the firings after it to read.
  const dug =
    opens === undefined
      ? null
      : dig(module, {
          ...board,
          values: board.values.map((v, c) => (board.fixed[c] ? v : 0)),
        });
  const { marks, ok, entries } = marksOf(module, dug?.board ?? board);
  if (!ok) return null;
  if (dug !== null)
    return {
      marks,
      entries,
      // A later step names numbers the earlier ones open.
      shown: () => dug.board,
      // `false` ends the plan: there is nothing left to open.
      settle: (m) => {
        dug.open(m);
        return !dug.done();
      },
    };
  if (module.play?.follow !== undefined)
    return followWalk(module, board, { marks, entries });
  const numbered = module.play?.trace?.numbered;
  if (numbered !== undefined) {
    const along = lineContinuity(
      board,
      marks,
      numbered.clue,
      module.play?.primary ?? 0,
    );
    return {
      marks,
      entries,
      reads: (f) => along.numbersOf(premiseOf(marks, f)),
      writes: along.writes,
    };
  }
  return glancedWalk(module, board, cap, { marks, entries });
}

/** The walk of a board whose chains the player follows. */
function followWalk<C extends object>(
  module: FillHintModule<C>,
  board: FillBoard<C>,
  { marks, entries }: NonNullable<Walked<C>>,
): Walked<C> {
  const chains = chainsOf(module, board);
  /** Both ends of each link a firing makes. */
  const ends = ({ facts }: { readonly facts: readonly number[] }): number[] => {
    const out: number[] = [];
    for (let i = 0; i < facts.length; i += 3) {
      const at = facts[i + 1];
      const to = chains.target(at, facts[i + 2]);
      out.push(at, ...(to < 0 ? [] : [to]));
    }
    return out;
  };
  return {
    marks,
    entries,
    // The walk carries on along a chain from either end of its latest links. A
    // firing's formula reads far more, whole chains for their numbers, which
    // would call almost any link a continuation.
    reads: ends,
    writes: ends,
    // The board links consecutive numbers itself after every move, so the
    // walk's marks do, and no step asks for such a link.
    settle: (m) => {
      const held = { ...board, values: Int16Array.from(m.grid) };
      const settled = settleFollow(module, board, held).values;
      for (let c = 0; c < settled.length; c++)
        if (m.grid[c] === 0 && settled[c] !== 0) m.place(c, settled[c]);
      return true;
    },
  };
}

/** The walk of a board whose links are read at a glance, where they are, and
 * otherwise the ladder's own. */
function glancedWalk<C extends object>(
  module: FillHintModule<C>,
  board: FillBoard<C>,
  cap: number,
  { marks, entries }: NonNullable<Walked<C>>,
): Walked<C> {
  const links = module.play?.links;
  if (links?.glance === undefined) return { marks, entries };
  const walk = glanceWalk(
    entries,
    { glance: links.glance, askBefore: links.askBefore ?? [] },
    board.mark.slice(),
    capsOf(module, cap),
    (f) => premiseOf(marks, f),
  );
  const names = new Map(entries.map((e) => [e.id, e.name]));
  return {
    marks,
    entries: walk.entries,
    settle: walk.settle,
    // A link is written at both its ends, and an ask where the firing it was
    // offered for reads, which is where the work goes next.
    writes: (taken) => {
      const out: number[] = [];
      for (let i = 0; i < taken.facts.length; i += 3) {
        const at = taken.facts[i + 1];
        out.push(at);
        if (taken.facts[i] === MARK)
          out.push(...linkedCells(module, board, links, taken.facts[i + 2]));
      }
      return [...out, ...walk.serves(taken)];
    },
    name: (technique) => names.get(technique) ?? technique,
  };
}

/** Where an open cell reads as a value, the values can be the answer before
 * every cell is decided, and a plan ends there. A wall a claim's reading takes
 * as none is still drawn, and is read as the board has it. A probed board is
 * not answered by its marks, and shows the player what the ladder settles
 * before it asks for another probe. */
function doneOf<C extends object>(
  module: FillHintModule<C>,
): Pick<FillSpec<C>, "done"> {
  if (module.play?.blank === undefined || module.probed !== undefined) return {};
  return {
    done: (board, m) =>
      isAnswerOf(
        module,
        board,
        Uint8Array.from(m.grid, (v, c) =>
          v !== 0
            ? v
            : board.values[c] !== 0
              ? board.values[c]
              : (module.play?.blank ?? 0),
        ),
      ),
  };
}

/** A link is rung at both its ends: the arrow it leaves by and the square it
 * reaches. */
function ringSortsOf<C extends object>(
  module: FillHintModule<C>,
): Pick<FillSpec<C>, "ringSorts"> {
  if (module.play?.follow === undefined) return {};
  return {
    ringSorts: {
      kinds: { arrow: ASKED_ARROW, square: CELL as MarkKind<Point> },
      of: (targets, b) => {
        const chains = chainsOf(module, b);
        return {
          arrow: targets.map((t) => ({ x: t.x, y: t.y })),
          square: targets.map((t) => {
            const to = chains.target(t.y * b.w + t.x, t.value);
            return { x: to % b.w, y: Math.floor(to / b.w) };
          }),
        };
      },
    },
  };
}

/** On the edges a step names an edge by its half-grid point, where the
 * gesture clicks, and rings it there. */
function answerElements<C extends object>(
  module: FillHintModule<C>,
): Pick<FillSpec<C>, "elements"> {
  if (module.answerSort !== "edge") return {};
  return {
    elements: {
      // A square the player marks is an element past the edges.
      point: (b, e) =>
        b.tiling !== undefined
          ? tiledPoint(e)
          : e < b.values.length
            ? pointOfElement(spaceOf(module, b), e)
            : pointOfSquare(b.w, e - b.values.length),
      index: (b, p) => {
        const c = b.squares === null ? -1 : squareAtPoint(b.w, p);
        return c < 0 ? edgeOf(module, b, p) : b.values.length + c;
      },
      ringKind: ASKED_EDGE,
      // A step rings edges, or the squares marked beside them; on a board of
      // hubs, the spokes.
      ringNoun: (b, rung) =>
        module.play?.hubs !== undefined
          ? "spoke"
          : b.squares !== null && rung.every((p) => squareAtPoint(b.w, p) >= 0)
            ? "square"
            : "edge",
    },
  };
}

/** What the board reads of a fact where the walk's marks do not: what holds
 * already, what a square's strike decides, and what draws nothing. */
function boardReads<C extends object>(
  module: FillHintModule<C>,
): Pick<FillSpec<C>, "holds" | "struck" | "unseen"> {
  const { play } = module;
  return {
    // What the board reads of an open edge is never asked for: a closed
    // group's inside (`play.closed`), beside a value held alone
    // (`play.alone`), and past the lines a square can have or a complete
    // piece of line (`play.lines`).
    ...(module.oneRegion === undefined &&
    play?.alone === undefined &&
    play?.lines === undefined &&
    play?.squares === undefined
      ? {}
      : {
          holds: (b: FillBoard<C>, grid: CellMarks["grid"], f: MovedFact) =>
            f.kind === STRIKE_EDGE
              ? b.squares !== null &&
                f.value === play?.secondary &&
                lineAt(play ?? {}, spaceOf(module, b), grid, f.at)
              : f.kind === PLACE && heldValues(module, b, grid)[f.at] === f.value,
        }),
    // A square's mark is decided by striking the other value from it, and one
    // a line runs to already shows it holds one.
    ...(play?.squares === undefined
      ? {}
      : {
          struck: (
            b: FillBoard<C>,
            grid: CellMarks["grid"],
            c: number,
            gone: number,
          ) => {
            const { primary = 0, secondary = 0 } = play ?? {};
            const value = primary + secondary - gone;
            if (b.squares?.[c] === value) return null;
            if (value === primary && lineAt(play ?? {}, spaceOf(module, b), grid, c))
              return null;
            return { element: b.values.length + c, value };
          },
        }),
    ...unseenOf(module),
  };
}

/** Where a claim's inside is drawn as its fill, opening it draws nothing; but
 * opening a wall the board draws, which a claim's reading takes as none, does.
 * And a value held alone empties what else is at its squares, so ruling one of
 * those out in the same step draws nothing. A board of lines shows what they
 * settle, so no step asks a cross for it. */
function unseenOf<C extends object>(
  module: FillHintModule<C>,
): Pick<FillSpec<C>, "unseen"> {
  const opens = module.probed?.opens;
  if (
    (module.oneRegion === undefined || module.play?.claims === undefined) &&
    module.play?.alone === undefined &&
    module.play?.lines === undefined &&
    opens === undefined
  )
    return {};
  return {
    unseen: (b, grid, f, after) => {
      if (f.kind !== PLACE) return false;
      // A square the player marked already is not asked for again.
      if (opens !== undefined) return b.values[f.at] === f.value;
      const alone = module.play?.alone;
      if (alone !== undefined)
        return f.value !== alone && besideAlone(spaceOf(module, b), after, alone, f.at);
      if (module.play?.lines !== undefined) {
        const rest = after.slice();
        rest[f.at] = 0;
        return (
          f.value === module.play.secondary &&
          heldValues(module, b, rest)[f.at] === f.value
        );
      }
      return b.values[f.at] === 0 && heldValues(module, b, grid)[f.at] === f.value;
    },
  };
}

/** What changes with a move that the player did not set, and so is not theirs
 * to be judged by. */
function notThePlayers<C extends object>(
  module: FillHintModule<C>,
): Pick<FillSpec<C>, "cleared" | "byBoard"> {
  return {
    // Placing a value held alone empties what was ruled out beside it, which
    // is no edit of the player's to follow a step by.
    ...(module.play?.alone === undefined
      ? {}
      : {
          cleared: (b: FillBoard<C>, e: number) =>
            b.values[e] === 0 &&
            besideAlone(spaceOf(module, b), b.values, module.play?.alone ?? 0, e),
        }),
    // What the player's aids set beside a press is not theirs to be judged by
    // (`tiling/aid.ts`).
    ...(module.deal?.tiling === undefined
      ? {}
      : {
          byBoard: (m: FillMove, e: number) =>
            "aided" in m && (m.aided ?? []).some((v, i) => i % 2 === 0 && v === e),
        }),
    // A link the player makes is the values its move gives; the board makes
    // the rest of what changes.
    ...(module.play?.follow === undefined
      ? {}
      : {
          byBoard: (m: FillMove, e: number) =>
            !("set" in m) ||
            !(m.set ?? []).some(
              (v, i, set) => i % 2 === 0 && v === e && set[i + 1] !== 0,
            ),
        }),
  };
}

/** Where a cell's mark is a link, the links a step asks for. */
function linkMarks<C extends object>(
  module: FillHintModule<C>,
): Pick<FillSpec<C>, "marks"> {
  const links = module.play?.links;
  if (links === undefined) return {};
  return {
    marks: {
      target: (at, q) => ({ ...at, value: q, mark: true }),
      isMark: (t) => t.mark === true,
      markAt: (b, c) => b.mark[c],
      ring: {
        kind: (aimsOf(module) ? AIM : LINK) as MarkKind<unknown>,
        of: (t: FillTarget, b: FillBoard<C>): FillLink | FillAim => {
          const cell = t.y * b.w + t.x;
          return { cell, to: linkedCell(b, links, t.value) };
        },
      },
    },
  };
}

/** A side a firing ties is a step of its own, placed before the step that
 * cites it, and marked by the player as a side tied (`play.tie`). */
function tieMarks<C extends object>(
  module: FillHintModule<C>,
): Pick<FillSpec<C>, "ties"> {
  const tie = module.play?.tie;
  if (tie === undefined) return {};
  return {
    ties: {
      value: tie.value,
      target: (b, e) => ({
        ...pointOfElement(spaceOf(module, b), e),
        value: 1,
        tie: true,
      }),
      isTie: (t) => t.tie === true,
      edgeAt: (b, p) => edgeOf(module, b, p),
      edges: (b) => b.tie?.length ?? 0,
      held: (b, e) => b.tie?.[e] === 1,
      ring: {
        kind: ASKED_TIE as MarkKind<unknown>,
        of: (t: FillTarget): Point => ({ x: t.x, y: t.y }),
      },
    },
  };
}

/** The move that makes `targets` on `b`. */
function fillMoveOf<C extends object>(
  module: FillHintModule<C>,
  targets: readonly FillTarget[],
  b: FillBoard<C>,
): FillMove {
  const opens = module.probed?.opens;
  const cell = (t: FillTarget) => [t.y * b.w + t.x, t.value];
  // A step's targets are all to be opened or none are (`split`).
  if (opens !== undefined && targets.every((t) => t.value === opens))
    return { probe: targets.map((t) => t.y * b.w + t.x) };
  const element = (t: FillTarget) =>
    module.answerSort === "edge" ? [edgeOf(module, b, t), t.value] : cell(t);
  const squareOf = (t: FillTarget): number =>
    b.squares === null ? -1 : squareAtPoint(b.w, t);
  const values = targets.filter((t) => t.mark !== true && t.tie !== true);
  const set = values.filter((t) => squareOf(t) < 0).flatMap(element);
  const square = values
    .filter((t) => squareOf(t) >= 0)
    .flatMap((t) => [squareOf(t), t.value]);
  const tie = targets
    .filter((t) => t.tie === true)
    .flatMap((t) => [edgeOf(module, b, t), t.value]);
  const mark = targets.filter((t) => t.mark === true).flatMap(cell);
  return {
    ...(set.length > 0 ? { set } : {}),
    ...(mark.length > 0 ? { mark } : {}),
    ...(tie.length > 0 ? { tie } : {}),
    ...(square.length > 0 ? { square } : {}),
  };
}

/** What square `{x, y}` shows: the number written on it, the first of the
 * kinds that has one, where no kind says its values; else its name. */
function showsOf<C extends object>(
  module: FillHintModule<C>,
  b: FillBoard<C>,
  { x, y }: Point,
): number | string {
  const said = module.deal?.said;
  const at = y * b.w + x;
  const values = (module.numbers ?? []).flatMap((kind) => {
    const list = b.dealt[kind as keyof C] as ClueList;
    const v = list.valueAt[at];
    return v < 0 ? [] : [{ kind, v }];
  });
  if (said === undefined) return values[0]?.v ?? -1;
  return squareName(values.map(({ kind, v }) => said[kind]?.[v] ?? v));
}
