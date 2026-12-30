import { computed, type Signal, signal } from "@lit-labs/signals";
import * as Sentry from "@sentry/browser";
import { proxy, type Remote, releaseProxy, transfer } from "comlink";
import { assertNever } from "../../engine/contract/assert-never.ts";
import type { Scheme } from "../../engine/contract/color-word.ts";
import { ALREADY_SOLVED, WAY_FORWARD } from "../../engine/contract/hint-refusal.ts";
import type { Played } from "../../engine/contract/played.ts";
import type {
  ChangeNotification,
  CheckVerdict,
  Color,
  ConfigDescription,
  ConfigValues,
  CustomParamsEncoding,
  DealtBoard,
  FontInfo,
  GameStatus,
  HintSpan,
  KeyLabel,
  KeyStatus,
  MovesReadout,
  NotifyGameStateChange,
  OtherRun,
  PaletteScheme,
  Point,
  PresetMenuEntry,
  PuzzleStaticAttributes,
  Rect,
  ReferenceModel,
  Size,
  TimerReadout,
} from "../../engine/contract/types.ts";
import { keptBoards } from "../../store/kept-boards.ts";
import { nextAnimationFrame } from "../../utils/timing.ts";
import type {
  BoardSurface,
  HintReferenceMarks,
  PuzzleEngineSurface,
} from "../worker/engine-surface.ts";
import type { RemoteWorkerPuzzle } from "../worker/worker.ts";
import { nameOf, rulesetOf } from "./catalog.ts";
import { Checkpoints } from "./checkpoints.ts";
import { DealAhead } from "./deal-ahead.ts";
import { DealWait } from "./deal-wait.ts";
import { HintPresentation } from "./hint-presentation.ts";
import {
  type PuzzleWorker,
  spawnPuzzleWorker,
  unlessWorkerFailsToStart,
} from "./spawn-worker.ts";
import { sameTimer } from "./timer.ts";

/**
 * Uniform dwell per auto-hint step (ms). Every game's auto-play paces at
 * this rate. The engine stretches each animated hint move to the *same*
 * duration (`HINT_ANIM_S` in `midend-animation.ts` — keep the two equal), so an
 * animated step is continuous motion with no frozen gap before the next;
 * a non-animated game has no animation to stretch and is paced purely by
 * this dwell. One place tunes the feel of auto-hint across the collection.
 */
const AUTO_HINT_STEP_MS = 1000;

/**
 * How long a Hint press may go unanswered before the app says it is thinking
 * (`Puzzle.hintPending`). Short enough that a slow search is labeled for
 * nearly all of its length, long enough that an ordinary hint never flickers.
 */
export const HINT_PENDING_MS = 300;

/** The banner's wording for a pending hint; the Hint control says it too. */
export const HINT_PENDING_MESSAGE = "Thinking…";

/** What a Hint press does next: show where to look for a step, show it whole,
 * or play it. */
export type HintBeat = "show" | "explain" | "apply";

/** What Undo says when it was a run it brought back, not a move: the board a
 * new one replaced, or the moves a Start over put away. */
export const BROUGHT_BACK: Record<OtherRun, string> = {
  board: "The board you left is back. Redo returns to the other one.",
  restart: "Your moves from before you started over are back. Redo starts over again.",
};

function update<T>(signal: Signal.State<T>, newValue: T): void {
  if (signal.get() !== newValue) signal.set(newValue);
}

/** What the player is told where a save opens at its position alone, until the
 * board next changes. */
export const UNDO_LOST =
  "Your board is as you left it. The moves before this can't be undone.";

/**
 * How a New game ended: with a board, with the sentence to show where the
 * generator found none, or stopped while it was still looking. The board on
 * screen is the one that was there in both of the last two.
 */
export type DealOutcome = "dealt" | "stopped" | { refusal: string };

const sameBytes = (a: Uint8Array | null, b: Uint8Array): boolean =>
  a !== null && a.length === b.length && a.every((byte, i) => byte === b[i]);

/**
 * Public API to the puzzle engine running in a worker.
 *
 * Exposes reactive properties for puzzle state, and async methods that proxy
 * (over Comlink) to the worker-side `PuzzleEngineSurface`.
 */
export class Puzzle {
  /** `dealsAhead: false` is for a puzzle that deals one board: it neither
   * takes a board kept for the player's next New game nor has one dealt. */
  public static async create(
    puzzleId: string,
    { dealsAhead = true } = {},
  ): Promise<Puzzle> {
    // The page's own puzzle deals ahead; one made beside it does not name the
    // page's reports.
    if (import.meta.env.VITE_SENTRY_DSN && dealsAhead) {
      Sentry.setTag("puzzleId", puzzleId);
    }
    const worker = spawnPuzzleWorker(`puzzle-worker-${puzzleId}`);
    const workerPuzzle = await unlessWorkerFailsToStart(
      worker.worker,
      worker.factory.create(puzzleId),
    );

    const staticProps = await workerPuzzle.getStaticProperties();
    const puzzle = new Puzzle(
      puzzleId,
      worker,
      workerPuzzle,
      staticProps,
      dealsAhead ? new DealAhead(puzzleId, keptBoards) : null,
    );
    await puzzle.initialize();
    return puzzle;
  }

  // Private constructor; use Puzzle.create(puzzleId) to instantiate a Puzzle.
  private constructor(
    public readonly puzzleId: string,
    private readonly worker: Pick<PuzzleWorker, "terminate">,
    remote: RemoteWorkerPuzzle,
    {
      canHint,
      canCheck,
      referenceTitle,
      canMarkAll,
      ignoresSecondaryButton,
      wantsStatusbar,
      paletteScheme,
    }: PuzzleStaticAttributes,
    /** `null` deals nothing ahead: every New game runs the generator. */
    private readonly dealAhead: DealAhead | null = null,
  ) {
    // The catalog is the only place a display name lives.
    this.displayName = nameOf(puzzleId);
    this.canHint = canHint;
    this.canCheck = canCheck;
    this.referenceTitle = referenceTitle;
    this.canMarkAll = canMarkAll;
    this.ignoresSecondaryButton = ignoresSecondaryButton;
    this.wantsStatusbar = wantsStatusbar;
    this.paletteScheme = paletteScheme;
    this.workerPuzzle = remote;
    this.boardRemote = remote;
  }

  /** The worker's puzzle, less the methods that read the board in play: those
   * are reached through {@link board}, which waits for there to be one. */
  private readonly workerPuzzle: Remote<Omit<PuzzleEngineSurface, keyof BoardSurface>>;
  private readonly boardRemote: Remote<BoardSurface>;
  private firstBoardDealt: () => void = () => {};
  private readonly firstBoard = new Promise<void>((resolve) => {
    this.firstBoardDealt = resolve;
  });

