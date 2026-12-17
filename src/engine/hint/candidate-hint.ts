/**
 * Shared hint-*plan* plumbing for the candidate-elimination games — every
 * pencil-notes puzzle whose hint sets and strikes candidate notes and places a
 * value when a cell's notes collapse to one.
 *
 * This module owns the pure plan helpers (the naked singles, lazy populate,
 * the obvious clean and the setup they make, the implied notes, the evidence a
 * step's words name and the values a strike's name) and the generic
 * `keepCandidateHintTrack` / `refreshCandidateHintStep`. The walk that
 * composes them into a plan is `candidate-walk.ts`. See
 * `docs/hints-candidates.md` § "What every game does".
 */

import { valueBit, valuesOneTo } from "../board/candidate-bits.ts";
import type { HintResult, HintStep, HintTrackVerdict } from "../contract/game.ts";
import { DEDUCTION_EXHAUSTED } from "../contract/hint-refusal.ts";
import {
  CELL,
  Narration,
  NOTE,
  type Sentence,
  unshaped,
} from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import type { FillMove } from "../fill/notes.ts";
import { markAllPress, type PointerAction } from "../input/hint-gesture.ts";
import { type NoteTakingUi, noteEntryGesture } from "../mechanics/note-taking-cell.ts";
import type { CellMarks } from "../solve/cell-marks.ts";
import type { CellRegion } from "./latin-hint.ts";
import type { Judging } from "./move-judge.ts";

/** A board cell. */
export type Cell = Point;

/** A single pencil candidate `n` at cell `(x, y)` — the unit a strike acts on. */
export interface Mark {
  x: number;
  y: number;
  n: number;
}

/**
 * How a game projects the solver's values onto the player's pencil-note bits —
 * the one thing the mark helpers below need to know about a game's note
 * representation. Omit it for the Latin family's `1 << n` over `1..w`.
 *
 * **Crossing** and **Salad** both store candidate `n` at bit `n − 1` (their
 * values start at 1 and 0 means "no note"), and Salad's note alphabet (`nums`
 * symbols + one "might be empty" mark) is *shorter* than its grid order.
 *
 * **Deliberately no many-to-one arm**: a value a line holds more than once
 * (Salad's empty square) is one value of the domain, noted by one bit, and
 * never several interchangeable symbols collapsing onto a note; see
 * `docs/hints-candidates.md` § "A cell decided without a value in the grid".
 */
export interface NoteEncoding {
  /** The pencil-mask bit for candidate `n`. Default `1 << n`. */
  bit?(n: number): number;
  /** The highest candidate value a cell may note. Default: the grid order `w`.
   * Salad's is `nums + 1` (its symbols plus the "might be empty" mark) on an
   * `order`-strided grid, so the two genuinely differ. */
  values?: number;
  /**
   * Every note a blank square at cell index `i` could carry — what a fill-all
   * puts there. Default: values `1..values`, which is the whole board's answer
   * for a Latin game.
   *
   * **It is per cell, not per board.** Rome's arrows are bounded by the grid
   * edge (a top-row square can never point up) and Seismic's by its region's
   * size, so for those two the full set genuinely varies square to square. A
   * populate that fills more than this teaches strikes on notes the player's
   * own Mark-all never made, which is the failure it exists to prevent — so a
   * game's `pencilAll` move and this must agree, and the game's own move is the
   * authority.
   */
  all?(i: number): number;
}

/** `enc.bit`, defaulted to the Latin family's `1 << n`. */
export function noteBitOf(enc?: NoteEncoding): (n: number) => number {
  return enc?.bit ?? valueBit;
}

/** A note-taking cell's moves, which with an edit that only places values are
 * all a candidate hint plan emits; the plan functions treat any other
 * {@link FillMove} as off-plan. `pencilAdd` is `pencilStrike`'s mirror: it
 * writes the listed notes, and is how a plan under the implicit reading
 * ({@link CandidateReading}) puts a cell's candidates on the
 * board before a deduction reads or strikes them. */
export type CandidateMove =
  | {
      type: "set";
      x: number;
      y: number;
      n: number;
      pencil: boolean;
      autoElim?: boolean;
    }
  | { type: "pencilAll" }
  | { type: "pencilStrike"; marks: Mark[] }
  | { type: "pencilAdd"; marks: Mark[] };

/** Whether `move` is one of the note-taking cell's. */
export function isCandidateMove(move: FillMove): move is CandidateMove {
  if (!("type" in move)) return false;
  switch (move.type) {
    case "set":
    case "pencilAll":
    case "pencilStrike":
    case "pencilAdd":
      return true;
    default:
      return false;
  }
}

/** One move placing every value of `marks`, on a board `w` cells wide: a plan's
 * step that places several at once (a `places` leg). */
export function placeAllMove(marks: readonly Mark[], w: number): FillMove {
  return { set: marks.flatMap(({ x, y, n }) => [y * w + x, n]) };
}

