import {
  type Game,
  type HintStep,
  UI_UPDATE,
  type UiUpdate,
} from "../contract/game.ts";
import type { KeyLabel, Point } from "../contract/types.ts";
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
import { sameShown, sameValue } from "./same-value.ts";
import { copyUi, restoreUi } from "./ui-snapshot.ts";

/**
 * `button` with the right button read as the left, for a game with no
 * secondary action (`Game.ignoresSecondaryButton`): a mouse's right click
 * plays as a left click, and the game never sees a button it has nothing for.
 * A pointer press carries no modifier bits, so the three codes are compared
 * whole.
 */
function asPrimary(button: number): number {
  if (button === RIGHT_BUTTON) return LEFT_BUTTON;
  if (button === RIGHT_DRAG) return LEFT_DRAG;
  if (button === RIGHT_RELEASE) return LEFT_RELEASE;
  return button;
}

/** A pointer button's press, drag and release. */
interface PointerButtons {
  readonly press: number;
  readonly drag: number;
  readonly release: number;
}

const BUTTONS_OF = new Map<number, PointerButtons>([
  [LEFT_BUTTON, { press: LEFT_BUTTON, drag: LEFT_DRAG, release: LEFT_RELEASE }],
  [RIGHT_BUTTON, { press: RIGHT_BUTTON, drag: RIGHT_DRAG, release: RIGHT_RELEASE }],
]);

/** Where a scratch gesture left the board and the `Ui`. */
interface Outcome<State, Ui> {
  readonly state: State;
  readonly ui: Ui;
}

/** The keyboard cursor `ui` holds, or `null` in a game with none
 * (`cursor-vocabulary.test.ts` keeps every game's under this name). */
export function cursorOf(ui: unknown): { visible: boolean } | null {
  const cursor = (ui as { cursor?: { visible?: unknown } } | null)?.cursor;
  return typeof cursor?.visible === "boolean" ? (cursor as { visible: boolean }) : null;
}

/** What an {@link InputSession} reads of the board in play, and has the midend
 * do. `Kept` is the history as a press keeps it, opaque here. */
export interface InputHost<State, Move, Ui, DrawState, Kept> {
  state(): State;
  ui(): Ui;
  /** Null before the first board. */
  drawState(): DrawState | null;
  /** A draw state of its own for `state`, at the tile size in play, that no
   * frame is painted from. */
  scratchDrawState(state: State): DrawState;
  /** The tile size in play, in the board's pixels. */
  tileSize(): number;
  /** What a frame of `state` and `ui` at rest draws, as its calls to compare
   * (`CallLog`), drawn whole on a draw state of its own. */
  printed(state: State, ui: Ui): string;
  /** The keys the game asks for on the board in play. */
  gameKeys(): KeyLabel[];
  /** The keys the player has a control for. */
  onScreenKeys(): KeyLabel[];
  keepHistory(): Kept;
  /** The position the kept history was at. */
  stateIn(kept: Kept): State;
  /** Put the kept history back, where a move has replaced it since. */
  restoreHistory(kept: Kept): void;
  /** Play `move` as the player's own, joined to the step before it where
   * `joins`. False where it left the board as it was. */
  playMove(move: Move, joins: boolean): boolean;
  /** Commit a move of the hint's gesture, `next` the position it leaves.
   * `completing` is given where it is the one that completes the step. */
  commitHintMove(
    next: State,
    move: Move,
    completing: { hideAfter: boolean } | null,
  ): void;
  /** The `Ui` changed in place, with no history entry. */
  uiUpdated(): void;
  requestRedraw(): void;
  emitStateChange(): void;
  animating(): boolean;
  clearAnimation(): void;
  /** Where the board is, for an error a player can report. */
  boardId(): string;
}

type HintGestureAction = ReturnType<typeof hintGesture>[number];

