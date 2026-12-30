/**
 * What a fill game's board is judged by: the answer the clues alone reach,
 * the rules, and the hooks that compare the player's board with them. Built
 * once here from the board and the compiled module, so no game writes its
 * own (`openspec/changes/a-game-from-its-description-alone`).
 */

import type { SolveResult } from "../contract/game.ts";
import { PUZZLE_NOT_REASONABLE } from "../contract/hint-refusal.ts";
import type { RulesOf } from "../contract/rules.ts";
import {
  MULTIPLE_SOLUTIONS,
  NO_SOLUTION,
  NOT_STARTED,
} from "../contract/solve-failure.ts";
import type { GameStatus } from "../contract/types.ts";
import { entryMistake } from "../hint/entry-mistakes.ts";
import type { EdgeValuePainter } from "../render/pieces/edge-value.ts";
import { type Answer, answerCache, solveFromAnswer } from "../solve/answer-search.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import { describedRules } from "../solve/described-rules.ts";
import type { ClueKind, Clues } from "./board.ts";
import {
  asDealt,
  type FillBoard,
  type FillModule,
  notesDealtFull,
  ruledValues,
  spaceOf,
  writesRows,
} from "./board.ts";
import { claimedValues } from "./claims.ts";
import type { CountRecord } from "./counts.ts";
import type { DiscPlace } from "./discs.ts";
import type { Edit } from "./edit.ts";
import { wrongFeatures } from "./features.ts";
import { holdsArrow, lineAt } from "./line-room.ts";
import type { FillMove } from "./notes.ts";
import { opensCells, type Probed } from "./probe.ts";
import { probedAnswer } from "./probe-answer.ts";
import { rowOutcome, rowsOf, wonGrid } from "./row-probe.ts";
import { answerSearched, type SearchedFillModule, searches } from "./search.ts";
import { isAnswerOf, solveBoard } from "./solving.ts";
import type { MarkRecord } from "./state.ts";
import { type ModeMarkKind, stateOf } from "./states.ts";
import type { MarginSides } from "./value-margin.ts";

/** A cell the player's board holds against the answer: its value, the mark
 * on it, or its notes, which leave the answer out; or a tie the answer does
 * not bear out, `cell` then its edge; or a mode's own mark (`state.ts`),
 * `cell` then what that says. */
export interface FillMistake {
  readonly cell: number;
  readonly kind: CoreMarkKind | ModeMarkKind;
  /** On a board of features, the slots of the cell its value or notes decide
   * against the answer, a bit a feature; absent where none does. */
  readonly slots?: number;
}

