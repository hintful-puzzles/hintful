/**
 * A fill game's hint, built from its board: the compiled ladder walked from
 * the player's own values and marks, a step a firing, each worded by what the
 * description's `says` states (`engine/fill/hint/described-firing-hint.ts`). The
 * walk begins at the lowest tier that finishes the board as dealt, so a hint
 * teaches what the board needs. No game writes a hook
 * (`openspec/changes/a-game-from-its-description-alone`, design.md § 5).
 *
 * A step decides values and, where the game's mark is a link, marks: a link
 * the step asks for is ringed as `LINK`, and drawn by the link's drag. Where
 * the description reads some links at a glance (`play.glance`), the walk
 * reads them before each step and asks only for a deeper one that a step
 * rests on (`engine/fill/hint/glance.ts`).
 */

import { entryOf } from "../contract/entry-of.ts";
import type { RulesOut } from "../contract/game.ts";
import { CELL } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import type { MovedFact } from "../hint/move-judge.ts";
import type { StatedKinds } from "../hint/stated.ts";
import type { PairIndex } from "../render/piece.ts";
import { PAINTERS, type Painter } from "../render/pieces/index.ts";
import type { CellMarks } from "../solve/cell-marks.ts";
import { MARK, PLACE, STRIKE_EDGE } from "../solve/describe-runtime.ts";
import {
  asDealt,
  type FillBoard,
  type FillModule,
  heldValues,
  type LadderedFillModule,
  spaceOf,
} from "./board.ts";
import type { CandidateFillHint } from "./candidates.ts";
import { type Clues, listOf } from "./clues.ts";
import { discPoint } from "./discs.ts";
import { besideAlone } from "./edge-alone.ts";
import { elementAtPoint, pointOfElement } from "./edge-target.ts";
import { aimedKind } from "./game-id.ts";
import { isSign, numberWords } from "./glyphs.ts";
import {
  describedFiringHint,
  type FillTarget,
  type FiringFillHint,
  type FiringHintParts,
  type FiringHintSpec,
  type MarkedSort,
} from "./hint/described-firing-hint.ts";
import { premiseOf } from "./hint/described-hint.ts";
import type { DescribedRulesOut } from "./hint/described-rules-out.ts";
import { glanceWalk } from "./hint/glance.ts";
import {
  AIM,
  ASKED_EDGE,
  CENTER,
  FACE,
  type FillAim,
  type FillLink,
  LINK,
  POINT,
  SIDE,
} from "./marks.ts";
import { applyMove, type FillMove } from "./notes.ts";
import { lineContinuity, throughNumbers } from "./numbered.ts";
import { type FillPlay, twoValued } from "./play.ts";
import { dig } from "./probe/dig.ts";
import type { SequenceHighlights } from "./sequence/hint.ts";
import { slotPoint } from "./slots.ts";
import { capsOf, isAnswerOf, marksOf, marksSort, solveBoard } from "./solving.ts";
import type { SpansHighlights } from "./spans/hint.ts";
import type { Beside } from "./state.ts";
import { extraPartsOf, hintedBoard, partsOf } from "./states.ts";
import { tiledPoint } from "./tessellation.ts";
import type { TurnedHighlights } from "./turning/hint.ts";

/** A step's marks: the fill walk's, or on a board that keeps notes the
 * candidate walk's (`candidates.ts`). */
export type FillHint =
  | FiringFillHint
  | CandidateFillHint
  | SpansHighlights
  | SequenceHighlights
  | TurnedHighlights;