/** One hint step as it is being played. */
interface StepPlay<Move, DrawState> {
  readonly ds: DrawState;
  readonly step: HintStep<Move>;
  readonly hideAfter: boolean;
  /** The keys the player had a control for as the step began. */
  readonly onScreen: ReadonlySet<number>;
  /** Whether the move that completes the step has been made. */
  completed: boolean;
  /** Whether the `Ui` has changed since the last move was committed. */
  repaint: boolean;
  fail(why: string): never;
}

/** What a pointer press found, kept so a cancel can put it back. */
interface OpenPress<Ui, Kept> {
  ui: Ui;
  kept: Kept;
}

/**
 * The player's input to the game in play: the pointer press and gesture that
 * are open, what each input is answered with, and the hint's steps played as
 * input. It holds no history: a move goes to the midend to be recorded.
 */
export class InputSession<Params, State, Move, Ui, DrawState, Kept> {
  /** The pointer press whose gesture is still open, or null. Dropped at the
   * release, and whenever anything but the gesture's own pointer events
   * replaces the state or writes the `Ui`: what it holds would then put back
   * a board or a preference that is no longer the one in play. */
  private press: OpenPress<Ui, Kept> | null = null;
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

  constructor(
    private readonly game: Game<Params, State, Move, Ui, DrawState>,
    private readonly host: InputHost<State, Move, Ui, DrawState, Kept>,
  ) {}

  /** Something other than the gesture wrote the `Ui`: the open press no
   * longer holds what a cancel should put back. */
  dropPress(): void {
    this.press = null;
  }

