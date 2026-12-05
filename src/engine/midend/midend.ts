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
  type ActiveHint,
  type Game,
  type GameDrawing,
  type HintResult,
  type HintStep,
  hasHint,
  UI_UPDATE,
  type UiUpdate,
} from "../contract/game.ts";
import {
  ALREADY_SOLVED,
  DEDUCTION_EXHAUSTED,
  FIX_MISTAKES_FIRST,
  GAME_OVER,
  type HintRefusal,
  isDeadEnd,
  type MarkedDeadEnd,
  NO_MOVE_WORTH_MAKING,
  SEARCH_OUT_OF_REACH,
  type WayForward,
} from "../contract/hint-refusal.ts";
import { type MarkRole, markKeys, type Sentence } from "../contract/hint-words.ts";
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
import { rulesCallouts } from "../hint/callouts.ts";
import { pencilModeKey, takesNotes } from "../input/key-labels.ts";
import {
  cancelDrags,
  isMarkAllLetter,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MARK_ALL_BUTTON,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
  stripModifiers,
  withoutShift,
} from "../input/pointer.ts";
import {
  endSweep,
  hintGesture,
  sweepContinues,
  sweepPending,
} from "../input/target-verb.ts";
import { type RandomState, randomNew } from "../random/index.ts";
import { CallLog } from "../render/call-log.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { completionStatus } from "./completion-status.ts";
import { freshSeed, generate } from "./deal.ts";
import { type AnimationFrame, MoveAnimation } from "./midend-animation.ts";
import { ChosenParams, largestTile } from "./midend-params.ts";
import { Preferences } from "./midend-prefs.ts";
import { Restart, type RunRecord, readSave, writeSave } from "./midend-save.ts";
import { RULES_OUT_PREF } from "./rules-out.ts";
import { sameShown, sameValue } from "./same-value.ts";
import { copyUi, restoreUi } from "./ui-snapshot.ts";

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
}

/**
 * `button` with the right button read as the left, for a game with no
 * secondary action (`Game.ignoresSecondaryButton`): a mouse's right click
 * plays as a left click, and the game never sees a button it has nothing for. A pointer press carries no modifier bits, so
 * the three codes are compared whole.
 */
function asPrimary(button: number): number {
  if (button === RIGHT_BUTTON) return LEFT_BUTTON;
  if (button === RIGHT_DRAG) return LEFT_DRAG;
  if (button === RIGHT_RELEASE) return LEFT_RELEASE;
  return button;
}

/** The keyboard cursor `ui` holds, or `null` in a game with none
 * (`cursor-vocabulary.test.ts` keeps every game's under this name). */
function cursorOf(ui: unknown): { visible: boolean } | null {
  const cursor = (ui as { cursor?: { visible?: unknown } } | null)?.cursor;
  return typeof cursor?.visible === "boolean" ? (cursor as { visible: boolean }) : null;
}

/** The marks a player's move brings under `Game.rulesOut`, and the board
 * they leave. */
interface Brought<State, Move> {
  move: Move;
  state: State;
}

/** What a pointer press found, kept so a cancel can put it back. The history
 * fields are the arrays themselves: a move replaces them and never writes
 * into them, so they still hold what the press saw. */
