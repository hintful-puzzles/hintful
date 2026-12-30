/**
 * The midend: orchestrates a `Game` the way upstream's midend.c orchestrates a
 * `struct game`.
 *
 * It owns, per live game: the selected `Game`, its parameters, the
 * immutable-state move/undo/redo history, the UI, the engine random source,
 * timer bookkeeping and preset handling, and reports them to the app as
 * `ChangeNotification`s.
 *
 * `Midend` is generic over a game's types but implements the
 * non-generic `EngineCore` surface, so the worker adapter and registry
 * never need to erase generics (no `any`).
 */

import { paletteSchemeOf, resolvePalette } from "../color/color-mkhighlight.ts";
import { darkValue } from "../color/color-token.ts";
import { HINT_INK } from "../color/palette.ts";
import { DESC_MALFORMED, loadDesc } from "../contract/desc-error.ts";
import {
  cappedSolveFor,
  dealGaveUp,
  difficultyTiers,
  lowestSolvingCap,
  permitsSearch,
  tierNameOf,
  tierOf,
  withTier,
} from "../contract/difficulty.ts";
import {
  type Game,
  type GameDrawing,
  type HintStep,
  hasHint,
  UI_UPDATE,
} from "../contract/game.ts";
import {
  ALREADY_SOLVED,
  GAME_OVER,
  isDeadEnd,
  type WayForward,
} from "../contract/hint-refusal.ts";
import type { MarkRole } from "../contract/hint-words.ts";
import { type Played, POSITION_UNREADABLE } from "../contract/played.ts";
import { NO_SOLUTION_FROM_HERE } from "../contract/solve-failure.ts";
import type {
  ChangeNotification,
  CheckVerdict,
  Color,
  ConfigDescription,
  ConfigValues,
  CustomParamsEncoding,
  DealtBoard,
  EncodedParams,
  GameStatus,
  KeyLabel,
  MovesReadout,
  MoveTarget,
  OtherRun,
  Point,
  PresetMenuEntry,
  PuzzleStaticAttributes,
  Rect,
  ReferenceModel,
  Size,
  TimerReadout,
} from "../contract/types.ts";
import { paramsError, UnreadableParams } from "../game-id/params.ts";
import { pencilModeKey, takesNotes } from "../input/key-labels.ts";
import { type RandomState, randomNew } from "../random/index.ts";
import { CallLog } from "../render/call-log.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { completionStatus } from "./completion-status.ts";
import { freshSeed, generate } from "./deal.ts";
import { findingTarget, hasTarget, movesSaid } from "./hint-target.ts";
import { type AnimationFrame, MoveAnimation } from "./midend-animation.ts";
import { type HintHost, HintSession } from "./midend-hints.ts";
import { cursorOf, type InputHost, InputSession } from "./midend-input.ts";
import { ChosenParams, largestTile } from "./midend-params.ts";
import { Preferences } from "./midend-prefs.ts";
import { Restart, type RunRecord, readSave, writeSave } from "./midend-save.ts";
import { RULES_OUT_PREF } from "./rules-out.ts";
import { sameValue } from "./same-value.ts";
import type { SaveEnvelope } from "./save.ts";

/** What the status line says while a step shows only where to look: the same
 * in every game, so it gives nothing of the step away. */
export const LOOK_HERE = "Look here.";

/** How many of the hint's steps {@link EngineCore.playOut} plays at most, so
 * that a hint that goes round in a circle ends in Solve. */
const PLAY_OUT_STEPS = 5000;

/** How many boards Undo can reach back across, and Redo forward. Each is kept
 * as a save of itself, so the bound is on memory; a board's own log, restarts
 * included, is not bounded. */
const KEPT_BOARDS = 100;

/** The board in play, as it is left when another replaces it. */
interface BoardLeft {
  save: Uint8Array<ArrayBuffer>;
  /** The numbers of its runs, in order: the board's own, then its restarts'. */
  serials: readonly number[];
  id: string;
  /** Whether its log holds anything. */
  played: boolean;
  /** What its log begins at, `null` where that is the board as dealt. */
  from: Played | null;
}

/** The marks a player's move brings under `Game.rulesOut`, and the board
 * they leave. */
interface Brought<State, Move> {
  move: Move;
  state: State;
}

/** The history as a pointer press found it, kept so a cancel can put it back.
 * The fields are the arrays themselves: a move replaces them and never writes
 * into them, so they still hold what the press saw. */
interface KeptHistory<State, Move> {
  history: State[];
  moveLog: (Move | Restart)[];
  joined: boolean[];
  pos: number;
  before: readonly BoardLeft[];
  after: readonly BoardLeft[];
}

/** Begins play on the board `desc` deals, with what `from` says was played on
 * it. Throws, the board in play untouched, where `from` does not read. */
type Begin<State> = (desc: string, dealt: State, from: Played | null) => void;

export type NotifyChange = (message: ChangeNotification) => void;
export type NotifyTimerState = (isActive: boolean) => void;
/** "Repaint the canvas now": the worker adapter draws via the `Drawing` it
 * owns, after every processed input and on each animation tick. */
export type NotifyRedraw = () => void;

/** The non-generic surface the worker adapter drives. Every method is
 * expressed in transport types (strings/numbers/notifications) — no
 * game-internal type escapes the midend. */
export interface EngineCore {
  getStaticProperties(): PuzzleStaticAttributes;
  setCallbacks(
    notify: NotifyChange,
    notifyTimer: NotifyTimerState,
    notifyRedraw?: NotifyRedraw,
  ): void;
  /** Deal a new board at the chosen params, turned on its side when the game
   * can turn them and the turned board draws at a larger tile in `fitTo`, the
   * board area. Without `fitTo` the chosen orientation is dealt as it stands.
   * Returns the sentence to show where the generator gave up, with the board
   * on screen left as it was. `kept` is a board dealt ahead: it is played
   * where its params are the ones this deal is for, with no generator run, and
   * is otherwise ignored. */
  newGame(fitTo?: Size, kept?: DealtBoard | null): string | null;
  /** The params `newGame(fitTo)` would deal at, in their full encoding: what
   * a board dealt ahead for it has to be dealt at. */
  dealParams(fitTo?: Size): EncodedParams;
  /** A deal at `dealParams(fitTo)`, run off this thread, found no board. What
   * `newGame` does where its own generator gives up: the sentence to show, and
   * the type chosen put back to the board's. */
  dealFoundNone(fitTo?: Size): string;
  /** Put the type chosen back to that of the board in play, where there is
   * one: the deal that was to replace it has been given up. */
  returnToBoardType(): void;
  /** Open the board `id` names, with `position` played on it: what a link to
   * where someone is says. Such a board starts there, with nothing to undo.
   * Returns why it does not open, and the board in play is then left. */
  newGameFromId(id: string, position?: Played | null): string | null;
  /** What is played on the board in play at the cursor: empty where that is
   * nothing. */
  playedOn(): Played;
  /** Step to the board as it started, keeping what was played behind the
   * step. Does nothing where nothing has been played since the start or the
   * last restart. */
  restartGame(): void;
  /** Step back one move. From a board's first position, bring back the board
   * it replaced, while one is kept. */
  undo(): void;
  /** Step forward one move. From a board's last position, return to the board
   * an undo left, until a step is made on this one. */
  redo(): void;
  solve(): string | null;
  /** Play the board to its solved end with the hint's own moves, and Solve for
   * what the hint refuses, so that a game of questions ends with its questions
   * on the board. It is left at rest, with no win flash, and the app is told
   * of the end alone. Returns Solve's refusal where the board is not solved. */
  playOut(): string | null;
  /** The words of each callout of the board, a solved one, in the
   * description's order; `null` for one it has no instance of. */
  callouts(): readonly (string | null)[];
  /** Mark and narrate the callout at `index`, in place of the last one, or
   * none. */
  showCallout(index: number | null): void;
  /** Show the current step; with `look`, at first only where to look for it
   * ({@link Narration.whereToLook}), unless it continues a journey the player
   * is already looking at. */
  hint(look?: boolean): string | null;
  /** Whether the displayed step shows only where to look. */
  hintLooking(): boolean;
  /** What the hint shows: the same number while the same step is on display
   * as before (at where to look, or whole), another once it is not, and
   * `null` with none on display. */
  hintShown(): number | null;
  /** Show the whole of a step shown at where to look: its words and marks. */
  explainHint(): void;
  /** Apply one step of the stored plan in slow motion. `hideAfter` (the
   * Hint-button stepper) hides the plan once the step settles instead of
   * previewing the next step; auto-play leaves it false. */
  executeHint(hideAfter?: boolean): string | null;
  /** What applying the hint does after the refusal `hint` just gave, or
   * `null` where it does nothing (`WAY_FORWARD`). Dropped by any change to the
   * board, as the refusal's highlight is. */
  hintWayForward(): WayForward | null;
  /** Draw the displayed step without the marks of the reference of its words
   * at `index` (`Narration.refs`), or with all of them with `null`: the
   * frontend draws both to find that reference's marks on the canvas. */
  hideHintReference(index: number | null): void;
  /** The role of each reference of the displayed step's words, in order
   * (`Narration.refs`); empty with no step displayed. */
  hintReferenceRoles(): readonly MarkRole[];
  /** The marks each of those references names, as one string: equal for two
   * that name the same marks, and empty for one left with none. */
  hintReferenceNames(): readonly string[];
  /** The palette indices holding a hint ink (`HINT_INK`): what the frontend
   * repaints while it measures a reference's marks. */
  hintInkIndices(): readonly number[];
  /** Duration in milliseconds of the animation currently armed (e.g. by
   * the slow-motion move `executeHint` just played), or 0 when nothing
   * is animating. The auto-hint loop paces each step by this so a move
   * with a short base animation does not sit through a fixed gap tuned
   * for a longer one. */
  currentAnimationMs(): number;
  /** Compute and display the current board's mistakes; return how
   * many. 0 (and no display change) when the game has no
   * mistake-checking. */
  findMistakes(): number;
  /** Check the board as Check & save does: its mistakes, then whether the
   * hint calls it a dead end. Displays what it finds; never shows a hint. */
  check(): CheckVerdict;
  /** The active game's reference-aid model, or null when it has none. It is
   * asked for only to be shown, and showing it counts as help. */
  getReference(): ReferenceModel | null;
  /** Spotlight (or clear) a reference item by mutating Ui, repainting like
   * a `UI_UPDATE`; no move/history/save. No-op without a reference aid. */
  selectReference(key: string | null): void;
  /** The on-screen keypad for the board on screen, or `[]` for a game
   * that wants none. */
  requestKeys(): KeyLabel[];
  processInput(x: number, y: number, button: number): boolean;
  /** The pointer press that is open was canceled: put the board, the history
   * and the `Ui` back as they were just before it. False, and nothing
   * changed, when no press is open. */
  cancelPress(): boolean;
  /** Whether a drag of the open press from `from` toward `to` means nothing a
   * tap does not, asked without touching the board (`InputSession`). */
  dragAddsNothing(from: Point, to: Point, button: number): boolean;
  /** Whether the running game tracks the pointer between presses. */
  readonly tracksHover: boolean;
  /** Pointer moved over the board with no button down, or left it (`null`). */
  processHover(p: Point | null): boolean;
  getParams(): string;
  setParams(params: string): string | null;
  /** `params` turned on its side, or `null` when the game cannot turn them.
   * The type menu reads it to name a turned board after the preset it was
   * dealt from. */
  turnParams(params: string): string | null;
  /** The label of an encoded params set (`param-label.ts`): the type header
   * of a board that matches no preset. Throws when `params` does not decode. */
  describeParams(params: string): string;
  getPresets(): PresetMenuEntry[];
  /** The game's **custom-params** form as the app's config-dialog
   * shapes, built from its declarative `paramConfig`. An empty item set
   * for a game that declares none (its custom dialog stays empty). */
  getCustomParamsConfig(): ConfigDescription;
  /** Current custom-params values, read off the live params. */
  getCustomParams(): ConfigValues;
  /** Apply submitted custom-params values onto a copy of the params and
   * adopt them (so the app generates a new game at those params), or return
   * why they cannot be played without applying: a field its deciding field
   * rules out (`only.ts`), then the params' own refusal (`paramsError`). */
  setCustomParams(values: ConfigValues): string | null;
  /** Encode the params described by `values` (built the same way as
   * `setCustomParams`) to a game-ID param string, or say why they fail
   * `validateParams` — the form's preview path. */
  encodeCustomParams(values: ConfigValues): CustomParamsEncoding;
  /** The game's preferences as the app's config-dialog shapes. An empty
   * item set for a game that declares no `prefs`. */
  getPreferencesConfig(): ConfigDescription;
  getPreferences(): ConfigValues;
  /** Apply the supplied preference values (only the keys present),
   * retaining them across future new games, and repaint. */
  setPreferences(values: ConfigValues): void;
  /** As {@link setPreferences}, with every preference not in `values` put back
   * to its default. */
  replacePreferences(values: ConfigValues): void;
  getColorPalette(): Color[];
  /** The authored dark-mode value of each palette index that has one; see
   * the implementation on {@link Midend}. */
  darkPalette(): Record<number, Color>;
  preferredSize(): Size;
  /** Pick the largest integer tile size whose board fits `maxSize`, record it,
   * and return the board's pixel size at it.
   *
   * At an unchanged tile size that is all it does, unlike upstream's
   * `midend_size`, which recreates the drawstate on every call:
   * `components/view.ts`'s `ResizeController` calls this on any layout perturbation
   * (CSS transitions, mobile address-bar show/hide), and wiping the per-tile
   * cache then would cause spurious full repaints. At a different tile size
   * every cached tile is the wrong size, so the drawstate is rebuilt at the new
   * one; `canvasCleared()` is the other signal that the cache is stale.
   *
   * There is no upstream `user_size` flag: the board fills the slot it is
   * given, and the `maxScale` setting caps `maxSize` at N× `preferredSize()`
   * before this is called. */
  size(maxSize: Size): Size;
  /** The frontend just cleared the canvas (`Drawing.resize` resets the
   * backing store, the only path that invalidates pixels), so any per-tile
   * cache the game holds is stale. Discard the drawstate so the game's next
   * `redraw` paints from scratch via its `!ds.started` branch. */
  canvasCleared(): void;
  formatAsText(): string | null;
  saveGame(): Uint8Array<ArrayBuffer>;
  loadGame(data: Uint8Array): string | null;
  /** `tplus` seconds have passed, of which an animation is to run on by
   * `shown`: less, where the frontend was kept from painting. */
  timer(tplus: number, shown?: number): void;
  /** Hold the solve timer while the player cannot be playing (the page is
   * hidden); animation still ticks. */
  setTimerPaused(paused: boolean): void;
  /** Whether the board in play may have a target nobody has worked out yet,
   * which the player wants shown. */
  targetDue(): boolean;
  /** Work on it, where it is due, and say it once it is found. A search, so the
   * caller chooses when, and calls again while it is still due. */
  findTarget(): void;
  /** Whether the player's system asks for reduced motion, which makes the win
   * flash a still one. */
  setReducedMotion(reduced: boolean): void;
  redraw(dr: GameDrawing): void;
  /** Drop the drawstate and redraw. The worker adapter calls this when the
   * palette is installed or replaced: that does not clear the canvas, but it
   * invalidates the colors baked into cached tiles. The game's
   * `!ds.started` branch repaints from scratch, over the ground `redraw`
   * lays first. */
  forceRedraw(dr: GameDrawing): void;
  /** Draw the whole board at rest on `dr`, which is not the screen's canvas,
   * without `hidden`: the cursor, or the marks of the reference at that index
   * of the step drawn. A cursor that the last input taken hid is drawn unless
   * it is `hidden`, so that where it was can be found. What is cached of the
   * screen, and any animation on it, are left as they were. */
  drawApart(dr: GameDrawing, hidden: "cursor" | number | null): void;
  /** The references the status bar last said a move is carrying off
   * (`NotifyStatusBarChange.movedMarks`). */
  movedMarks(): readonly number[];
  /** Which of `refs` draws each call of the frame {@link redraw} draws now:
   * for a call as `CallLog` keeps it, whose it is each time it is made, in
   * turn, and `null` where it is none of theirs. A call none of them ever
   * makes is left out. */
  markCalls(refs: readonly number[]): ReadonlyMap<string, readonly (number | null)[]>;
  /** The size of the whole board as it is drawn. */
  drawnSize(): Size;
  /** How many references the words of the step drawn have. At where to look,
   * all but one of them draw nothing. */
  drawnReferences(): number;
  /** The tile-sized part of the board about where the keys act, or `null`
   * while that is nowhere. `"cursor"` where only the shown cursor says, which
   * is found by drawing the board without it ({@link drawApart}). */
  keysActIn(): Rect | "cursor" | null;
  delete(): void;
}