/** The values `move` places several at once, as {@link placeAllMove} builds
 * them and the player's own such move makes them, or `null` where it is no
 * such move (Clear, or Solve writing notes). */
function placedAllBy(move: FillMove, w: number): Mark[] | null {
  if ("type" in move || move.mark !== undefined || move.notes !== undefined)
    return null;
  const set = move.set ?? [];
  const marks: Mark[] = [];
  for (let i = 0; i < set.length; i += 2) {
    if (set[i + 1] === 0) return null;
    marks.push({ x: set[i] % w, y: Math.floor(set[i] / w), n: set[i + 1] });
  }
  return marks.length === 0 ? null : marks;
}

/** The three {@link CandidateMove}s that touch only notes, as a game's own
 * `Move` union may spell them (its marks read-only). */
export type NoteMove =
  | { type: "pencilAll" }
  | { type: "pencilStrike" | "pencilAdd"; marks: readonly Mark[] };

/**
 * Apply a {@link NoteMove} in place to a board of row stride `w` whose empty
 * cells are `0` and whose note for value `n` is bit `n`: a fill-all writes
 * {@link fillAllNotes}, every value `1..w` unless `enc` says otherwise. A game
 * whose notes or emptiness differ keeps its own arms.
 *
 * `pencilAll` is **additive**: it fills only the empty cells with no notes yet
 * and never resets a narrowed one (`adaptiveMarkAll` states why).
 */
export function applyNoteMove(
  move: NoteMove,
  grid: ArrayLike<number>,
  pencil: { [i: number]: number },
  w: number,
  enc?: Pick<NoteEncoding, "values" | "all">,
): void {
  switch (move.type) {
    case "pencilAll": {
      for (let i = 0; i < grid.length; i++)
        if (!grid[i] && pencil[i] === 0) pencil[i] = fillAllNotes(i, w, enc);
      return;
    }
    case "pencilStrike":
      for (const { x, y, n } of move.marks) pencil[y * w + x] &= ~valueBit(n);
      return;
    case "pencilAdd":
      for (const { x, y, n } of move.marks) pencil[y * w + x] |= valueBit(n);
      return;
  }
}

/** The highlight shape every candidate-elimination game's hint renders: the
 * deduction's evidence (`area`), the cell(s) it acts on (`targets`), and the
 * candidate(s) struck (`marks`). The generic plan functions update `targets` and
 * `marks` as a strike step shrinks; the game's own `Hint` type satisfies this. */
export interface CandidateHighlights {
  /** The evidence to shade. */
  area: Point[];
  targets: Cell[];
  marks: Mark[];
  /** The cells of the line or region whose contents the step reasons from,
   * hatched rather than outlined; left out when it names none. */
  hatch?: Cell[];
  /** The cells the step rests on beyond `area`: those whose candidates it
   * reads (`candidate-plan.ts`'s `StepWords.reads`), and the placed values a
   * single rests on through a cell with no notes, which the walk adds.
   * Premise, not a mark: nothing draws it. */
  reads?: readonly Cell[];
}

/** A step's words with the struck notes that are gone taken out, and each
 * ringed cell with none left: what a shrunk strike still says (`Narration.narrow`). */
function narrowedTo(
  step: HintStep<FillMove, CandidateHighlights>,
  live: readonly Mark[],
): Pick<HintStep<FillMove, CandidateHighlights>, "words" | "explanation"> {
  if (!step.words) return { explanation: step.explanation };
  const notes = new Set(live.map((m) => NOTE.key(m)));
  const cells = new Set(live.map((m) => CELL.key(m)));
  const words = step.words.narrow((role, kind, key) => {
    if (role !== "ring") return true;
    if (kind === NOTE.name) return notes.has(key);
    return kind === CELL.name ? cells.has(key) : true;
  });
  return { words, explanation: words.text };
}

/**
 * How a hint plan reads a blank cell with no notes (the player's choice, the
 * `hint-notes` preference in `pencil-prefs.ts`):
 *
 * - `implicit`: as every value its regions do not already hold, the way a player
 *   who pencils nothing yet reads the board. The plan writes a cell's notes only
 *   when a deduction strikes them or rests on them.
 * - `populate`: as not filled in yet. The plan pencils every candidate into
 *   every blank cell first (the Mark-all press) and clears the obvious ones,
 *   and every deduction after that reads the notes alone.
 */
export type CandidateReading = "implicit" | "populate";

/**
 * The reading a game's hint starts on until the player chooses: the convention
 * a game's `newUi` takes unless it says why not.
 *
 * `populate`, because in a game whose deductions come from clues or cages
 * (Keen and Towers, for two) nearly every cell ends up needing notes: an
 * implicit plan there writes notes into most of the cells one at a time and is
 * longer than penciling everything in once. A game whose deductions mostly
 * read singles off the board overrides it (Solo and Seismic, for two), and so
 * does one with a reason of its own, stated at its `newUi`.
 */
export const DEFAULT_CANDIDATE_READING: CandidateReading = "populate";

/** The two player preferences a candidate plan honors, as `buildSteps` takes
 * them. `autoClean` is the auto-pencil preference: a placement's cull is silent
 * rather than taught. */
