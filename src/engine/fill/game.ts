/**
 * A fill game built whole from its compiled description: every hook of the
 * game contract from the engine's fill board, so a game born from its
 * description writes no TypeScript (`openspec/changes/a-game-from-its-description-alone`,
 * design.md § 2). The compiler writes the module that calls this and
 * registers the game (`describe/sources.ts`, `gameModule`).
 */

import type { Game, GameInput } from "../contract/game.ts";
import type { MarkRole } from "../contract/hint-words.ts";
import type { StatedMenu } from "../game-id/board-menu.ts";
import type { BoardBounds } from "../game-id/settings/bounds.ts";
import { valueKeys } from "../input/key-labels.ts";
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
import { type FillBoard, notesDealtFull, writesRows } from "./board.ts";
import { type CandidateFillModule, candidateFill } from "./candidates.ts";
import type { ClueKind } from "./clues.ts";
import type { DealtFillModule } from "./deal/context.ts";
import { extrasOf } from "./extras.ts";
import {
  calloutsOf,
  newUiOf,
  referenceOf,
  statusbarOf,
  turningOf,
} from "./game-hooks.ts";
import type { ClueMax, FillDeal, FillParams, FillPreset } from "./game-id.ts";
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
import { fillPlayed } from "./played.ts";
import { fillPrefs } from "./prefs.ts";
import { fillPresets } from "./presets.ts";
import { digHint } from "./probe/dig-hint.ts";
import { probePlay } from "./probe/game.ts";
import { probedHint } from "./probe/hint.ts";
import { opensCells } from "./probe/probe.ts";
import { rowHint } from "./probe/row-hint.ts";
import { rowPlay } from "./probe/row-input.ts";
import { rowsOf } from "./probe/row-probe.ts";
import type { RowRender } from "./render/rows.ts";
import { rowRender } from "./render/rows.ts";
import type { FillDrawState, FillLabels, FillLook } from "./render.ts";
import type { SequenceWordsOf } from "./sequence/words.ts";
import { gridText } from "./text-copy.ts";
import type { TilingWordsOf } from "./tiling/words.ts";
import type { TurningWordsOf } from "./turning/words.ts";
import { fillChanged } from "./ui-changed.ts";