/** What the answer is judged with that the compiled module does not say. */
export interface AnswerReading {
  /** The value an open cell is read as for the answer check, where the
   * answer is the other values alone (Tents' grass); `null` where every
   * cell must be filled. */
  readonly blank: number | null;
  /** How each value prints in the text format on a board, three
   * characters. */
  readonly glyphs: (board: FillBoard) => Readonly<Record<number, string>>;
  /** The clue kinds whose number is one of the answer's values, printed as
   * its glyph. */
  readonly glyphClues?: readonly ClueKind[];
  /** The clue kinds that sit at lines, printed past each line's end. */
  readonly lineClues: readonly ClueKind[];
  /** The list kinds at lines: a column's printed stacked above it, and a
   * row's after it. */
  readonly lineLists?: readonly ClueKind[];
  /** The clue kinds at slots, printed in a rim round the grid. */
  readonly slotClues?: readonly ClueKind[];
  /** The probed kind among those at slots, whose clues are written their own
   * way (`probedText`). */
  readonly probed?: Probed;
  /** The records of the clue at the board drawn as counts (`play.counts`),
   * printed beneath the grid as the board draws them, each its value's
   * glyph and its count. */
  readonly counts?: (board: FillBoard) => readonly CountRecord[];
  /** The records of the clue at the board drawn as a list (`play.list`),
   * printed beneath the grid a line a length, each its members' glyphs. */
  readonly list?: (board: FillBoard) => readonly ArrayLike<number>[];
  /** The clue kinds `board`'s ruleset does not deal, which print no rim
   * (Salad's border on a Numbers board). */
  readonly off?: (board: FillBoard) => ReadonlySet<string>;
  /** The clue kinds at lines one a value, printed before each line's start
   * or after its end a value a column, as a board's margin is laid. */
  readonly valueMargins?: {
    readonly kinds: readonly ClueKind[];
    readonly sides: (board: FillBoard) => MarginSides;
  };
  /** The clue kinds written as numbers on their cells, printed there in
   * place of the cell's value. */
  readonly numbers?: readonly ClueKind[];
  /** A number of a kind as printed, where it is not its numeral: the sign
   * its kind says it is (`said`), a capital where its kind's values are
   * letters (`clueDrawn`), or a stone's color's initial (`play.stones`). */
  readonly numberText?: (kind: ClueKind, n: number) => string;
  /** The mark of a square printed as shaded (`play.squares`' `paint`). */
  readonly shaded?: number;
  /** The clue kind drawn as frames (`play.frames`), printed before the
   * number on its cell as the capital its frame's name begins with, `S`
   * square, `T` tall, `W` wide: upstream Rectangles' text, beside its
   * Patches clues. */
  readonly frames?: {
    readonly kind: ClueKind;
    readonly said: Readonly<Record<number, string>>;
  };
  /** The clue kind that is the empty square's ball (`play.numbers.empty`),
   * printed on an open cell as the ball's letter. */
  readonly ball?: ClueKind;
  /** Where the board has gaps between its cells (`play.gaps`), the clue in
   * the one between cells `a` and `z` as one character, a space for none:
   * printed in place of the wall between them. */
  readonly gap?: (board: FillBoard, a: number, z: number) => string;
  /** Each cell's part of the partition printed as walls between its parts
   * (`walledParts`), as the board draws it. */
  readonly walls?: (board: FillBoard) => ArrayLike<number> | null;
  /** Where the answer's values sit on the edges, each value's text by its
   * painter, printed in place of the wall between the edge's two cells, and
   * the space the board's edges are numbered on. */
  readonly edges?: {
    readonly text: Readonly<Record<number, EdgeValuePainter>>;
    readonly space: (board: FillBoard) => GridSpace;
    /** Whether a wall is drawn across the edge, which the text writes `#`. */
    readonly walled?: (board: FillBoard, e: number) => boolean;
  };
  /** The dealt partition whose parts hold the part clues. */
  readonly partition?: ClueKind;
  /** The clue kinds at the partition's parts, each printed after the row
   * of its part's first cell as its number and its sign (`play.signs`). */
  readonly partClues?: {
    readonly kinds: readonly ClueKind[];
    readonly signs: Readonly<Record<string, string | readonly string[]>>;
  };
  /** The clue kinds at centers, each clue printed where it sits, a square's
   * middle, an edge or a corner: `o` at its kind's least value, `O` past it
   * (upstream Galaxies' white and black dots). */
  readonly centerClues?: {
    readonly kinds: readonly ClueKind[];
    readonly least: Readonly<Record<string, number>>;
  };
  /** The clue kinds on discs, each with where they sit and its least and
   * most value. At corners, each is printed after the wall line its corner
   * lies on as its text (`signedText`), `.` at a corner without one; at
   * points, in the point's own place on the wall line. */
  readonly discClues?: {
    readonly place: DiscPlace;
    readonly kinds: readonly ClueKind[];
    readonly signs: Readonly<Record<string, string | readonly string[]>>;
    readonly range: (kind: ClueKind, b: FillBoard) => readonly [number, number];
  };
}

/** The board's one answer: the one its desc holds; else, where the game
 * searches, the search's, and in any other the one the clues alone reach at
 * the top tier. `null` where there is none to compare with. */
export function answerOf(
  module: SearchedFillModule,
  board: FillBoard,
): Int16Array | null {
  if (board.held !== null) return board.held;
  // Not dealt yet: there is nothing to compare with.
  if (board.undealt !== null) return null;
  const searched =
    stateOf(module)?.answers?.(module, board) ??
    (searches(module) ? answerSearched(module, board) : null);
  if (searched !== null) return searched.kind === "one" ? searched.solution : null;
  const found = reached(board.dealt as object, (): Answer<Int16Array> => {
    const got = solveBoard(module, asDealt(module, board), module.tiers.length - 1);
    return got.verdict === "solved"
      ? { kind: "one", solution: got.values }
      : { kind: "none" };
  });
  return found.kind === "one" ? found.solution : null;
}

/** The answer the ladder reaches, keyed on a board's clues, which every state
 * of one game shares: the mistake check asks after every move. */
const reached = answerCache<object, Int16Array>();

/** The answer a deal's `aux` holds: a base-36 digit a cell, or, where a
 * value is past one digit (a wide domain's), the values in decimal with
 * commas between. */