export interface CandidatePlanPrefs {
  autoClean: boolean;
  reading: CandidateReading;
  /** Set where the plan is walked to judge a move (`candidate-judge.ts`). */
  judging?: PlanJudging;
}

/**
 * A check judging a move by a candidate plan's walk: told, once the walk is
 * set up, the marks of the board as the player reads them (each blank cell's
 * candidates its {@link impliedNotes}, a value `n` at bit `n`, and a placement
 * striking its value from the cells it reaches), it answers with the judging
 * to aim the walk by, or `null` for a walk that only reads them.
 */
export interface PlanJudging {
  begin(shown: CellMarks): Judging | null;
  /** What a player calls the deduction of a step of rung `rung`; `null` for
   * the setup's rungs, which no verdict names. */
  name(rung: string): string | null;
}

/** The preferences a plan is walked under, read off the player's `Ui`
 * ({@link candidateHint} says why each defaults as it does). */
export function planPrefs(ui: CandidatePrefsUi | null): CandidatePlanPrefs {
  return {
    autoClean: ui?.autoPencil ?? false,
    reading: ui?.candidateReading ?? DEFAULT_CANDIDATE_READING,
  };
}

/** The part of a `Ui` that holds a candidate plan's preferences. */
export interface CandidatePrefsUi {
  autoPencil?: boolean;
  candidateReading?: CandidateReading;
}

/** The shared `hint()` entry every candidate-elimination game uses: build the
 * plan with the player's preferences, refuse when it is empty, else return it.
 * The per-game input is `buildSteps`, which owns the walk that genuinely
 * differs.
 *
 * `autoPencil` defaults **off**: with no `ui` (tests/harness) the hint teaches the
 * trivial row/column/region eliminations as explicit strikes rather than folding
 * them into placements (matches the games' auto-pencil preference, off by default).
 * The reading defaults to {@link DEFAULT_CANDIDATE_READING}, which is not the
 * game's own default: a game that offers the reading passes
 * `ui ?? newUi(state)`, and `candidate-reading.test.ts` holds a hint asked for
 * with no `Ui` to the one its own fresh `Ui` gets. `null` is for a game with
 * no reading to offer.
 */
export function candidateHint<State, Move, Hint, Rung extends string = string>(
  state: State,
  ui: CandidatePrefsUi | null,
  buildSteps: (state: State, prefs: CandidatePlanPrefs) => HintStep<Move, Hint, Rung>[],
): HintResult<Move, Hint, Rung> {
  const steps = buildSteps(state, planPrefs(ui));
  if (steps.length === 0) {
    return { ok: false, error: DEDUCTION_EXHAUSTED };
  }
  return { ok: true, steps };
}

/** Every naked single in the working notes, in grid order: the empty cells
 * whose pencil set has exactly one candidate, which a frontier picks among. On a
 * mistake-free board that lone candidate is the solution, so placing it is sound
 * (docs/hints-candidates.md § "Solve the way a human does").
 * `grid`: 0 = empty, one entry per cell; `pencil`: the note bits `enc` describes;
 * `w` = the row stride, and the highest value unless `enc.values` says otherwise.
 *
 * Every helper in this module that scans the whole board reads its **length** off
 * `grid` rather than squaring `w`: a Latin board is square, but a note-taking board
 * need not be, and a square scan of a wide board reads past its last row. */
export function nakedSingles(
  grid: ArrayLike<number>,
  pencil: ArrayLike<number>,
  w: number,
  enc?: NoteEncoding,
): Mark[] {
  const bit = noteBitOf(enc);
  const values = enc?.values ?? w;
  const out: Mark[] = [];
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] !== 0 || pencil[i] === 0) continue;
    if ((pencil[i] & (pencil[i] - 1)) !== 0) continue; // more than one bit set
    for (let v = 1; v <= values; v++) {
      if (pencil[i] & bit(v)) {
        out.push({ x: i % w, y: (i / w) | 0, n: v });
        break;
      }
    }
  }
  return out;
}

/** True iff some empty cell carries no pencil notes — i.e. the board needs a
 * fill-all populate before the eliminations have anything to cross out. */
export function anyEmptyLacksNotes(
  grid: ArrayLike<number>,
  pencil: ArrayLike<number>,
): boolean {
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] === 0 && pencil[i] === 0) return true;
  }
  return false;
}

/**
 * The cells a value `n` placed at cell `i` rules `n` out of: what a placement
 * culls, what a note-less cell's implied candidates lose, and what the obvious
 * clean strikes. It may list `i` itself, and a cell more than once.
 *
 * It is a function of the value because a game's reach can be: a Seismic 3 rules
 * out 3s three cells along its row and column, which no fixed region can say.
 * Where it is not, it is {@link regionReach}. It is read in both directions: two
 * equal values that may not stand together is a symmetric rule, so the cells an
 * `n` at `i` reaches are also the cells whose `n` would rule one out at `i`.
 */