  /**
   * The methods that read the board in play, once there is a board.
   *
   * A deal is run off the worker that serves the board (`DealAhead`), so that
   * worker is free to answer through the first deal of a page load, when it
   * has no board to answer about. A command sent then waits here, and is
   * answered about the board that arrives.
   */
  private async board(): Promise<Remote<BoardSurface>> {
    await this.firstBoard;
    return this.boardRemote;
  }

  /** Whether the first board has arrived. Until it has, the chrome offers no
   * command that acts on one. */
  public get hasBoard(): boolean {
    return this._currentGameId.get() !== null;
  }

  private async initialize(): Promise<void> {
    await this.workerPuzzle.setCallbacks(
      proxy(this.notifyChange),
      proxy(this.notifyTimerState),
    );
  }

  public async delete(): Promise<void> {
    this.stopAutoHint();
    this.dealAhead?.stop();
    this.pendingDeal.abandon();
    // A worker with no canvas has nothing to give back, and may be in a deal
    // or a search that would keep this waiting until it ends.
    if (this.hasCanvas) {
      await this.detachCanvas();
      await this.workerPuzzle.delete();
    }
    this.workerPuzzle[releaseProxy]();
    this.worker.terminate();
  }

  private _size = "<unknown>";

  private captureSentryContext() {
    if (import.meta.env.VITE_SENTRY_DSN) {
      Sentry.setContext("Puzzle", {
        "Puzzle ID": this.puzzleId,
        Params: this.params,
        "Game ID": this.currentGameId,
        "Current Move": this.currentMove,
        "Total Moves": this.totalMoves,
        Size: this._size,
      });
    }
  }

  private notifyChange = async (message: ChangeNotification) => {
    // Callback from the worker's midend: mirror the notification into signals.
    switch (message.type) {
      case "game-id-change": {
        update(this._currentGameId, message.currentGameId);
        this.firstBoardDealt();
        // A new board may be the kept one, played.
        this.prepareNextDeal();
        break;
      }
      case "undo-lost":
        // The checkpoints were of moves that are gone.
        this._checkpoints.clear();
        this.setHelpMessage(UNDO_LOST);
        break;
      case "game-state-change":
        this.heardState(message);
        break;
      case "params-change":
        update(this._params, message.params);
        this.prepareNextDeal();
        break;
      case "status-bar-change":
        this.heardStatusBar(message);
        break;
      case "timer-change":
        this.heardTimer(message.timer);
        break;
      case "moves-change":
        this._moves.set(message.moves);
        break;
      case "save-change":
        this.heardSave(message.save);
        break;
      default:
        assertNever(message, "Puzzle: notifyChange");
    }

    this.captureSentryContext();
  };

  private heardKeyStatus(status: readonly KeyStatus[]): void {
    const said = JSON.stringify(status);
    if (said === this.keyStatusSaid) return;
    this.keyStatusSaid = said;
    this._keyStatus.set(status);
  }

  private heardSave(save: Uint8Array<ArrayBuffer>): void {
    if (!sameBytes(this._latestSave.get(), save)) this._latestSave.set(save);
  }

  private inputQueue: Promise<void> = Promise.resolve();