export const encodeAnswer = (values: ArrayLike<number>): string => {
  const all = Array.from(values);
  return all.every((v) => v < 36)
    ? all.map((v) => v.toString(36)).join("")
    : all.join(",");
};

function decodeAnswer(aux: string, n: number): Int16Array | null {
  if (aux.includes(",")) {
    const values = aux.split(",");
    if (values.length !== n || !values.every((v) => /^\d+$/.test(v))) return null;
    return Int16Array.from(values, Number);
  }
  if (aux.length !== n || !/^[0-9a-z]*$/.test(aux)) return null;
  return Int16Array.from(aux, (ch) => Number.parseInt(ch, 36));
}

/** The values the answer check reads: an open cell as `blank`, where the
 * reading has one. */
export function checked(reading: AnswerReading, board: FillBoard): Int16Array {
  const { blank } = reading;
  return blank === null
    ? board.values
    : Int16Array.from(board.values, (v) => (v === 0 ? blank : v));
}

export function status(
  module: FillModule,
  reading: AnswerReading,
  board: FillBoard,
): GameStatus {
  const g = stateOf(module)?.judged?.(module, board) ?? checked(reading, board);
  const rows = rowsOf(module);
  if (rows !== null) return rowOutcome(rows, board);
  // A checked board is won by the check alone.
  if (module.play?.check !== undefined)
    return board.checked === "right" ? "solved" : "ongoing";
  if (board.undealt !== null) return "ongoing";
  if (reading.blank === null && g.includes(0)) return "ongoing";
  const { held } = board;
  if (held !== null) return g.every((v, c) => v === held[c]) ? "solved" : "ongoing";
  if (!isAnswerOf(module, board, g)) return "ongoing";
  return squaresHold(module, board, g, board.squares) ? "solved" : "ongoing";
}

/** Whether the player's marks on the squares (`play.squares`), `placed`,
 * hold of the whole answer `g`. */
function squaresHold(
  module: FillModule,
  board: FillBoard,
  g: Int16Array,
  placed: ArrayLike<number> | null,
): boolean {
  if (placed === null) return true;
  const { marksHold } = module;
  if (marksHold === undefined) throw new Error("play squares: no marksHold");
  const masks = squareMasks(module, placed);
  return marksHold(g, spaceOf(module, board), board.dealt, board.variations, masks);
}

/** The values each square's mark allows, a mask of them: every one where the
 * square is unmarked. */
function squareMasks(module: FillModule, placed: ArrayLike<number>): Uint8Array {
  const both = module.edgeMarkValues ?? 0;
  return Uint8Array.from(placed, (v) => (v === 0 ? both : 1 << v));
}

/** Whether a solve shades square `c`: one the answer's lines leave out that
 * holds no arrow, on a board that draws it so (`play.squares`' `paint`). On any
 * other the lines say what a square holds, and a solve keeps no mark on one. */
const shadedBy = (
  module: FillModule,
  board: FillBoard,
  answer: Int16Array,
  c: number,
): boolean =>
  module.play?.squares?.paint === "shade" &&
  !holdsArrow(module, board, c) &&
  !lineAt(module.play, spaceOf(module, board), answer, c);

/** The edit that fills every cell with the answer and clears every mark. A
 * cell the answer washes and leaves blank is left open, or as the player
 * marked it: the wash already says it. */
function fillWith(module: FillModule, board: FillBoard, answer: Int16Array): Edit {
  const state = stateOf(module);
  if (state?.fill !== undefined) return state.fill(module, board, answer);
  const set: number[] = [];
  const mark: number[] = [];
  // Where squares are opened, the answer's open ones are probed.
  const probes: number[] = [];
  const opens = opensCells(module.probed) ? module.probed?.opens : undefined;
  const square = [...(board.squares ?? [])].flatMap((v, c) => {
    const want = shadedBy(module, board, answer, c) ? (module.play?.secondary ?? 0) : 0;
    return v === want ? [] : [c, want];
  });
  const { washed, play } = module;
  const sp = spaceOf(module, board);
  for (let c = 0; c < answer.length; c++) {
    const shown =
      washed !== undefined &&
      answer[c] === play?.blank &&
      washed(answer, sp, board.dealt, c);
    const want = shown && board.values[c] !== answer[c] ? 0 : answer[c];
    if (!board.fixed[c] && board.values[c] !== want) {
      if (want === opens) probes.push(c);
      else set.push(c, want);
    }
    if (board.mark[c] >= 0) mark.push(c, -1);
  }
  return {
    ...(probes.length > 0 ? { probe: probes } : {}),
    set,
    mark,
    ...(square.length > 0 ? { square } : {}),
    ...state?.unfill?.(board),
  };
}