export type Reach = (i: number, n: number) => ArrayLike<number>;

/** The {@link Reach} of a game whose values may not repeat in a cell's regions
 * (`regionsOf`), whatever the value. */
export function regionReach(
  w: number,
  regionsOf: (x: number, y: number) => readonly CellRegion[],
): Reach {
  return (i) => {
    const cells: number[] = [];
    for (const region of regionsOf(i % w, (i / w) | 0))
      for (let k = 0; k < region.cells.length; k++) cells.push(region.cells[k]);
    return cells;
  };
}

/** Each cell's note bits a placed value rules out, by `reach`. */
function ruledOut(
  grid: ArrayLike<number>,
  reach: Reach,
  bit: (n: number) => number,
): Int32Array {
  const ruled = new Int32Array(grid.length);
  for (let p = 0; p < grid.length; p++) {
    const v = grid[p];
    if (v === 0) continue;
    const b = bit(v);
    const cells = reach(p, v);
    for (let k = 0; k < cells.length; k++) ruled[cells[k]] |= b;
  }
  return ruled;
}

/** A board's values and its notes, row by row, `w` cells to a row. */
export interface NotedGrid<P extends ArrayLike<number> = ArrayLike<number>> {
  readonly grid: ArrayLike<number>;
  readonly pencil: P;
  readonly w: number;
}

/** The pencil marks a value placed (`placed`, the value `n` at `(x, y)`) rules
 * out: every still-empty cell of `reached` that still notes `n`, de-duplicated
 * (a region-built reach lists a cell once per region it shares, e.g. a row and
 * a diagonal in Solo X). The single source of truth for "what a placement
 * strikes".
 * `reached` is the cell's {@link Reach} for `n`. The home cell `(x, y)` is never
 * marked. */
export function regionDuplicateMarks(
  { grid, pencil, w }: NotedGrid,
  placed: Mark,
  reached: ArrayLike<number>,
  enc?: NoteEncoding,
): Mark[] {
  const { x, y, n } = placed;
  const home = y * w + x;
  const bit = noteBitOf(enc)(n);
  const seen = new Set<number>();
  const marks: Mark[] = [];
  for (let i = 0; i < reached.length; i++) {
    const j = reached[i];
    if (j === home || seen.has(j)) continue;
    if (grid[j] === 0 && (pencil[j] & bit) !== 0) {
      seen.add(j);
      marks.push({ x: j % w, y: (j / w) | 0, n });
    }
  }
  return marks;
}

/** The whole-board "obvious candidate" strikes for the adaptive mark-all cleanup:
 * for every empty cell, each penciled value that a value already *placed* rules
 * out, by `reach`. "Obvious" is always judged against a placed value, never
 * another pencil mark, so the result is a pure function of the placed grid and
 * pressing repeatedly converges.
 *
 * Mistaken-board guard: never strike a cell's *last* surviving note. If every note
 * of a cell is region-eliminated — only possible on an already-wrong board — one
 * note is kept, so no cell becomes note-less and the cleanup stays idempotent (a
 * note-less cell would re-fill on the next press, reintroducing oscillation). */
export function obviousCandidateMarks(
  grid: ArrayLike<number>,
  pencil: ArrayLike<number>,
  w: number,
  reach: Reach,
  enc?: NoteEncoding,
): Mark[] {
  const bit = noteBitOf(enc);
  const values = enc?.values ?? w;
  const ruled = ruledOut(grid, reach, bit);
  const marks: Mark[] = [];
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] !== 0) continue;
    const notes = pencil[i];
    if (notes === 0) continue;
    let removable = notes & ruled[i];
    if (removable === 0) continue;
    // Guard: if striking all "obvious" notes would empty the cell, keep its lowest
    // note (clearing the lowest bit of `removable` leaves that candidate unstruck).
    if ((notes & ~removable) === 0) {
      removable &= removable - 1;
      if (removable === 0) continue;
    }
    const x = i % w;
    const y = (i / w) | 0;
    for (let n = 1; n <= values; n++) if (removable & bit(n)) marks.push({ x, y, n });
  }
  return marks;
}

/** What a fill-all puts in blank cell `i`: {@link NoteEncoding.all}, or every
 * value of the note alphabet, whose size defaults to `w`. */
export function fillAllNotes(i: number, w: number, enc?: NoteEncoding): number {
  return enc?.all?.(i) ?? valuesOneTo(enc?.values ?? w);
}

/**
 * The candidates the player can read off the board: a blank cell's notes where
 * it has any, and where it has none, every note a fill-all would put there
 * ({@link NoteEncoding.all}) less each value a placed one rules out by `reach`.
 * A filled cell reads as `0`.
 *
 * A written note is read as written, stale or not: a note the board still shows
 * is one a sentence may not treat as gone, so a plan clears stale notes with a
 * step before it reads them.
 */