/** What a game born from its description's compiled module holds. */
export interface BornModule
  extends FillHintModule,
    CandidateFillModule,
    DealtFillModule {
  readonly play: FillPlay;
  readonly deriveClues: DealtFillModule["deriveClues"];
  readonly lineClues: readonly ClueKind[];
  readonly lineLists?: readonly ClueKind[];
  readonly slotClues?: readonly ClueKind[];
  readonly valueMargins?: readonly ClueKind[];
  /** The clue kinds whose number is one of the answer's values, drawn and
   * printed as its glyph (a clue's `glyph`). */
  readonly glyphClues?: readonly ClueKind[];
  readonly labels?: FillLabels;
  readonly deal: FillDeal;
  readonly clueMax: ClueMax;
  /** The preset menu, and the board the game opens on. */
  readonly menu: StatedMenu<FillPreset>;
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

export type FillGame = Game<
  FillParams,
  FillBoard,
  FillMove,
  FillUi,
  FillDrawState,
  FillMistake,
  FillHint,
  string
>;

/** The board's mode, built, with what it is built against: how it is drawn,
 * the ladder's hint, and the rows drawn above the grid where it has them. */
function builtBoard(id: string, module: BornModule, reading: AnswerReading) {
  const look: FillLook = {
    play: module.play,
    lineClues: module.lineClues,
    ...(module.lineLists === undefined ? {} : { lineLists: module.lineLists }),
    ...(module.slotClues === undefined ? {} : { slotClues: module.slotClues }),
    ...(module.valueMargins === undefined ? {} : { valueMargins: module.valueMargins }),
    ...(module.glyphClues === undefined ? {} : { glyphClues: module.glyphClues }),
    ...(module.labels === undefined ? {} : { labels: module.labels }),
  };
  const mode = modeOf(module);
  const walk = fillHint(module, mode.ladderHint);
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
  let rowDrawn: RowRender | null = null;
  const board = mode.build({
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
  const drawn = (): RowRender | null => rowDrawn;
  return { board, rows, rowDrawn: drawn(), hint, rulesOut: walk.rulesOut };
}

/** What a change of board does to the `Ui`, and what the app is told of the
 * input, the mode's and a row's together. */
function changeAndInput(
  module: BornModule,
  reading: AnswerReading,
  board: ModeBoard,
  rows: ReturnType<typeof rowsOf>,
  rowed: ReturnType<typeof rowPlay> | null,
) {
  const changed =
    board.changedState === undefined
      ? fillChanged(module, module.play, reading, board.changed ?? null)
      : { changedState: board.changedState };
  const values = board.inputs.targetVerbs?.values;
  const kindInput: GameInput<FillParams, FillBoard, FillUi, FillDrawState> = {
    ...(values === undefined ? {} : { requestKeys: () => valueKeys(values) }),
    ...board.inputs.input,
  };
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
    (extrasOf(module.play).some((extra) => extra.dragsHeld?.(module.play)) ||
      rows?.places !== undefined);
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

function mistakesOf(module: BornModule): NonNullable<FillGame["mistakes"]> {
  return {
    find: (b) => findMistakes(module, b),
    clear: (b, mistakes) => clearMistakes(module, b, mistakes),
  };
}

/** The hint the game gives: `walk`, with the game's marks and the gesture that
 * makes each step on its board. */
function hintOf(
  module: BornModule,
  board: ModeBoard,
  rowed: ReturnType<typeof rowPlay> | null,
  walk: Omit<NonNullable<FillGame["hint"]>, "marks" | "play">,
): NonNullable<FillGame["hint"]> {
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
function partsOf(id: string, module: BornModule) {
  const reading = readingOf(module);
  const { board, rows, rowDrawn, hint, rulesOut } = builtBoard(id, module, reading);
  const along = board.along ?? null;
  const reads = pressReads(
    module,
    board.grid ?? null,
    along,
    board.inputs.interpretMove,
  );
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

type Parts = ReturnType<typeof partsOf>;

/** The hooks that read and change the answer. */
function answerHooks(
  id: string,
  module: BornModule,
  { reading, board, unmarked }: Parts,
) {
  const newState = newStateOf(module);
  const revealer = {
    revealOne:
      board.revealOne ??
      ((b: FillBoard, solved: FillBoard) => revealOne(module, b, solved)),
  };
  const loaded = loadCheck(module, newState, revealer);
  return {
    newState,
    held: loaded.held,
    hooks: {
      executeMove: (b: FillBoard, m: FillMove) =>
        applyMove(module, b, fillMoveOf(m, `${id}: executeMove`)),
      // Notes dealt full are never unnoted, and either strike a placed value as
      // it is placed or see none placed, so Mark-all would find nothing to do.
      ...(module.play.notes !== true || notesDealtFull(module)
        ? {}
        : { markAll: (b: FillBoard) => markAll(module, b) }),
      status: (b: FillBoard) => status(module, reading, b),
      solve: (orig: FillBoard, curr: FillBoard, aux?: string) =>
        solve(module, orig, curr, aux),
      ...(unmarked ? {} : { mistakes: mistakesOf(module) }),
      // A board of rows places no value, so has none to reveal.
      ...(writesRows(module) ? {} : { search: loaded.search ?? revealer }),
      ...(board.noTextCopy === true
        ? {}
        : {
            textFormat: board.textCopy ?? gridText(module, module.play, reading),
          }),
    },
  };
}

/** The hooks that draw the board and say things beside it. */
function shownHooks(
  module: BornModule,
  { reading, board, rowed, probing, along, rulesOut, walk }: Parts,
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
    ...statusbarOf(module, render, reading, rowed, probing, numbersCounted),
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

/** The words the hint of `M`'s mode speaks, by the keys `M` writes. A mode
 * whose hint has steps of its own lists them here, and reads them off what it
 * claims. A module typed as any {@link BornModule} is asked for none. */
type WordsOf<M> = TurningWordsOf<M> & SequenceWordsOf<M> & TilingWordsOf<M>;

/** The game a compiled module is. A generated module's `play` is typed as it is
 * written, so one that lacks a word its hint reads is refused here. */
export function fillGame<M extends BornModule>(
  id: string,
  module: M & WordsOf<M>,
): FillGame {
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
    played: fillPlayed(module),
    newUi: parts.newUi,
    atHand: (b, ui) => ({
      notes: b.pencil,
      notesMode: ui.notes?.on ?? null,
      cursor: ui.cursor,
    }),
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
