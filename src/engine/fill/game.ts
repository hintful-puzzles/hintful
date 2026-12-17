/**
 * A fill game built whole from its compiled description: every hook of the
 * game contract from the engine's fill board, so a game born from its
 * description writes no TypeScript (`openspec/changes/a-game-from-its-description-alone`,
 * design.md § 2). The compiler writes the module that calls this and
 * registers the game (`describe/sources.ts`, `bornFiles`).
 */

import type { Game, GameInput } from "../contract/game.ts";
import type { MarkRole } from "../contract/hint-words.ts";
import type { BoardBounds } from "../game-id/settings/bounds.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { AnswerReading } from "./answer.ts";
import {
  clearMistakes,
  type FillMistake,
  findMistakes,
  revealOne,
  rulesOf,
  solve,
  status,
} from "./answer.ts";
import { readingOf } from "./answer-reading.ts";
import { type Clues, type FillBoard, notesDealtFull, writesRows } from "./board.ts";
import { type CandidateFillModule, candidateFill } from "./candidates.ts";
import { fillChanged } from "./changed.ts";
import type { DealtFillModule } from "./deal/context.ts";
import { digHint } from "./dig-hint.ts";
import {
  calloutsOf,
  newUiOf,
  referenceOf,
  statusbarOf,
  turningOf,
} from "./game-hooks.ts";
import type { ClueMax, FillDeal, FillParams } from "./game-id.ts";
import { pressReads } from "./game-press.ts";
import { type FillHint, type FillHintModule, fillHint, tierOfBoard } from "./hint.ts";
import { loadCheck } from "./load-check.ts";
import type { ModeBoard } from "./mode.ts";
import { numberedAtCells } from "./mode.ts";
import { modeOf } from "./modes.ts";
import { newStateOf } from "./new-state.ts";
import { applyMove, type FillMove, fillMoveOf, markAll } from "./notes.ts";
import { placeAnimLength } from "./place-anim.ts";
import type { FillPlay, FillUi } from "./play.ts";
import { fillPrefs } from "./prefs.ts";
import { type Board, type FillMenu, fillPresets } from "./presets.ts";
import { opensCells } from "./probe.ts";
import { probePlay } from "./probe-game.ts";
import { probedHint } from "./probe-hint.ts";
import type { RowRender } from "./render/rows.ts";
import { rowRender } from "./render/rows.ts";
import type { FillDrawState, FillLabels, FillLook } from "./render.ts";
import { rowHint } from "./row-hint.ts";
import { rowPlay } from "./row-input.ts";
import { rowsOf } from "./row-probe.ts";
import { textOf } from "./text-copy.ts";

/** What a game born from its description's compiled module holds. */
export interface BornModule<C>
  extends FillHintModule<C>,
    CandidateFillModule<C>,
    DealtFillModule<C> {
  readonly play: FillPlay;
  readonly deriveClues: DealtFillModule<C>["deriveClues"];
  readonly lineClues: readonly (keyof C)[];
  readonly lineLists?: readonly (keyof C)[];
  readonly slotClues?: readonly (keyof C)[];
  readonly valueMargins?: readonly (keyof C)[];
  /** The clue kinds whose number is one of the answer's values, drawn and
   * printed as its glyph (a clue's `glyph`). */
  readonly glyphClues?: readonly (keyof C)[];
  readonly labels?: FillLabels;
  readonly deal: FillDeal;
  readonly clueMax: ClueMax<C>;
  readonly boards: readonly Board[];
  /** The preset menu beside its grid of `boards`. */
  readonly menu?: FillMenu;
  /** What the sizes alone cannot say of a board (`play.bounds`). */
  readonly bounds?: BoardBounds;
  /** Whether a board of these sizes has none with the deal flag `setting`
   * on, or at the size the number `setting` gives (a setting's `noBoard`). */
  noBoard?(
    sp: GridSpace,
    sizes: Readonly<Record<string, number>>,
    setting: string,
  ): boolean;
  /** Whether the deal's `unreached` entry `entry` holds of a board's sizes
   * number settings and deal flags, `values`. */
  unreached?(
    sp: GridSpace,
    values: Readonly<Record<string, number>>,
    entry: number,
  ): boolean;
  readonly hintMarks: Readonly<Partial<Record<MarkRole, string>>>;
}

export type FillGame<C> = Game<
  FillParams,
  FillBoard<C>,
  FillMove,
  FillUi,
  FillDrawState,
  FillMistake,
  FillHint,
  string
>;

/** The board's mode, built, with what it is built against: how it is drawn,
 * the ladder's hint, and the rows drawn above the grid where it has them. */