export function impliedNotes(
  grid: ArrayLike<number>,
  pencil: ArrayLike<number>,
  w: number,
  reach: Reach,
  enc?: NoteEncoding,
): Int32Array {
  const ruled = ruledOut(grid, reach, noteBitOf(enc));
  const out = new Int32Array(grid.length);
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] !== 0) continue;
    out[i] = pencil[i] !== 0 ? pencil[i] : fillAllNotes(i, w, enc) & ~ruled[i];
  }
  return out;
}

/** The rungs of a candidate plan's setup, the same in every game: pencil every
 * candidate in, clear the ones a placed value already rules out, and (under the
 * implicit reading) write one cell's candidates down. */
export const NOTES_RUNGS = ["populate", "clean", "note"] as const;
export type NotesRung = (typeof NOTES_RUNGS)[number];

/** The populate/mark-all opener step. It deliberately declares **no board
 * marks** — the banner narration is the whole display, and the cross-game
 * guards (`hint-overlay.test.ts`, `hint-quality.test.ts`) recognize exactly
 * this shape as the one step allowed to paint nothing. Building it here keeps
 * that contract in one place. */
export function populateStep(
  explanation: string,
): HintStep<FillMove, CandidateHighlights, "populate"> {
  const words = unshaped(Narration.plain(explanation), "setup");
  return {
    move: { type: "pencilAll" },
    rung: "populate",
    explanation: words.text,
    words,
    highlights: { area: [], targets: [], marks: [] },
  };
}

/** Lazy populate for a Latin-family candidate game: nothing is filled (and no
 * step emitted) until an elimination actually needs notes to cross out.
 * `done()` reports whether notes already exist — builders use it to decide when
 * to emit the one-off obvious-cleanup step.
 *
 * The fill is **additive**, mirroring `pencilAll`'s move: a cell the player has
 * already narrowed keeps its notes. Both halves matter and for different
 * reasons — the *move* must not throw away the player's deductions, and this
 * *working copy* must agree with it or the plan goes on to teach strikes on
 * candidates that are no longer on their board. */
export function lazyPopulate(
  state: { grid: ArrayLike<number>; pencil: ArrayLike<number> },
  { grid: wGrid, pencil: wPen, w }: NotedGrid<Int32Array>,
  steps: HintStep<FillMove, CandidateHighlights>[],
  explanation: string,
  enc?: NoteEncoding,
): { ensure(): void; done(): boolean } {
  let populated = !anyEmptyLacksNotes(state.grid, state.pencil);
  return {
    ensure(): void {
      if (populated) return;
      // What the game's own fill-all move puts in a blank square, asked per
      // cell — see {@link NoteEncoding.all}.
      for (let i = 0; i < wGrid.length; i++)
        if (!wGrid[i] && wPen[i] === 0) wPen[i] = fillAllNotes(i, w, enc);
      steps.push(populateStep(explanation));
      populated = true;
    },
    done: (): boolean => populated,
  };
}

/**
 * The representation-agnostic core of the adaptive mark-all press: fill, then
 * clean obvious. `needsFill` is "some empty cell has *zero* notes" — when true,
 * return a `pencilAll` (fill every note-less empty cell); otherwise compute the
 * obvious removable marks and, if any, return them as one atomic `pencilStrike`
 * (baked at `interpretMove` time for deterministic replay), else `null` so a
 * fully-cleaned board's press is a true no-op that adds no undo entry.
 *
 * It knows nothing of how a board stores its notes or what "obvious" means:
 * the caller passes both, so "presses only ever remove, never reset" holds
 * wherever the press is.
 *
 * ## THE ADDITIVE RULE, stated once
 *
 * **A `pencilAll` fills only the cells that have no notes yet. It never resets
 * one the player has narrowed.**
 *
 * This is the contract's load-bearing sentence, stated here once.
 *
 * **Why the rule is what it is.** Filling *every* empty cell throws away the
 * player's own deductions on any board with some penciled cells and some blank
 * ones, through the hint's opener and the button alike, which share this move.
 * It hides easily, because the usual latch ("does any empty cell lack notes?")
 * only exposes it on a mixed board.
 *
 * **What enforces it:** `mark-all.test.ts`, over every game with a `markAll`
 * — a new game with the press joins by shipping the press. */
export function adaptiveMarkAll(
  needsFill: boolean,
  computeMarks: () => Mark[],
): CandidateMove | null {
  if (needsFill) return { type: "pencilAll" };
  const marks = computeMarks();
  if (marks.length === 0) return null;
  return { type: "pencilStrike", marks };
}

/** Where the help page of a game with `markAll` writes
 * {@link MARK_ALL_HELP}. */
export const MARK_ALL_PLACEHOLDER = "{{mark-all}}";

/**
 * What a help page says of the Mark-all press: the additive rule above and no
 * more, because that is all `mark-all.test.ts` holds every game to. What a
 * second press crosses out is the game's own, and the section it links says
 * that not every game crosses anything out.
 */
export const MARK_ALL_HELP =
  "Press **Fill marks** among the puzzle's controls to write in every pencil " +
  "mark wherever nothing is placed and no mark is written yet. The M key does " +
  "the same, on any board where M is not something you type. Marks " +
  "you have narrowed are left alone, and pressing again never starts over: " +
  "see [Filling in all the pencil marks](features#mark-all).";