/** How long one call works on a target before the caller has its turn. */
const FINDING_MS = 40;

/** What is counted, in a game that does not say. */
const MOVES = ["move", "moves"] as const;

export class Midend<Params, State, Move, Ui, DrawState> implements EngineCore {
  /** The params the next New game deals at. */
  private readonly chosen: ChosenParams<Params>;
  private readonly prefs: Preferences<Ui>;
  /** The params of the board on screen, fixed when that board starts. Kept
   * apart from the chosen params because choosing a type is a request for the *next*
   * board: were it the one field, a save, a restart or an id emitted before
   * the new board arrives would pair the old desc with the new difficulty, and
   * the board would reopen at a tier it was never dealt at. Upstream
   * `me->curparams`. */
  private boardParams: Params;
  /** The desc `history[0]` was built from, and so the one a save's move log
   * replays onto. */
  private startDesc = "";
  /** The board `startDesc` deals: `history[0]`, but where the history begins at
   * a position (`from`). */
  private dealt!: State;
  /** What was played on `history[0]` where the board was opened at a position,
   * the moves up to it gone; `null` where it is the board as dealt. */
  private from: Played | null = null;
  /** The id last announced, so a step that moves the board onto another desc
   * (see `DealHooks.supersededDesc`) is announced once. */
  private announcedId = "";
  /** The solved-layout hint a generator returns alongside `desc` (upstream
   * `aux_info`), handed to a game's `solve` and `hint`. Set only on a freshly
   * *generated* game,
   * never for a `:desc` id or a loaded save, as upstream. */
  private aux?: string;
  /** Immutable-state history; `pos` is the current index. */
  private history: State[] = [];
  /** Parallel to `history`: `moveLog[i]` turns `history[i]` into
   * `history[i+1]`, so `moveLog.length === history.length - 1`. */
  private moveLog: (Move | Restart)[] = [];
  /** Parallel to `moveLog`: whether the entry carries on a drag the entry
   * before it began (`target-verb.ts`, the sweep) or is the marks it brought
   * (`Game.rulesOut`), so Undo and Redo cross the two together. */
  private joined: boolean[] = [];
  private pos = 0;
  /** The positions the player's last gesture began at and made, its drag's
   * joined entries included and the marks `Game.rulesOut` brought after it
   * left out: what a check judges. `null` once the last thing done was not
   * a move (an undo, a redo, a restart, another board). */
  private lastGesture: { from: number; to: number } | null = null;
  /** The boards this one replaced, the last of them the one Undo at this
   * board's first position brings back. Never serialized: another board is no
   * part of this one's save. Kept in the engine because every way a board is
   * replaced ends in `startFrom`. */
  private before: readonly BoardLeft[] = [];
  /** The boards Undo left, the last of them the one Redo at this board's last
   * position returns to. Dropped by a step made here, as the moves ahead of
   * the cursor are. */
  private after: readonly BoardLeft[] = [];
  /** A save's log is being replayed. Its steps are made as a player's, and
   * none is reported: the board the app hears of is the one the save holds,
   * once, with its own position and its own neighbors. */
  private replaying = false;
  /** Which board is in play, counted from the first this midend began: the
   * number of its first run, where each restart numbers its own. A board
   * brought back by Undo or Redo comes back under its own numbers, so the app
   * can keep what it holds per run (its checkpoints) with the run. */
  private serial = 0;
  /** The runs begun so far: the last number handed out. */
  private boards = 0;
  private ui!: Ui;
  private drawState: DrawState | null = null;
  /** Set by `freshDrawState` alone, so `size()` at an unchanged tile size
   * never arms it: the next `redraw` lays the ground first. */
  private groundPending = false;
  /** See {@link movedMarks}. */
  private saidMoved: number[] = [];
  private currentTileSize: number;
  private cheated = false;

  /** The run in play's record, as a restart keeps it (`Restart.far`). */
  private get runRecord(): RunRecord {
    return { cheated: this.cheated, elapsed: this.timerElapsed, helped: this.helped };
  }

  private set runRecord(record: RunRecord) {
    this.cheated = record.cheated;
    this.timerElapsed = record.elapsed;
    this.helped = record.helped;
  }
  private timerElapsed = 0;
  /** The frontend has paused the timer (the page is hidden). */
  private timerPaused = false;
  /** `game.status` of each state the midend has asked about, so a game whose
   * check walks the whole board pays for it once per position rather than on
   * every timer tick. Keyed by the state itself, which is immutable, so no
   * history edit can leave an entry describing a different board. */
  private readonly statuses = new WeakMap<object, GameStatus>();
  /** The next transition is the Solve command's, which does not celebrate. */
  private pendingSolve = false;
  /** The app has told the player something about this board that they had not
   * worked out: a hint shown, mistakes found, a dead end named, or a
   * reference shown. A check
   * that finds nothing tells them only to carry on, and does not count. With
   * `cheated`, what makes a time read as assisted; saved alongside it. */
  private helped = false;
  /** What the player may aim at on the board in play, `null` where it has none
   * and `"due"` until it is worked out. */
  private target: MoveTarget | "due" | null = "due";
  /** The work on it, where it was begun and not ended, and the step of the
   * board it is worked out from. */
  private finding: Generator<undefined, MoveTarget | null> | null = null;
  private aimFrom = 0;
  /** The last `moves-change` sent. */
  private lastMoves: MovesReadout | null = null;
  /** The last `timer-change` sent, as a comparable key, so the per-frame tick
   * reports only when the readout changes. */
  private lastTimerKey: string | null = null;
  private notify?: NotifyChange;
  private notifyTimer?: NotifyTimerState;
  private notifyRedraw?: NotifyRedraw;
  private timerWanted = false;

  private readonly animation = new MoveAnimation<State>();
  private readonly hints: HintSession<Params, State, Move, Ui, DrawState>;
  private readonly input: InputSession<
    Params,
    State,
    Move,
    Ui,
    DrawState,
    KeptHistory<State, Move>
  >;

  constructor(private readonly game: Game<Params, State, Move, Ui, DrawState>) {
    this.chosen = new ChosenParams(game);
    this.prefs = new Preferences(game);
    this.hints = new HintSession(game, this.hintHost());
    this.input = new InputSession(game, this.inputHost());
    this.boardParams = this.chosen.params;
    this.currentTileSize = this.preferredTileSize;
  }