/** Keyed on a board's held answer, which every state of one game shares:
 * Solve is asked of a probed board at every load. */
const probedCounts = new WeakMap<Int16Array, ReturnType<typeof probedAnswer>>();

function probedCount(module: SearchedFillModule, board: FillBoard) {
  const { held } = board;
  if (held === null) throw new Error("probed count: the board holds no answer");
  const known = probedCounts.get(held) ?? probedAnswer(module, board);
  probedCounts.set(held, known);
  return known;
}

export function solve(
  module: SearchedFillModule,
  orig: FillBoard,
  curr: FillBoard,
  aux?: string,
): SolveResult<Edit> {
  if (curr.undealt !== null) return { ok: false, error: NOT_STARTED };
  // A board of rows is won by writing the answer as one.
  if (rowsOf(module) !== null) {
    if (curr.held === null) throw new Error("solve: the board holds no answer");
    return { ok: true, move: { row: Array.from(curr.held) } };
  }
  // A count past its budget settles nothing, and the held answer is taken. A
  // board opened a square at a time has the one answer (`probe-answer.ts`),
  // and one dealt at its first probe holds it only from then on.
  if (
    module.probed !== undefined &&
    !opensCells(module.probed) &&
    probedCount(module, orig) === "several"
  )
    return { ok: false, error: MULTIPLE_SOLUTIONS };
  const given =
    curr.held ??
    orig.held ??
    (aux === undefined ? null : decodeAnswer(aux, orig.values.length));
  if (given !== null) {
    const fill = fillWith(module, curr, given);
    return {
      ok: true,
      move: module.play?.check !== undefined ? { ...fill, check: [] } : fill,
    };
  }
  const found =
    stateOf(module)?.answers?.(module, orig) ??
    (searches(module) ? answerSearched(module, orig) : null);
  if (found !== null) return solveFromAnswer(found, (a) => fillWith(module, curr, a));
  const got = solveBoard(module, asDealt(module, orig), module.tiers.length - 1);
  if (got.verdict !== "solved")
    return {
      ok: false,
      error: got.verdict === "impossible" ? NO_SOLUTION : PUZZLE_NOT_REASONABLE,
    };
  return { ok: true, move: fillWith(module, curr, got.values) };
}

/** Each value that is not the answer's, an open one never among them. */
const value: MarkRecord<"value"> = {
  kind: "value",
  slotted: true,
  judge(module, board, answer) {
    // A wall of a claim that may still grow is no mistake: it says whose its
    // squares are, which an open edge inside it the answer walls says wrong.
    const values = claimedValues(module, board, () => spaceOf(module, board));
    return [...answer.keys()].filter((c) => values[c] !== 0 && values[c] !== answer[c]);
  },
  clear: (_module, _board, at) => ({ set: [at, 0] }),
};

/** Each mark naming an element that does not hold with those before it that
 * did, by its `means` and by the checks that read it: judged one at a time,
 * two marks that exclude each other would both pass. A mark on the squares is
 * judged apart. */
const mark: MarkRecord<"mark"> = {
  kind: "mark",
  judge(module, board, answer) {
    const { marksHold, markHolds } = module;
    const sp = spaceOf(module, board);
    const meant =
      markHolds === undefined
        ? []
        : refusedMarks(board.mark, (kept) => markHolds(answer, sp, board.dealt, kept));
    const read =
      marksHold === undefined || board.squares !== null
        ? []
        : refusedMarks(board.mark, (kept) =>
            marksHold(answer, sp, board.dealt, board.variations, kept),
          );
    return [...meant, ...read];
  },
  clear: (_module, _board, at) => ({ mark: [at, -1] }),
};

/** The cells of `marks` that `holds` refuses beside those before them. */
function refusedMarks(
  marks: Int32Array,
  holds: (kept: Int32Array) => boolean,
): number[] {
  const out: number[] = [];
  const kept = new Int32Array(marks.length).fill(-1);
  for (let c = 0; c < kept.length; c++) {
    if (marks[c] < 0) continue;
    kept[c] = marks[c];
    if (!holds(kept)) {
      kept[c] = -1;
      out.push(c);
    }
  }
  return out;
}