/**
 * How the pointer makes a candidate step's move (`GesturePlay.gesture`): the
 * mark-all control for a fill-all, and otherwise the note-taking cell's taps
 * and keys (`noteEntryGesture`), one key per value or note, notes cell by cell
 * in reading order. `at` is the middle of a cell in pixels and `code` the
 * keypad key that types value `n`.
 *
 * `markAll`, for a game with the mark-all control, is the move that control
 * makes on this board right now (its `Game.markAll`): a strike it makes whole
 * (the obvious-clean step) is one press of it, as a player would clear them,
 * rather than a tap per note.
 */
export function candidateGesture(
  move: FillMove,
  ui: NoteTakingUi,
  at: (x: number, y: number) => Point,
  code: (n: number) => number,
  markAll?: FillMove | null,
): PointerAction[] {
  if (!isCandidateMove(move))
    throw new Error(`no candidate gesture for ${JSON.stringify(move)}`);
  if (move.type === "pencilAll") return [markAllPress];
  if (
    move.type === "pencilStrike" &&
    markAll !== undefined &&
    markAll !== null &&
    isCandidateMove(markAll) &&
    markAll.type === "pencilStrike" &&
    sameMarks(markAll.marks, move.marks)
  )
    return [markAllPress];
  if (move.type === "set") {
    return noteEntryGesture(ui, at, [
      { x: move.x, y: move.y, code: code(move.n), pencil: move.pencil },
    ]);
  }
  const marks = [...move.marks].sort((a, b) => a.y - b.y || a.x - b.x || a.n - b.n);
  return noteEntryGesture(
    ui,
    at,
    marks.map((k) => ({ x: k.x, y: k.y, code: code(k.n), pencil: true })),
  );
}

/** Do two lists name the same notes, in any order? */
function sameMarks(a: readonly Mark[], b: readonly Mark[]): boolean {
  if (a.length !== b.length) return false;
  const key = (k: Mark) => `${k.x},${k.y},${k.n}`;
  const inB = new Set(b.map(key));
  return a.every((k) => inB.has(key(k)));
}

/** Emit the one-shot "clear the obvious candidates" step into a candidate-
 * elimination hint plan — the bulk equivalent of the adaptive Mark-all second
 * press. Strikes every {@link obviousCandidateMarks} (each penciled value a
 * placed one rules out, by `reach`) as one `pencilStrike`, applies the marks to
 * the working `pencil`, and pushes the step.
 *
 * "Fill, then clear the obvious ones" is one setup journey, so the step continues
 * the step before it exactly when that is the populate fill, and otherwise stands
 * alone.
 *
 * Returns `true` iff a step was emitted (there was something obvious to clear) —
 * the caller gates it to fire once, after notes exist and before teaching the real
 * deductions. */
export function emitObviousCleanStep(
  steps: HintStep<FillMove, CandidateHighlights>[],
  { grid, pencil, w }: NotedGrid<Int32Array>,
  reach: Reach,
  words: (marks: readonly Mark[]) => Sentence,
  enc?: NoteEncoding,
): boolean {
  const bit = noteBitOf(enc);
  const marks = obviousCandidateMarks(grid, pencil, w, reach, enc);
  if (marks.length === 0) return false;
  for (const m of marks) pencil[m.y * w + m.x] &= ~bit(m.n);
  const prev = steps[steps.length - 1];
  const said = words(marks);
  steps.push({
    move: { type: "pencilStrike", marks },
    rung: "clean",
    explanation: said.text,
    words: said,
    highlights: {
      area: [],
      targets: marks.map((m) => ({ x: m.x, y: m.y })),
      marks,
    },
    continuesPrevious:
      prev !== undefined &&
      isCandidateMove(prev.move) &&
      prev.move.type === "pencilAll",
  });
  return true;
}

type SetMove = Extract<CandidateMove, { type: "set" }>;
type MarksMove = Extract<CandidateMove, { type: "pencilStrike" | "pencilAdd" }>;

/** The keep-track verdict of move `pm` on a set step `sm`. */
function keepSet(
  pm: CandidateMove,
  sm: SetMove,
  pencil: ArrayLike<number>,
  w: number,
  bit: (n: number) => number,
): HintTrackVerdict {
  if (pm.type === "set")
    return !pm.pencil && pm.x === sm.x && pm.y === sm.y && pm.n === sm.n
      ? "completed"
      : "off";
  // Striking the square's other candidates narrows it to the value: a
  // board of features places a set by its letters' presses, and a square
  // left one note holds it.
  if (
    pm.type === "pencilStrike" &&
    pm.marks.length > 0 &&
    pm.marks.every((k) => k.x === sm.x && k.y === sm.y && k.n !== sm.n)
  ) {
    let left = pencil[sm.y * w + sm.x];
    for (const k of pm.marks) left &= ~bit(k.n);
    return left === bit(sm.n) ? "completed" : "onTrack";
  }
  return "off";
}