/** What the hint reads of a fill game's compiled module beside its ladder. */
export interface FillHintModule extends LadderedFillModule {
  /** Every kind of step a firing can be: none where the description words
   * no technique of its own. */
  readonly SAYS_KINDS?: readonly string[];
  readonly STATED?: StatedKinds;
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
export interface FillHintHooks extends Omit<FiringHintParts, "judgeMove"> {
  readonly rungs: readonly string[];
  /** Absent where a move is opened by its answer, and so none is judged. */
  judgeMove?: FiringHintParts["judgeMove"];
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
export function linkedCell(
  board: FillBoard,
  links: { readonly clue: string },
  q: number,
): number {
  return listOf(board.dealt, links.clue).at[q];
}

/** The member of the pair each value's piece is, where every value's piece
 * is one, so that a step names it by the pair's word for it ("a block");
 * `null` where any is not. */
export function pairPieces(
  play?: Pick<FillPlay, "values">,
): Readonly<Record<number, PairIndex>> | null {
  const pairs = Object.entries(play?.values ?? {}).map(
    ([v, { paint }]) => [Number(v), entryOf<Painter>(PAINTERS, paint)?.pair] as const,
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
export function markedSorts(module: FillModule): Readonly<Record<string, MarkedSort>> {
  // Lines laid across pegs are read as a tiling: a peg is its face.
  if (module.deal?.tiling !== undefined || module.play?.bands !== undefined)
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
            at: (b: FillBoard, p: number) => ({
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
            at: (b: FillBoard, s: number) => slotPoint(b.w, b.h, s),
            kind: CELL,
          },
        }),
    ...(!marksSort(module, "point")
      ? {}
      : {
          point: {
            at: (b: FillBoard, k: number) => discPoint(b.w, "points", k),
            kind: POINT,
          },
        }),
    ...(!marksSort(module, "edge")
      ? {}
      : {
          edge: {
            at: (b: FillBoard, e: number) => pointOfElement(spaceOf(module, b), e),
            kind: SIDE,
          },
        }),
  };
}

/** A board's tier: the lowest at which the ladder finishes it as dealt,
 * which a hint teaches nothing past. */
export function tierOfBoard(module: LadderedFillModule): (board: FillBoard) => number {
  // A board's tier is its deal's, which no move changes: every board of one
  // game shares its `dealt`.
  const lowest = new WeakMap<Clues, number>();
  return (board) => {
    const known = lowest.get(board.dealt);
    if (known !== undefined) return known;
    const top = module.tiers.length - 1;
    const dealt = asDealt(module, board);
    let tier = 0;
    while (tier < top && solveBoard(module, dealt, tier).verdict !== "solved") tier++;
    lowest.set(board.dealt, tier);
    return tier;
  };
}

/** The marks the player puts beside an answer on the edges, each a step's
 * target past the edges; `null` on a board that has none. */
function besideOf(module: FillHintModule, mode: ModeHint): Beside | null {
  if (mode.beside !== undefined) return mode.beside(module);
  for (const part of partsOf(module)) {
    const beside = part.beside?.(module) ?? null;
    if (beside !== null) return beside;
  }
  return null;
}

/** How a step asks for a mark across a side. */
export type AskedSides = NonNullable<FiringHintSpec["ties"]>;

export type Walked = ReturnType<FiringHintSpec["walk"]>;

/** What a mode's board changes in the walk of the ladder (`mode.ts`). */
export interface ModeHint {
  /** The walk of its board, from the ladder's marks on it. */
  walk?(module: FillHintModule, board: FillBoard, from: NonNullable<Walked>): Walked;
  /** Where a step's link is rung beside its square. */
  ringSorts?(module: FillHintModule): FiringHintSpec["ringSorts"];
  /** Whether a change at element `e` by a move from `before` is the board's own,
   * and so not the player's to be judged by. */
  byBoard?(
    module: FillHintModule,
    before: FillBoard,
    after: FillBoard,
    e: number,
    m: FillMove,
  ): boolean;
  /** What the player marks beside its edges that a step asks for, where no part
   * of the board says ({@link BoardPart.beside}). */
  beside?(module: FillHintModule): Beside;
  /** The targets of a firing on the values `before` as the player makes them,
   * where that is no value on an edge. */
  recast?(
    module: FillHintModule,
    b: FillBoard,
    before: ArrayLike<number>,
    decided: readonly FillTarget[],
  ): FillTarget[];
  /** Whether the values `grid` show fact `f` by the mode's own marks. */
  holds?(
    module: FillHintModule,
    b: FillBoard,
    grid: CellMarks["grid"],
    f: MovedFact,
  ): boolean;
  /** What a move that made the facts `moved` may be read as claiming
   * ({@link judgeWalked}). */
  claims?(
    module: FillHintModule,
    before: FillBoard,
    after: FillBoard,
    moved: readonly MovedFact[],
  ): readonly (readonly MovedFact[])[];
  /** What a step rings, where that is not an edge or a square. */
  readonly ringNoun?: string;
}

export function fillHint(
  module: FillHintModule,
  mode: ModeHint = {},
): {
  hint: FillHintHooks;
  rulesOut?: RulesOut<FillBoard, FillMove>;
} {
  const pieces = pairPieces(module.play);
  const tierOf = tierOfBoard(module);
  // A board opened a square at a time is walked from what it has opened.
  const opens = module.probed?.opens;
  const described = describedFiringHint({
    ...(module.probed === undefined || opens !== undefined
      ? {}
      : { searching: true as const }),
    caps: (cap) => capsOf(module, cap),
    walk: (board, cap) => fillWalk(module, mode, board, cap),
    ...doneOf(module),
    tiers: { lowest: tierOf, count: module.tiers.length },
    // What a placement decides on is washed, which the board already shows: a
    // bulb lights its lines, and a player does not cross each.
    ...(module.washed === undefined ? {} : { consequences: false }),
    ...carriesOf(module),
    ...(module.SAYS_SPELLS === undefined ? {} : { spells: module.SAYS_SPELLS }),
    ...(module.SAYS_EACH === undefined ? {} : { each: module.SAYS_EACH }),
    ...(module.SAYS_LEGS === undefined ? {} : { legs: module.SAYS_LEGS }),
    ...(module.RULES_OUT === undefined ? {} : { rulesOut: module.RULES_OUT }),
    sorts: markedSorts(module),
    ...(mode.ringSorts === undefined ? {} : { ringSorts: mode.ringSorts(module) }),
    ...answerElements(module, mode),
    ...boardReads(module, mode),
    ...elementValues(module, mode),
    execute: (b, m) => applyMove(module, b, m),
    ...notThePlayers(module, mode),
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
    ...linkMarks(module),
    ...sideMarks(module),
    move: (targets, b) => fillMoveOf(module, mode, targets, b),
    ...(module.STATED === undefined ? {} : { stated: module.STATED }),
    ...(pieces === null ? {} : { piece: (n: number) => pieces[n] }),
    // A number term said as the board writes its numbers: a letter where they
    // are letters.
    ...(module.deal?.lettered === undefined
      ? {}
      : { value: numberWords(module.deal, module.numbers ?? []) }),
    shows: (b, at) => showsOf(module, b, at),
  });
  return {
    hint: { ...described.hint, rungs: module.SAYS_KINDS ?? [] },
    ...(described.rulesOut === undefined ? {} : { rulesOut: described.rulesOut }),
  };
}

/** How many elements a step may decide, the answer's and the marks beside it,
 * what each holds, and which make some of the answer. */
function elementValues(
  module: FillHintModule,
  mode: ModeHint,
): Pick<FiringHintSpec, "size" | "valueAt" | "builds"> {
  const beside = besideOf(module, mode);
  return {
    builds: buildsOf(module, mode),
    size: (b) => b.values.length + (beside?.held(b).length ?? 0),
    valueAt: (b, c) =>
      c < b.values.length ? b.values[c] : (beside?.held(b)[c - b.values.length] ?? 0),
  };
}

/** What makes some of the answer: a square opened on a board opened a square
 * at a time, and otherwise any value of the answer an open element does not
 * read as, or the one it does where the board draws another there. What the
 * player marks beside the answer is none of it. */
function buildsOf(module: FillHintModule, mode: ModeHint): FiringHintSpec["builds"] {
  const opens = module.probed?.opens;
  if (opens !== undefined) return (_, t) => t.value === opens;
  const blank = module.play?.blank;
  const beside = besideOf(module, mode);
  return (b, t) =>
    t.field === undefined &&
    (beside === null || beside.index(b, t) < 0) &&
    (t.value !== blank ||
      b.values[
        module.answerSort === "edge" ? edgeOf(module, b, t) : t.y * b.w + t.x
      ] !== 0);
}

/** A mark naming a clue at a center is an arrow aimed at it. */
const aimsOf = (module: FillHintModule): boolean => aimedKind(module) !== null;

/** The squares a link to clue `q` reaches: the clue's square, or those under
 * the center an arrow aims at. */
function linkedCells(
  module: FillHintModule,
  board: FillBoard,
  on: { readonly clue: string },
  q: number,
): readonly number[] {
  return aimsOf(module)
    ? spaceOf(module, board).centerCells[linkedCell(board, on, q)]
    : [linkedCell(board, on, q)];
}

/** The edge a step's point names: a tiling's by its number. */
function edgeOf(module: FillHintModule, b: FillBoard, p: Point): number {
  const sp = spaceOf(module, b);
  return sp.tiling ? p.x : elementAtPoint(sp, p);
}

/** The walk of `board` at tier `cap`: from the board as the player has it, or
 * as a probed board has opened it, or along its chains, its numbered lines or
 * its links read at a glance. */
function fillWalk(
  module: FillHintModule,
  mode: ModeHint,
  board: FillBoard,
  cap: number,
): Walked {
  board = hintedBoard(module, board);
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
  if (mode.walk !== undefined) return mode.walk(module, board, { marks, entries });
  const through = throughNumbers(module.play);
  if (through !== null) {
    const along = lineContinuity(board, marks, through);
    return {
      marks,
      entries,
      reads: (f) => along.numbersOf(premiseOf(marks, f)),
      writes: along.writes,
    };
  }
  return glancedWalk(module, board, cap, { marks, entries });
}

/** The walk of a board whose links are read at a glance, where they are, and
 * otherwise the ladder's own. */
function glancedWalk(
  module: FillHintModule,
  board: FillBoard,
  cap: number,
  { marks, entries }: NonNullable<Walked>,
): Walked {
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
function doneOf(module: FillHintModule): Pick<FiringHintSpec, "done"> {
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

/** On the edges a step names an edge by its half-grid point, where the
 * gesture clicks, and rings it there, or asks for a mode's own marks. */
function answerElements(
  module: FillHintModule,
  mode: ModeHint,
): Pick<FiringHintSpec, "elements" | keyof ReturnType<typeof recastBy>> {
  if (module.answerSort !== "edge") return {};
  const beside = besideOf(module, mode);
  return {
    ...recastBy(module, mode),
    elements: {
      // A square or a face the player marks is an element past the edges.
      point: (b, e) =>
        beside !== null && e >= b.values.length
          ? beside.point(b, e - b.values.length)
          : spaceOf(module, b).tiling
            ? tiledPoint(e)
            : pointOfElement(spaceOf(module, b), e),
      index: (b, p) => {
        const c = beside?.index(b, p) ?? -1;
        return c < 0 ? edgeOf(module, b, p) : b.values.length + c;
      },
      ringKind: ASKED_EDGE,
      // A step rings edges, or what is marked beside them, or what the mode
      // names them.
      ringNoun: (b, rung) =>
        mode.ringNoun !== undefined
          ? mode.ringNoun
          : beside !== null && rung.every((p) => beside.index(b, p) >= 0)
            ? beside.noun
            : "edge",
    },
  };
}

/** What the board reads of a fact where the walk's marks do not: what holds
 * already, what a square's strike decides, and what draws nothing. */
function boardReads(
  module: FillHintModule,
  mode: ModeHint,
): Pick<FiringHintSpec, "holds" | "struck" | "unseen"> {
  const { play } = module;
  const beside = besideOf(module, mode);
  return {
    // What the board reads of an open edge is never asked for: a closed
    // group's inside (`play.closed`), beside a value held alone
    // (`play.alone`), and past the lines a square can have or a complete
    // piece of line (`play.lines`).
    ...(module.oneRegion === undefined &&
    play?.alone === undefined &&
    play?.lines === undefined &&
    beside?.shows === undefined
      ? {}
      : {
          holds: (b: FillBoard, grid: CellMarks["grid"], f: MovedFact) =>
            f.kind === STRIKE_EDGE
              ? f.value === play?.secondary &&
                beside?.shows?.(module, b, grid, f.at) === true
              : f.kind === PLACE &&
                (heldValues(module, b, grid)[f.at] === f.value ||
                  mode.holds?.(module, b, grid, f) === true),
        }),
    // A mark is decided by striking the other value from it, and a square a
    // line runs to already shows it holds one.
    ...(beside === null || mode.beside !== undefined
      ? {}
      : {
          struck: (b: FillBoard, grid: CellMarks["grid"], c: number, gone: number) => {
            const { primary, secondary } = twoValued(play);
            const value = primary + secondary - gone;
            if (beside.held(b)[c] === value) return null;
            if (value === primary && beside.shows?.(module, b, grid, c) === true)
              return null;
            return { element: b.values.length + c, value };
          },
        }),
    ...unseenOf(module),
  };
}

/** The lines a step also draws from its own, where a rule carries them on
 * (`play.trace.carries`). */
function carriesOf({ play }: FillHintModule): Pick<FiringHintSpec, "carries"> {
  const clauses = play?.trace?.carries;
  return clauses === undefined
    ? {}
    : { carries: { line: twoValued(play).primary, clauses } };
}

/** A group the walls close off shows that nothing divides it, so opening an
 * edge inside tells the player nothing; but opening a wall the board draws,
 * which its reading takes as none, does.
 * And a value held alone empties what else is at its squares, so ruling one of
 * those out in the same step draws nothing. A board of lines shows what they
 * settle, so no step asks a cross for it. */
function unseenOf(module: FillHintModule): Pick<FiringHintSpec, "unseen"> {
  const opens = module.probed?.opens;
  if (
    module.oneRegion === undefined &&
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
function notThePlayers(
  module: FillHintModule,
  { byBoard }: ModeHint,
): Pick<FiringHintSpec, "cleared" | "byBoard"> {
  return {
    // Placing a value held alone empties what was ruled out beside it, which
    // is no edit of the player's to follow a step by.
    ...(module.play?.alone === undefined
      ? {}
      : {
          cleared: (b: FillBoard, e: number) =>
            b.values[e] === 0 &&
            besideAlone(spaceOf(module, b), b.values, module.play?.alone ?? 0, e),
        }),
    ...(byBoard === undefined
      ? {}
      : { byBoard: (before, after, e, m) => byBoard(module, before, after, e, m) }),
  };
}

/** A step's targets and a move's facts as a mode has them. Marks beside the
 * edges and edges are steps of their own, said in words of their own. */
function recastBy(
  module: FillHintModule,
  mode: ModeHint,
): Pick<FiringHintSpec, "recast" | "claims" | "split"> {
  const { recast, claims } = mode;
  const beside = besideOf(module, mode);
  return {
    ...(claims === undefined ? {} : { claims: (...of) => claims(module, ...of) }),
    ...(recast === undefined
      ? {}
      : {
          recast: (...of) => recast(module, ...of),
          split: (targets, b) => {
            const marked = (t: FillTarget) => (beside?.index(b, t) ?? -1) >= 0;
            return [targets.filter(marked), targets.filter((t) => !marked(t))].filter(
              (group) => group.length > 0,
            );
          },
        }),
  };
}

/** Where a cell's mark is a link, the links a step asks for. */
function linkMarks(module: FillHintModule): Pick<FiringHintSpec, "marks"> {
  const links = module.play?.links;
  if (links === undefined) return {};
  return {
    marks: {
      target: (at, q) => ({ ...at, value: q, mark: true }),
      isMark: (t) => t.mark === true,
      markAt: (b, c) => b.mark[c],
      ring: {
        kind: aimsOf(module) ? AIM : LINK,
        of: (t: FillTarget, b: FillBoard): FillLink | FillAim => {
          const cell = t.y * b.w + t.x;
          return { cell, to: linkedCell(b, links, t.value) };
        },
      },
    },
  };
}

/** The mark across a side an extra has a step ask for (`ExtraPart.asks`): a
 * step of its own, placed before the step that cites it. */
function sideMarks(module: FillHintModule): Pick<FiringHintSpec, "ties"> {
  const ties = extraPartsOf(module)
    .find((part) => part.asks)
    ?.asks?.(module);
  return ties === undefined ? {} : { ties };
}

/** The move that makes `targets` on `b`. */
function fillMoveOf(
  module: FillHintModule,
  mode: ModeHint,
  targets: readonly FillTarget[],
  b: FillBoard,
): FillMove {
  const opens = module.probed?.opens;
  const cell = (t: FillTarget) => [t.y * b.w + t.x, t.value];
  // A step's targets are all to be opened or none are (`split`).
  if (opens !== undefined && targets.every((t) => t.value === opens))
    return { probe: targets.map((t) => t.y * b.w + t.x) };
  const element = (t: FillTarget) =>
    module.answerSort === "edge" ? [edgeOf(module, b, t), t.value] : cell(t);
  const beside = besideOf(module, mode);
  const besideAt = (t: FillTarget): number => beside?.index(b, t) ?? -1;
  const values = targets.filter((t) => t.mark !== true && t.field === undefined);
  const set = values.filter((t) => besideAt(t) < 0).flatMap(element);
  const marked = values
    .filter((t) => besideAt(t) >= 0)
    .flatMap((t) => [besideAt(t), t.value]);
  const own: Record<string, number[]> = {};
  for (const t of targets) {
    if (t.field === undefined) continue;
    own[t.field] ??= [];
    own[t.field].push(edgeOf(module, b, t), t.value);
  }
  const mark = targets.filter((t) => t.mark === true).flatMap(cell);
  return {
    ...(set.length > 0 ? { set } : {}),
    ...(mark.length > 0 ? { mark } : {}),
    ...own,
    ...(beside !== null && marked.length > 0
      ? (beside.edit?.(b, marked) ?? { [beside.field]: marked })
      : {}),
  };
}

/** What square `{x, y}` shows: the number written on it, the first of the
 * kinds that has one, where no kind says its values; else its name. */
function showsOf(
  module: FillHintModule,
  b: FillBoard,
  { x, y }: Point,
): number | string {
  const said = module.deal?.said;
  const at = y * b.w + x;
  const values = (module.numbers ?? []).flatMap((kind) => {
    const list = listOf(b.dealt, kind);
    const v = list.valueAt[at];
    return v < 0 ? [] : [{ kind, v }];
  });
  if (said === undefined) return values[0]?.v ?? -1;
  return squareName(values.map(({ kind, v }) => said[kind]?.[v] ?? v));
}