  private hintHost(): HintHost<Params, State, Move, Ui> {
    return {
      state: () => this.state,
      ui: () => this.ui,
      solve: (state) => this.game.solve?.(this.dealt, state, this.aux) ?? null,
      plan: (state) => this.game.hint.plan(state, this.aux, this.ui),
      params: () => this.boardParams,
      desc: () => this.desc,
      pos: () => this.pos,
      runStart: () => this.runStart(),
      stateAt: (pos) => this.history[pos],
      statusOf: (s) => this.statusOf(s),
      planOf: (steps) => this.untilBrought(steps),
      markHelped: () => this.markHelped(),
      requestRedraw: () => this.requestRedraw(),
      emitStatusBar: () => this.emitStatusBar(),
    };
  }

  private inputHost(): InputHost<State, Move, Ui, DrawState, KeptHistory<State, Move>> {
    return {
      state: () => this.state,
      ui: () => this.ui,
      drawState: () => this.drawState,
      scratchDrawState: (s) => this.game.newDrawState(s, this.currentTileSize),
      tileSize: () => this.currentTileSize,
      printed: (state, ui) => {
        const dr = new CallLog();
        this.game.redraw(dr, this.game.newDrawState(state, this.currentTileSize), {
          state,
          prev: null,
          dir: 0,
          ui,
          animTime: 0,
          flash: NO_FLASH,
        });
        return dr.calls.join("\n");
      },
      gameKeys: () => this.gameKeys(),
      onScreenKeys: () => this.requestKeys(),
      keepHistory: () => this.keepHistory(),
      stateIn: (kept) => kept.history[kept.pos],
      restoreHistory: (kept) => this.restoreHistory(kept),
      playMove: (move, joins) => this.playMove(move, joins),
      commitHintMove: (next, move, completing) =>
        this.commitHintMove(next, move, completing),
      uiUpdated: () => this.uiUpdated(),
      requestRedraw: () => this.requestRedraw(),
      emitStateChange: () => this.emitStateChange(),
      animating: () => this.animating,
      clearAnimation: () => this.clearAnimation(),
      boardId: () => this.boardId,
    };
  }

  private keepHistory(): KeptHistory<State, Move> {
    const { history, moveLog, joined, pos, before, after } = this;
    return { history, moveLog, joined, pos, before, after };
  }

  private commitHintMove(
    next: State,
    move: Move,
    completing: { hideAfter: boolean } | null,
  ): void {
    if (completing !== null) {
      this.hints.stepExecuted(completing.hideAfter);
      this.animation.armHint();
    }
    this.commitMove(next, move, false, this.broughtBy(this.state, next));
  }

  // --- lifecycle ---------------------------------------------------

  getStaticProperties(): PuzzleStaticAttributes {
    return {
      canHint: hasHint(this.game),
      canCheck: this.game.mistakes?.find !== undefined || hasHint(this.game),
      referenceTitle: this.game.reference?.title ?? null,
      canMarkAll: this.game.markAll !== undefined,
      ignoresSecondaryButton: this.game.input.ignoresSecondaryButton ?? false,
      wantsStatusbar: this.game.statusbarText !== undefined || hasTarget(this.game),
      paletteScheme: paletteSchemeOf(this.game),
    };
  }

  setCallbacks(
    notify: NotifyChange,
    notifyTimer: NotifyTimerState,
    notifyRedraw?: NotifyRedraw,
  ): void {
    this.notify = notify;
    this.notifyTimer = notifyTimer;
    this.notifyRedraw = notifyRedraw;
  }

  newGame(fitTo?: Size, kept: DealtBoard | null = null): string | null {
    const params = this.paramsToDeal(fitTo);
    if (kept !== null && kept.params === this.game.encodeParams(params, true)) {
      this.begin(params, kept.desc, kept.aux, this.chosen.params);
      // An earlier build kept boards with none in games that had no target.
      this.target = kept.target ?? "due";
      this.sayTarget();
      return null;
    }
    return this.deal(params, randomNew(freshSeed()), this.chosen.params);
  }

  dealParams(fitTo?: Size): EncodedParams {
    return this.game.encodeParams(this.paramsToDeal(fitTo), true);
  }

  dealFoundNone(fitTo?: Size): string {
    const params = this.paramsToDeal(fitTo);
    this.returnToBoardType();
    return dealGaveUp(tierNameOf(this.game, params));
  }

  /** So the menu does not name a type the player is not looking at. */
  returnToBoardType(): void {
    if (this.history.length === 0) return;
    this.chosen.params = this.boardParams;
    this.emitParamsChange();
  }

  private paramsToDeal(fitTo?: Size): Params {
    return fitTo ? this.chosen.toFit(fitTo) : this.chosen.params;
  }

  /**
   * Deal a board at `params` and begin play on it. Where the generator found
   * none (`generate`), the board on screen stays, and the type chosen goes
   * back to that board's, so the menu does not name a type the player is not
   * looking at.
   */
  private deal(params: Params, rng: RandomState, chosen: Params): string | null {
    const dealt = generate(this.game, params, rng);
    if (dealt === null) {
      this.returnToBoardType();
      return dealGaveUp(tierNameOf(this.game, params));
    }
    this.begin(params, dealt.desc, dealt.aux ?? null, chosen);
    return null;
  }

  /** Begin play on a board the generator dealt at `params`. `chosen` is what
   * the next New game deals at, which is not `params` where the board was
   * turned to fit. */
  private begin(
    params: Params,
    desc: string,
    aux: string | null,
    chosen: Params,
  ): void {
    this.chosen.params = chosen;
    this.startFrom(
      params,
      desc,
      this.game.newState(params, desc),
      this.boardLeft(),
      aux ?? undefined,
    );
  }

  turnParams(params: string): string | null {
    return this.chosen.turn(params);
  }

  playedOn(): Played {
    return this.history.length === 0 ? {} : this.position;
  }