/** The marks of strike or note step `sm` that move `pm` leaves to make,
 * `"off"` where it makes none of them, or makes others. */
function marksLeft(
  pm: CandidateMove,
  sm: MarksMove,
  pencil: ArrayLike<number>,
  w: number,
  bit: (n: number) => number,
): Mark[] | "off" {
  const same = (a: Mark, b: Mark) => a.x === b.x && a.y === b.y && a.n === b.n;
  if (pm.type === sm.type) {
    // The whole step at once (the obvious-clean strike is what the mark-all
    // control's second press makes), or a part of it: a board of features
    // strikes a letter's half of a square's notes at a press.
    const marks = (pm as MarksMove).marks;
    if (sameMarks(marks, sm.marks)) return [];
    if (marks.length === 0 || !marks.every((k) => sm.marks.some((s) => same(s, k))))
      return "off";
    return sm.marks.filter((s) => !marks.some((k) => same(s, k)));
  }
  // The player strikes or writes a candidate with a pencil toggle
  // (`set { pencil }`), one at a time.
  if (pm.type !== "set" || !pm.pencil) return "off";
  const hit = sm.marks.findIndex((k) => same(k, pm));
  if (hit < 0) return "off"; // touched a non-target candidate
  // A pencil toggle clears the candidate iff it is present now and writes
  // it iff it is absent, so the toggle follows a strike only on a present
  // candidate and a note step only on an absent one.
  const present = (pencil[pm.y * w + pm.x] & bit(pm.n)) !== 0;
  if (present !== (sm.type === "pencilStrike")) return "off";
  return sm.marks.filter((_, j) => j !== hit);
}

/** Classify a player move against the displayed hint step (the engine's
 * keep-track contract). A `pencilAll` matches a populate step; a real placement
 * matches a `set` step; a pencil toggle that *clears* one of a strike step's
 * marks, or a strike of some of them, shrinks it (`onTrack`, mutating the step in place so a later auto-hint
 * strikes only the rest) or finishes it (`completed`); anything else drops the
 * plan (`off`). `pencil` is the PRE-move notes.
 *
 * A move that is neither a note-taking cell's nor several values placed at once
 * is `off`. */
export function keepCandidateHintTrack(
  m: FillMove,
  step: HintStep<FillMove, CandidateHighlights>,
  pencil: ArrayLike<number>,
  w: number,
): HintTrackVerdict {
  const bit = valueBit;
  const pm = isCandidateMove(m) ? m : null;
  const all = placedAllBy(step.move, w);
  if (all !== null) return keepPlacingAll(step, all, placedAllBy(m, w) ?? pm, w);
  const sm = isCandidateMove(step.move) ? step.move : null;
  if (pm === null || sm === null) return "off";
  if (sm.type === "pencilAll") return pm.type === "pencilAll" ? "completed" : "off";
  if (sm.type === "set") return keepSet(pm, sm, pencil, w, bit);
  if (sm.type === "pencilStrike" || sm.type === "pencilAdd") {
    const remaining = marksLeft(pm, sm, pencil, w, bit);
    if (remaining === "off") return "off";
    if (remaining.length === 0) return "completed";
    step.move = { type: sm.type, marks: remaining };
    // A note step's highlights name its cell and no marks: `marks` are the
    // candidates drawn struck, which a note being written is not.
    if (step.highlights && sm.type === "pencilStrike") {
      step.highlights = {
        ...step.highlights,
        targets: remaining.map((k) => ({ x: k.x, y: k.y })),
        marks: remaining,
      };
      Object.assign(step, narrowedTo(step, remaining));
    }
    return "onTrack";
  }
  return "off";
}

/** Whether marks `a` and `b` place the same value in the same cell. */
const sameMark = (a: Mark, b: Mark): boolean =>
  a.x === b.x && a.y === b.y && a.n === b.n;

/**
 * {@link keepCandidateHintTrack} for a step placing the values `all` at once:
 * the player placing some of them, a value typed or several placed in one
 * move, leaves the rest to place (`onTrack`, the step narrowed to them) or
 * none (`completed`); anything else is `off`.
 */
function keepPlacingAll(
  step: HintStep<FillMove, CandidateHighlights>,
  all: readonly Mark[],
  made: CandidateMove | readonly Mark[] | null,
  w: number,
): HintTrackVerdict {
  const placed: readonly Mark[] | null = Array.isArray(made)
    ? made
    : made !== null && "type" in made && made.type === "set" && !made.pencil
      ? [made]
      : null;
  if (placed === null || placed.length === 0) return "off";
  if (!placed.every((k) => all.some((s) => sameMark(s, k)))) return "off";
  const remaining = all.filter((s) => !placed.some((k) => sameMark(s, k)));
  if (remaining.length === 0) return "completed";
  Object.assign(step, placingOnly(step, remaining, w));
  return "onTrack";
}

/** A step placing values at once, narrowed to placing `live`: its move, and
 * the cells it acts on. Its words still ring every square: the sentence is
 * the firing's, of the whole run. */