  /** Keep input that reaches the midend strictly ordered. */
  protected enqueueInput<T>(fn: () => Promise<T>): Promise<T> {
    const result = this.inputQueue.then(fn);
    this.inputQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  // Static properties (no reactivity needed)
  public readonly displayName: string;
  public readonly canHint: boolean;
  public readonly canCheck: boolean;
  public readonly referenceTitle: string | null;
  public readonly canMarkAll: boolean;
  public readonly ignoresSecondaryButton: boolean;
  public readonly wantsStatusbar: boolean;
  public readonly paletteScheme: PaletteScheme;

  // Reactive properties
  private _status = signal<GameStatus>("ongoing");
  private _currentMove = signal<number>(0);
  private _totalMoves = signal<number>(0);
  private _begun = signal(false);
  private _canUndo = signal(false);
  private _canRedo = signal(false);
  private _boardBefore = signal<OtherRun | null>(null);
  private _boardAfter = signal<OtherRun | null>(null);
  /** Whether the board carries any pencil marks — what makes the Mark-all
   * control say `Fill` on a bare board and `Update` once there is something to
   * narrow. Always false for a game without the press. */
  private _hasPencilMarks = signal(false);
  /** Whether the game's pencil mode is on, which the Marks key shows. */
  private _pencilMode = signal(false);
  private _latestSave = signal<Uint8Array<ArrayBuffer> | null>(null);
  /** The part of the `Ui` the reference aid's model reads
   * (`ReferenceAid.watches`); empty for a game without one. */
  private _referenceWatch = signal<string>("");
  /** What the board has shown of each key's value (`Game.keyStatus`); empty
   * for a game without the hook. Compared by value, through
   * {@link keyStatusSaid}: the engine sends a fresh list with every move. */
  private _keyStatus = signal<readonly KeyStatus[]>([]);
  private keyStatusSaid = "[]";
  /**
   * The board's resolved palette, as CSS colors — what the canvas is actually
   * painted with, after dark-mode authoring and the background's hue tint
   * (`components/view.ts` computes it and hands it to the drawing).
   *
   * A signal because the key panel reads it too: a `KeyLabel.swatch` names a
   * palette index, and a key painted from anywhere but *this* array would
   * disagree with the board the moment the color scheme flips.
   */
  private _palette = signal<readonly string[]>([]);
  private _params = signal<string>("");
  private _currentParams = computed<string | null>(
    () =>
      // The **full** params of the board on screen — difficulty included, which
      // is what every consumer wants: the type-menu label, the share dialog's
      // type description, and the keypad/view re-render keys.
      this.currentGameId?.split(":", 1).at(0) ?? null,
  );
  private _currentGameId = signal<string | null>(null);
  private _canFormatAsText = signal(false);
  private _statusbarText = signal<string>("");
  /** The solve timer, or `null` while the player has it switched off for this
   * game. */
  private _timer = signal<TimerReadout | null>(null);
  /** The moves made against the board's target, or `null` where it has none or
   * the player has it switched off. */
  private _moves = signal<MovesReadout | null>(null);
  private _generatingGame = signal<boolean>(false);
  private _autoHintActive = signal<boolean>(false);
  private _helpMessage = signal<string>("");
  private readonly hintPresentation = new HintPresentation(() => this.board());
  /** "Step 2 of 3" while one deduction plays out over several legs; empty for a
   * single-leg hint and when no hint is displayed. Formatted here rather than
   * in the chrome, so that whatever shows it cannot word it differently. */
  private _hintJourney = signal<string>("");
  private _hintShown = signal<number | null>(null);
  private _keysTaken = signal(0);
  /** Whether the hint's words are a check's verdict on the last move, and
   * which. */
  private _checkVerdict = signal<"followed" | "unforced" | null>(null);
  /** What a check says in words of the app's own, where the hint's are: a
   * refusal to save, or a note; until the board next changes. */
  private _checkMessage = signal<{ text: string; refusal: boolean } | null>(null);
  private _helpMessageTimeoutId?: ReturnType<typeof setTimeout>;
  /** A `processHover` round trip is outstanding. */
  private hoverInFlight = false;
  /** The hover to send once the outstanding one returns, or `null` for none.
   * Wrapped, because the position may itself be `null` (the pointer left). */
  private hoverPending: { at: Point | null } | null = null;
  /**
   * Stepper state for the Hint button: what the next press does. A press that
   * *shows* a step shows only where to look and moves this to `explain`, or,
   * for a step with nothing to narrow, straight to `apply`; the next press
   * (with nothing else done in between) explains it, and the one after
   * *applies* that one step via `executeHint` and comes back to `show`, so
   * repeated presses walk the plan one move per three presses, a manual,
   * self-paced version of Auto-Hint. Any intervening user action sends it back
   * to `show` via `disarmHintApply()`, so the next press shows the
   * now-relevant step rather than explaining or applying a stale one, except
   * a press that leaves on display the step the beat is about, as shown
   * (`hintShownAtBeat`): moving a cursor or putting a square in focus is
   * no reason to show the step again from where to look.
   *
   * A **signal**, because the chrome reads it: the hint control's label says
   * what the next press does, and a label that only changed on the *next*
   * unrelated re-render would be wrong for exactly the moment it matters.
   */
  private _hintBeat = signal<HintBeat>("show");

  /**
   * True while a Hint press is being answered by the worker. A further press
   * meanwhile is **dropped**, not queued: `hint()` does not go through
   * `enqueueInput`, so a queued press is another worker round-trip, and on a
   * Sixteen 5×5 endgame, where one hint costs ~3–4 s, a burst of presses left
   * the app looking frozen for minutes. Dropping is right in both beats: during a
   * *show* nothing is armed yet, and during an *apply* the step was disarmed
   * on the way in, so the press after the answer lands does what the player
   * would expect from a fresh press.
   */
  private _hintInFlight = false;

  /**
   * True once a Hint press has been in flight for `HINT_PENDING_MS` and is
   * still unanswered. The chrome reads it — the Hint control says "Thinking…"
   * and the banner says the same — so a slow hint reads as work in progress
   * rather than a dead button. A **signal** for the same reason
   * `_hintArmedToApply` is one: the label has to change at the moment it
   * matters, not on the next unrelated re-render.
   *
   * Delayed, so an ordinary hint (tens of milliseconds) never flickers; the
   * delay is short enough that a Sixteen endgame search (~3–4 s) is labeled
   * for nearly all of its length. Not cancellable, deliberately: the search
   * runs synchronously inside the worker, so interrupting it would need every
   * game's search to poll a flag, and the longest case is a few seconds once or
   * twice a game — making the wait legible is the whole fix.
   */
  private _hintPending = signal(false);

  /** What the next Hint press does: show where to look, explain the step on
   * display, or apply it. */
  public get hintBeat(): HintBeat {
    return this._hintBeat.get();
  }

  /** Whether a Hint press has been waiting on the worker long enough to say so. */
  public get hintPending(): boolean {
    return this._hintPending.get();
  }

  /** Called by every intervening user action so a subsequent Hint press shows
   * rather than applies. The stepper's own `executeHint` deliberately does not
   * route through here. */
  private disarmHintApply(): void {
    this._hintBeat.set("show");
    this.hintShownAtBeat = null;
    if (this.armedRefusal !== null && this._helpMessage.get() === this.armedRefusal) {
      this.setHelpMessage("");
    }
    this.armedRefusal = null;
  }

  /** What the midend had on display (`hintShown`) when the beat last moved on
   * from `show`; `null` in `show`, and for an armed refusal, which shows no
   * step. */
  private hintShownAtBeat: number | null = null;

  /** The banner of a refusal the stepper is armed to play the way forward of,
   * which stays up while it is armed and goes when it is disarmed. */
  private armedRefusal: string | null = null;

  private setHelpMessage(msg: string, temp = false): void {
    if (this._helpMessageTimeoutId !== undefined) {
      clearTimeout(this._helpMessageTimeoutId);
      this._helpMessageTimeoutId = undefined;
    }
    this._helpMessage.set(msg);
    if (temp && msg !== "") {
      this._helpMessageTimeoutId = setTimeout(() => {
        if (this._helpMessage.get() === msg) {
          this._helpMessage.set("");
        }
        this._helpMessageTimeoutId = undefined;
      }, 3000);
    }
  }

  public get autoHintActive(): boolean {
    return this._autoHintActive.get();
  }

  public get helpMessage(): string {
    return this._helpMessage.get();
  }

  public get hintJourney(): string {
    return this._hintJourney.get();
  }

  /** Which hint step shows, and whether whole or at where to look: another
   * number for another, and `null` with none. */
  public get hintShown(): number | null {
    return this._hintShown.get();
  }

  /** How many keys the game has taken, the on-screen keypad's included. */
  public get keysTaken(): number {
    return this._keysTaken.get();
  }

  /** Where the keys act on the whole board, at the size it is drawn. */
  public async keysBox(): Promise<Rect | null> {
    return (await this.board()).keysBox();
  }

  /** Where the marks of each reference of the hint shown are, as
   * {@link keysBox}. */
  public async hintBoxes(): Promise<Rect[]> {
    return (await this.board()).hintBoxes();
  }

  /** Whether the hint's words are a check's verdict on the last move. */
  public get checkVerdict(): "followed" | "unforced" | null {
    return this._checkVerdict.get();
  }

  /** What a check says in the app's own words, where the hint's are shown. */
  public get checkMessage(): { text: string; refusal: boolean } | null {
    return this._checkMessage.get();
  }

  /** Say what a check found where the hint's words go: a refusal to save in
   * the warning color, or a note. It stays until the board next changes. */
  public showCheckMessage(text: string, refusal: boolean): void {
    this._checkMessage.set({ text, refusal });
  }

  /** The hint's sentence in `scheme`, whose words for a color may differ, as
   * runs that each are one reference to a mark or literal words. Empty when
   * no hint is shown; one literal run for a step with no references. */
  public activeHintSpansIn(scheme: Scheme): readonly HintSpan[] {
    return this.hintPresentation.spansIn(scheme);
  }

  /** The displayed hint step's sentence, or "" with none: what tells the
   * reference panel that the step whose items it marks has changed. */
  public get activeHintExplanation(): string {
    return this.hintPresentation.explanation;
  }

  /** The reference of the hint's words whose marks are flashing, or `null`
   * between flashes. */
  public get hintFlashing(): number | null {
    return this.hintPresentation.flashing;
  }

  /** Each reference's marks on the canvas, measured once a step is drawn at
   * rest; `null` with no hint, or until they are. */
  public get hintMarks(): HintReferenceMarks | null {
    return this.hintPresentation.marks;
  }

  /** The references whose {@link hintMarks} a move is carrying off. They
   * keep their colors. */
  public get hintMovedMarks(): readonly number[] {
    return this.hintPresentation.movedMarks;
  }

  /** The color of each reference of the hint's words in `scheme`, that its
   * marks are repainted in and its pill is tinted with; `null` for a
   * reference that names no marks. */
  public hintReferenceColorsIn(scheme: Scheme): readonly (string | null)[] {
    return this.hintPresentation.referenceColorsIn(scheme);
  }

  /** Flash the marks of a reference of the hint's words, the rest of the
   * step's marks staying as they are. A flash already running is replaced. */
  public flashHintReference(index: number): void {
    this.hintPresentation.flash(index);
  }

  public get status(): GameStatus {
    return this._status.get();
  }

  public get isSolved(): boolean {
    return this.status === "solved" || this.status === "solved-with-help";
  }

  public get currentMove(): number {
    return this._currentMove.get();
  }

  public get totalMoves(): number {
    return this._totalMoves.get();
  }

  public get canUndo(): boolean {
    return this._canUndo.get();
  }

  public get hasPencilMarks(): boolean {
    return this._hasPencilMarks.get();
  }

  public get pencilMode(): boolean {
    return this._pencilMode.get();
  }

  /** The bytes {@link saveGame} would answer with, as of the last change the
   * worker told of, or `null` with no board. They change with the moves, the
   * `Ui` a save keeps and the solve timer's seconds. */
  public get latestSave(): Uint8Array<ArrayBuffer> | null {
    return this._latestSave.get();
  }

  public get referenceWatch(): string {
    return this._referenceWatch.get();
  }

  public get keyStatus(): readonly KeyStatus[] {
    return this._keyStatus.get();
  }

  public get canRedo(): boolean {
    return this._canRedo.get();
  }

  /** What Undo at move 0 brings back, if anything (`NotifyGameStateChange`). */
  public get boardBefore(): OtherRun | null {
    return this._boardBefore.get();
  }

  /** What Redo at the last move returns to, if anything. */
  public get boardAfter(): OtherRun | null {
    return this._boardAfter.get();
  }

  /** Whether the board in play holds anything played: in the run in play, or a Start over either side of it, which only played moves allow. */
  public get played(): boolean {
    return (
      this._begun.get() ||
      this.boardBefore === "restart" ||
      this.boardAfter === "restart"
    );
  }

  // The encoded game params that will be used for the next "new game".
  public get params(): string {
    return this._params.get();
  }

  // The encoded game params in effect for the current game.
  public get currentParams(): string | null {
    return this._currentParams.get();
  }

  /** The board on screen, `params:desc` with the full params: the one id to
   * show, share, save and reopen it by (see `NotifyGameIdChange`). */
  public get currentGameId(): string | null {
    return this._currentGameId.get();
  }

  public get canFormatAsText(): boolean {
    return this._canFormatAsText.get();
  }

  public get statusbarText(): string | null {
    return this._statusbarText.get();
  }

  private heardStatusBar(
    message: Extract<ChangeNotification, { type: "status-bar-change" }>,
  ): void {
    update(this._statusbarText, message.statusBarText);
    update(this._checkVerdict, message.activeCheck ?? null);
    this.hintPresentation.heard(message);
    update(this._hintShown, message.hintShown);
    // Rendered as "Step 2 of 3" beside a multi-leg hint; empty for a
    // single-leg one, which is most of them.
    update(
      this._hintJourney,
      message.hintJourney && message.hintJourney.length > 1
        ? `Step ${message.hintJourney.index} of ${message.hintJourney.length}`
        : "",
    );
  }

  private heardTimer(timer: TimerReadout | null): void {
    // Compared by value: the engine sends a fresh object each second.
    if (!sameTimer(this._timer.get(), timer)) this._timer.set(timer);
  }

  public get timer(): TimerReadout | null {
    return this._timer.get();
  }

  public get moves(): MovesReadout | null {
    return this._moves.get();
  }

  public async setTimerPaused(paused: boolean): Promise<void> {
    await this.workerPuzzle.setTimerPaused(paused);
  }

  public async setReducedMotion(reduced: boolean): Promise<void> {
    await this.workerPuzzle.setReducedMotion(reduced);
  }

  public get generatingGame(): boolean {
    return this._generatingGame.get();
  }

  private readonly pendingDeal = new DealWait();

  /** Whether a New game has gone `DEAL_PENDING_MS` without a board. */
  public get dealPending(): boolean {
    return this.pendingDeal.pending;
  }

  /** What the chrome says of a pending deal, and empty when there is none.
   * Handed over as `helpMessage` is, so that the chrome imports no value from
   * this module and the store behind it. */
  public get dealMessage(): string {
    return this.pendingDeal.message;
  }

  /** The pending deal's wait so far, with what is known of how long it will
   * be, and empty when there is none. */
  public get dealWait(): string {
    return this.pendingDeal.wait;
  }

  /** Whether the pending deal has a way out (`stopDeal`). */
  public get canStopDeal(): boolean {
    return this.pendingDeal.canStop;
  }

  // Methods
  /**
   * Deal a new board. The search for it runs off the thread that serves the
   * board in play (`DealAhead.next`), which goes on taking moves until the new
   * one arrives, and the player can end the search with `stopDeal`.
   *
   * `canStop: false` is for a caller with nothing to go back to: no board on
   * screen, and no other type to try.
   */
  public async newGame({ canStop = true } = {}): Promise<DealOutcome> {
    this.stopAutoHint("");
    this.setHelpMessage("");
    this.hintPresentation.clear();
    const turn = this.pendingDeal.begin(canStop && this.dealAhead !== null);
    try {
      const area = this.boardArea ?? undefined;
      for (;;) {
        let found: DealtBoard | null = null;
        if (this.dealAhead) {
          const params = await this.workerPuzzle.dealParams(area);
          turn.lastTook(this.dealAhead.lastDealMs(params));
          const waited = await this.dealAhead.next(params);
          if (waited === "stopped") return "stopped";
          if (waited === null)
            return { refusal: await this.workerPuzzle.dealFoundNone(area) };
          // Another type was chosen during the wait. Handed a board of the
          // type left, the engine would run the generator on its own thread.
          if (waited.params !== (await this.workerPuzzle.dealParams(area))) continue;
          found = waited;
          // The board in play was played on through the wait.
          this.stopAutoHint("");
          this.setHelpMessage("");
        }
        this._generatingGame.set(true);
        const refusal = await this.workerPuzzle.newGame(area, found);
        return refusal === null ? "dealt" : { refusal };
      }
    } finally {
      turn.end();
      this._generatingGame.set(false);
    }
  }

  /**
   * The way out of a pending deal: the search is ended, the board on screen
   * stays, and the type chosen goes back to that board's. The type is not
   * dealt again until a New game asks for it.
   */
  public async stopDeal(): Promise<void> {
    if (!this.canStopDeal) return;
    this.dealAhead?.stopWaiting();
    await this.workerPuzzle.returnToBoardType();
  }

  /** The space the board is drawn in, as `<puzzle-view>` last measured it.
   * Only a new deal reads it, to choose which way round to deal the board; a
   * board already on screen is never turned. */
  private boardArea: Size | null = null;

  public setBoardArea(area: Size): void {
    const same = this.boardArea?.w === area.w && this.boardArea.h === area.h;
    this.boardArea = area;
    // A screen turned round may turn the next deal with it.
    if (!same) this.prepareNextDeal();
  }

  /**
   * See that the board the next New game deals is kept or on its way
   * (`DealAhead`). Called wherever what that deal is for may have changed. It
   * waits for the board area, since until the view has measured it the page
   * does not know which way round the next board will be dealt.
   */
  private prepareNextDeal(): void {
    const { dealAhead, boardArea } = this;
    if (dealAhead === null || boardArea === null) return;
    void (async () =>
      dealAhead.prepare(await this.workerPuzzle.dealParams(boardArea)))();
  }

  /** What is played on the board in play, for a link to it (`position-link.ts`). */
  public async playedOn(): Promise<Played> {
    return (await this.board()).playedOn();
  }

  /** Open the board `id` names, with `position` played on it if a link says
   * one. */
  public async newGameFromId(
    id: string,
    position: Played | null = null,
  ): Promise<string | null> {
    // The player has gone to another board than the one being looked for.
    this.dealAhead?.stopWaiting();
    this.stopAutoHint("");
    this.setHelpMessage("");
    this.hintPresentation.clear();
    return this.workerPuzzle.newGameFromId(id, position);
  }

  public async restartGame(): Promise<void> {
    this.stopAutoHint("");
    this.setHelpMessage("");
    this.hintPresentation.clear();
    await (await this.board()).restartGame();
  }

  public undo(): Promise<void> {
    this.stopAutoHint("Canceled by manual move");
    return this.enqueueInput(async () => (await this.board()).undo());
  }

  public redo(): Promise<void> {
    this.stopAutoHint("Canceled by manual move");
    return this.enqueueInput(async () => (await this.board()).redo());
  }

  /** Go to the board one Undo before this board's first move, or one Redo
   * after its last: the timeline's two ends. */
  public async goToOtherBoard(which: "before" | "after"): Promise<void> {
    if (which === "before") {
      await this.goToCheckpoint(0);
      await this.undo();
    } else {
      await this.goToCheckpoint(this.totalMoves);
      await this.redo();
    }
  }

  public async solve(): Promise<string | null> {
    this.stopAutoHint("Canceled by manual move");
    // Solve applies a move, so it queues behind any step Auto-Hint has in
    // flight. A refusal is the only answer the press gets ("Game has not been
    // started yet"), so it goes where a refused hint goes.
    const err = await this.enqueueInput(async () => (await this.board()).solve());
    if (err) this.setHelpMessage(err, true);
    return err;
  }

  /** Play the board to its solved end at once (`EngineCore.playOut`). */
  public async playOut(): Promise<string | null> {
    return this.enqueueInput(async () => (await this.board()).playOut());
  }

  /** The words of each callout of a solved board (`EngineCore.callouts`). */
  public async callouts(): Promise<readonly (string | null)[]> {
    return (await this.board()).callouts();
  }

  /** Mark the callout at `index` on the board, or none. Its words are then
   * the hint's (`activeHintSpansIn`). */
  public async showCallout(index: number | null): Promise<void> {
    await (await this.board()).showCallout(index);
  }

  public async hint(): Promise<string | null> {
    if (this._hintInFlight) return null;
    this._hintInFlight = true;
    const pendingTimer = setTimeout(() => {
      this._hintPending.set(true);
      this.setHelpMessage(HINT_PENDING_MESSAGE);
    }, HINT_PENDING_MS);
    try {
      return await this.hintOnce();
    } finally {
      clearTimeout(pendingTimer);
      this._hintInFlight = false;
      if (this._hintPending.get()) {
        this._hintPending.set(false);
        // A refusal or "Hint applied" has replaced the message by now; a
        // successful show has not, so take it down rather than let it sit
        // under the explanation and reappear when that is hidden.
        if (this._helpMessage.get() === HINT_PENDING_MESSAGE) {
          this.setHelpMessage("");
        }
      }
    }
  }

  private async hintOnce(): Promise<string | null> {
    if (this.hintBeat === "explain") {
      // Second press with nothing done in between: the step shown at where to
      // look is shown whole, its words and every mark.
      this._hintBeat.set("apply");
      const board = await this.board();
      await board.explainHint();
      this.hintShownAtBeat = await board.hintShown();
      return null;
    }
    if (this.hintBeat === "apply") {
      // Last press with nothing done in between: apply this one step in slow
      // motion and stop — `executeHint(true)` hides the plan on settle rather
      // than previewing the next step, and we disarm so the player gets a clean
      // rhythm (one applied hint per request, ask again for the next). An error
      // (e.g. solved) just surfaces in the banner.
      this.disarmHintApply();
      const err = await this.executeHint(true);
      if (err) {
        this.setHelpMessage(err, true);
      } else if (!this.isSolved) {
        // Confirm the apply; the midend has hidden the (advanced) plan, so this
        // transient message is what the banner shows until the next request.
        this.setHelpMessage("Hint applied", true);
      }
      return err;
    }
    // First press: show where to look for the current step. `stopAutoHint`
    // disarms (and cancels any running Auto-Hint); we arm only if the show
    // succeeds, so the *next* press explains, or applies a step the midend
    // showed whole. A refusal ("fix the highlighted mistakes first", "already
    // solved", …) is surfaced in the same transient banner the auto-hint flow
    // uses (the midend also lights up any mistakes behind the message) and
    // never arms.
    this.stopAutoHint("Canceled by manual move");
    const board = await this.board();
    const err = await board.hint(true);
    if (err) {
      // A refusal with a way forward arms like a step: the next press plays
      // it, and the banner says what it will do until then.
      const way = await board.hintWayForward();
      if (way === null || this._autoHintActive.get()) {
        this.setHelpMessage(err, true);
        return err;
      }
      const message = `${err} ${WAY_FORWARD[way]}`;
      this.setHelpMessage(message);
      this.armedRefusal = message;
      this._hintBeat.set("apply");
      return err;
    }
    // Auto-Hint may have been started while the show was computing; it owns
    // the plan now, and arming behind it would make the next manual press
    // apply a step Auto-Hint is already applying.
    const looking = await board.hintLooking();
    if (!this._autoHintActive.get()) {
      this._hintBeat.set(looking ? "explain" : "apply");
      this.hintShownAtBeat = await board.hintShown();
    }
    return null;
  }

  public async executeHint(hideAfter = false): Promise<string | null> {
    return this.enqueueInput(async () => (await this.board()).executeHint(hideAfter));
  }

  /** Check the board as Check & save does, displaying what the check finds:
   * its mistakes, or the cause of a dead end. */
  public async check(): Promise<CheckVerdict> {
    return (await this.board()).check();
  }

  /** The active game's reference-aid model (inventory checklist with found
   * status), or null when the game has no reference aid. */
  public async getReference(): Promise<ReferenceModel | null> {
    return (await this.board()).getReference();
  }

  /** Spotlight a reference item on the board (or clear it with null). A
   * `UI_UPDATE`-shaped change: the board repaints but no move is recorded. */
  public async selectReference(key: string | null): Promise<void> {
    return (await this.board()).selectReference(key);
  }

  public startAutoHint(): void {
    if (!this.canHint) return;
    // Handing the whole plan to Auto-Hint is its own action; a Hint press after
    // pausing should show, not resume applying.
    this.disarmHintApply();
    if (this.isSolved) {
      this.setHelpMessage(ALREADY_SOLVED, true);
      return;
    }
    this.setHelpMessage("");
    this._autoHintActive.set(true);
    void this.runAutoHintLoop();
  }

  public stopAutoHint(reason?: string): void {
    // Every intervening user action funnels through here (undo/redo/solve/key/
    // pointer/new/restart/delete all call it), making it the single chokepoint
    // that also disarms the Hint stepper.
    this.disarmHintApply();
    if (this._autoHintActive.get()) {
      this._autoHintActive.set(false);
      if (reason !== "") {
        this.setHelpMessage(reason ?? "Paused", true);
      }
    }
  }

  private async runAutoHintLoop(): Promise<void> {
    while (this._autoHintActive.get() && !this.isSolved) {
      let err: string | null;
      try {
        err = await this.executeHint();
      } catch (error) {
        // A hint that throws has broken a promise the engine keeps, and the
        // error goes on to the crash dialog and Sentry; left running, the loop
        // would sit "active" with nothing driving it.
        this.stopAutoHint("");
        throw error;
      }
      if (err) {
        this.stopAutoHint(err);
        return;
      }
      // Dwell a uniform AUTO_HINT_STEP_MS on each step so every game's
      // auto-hint reads at the same comfortable pace — but never shorter
      // than the move's own slow-motion animation (stretched to
      // HINT_ANIM_S, which equals this dwell for animated games), so an
      // animated move plays out fully and flows straight into the next.
      const animMs = await (await this.board()).currentAnimationMs();
      await new Promise((resolve) =>
        setTimeout(resolve, Math.max(animMs, AUTO_HINT_STEP_MS)),
      );
    }
    const solved = this.isSolved;
    this.stopAutoHint("");
    if (solved) {
      this.setHelpMessage("Solved!", true);
    }
  }

  /**
   * Send a key to the game, and report whether the game took it.
   *
   * **A key the game declines is not a manual move**, so it must not cancel
   * Auto-Hint or disarm the Hint stepper. The bare-letter shortcuts depend on
   * it: `h` reaches the game, is declined, comes back as `puzzle-key-unhandled`
   * and runs the `hint` command, and a disarm on the way in would keep the
   * stepper from ever reaching its second beat.
   *
   * Ordering is safe because both this and `executeHint` go through the same
   * `enqueueInput` queue: the auto-hint loop cannot slip a step in between.
   */
  public async processKey(key: number): Promise<boolean> {
    const consumed = await this.enqueueInput(async () =>
      (await this.board()).processKey(key),
    );
    if (consumed) {
      this._keysTaken.set(this._keysTaken.get() + 1);
      await this.tookManualInput();
    }
    return consumed;
  }

  /** As {@link processKey}: a press the game declines — the gutter, a dead
   * corner — is not a move, and canceling on it would make Auto-Hint stop for
   * a click that did nothing. */
  public async processMouse({ x, y }: Point, button: number): Promise<boolean> {
    const consumed = await this.enqueueInput(async () =>
      (await this.board()).processMouse({ x, y }, button),
    );
    if (consumed) await this.tookManualInput();
    return consumed;
  }

  /** A key or press the game took ends Auto-Hint and disarms the stepper,
   * unless it left on display the step the beat is about, as it was shown: a
   * press that changed only what the Ui shows (a cursor, a square put in
   * focus) leaves the next Hint press to go on with that step. */
  private async tookManualInput(): Promise<void> {
    const shown = this.hintShownAtBeat;
    if (
      shown !== null &&
      !this._autoHintActive.get() &&
      (await (await this.board()).hintShown()) === shown
    )
      return;
    this.stopAutoHint("Canceled by manual move");
  }

  /** The pointer whose press the game claimed was canceled, by the browser or
   * by Escape: the game is put back as it was before the press. Queued with
   * the press and its drags, so it cannot overtake them. */
  public async cancelPress(): Promise<void> {
    await this.enqueueInput(async () => (await this.board()).cancelPress());
  }

  /** Whether a drag of the open press from `from` toward `to` means nothing
   * a tap does not, so the view may pan with it. Queued with the press and its
   * drags, so it is asked of the press as the game has it. */
  public async dragAddsNothing(
    from: Point,
    to: Point,
    button: number,
  ): Promise<boolean> {
    return this.enqueueInput(async () =>
      (await this.board()).dragAddsNothing(from, to, button),
    );
  }

  /** Whether the running game tracks the pointer between presses. The view
   * asks once per game and sends no hover at all when it is false, so a game
   * without one costs nothing on a pointer sweep. */
  public async tracksHover(): Promise<boolean> {
    return this.workerPuzzle.tracksHover();
  }

  /**
   * The pointer moved over the board with no button down, or left it
   * (`null`).
   *
   * **Not queued through `enqueueInput`.** That queue exists to keep real
   * moves in order; a hover carries no history and the only interesting
   * hover is the latest one, so queueing them would make a fast sweep
   * arrive late rather than arrive less. The view coalesces to one per
   * animation frame, and this drops a hover while one is still in flight,
   * so a sweep costs at most one round trip at a time.
   */
  public async processHover(p: Point | null): Promise<void> {
    if (this.hoverInFlight) {
      this.hoverPending = { at: p };
      return;
    }
    this.hoverInFlight = true;
    try {
      await (await this.board()).processHover(p);
      // `{ at: null }` is a queued "the pointer left", which is a real hover to
      // deliver; `null` is nothing queued. Two kinds of nothing, two states
      // (`docs/mechanics.md` § "Absence is `null`").
      while (this.hoverPending !== null) {
        const next = this.hoverPending.at;
        this.hoverPending = null;
        await (await this.board()).processHover(next);
      }
    } finally {
      this.hoverInFlight = false;
    }
  }

  public async requestKeys(): Promise<KeyLabel[]> {
    return this.workerPuzzle.requestKeys();
  }

  public async getParams(): Promise<string> {
    return this.workerPuzzle.getParams();
  }

  public async setParams(params: string): Promise<string | null> {
    return this.workerPuzzle.setParams(params);
  }

  /** What a board of `params` is called, behind the ruleset this game is
   * where the catalog lists it beside others, unless the words say it ("20
   * ropes" of Ropes). */
  public async getParamsDescription(params: string): Promise<string> {
    const ruleset = rulesetOf(this.puzzleId);
    const words = await this.describeParams(params);
    return ruleset === null || words.toLowerCase().includes(ruleset.name.toLowerCase())
      ? words
      : `${ruleset.name}: ${words}`;
  }

  private async describeParams(params: string): Promise<string> {
    const presets = await this.getPresets(true);
    // A board dealt turned on its side keeps its preset's title, which names
    // the kind of board chosen; the Custom dialog shows the size as dealt.
    const turned = await this.workerPuzzle.turnParams(params);
    const preset =
      presets.find((preset) => preset.params === params) ??
      presets.find((preset) => preset.params === turned);
    if (preset) {
      return preset.label ?? preset.title;
    }
    try {
      return await this.workerPuzzle.describeParams(params);
    } catch (e) {
      return `ERROR: '${params}': ${String(e)}`;
    }
  }

  public async getPresets(flat = false): Promise<PresetMenuEntry[]> {
    const flatten = (items: PresetMenuEntry[]): PresetMenuEntry[] =>
      items.flatMap((item) => [item, ...(item.submenu ? flatten(item.submenu) : [])]);
    const presets = await this.workerPuzzle.getPresets();
    return flat ? flatten(presets) : presets;
  }

  public async getCustomParamsConfig(): Promise<ConfigDescription> {
    return this.workerPuzzle.getCustomParamsConfig();
  }

  public async getCustomParams(): Promise<ConfigValues> {
    return this.workerPuzzle.getCustomParams();
  }

  public async setCustomParams(values: ConfigValues): Promise<string | null> {
    return this.workerPuzzle.setCustomParams(values);
  }

  public async encodeCustomParams(values: ConfigValues): Promise<CustomParamsEncoding> {
    return this.workerPuzzle.encodeCustomParams(values);
  }

  public async getPreferencesConfig(): Promise<ConfigDescription> {
    return this.workerPuzzle.getPreferencesConfig();
  }

  public async getPreferences(): Promise<ConfigValues> {
    return this.workerPuzzle.getPreferences();
  }

  public async setPreferences(values: ConfigValues): Promise<void> {
    return this.workerPuzzle.setPreferences(values);
  }

  public async redraw(): Promise<void> {
    if (!this.fitted) {
      // "Some back ends require that midend_size() is called before midend_redraw()."
      console.error("Ignoring Puzzle.redraw() called before Puzzle.size()");
      return;
    }
    await this.workerPuzzle.redraw();
  }

  /** As {@link setPreferences}, with every preference not in `values` put back
   * to its default. */
  public async replacePreferences(values: ConfigValues): Promise<void> {
    return this.workerPuzzle.replacePreferences(values);
  }

  public async getColorPalette(): Promise<Color[]> {
    return this.workerPuzzle.getColorPalette();
  }

  /** The authored dark-mode value (sRGB) of each palette index whose token
   * states one. An absent index is adapted by calculation instead. */
  public async darkPalette(): Promise<Record<number, Color>> {
    return this.workerPuzzle.darkPalette();
  }

  /** The space the fitted board was last sized for; `null` until size() has
   * answered. */
  private fitted: Size | null = null;

  /** Size the board to fit `space`, enlarged `zoom` times. */
  public async size(space: Size, zoom = 1): Promise<Size> {
    if (!this.currentGameId) {
      // "The midend relies on the frontend calling midend_new_game() before calling
      // midend_size()." (Or otherwise having a game, e.g., midend_deserialise().)
      console.error("Ignoring Puzzle.size() called before game initialized");
      return space;
    }
    const result = await this.workerPuzzle.size({
      w: Math.floor(space.w * zoom),
      h: Math.floor(space.h * zoom),
    });
    this.fitted = { ...space };
    return result;
  }

  public async preferredSize(): Promise<Size> {
    return this.workerPuzzle.preferredSize();
  }

  public async formatAsText(): Promise<string | null> {
    return (await this.board()).formatAsText();
  }

  /** Open the save `data`, with the checkpoints kept beside it. The error to
   * show, or `null`. */
  public async loadGame(
    data: Uint8Array<ArrayBuffer>,
    checkpoints: Iterable<number> = [],
  ): Promise<string | null> {
    // Loading a saved game (e.g. quick-load) replaces the board; a Hint press
    // after it must show against the loaded state, not apply a stale step.
    this.disarmHintApply();
    this.dealAhead?.stopWaiting();
    this._checkpoints.open(checkpoints);
    const error = await this.workerPuzzle.loadGame(transfer(data, [data.buffer]));
    if (error !== null) this._checkpoints.open(null);
    return error;
  }

  public async saveGame(): Promise<Uint8Array<ArrayBuffer>> {
    // Deliberately not attached to crash reports: the privacy notes promise a
    // report carries nothing the player has saved. `captureSentryContext` sends
    // the game ID and move count, which is enough to reproduce.
    return (await this.board()).saveGame();
  }

  //
  // Checkpoints
  //

  private readonly _checkpoints = new Checkpoints();

  /**
   * A set of move numbers that have been set as checkpoints.
   */
  get checkpoints(): ReadonlySet<number> {
    return this._checkpoints.moves;
  }

  /**
   * Set a checkpoint at move (default the current move).
   */
  public addCheckpoint(move?: number) {
    this._checkpoints.add(move ?? this.currentMove);
  }

  /**
   * Remove checkpoint if it exists
   */
  public removeCheckpoint(checkpoint: number) {
    this._checkpoints.remove(checkpoint);
  }

  /**
   * Wind the game forward/backward to move number checkpoint.
   * (Checkpoint can actually be any valid move number,
   * and does not have to have been saved as a checkpoint.)
   */
  public async goToCheckpoint(checkpoint: number): Promise<void> {
    if (checkpoint < 0 || checkpoint > this.totalMoves) {
      throw new RangeError(`Move ${checkpoint} out of bounds`);
    }
    const delta = checkpoint - this.currentMove;
    for (let i = 0; i < Math.abs(delta); i++) {
      await (delta < 0 ? this.undo() : this.redo());
    }
  }

  private heardState(message: NotifyGameStateChange): void {
    this._checkMessage.set(null);
    if (this._helpMessage.get() === UNDO_LOST) this.setHelpMessage("");
    if (!this.followBoard(message.board, message.boardAfter))
      this._checkpoints.purge(this.totalMoves, message.totalMoves);
    update(this._status, message.status);
    update(this._currentMove, message.currentMove);
    update(this._totalMoves, message.totalMoves);
    update(this._begun, message.begun);
    update(this._canUndo, message.canUndo);
    update(this._canRedo, message.canRedo);
    update(this._boardBefore, message.boardBefore);
    update(this._boardAfter, message.boardAfter);
    update(this._hasPencilMarks, message.hasPencilMarks);
    update(this._pencilMode, message.pencilMode);
    update(this._referenceWatch, message.referenceWatch ?? "");
    this.heardKeyStatus(message.keyStatus ?? []);
  }

  /** Follow the engine to the run `board`, its checkpoints with it. Whether
   * the run in play changed. */
  private followBoard(board: number, after: OtherRun | null): boolean {
    const arrival = this._checkpoints.follow(board);
    if (arrival === "same") return false;
    // An Undo that changed the whole board, under a control that usually
    // takes back one move, is answered in words as well. Said here and not
    // where Undo is asked for, since this is where the answer arrives.
    const words = Object.values(BROUGHT_BACK);
    if (arrival === "undone" && after !== null)
      this.setHelpMessage(BROUGHT_BACK[after], true);
    else if (words.includes(this._helpMessage.get())) this.setHelpMessage("");
    return true;
  }

  //
  // Public API to Drawing
  //

  private hasCanvas = false;

  public async attachCanvas(
    canvas: OffscreenCanvas,
    fontInfo: FontInfo,
  ): Promise<void> {
    this.hasCanvas = true;
    // Transfer the canvas to the worker
    await this.workerPuzzle.attachCanvas(transfer(canvas, [canvas]), fontInfo);
    // Delay one frame to avoid a problem in Safari and Firefox where the
    // onscreen canvas initially (and somewhat randomly) appears solid black
    // or solid background color. (Seems like drawing to the offscreen canvas
    // immediately after transfer to the worker doesn't make it back onscreen.)
    await nextAnimationFrame();
  }

  /** Only `delete()` calls this: `view.ts`'s `destroyCanvas` would need the
   * `Puzzle` that was live during `createCanvas`, which is not necessarily the
   * current one. */
  private async detachCanvas(): Promise<void> {
    await this.workerPuzzle.detachCanvas();
  }

  /** Size the canvas to show the part of the board at `origin`, repainted. */
  public async resizeDrawing(
    { w, h }: Size,
    dpr: number,
    origin: Point = { x: 0, y: 0 },
  ): Promise<void> {
    if (import.meta.env.VITE_SENTRY_DSN) {
      this._size = `${w}x${h} @ ${dpr}x`;
      this.captureSentryContext();
    }
    this.hintPresentation.dpr = dpr;
    await this.workerPuzzle.resizeDrawing({ w, h }, dpr, origin);
    // A hint's marks moved with the board.
    this.hintPresentation.remeasure();
  }

  /** The displayed hint's marks repainted in each reference's color over the
   * canvas, as RGBA at the canvas's size; `null` until they are measured.
   * What the board shows over the game's frame. */
  public hintRepaintIn(scheme: Scheme): Uint8ClampedArray<ArrayBuffer> | null {
    return this.hintPresentation.repaintIn(scheme);
  }

  /** Draw in `colors`, the palette made for `scheme`. */
  public async setDrawingPalette(colors: string[], scheme: Scheme): Promise<void> {
    this._palette.set(colors);
    await this.workerPuzzle.setDrawingPalette(colors, scheme);
    // And took the new palette's colors.
    this.hintPresentation.remeasure();
  }

  /** @see _palette */
  public get palette(): readonly string[] {
    return this._palette.get();
  }

  /** The whole board, fitted, at any zoom, with a displayed hint's marks in
   * the colors the fitted board shows them in under `scheme`. */
  public async getImage(scheme: Scheme, options?: ImageEncodeOptions): Promise<Blob> {
    if (!this.fitted) throw new Error("Puzzle.getImage() called before Puzzle.size()");
    const { image, marks } = await this.workerPuzzle.getImage(
      this.fitted,
      this.hintPresentation.dpr,
      // None while the screen's are still to be measured, as it shows none.
      this.hintMarks?.refs.length ?? 0,
      options,
    );
    const repaint = marks && this.hintPresentation.repaintIn(scheme, marks);
    if (!repaint) return image;
    const canvas = new OffscreenCanvas(marks.width, marks.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("getImage: no 2d context");
    context.drawImage(await createImageBitmap(image), 0, 0);
    const layer = new OffscreenCanvas(marks.width, marks.height);
    layer.getContext("2d")?.putImageData(new ImageData(repaint, marks.width), 0, 0);
    context.drawImage(layer, 0, 0);
    return canvas.convertToBlob(options);
  }

  /**
   * Place an image of the current puzzle, as `getImage` takes it in `scheme`,
   * on the clipboard. This must be called from within a user event handler.
   * (And in Safari, there can't be any intervening async calls in that handler.)
   */
  public copyImage(scheme: Scheme, type: string = "image/png") {
    // For Safari's "transient user activation" security policy, the call to
    // clipboard.write must be synchronous (but the data can be a promise).
    const blobPromise = this.getImage(scheme, { type });
    return navigator.clipboard.write([new ClipboardItem({ [type]: blobPromise })]);
  }

  //
  // Timer state
  //

  // Pending while timer active; resolves when deactivated
  public timerComplete: Promise<void> = Promise.resolve();
  private timerCompleteResolve?: () => void;

  private notifyTimerState = (isActive: boolean) => {
    // Resolve the current activation (if any)
    this.timerCompleteResolve?.();
    this.timerCompleteResolve = undefined;
    if (isActive) {
      // Start a new activation cycle
      this.timerComplete = new Promise<void>((resolve) => {
        this.timerCompleteResolve = resolve;
      });
    }
  };
}