  newGameFromId(id: string, position: Played | null = null): string | null {
    // `<params>:<desc>` (descriptive) or `<params>#<seed>` (random).
    const sep = id.search(/[:#]/);
    if (sep < 0) return DESC_MALFORMED;
    const paramsStr = id.slice(0, sep);
    const rest = id.slice(sep + 1);
    let params: Params;
    try {
      params = this.game.decodeParams(paramsStr);
    } catch (e) {
      return e instanceof UnreadableParams
        ? e.message
        : "This game ID starts with parameters this puzzle can't read.";
    }
    // `full` means "these params are about to generate a board". A `#seed` id
    // regenerates and so is bound by whatever generation cannot do; a `:desc`
    // id arrives with the board already in hand, so a generation-only bound
    // must not refuse it — otherwise an id shared before the bound existed
    // stops loading. Upstream midend.c:1956 passes exactly `desc == NULL`.
    const generating = id[sep] === "#";
    const pErr = paramsError(this.game, params, generating);
    if (pErr) return pErr;

    if (generating) return this.deal(params, randomNew(rest), params);
    const loaded = loadDesc(this.game, params, rest);
    if (!loaded.ok) return loaded.error;
    if (position !== null && !this.reads(loaded.value, position))
      return POSITION_UNREADABLE;
    const left = this.boardLeft();
    this.chosen.params = this.withBoardTier(paramsStr, params, rest);
    this.startFrom(
      this.chosen.params,
      rest,
      this.stateZero(params, rest, loaded.value),
      left,
      undefined,
      { serial: this.boards + 1, prior: this.before, from: position },
    );
    return null;
  }

  /** Whether `position` is one of the board `dealt` that this build reads. A
   * link is untrusted, and says what it likes. */
  private reads(dealt: State, position: Played): boolean {
    try {
      this.game.played.read(dealt, position);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * State 0 for `desc` under `this.chosen.params`, given the board `loaded` built under
   * `judged` while deciding the desc loads. The tier check returns the same
   * params object when it keeps them, and then that board is state 0; a changed
   * tier rebuilds, since a state may carry its tier.
   */
  private stateZero(judged: Params, desc: string, loaded: State): State {
    return this.chosen.params === judged
      ? loaded
      : this.game.newState(this.chosen.params, desc);
  }

  /**
   * The params a board loaded from a `:desc` id or a save should carry,
   * difficulty included. The board is the authority on its own tier: the
   * lowest cap at which the game's own solver solves it, which is also the
   * tier a board our generators dealt was accepted at, since a tier's boards
   * must not solve a tier lower.
   *
   * When the params string cannot tell tiers apart — it is the sharing
   * encoding of more than one tier — the board is graded outright. The id
   * offered for sharing omits the difficulty (`emitIdChange`), so it decodes
   * to the default tier, and a Tricky board shared that way opened labeled
   * Easy, with a hint capped at Easy's rules that ran out partway. The test is
   * on the string rather than "is it the full form", because a game may leave
   * its default tier out of the full form too (Solo's `2x3` is both the full id
   * of an Easy board and the shared id of a board at any tier).
   *
   * A string that pins its tier keeps it **if the board solves there**, which
   * costs one solve and holds for every board a generator dealt. Otherwise the
   * pin is wrong and the board is raised to the lowest tier above it that
   * solves it: a record written by a build that mislabeled the board (the
   * remembered board and the autosave both pin the tier) would otherwise
   * reopen at the wrong tier on every visit, and its hint refuse partway. A pin is
   * never lowered — a hand-written id may name a harder tier than its board
   * needs, and every rule that tier allows still applies to the board.
   *
   * A tier that allows search is taken as stated. A board no cap solves has
   * been turned away by `loadDesc` before this is asked.
   */
  private withBoardTier(paramsStr: string, params: Params, desc: string): Params {
    const contract = this.game.deal.tiers;
    if (!contract) return params;
    const tiers = difficultyTiers(this.game)?.length ?? 0;
    const solve = cappedSolveFor(contract, params, desc);
    const sharedAs = (tier: number) =>
      this.game.encodeParams(withTier(this.game, params, tier), false);
    const ambiguous = Array.from({ length: tiers }, (_, t) => t).filter(
      (t) => sharedAs(t) === paramsStr,
    );
    let floor = 0;
    if (ambiguous.length < 2) {
      const stated = tierOf(this.game, params);
      // A retired choice pins nothing: it is no tier a board can be at, and
      // has no name for the hint to read, so the board is graded outright.
      if (stated < tiers) {
        if (permitsSearch(this.game, params)) return params;
        if (solve(stated) === "solved") return params;
        floor = stated + 1;
      }
    }
    const tier = lowestSolvingCap(
      (cap) => (cap < floor ? "unsolved" : solve(cap)),
      tiers,
    );
    return tier === null ? params : withTier(this.game, params, tier);
  }

  /** The id of the board in play: `emitIdChange` says why it is this one. */
  private get boardId(): string {
    return `${this.game.encodeParams(this.boardParams, true)}:${this.desc}`;
  }

  /** The board in play as a caller about to replace it hands it to
   * `startFrom`, or `null` before the first board. */
  private boardLeft(): BoardLeft | null {
    if (this.history.length === 0) return null;
    return {
      save: this.saveGame(),
      serials: [
        this.serial,
        ...this.moveLog.flatMap((entry) =>
          entry instanceof Restart ? [entry.serial] : [],
        ),
      ],
      id: this.boardId,
      played: this.moveLog.length > 0,
      from: this.from,
    };
  }

  /** What Undo brings back of `left`, now that the board in play has replaced
   * it. An unplayed copy of the board in play is not kept: nothing of it is
   * missing. That is what a deterministic deal leaves (English Pegs), and what
   * a page leaves when it opens a board by id, or by a link to where someone
   * is on it, and then the autosave of the game begun there. */
  private keep(left: BoardLeft | null): BoardLeft | null {
    if (left === null) return null;
    const missing =
      left.played ||
      left.id !== this.boardId ||
      (left.from !== null && !sameValue(left.from, this.from));
    return missing ? left : null;
  }

  /** Begin play on `dealt`, the state `desc` builds under `params`, with what
   * `place.from` says was played on it, in place of the board `left`, which joins
   * the boards `prior` kept behind it.
   * `place` is given where the board has been in play before, with the serial
   * it had then. */
  private startFrom(
    params: Params,
    desc: string,
    dealt: State,
    left: BoardLeft | null,
    aux?: string,
    place: {
      serial: number;
      prior: readonly BoardLeft[];
      from: Played | null;
    } = { serial: this.boards + 1, prior: this.before, from: null },
  ): void {
    const { serial, prior, from } = place;
    const initial = from === null ? dealt : this.game.played.read(dealt, from);
    this.serial = serial;
    this.boards = Math.max(this.boards, serial);
    this.boardParams = params;
    this.startDesc = desc;
    this.dealt = dealt;
    this.from = from;
    this.aux = aux;
    this.history = [initial];
    this.moveLog = [];
    this.joined = [];
    this.pos = 0;
    this.lastGesture = null;
    const kept = this.keep(left);
    this.before = kept === null ? prior : [...prior, kept].slice(-KEPT_BOARDS);
    this.after = [];
    this.ui = this.game.newUi(initial);
    // Upstream `game_changed_state` with oldstate == NULL: let a game
    // whose Ui tracks the current state seed it from the fresh board.
    this.input.stateReplaced(null, initial);
    // `newUi` reset any preference fields to their defaults; re-apply the
    // player's choices (upstream keeps one `game_ui` across new games).
    this.applyPrefs();
    this.drawState = this.freshDrawState(initial);
    this.cheated = false;
    this.hints.clearPlan();
    this.hints.clearOverlays();
    this.timerElapsed = 0;
    this.helped = false;
    this.aimAgain(0);
    this.clearAnimation();
    this.emitIdChange();
    this.emitParamsChange();
    this.emitStateChange();
    this.emitStatusBar();
    // Repaint explicitly: a deterministic board (English Pegs) deals the same
    // desc every time, so the app sees no game-id change to repaint on.
    this.requestRedraw();
    this.syncTimer();
  }

  restartGame(): void {
    if (this.history.length === 0) return;
    // Nothing has been played since the board started or was last restarted,
    // so a step here would change nothing and cost the moves ahead of it.
    if (
      this.pos === 0
        ? this.from === null
        : this.moveLog[this.pos - 1] instanceof Restart
    )
      return;
    this.restart(new Restart(this.runRecord, ++this.boards));
    // Starting over is starting again: the clock, too.
    this.runRecord = { cheated: false, elapsed: 0, helped: false };
    this.hints.clearPlan();
    this.clearAnimation();
    this.afterTransition();
  }

  /** Enter the board as it started as the next step of the history. */
  private restart(entry: Restart): void {
    const prev = this.state;
    // A board that has moved onto another desc restarts as that desc opens:
    // Mines to just after its first click, upstream's "you don't have to
    // remember where you clicked" (midend.c:991).
    const start = this.dealtAs(this.desc);
    this.record(start, entry);
    this.input.stateReplaced(prev, start);
  }

  /** The board `desc` deals, `desc` naming the board in play. */
  private dealtAs(desc: string): State {
    return desc === this.startDesc
      ? this.dealt
      : this.game.newState(this.boardParams, desc);
  }

  /** What is played on the board in play at the cursor. */
  private get position(): Played {
    return this.game.played.write(this.dealtAs(this.desc), this.state);
  }

  /** Make `next` the step after the cursor, reached by `entry`. A step drops
   * what was ahead of the cursor: the steps, and the boards an undo left. */
  private record(next: State, entry: Move | Restart, joins = false): void {
    // A move's caller says where its gesture began, after this.
    this.lastGesture = null;
    this.history = this.history.slice(0, this.pos + 1);
    this.moveLog = this.moveLog.slice(0, this.pos);
    this.joined = this.joined.slice(0, this.pos);
    this.history.push(next);
    this.moveLog.push(entry);
    this.joined.push(joins);
    this.pos = this.history.length - 1;
    this.after = [];
  }

  /** The first and last positions of the run the cursor is in: the stretch
   * of the history between two restarts. */
  private get run(): { first: number; last: number } {
    let first = this.pos;
    while (first > 0 && !(this.moveLog[first - 1] instanceof Restart)) first--;
    let last = this.pos;
    while (last < this.moveLog.length && !(this.moveLog[last] instanceof Restart))
      last++;
    return { first, last };
  }

  // --- moves / undo / redo ----------------------------------------

  private get state(): State {
    return this.history[this.pos];
  }

  /**
   * A draw state for `s`, with the current tile size already applied. The two
   * steps are paired here, not at each caller, because the pairing is what
   * makes `Game.interpretMove`'s promise true: `ds` is non-null *and* sized, so
   * a game reads `ds.tileSize` rather than guessing at the preferred size.
   */
  private freshDrawState(s: State): DrawState {
    this.groundPending = true;
    return this.game.newDrawState(s, this.currentTileSize);
  }

  /** Whether the running game tracks the pointer between presses
   * ({@link Game.hover}). Derived from the game object, so the app can
   * stop sending hovers for a game that has none rather than paying a
   * worker round trip per pointer move to be told nothing happened. */
  get tracksHover(): boolean {
    return this.game.hover !== undefined;
  }

  /**
   * The pointer moved over the board with no button down, or left it
   * (`p === null`). Returns whether anything repainted.
   *
   * A hover never makes a move, never touches history and never disturbs a
   * displayed hint: it is a second way of looking at the position, not a way
   * of changing it. That is why it does not go through `processInput` — the
   * repaint here is deliberately the *only* consequence it can have.
   */
  processHover(p: Point | null): boolean {
    if (this.drawState === null || this.game.hover === undefined) return false;
    const update = this.game.hover(this.state, this.ui, this.drawState, p);
    if (update === null) return false;
    this.afterTransition();
    return true;
  }

  processInput(x: number, y: number, button: number): boolean {
    return this.input.process(x, y, button);
  }

  cancelPress(): boolean {
    return this.input.cancel();
  }

  /** See `InputSession.dragAddsNothing`. */
  dragAddsNothing(from: Point, to: Point, button: number): boolean {
    return this.input.dragAddsNothing(from, to, button);
  }

  /** Put `kept` back, where a move has replaced it since. */
  private restoreHistory(kept: KeptHistory<State, Move>): void {
    if (this.history === kept.history) return;
    ({
      history: this.history,
      moveLog: this.moveLog,
      joined: this.joined,
      pos: this.pos,
      before: this.before,
      after: this.after,
    } = kept);
    // As Undo does: the plan was made for, or advanced by, a move that is
    // no longer on the board.
    this.hints.clearPlan();
  }

  /** The keys the game asks for on the board in play, or on none yet. */
  private gameKeys(): KeyLabel[] {
    const board = this.history.length === 0 ? undefined : this.state;
    return this.game.input.requestKeys?.(this.boardParams, board) ?? [];
  }

  /** Play `move` as the player's own: checked against the hint's plan,
   * committed, joined to the gesture's earlier marks where `joins`. A move
   * that leaves the board as it was is a `Ui` change only, and the answer is
   * false. */
  private playMove(move: Move, joins: boolean): boolean {
    const prev = this.state;
    const next = this.game.executeMove(prev, move);
    if (this.leftAsItWas(prev, next)) {
      this.uiUpdated();
      return false;
    }
    // The marks the move brings are judged by no step: the step is asked
    // about the player's move alone, and the plan re-validated after both.
    // Before the commit, so its redraw paints the plan as the move leaves it.
    const brought = this.broughtBy(prev, next);
    this.hints.playerMoved(move, prev, brought?.state ?? next);
    this.commitMove(next, move, joins, brought);
    return true;
  }

  /** The `Ui` changed in place: redraw and notify, with no history entry. An
   * animation or flash in flight plays on, since the move it belongs to
   * still stands: the release after a winning press is such a change in a
   * game that tidies its `Ui` there, and must not end the win's highlight.
   * A displayed hint stays: only a move or the hint's own controls end it. */
  private uiUpdated(): void {
    const length = this.game.uiAnimLength?.(this.ui) ?? 0;
    if (length > 0) this.animation.begin(this.state, 1, length, 0, () => false);
    this.afterTransition();
  }

  /**
   * Whether a player's move left the board as it was, in which case it is not
   * recorded: the history gains no step that Undo would show no change for.
   * No game writes anything for this, and none can make such a step.
   *
   * The game asked for a move, so its `Ui` is settled as after one
   * (`InputSession.stateReplaced`): a game ends its own drag or selection
   * there. What is compared is the whole state, so a move that changes only
   * what the state keeps unseen is a step still.
   */
  private leftAsItWas(prev: State, next: State): boolean {
    if (!sameValue(prev, next)) return false;
    this.input.stateReplaced(prev, next);
    return true;
  }

  private applyMove(move: Move): boolean {
    return this.commitMove(this.game.executeMove(this.state, move), move);
  }

  /** Commit an already-computed post-move state to history and run the
   * transition bookkeeping. Split from `applyMove` so `processInput` can
   * classify/re-validate the hint plan against `next` *before* the
   * commit's redraw paints, keeping the displayed step in sync with the
   * frame. */
  private commitMove(
    next: State,
    move: Move,
    joins = false,
    brought: Brought<State, Move> | null = null,
  ): boolean {
    // Check BEFORE touching history. A game whose `switch` is exhaustive over
    // its move union has no `default` arm, so a move *typed* right and *valued*
    // wrong (an unknown `type` replayed from another build's save, cast rather
    // than parsed) falls off the end as `undefined`, which TypeScript cannot
    // see. In `history` it would make every later `changedState` and `redraw`
    // throw; refusing it here confines the damage to one move and gives
    // `loadGame` something to report.
    const refuse = (made: Move): never => {
      throw new Error(
        `${this.game.id}: executeMove returned no state for move ` +
          `${JSON.stringify(made)}: the move is not one this build can play`,
      );
    };
    if (next === undefined || next === null) refuse(move);
    if (brought !== null && (brought.state === undefined || brought.state === null))
      refuse(brought.move);
    const prev = this.state;
    const from = joins && this.lastGesture !== null ? this.lastGesture.from : this.pos;
    this.record(next, move, joins);
    const to = this.pos;
    if (brought !== null) this.record(brought.state, brought.move, true);
    this.lastGesture = { from, to };
    const shown = brought?.state ?? next;
    this.input.stateReplaced(prev, shown);
    this.setupAnimation(prev, shown, 1);
    this.afterTransition();
    return true;
  }

  /** What the player's move from `prev` to `next` brings under the
   * {@link RULES_OUT_PREF} preference (`Game.rulesOut`), made on `next`. */
  private broughtBy(prev: State, next: State): Brought<State, Move> | null {
    const rulesOut = this.game.rulesOut;
    if (!this.prefs.bringRuledOut || !rulesOut) return null;
    const move = rulesOut.bring(prev, next);
    return move === null ? null : { move, state: this.game.executeMove(next, move) };
  }

  /** `steps` to the first whose move brings marks under the
   * {@link RULES_OUT_PREF} preference: the steps after it were planned
   * without those marks, so the next plan is made from the board they
   * leave (docs/hints-marks.md § "A move with side effects ends the plan"). */
  private untilBrought(steps: HintStep<Move>[]): HintStep<Move>[] {
    const rulesOut = this.game.rulesOut;
    if (!this.prefs.bringRuledOut || !rulesOut) return steps;
    let board = this.state;
    for (const [i, step] of steps.entries()) {
      const next = this.game.executeMove(board, step.move);
      if (rulesOut.bring(board, next) !== null) return steps.slice(0, i + 1);
      board = next;
    }
    return steps;
  }

  /** The desc of the board in play. Upstream `midend_supersede_game_desc`,
   * pulled rather than pushed (see `DealHooks.supersededDesc` for why the
   * game cannot push), and asked of the position: undoing past Mines' first
   * click is back on the board not laid out yet, and the id says so. */
  private get desc(): string {
    if (this.history.length === 0) return this.startDesc;
    return this.game.deal.supersededDesc?.(this.state) ?? this.startDesc;
  }

  undo(): void {
    if (this.pos > 0) {
      // A drag's marks come off together: back past each entry that joined
      // the one before it.
      let to = this.pos - 1;
      while (to > 0 && this.joined[to]) to--;
      this.stepTo(to);
    }
    // The board undone from is one Redo away, at the position it was left in.
    else {
      const back = this.before.at(-1);
      const left = this.boardLeft();
      if (back !== undefined && left !== null)
        this.returnTo(back, this.before.slice(0, -1), [...this.after, left]);
    }
  }

  redo(): void {
    if (this.pos < this.history.length - 1) {
      let to = this.pos + 1;
      while (to < this.history.length - 1 && this.joined[to]) to++;
      this.stepTo(to);
    } else {
      const ahead = this.after.at(-1);
      const left = this.boardLeft();
      if (ahead !== undefined && left !== null)
        this.returnTo(ahead, [...this.before, left], this.after.slice(0, -1));
    }
  }

  /** Move the cursor to the position `to`, as one transition however many
   * joined entries it crosses. A restart is never joined, so it is always
   * crossed alone. */
  private stepTo(to: number): void {
    this.hints.clearPlan();
    this.lastGesture = null;
    const prev = this.state;
    const dir = to > this.pos ? 1 : -1;
    const crossed = this.moveLog[dir > 0 ? this.pos : this.pos - 1];
    this.pos = to;
    this.input.stateReplaced(prev, this.state);
    if (crossed instanceof Restart) {
      [this.runRecord, crossed.far] = [crossed.far, this.runRecord];
      // The two boards are not one move apart, so there is no move to animate.
      this.clearAnimation();
    } else {
      this.setupAnimation(prev, this.state, dir);
    }
    this.afterTransition();
  }

  /** Put the board saved as `board` back in play, between the boards kept
   * before and after it. */
  private returnTo(
    board: BoardLeft,
    before: readonly BoardLeft[],
    after: readonly BoardLeft[],
  ): void {
    const error = this.load(board.save, { before, after }, board.serials);
    if (error !== null) {
      throw new Error(
        `${this.game.id}: a board kept for Undo did not reopen: ${error}`,
      );
    }
  }

  /** Replay game `Move`s as if the player had made them, bypassing
   * `interpretMove`'s pointer mapping. Each goes through the same transition
   * path as a real move (history, move log, `changedState`, animation,
   * save/undo), so the result is indistinguishable from one reached by
   * clicking; the render-scenario harness uses it to reach a target frame.
   *
   * It does not consult the hint plan (`hint.keepTrack`), since replayed moves
   * are setup rather than an answer to a displayed hint, so any stored plan is
   * dropped, as a self-played move drops it. A kept plan would re-show a stale
   * step on the next `hint()` (re-validation is a no-op for a game without
   * `hint.refreshStep`), and a stale step can be illegal to execute (Flood). */
  playMoves(moves: readonly Move[]): void {
    if (moves.length > 0) this.hints.clearPlan();
    for (const move of moves) this.applyMove(move);
  }

  /** Show the finished board, or say why not: one meaning of Solve in every
   * game. A lost board is refused here, since no move of Solve's can win it
   * back, and a move that leaves anything but a solved board is the game's
   * defect, thrown before it reaches the history. */
  solve(): string | null {
    const status = this.statusOf(this.state);
    if (status === "solved") return ALREADY_SOLVED;
    if (status === "lost") return GAME_OVER;
    const result = this.game.solve(this.dealt, this.state, this.aux);
    if (!result.ok) return result.error;
    const next = this.game.executeMove(this.state, result.move);
    if (this.statusOf(next) !== "solved") {
      throw new Error(
        `${this.game.id}: Solve's move leaves a board whose status is ` +
          `${this.statusOf(next)}, not solved`,
      );
    }
    this.hints.clearPlan();
    this.cheated = true;
    this.pendingSolve = true;
    try {
      this.commitMove(next, result.move);
    } finally {
      this.pendingSolve = false;
    }
    return null;
  }

  playOut(): string | null {
    this.hints.clearPlan();
    let refusal: string | null;
    this.replaying = true;
    try {
      this.playHints();
      // A run that ends in a loss is played back to before it.
      if (this.statusOf(this.state) === "lost" && this.pos > this.runStart())
        this.stepTo(this.runStart());
      refusal = this.statusOf(this.state) === "solved" ? null : this.solve();
    } finally {
      this.replaying = false;
    }
    this.lastGesture = null;
    // Each move armed its animation, and the last one the win's flash.
    this.clearAnimation();
    this.afterTransition();
    return refusal;
  }

  /** Play the hint's own moves until the board is decided, the hint refuses or
   * {@link PLAY_OUT_STEPS} are played. */
  private playHints(): void {
    if (!hasHint(this.game)) return;
    const ongoing = () => this.statusOf(this.state) === "ongoing";
    let played = 0;
    while (ongoing()) {
      const plan = this.hints.ask();
      if (!plan.ok || plan.steps.length === 0) return;
      for (const planned of this.untilBrought(plan.steps)) {
        if (!ongoing() || played === PLAY_OUT_STEPS) return;
        played++;
        // An earlier move of the plan may have done this one's work.
        const { refreshStep } = this.game.hint;
        const step = refreshStep ? refreshStep(planned, this.state) : planned;
        if (step === null) continue;
        const next = this.game.executeMove(this.state, step.move);
        this.commitMove(next, step.move, false, this.broughtBy(this.state, next));
      }
    }
  }

  // --- hints ---------------------------------------------------------

  callouts(): readonly (string | null)[] {
    return this.hints.callouts();
  }

  showCallout(index: number | null): void {
    // An example has been played out, so it has a last move.
    const move = this.moveLog[this.pos - 1];
    this.hints.showCallout(
      index,
      move === undefined || move instanceof Restart ? null : move,
    );
  }

  hintLooking(): boolean {
    return this.hints.looking;
  }

  hintShown(): number | null {
    return this.hints.shown();
  }

  explainHint(): void {
    this.hints.explain();
  }

  hintReferenceRoles(): readonly MarkRole[] {
    return this.hints.referenceRoles();
  }

  hintReferenceNames(): readonly string[] {
    return this.hints.referenceNames();
  }

  hintInkIndices(): readonly number[] {
    const inks = new Set<Color>(Object.values(HINT_INK));
    return resolvePalette(this.game).flatMap((c, i) => (inks.has(c) ? [i] : []));
  }

  hideHintReference(index: number | null): void {
    this.hints.hideReference(index);
  }

  findMistakes(): number {
    return this.hints.findMistakes();
  }

  private markHelped(): void {
    this.helped = true;
    this.emitTimer();
  }

  /** The check behind Check & save: the board's verdict, and on a board with
   * nothing wrong on it, the last move's. */
  check(): CheckVerdict {
    const verdict = this.hints.checkBoard();
    if (verdict.kind !== "solvable" && verdict.kind !== "unsettled") return verdict;
    return this.judgeLastMove() ? { ...verdict, judged: true } : verdict;
  }

  /** Says whether the last thing done was a move and the check judged it. */
  private judgeLastMove(): boolean {
    const gesture = this.lastGesture;
    if (gesture === null) return false;
    const move = this.moveLog[gesture.to - 1];
    if (move === undefined || move instanceof Restart) return false;
    return this.hints.judge(move, this.history[gesture.from], this.history[gesture.to]);
  }

  /** Only an open panel asks for the reference, so a reference fetched is a
   * reference shown, and the board counts as helped. */
  getReference(): ReferenceModel | null {
    if (!this.game.reference) return null;
    const model = this.game.reference.model(this.state, this.ui);
    if (!this.helped) this.markHelped();
    return { ...model, hinted: this.hints.displayedStep?.reference ?? [] };
  }

  selectReference(key: string | null): void {
    if (!this.game.reference) return;
    this.input.dropPress();
    const made = this.game.reference.select(this.state, this.ui, key);
    if (made === null) return;
    if (made === UI_UPDATE) this.afterTransition();
    else this.input.playOwn(made, false);
  }

  hintWayForward(): WayForward | null {
    return this.hints.wayForward;
  }

  /** Play the way forward the refusal on display named. */
  private goForward(way: WayForward): string | null {
    switch (way) {
      case "clear":
        return this.clearMistakes();
      case "rewind":
        return this.rewindTo(this.rewindTarget());
      case "retrace":
        return this.rewindTo(this.retraceTarget());
      case "reveal":
        return this.reveal();
      case "solve":
        return this.solve();
    }
  }

  /** Take every mistake off the board, as one step of Undo. */
  private clearMistakes(): string | null {
    const { mistakes } = this.game;
    if (mistakes?.find === undefined) {
      throw new Error(`${this.game.id}: mistakes found with no mistake check`);
    }
    const moves = mistakes.clear(this.state, mistakes.find(this.state));
    let joins = false;
    for (const move of moves) {
      const next = this.game.executeMove(this.state, move);
      if (sameValue(this.state, next)) continue;
      this.commitMove(next, move, joins);
      joins = true;
    }
    const left = mistakes.find(this.state).length;
    if (left > 0) {
      throw new Error(
        `${this.game.id}: mistakes.clear left ${left} mistakes on the board (${this.game.encodeParams(this.boardParams, true)}:${this.desc})`,
      );
    }
    this.markHelped();
    return null;
  }

  /**
   * The latest earlier position of this board that Undo lands on and the
   * board can still be won from, as far as the game can tell: not lost,
   * nothing wrong on it, no dead end to the hint, and none to Solve. Solve's
   * is asked as well because a hint may lead on where no win is left. Else the position the board was dealt or
   * restarted at, which loaded only because it could be won.
   */
  private rewindTarget(): number {
    const start = this.runStart();
    if (!hasHint(this.game)) return start;
    for (let at = this.pos - 1; at > start; at--) {
      // Undo stops only where an entry did not join the one before it.
      if (this.joined[at]) continue;
      const s = this.history[at];
      const status = this.statusOf(s);
      if (status === "lost") continue;
      if (status === "solved") return at;
      if ((this.game.mistakes?.find?.(s).length ?? 0) > 0) continue;
      const result = this.hints.ask(s);
      if (!result.ok && isDeadEnd(result.error)) continue;
      const solved = this.game.solve(this.dealt, s, this.aux);
      if (!solved.ok && solved.error === NO_SOLUTION_FROM_HERE) continue;
      return at;
    }
    return start;
  }

  /** The latest earlier position Undo lands on that the hint finds a way
   * from, the one this run began at where no later one is. */
  private retraceTarget(): number {
    const start = this.runStart();
    for (let at = this.pos - 1; at > start; at--)
      if (!this.joined[at] && this.hints.ask(this.history[at]).ok) return at;
    return start;
  }

  /** The position this run of the board began at: 0, or just after the last
   * restart before the current position. */
  private runStart(): number {
    for (let at = this.pos - 1; at >= 0; at--)
      if (this.moveLog[at] instanceof Restart) return at + 1;
    return 0;
  }

  /** Undo back to position `target`; Redo puts the moves back. */
  private rewindTo(target: number): string | null {
    while (this.pos > target) this.undo();
    this.markHelped();
    return null;
  }

  /** Put one element of the answer on the board (`Search.revealOne`), or the
   * whole answer where every element is already there. */
  private reveal(): string | null {
    const { search } = this.game;
    if (!search) throw new Error(`${this.game.id}: reveal offered without a search`);
    const answer = this.game.solve(this.dealt, this.state, this.aux);
    if (!answer.ok) return answer.error;
    const solved = this.game.executeMove(this.state, answer.move);
    const move = search.revealOne(this.state, solved);
    if (move === null) return this.solve();
    const next = this.game.executeMove(this.state, move);
    const fail = (why: string): never => {
      throw new Error(
        `${this.game.id}: revealOne's move ${why} (${JSON.stringify(move)}, ${this.game.encodeParams(this.boardParams, true)}:${this.desc})`,
      );
    };
    if (sameValue(this.state, next)) fail("changes nothing");
    if ((this.game.mistakes?.find?.(next).length ?? 0) > 0) fail("makes a mistake");
    this.markHelped();
    this.commitMove(next, move);
    return null;
  }

  hint(look = false): string | null {
    // An executed step still animating has already been played, so the answer
    // is the step after it: settle it now, or its settle would hide the step
    // this press shows.
    if (this.hints.executing) this.hints.settle();
    // A plan hidden by a manual step completion re-shows here: one hint per
    // request.
    if (this.hints.reshow(look)) return null;
    const err = this.hints.request(look);
    if (err) return err;
    this.clearAnimation();
    this.afterTransition();
    return null;
  }

  /** The displayed hint step, exposed so the render-scenario harness and tests
   * can assert on the structured step rather than only its draw ops, and walk
   * a plan with `executeHint`. */
  activeHintStep(): HintStep<Move> | null {
    return this.hints.displayedStep;
  }

  executeHint(hideAfter = false): string | null {
    // A previously executed step may still be animating (e.g. the
    // user outpaces the auto-play settle). Its move is already
    // applied to the state, so advance past it now rather than
    // replaying it.
    if (this.hints.executing) this.hints.settle();
    if (!this.hints.hasPlan) {
      // The refusal the last press showed, if this board is the one it was
      // about (any change drops it); else a plan, or a refusal, made now.
      const err = this.hints.wayForward === null ? this.hints.request() : null;
      const way = this.hints.takeWayForward();
      if (way !== null) return this.goForward(way);
      if (err) return err;
    }
    const step = this.hints.currentStep;
    if (step === null) return "Game returned an empty hint plan"; // unreachable
    // In auto-play (`hideAfter` false) the *next* step is previewed during
    // the rest period; in single-step mode (`hideAfter` true, the Hint-button
    // stepper) the plan is hidden, so the player gets one applied hint per
    // press and asks again for more.
    this.hints.showExecuting();
    this.input.playStep(step, hideAfter);
    return null;
  }

  currentAnimationMs(): number {
    return this.animation.ms;
  }

  private afterTransition(): void {
    // Any transition (move/undo/redo/UI update/solve, and a hint
    // request) invalidates a displayed mistake overlay — the board has
    // changed, so the old "wrong here" marks no longer describe it.
    this.hints.clearOverlays();
    const settled = this.boardId !== this.announcedId;
    if (settled) this.emitIdChange();
    // What was worked out was of a board not settled yet.
    if (settled && this.game.moveTarget === undefined) this.aimAgain(this.pos);
    this.emitStateChange();
    this.emitStatusBar();
    // A non-animated transition paints immediately (the C frontend
    // redraws after every processed input). An animated one does NOT
    // paint synchronously here: that would show a degenerate
    // animTime=0 frame and race the rAF loop one frame later
    // (visible flicker). The timer drives every animation frame,
    // including the first — exactly as midend.c's frontend timer does.
    // A move that does not animate has landed: run the hint bookkeeping the
    // timer runs when an animated one comes to rest (advance an executed
    // step, drop the plan on a solved board). A flash still to play does not
    // hold it: a step that solved the board is not shown through the win.
    if (this.moveAtRest) this.hints.settle();
    if (!this.animating) this.requestRedraw();
    this.syncTimer();
  }

  // --- animation (mirrors midend.c) --------------------------------

  /** Arm animation/flash for a state transition. The game decides the
   * durations of its move and of a flash of its own, via `animLength` and
   * `flashLength`; 0 ⇒ no animation (the transition just paints its final
   * state). A win's flash is the engine's, the same in every game. */
  private setupAnimation(prev: State, next: State, dir: number): void {
    this.animation.begin(
      prev,
      dir,
      this.game.animLength(prev, next, dir, this.ui),
      this.game.flashLength?.(prev, next, dir, this.ui) ?? 0,
      () => this.becameSolved(prev, next, dir),
    );
  }

  private clearAnimation(): void {
    this.animation.clear();
  }

  /** Whether the last move's own animation is over (or it had none), which a
   * flash after it does not change. */
  private get moveAtRest(): boolean {
    return this.animation.atRest;
  }

  private get animating(): boolean {
    return this.animation.running;
  }

  setReducedMotion(reduced: boolean): void {
    this.animation.reducedMotion = reduced;
  }

  private requestRedraw(): void {
    this.notifyRedraw?.();
  }

  // --- status ------------------------------------------------------

  /** The game's verdict on a position, asked once per state. */
  private statusOf(s: State): GameStatus {
    if (typeof s !== "object" || s === null) return this.game.status(s);
    let status = this.statuses.get(s);
    if (status === undefined) {
      status = this.game.status(s);
      this.statuses.set(s, status);
    }
    return status;
  }

  /** Game-reported status of the board on display, upgraded to
   * solved-with-help if the solver was used (mirrors midend.c). It is the
   * board's status *now*: a solved board the player breaks reads ongoing
   * again, everywhere. */
  private currentStatus(): GameStatus {
    const s = this.statusOf(this.state);
    if (s === "solved" && this.cheated) return "solved-with-help";
    return s;
  }

  /** The win celebration's trigger, the same in every game: a forward move,
   * other than the Solve command, that leaves the board solved when it was
   * not. Solve is suppressed as a command, not as a record: a player who uses
   * it, unmakes some of it and finishes by hand has won, and that flashes. */
  private becameSolved(prev: State, next: State, dir: number): boolean {
    return (
      dir > 0 &&
      !this.pendingSolve &&
      this.statusOf(prev) !== "solved" &&
      this.statusOf(next) === "solved"
    );
  }

  // --- params / presets -------------------------------------------

  /**
   * The on-screen keypad, with the Marks key appended for a game that takes
   * notes.
   *
   * **The engine adds it rather than each game remembering to.** A note-taking
   * game whose keypad lacks this key has no visible way into its own notes: the
   * alternatives are a right-click, which a touch player does not have, and a
   * long press, which in a drag-driven game is already the start of a drag. A
   * per-game obligation is one a game can miss with nothing noticing
   * (docs/method.md § "A scan that keys on a
   * name").
   *
   * Appending here is what makes the discrepancy unreachable: the keypad the
   * app renders is this one, so a game **cannot** ship notes without the key,
   * however it spells its own mode and whether or not it has a `requestKeys` at
   * all.
   *
   * A game never lists the key itself: one that did would show it twice, which
   * `pencil-mode-key.test.ts` refuses.
   */
  requestKeys(): KeyLabel[] {
    const keys = this.gameKeys();
    if (!this.takesNotes()) return keys;
    return [...keys, pencilModeKey];
  }

  /**
   * Does this game take notes? Read off what the game **is**, never declared:
   * a `pencil` array on its state, or the collection's `pencilMode` flag on its
   * `Ui`.
   *
   * Both arms are needed and neither is redundant. The `pencil` array is the
   * spelling every note-taking *board* uses and is what `hasPencilMarks` reads;
   * but Loopy and Slant take notes without one (their marks are edge and line
   * states), and they are known by the mode flag instead. A union is the right
   * answer here rather than a narrowing — every game either arm catches does
   * want the key, so the superset is exact (docs/method.md § "A scan that keys on a
   * name", on keying the shape and accepting the superset).
   */
  private takesNotes(): boolean {
    // Before a game is loaded there is no board to read, and the keypad is
    // requested then (the app asks as it builds the panel). No board, no notes.
    return takesNotes(this.state, this.ui, this.game);
  }

  getParams(): string {
    return this.chosen.encoded();
  }

  setParams(params: string): string | null {
    const err = this.chosen.set(params);
    if (err === null) this.emitParamsChange();
    return err;
  }

  describeParams(params: string): string {
    return this.chosen.describe(params);
  }

  getPresets(): PresetMenuEntry[] {
    return this.chosen.presets();
  }

  getCustomParamsConfig(): ConfigDescription {
    return this.chosen.customConfig();
  }

  getCustomParams(): ConfigValues {
    return this.chosen.customValues(this.boardParams);
  }

  setCustomParams(values: ConfigValues): string | null {
    if (this.game.paramConfig.length === 0) return null;
    const err = this.chosen.setCustom(values);
    if (err === null) this.emitParamsChange();
    return err;
  }

  encodeCustomParams(values: ConfigValues): CustomParamsEncoding {
    return this.chosen.encodeCustom(values);
  }

  // --- preferences -------------------------------------------------

  getPreferencesConfig(): ConfigDescription {
    return this.prefs.config();
  }

  getPreferences(): ConfigValues {
    return this.history.length === 0 ? {} : this.prefs.read(this.ui);
  }

  setPreferences(values: ConfigValues): void {
    // Merge into the retained set, then apply onto the live ui and repaint —
    // a preference like "highlight crossed edges" or "vertex style" changes
    // what `redraw` paints.
    if (this.prefs.merge(values)) this.showReadouts();
    this.showPreferences();
  }

  /** Take `values` as every preference the player has set: one not in it goes
   * back to its default, as after the app's stored preferences are cleared. */
  replacePreferences(values: ConfigValues): void {
    const fresh = this.history.length > 0 ? this.game.newUi(this.history[0]) : null;
    this.prefs.replace(values, fresh);
    this.showReadouts();
    this.showPreferences();
  }

  /** Say the timer and the move target as the preferences now have them. */
  private showReadouts(): void {
    this.syncTimer();
    if (this.history.length > 0 && hasTarget(this.game)) this.emitStatusBar();
  }

  /** Put the retained preferences on the board in play, if there is one. */
  private showPreferences(): void {
    if (this.history.length > 0) {
      this.applyPrefs();
      // A hint plan is built from the board *and* the preferences (how a hint
      // pencils in, whether a placement's cull is taught), so a plan stored
      // under the old values would go on teaching them after the player
      // changed them. The next Hint builds afresh.
      if (this.hints.hasPlan) {
        this.hints.clearPlan();
        this.emitStatusBar();
      }
      // A preference can change anything the game paints, yet it moves
      // none of the keys a game's redraw early-out watches (positions,
      // background, cursor) — so a plain repaint would be skipped by
      // that cache. Drop the drawstate first, exactly as for a
      // palette/font change, so the next redraw repaints from scratch.
      this.canvasCleared();
      this.requestRedraw();
    }
  }

  /** Write the retained preference values onto the current ui. */
  private applyPrefs(): void {
    this.input.dropPress();
    this.prefs.applyTo(this.ui);
  }

  /** The game's palette on the collection's board (`resolvePalette`). */
  getColorPalette(): Color[] {
    return resolvePalette(this.game);
  }

  /**
   * The **authored dark-mode value** of every palette index whose token states
   * one, as sRGB in the same unit the token table is written in.
   *
   * A token carries its dark value as a property of the array (see
   * `color-token.ts`), which cannot survive transfer to the frontend —
   * structured clone keeps an array's indices and drops its other own
   * properties. So it is read off here, engine-side, and sent as plain
   * per-index data.
   *
   * An index that is **absent** has no authored dark value and is adapted by
   * `utils/color.ts`'s calculation, which lets a scheme be authored token by
   * token.
   */
  darkPalette(): Record<number, Color> {
    const out: Record<number, Color> = {};
    resolvePalette(this.game).forEach((color, i) => {
      const dark = color && darkValue(color);
      if (dark) out[i] = [...dark] as Color;
    });
    return out;
  }

  private get preferredTileSize(): number {
    return this.game.preferredTileSize;
  }

  preferredSize(): Size {
    return this.game.computeSize(this.boardParams, this.preferredTileSize);
  }

  size(maxSize: Size): Size {
    const base = this.game.computeSize(this.boardParams, this.preferredTileSize);
    if (base.w <= 0 || base.h <= 0) return base;
    const tile = largestTile(this.game, this.boardParams, maxSize);
    if (tile !== this.currentTileSize) {
      this.currentTileSize = tile;
      // `drawState` is null only before the first board exists.
      if (this.drawState !== null) {
        this.drawState = this.freshDrawState(this.history[0]);
      }
    }
    return this.game.computeSize(this.boardParams, tile);
  }

  canvasCleared(): void {
    if (this.history.length === 0) return;
    this.drawState = this.freshDrawState(this.history[0]);
  }

  formatAsText(): string | null {
    if (!this.game.textFormat) return null;
    return this.game.textFormat(this.state);
  }

  // --- save / load -------------------------------------------------

  saveGame(): Uint8Array<ArrayBuffer> {
    return writeSave(this.game, {
      params: this.boardParams,
      desc: this.desc,
      startDesc: this.startDesc,
      moveLog: this.moveLog,
      joined: this.joined,
      position: this.position,
      from: this.from,
      pos: this.pos,
      record: this.runRecord,
      ui: this.ui,
    });
  }

  loadGame(data: Uint8Array): string | null {
    return this.load(data, null, []);
  }

  /** Play the log of `env` from `dealt`, the board it begins on, to the
   * position saved at. Why it cannot be, or `null`. */
  private replay(
    env: SaveEnvelope,
    restarts: ReadonlyMap<number, RunRecord>,
    serials: readonly number[],
    dealt: State,
    begin: Begin<State>,
  ): string | null {
    try {
      begin(env.privDesc ?? env.desc, dealt, env.from ?? null);
      let run = 0;
      env.moves.forEach((raw, at) => {
        // A save is untrusted input: its moves are `unknown`, *cast* and not
        // parsed, so one written by a different build reaches `executeMove`
        // looking well-typed and can come back with no state at all, which
        // `commitMove` refuses.
        const far = restarts.get(at);
        if (far === undefined) this.applyMove(raw as Move);
        else this.restart(new Restart(far, serials[++run] ?? ++this.boards));
      });
      this.pos = Math.min(env.pos, this.history.length - 1);
      // A log may play and still lead elsewhere, where a rule has changed: the
      // player is owed the board they left.
      if (env.position !== undefined && !this.standsAt(env.position))
        return "its moves lead to another position";
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  }

  /** Whether the board in play stands at `position`, as this build would write
   * it: an older one may have held a layer that is gone. */
  private standsAt(position: Played): boolean {
    const { read, write, counts = [] } = this.game.played;
    const dealt = this.dealtAs(this.desc);
    const uncounted = (at: Played): Played =>
      Object.fromEntries(Object.entries(at).filter(([name]) => !counts.includes(name)));
    return sameValue(
      uncounted(this.position),
      uncounted(write(dealt, read(dealt, position))),
    );
  }

  /** Open `env` at the position it holds, its log dropped. Whether it holds
   * one this build reads. */
  private openAsLeft({ desc, position }: SaveEnvelope, begin: Begin<State>): boolean {
    if (position === undefined) return false;
    try {
      begin(desc, this.game.newState(this.chosen.params, desc), position);
      return true;
    } catch (e) {
      console.warn(`${this.game.id}: a saved position does not read:`, e);
      return false;
    }
  }

  /** Open the save `data` in place of the board in play, its runs numbered
   * `serials` and each run past those a new number. `kept` is the boards then
   * kept before and after it, or `null` for a board the player opened: the
   * board left joins those before, and none is after. */
  private load(
    data: Uint8Array,
    kept: { before: readonly BoardLeft[]; after: readonly BoardLeft[] } | null,
    serials: readonly number[],
  ): string | null {
    const opened = readSave(this.game, data);
    if (!opened.ok) return opened.error;
    const { env, params, start, restarts } = opened.save;
    const left = this.boardLeft();
    // A save pins the tier its board was labeled at, which a build that
    // mislabeled the board got wrong; `withBoardTier` checks it.
    this.chosen.params = this.withBoardTier(env.params, params, env.desc);
    const prior = this.before;
    const serial = serials[0] ?? this.boards + 1;
    const begin: Begin<State> = (desc, dealt, from) =>
      this.startFrom(this.chosen.params, desc, dealt, left, undefined, {
        serial,
        prior,
        from,
      });
    this.replaying = true;
    const unplayed =
      start === null
        ? "the board its moves begin at cannot be read"
        : this.replay(
            env,
            restarts,
            serials,
            this.stateZero(params, start.desc, start.dealt),
            begin,
          );
    const undoLost = unplayed !== null && this.openAsLeft(env, begin);
    this.replaying = false;
    if (unplayed !== null) {
      const refusal = `Could not restore this saved game: ${unplayed}`;
      if (!undoLost) {
        // Rewind to the saved game's opening position, a real, drawable board
        // with the right params and desc, and report. Anything that leaves a
        // half-replayed history strands the player on a board that throws on
        // every repaint, which is the bug this replaced.
        const desc = start?.desc ?? env.desc;
        begin(desc, this.game.newState(this.chosen.params, desc), null);
        return refusal;
      }
      console.warn(`${this.game.id}: opened without its moves. ${refusal}`);
    }
    // A loaded game's last move was made in another sitting.
    this.lastGesture = null;
    // The replay made every step as a player's, which drops the boards after.
    if (kept !== null) ({ before: this.before, after: this.after } = kept);
    const joined = new Set(env.joined);
    this.joined = this.moveLog.map((_, at) => joined.has(at));
    this.cheated = env.cheated;
    this.timerElapsed = env.timerElapsed;
    this.helped = env.hinted === true;
    // Restore Ui state the move log cannot reconstruct (Mines' death counter /
    // completion flag), after the replay above — replay goes through
    // `executeMove`, never `interpretMove`, so a death removed from the log by
    // an undo would otherwise be lost. See {@link Game.uiCodec}.
    if (env.ui !== undefined) this.game.uiCodec?.decode(this.ui, env.ui, this.state);
    // Replay armed animations for each step; a restored game should
    // appear settled, not mid-animation.
    this.clearAnimation();
    this.emitIdChange();
    this.emitParamsChange();
    this.afterTransition();
    if (undoLost) this.emit({ type: "undo-lost" });
    return null;
  }

  // --- timer -------------------------------------------------------

  /**
   * Whether the solve timer is counting. One rule for every game: it runs
   * while the player is solving — shown, from their first move, until the
   * board is decided — and not while the page is hidden. Being decided is a
   * fact about the board on display, so a solve, a loss or a board the game
   * says holds the timer (a Mines death) pauses it only while the board stays
   * that way. A solved board the player breaks or undoes out of runs the clock
   * again (owner, 2026-10-01: a peek at the solution, then solving it oneself,
   * is a use of Hintful the clock should follow).
   */
  private timerRunning(): boolean {
    return (
      this.prefs.showTimer &&
      !this.timerPaused &&
      this.runBegun() &&
      this.currentStatus() === "ongoing" &&
      !(this.game.deal.timerHolds?.(this.state) ?? false)
    );
  }

  /** Whether anything is played in the run the cursor is in: a move, or what
   * the board was opened with. */
  private runBegun(): boolean {
    const { first, last } = this.run;
    return last > first || (first === 0 && this.from !== null);
  }

  setTimerPaused(paused: boolean): void {
    this.timerPaused = paused;
    this.syncTimer();
  }

  /** The frontend's tick must run while either the solve timer is counting
   * or an animation/flash is in progress (the worker adapter drives a rAF
   * loop that calls `timer()` while this is true). */
  private syncTimer(): void {
    const want = this.timerRunning() || this.animating;
    if (want !== this.timerWanted) {
      this.timerWanted = want;
      this.notifyTimer?.(want);
    }
    this.emitTimer();
  }

  private emitTimer(): void {
    this.emitMoves();
    if (this.replaying) return;
    const timer: TimerReadout | null = this.prefs.showTimer
      ? {
          seconds: Math.floor(this.timerElapsed),
          assisted: this.helped || this.cheated,
        }
      : null;
    const key = timer === null ? "" : `${timer.seconds}:${timer.assisted}`;
    if (key === this.lastTimerKey) return;
    this.lastTimerKey = key;
    this.emit({ type: "timer-change", timer });
  }

  targetDue(): boolean {
    return (
      this.target === "due" &&
      this.prefs.showTarget &&
      this.history.length > 0 &&
      hasTarget(this.game)
    );
  }

  findTarget(): void {
    if (!this.targetDue()) return;
    this.finding ??= findingTarget(this.game, {
      state: this.aimFrom === 0 ? this.dealt : this.history[this.aimFrom],
      made: this.aimFrom === 0 ? 0 : this.madeAt(this.aimFrom),
      aux: this.aux,
    });
    const until = performance.now() + FINDING_MS;
    do {
      const { done, value } = this.finding.next();
      if (!done) continue;
      this.finding = null;
      this.target = value;
      this.sayTarget();
      return;
    } while (performance.now() < until);
  }

  /** Forget the target, to be worked out from step `from` of the board in
   * play. */
  private aimAgain(from: number): void {
    this.target = "due";
    this.finding = null;
    this.aimFrom = from;
  }

  /** The moves made on the board in play up to step `at`, a restart's before it
   * left out. */
  private madeAt(at: number): number {
    const restart = this.moveLog
      .slice(0, at)
      .findLastIndex((m) => m instanceof Restart);
    return at - (restart + 1);
  }

  /** The target the player is shown: none while they have it switched off, and
   * none on a board Solve has finished, whose count is not theirs. */
  private shownTarget(): MoveTarget | null {
    if (!this.prefs.showTarget || this.cheated || this.target === "due") return null;
    return this.target;
  }

  private sayTarget(): void {
    this.emitStatusBar();
    this.emitMoves();
  }

  private emitMoves(): void {
    if (this.replaying) return;
    const { moveTarget } = this.game;
    const target = this.shownTarget();
    const moves: MovesReadout | null =
      target === null
        ? null
        : {
            count: moveTarget?.count(this.state) ?? this.madeAt(this.pos),
            target,
            called: moveTarget?.called ?? MOVES,
            assisted: this.helped,
          };
    if (sameValue(moves, this.lastMoves)) return;
    this.lastMoves = moves;
    this.emit({ type: "moves-change", moves });
  }

  timer(tplus: number, shown = tplus): void {
    if (this.timerRunning()) {
      this.timerElapsed += tplus;
      this.emitTimer();
    }
    if (this.animating) {
      const wasMoving = !this.moveAtRest;
      this.animation.advance(shown);
      // The move has landed, whatever flash is still to play.
      if (this.moveAtRest) {
        this.hints.settle();
        if (wasMoving) this.emitStatusBar();
      }
      if (this.animating) {
        this.requestRedraw();
      } else {
        // Both animation and flash done: paint once clean.
        this.clearAnimation();
        this.requestRedraw();
        this.syncTimer();
      }
    }
  }

  // --- drawing -----------------------------------------------------

  redraw(dr: GameDrawing): void {
    if (this.drawState === null) return; // no board yet
    dr.startDraw();
    // The ground. A fresh drawstate means the canvas was cleared (to opaque
    // black), the palette replaced or the tile size changed, so the game is
    // about to repaint everything and color 0 belongs under all of it. No game
    // has a reason to leave a pixel of its canvas bare; one whose ground is
    // another color paints it over this in its first-frame branch.
    if (this.groundPending) {
      this.groundPending = false;
      const { w, h } = this.drawnSize();
      dr.drawRect({ x: 0, y: 0, w, h }, 0);
      dr.drawUpdate({ x: 0, y: 0, w, h });
    }
    const anim = this.animation.frame();
    this.game.redraw(dr, this.drawState, {
      state: this.state,
      prev: anim.prev,
      dir: anim.dir,
      ui: this.ui,
      animTime: anim.time,
      flash: anim.flash,
      hint: this.hints.drawnStep ?? undefined,
      mistakes: this.hints.mistakes ?? undefined,
      deadEnd: this.hints.deadEnd ?? undefined,
    });
    anim.wave?.endFrame();
    dr.endDraw();
  }

  forceRedraw(dr: GameDrawing): void {
    this.canvasCleared();
    this.redraw(dr);
  }

  drawApart(dr: GameDrawing, hidden: "cursor" | number | null): void {
    this.drawFrameApart(dr, hidden, { prev: null, dir: 1, time: 0 });
  }

  /** {@link drawApart}, at `at` in the move: the whole board, or, on a `ds`
   * it was drawn on before, what that has to draw again. */
  private drawFrameApart(
    dr: GameDrawing,
    hidden: "cursor" | number | null,
    at: Pick<AnimationFrame<State>, "prev" | "dir" | "time">,
    // A draw state of its own, and no win flash: the screen's frames move both
    // on, so a frame drawn elsewhere would be one the screen never shows.
    ds = this.game.newDrawState(this.state, this.currentTileSize),
  ): void {
    if (this.drawState === null) return; // no board yet
    const step = this.hints.drawnStep;
    const hint =
      typeof hidden === "number" && step?.words
        ? { ...step, words: step.words.withoutMarksOf(hidden) }
        : step;
    const ui = this.input.uiTheKeysActIn();
    const cursor = hidden === "cursor" ? cursorOf(ui) : null;
    if (cursor) cursor.visible = false;
    const { w, h } = this.drawnSize();
    dr.startDraw();
    dr.drawRect({ x: 0, y: 0, w, h }, 0);
    this.game.redraw(dr, ds, {
      state: this.state,
      prev: at.prev,
      dir: at.dir,
      ui,
      animTime: at.time,
      flash: NO_FLASH,
      hint: hint ?? undefined,
      mistakes: this.hints.mistakes ?? undefined,
      deadEnd: this.hints.deadEnd ?? undefined,
    });
    dr.endDraw();
  }

  /** See {@link NotifyStatusBarChange.movedMarks}. Read off what the game
   * draws, so no game says which of its marks ride: a reference's marks are
   * still where the same calls draw them at two points of the move. */
  private findMovedMarks(): number[] {
    const refs = this.hints.looking ? [] : (this.hints.narratedStep?.words?.refs ?? []);
    if (this.moveAtRest || this.drawState === null || refs.length === 0) return [];
    const all = [...refs.keys()];
    // A board can take 12,000 calls (Mosaic's), so it is drawn whole once, on
    // a draw state both points share: the second draws again only what the
    // move changed between them. Each reference is then left out and put back
    // on it, which draws again only what its marks change.
    const ds = this.game.newDrawState(this.state, this.currentTileSize);
    const marksAt = (part: number): string[] => {
      const at = this.animation.frameAt(part);
      const drawn = (hidden: number | null, keeping = true) => {
        const log = new CallLog();
        log.keeping = keeping;
        this.drawFrameApart(log, hidden, at, ds);
        return log;
      };
      drawn(null, false);
      return all.map((i) => {
        const without = drawn(i);
        const back = drawn(null);
        return back
          .notIn(without)
          .map((c) => back.calls[c])
          .join();
      });
    };
    const early = marksAt(1 / 3);
    const late = marksAt(2 / 3);
    return all.filter((i) => early[i] === "" || early[i] !== late[i]);
  }

  /** The calls the board is drawn by `at` in the move, and where in them are
   * the ones that draw each of `refs`' marks. */
  private marksDrawn(
    refs: readonly number[],
    at: Pick<AnimationFrame<State>, "prev" | "dir" | "time">,
  ): { calls: readonly string[]; marks: number[][] } {
    // The ring ink is the palette's second-last (`resolvePalette`).
    const ringInk = resolvePalette(this.game).length - 2;
    const drawn = (hidden: number | null) => {
      const log = new CallLog(ringInk);
      this.drawFrameApart(log, hidden, at);
      return log;
    };
    const shown = drawn(null);
    return { calls: shown.calls, marks: refs.map((i) => shown.notIn(drawn(i))) };
  }

  movedMarks(): readonly number[] {
    return this.saidMoved;
  }

  markCalls(refs: readonly number[]): ReadonlyMap<string, readonly (number | null)[]> {
    const { calls, marks } = this.marksDrawn(refs, this.animation.frame());
    const owner = new Map<number, number>();
    marks.forEach((own, k) => {
      for (const c of own) owner.set(c, refs[k]);
    });
    const owners = new Map<string, (number | null)[]>();
    for (const c of owner.keys()) owners.set(calls[c], []);
    calls.forEach((call, c) => {
      owners.get(call)?.push(owner.get(c) ?? null);
    });
    return owners;
  }

  drawnSize(): Size {
    return this.game.computeSize(this.boardParams, this.currentTileSize);
  }

  drawnReferences(): number {
    return this.hints.drawnStep?.words?.refs.length ?? 0;
  }

  keysActIn(): Rect | "cursor" | null {
    const { game, state, drawState: ds, currentTileSize: ts } = this;
    if (ds === null) return null;
    const ui = this.input.uiTheKeysActIn();
    const about = ({ x, y }: Point): Rect => ({
      x: x - ts / 2,
      y: y - ts / 2,
      w: ts,
      h: ts,
    });
    if (game.input?.keysActAt) {
      const at = game.input.keysActAt(state, ui, ds);
      return at && about(at);
    }
    if (cursorOf(ui)?.visible !== true) return null;
    // Before what it draws, which may also light its row's and column's clues.
    const geometry = game.targetVerbs?.geometry;
    const target = geometry?.cursorTarget(state, ui) ?? null;
    return geometry && target !== null
      ? about(geometry.pointAt(state, ds, target, ui))
      : "cursor";
  }

  delete(): void {
    // GC handles the rest; nothing to free.
    this.notify = undefined;
    this.notifyTimer = undefined;
  }

  // --- notifications ----------------------------------------------

  private emit(message: ChangeNotification): void {
    if (!this.replaying) this.notify?.(message);
  }

  private emitIdChange(): void {
    this.announcedId = this.boardId;
    this.emit({
      type: "game-id-change",
      // One id for every job. The params are FULL, so the tier travels with
      // the board; an id without it (upstream's game IDs omit difficulty) is
      // graded on the way in (`withBoardTier`). No seed is emitted: a seed
      // names a board only through the generator, which this project changes.
      currentGameId: this.announcedId,
    });
  }

  private emitParamsChange(): void {
    this.emit({
      type: "params-change",
      params: this.chosen.encoded(),
    });
  }

  /** The player is told of runs: the moves are counted from the run's fresh
   * board, and the runs either side are named by how they were begun. */
  private emitStateChange(): void {
    const { first, last } = this.run;
    const begun = this.moveLog[first - 1];
    const other = (restart: boolean, board: boolean): OtherRun | null =>
      restart ? "restart" : board ? "board" : null;
    this.emit({
      type: "game-state-change",
      status: this.currentStatus(),
      currentMove: this.pos - first,
      totalMoves: last - first,
      begun: this.runBegun(),
      canUndo: this.pos > 0 || this.before.length > 0,
      canRedo: this.pos < this.history.length - 1 || this.after.length > 0,
      board: begun instanceof Restart ? begun.serial : this.serial,
      boardBefore: other(first > 0, this.before.length > 0),
      boardAfter: other(last < this.moveLog.length, this.after.length > 0),
      hasPencilMarks: this.hasPencilMarks(),
      // Read off the flag {@link takesNotes} keys the Marks key on, so the key
      // and its state cannot disagree about which games have the mode.
      pencilMode: (this.ui as { pencilMode?: unknown } | null)?.pencilMode === true,
      ...(this.game.reference
        ? { referenceWatch: this.game.reference.watches(this.ui) }
        : {}),
      ...(this.game.input?.keyStatus
        ? { keyStatus: this.game.input.keyStatus(this.state, this.ui) }
        : {}),
    });
  }

  /**
   * Does any cell carry a pencil mark? Read **generically, off the state's
   * `pencil` field**, the one spelling every note-taking game uses, rather than
   * having each game re-answer a question none could answer differently.
   * `mark-all.test.ts` holds every game with `markAll` to exposing a readable
   * `pencil`, so this cannot quietly answer `false` for a game that drifted.
   *
   * The predicate is "any marks at all", not "the next press will narrow rather
   * than fill". Those differ only on a board where the player has marked some
   * cells by hand and left others bare; after one press they agree, and the
   * finer question needs each game's own idea of an empty cell.
   */
  private hasPencilMarks(): boolean {
    if (!this.game.markAll) return false;
    const pencil = (this.state as { pencil?: ArrayLike<number> }).pencil;
    if (!pencil) return false;
    for (let i = 0; i < pencil.length; i++) {
      if (pencil[i] !== 0) return true;
    }
    return false;
  }

  /** The game's words, and the moves where it does not count them itself. */
  private statusWords(): string {
    const target = this.shownTarget();
    const own = this.game.statusbarText?.(this.state, this.ui, target) ?? "";
    if (this.game.moveTarget !== undefined || target === null) return own;
    const moves = movesSaid(this.madeAt(this.pos), target);
    return own === "" ? moves : `${own}   ${moves}`;
  }

  private emitStatusBar(): void {
    // The notification carries both the status-bar text and the hint banner.
    // A game may want the banner without a status bar (Range), so a
    // hint-capable game always emits, letting its explanation appear and
    // clear; only a game with neither is skipped.
    if (!this.game.statusbarText && !hasHint(this.game)) return;
    // The completion words are the engine's, read off the two facts it holds
    // (the board's status and whether the solver was used), so they are the
    // same words in every game.
    const text = completionStatus(
      this.statusOf(this.state) === "solved",
      this.cheated,
      this.statusWords(),
    );
    const looking = this.hints.looking;
    const narrated = this.hints.narratedStep;
    const words = looking ? undefined : narrated?.words;
    const check = this.hints.narratedCheck;
    this.saidMoved = this.findMovedMarks();
    this.emit({
      type: "status-bar-change",
      statusBarText: text,
      activeHintExplanation: looking ? LOOK_HERE : narrated?.explanation,
      ...(check === null ? {} : { activeCheck: check }),
      activeHintSpans: words && {
        light: words.spansIn("light"),
        dark: words.spansIn("dark"),
      },
      activeHintMarks: words && [...this.hints.referenceNames()],
      hintShown: this.hints.shown(),
      movedMarks: this.saidMoved,
      hintJourney: this.hints.journey(),
    });
  }
}