/** Each open cell whose notes leave out its answer: a note set the hint would
 * reason from falsely (`entryMistake`). */
const note: MarkRecord<"note"> = {
  kind: "note",
  slotted: true,
  judge(module, board, answer) {
    const notes = board.pencil;
    if (notes === null) return [];
    const read = { answer, entry: board.values, notes };
    // Kept full, the notes lose a value wherever it is placed, by the board's
    // hand and not the player's: the wrong placement is the one mistake, and
    // the answer it took from its own cell is no second.
    const placedElsewhere = (c: number): boolean =>
      module.play?.fullNotes === true &&
      board.values.some((v, d) => d !== c && v === answer[c]);
    // Beside rows, only the player takes a note off, so a square left none has
    // lost its answer with the rest.
    const emptied = (c: number): boolean => writesRows(module) && notes[c] === 0;
    return [...answer.keys()].filter(
      (c) =>
        !board.fixed[c] &&
        (emptied(c) || (entryMistake(read, c) === "note" && !placedElsewhere(c))),
    );
  },
  // Cleared of them, or, where the notes are kept full, given every value its
  // domain has.
  clear: (module, board, at) =>
    notesDealtFull(module)
      ? { notes: [at, module.domainOf(spaceOf(module, board), board.dealt, at)] }
      : {
          type: "set",
          x: at % board.w,
          y: Math.floor(at / board.w),
          n: 0,
          pencil: true,
        },
};

/** Each tie the answer does not bear out (`tieHolds`). */
const tie: MarkRecord<"tie"> = {
  kind: "tie",
  judge(module, board, answer) {
    const ties = board.tie;
    if (ties === null) return [];
    const sp = spaceOf(module, board);
    return [...ties.keys()].filter(
      (e) => ties[e] === 1 && module.tieHolds?.(answer, sp, board.dealt, e) === false,
    );
  },
  clear: (_module, _board, at) => ({ tie: [at, 0] }),
};

/** Each square's mark the answer does not bear out, judged alone: no two
 * squares' marks exclude each other. */
const square: MarkRecord<"square"> = {
  kind: "square",
  judge(module, board, answer) {
    const { squares } = board;
    if (squares === null) return [];
    return [...squares.keys()].filter((c) => {
      if (squares[c] === 0) return false;
      const alone = new Uint8Array(squares.length);
      alone[c] = squares[c];
      return !squaresHold(module, board, answer, alone);
    });
  },
  clear: (_module, _board, at) => ({ square: [at, 0] }),
};

/** Every board's kinds of mark, in the order their mistakes are listed. */
const EVERY_BOARD = [value, mark, note, tie, square] as const;

type CoreMarkKind = (typeof EVERY_BOARD)[number]["kind"];

/** The kinds of mark of a board of `module`'s: the mode's own, then every
 * board's, each replaced by the mode's of that kind where it has one. */
function marksOfBoard(module: FillModule): readonly MarkRecord[] {
  const own = stateOf(module)?.marks ?? [];
  return [
    ...own.filter((o) => !EVERY_BOARD.some((r) => r.kind === o.kind)),
    ...EVERY_BOARD.map((r) => own.find((o) => o.kind === r.kind) ?? r),
  ];
}

/**
 * Each mark the board's one answer refuses, by its kind (`state.ts`). None on
 * a board the ladder cannot finish, which has no answer to compare with, nor
 * on a dead one, which takes no move to fix a mark by until Undo revives it.
 */
export function findMistakes(
  module: SearchedFillModule,
  board: FillBoard,
): readonly FillMistake[] {
  const answer = answerOf(module, board);
  if (answer === null || board.dead !== null) return [];
  // A board of rows that is won or lost shows its answer.
  const rows = rowsOf(module);
  if (rows !== null && rowOutcome(rows, board) !== "ongoing") return [];
  return marksOfBoard(module).flatMap((record) =>
    record.judge(module, board, answer).map((cell) => {
      const m = { cell, kind: record.kind as FillMistake["kind"] };
      return record.slotted ? slotted(module, board, answer, m) : m;
    }),
  );
}

/** Mistake `m` with, on a board of features, the cell's slots it decides
 * wrong. */
function slotted(
  module: FillModule,
  board: FillBoard,
  answer: Int16Array,
  m: FillMistake,
): FillMistake {
  const names = module.play?.numbers?.features?.names;
  const of = module.featuresOf;
  if (names === undefined || of === undefined) return m;
  const slots = wrongFeatures(board, m.cell, answer[m.cell], of, names.length);
  return slots === 0 ? m : { ...m, slots };
}