function placingOnly(
  step: HintStep<FillMove, CandidateHighlights>,
  live: readonly Mark[],
  w: number,
): Pick<HintStep<FillMove, CandidateHighlights>, "move" | "highlights"> {
  return {
    move: placeAllMove(live, w),
    highlights: step.highlights
      ? { ...step.highlights, targets: live.map((k) => ({ x: k.x, y: k.y })) }
      : step.highlights,
  };
}

/** Re-validate a stored hint step against the current board before it is
 * (re-)displayed (the engine's "never show a stale step" guarantee). The way a
 * kept plan goes stale is auto-pencil: turning it on silently strikes a placed
 * value from its row/column/region, so a later stored `pencilStrike` may name
 * notes already gone. Drop dead marks; if none survive the step is resolved
 * (return `null` → the midend skips it). A placement step is resolved once its
 * cell is filled; a populate step once every empty cell already has notes. */
export function refreshCandidateHintStep<R extends string = string>(
  step: HintStep<FillMove, CandidateHighlights, R>,
  grid: ArrayLike<number>,
  pencil: ArrayLike<number>,
  w: number,
): HintStep<FillMove, CandidateHighlights, R> | null {
  const bit = valueBit;
  const all = placedAllBy(step.move, w);
  if (all !== null) {
    // A step placing values at once is left the squares still open.
    const live = all.filter(({ x, y }) => grid[y * w + x] === 0);
    if (live.length === 0) return null;
    return live.length === all.length
      ? step
      : { ...step, ...placingOnly(step, live, w) };
  }
  const m = step.move;
  if (!isCandidateMove(m)) return step;
  if (m.type === "pencilStrike" || m.type === "pencilAdd") {
    // A strike's live marks are the notes still there to cross out; a note
    // step's are the ones still to write.
    const want = m.type === "pencilStrike";
    const live = m.marks.filter(
      ({ x, y, n }) =>
        grid[y * w + x] === 0 && ((pencil[y * w + x] & bit(n)) !== 0) === want,
    );
    if (live.length === 0) return null;
    if (live.length === m.marks.length) return step;
    return {
      ...step,
      ...(want ? narrowedTo(step, live) : {}),
      move: { type: m.type, marks: live },
      highlights:
        step.highlights && want
          ? {
              ...step.highlights,
              targets: live.map((k) => ({ x: k.x, y: k.y })),
              marks: live,
            }
          : step.highlights,
    };
  }
  if (m.type === "set" && !m.pencil) {
    // A placement step is resolved once its cell is filled (by the player
    // following it, or any other move). A wrong fill makes the board mistaken and
    // the next recompute will refuse — advancing past it is harmless.
    return grid[m.y * w + m.x] !== 0 ? null : step;
  }
  if (m.type === "pencilAll") {
    // The populate step is resolved once every empty cell already has notes.
    return anyEmptyLacksNotes(grid, pencil) ? step : null;
  }
  return step;
}

/** The evidence a step's words name: the cells they outline, each once, and
 * the cells they stripe. The walk's own steps take theirs from it, and so does
 * a game's own `step` leg. */
export function evidenceOf(words: Narration): { area: Point[]; hatch?: Point[] } {
  const area: Point[] = [];
  const hatch: Point[] = [];
  const seen = new Set<string>();
  for (const r of words.refs) {
    if (r.kind.name !== CELL.name || r.role === "ring") continue;
    const into = r.role === "outline" ? area : hatch;
    for (const c of r.elements as readonly Point[]) {
      const k = `${r.role}|${CELL.key(c)}`;
      if (seen.has(k)) continue;
      seen.add(k);
      into.push(c);
    }
  }
  return hatch.length > 0 ? { area, hatch } : { area };
}

/** The setup a candidate plan does before its every rung competes. */
export interface PlanSetUp {
  /** Whether the setup is finished. */
  done(): boolean;
  /** Take the next setup step, and say whether it pushed a step; one that
   * pushed nothing (a clean with nothing to clean) still counts as taken. */
  step(): boolean;
}

/**
 * The {@link PlanSetUp} most games take: pencil the notes in once (`pop`,
 * usually {@link lazyPopulate}), then clean the obvious candidates once
 * (`clean`, usually {@link emitObviousCleanStep}, reporting whether it pushed
 * a step).
 */
export function populateThenClean(
  pop: { done(): boolean; ensure(): void },
  clean: () => boolean,
): PlanSetUp {
  let cleaned = false;
  return {
    done: () => pop.done() && cleaned,
    step: () => {
      if (!pop.done()) {
        pop.ensure();
        return true;
      }
      cleaned = true;
      return clean();
    },
  };
}

/** The values `marks` strike, smallest first: the list a strike's narration
 * names. A value struck in two cells appears twice; the sentence decides
 * whether to name it once. */
export function valuesOf(marks: readonly Mark[]): number[] {
  return marks.map((m) => m.n).sort((a, b) => a - b);
}