function builtBoard<C extends Clues<C> & object>(
  id: string,
  module: BornModule<C>,
  reading: AnswerReading<C>,
) {
  const look: FillLook<C> = {
    play: module.play,
    lineClues: module.lineClues,
    ...(module.lineLists === undefined ? {} : { lineLists: module.lineLists }),
    ...(module.slotClues === undefined ? {} : { slotClues: module.slotClues }),
    ...(module.valueMargins === undefined ? {} : { valueMargins: module.valueMargins }),
    ...(module.glyphClues === undefined ? {} : { glyphClues: module.glyphClues }),
    ...(module.labels === undefined ? {} : { labels: module.labels }),
  };
  const walk = fillHint(module);
  // A board probed by rows draws the row being written above its grid.
  const rows = rowsOf(module);
  // A board probed at its slots goes on by probing where the ladder stops, and
  // one opened a square at a time asks for what the ladder proves safe.
  // A board probed by rows is hinted by the notes' walk, and ends by
  // suggesting a row (`row-hint.ts`).
  const hint =
    module.probed === undefined || rows !== null
      ? walk.hint
      : opensCells(module.probed)
        ? digHint(module, module.deal, walk.hint)
        : probedHint(module, walk.hint);
  let rowDrawn: RowRender<C> | null = null;
  const board = modeOf(module).build<C>({
    id,
    module,
    look,
    reading,
    ladderHint: hint,
    decorate(grid) {
      if (rows === null) return grid;
      rowDrawn = rowRender(module, look, rows, grid);
      return rowDrawn;
    },
  });
  // Read back through a function: the assignment above is in a closure.
  const drawn = (): RowRender<C> | null => rowDrawn;
  return { board, rows, rowDrawn: drawn(), hint, rulesOut: walk.rulesOut };
}

/** What a change of board does to the `Ui`, and what the app is told of the
 * input, the mode's and a row's together. */
function changeAndInput<C extends Clues<C> & object>(
  module: BornModule<C>,
  reading: AnswerReading<C>,
  board: ModeBoard<C>,
  rows: ReturnType<typeof rowsOf<C>>,
  rowed: ReturnType<typeof rowPlay<C>> | null,
) {
  const changed =
    board.changedState === undefined
      ? fillChanged(module, module.play, reading, board.changed ?? null)
      : { changedState: board.changedState };
  const kindInput: GameInput<FillParams, FillBoard<C>, FillUi, FillDrawState> = board
    .inputs.input ?? {};
  const keypad = kindInput.requestKeys;
  const rowHooks =
    rowed === null || keypad === undefined
      ? null
      : rowed.hooks(keypad, changed.changedState ?? null);
  const { keysActAt } = board;
  // A held press would become the right button and end a gathering drag. A
  // row scored by place holds nothing over, so there is no second action.
  const oneAction =
    module.play.notes !== true &&
    (module.play.select === "any" || rows?.places !== undefined);
  return {
    ...changed,
    ...rowHooks,
    input: {
      ...kindInput,
      ...rowHooks?.input,
      ...(keysActAt === undefined ? {} : { keysActAt }),
      ...(oneAction ? { ignoresSecondaryButton: true } : {}),
    },
  };
}

function mistakesOf<C extends Clues<C> & object>(
  module: BornModule<C>,
): NonNullable<FillGame<C>["mistakes"]> {
  return {
    find: (b) => findMistakes(module, b),
    clear: (b, mistakes) =>
      clearMistakes(module, b, mistakes as readonly FillMistake[]),
  };
}

/** The hint the game gives: `walk`, with the game's marks and the gesture that
 * makes each step on its board. */
function hintOf<C extends Clues<C> & object>(
  module: BornModule<C>,
  board: ModeBoard<C>,
  rowed: ReturnType<typeof rowPlay<C>> | null,
  walk: Omit<NonNullable<FillGame<C>["hint"]>, "marks" | "play">,
): NonNullable<FillGame<C>["hint"]> {
  return {
    ...walk,
    marks: { roles: module.hintMarks },
    play: {
      gesture: (b, ui, ds, move, step) =>
        rowed === null
          ? board.gesture(b, ui, ds, move, step)
          : rowed.gesture(b, ui, ds, move, (tapped) =>
              board.gesture(b, tapped, ds, move, step),
            ),
    },
  };
}