interface OpenPress<State, Move, Ui> {
  ui: Ui;
  history: State[];
  moveLog: (Move | Restart)[];
  joined: boolean[];
  pos: number;
  before: readonly BoardLeft[];
  after: readonly BoardLeft[];
}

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
  newGameFromId(id: string): string | null;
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
  getColorPalette(defaultBackground: Color): Color[];
  /** The authored dark-mode value of each palette index that has one; see
   * the implementation on {@link Midend}. */
  darkPalette(defaultBackground: Color): Record<number, Color>;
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
  timer(tplus: number): void;
  /** Hold the solve timer while the player cannot be playing (the page is
   * hidden); animation still ticks. */
  setTimerPaused(paused: boolean): void;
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
  /** The id last announced, so a step that moves the board onto another desc
   * (see {@link Game.supersededDesc}) is announced once. */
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
  /** A check's verdict on the last move, painted and narrated as a displayed
   * hint step is while no hint is displayed, until the next transition. */
  private activeCheck: { step: HintStep<Move>; followed: boolean } | null = null;
  /** The callout picked on a solved example, painted and narrated as a step
   * is, until another is picked or the board changes. */
  private activeCallout: HintStep<Move> | null = null;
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
  /** The pointer press whose gesture is still open, or null. Dropped at the
   * release, and whenever anything but the gesture's own pointer events
   * replaces the state or writes the `Ui`: what it holds would then put back
   * a board or a preference that is no longer the one in play. */
  private press: OpenPress<State, Move, Ui> | null = null;
  /** The Ui whose cursor the last input taken hid, or null. Held by identity,
   * so that a new board's Ui is never taken for it. */
  private cursorHiddenIn: Ui | null = null;
  /** Whether the pointer gesture in flight has put a move in the history: a
   * drag's later mark joins only a mark of the same drag that is there. */
  private gestureRecorded = false;
  /** The pointer gesture in flight: open from its press to its release, and
   * ended before that when the board is replaced from outside the player's
   * input. The drags and the release of an ended gesture reach no game. */
  private gesture: "none" | "open" | "ended" = "none";
  /** Whether an input is being handed to the game. A board replaced meanwhile
   * is that input's move; any other replacement (Undo, Redo, a restart, a
   * hint's move, Solve, a load) came from outside a gesture in flight. */
  private inInput = false;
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
  /** The stored hint plan; `steps[index]` is the step on display.
   * Invariant: when non-null, `index < steps.length` (advancing past
   * the last step clears the plan instead). */
  private activeHint: ActiveHint<Move> | null = null;
  private advanceHintOnAnimationEnd = false;
  /** Single-step mode: when an executed step settles, hide the plan
   * instead of previewing the next step. Set by `executeHint(true)` (the
   * Hint-button stepper); left false by auto-play so it keeps previewing. */
  private hideHintAfterStep = false;
  /** Whether the stored plan's current step is on display. Manual
   * play shows one hint per request: completing a step manually
   * advances the plan but hides it until the next `hint()` call.
   * Auto-play (`executeHint`) keeps the display on through its
   * settle-advance so back-to-back steps preview naturally. */
  private hintDisplayed = false;
  /** The reference of the displayed step's words whose marks are hidden, and
   * that step drawn without them. Kept with the
   * step it was set on, so it ends when another step, or none, is displayed. */
  private hintHidden: {
    step: HintStep<Move>;
    index: number;
    drawn: HintStep<Move>;
  } | null = null;
  /** The displayed step shown only where to look, and that step drawn so.
   * Kept with the step, as {@link hintHidden} is. */
  private hintLook: { step: HintStep<Move>; drawn: HintStep<Move> } | null = null;
  /** The mistake overlay currently displayed (game-specific highlight
   * data), or null. Midend-only, never in game state, never persisted;
   * shown until the next transition, exactly like a displayed hint. */
  private activeMistakes: readonly unknown[] | null = null;
  /** The refusal whose words mark its cause, while it is the answer on
   * display; cleared with the mistake overlay, on the same transitions. */
  private activeDeadEnd: MarkedDeadEnd | null = null;
  /** What applying the hint does after the refusal on display. */
  private wayForward: WayForward | null = null;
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
  /** The last `timer-change` sent, as a comparable key, so the per-frame tick
   * reports only when the readout changes. */
  private lastTimerKey: string | null = null;
  private notify?: NotifyChange;
  private notifyTimer?: NotifyTimerState;
  private notifyRedraw?: NotifyRedraw;
  private timerWanted = false;

  private readonly animation = new MoveAnimation<State>();

  constructor(private readonly game: Game<Params, State, Move, Ui, DrawState>) {
    this.chosen = new ChosenParams(game);
    this.prefs = new Preferences(game);
    this.boardParams = this.chosen.params;
    this.currentTileSize = this.preferredTileSize;
  }

  // --- lifecycle ---------------------------------------------------

  getStaticProperties(): PuzzleStaticAttributes {
    return {
      canHint: hasHint(this.game),
      canCheck: this.game.findMistakes !== undefined || hasHint(this.game),
      referenceTitle: this.game.reference?.title ?? null,
      canMarkAll: this.game.markAll !== undefined,
      ignoresSecondaryButton: this.game.ignoresSecondaryButton ?? false,
      wantsStatusbar: this.game.statusbarText !== undefined,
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

  newGameFromId(id: string): string | null {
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
    const left = this.boardLeft();
    this.chosen.params = this.withBoardTier(paramsStr, params, rest);
    this.startFrom(
      this.chosen.params,
      rest,
      this.stateZero(params, rest, loaded.value),
      left,
    );
    return null;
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
    const contract = this.game.difficulty;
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
    };
  }

  /** What Undo brings back of `left`, now that the board in play has replaced
   * it. An unplayed copy of the board in play is not kept: nothing of it is
   * missing. That is what a deterministic deal leaves (English Pegs), and what
   * a page leaves when it opens a board by id and then its autosave. */
  private keep(left: BoardLeft | null): BoardLeft | null {
    if (left === null) return null;
    return left.played || left.id !== this.boardId ? left : null;
  }

  /** Begin play on `initial`, the state `desc` builds under `params`, in
   * place of the board `left`, which joins the boards `prior` kept behind it.
   * `serial` is given where the board has been in play before. */
  private startFrom(
    params: Params,
    desc: string,
    initial: State,
    left: BoardLeft | null,
    aux?: string,
    serial: number = this.boards + 1,
    prior: readonly BoardLeft[] = this.before,
  ): void {
    this.serial = serial;
    this.boards = Math.max(this.boards, serial);
    this.boardParams = params;
    this.startDesc = desc;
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
    this.stateReplaced(null, initial);
    // `newUi` reset any preference fields to their defaults; re-apply the
    // player's choices (upstream keeps one `game_ui` across new games).
    this.applyPrefs();
    this.drawState = this.freshDrawState(initial);
    this.cheated = false;
    this.clearHint();
    this.clearOverlays();
    this.timerElapsed = 0;
    this.helped = false;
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
    if (this.pos === 0 || this.moveLog[this.pos - 1] instanceof Restart) return;
    this.restart(new Restart(this.runRecord, ++this.boards));
    // Starting over is starting again: the clock, too.
    this.runRecord = { cheated: false, elapsed: 0, helped: false };
    this.clearHint();
    this.clearAnimation();
    this.afterTransition();
  }

  /** Enter the board as it started as the next step of the history. */
  private restart(entry: Restart): void {
    const prev = this.state;
    // A board that has moved onto another desc restarts as that desc opens:
    // Mines to just after its first click, upstream's "you don't have to
    // remember where you clicked" (midend.c:991). Every other board's
    // `history[0]` *is* `newState(params, desc)`.
    const desc = this.desc;
    const start =
      desc === this.startDesc
        ? this.history[0]
        : this.game.newState(this.boardParams, desc);
    this.record(start, entry);
    this.stateReplaced(prev, start);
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
  /**
   * The state was replaced — reconcile the `Ui` with it.
   *
   * Paired here rather than at each caller so the steps cannot drift. First the engine's own. **A replacement from outside the player's
   * input ends the pointer gesture in flight**, whatever fields a game holds
   * it in: the `Ui` goes back to the copy taken at the press, so no preview
   * of the gesture is left, and the rest of its events reach no game
   * (`processInput`). The moves the gesture made stay, being part of the
   * board that was replaced, so the copy is first told of them: it is then
   * the `Ui` of a player who made those moves and no gesture. A board that
   * starts fresh (`prev === null`) has a new `Ui` and nothing to put back.
   *
   * **Every `GridDrag` the `Ui` carries is ended** by any replacement, the
   * input's own included, because a drag names a position on a board that no
   * longer exists. Membership is derived — the sweep finds a drag by its
   * type, so a game is protected by *having* one.
   *
   * Then the game's `changedState`, which runs **after**, so a game that
   * genuinely needs a drag to survive a transition can re-arm it and say why.
   */
  private stateReplaced(prev: State | null, next: State): void {
    const press = this.press;
    this.press = null;
    if (!this.inInput) {
      if (this.gesture === "open") this.gesture = "ended";
      if (press !== null && prev !== null) {
        restoreUi(this.ui, press.ui);
        const pressedOn = press.history[press.pos];
        if (pressedOn !== prev) this.game.changedState?.(this.ui, pressedOn, prev);
      }
      // A sweep is kept beside the `Ui` and not in it, so it is ended by name.
      endSweep(this.ui);
    }
    cancelDrags(this.ui);
    this.game.changedState?.(this.ui, prev, next);
  }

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

  processInput(x: number, y: number, rawButton: number): boolean {
    // No board, no drawstate, nothing to interpret against. The app does not
    // send input before a game exists; this is what makes `interpretMove`'s
    // non-null `ds` true rather than merely usually-true.
    if (this.drawState === null) return false;

    const button = this.game.ignoresSecondaryButton ? asPrimary(rawButton) : rawButton;
    const pointer = stripModifiers(button);
    if (isMouseDown(pointer)) {
      this.press = {
        ui: copyUi(this.ui),
        history: this.history,
        moveLog: this.moveLog,
        joined: this.joined,
        pos: this.pos,
        before: this.before,
        after: this.after,
      };
      this.gesture = "open";
    } else if (this.gesture === "ended") {
      // The board was replaced under this gesture: what is left of it was
      // aimed at a board that is gone.
      if (isMouseRelease(pointer)) this.gesture = "none";
      if (isMouseRelease(pointer) || isMouseDrag(pointer)) return false;
    }
    const press = this.press;
    const cursorShown = cursorOf(this.ui)?.visible === true;
    this.inInput = true;
    let consumed: boolean;
    try {
      consumed = this.interpret(x, y, button);
    } finally {
      this.inInput = false;
    }
    if (consumed) {
      const hid = cursorShown && cursorOf(this.ui)?.visible === false;
      this.cursorHiddenIn = hid ? this.ui : null;
    }
    // A move replaces the state, which drops the open press. The gesture's
    // own moves are the one replacement its press outlives: a cancel takes
    // them back with the rest.
    if (isMouseDown(pointer) || isMouseDrag(pointer)) this.press = press;
    else if (isMouseRelease(pointer)) {
      this.press = null;
      this.gesture = "none";
    }
    return consumed;
  }

  cancelPress(): boolean {
    const press = this.press;
    if (press === null) return false;
    this.press = null;
    this.gesture = "none";
    if (this.history !== press.history) {
      this.history = press.history;
      this.moveLog = press.moveLog;
      this.joined = press.joined;
      this.pos = press.pos;
      this.before = press.before;
      this.after = press.after;
      // As Undo does: the plan was made for, or advanced by, a move that is
      // no longer on the board.
      this.clearHint();
    }
    restoreUi(this.ui, press.ui);
    // A sweep is kept beside the `Ui` and not in it, so it is ended by name.
    endSweep(this.ui);
    this.clearAnimation();
    this.afterTransition();
    return true;
  }

  /**
   * The game's answer to one input, with the Mark-all press answered here
   * from `Game.markAll`: for its own button always, and for the letter `M`
   * on a board whose keypad has no such letter. Where the keypad has one the
   * letter is a value, and it goes to the game like any other.
   */
  private ask(ds: DrawState, p: Point, button: number): Move | UiUpdate | null {
    const markAll = this.game.markAll;
    if (button === MARK_ALL_BUTTON) return markAll?.(this.state) ?? null;
    if (markAll && isMarkAllLetter(stripModifiers(button)) && !this.keypadHasM())
      return markAll(this.state);
    return this.game.interpretMove(this.state, this.ui, ds, p, button);
  }

  private keypadHasM(): boolean {
    return this.gameKeys().some((k) => isMarkAllLetter(k.button));
  }

  /** The keys the game asks for on the board in play, or on none yet. */
  private gameKeys(): KeyLabel[] {
    const board = this.history.length === 0 ? undefined : this.state;
    return this.game.requestKeys?.(this.boardParams, board) ?? [];
  }

  /** Hand one input to the game and act on its answer. */
  private interpret(x: number, y: number, button: number): boolean {
    const drawState = this.drawState;
    if (drawState === null) return false;

    // A press opens its own drag or none: one left open by a release the
    // game never saw ends here.
    const pointer = stripModifiers(button);
    if (isMouseDown(pointer)) {
      endSweep(this.ui);
      this.gestureRecorded = false;
    }

    const uiBefore = copyUi(this.ui);
    const offer = (b: number) => this.ask(drawState, { x, y }, b);
    // A game that reads Shift on a key answers the first offer. One that does
    // not declines it, and is asked about the key alone.
    const bare = withoutShift(button);
    const shifted = offer(button);
    const move = shifted === null && bare !== null ? offer(bare) : shifted;
    // Only a drag event carries a drag on; anything else but its press ends it.
    const dragging = isMouseDrag(pointer);
    const joins = dragging && sweepContinues(this.ui) && this.gestureRecorded;
    if (!dragging && !isMouseDown(pointer)) endSweep(this.ui);
    if (move === null && !this.changedWhatShows(uiBefore)) {
      // Not claimed. A `Ui` changed only in what it keeps unseen is painted
      // all the same: the frame on screen is never one the `Ui` has moved on
      // from, whatever a game paints from.
      if (!sameValue(uiBefore, this.ui)) this.requestRedraw();
      return false;
    }
    if (move === null || move === UI_UPDATE) {
      this.uiUpdated();
      return true;
    }
    this.playMove(move, joins);
    // One pointer event can pass over several targets: ask again until it has
    // no more.
    if (dragging && sweepPending(this.ui)) this.interpret(x, y, button);
    return true;
  }

  /** Play `move` as the player's own: checked against the hint's plan,
   * committed, joined to the gesture's earlier marks where `joins`. A move
   * that leaves the board as it was is a `Ui` change only. */
  private playMove(move: Move, joins: boolean): void {
    // Classify the move against the plan with the PRE-move state (the
    // established `hint.keepTrack` contract — a game may itself apply the
    // move to reason about its result, e.g. Sixteen's slide), then
    // re-validate the kept plan against the POST-move state so a later
    // step the move's side effects already resolved is never shown stale.
    // `next` is computed once and reused for both the re-validation and
    // the commit. (Upstream's frontend has no plan; this ordering is ours.)
    const prev = this.state;
    const next = this.game.executeMove(prev, move);
    if (this.leftAsItWas(prev, next)) {
      this.uiUpdated();
      return;
    }
    this.gestureRecorded = true;
    // The marks the move brings are judged by no step: the step is asked
    // about the player's move alone, and the plan re-validated after both.
    const brought = this.broughtBy(prev, next);
    const after = brought?.state ?? next;
    const step = this.currentHintStep;
    if (step !== null) {
      const verdict = this.game.hint.keepTrack(move, step, prev);
      if (verdict === "completed") {
        // The game asserts the post-move state matches the plan's
        // expectation after this step, so the rest stays valid —
        // advance. A step is shown only by `hint()` or by auto-play: the
        // player's own move never puts a sentence on screen that they
        // did not ask for, so the display hides here, a journey's next
        // leg included. Re-validate all the same, so the plan is not
        // left standing on a step the move already resolved.
        this.advanceHint();
        this.refreshActiveHint(after);
        this.hintDisplayed = false;
      } else if (verdict === "off") {
        this.clearHint();
      } else {
        // "onTrack": keep the current step (the game may have adjusted
        // its move in place to the remaining distance) — but drop any of
        // its parts this move's side effects also resolved, and if that
        // empties the step, advance as if completed. The step stays on
        // screen only where it was on screen and is still the same step:
        // a hidden plan stays hidden, and a later step waits to be asked for.
        const idxBefore = this.activeHint?.index ?? -1;
        this.refreshActiveHint(after);
        this.hintDisplayed =
          this.hintDisplayed &&
          this.activeHint != null &&
          this.activeHint.index === idxBefore;
      }
    }
    // A drag's later marks join its first in the history.
    this.commitMove(next, move, joins, brought);
  }

  /**
   * Whether an input the game answered "nothing happened" to changed what its
   * `Ui` shows, which makes it a UI-only change whatever the answer: the input
   * is claimed and the transition announced. No game writes anything for
   * this, and none can change the frame under an input it leaves unclaimed.
   */
  private changedWhatShows(uiBefore: Ui): boolean {
    return !sameShown(uiBefore, this.ui);
  }

  /** The `Ui` changed in place: redraw and notify, with no history entry. An
   * animation or flash in flight plays on, since the move it belongs to
   * still stands: the release after a winning press is such a change in a
   * game that tidies its `Ui` there, and must not end the win's highlight.
   * A game whose change is an alternative display the hint would suppress
   * dismisses any displayed hint here (`GameHint.uiUpdateClears`);
   * `afterTransition` re-emits the status bar without the hint text. */
  private uiUpdated(): void {
    if (this.uiUpdateDismisses()) this.clearHint();
    this.afterTransition();
  }

  /**
   * Whether a player's move left the board as it was, in which case it is not
   * recorded: the history gains no step that Undo would show no change for.
   * No game writes anything for this, and none can make such a step.
   *
   * The game asked for a move, so its `Ui` is settled as after one
   * (`stateReplaced`): a game ends its own drag or selection there. What is
   * compared is the whole state, so a move that changes only what the state
   * keeps unseen is a step still.
   */
  private leftAsItWas(prev: State, next: State): boolean {
    if (!sameValue(prev, next)) return false;
    this.stateReplaced(prev, next);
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
    this.stateReplaced(prev, shown);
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
   * pulled rather than pushed (see {@link Game.supersededDesc} for why the
   * game cannot push), and asked of the position: undoing past Mines' first
   * click is back on the board not laid out yet, and the id says so. */
  private get desc(): string {
    if (this.history.length === 0) return this.startDesc;
    return this.game.supersededDesc?.(this.state) ?? this.startDesc;
  }

  undo(): void {
    if (this.pos > 0) {
      // A drag's marks come off together: on past each entry that joined
      // the one before it.
      do this.step(-1);
      while (this.pos > 0 && this.joined[this.pos]);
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
      do this.step(1);
      while (this.pos < this.history.length - 1 && this.joined[this.pos]);
    } else {
      const ahead = this.after.at(-1);
      const left = this.boardLeft();
      if (ahead !== undefined && left !== null)
        this.returnTo(ahead, [...this.before, left], this.after.slice(0, -1));
    }
  }

  /** Move the cursor one step along the history. */
  private step(dir: 1 | -1): void {
    this.clearHint();
    this.lastGesture = null;
    const prev = this.state;
    const crossed = this.moveLog[dir > 0 ? this.pos : this.pos - 1];
    this.pos += dir;
    this.stateReplaced(prev, this.state);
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
    if (moves.length > 0) this.clearHint();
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
    const result = this.game.solve(this.history[0], this.state, this.aux);
    if (!result.ok) return result.error;
    const next = this.game.executeMove(this.state, result.move);
    if (this.statusOf(next) !== "solved") {
      throw new Error(
        `${this.game.id}: Solve's move leaves a board whose status is ` +
          `${this.statusOf(next)}, not solved`,
      );
    }
    this.clearHint();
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
    this.clearHint();
    let refusal: string | null;
    this.replaying = true;
    try {
      this.playHints();
      // A run that ends in a loss is played back to before it.
      if (this.statusOf(this.state) === "lost")
        while (this.pos > this.runStart()) this.step(-1);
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
      const plan = this.askHint();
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

  /** The stored plan's current step (`undefined` when no plan is
   * active) — what `hint.keepTrack` classifies moves against and what
   * `executeHint` plays, displayed or not. */
  private get currentHintStep(): HintStep<Move> | null {
    return this.activeHint?.steps[this.activeHint.index] ?? null;
  }

  /** The step on display (`undefined` when no plan is active or the
   * plan is hidden). This is what `redraw` and the status bar
   * narrate. */
  private get displayedHintStep(): HintStep<Move> | null {
    return this.hintDisplayed ? this.currentHintStep : null;
  }

  /** The hidden reference of the narrated step, ending one left on a step
   * no longer narrated. */
  private get displayedHintHidden(): { index: number; drawn: HintStep<Move> } | null {
    if (this.hintHidden !== null && this.hintHidden.step !== this.narratedStep)
      this.hintHidden = null;
    return this.hintHidden;
  }

  /** The displayed step as where to look shows it, ending one left on a step
   * no longer displayed. */
  private get displayedHintLook(): HintStep<Move> | null {
    if (this.hintLook !== null && this.hintLook.step !== this.displayedHintStep)
      this.hintLook = null;
    return this.hintLook?.drawn ?? null;
  }

  /** The step as `redraw` paints it: where to look only, or without the hidden
   * reference's marks. */
  private get drawnHintStep(): HintStep<Move> | null {
    return (
      this.displayedHintLook ?? this.displayedHintHidden?.drawn ?? this.narratedStep
    );
  }

  /** What the words under the board narrate: the displayed hint step, or
   * where none is, a check's verdict on the last move. */
  private get narratedStep(): HintStep<Move> | null {
    return (
      this.displayedHintStep ?? this.activeCheck?.step ?? this.activeCallout ?? null
    );
  }

  private spokenCallouts(): readonly (Sentence | null)[] {
    const { callouts, rules } = this.game;
    if (callouts) return callouts(this.state);
    return rules ? rulesCallouts(rules)(this.state) : [];
  }

  callouts(): readonly (string | null)[] {
    return this.spokenCallouts().map((c) => c?.text ?? null);
  }

  showCallout(index: number | null): void {
    const words = index === null ? null : (this.spokenCallouts()[index] ?? null);
    // Narrated and drawn as a check's verdict is, with the last move as its
    // own. An example has been played out, so it has one.
    const move = this.moveLog[this.pos - 1];
    this.activeCallout =
      words === null || move === undefined || move instanceof Restart
        ? null
        : { move, rung: "callout", explanation: words.text, words };
    this.requestRedraw();
    this.emitStatusBar();
  }

  hintLooking(): boolean {
    return this.displayedHintLook !== null;
  }

  /** A number for each step object shown, so that a step refreshed into
   * another object, or another step, reads as another. */
  private readonly shownIds = new WeakMap<HintStep<Move>, number>();
  private nextShownId = 0;

  hintShown(): number | null {
    const step = this.displayedHintStep;
    if (step === null) return null;
    let id = this.shownIds.get(step);
    if (id === undefined) {
      id = this.nextShownId++;
      this.shownIds.set(step, id);
    }
    return id * 2 + (this.hintLooking() ? 1 : 0);
  }

  explainHint(): void {
    if (this.hintLook === null) return;
    this.hintLook = null;
    this.emitStatusBar();
    this.requestRedraw();
  }

  /** Show the displayed step whole, or with `look` at where to look, unless it
   * continues a journey or names no mark to look at. */
  private lookFirst(look: boolean): void {
    const step = this.displayedHintStep;
    this.hintLook =
      look &&
      step?.words &&
      step.words.refs.length > 0 &&
      step.continuesPrevious !== true
        ? { step, drawn: { ...step, words: step.words.whereToLook() } }
        : null;
  }

  hintReferenceRoles(): readonly MarkRole[] {
    // Where to look names no reference in words, so the player has none to
    // point at.
    if (this.hintLooking()) return [];
    return this.narratedStep?.words?.refs.map((r) => r.role) ?? [];
  }

  hintReferenceNames(): readonly string[] {
    if (this.hintLooking()) return [];
    const refs = this.narratedStep?.words?.refs ?? [];
    return refs.map((r) => [...markKeys([r])].sort().join(" "));
  }

  hintInkIndices(): readonly number[] {
    const inks = new Set<Color>(Object.values(HINT_INK));
    // Which slot holds an ink does not depend on the background: white is
    // one the app hands.
    return resolvePalette(this.game, [1, 1, 1]).flatMap((c, i) =>
      inks.has(c) ? [i] : [],
    );
  }

  hideHintReference(index: number | null): void {
    // A check's verdict is narrated as a step is, and its words' references
    // are measured the same way.
    const step = this.narratedStep;
    const words = step?.words;
    const before = this.displayedHintHidden?.index ?? null;
    this.hintHidden =
      step && words && index !== null && index >= 0 && index < words.refs.length
        ? { step, index, drawn: { ...step, words: words.withoutMarksOf(index) } }
        : null;
    if ((this.hintHidden?.index ?? null) !== before) this.requestRedraw();
  }

  /** Does this `UI_UPDATE` put the hint away? Asked only while a plan is stored
   * (with nothing stored there is nothing to dismiss), and *after*
   * `interpretMove` has updated the ui — so a game answering per step sees the
   * cursor where the player just put it. */
  private uiUpdateDismisses(): boolean {
    const step = this.currentHintStep;
    if (step === null) return false;
    return this.game.hint.uiUpdateClears?.(step, this.state, this.ui) ?? false;
  }

  private clearHint(): void {
    this.activeHint = null;
    this.advanceHintOnAnimationEnd = false;
    this.hideHintAfterStep = false;
    this.hintDisplayed = false;
  }

  /** Drop the mistake overlay and a dead end's marks. Called on every
   * transition (a move, undo, redo, new/restart game) so a stale "you were
   * wrong here" highlight never outlives the move that might have fixed it. */
  private clearOverlays(): void {
    this.activeMistakes = null;
    this.activeDeadEnd = null;
    this.activeCheck = null;
    this.activeCallout = null;
    this.wayForward = null;
  }

  findMistakes(): number {
    if (!this.game.findMistakes) return 0;
    const mistakes = this.game.findMistakes(this.state);
    this.activeMistakes = mistakes.length > 0 ? mistakes : null;
    this.requestRedraw();
    if (mistakes.length > 0) this.markHelped();
    return mistakes.length;
  }

  private markHelped(): void {
    this.helped = true;
    this.emitTimer();
  }

  /**
   * The check behind Check & save: mistakes first, as the hint asks them;
   * otherwise the hint's verdict on the position, without showing a hint.
   *
   * A hint's refusal says whether it is a dead end (`isDeadEnd`), and that is
   * the whole question: a save is a position to come back to, and a dead end is
   * one the hint's own advice is to go back from. A search past its reach
   * settles nothing either way. A finished board, and one a stored plan still
   * leads on from, are not asked about, since the answer is already known.
   */
  check(): CheckVerdict {
    const verdict = this.checkBoard();
    if (verdict.kind !== "sound" && verdict.kind !== "out-of-reach") return verdict;
    return this.judgeLastMove() ? { ...verdict, judged: true } : verdict;
  }

  private checkBoard(): CheckVerdict {
    const mistakesChecked = this.game.findMistakes !== undefined;
    const count = this.findMistakes();
    if (count > 0) return { kind: "mistakes", count };
    const sound: CheckVerdict = { kind: "sound", mistakesChecked };
    if (!hasHint(this.game) || this.statusOf(this.state) === "solved") return sound;
    this.refreshActiveHint();
    if (this.activeHint) return sound;
    const result = this.askHint();
    if (result.ok) return sound;
    if (result.error === SEARCH_OUT_OF_REACH) return { kind: "out-of-reach" };
    if (!isDeadEnd(result.error)) return sound;
    this.showDeadEnd(result);
    return { kind: "dead-end", reason: result.error };
  }

  /**
   * The check's word on the last move, on a board with nothing wrong on it:
   * whether the game's deductions reach it from the position before it
   * (`Game.hint.judgeMove`), shown where a hint's step is until the next
   * transition. Nothing where the last thing done was not a move, or the
   * move made nothing a deduction makes. Says whether it judged.
   */
  private judgeLastMove(): boolean {
    const gesture = this.lastGesture;
    const judge = this.game.hint.judgeMove;
    if (gesture === null || !judge) return false;
    const move = this.moveLog[gesture.to - 1];
    if (move === undefined || move instanceof Restart) return false;
    const verdict = judge(
      this.history[gesture.from],
      this.history[gesture.to],
      this.ui,
    );
    if (verdict === null) return false;
    const { words, followed } = verdict;
    // The verdict answers the press just made, so it takes the displayed
    // hint's place; the plan is kept, and the next Hint shows its step.
    this.hintDisplayed = false;
    this.activeCheck = {
      followed,
      step: { move, rung: "check", explanation: words.text, words },
    };
    this.requestRedraw();
    this.emitStatusBar();
    return true;
  }

  /**
   * The hint's answer for the position on display: the game's proof that
   * nothing finishes from it, where it has one that names its cause
   * (`Game.hasNoSolution`), else the game's hint's plan. So a game states such
   * a proof once, for loading and for the hint alike, and its plan is asked
   * only about a position not proved dead.
   */
  private askHint(state: State = this.state): HintResult<Move> {
    const proof = this.game.hasNoSolution?.(state);
    if (typeof proof === "object") return proof;
    return this.game.hint.plan(state, this.aux, this.ui);
  }

  /** Take a refusal as the hint's word on this position: a dead end counts as
   * help, and its cause is marked when its words name one. */
  private showDeadEnd(result: HintResult<Move>): void {
    if (result.ok) return;
    if (isDeadEnd(result.error)) this.markHelped();
    if (!result.words) return;
    this.activeDeadEnd = result;
    this.requestRedraw();
  }

  /** Only an open panel asks for the reference, so a reference fetched is a
   * reference shown, and the board counts as helped. */
  getReference(): ReferenceModel | null {
    if (!this.game.reference) return null;
    const model = this.game.reference.model(this.state, this.ui);
    if (!this.helped) this.markHelped();
    return { ...model, hinted: this.displayedHintStep?.reference ?? [] };
  }

  selectReference(key: string | null): void {
    if (!this.game.reference) return;
    this.press = null;
    const made = this.game.reference.select(this.state, this.ui, key);
    if (made === null) return;
    if (made === UI_UPDATE) this.afterTransition();
    else this.playMove(made, false);
  }

  /** Advance the plan past its current step; the plan clears when the
   * last step completes. */
  private advanceHint(): void {
    if (!this.activeHint) return;
    this.activeHint.index += 1;
    if (this.activeHint.index >= this.activeHint.steps.length) {
      this.clearHint();
    }
  }

  /** Re-validate the stored plan against `state` (the state about to be
   * displayed) so a displayed step never references already-resolved
   * work — the engine-level "a displayed hint step is never stale"
   * guarantee. Drops no-longer-actionable parts of the current step via
   * the game's `hint.refreshStep`, advances past any step that is now
   * fully resolved, and clears the plan if it drains entirely. A game
   * without the hook is left untouched (its move types can't be
   * partially resolved by a sibling move's side effects). */
  private refreshActiveHint(state: State = this.state): void {
    if (!this.game.hint.refreshStep) return;
    // Bounded by the plan length: each iteration either settles on a
    // live step (returns) or advances the index by one.
    for (let guard = (this.activeHint?.steps.length ?? 0) + 1; guard > 0; guard--) {
      if (!this.activeHint) return;
      const step = this.currentHintStep;
      if (step === null) {
        this.clearHint();
        return;
      }
      const refreshed = this.game.hint.refreshStep(step, state);
      if (refreshed === null) {
        // Fully resolved by an earlier move's side effects — skip it.
        this.advanceHint();
        continue;
      }
      if (refreshed !== step) this.activeHint.steps[this.activeHint.index] = refreshed;
      return;
    }
  }

  /** Compute and store a fresh plan at index 0. Returns the error
   * message when no plan is available. */
  private computeHintPlan(): string | null {
    this.wayForward = null;
    if (!hasHint(this.game)) {
      return "This game does not support hints";
    }
    // The two refusals every game would otherwise owe, asked in this order
    // because a finished board is not a wrong one. The second promises a
    // highlight, so it is said only once the mistakes are on the overlay.
    if (this.statusOf(this.state) === "solved") return ALREADY_SOLVED;
    if (this.findMistakes() > 0) {
      this.wayForward = "clear";
      return FIX_MISTAKES_FIRST;
    }
    const result = this.askHint();
    if (!result.ok && result.error === DEDUCTION_EXHAUSTED) {
      // The refusal tells the player the tier allows positions that need trial
      // and error, which only an `Unreasonable` tier does. Anywhere else the
      // board was promised to solve by deduction, so the sentence would be
      // false and the board is a defect worth a report: thrown rather than
      // shown, with what it takes to reopen the board.
      if (!permitsSearch(this.game, this.boardParams)) {
        const tier = tierNameOf(this.game, this.boardParams);
        const promise =
          tier === null
            ? "the game has no tier that allows trial and error"
            : `the board's tier, ${tier}, does not allow trial and error`;
        throw new Error(
          `${this.game.id}: the hint ran out of deduction at move ${this.pos}, but ${promise} (${this.game.encodeParams(this.boardParams, true)}:${this.desc})`,
        );
      }
    }
    if (!result.ok) {
      this.showDeadEnd(result);
      this.wayForward = this.wayForwardFrom(result.error);
      return result.error;
    }
    if (result.steps.length === 0) return "Game returned an empty hint plan";
    this.activeHint = { steps: this.untilBrought(result.steps), index: 0 };
    this.advanceHintOnAnimationEnd = false;
    this.hintDisplayed = true;
    // Every displayed step comes from a plan made here, so this is the one
    // place a board can first be helped by a hint's step.
    this.markHelped();
    return null;
  }

  hintWayForward(): WayForward | null {
    return this.wayForward;
  }

  /** What applying the hint does after a game's refusal (`WAY_FORWARD`): a
   * dead end goes back to where the board can still be finished, and a sound
   * board the hint has no reasoned step on is given a piece of the answer. A
   * board with no one answer has nowhere to be led. */
  private wayForwardFrom(refusal: HintRefusal): WayForward | null {
    if (isDeadEnd(refusal)) return this.runStart() < this.pos ? "rewind" : null;
    if (
      refusal === DEDUCTION_EXHAUSTED ||
      refusal === SEARCH_OUT_OF_REACH ||
      refusal === NO_MOVE_WORTH_MAKING
    ) {
      return this.game.revealOne ? "reveal" : "solve";
    }
    return null;
  }

  /** Play the way forward the refusal on display named. */
  private goForward(way: WayForward): string | null {
    this.wayForward = null;
    switch (way) {
      case "clear":
        return this.clearMistakes();
      case "rewind":
        return this.rewind();
      case "reveal":
        return this.reveal();
      case "solve":
        return this.solve();
    }
  }

  /** Take every mistake off the board, as one step of Undo. */
  private clearMistakes(): string | null {
    const { findMistakes, clearMistakes } = this.game;
    if (!findMistakes || !clearMistakes) {
      throw new Error(`${this.game.id}: mistakes found with no clearMistakes`);
    }
    const moves = clearMistakes(this.state, findMistakes(this.state));
    let joins = false;
    for (const move of moves) {
      const next = this.game.executeMove(this.state, move);
      if (sameValue(this.state, next)) continue;
      this.commitMove(next, move, joins);
      joins = true;
    }
    const left = findMistakes(this.state).length;
    if (left > 0) {
      throw new Error(
        `${this.game.id}: clearMistakes left ${left} mistakes on the board (${this.game.encodeParams(this.boardParams, true)}:${this.desc})`,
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
      if ((this.game.findMistakes?.(s).length ?? 0) > 0) continue;
      const result = this.askHint(s);
      if (!result.ok && isDeadEnd(result.error)) continue;
      const solved = this.game.solve(this.history[0], s, this.aux);
      if (!solved.ok && solved.error === NO_SOLUTION_FROM_HERE) continue;
      return at;
    }
    return start;
  }

  /** The position this run of the board began at: 0, or just after the last
   * restart before the current position. */
  private runStart(): number {
    for (let at = this.pos - 1; at >= 0; at--)
      if (this.moveLog[at] instanceof Restart) return at + 1;
    return 0;
  }

  /** Undo back to {@link rewindTarget}; Redo puts the moves back. */
  private rewind(): string | null {
    const target = this.rewindTarget();
    while (this.pos > target) this.undo();
    this.markHelped();
    return null;
  }

  /** Put one element of the answer on the board (`Game.revealOne`), or the
   * whole answer where every element is already there. */
  private reveal(): string | null {
    const { solve, revealOne } = this.game;
    if (!solve || !revealOne)
      throw new Error(`${this.game.id}: reveal offered without revealOne`);
    const answer = solve(this.history[0], this.state, this.aux);
    if (!answer.ok) return answer.error;
    const solved = this.game.executeMove(this.state, answer.move);
    const move = revealOne(this.state, solved);
    if (move === null) return this.solve();
    const next = this.game.executeMove(this.state, move);
    const fail = (why: string): never => {
      throw new Error(
        `${this.game.id}: revealOne's move ${why} (${JSON.stringify(move)}, ${this.game.encodeParams(this.boardParams, true)}:${this.desc})`,
      );
    };
    if (sameValue(this.state, next)) fail("changes nothing");
    if ((this.game.findMistakes?.(next).length ?? 0) > 0) fail("makes a mistake");
    this.markHelped();
    this.commitMove(next, move);
    return null;
  }

  /** Settle bookkeeping after a move finishes animating (or applies
   * instantly in a game with no animation): advance past an
   * executed-hint step, and drop any plan once the board is solved. */
  private settleHint(): void {
    const before = this.displayedHintStep;
    if (this.advanceHintOnAnimationEnd) {
      this.advanceHintOnAnimationEnd = false;
      this.advanceHint();
      // Re-validate the now-current step before it is previewed during
      // the rest period — the executed move's side effects may have
      // resolved part or all of it (same guarantee as the manual path).
      this.refreshActiveHint();
      // Single-step mode (the Hint-button stepper): the move has landed,
      // so hide the (now-advanced) plan instead of previewing the next
      // step. The next `hint()` re-shows it — show/apply alternation, one
      // hint per press. Auto-play leaves this false and keeps the preview.
      if (this.hideHintAfterStep) {
        this.hideHintAfterStep = false;
        this.hintDisplayed = false;
      }
    }
    if (this.activeHint && this.statusOf(this.state) === "solved") {
      this.clearHint();
    }
    if (this.displayedHintStep !== before) this.emitStatusBar();
  }

  hint(look = false): string | null {
    // An executed step still animating has already been played, so the answer
    // is the step after it: settle it now, or its settle would hide the step
    // this press shows.
    if (this.advanceHintOnAnimationEnd) this.settleHint();
    if (this.activeHint) {
      // A valid plan is stored: re-validate it against the current state
      // (a kept plan's later step may have been resolved by a followed
      // move's side effects), then (re-)display its current step. Don't
      // recompute or advance otherwise — advancing is driven only by
      // moves (manual or executed), which is what makes "recompute only
      // when invalidated" hold for the manual flow. A plan hidden by a
      // manual step completion re-shows here: one hint per request.
      this.refreshActiveHint();
      if (this.activeHint) {
        this.hintDisplayed = true;
        this.lookFirst(look);
        this.emitStatusBar();
        this.requestRedraw();
        return null;
      }
      // The re-validation drained the whole plan (every remaining step
      // was already resolved) — fall through and recompute a fresh one.
    }
    const err = this.computeHintPlan();
    if (err) return err;
    this.lookFirst(look);
    this.clearAnimation();
    this.afterTransition();
    return null;
  }

  /** The displayed hint step (see {@link displayedHintStep}), exposed so the
   * render-scenario harness and tests can assert on the structured step rather
   * than only its draw ops, and walk a plan with `executeHint`. */
  activeHintStep(): HintStep<Move> | null {
    return this.displayedHintStep;
  }

  executeHint(hideAfter = false): string | null {
    // A previously executed step may still be animating (e.g. the
    // user outpaces the auto-play settle). Its move is already
    // applied to the state, so advance past it now rather than
    // replaying it.
    if (this.advanceHintOnAnimationEnd) this.settleHint();
    if (!this.activeHint) {
      // The refusal the last press showed, if this board is the one it was
      // about (any change drops it); else a plan, or a refusal, made now.
      const err = this.wayForward === null ? this.computeHintPlan() : null;
      const way = this.wayForward;
      if (way !== null) return this.goForward(way);
      if (err) return err;
    }
    const step = this.currentHintStep;
    if (step === null) return "Game returned an empty hint plan"; // unreachable
    // The executed step stays displayed through the slow-motion
    // animation (the banner describes the move in flight). On settle the
    // plan advances and, in auto-play (`hideAfter` false), the *next* step
    // is previewed during the rest period; in single-step mode
    // (`hideAfter` true, the Hint-button stepper) the plan is hidden so
    // the player gets one applied hint per press and asks again for more.
    this.hintDisplayed = true;
    this.hintLook = null;
    this.playHintGesture(step, hideAfter);
    return null;
  }

  /**
   * Play `step` as the player would: its gesture (`hintGesture`) is sent
   * through `interpretMove` as the frontend sends a tap, a drag or an
   * on-screen key, and each move that makes is judged by `GameHint.keepTrack`.
   * Moves on the way are committed as the player's own; the one that completes
   * the step is played in slow motion, and the plan advances when it settles (a
   * game with no move animation settles synchronously inside `afterTransition`).
   *
   * A gesture that makes a move off the step, presses a key the player has no
   * control for, or ends without completing the step is a defect in the game's
   * hint, and throws: the step asked for something the pointer does not do.
   */
  private playHintGesture(step: HintStep<Move>, hideAfter: boolean): void {
    const ds = this.drawState;
    if (ds === null) throw new Error(`${this.game.id}: a hint played with no board`);
    const gesture = hintGesture(this.game, this.state, this.ui, ds, step);
    const fail = (why: string): never => {
      throw new Error(
        `${this.game.id}: the hint's gesture ${why} ` +
          `(step "${step.explanation}", gesture ${JSON.stringify(gesture)}, ` +
          `${this.game.encodeParams(this.boardParams, true)}:${this.desc})`,
      );
    };
    if (gesture.length === 0) fail("is empty");

    const onScreen = new Set(this.requestKeys().map((k) => k.button));
    if (this.game.markAll) onScreen.add(MARK_ALL_BUTTON);
    let completed = false;
    let repaint = false;

    /** Send one input; `false` when the game declined it. */
    const send = (p: Point, button: number): boolean => {
      const uiBefore = copyUi(this.ui);
      const made = this.ask(ds, p, button);
      if (made === null && !this.changedWhatShows(uiBefore)) return false;
      if (made === null || made === UI_UPDATE) {
        repaint = true;
        return true;
      }
      const next = this.game.executeMove(this.state, made);
      // As for the player's own input: no step. A hint whose move changes
      // nothing therefore never completes, and is thrown below.
      if (this.leftAsItWas(this.state, next)) {
        repaint = true;
        return true;
      }
      if (completed) fail(`makes a move after completing its step`);
      const verdict = this.game.hint.keepTrack(made, step, this.state);
      if (verdict === "off") fail(`makes a move off its step: ${JSON.stringify(made)}`);
      if (verdict === "completed") {
        completed = true;
        this.advanceHintOnAnimationEnd = true;
        this.hideHintAfterStep = hideAfter;
        this.animation.armHint();
      }
      this.commitMove(next, made, false, this.broughtBy(this.state, next));
      repaint = false;
      return true;
    };

    for (const action of gesture) {
      if (action.kind === "key") {
        if (!onScreen.has(action.code)) {
          fail(`presses key ${action.code}, which no on-screen control sends`);
        }
        send({ x: 0, y: 0 }, action.code);
        continue;
      }
      const [press, dragged, release] =
        action.button === "primary"
          ? [LEFT_BUTTON, LEFT_DRAG, LEFT_RELEASE]
          : [RIGHT_BUTTON, RIGHT_DRAG, RIGHT_RELEASE];
      const from = action.kind === "click" ? action.at : action.from;
      // The frontend tracks a press only when the game took it; a declined one
      // gets its release at once, where it was pressed, and no drag.
      if (!send(from, press)) {
        send(from, release);
        continue;
      }
      if (action.kind === "drag") {
        for (const p of action.through ?? []) send(p, dragged);
        send(action.to, dragged);
        send(action.to, release);
      } else {
        send(from, release);
      }
    }
    if (!completed) fail("does not complete its step");
    // A release that only tidied the `Ui` after the move landed still has to
    // be seen; an animating move repaints every frame anyway. A key pressed
    // after it (Marks switched back off) is told to the app too, whose
    // controls show the `Ui`'s modes.
    if (repaint) {
      this.emitStateChange();
      if (!this.animating) this.requestRedraw();
    }
  }

  currentAnimationMs(): number {
    return this.animation.ms;
  }

  private afterTransition(): void {
    // Any transition (move/undo/redo/UI update/solve, and a hint
    // request) invalidates a displayed mistake overlay — the board has
    // changed, so the old "wrong here" marks no longer describe it.
    this.clearOverlays();
    if (this.boardId !== this.announcedId) this.emitIdChange();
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
    if (this.moveAtRest) this.settleHint();
    if (!this.animating) this.requestRedraw();
    this.syncTimer();
  }

  // --- animation (mirrors midend.c) --------------------------------

  /** Arm animation/flash for a state transition. The game decides the
   * durations of its move and of a flash of its own, via `animLength` and
   * `flashLength`; absent ⇒ 0 ⇒ no animation (the transition just paints its
   * final state). A win's flash is the engine's, the same in every game. */
  private setupAnimation(prev: State, next: State, dir: number): void {
    this.animation.begin(
      prev,
      dir,
      this.game.animLength?.(prev, next, dir, this.ui) ?? 0,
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
    if (this.prefs.merge(values)) this.syncTimer();
    if (this.history.length > 0) {
      this.applyPrefs();
      // A hint plan is built from the board *and* the preferences (how a hint
      // pencils in, whether a placement's cull is taught), so a plan stored
      // under the old values would go on teaching them after the player
      // changed them. The next Hint builds afresh.
      if (this.activeHint !== null) {
        this.clearHint();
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
    this.press = null;
    this.prefs.applyTo(this.ui);
  }

  /** The game's palette against `defaultBackground` — the host's color, which
   * `resolvePalette` shifts off the extremes before the game sees it, so every
   * game's board sits at one tone whether or not its own `colors()` calls
   * `mkhighlight`. */
  getColorPalette(defaultBackground: Color): Color[] {
    return resolvePalette(this.game, defaultBackground);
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
  darkPalette(defaultBackground: Color): Record<number, Color> {
    const out: Record<number, Color> = {};
    resolvePalette(this.game, defaultBackground).forEach((color, i) => {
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
      pos: this.pos,
      record: this.runRecord,
      ui: this.ui,
    });
  }

  loadGame(data: Uint8Array): string | null {
    return this.load(data, null, []);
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
    const { env, params, stateDesc, loaded, restarts, deMove } = opened.save;
    const left = this.boardLeft();
    // A save pins the tier its board was labeled at, which a build that
    // mislabeled the board got wrong; `withBoardTier` checks it.
    this.chosen.params = this.withBoardTier(env.params, params, env.desc);
    const prior = this.before;
    const serial = serials[0] ?? this.boards + 1;
    this.replaying = true;
    try {
      this.startFrom(
        this.chosen.params,
        stateDesc,
        this.stateZero(params, stateDesc, loaded),
        left,
        undefined,
        serial,
        prior,
      );
      let run = 0;
      env.moves.forEach((raw, at) => {
        const far = restarts.get(at);
        if (far === undefined) this.applyMove(deMove(raw));
        else this.restart(new Restart(far, serials[++run] ?? ++this.boards));
      });
    } catch (e) {
      this.replaying = false;
      // A save is untrusted input: its `moves` are `unknown[]`, *cast* to
      // `Move` rather than parsed, so a move written by a different build
      // reaches `executeMove` looking well-typed and can come back with no
      // state at all (`commitMove` refuses it rather than letting it into
      // `history`). Rewind to the saved game's opening position — a real,
      // drawable board with the right params and desc — and report. Anything
      // that leaves a half-replayed history strands the player on a board
      // that throws on every repaint, which is the bug this replaced.
      this.startFrom(
        this.chosen.params,
        stateDesc,
        this.game.newState(this.chosen.params, stateDesc),
        left,
        undefined,
        serial,
        prior,
      );
      return `Could not restore this saved game: ${(e as Error).message}`;
    } finally {
      this.replaying = false;
    }
    // A loaded game's last move was made in another sitting.
    this.lastGesture = null;
    // The replay made every step as a player's, which drops the boards after.
    if (kept !== null) ({ before: this.before, after: this.after } = kept);
    const joined = new Set(env.joined);
    this.joined = this.moveLog.map((_, at) => joined.has(at));
    this.pos = Math.min(env.pos, this.history.length - 1);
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
      // From the first move of the run, as from a new board's.
      this.run.last > this.run.first &&
      this.currentStatus() === "ongoing" &&
      !(this.game.timerHolds?.(this.state) ?? false)
    );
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

  timer(tplus: number): void {
    if (this.timerRunning()) {
      this.timerElapsed += tplus;
      this.emitTimer();
    }
    if (this.animating) {
      const wasMoving = !this.moveAtRest;
      this.animation.advance(tplus);
      // The move has landed, whatever flash is still to play.
      if (this.moveAtRest) {
        this.settleHint();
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
      hint: this.drawnHintStep ?? undefined,
      mistakes: this.activeMistakes ?? undefined,
      deadEnd: this.activeDeadEnd ?? undefined,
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
    const step = this.drawnHintStep;
    const hint =
      typeof hidden === "number" && step?.words
        ? { ...step, words: step.words.withoutMarksOf(hidden) }
        : step;
    const ui = this.uiTheKeysActIn();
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
      mistakes: this.activeMistakes ?? undefined,
      deadEnd: this.activeDeadEnd ?? undefined,
    });
    dr.endDraw();
  }

  /** See {@link NotifyStatusBarChange.movedMarks}. Read off what the game
   * draws, so no game says which of its marks ride: a reference's marks are
   * still where the same calls draw them at two points of the move. */
  private findMovedMarks(): number[] {
    const refs = this.hintLooking() ? [] : (this.narratedStep?.words?.refs ?? []);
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
    const ringInk = resolvePalette(this.game, [1, 1, 1]).length - 2;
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
    return this.drawnHintStep?.words?.refs.length ?? 0;
  }

  /** A copy of the Ui, with the cursor shown if the last input taken hid it:
   * a digit placed at the cursor acted there, though it put the cursor away. */
  private uiTheKeysActIn(): Ui {
    const ui = copyUi(this.ui);
    const cursor = this.cursorHiddenIn === this.ui ? cursorOf(ui) : null;
    if (cursor) cursor.visible = true;
    return ui;
  }

  keysActIn(): Rect | "cursor" | null {
    const { game, state, drawState: ds, currentTileSize: ts } = this;
    if (ds === null) return null;
    const ui = this.uiTheKeysActIn();
    const about = ({ x, y }: Point): Rect => ({
      x: x - ts / 2,
      y: y - ts / 2,
      w: ts,
      h: ts,
    });
    if (game.keysActAt) {
      const at = game.keysActAt(state, ui, ds);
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
      canUndo: this.pos > 0 || this.before.length > 0,
      canRedo: this.pos < this.history.length - 1 || this.after.length > 0,
      board: begun instanceof Restart ? begun.serial : this.serial,
      boardBefore: other(first > 0, this.before.length > 0),
      boardAfter: other(last < this.moveLog.length, this.after.length > 0),
      hasPencilMarks: this.hasPencilMarks(),
      // Read off the flag {@link takesNotes} keys the Marks key on, so the key
      // and its state cannot disagree about which games have the mode.
      pencilMode: (this.ui as { pencilMode?: unknown } | null)?.pencilMode === true,
      ...(this.game.uiCodec ? { uiState: this.game.uiCodec.encode(this.ui) } : {}),
      ...(this.game.reference
        ? { referenceWatch: this.game.reference.watches(this.ui) }
        : {}),
      ...(this.game.keyStatus ? { keyStatus: this.game.keyStatus(this.state) } : {}),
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

  private emitStatusBar(): void {
    // The notification carries both the status-bar text and the hint banner.
    // A game may want the banner without a status bar (Range), so a
    // hint-capable game always emits, letting its explanation appear and
    // clear; only a game with neither is skipped.
    if (!this.game.statusbarText && !hasHint(this.game)) return;
    // The completion words are the engine's, read off the two facts it holds
    // (the board's status and whether the solver was used), so they are the
    // same words in every game that has a status bar.
    const text = this.game.statusbarText
      ? completionStatus(
          this.statusOf(this.state) === "solved",
          this.cheated,
          this.game.statusbarText(this.state, this.ui),
        )
      : "";
    const looking = this.hintLooking();
    const words = looking ? undefined : this.narratedStep?.words;
    const check =
      this.displayedHintStep === null && this.activeCheck !== null
        ? this.activeCheck.followed
          ? ("followed" as const)
          : ("unforced" as const)
        : undefined;
    this.saidMoved = this.findMovedMarks();
    this.emit({
      type: "status-bar-change",
      statusBarText: text,
      activeHintExplanation: looking ? LOOK_HERE : this.narratedStep?.explanation,
      ...(check === undefined ? {} : { activeCheck: check }),
      activeHintSpans: words && {
        light: words.spansIn("light"),
        dark: words.spansIn("dark"),
      },
      activeHintMarks: words && [...this.hintReferenceNames()],
      hintShown: this.hintShown(),
      movedMarks: this.saidMoved,
      hintJourney: this.hintJourney(),
    });
  }

  /**
   * Where the displayed step sits in its journey, and how long the journey is;
   * `undefined` when no hint is displayed.
   *
   * A journey is one deduction firing (`engine-hints`, "One deduction firing is
   * one journey"): a first step plus every following step flagged
   * `continuesPrevious`. It is **derived from a flag the game already sets for
   * its own reasons**, so a game that never groups its steps reports length 1.
   */
  private hintJourney(): { index: number; length: number } | null {
    const plan = this.activeHint;
    if (plan === null || this.displayedHintStep === null) return null;
    let first = plan.index;
    while (first > 0 && plan.steps[first].continuesPrevious === true) first--;
    let last = plan.index;
    while (
      last + 1 < plan.steps.length &&
      plan.steps[last + 1].continuesPrevious === true
    ) {
      last++;
    }
    return { index: plan.index - first + 1, length: last - first + 1 };
  }
}