  /**
   * The state was replaced — reconcile the `Ui` with it.
   *
   * First the engine's own. **A replacement from outside the player's input
   * ends the pointer gesture in flight**, whatever fields a game holds it in:
   * the `Ui` goes back to the copy taken at the press, so no preview of the
   * gesture is left, and the rest of its events reach no game
   * ({@link process}). The moves the gesture made stay, being part of the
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
  stateReplaced(prev: State | null, next: State): void {
    const ui = this.host.ui();
    const press = this.press;
    this.press = null;
    if (!this.inInput) {
      if (this.gesture === "open") this.gesture = "ended";
      if (press !== null && prev !== null) {
        restoreUi(ui, press.ui);
        const pressedOn = this.host.stateIn(press.kept);
        if (pressedOn !== prev) this.game.changedState?.(ui, pressedOn, prev);
      }
      // A sweep is kept beside the `Ui` and not in it, so it is ended by name.
      endSweep(ui);
    }
    cancelDrags(ui);
    this.game.changedState?.(ui, prev, next);
  }

  /** See `EngineCore.processInput`. */
  process(x: number, y: number, rawButton: number): boolean {
    // No board, no drawstate, nothing to interpret against. The app does not
    // send input before a game exists; this is what makes `interpretMove`'s
    // non-null `ds` true rather than merely usually-true.
    if (this.host.drawState() === null) return false;

    const button = this.game.input.ignoresSecondaryButton
      ? asPrimary(rawButton)
      : rawButton;
    const pointer = stripModifiers(button);
    if (isMouseDown(pointer)) {
      this.press = { ui: copyUi(this.host.ui()), kept: this.host.keepHistory() };
      this.gesture = "open";
    } else if (this.gesture === "ended") {
      // The board was replaced under this gesture: what is left of it was
      // aimed at a board that is gone.
      if (isMouseRelease(pointer)) this.gesture = "none";
      if (isMouseRelease(pointer) || isMouseDrag(pointer)) return false;
    }
    const press = this.press;
    const cursorShown = cursorOf(this.host.ui())?.visible === true;
    this.inInput = true;
    let consumed: boolean;
    try {
      consumed = this.interpret(x, y, button);
    } finally {
      this.inInput = false;
    }
    if (consumed) {
      const ui = this.host.ui();
      const hid = cursorShown && cursorOf(ui)?.visible === false;
      this.cursorHiddenIn = hid ? ui : null;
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

  /**
   * Whether a drag of the open press, from `from` along the line to `to` and
   * released anywhere on it, would leave the board and what the `Ui` shows as
   * a tap does: at `from`, or where it is released (a game whose tap follows
   * the finger until it lifts), or none (one whose tap is canceled by sliding
   * off). A drag there means nothing a tap does not, and the frontend may take
   * it to move the view. False with no press open.
   *
   * Asked of a scratch session over the board and a copy of the `Ui` as the
   * press found them, so the board in play, its history and its frame are
   * never touched. Each release point, every half tile, is a gesture of its
   * own from the press: a game may answer a release by where it lands.
   */
  dragAddsNothing(from: Point, to: Point, button: number): boolean {
    const press = this.press;
    if (press === null) return false;
    const buttons = BUTTONS_OF.get(button);
    if (buttons === undefined) return false;
    const start = this.host.stateIn(press.kept);
    const ds = this.host.scratchDrawState(start);
    const outcome = (at: Point, path: readonly Point[]) =>
      this.played(start, press.ui, ds, buttons, at, path);
    const tap = outcome(from, []);
    const before = { state: start, ui: press.ui };
    // A `Ui` may keep what no frame shows, such as where the pointer was
    // last, so two that differ are asked what they draw.
    const prints = new Map<Outcome<State, Ui>, string>();
    const printOf = (o: Outcome<State, Ui>) => {
      const known = prints.get(o);
      if (known !== undefined) return known;
      const print = this.host.printed(o.state, o.ui);
      prints.set(o, print);
      return print;
    };
    const same = (a: Outcome<State, Ui>, b: Outcome<State, Ui>) =>
      sameValue(a.state, b.state) &&
      (sameShown(a.ui, b.ui) || printOf(a) === printOf(b));
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const step = Math.max(1, this.host.tileSize() / 4);
    const at = (d: number) => ({
      x: Math.round(from.x + ((to.x - from.x) * d) / length),
      y: Math.round(from.y + ((to.y - from.y) * d) / length),
    });
    const path: Point[] = [];
    for (let d = step; d < length + step; d += step) {
      path.push(at(Math.min(d, length)));
      // A release every half tile, and at the end of the line.
      if (path.length % 2 === 1 && d < length) continue;
      const dragged = outcome(from, path);
      if (same(dragged, tap) || same(dragged, before)) continue;
      const end = path[path.length - 1];
      if (!same(dragged, outcome(end, []))) return false;
    }
    return true;
  }

  /** What a press at `from`, drags along `path` and a release at its end (or
   * at `from`) leave, played on a scratch session from `state` and a copy of
   * `ui`. */
  private played(
    state: State,
    ui: Ui,
    ds: DrawState,
    buttons: PointerButtons,
    from: Point,
    path: readonly Point[],
  ): Outcome<State, Ui> {
    const host = this.host;
    const game = this.game;
    const out = { state, ui: copyUi(ui) };
    const scratch: InputSession<unknown, State, Move, Ui, DrawState, State> =
      new InputSession(game as Game<unknown, State, Move, Ui, DrawState>, {
        state: () => out.state,
        ui: () => out.ui,
        drawState: () => ds,
        scratchDrawState: (s) => host.scratchDrawState(s),
        tileSize: () => host.tileSize(),
        printed: (s, u) => host.printed(s, u),
        gameKeys: () => host.gameKeys(),
        onScreenKeys: () => host.onScreenKeys(),
        keepHistory: () => out.state,
        stateIn: (kept) => kept,
        restoreHistory: (kept) => {
          out.state = kept;
        },
        playMove: (move) => {
          const prev = out.state;
          const next = game.executeMove(prev, move);
          const changed = !sameValue(prev, next);
          if (changed) out.state = next;
          scratch.stateReplaced(prev, next);
          return changed;
        },
        commitHintMove: () => {
          throw new Error("dragAddsNothing: no hint is played on a scratch board");
        },
        uiUpdated: () => {},
        requestRedraw: () => {},
        emitStateChange: () => {},
        animating: () => false,
        clearAnimation: () => {},
        boardId: () => host.boardId(),
      });
    scratch.process(from.x, from.y, buttons.press);
    for (const p of path) scratch.process(p.x, p.y, buttons.drag);
    const end = path.at(-1) ?? from;
    scratch.process(end.x, end.y, buttons.release);
    return out;
  }

  /** See `EngineCore.cancelPress`. */
  cancel(): boolean {
    const press = this.press;
    if (press === null) return false;
    this.press = null;
    this.gesture = "none";
    this.host.restoreHistory(press.kept);
    const ui = this.host.ui();
    restoreUi(ui, press.ui);
    // A sweep is kept beside the `Ui` and not in it, so it is ended by name.
    endSweep(ui);
    this.host.clearAnimation();
    this.host.uiUpdated();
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
    const state = this.host.state();
    if (button === MARK_ALL_BUTTON) return markAll?.(state) ?? null;
    if (markAll && isMarkAllLetter(stripModifiers(button)) && !this.keypadHasM())
      return markAll(state);
    return this.game.interpretMove(state, this.host.ui(), ds, p, button);
  }

  private keypadHasM(): boolean {
    return this.host.gameKeys().some((k) => isMarkAllLetter(k.button));
  }

  /**
   * Whether an input the game answered "nothing happened" to changed what its
   * `Ui` shows, which makes it a UI-only change whatever the answer: the input
   * is claimed and the transition announced. No game writes anything for
   * this, and none can change the frame under an input it leaves unclaimed.
   */
  private changedWhatShows(uiBefore: Ui): boolean {
    return !sameShown(uiBefore, this.host.ui());
  }

  /** Hand one input to the game and act on its answer. */
  private interpret(x: number, y: number, button: number): boolean {
    const drawState = this.host.drawState();
    if (drawState === null) return false;
    const ui = this.host.ui();

    // A press opens its own drag or none: one left open by a release the
    // game never saw ends here.
    const pointer = stripModifiers(button);
    if (isMouseDown(pointer)) {
      endSweep(ui);
      this.gestureRecorded = false;
    }

    const uiBefore = copyUi(ui);
    const offer = (b: number) => this.ask(drawState, { x, y }, b);
    // A game that reads Shift on a key answers the first offer. One that does
    // not declines it, and is asked about the key alone.
    const bare = withoutShift(button);
    const shifted = offer(button);
    const move = shifted === null && bare !== null ? offer(bare) : shifted;
    // Only a drag event carries a drag on; anything else but its press ends it.
    const dragging = isMouseDrag(pointer);
    const joins = dragging && sweepContinues(ui) && this.gestureRecorded;
    if (!dragging && !isMouseDown(pointer)) endSweep(ui);
    if (move === null && !this.changedWhatShows(uiBefore)) {
      // Not claimed. A `Ui` changed only in what it keeps unseen is painted
      // all the same: the frame on screen is never one the `Ui` has moved on
      // from, whatever a game paints from.
      if (!sameValue(uiBefore, ui)) this.host.requestRedraw();
      return false;
    }
    if (move === null || move === UI_UPDATE) {
      this.host.uiUpdated();
      return true;
    }
    this.playOwn(move, joins);
    // One pointer event can pass over several targets: ask again until it has
    // no more.
    if (dragging && sweepPending(this.host.ui())) this.interpret(x, y, button);
    return true;
  }

  /** Play `move` as the player's own: from their input, or from a control
   * beside the board. */
  playOwn(move: Move, joins: boolean): void {
    if (this.host.playMove(move, joins)) this.gestureRecorded = true;
  }

  /**
   * Play `step` as the player would: its gesture (`hintGesture`) is sent
   * through `interpretMove` as the frontend sends a tap, a drag or an
   * on-screen key, and each move that makes is judged by `GameHint.keepTrack`.
   * Moves on the way are committed as the player's own; the one that completes
   * the step is committed as such, to be played in slow motion.
   *
   * A gesture that makes a move off the step, presses a key the player has no
   * control for, or ends without completing the step is a defect in the game's
   * hint, and throws: the step asked for something the pointer does not do.
   */
  playStep(step: HintStep<Move>, hideAfter: boolean): void {
    const ds = this.host.drawState();
    if (ds === null) throw new Error(`${this.game.id}: a hint played with no board`);
    const gesture = hintGesture(this.game, this.host.state(), this.host.ui(), ds, step);
    const play: StepPlay<Move, DrawState> = {
      ds,
      step,
      hideAfter,
      onScreen: new Set(this.host.onScreenKeys().map((k) => k.button)),
      completed: false,
      repaint: false,
      fail: (why) => {
        throw new Error(
          `${this.game.id}: the hint's gesture ${why} ` +
            `(step "${step.explanation}", gesture ${JSON.stringify(gesture)}, ` +
            `${this.host.boardId()})`,
        );
      },
    };
    if (gesture.length === 0) play.fail("is empty");
    for (const action of gesture) this.perform(play, action);
    if (!play.completed) play.fail("does not complete its step");
    // A release that only tidied the `Ui` after the move landed still has to
    // be seen; an animating move repaints every frame anyway. A key pressed
    // after it (Marks switched back off) is told to the app too, whose
    // controls show the `Ui`'s modes.
    if (play.repaint) {
      this.host.emitStateChange();
      if (!this.host.animating()) this.host.requestRedraw();
    }
  }

  /** Send the events of one action of a hint's gesture. */
  private perform(play: StepPlay<Move, DrawState>, action: HintGestureAction): void {
    if (action.kind === "key") {
      this.pressKey(play, action.code);
      return;
    }
    const [press, dragged, release] =
      action.button === "primary"
        ? [LEFT_BUTTON, LEFT_DRAG, LEFT_RELEASE]
        : [RIGHT_BUTTON, RIGHT_DRAG, RIGHT_RELEASE];
    const from = action.kind === "click" ? action.at : action.from;
    // The frontend tracks a press only when the game took it; a declined one
    // gets its release at once, where it was pressed, and no drag.
    if (!this.send(play, from, press) || action.kind !== "drag") {
      this.send(play, from, release);
      return;
    }
    for (const p of action.through ?? []) this.send(play, p, dragged);
    this.send(play, action.to, dragged);
    this.send(play, action.to, release);
  }

  private pressKey(play: StepPlay<Move, DrawState>, code: number): void {
    const onScreen =
      (code === MARK_ALL_BUTTON && this.game.markAll !== undefined) ||
      play.onScreen.has(code);
    if (!onScreen) play.fail(`presses key ${code}, which no on-screen control sends`);
    this.send(play, { x: 0, y: 0 }, code);
  }

  /** Send one input of a hint's gesture; `false` when the game declined it. */
  private send(play: StepPlay<Move, DrawState>, p: Point, button: number): boolean {
    const uiBefore = copyUi(this.host.ui());
    const made = this.ask(play.ds, p, button);
    if (made === null && !this.changedWhatShows(uiBefore)) return false;
    if (made === null || made === UI_UPDATE) {
      play.repaint = true;
      return true;
    }
    const prev = this.host.state();
    const next = this.game.executeMove(prev, made);
    // As for the player's own input: no step, and the `Ui` settled as after
    // one. A hint whose move changes nothing therefore never completes.
    if (sameValue(prev, next)) {
      this.stateReplaced(prev, next);
      play.repaint = true;
      return true;
    }
    if (play.completed) play.fail(`makes a move after completing its step`);
    const verdict = this.game.hint.keepTrack(made, play.step, prev);
    if (verdict === "off")
      play.fail(`makes a move off its step: ${JSON.stringify(made)}`);
    const completes = verdict === "completed";
    if (completes) play.completed = true;
    this.host.commitHintMove(
      next,
      made,
      completes ? { hideAfter: play.hideAfter } : null,
    );
    play.repaint = false;
    return true;
  }

  /** A copy of the Ui, with the cursor shown if the last input taken hid it:
   * a digit placed at the cursor acted there, though it put the cursor away. */
  uiTheKeysActIn(): Ui {
    const live = this.host.ui();
    const ui = copyUi(live);
    const cursor = this.cursorHiddenIn === live ? cursorOf(ui) : null;
    if (cursor) cursor.visible = true;
    return ui;
  }
}