/** What a fill game's parts are assembled from, built once. */
function partsOf<C extends Clues<C> & object>(id: string, module: BornModule<C>) {
  const reading = readingOf(module);
  const { board, rows, rowDrawn, hint, rulesOut } = builtBoard(id, module, reading);
  const along = board.along ?? null;
  const reads = pressReads(module, board.render, along, board.inputs.interpretMove);
  const rowed =
    rows === null || rowDrawn === null ? null : rowPlay(module, rows, rowDrawn, reads);
  const probing = probePlay(module, rowed?.interpretMove ?? reads);
  const newUi = newUiOf(module, board, probing.counting, rowed);
  const notes = module.play.notes === true;
  // A board that keeps notes is hinted by the candidate walk.
  const noted = notes ? candidateFill(module, tierOfBoard(module), newUi) : null;
  const walked = rows !== null ? rowHint(module, noted) : noted;
  return {
    reading,
    board,
    rows,
    rowed,
    probing,
    newUi,
    along,
    rulesOut,
    walk: board.hint ?? walked ?? hint,
    // Beside rows with no notes, the player marks nothing a check could read.
    unmarked: rows !== null && !notes,
  };
}

type Parts<C extends Clues<C> & object> = ReturnType<typeof partsOf<C>>;

/** The hooks that read and change the answer. */
function answerHooks<C extends Clues<C> & object>(
  id: string,
  module: BornModule<C>,
  { reading, board, unmarked }: Parts<C>,
) {
  const newState = newStateOf(module);
  const revealer = {
    revealOne:
      board.revealOne ??
      ((b: FillBoard<C>, solved: FillBoard<C>) => revealOne(module, b, solved)),
  };
  const loaded = loadCheck(module, newState, revealer);
  return {
    newState,
    held: loaded.held,
    hooks: {
      executeMove: (b: FillBoard<C>, m: FillMove) =>
        applyMove(module, b, fillMoveOf(m, `${id}: executeMove`)),
      // Notes dealt full are never unnoted, and either strike a placed value as
      // it is placed or see none placed, so Mark-all would find nothing to do.
      ...(module.play.notes !== true || notesDealtFull(module)
        ? {}
        : { markAll: (b: FillBoard<C>) => markAll(module, b) }),
      status: (b: FillBoard<C>) => status(module, reading, b),
      solve: (orig: FillBoard<C>, curr: FillBoard<C>, aux?: string) =>
        solve(module, orig, curr, aux),
      ...(unmarked ? {} : { mistakes: mistakesOf(module) }),
      // A board of rows places no value, so has none to reveal.
      ...(writesRows(module) ? {} : { search: loaded.search ?? revealer }),
      ...(board.noTextCopy === true
        ? {}
        : { textFormat: textOf(module, module.play, reading) }),
    },
  };
}

/** The hooks that draw the board and say things beside it. */
function shownHooks<C extends Clues<C> & object>(
  module: BornModule<C>,
  { board, rowed, probing, along, rulesOut, walk }: Parts<C>,
) {
  const { render } = board;
  const numbered = module.numbers ?? [];
  // An opened square's number is read all game, and is never done with.
  const numbersCounted =
    !opensCells(module.probed) &&
    (board.countsNumbers?.(numbered) ?? numberedAtCells(module, numbered));
  const prefs = [...(board.prefs ?? []), ...fillPrefs(module, module.play)];
  return {
    ...(prefs.length === 0 ? {} : { prefs }),
    ...referenceOf(module, along),
    ...statusbarOf(module, render, rowed, probing, numbersCounted),
    ...(rulesOut === undefined ? {} : { rulesOut }),
    hint: hintOf(module, board, rowed, walk),
    colors: render.colors,
    preferredTileSize: render.preferredTileSize,
    computeSize: render.computeSize,
    newDrawState: render.newDrawState,
    redraw: render.redraw,
    animLength: board.animLength ?? placeAnimLength(module.play),
  };
}

export function fillGame<C extends Clues<C> & object>(
  id: string,
  module: BornModule<C>,
): FillGame<C> {
  const { defaultParams, params, menu } = fillPresets(module);
  const rules = rulesOf(module);
  const parts = partsOf(id, module);
  const { board, probing } = parts;
  const answer = answerHooks(id, module, parts);
  return {
    id,
    defaultParams,
    menu,
    encodeParams: params.encodeParams,
    decodeParams: params.decodeParams,
    validateParams: params.validateParams,
    ...turningOf(module.deal, parts.unmarked),
    paramConfig: params.paramConfig,
    ...probing.hooks,
    newState: answer.newState,
    newUi: parts.newUi,
    ...board.inputs,
    interpretMove: probing.interpretMove,
    ...(board.done == null ? {} : { doneClues: board.done.verbs }),
    ...changeAndInput(module, parts.reading, board, parts.rows, parts.rowed),
    ...answer.hooks,
    rules,
    callouts: calloutsOf(module, rules, board),
    deal: { ...probing.dealHooks, ...answer.held },
    ...shownHooks(module, parts),
  };
}