/** What takes back the mistake `m`: fields of the clearing edit, or a move. */
function clearing(
  module: FillModule,
  board: FillBoard,
  m: FillMistake,
): Edit | FillMove {
  const record = marksOfBoard(module).find((r) => r.kind === m.kind);
  if (record === undefined) throw new Error(`fill: no mark of kind ${m.kind}`);
  return record.clear(module, board, m.cell);
}

/** One edit, each mistaken mark cleared and each mistaken cell emptied, then
 * the moves of the marks no edit writes. Emptying an edge inside a claim ends
 * the claim, and its walls are then read as walls (`claimedValues`), which may
 * be wrong too: the cells are emptied again until none of the board's values
 * is a mistake. */
export function clearMistakes(
  module: SearchedFillModule,
  board: FillBoard,
  mistakes: readonly FillMistake[],
): readonly FillMove[] {
  const emptied = new Map<number, Edit | FillMove>();
  // The mistakes of the board with its wrong cells emptied: a note a wrong
  // placing struck elsewhere is a mistake only once the placing is gone.
  let wrong = mistakes;
  for (;;) {
    const fresh = wrong.filter((m) => m.kind === "value" && !emptied.has(m.cell));
    if (fresh.length === 0) break;
    for (const m of fresh) emptied.set(m.cell, clearing(module, board, m));
    const values = board.values.slice();
    for (const taken of emptied.values()) {
      const set = (taken as Edit).set ?? [];
      for (let i = 0; i < set.length; i += 2) values[set[i]] = set[i + 1];
    }
    wrong = findMistakes(module, { ...board, values });
  }
  const edit: Record<string, number[]> = {};
  const moves: FillMove[] = [];
  for (const taken of [
    ...emptied.values(),
    ...wrong.filter((m) => m.kind !== "value").map((m) => clearing(module, board, m)),
  ]) {
    if ("type" in taken) moves.push(taken);
    else
      for (const [field, list] of Object.entries(taken as Record<string, number[]>)) {
        edit[field] ??= [];
        edit[field].push(...list);
      }
  }
  return [...(Object.keys(edit).length > 0 ? [edit as Edit] : []), ...moves];
}

/** The first cell in reading order whose value is not the solved board's,
 * given the solved board's value, or opened where that is what gives it. */
export function revealOne(
  module: FillModule,
  board: FillBoard,
  solved: FillBoard,
): Edit | null {
  for (let c = 0; c < board.values.length; c++)
    if (!board.fixed[c] && board.values[c] !== solved.values[c])
      return opensCells(module.probed) && solved.values[c] === module.probed?.opens
        ? { probe: [c] }
        : { set: [c, solved.values[c]] };
  return null;
}

/** The rules, read on the board's values as they stand: an open cell is
 * undecided. */
export function rulesOf(module: FillModule): RulesOf<FillBoard> {
  // The live checks read the values alone: a mark is judged against the
  // answer (`findMistakes`), never live. A washed cell holds the secondary
  // value, which a piece there would break, and so does an open edge inside
  // a group the walls close off that is one region.
  const { units, isAnswer, CALLOUTS, callouts, probed } = module;
  // Where the board is checked, a probed clue the marks break is the check's
  // to show, so it is no live error.
  const hidden =
    module.play?.check !== undefined && probed !== undefined
      ? `clue.${probed.kind}`
      : null;
  const violations: typeof module.violations =
    hidden === null
      ? module.violations
      : (...args) => module.violations(...args).filter((v) => v.rule !== hidden);
  return describedRules(
    { units, violations, isAnswer, CALLOUTS, callouts },
    {
      grid: (b) => (writesRows(module) ? wonGrid(module, b) : ruledValues(module, b)),
      // The board's own space: the units its variations have, and its
      // blocks, cut or dealt.
      space: (b) => spaceOf(module, b),
      // A square the player marked narrows what its lines may be (the
      // compiled checks read it); a module without such marks takes neither
      // argument past `variations`.
      // A mode may narrow what each element may be beyond its value.
      deals: (b): [Clues, readonly string[], ArrayLike<number>?] => {
        const state = stateOf(module);
        if (state?.cands !== undefined)
          return [b.dealt, b.variations, state.cands(module, b)];
        return b.squares === null
          ? [b.dealt, b.variations]
          : [b.dealt, b.variations, squareMasks(module, b.squares)];
      },
    },
  );
}
