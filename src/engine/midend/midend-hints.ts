import { permitsSearch, tierNameOf } from "../contract/difficulty.ts";
import {
  type ActiveHint,
  type Game,
  type HintResult,
  type HintStep,
  hasHint,
  type SolveResult,
} from "../contract/game.ts";
import {
  ALREADY_SOLVED,
  DEDUCTION_EXHAUSTED,
  FIX_MISTAKES_FIRST,
  type HintRefusal,
  isDeadEnd,
  type MarkedDeadEnd,
  NO_MOVE_WORTH_MAKING,
  SEARCH_OUT_OF_REACH,
  type WayForward,
} from "../contract/hint-refusal.ts";
import { type MarkRole, markKeys } from "../contract/hint-words.ts";
import type { CheckVerdict, GameStatus } from "../contract/types.ts";

/** What a {@link HintSession} reads of the board in play, and tells the midend. */
export interface HintHost<Params, State, Move, Ui> {
  state(): State;
  ui(): Ui;
  /** The game's own Solve from `state`, or null where it has none. */
  solve(state: State): SolveResult<Move> | null;
  /** The game's own plan for `state`. */
  plan(state: State): HintResult<Move>;
  params(): Params;
  desc(): string;
  /** The position in the history, and the one this run of the board began at. */
  pos(): number;
  runStart(): number;
  stateAt(pos: number): State;
  statusOf(s: State): GameStatus;
  /** `steps` as far as one plan may run under the player's preferences. */
  planOf(steps: HintStep<Move>[]): HintStep<Move>[];
  markHelped(): void;
  requestRedraw(): void;
  emitStatusBar(): void;
}

const UNSETTLED: CheckVerdict = { kind: "unsettled" };

/**
 * What the player is being told about the board: the stored hint plan and
 * whether its step is on display, a refusal's marks and its way forward, the
 * mistake overlay, a check's verdict on the last move and a solved example's
 * callout. It plays no move and holds no history: the midend does both.
 */
export class HintSession<Params, State, Move, Ui, DrawState> {
  /** The stored hint plan; `steps[index]` is its current step.
   * Invariant: when non-null, `index < steps.length` (advancing past
   * the last step clears the plan instead). */
  private plan: ActiveHint<Move> | null = null;
  private advanceOnAnimationEnd = false;
  /** Single-step mode: when an executed step settles, hide the plan
   * instead of previewing the next step. */
  private hideAfterStep = false;
  /** Whether the stored plan's current step is on display. Manual
   * play shows one hint per request: completing a step manually
   * advances the plan but hides it until the next request.
   * Auto-play keeps the display on through its settle-advance so
   * back-to-back steps preview naturally. */
  private shownStep = false;
  /** The reference of the narrated step's words whose marks are hidden, and
   * that step drawn without them. Kept with the step it was set on, so it
   * ends when another step, or none, is narrated. */
  private hidden: {
    step: HintStep<Move>;
    index: number;
    drawn: HintStep<Move>;
  } | null = null;
  /** The displayed step shown only where to look, and that step drawn so.
   * Kept with the step, as {@link hidden} is. */
  private look: { step: HintStep<Move>; drawn: HintStep<Move> } | null = null;
  /** The mistake overlay on display (game-specific highlight data), or null.
   * Never in game state and never persisted; shown until the next
   * transition. */
  private shownMistakes: readonly unknown[] | null = null;
  /** The refusal whose words mark its cause, while it is the answer on
   * display. */
  private shownDeadEnd: MarkedDeadEnd | null = null;
  /** What applying the hint does after the refusal on display. */
  private way: WayForward | null = null;
  /** A check's verdict on the last move, painted and narrated as a displayed
   * step is while no step is displayed. */
  private checked: { step: HintStep<Move>; followed: boolean } | null = null;
  /** The callout picked on a solved example, painted and narrated as a step
   * is. */
  private callout: HintStep<Move> | null = null;
  /** A number for each step object shown, so that a step refreshed into
   * another object, or another step, reads as another. */
  private readonly shownIds = new WeakMap<HintStep<Move>, number>();
  private nextShownId = 0;

  constructor(
    private readonly game: Game<Params, State, Move, Ui, DrawState>,
    private readonly host: HintHost<Params, State, Move, Ui>,
  ) {}

  // --- what is on display ------------------------------------------

  get hasPlan(): boolean {
    return this.plan !== null;
  }

  /** The stored plan's current step, displayed or not: what
   * `hint.keepTrack` classifies moves against. */
  get currentStep(): HintStep<Move> | null {
    return this.plan?.steps[this.plan.index] ?? null;
  }

  /** The plan's current step while it is on display. */
  get displayedStep(): HintStep<Move> | null {
    return this.shownStep ? this.currentStep : null;
  }

  /** What the words under the board narrate: the displayed hint step, or
   * where none is, a check's verdict on the last move or a callout. */
  get narratedStep(): HintStep<Move> | null {
    return this.displayedStep ?? this.checked?.step ?? this.callout ?? null;
  }

  /** The step as `redraw` paints it: where to look only, or without the hidden
   * reference's marks. */
  get drawnStep(): HintStep<Move> | null {
    return this.displayedLook ?? this.displayedHidden?.drawn ?? this.narratedStep;
  }

  get mistakes(): readonly unknown[] | null {
    return this.shownMistakes;
  }

  get deadEnd(): MarkedDeadEnd | null {
    return this.shownDeadEnd;
  }

  get wayForward(): WayForward | null {
    return this.way;
  }

  /** Whether the narrated step is a check's verdict, and which. */
  get narratedCheck(): "followed" | "unforced" | null {
    if (this.displayedStep !== null || this.checked === null) return null;
    return this.checked.followed ? "followed" : "unforced";
  }

  /** The hidden reference of the narrated step, ending one left on a step
   * no longer narrated. */
  private get displayedHidden(): { index: number; drawn: HintStep<Move> } | null {
    if (this.hidden !== null && this.hidden.step !== this.narratedStep)
      this.hidden = null;
    return this.hidden;
  }

  /** The displayed step as where to look shows it, ending one left on a step
   * no longer displayed. */
  private get displayedLook(): HintStep<Move> | null {
    if (this.look !== null && this.look.step !== this.displayedStep) this.look = null;
    return this.look?.drawn ?? null;
  }

  get looking(): boolean {
    return this.displayedLook !== null;
  }

  shown(): number | null {
    const step = this.displayedStep;
    if (step === null) return null;
    let id = this.shownIds.get(step);
    if (id === undefined) {
      id = this.nextShownId++;
      this.shownIds.set(step, id);
    }
    return id * 2 + (this.looking ? 1 : 0);
  }

  referenceRoles(): readonly MarkRole[] {
    // Where to look names no reference in words, so the player has none to
    // point at.
    if (this.looking) return [];
    return this.narratedStep?.words?.refs.map((r) => r.role) ?? [];
  }

  referenceNames(): readonly string[] {
    if (this.looking) return [];
    const refs = this.narratedStep?.words?.refs ?? [];
    return refs.map((r) => [...markKeys([r])].sort().join(" "));
  }

  /**
   * Where the displayed step sits in its journey, and how long the journey is;
   * `null` when no hint is displayed.
   *
   * A journey is one deduction firing (`engine-hints`, "One deduction firing is
   * one journey"): a first step plus every following step flagged
   * `continuesPrevious`. It is **derived from a flag the game already sets for
   * its own reasons**, so a game that never groups its steps reports length 1.
   */
  journey(): { index: number; length: number } | null {
    const plan = this.plan;
    if (plan === null || this.displayedStep === null) return null;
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

  // --- what the player does to the display -------------------------

  /** Show the whole of a step shown at where to look. */
  explain(): void {
    if (this.look === null) return;
    this.look = null;
    this.host.emitStatusBar();
    this.host.requestRedraw();
  }

  /** Show the displayed step whole, or with `look` at where to look, unless it
   * continues a journey or names no mark to look at. */
  private lookFirst(look: boolean): void {
    const step = this.displayedStep;
    this.look =
      look &&
      step?.words &&
      step.words.refs.length > 0 &&
      step.continuesPrevious !== true
        ? { step, drawn: { ...step, words: step.words.whereToLook() } }
        : null;
  }

  hideReference(index: number | null): void {
    // A check's verdict is narrated as a step is, and its words' references
    // are measured the same way.
    const step = this.narratedStep;
    const words = step?.words;
    const before = this.displayedHidden?.index ?? null;
    this.hidden =
      step && words && index !== null && index >= 0 && index < words.refs.length
        ? { step, index, drawn: { ...step, words: words.withoutMarksOf(index) } }
        : null;
    if ((this.hidden?.index ?? null) !== before) this.host.requestRedraw();
  }

  callouts(): readonly (string | null)[] {
    return this.game.callouts(this.host.state()).map((c) => c?.text ?? null);
  }

  /** Narrate and draw the callout at `index` as a check's verdict is, with
   * `move` as its own; none without a move. */
  showCallout(index: number | null, move: Move | null): void {
    const words =
      index === null ? null : (this.game.callouts(this.host.state())[index] ?? null);
    this.callout =
      words === null || move === null
        ? null
        : { move, rung: "callout", explanation: words.text, words };
    this.host.requestRedraw();
    this.host.emitStatusBar();
  }

  // --- what ends it ------------------------------------------------

  /** Drop the stored plan. */
  clearPlan(): void {
    this.plan = null;
    this.advanceOnAnimationEnd = false;
    this.hideAfterStep = false;
    this.shownStep = false;
  }

  /** Drop everything on display but the plan. Called on every transition, so
   * a stale "you were wrong here" never outlives the move that might have
   * fixed it. */
  clearOverlays(): void {
    this.shownMistakes = null;
    this.shownDeadEnd = null;
    this.checked = null;
    this.callout = null;
    this.way = null;
  }

  // --- the board's verdicts ----------------------------------------

  findMistakes(): number {
    const mistakes = this.game.mistakes?.find?.(this.host.state());
    if (mistakes === undefined) return 0;
    this.shownMistakes = mistakes.length > 0 ? mistakes : null;
    this.host.requestRedraw();
    if (mistakes.length > 0) this.host.markHelped();
    return mistakes.length;
  }

  /**
   * The hint's answer for `state`: the game's proof that nothing finishes from
   * it, where it has one that names its cause (`NoSolutionProof.noSolution`),
   * else the game's hint's plan. So a game states such a proof once, for
   * loading and for the hint alike, and its plan is asked only about a
   * position not proved dead.
   */
  ask(state: State = this.host.state()): HintResult<Move> {
    const proof = this.game.mistakes?.noSolution?.(state);
    if (typeof proof === "object") return proof;
    return this.host.plan(state);
  }

  /** Take a refusal as the hint's word on this position: a dead end counts as
   * help, and its cause is marked when its words name one. */
  private showDeadEnd(result: HintResult<Move>): void {
    if (result.ok) return;
    if (isDeadEnd(result.error)) this.host.markHelped();
    if (!result.words) return;
    this.shownDeadEnd = result;
    this.host.requestRedraw();
  }

  /**
   * The board's verdict for Check & save: mistakes first, as the hint asks
   * them; otherwise the hint's verdict on the position, without showing a hint.
   *
   * A hint's refusal says whether it is a dead end (`isDeadEnd`), and that is
   * the whole question: a save is a position to come back to, and a dead end is
   * one the hint's own advice is to go back from. A search past its reach
   * settles nothing either way. A finished board, and one a stored plan still
   * leads on from, are not asked about, since the answer is already known.
   */
  checkBoard(): CheckVerdict {
    const count = this.findMistakes();
    if (count > 0) return { kind: "mistakes", count };
    const solvable: CheckVerdict = { kind: "solvable" };
    if (this.host.statusOf(this.host.state()) === "solved") return solvable;
    const compared = this.game.mistakes?.find !== undefined;
    if (!hasHint(this.game)) return compared || this.solves() ? solvable : UNSETTLED;
    const found = compared || this.game.hint.finds === true;
    this.refresh();
    const result = this.plan ? null : this.ask();
    if (result === null || result.ok)
      return found || this.solves() ? solvable : UNSETTLED;
    if (isDeadEnd(result.error)) {
      this.showDeadEnd(result);
      return { kind: "dead-end", reason: result.error };
    }
    // The hint's own search is the one Solve makes where it `finds`.
    if (this.game.hint.finds === true) return UNSETTLED;
    const agrees = compared && result.error !== SEARCH_OUT_OF_REACH;
    return agrees || this.solves() ? solvable : UNSETTLED;
  }

  /** Whether Solve has a way on from the board to its end. */
  private solves(): boolean {
    const state = this.host.state();
    const solved = this.host.solve(state);
    return (
      solved?.ok === true &&
      solved.fromDeal !== true &&
      this.host.statusOf(this.game.executeMove(state, solved.move)) === "solved"
    );
  }

  /**
   * The check's word on `move`, the last of a gesture that took the board from
   * `from` to `to`: whether the game's deductions reach it
   * (`Game.hint.judgeMove`), shown where a hint's step is until the next
   * transition. Nothing where the move made nothing a deduction makes. Says
   * whether it judged.
   */
  judge(move: Move, from: State, to: State): boolean {
    const verdict = this.game.hint.judgeMove?.(from, to, this.host.ui()) ?? null;
    if (verdict === null) return false;
    const { words, followed } = verdict;
    // The verdict answers the press just made, so it takes the displayed
    // hint's place; the plan is kept, and the next Hint shows its step.
    this.shownStep = false;
    this.checked = {
      followed,
      step: { move, rung: "check", explanation: words.text, words },
    };
    this.host.requestRedraw();
    this.host.emitStatusBar();
    return true;
  }

  // --- the plan ----------------------------------------------------

  /** Advance the plan past its current step; the plan clears when the
   * last step completes. */
  private advance(): void {
    if (!this.plan) return;
    this.plan.index += 1;
    if (this.plan.index >= this.plan.steps.length) this.clearPlan();
  }

  /** Re-validate the stored plan against `state` (the state about to be
   * displayed) so a displayed step never references already-resolved
   * work — the engine-level "a displayed hint step is never stale"
   * guarantee. Drops no-longer-actionable parts of the current step via
   * the game's `hint.refreshStep`, advances past any step that is now
   * fully resolved, and clears the plan if it drains entirely. A game
   * without the hook is left untouched (its move types can't be
   * partially resolved by a sibling move's side effects). */
  private refresh(state: State = this.host.state()): void {
    if (!this.game.hint.refreshStep) return;
    // Bounded by the plan length: each iteration either settles on a
    // live step (returns) or advances the index by one.
    for (let guard = (this.plan?.steps.length ?? 0) + 1; guard > 0; guard--) {
      if (!this.plan) return;
      const step = this.currentStep;
      if (step === null) {
        this.clearPlan();
        return;
      }
      const refreshed = this.game.hint.refreshStep(step, state);
      if (refreshed === null) {
        // Fully resolved by an earlier move's side effects — skip it.
        this.advance();
        continue;
      }
      if (refreshed !== step) this.plan.steps[this.plan.index] = refreshed;
      return;
    }
  }

  /**
   * Check the player's `move` against the plan, before it is committed:
   * `hint.keepTrack` is asked with `prev`, the position it is made from (a game
   * may apply the move itself to reason about its result, as Sixteen's slide
   * does), and the kept plan is re-validated against `after`, the position it
   * leaves, so a later step its side effects resolved is never shown stale.
   */
  playerMoved(move: Move, prev: State, after: State): void {
    const step = this.currentStep;
    if (step === null) return;
    const verdict = this.game.hint.keepTrack(move, step, prev);
    if (verdict === "completed") {
      // The game asserts the post-move state matches the plan's
      // expectation after this step, so the rest stays valid —
      // advance. A step is shown only on request or by auto-play: the
      // player's own move never puts a sentence on screen that they
      // did not ask for, so the display hides here, a journey's next
      // leg included. Re-validate all the same, so the plan is not
      // left standing on a step the move already resolved.
      this.advance();
      this.refresh(after);
      this.shownStep = false;
    } else if (verdict === "off") {
      this.clearPlan();
    } else {
      // "onTrack": keep the current step (the game may have adjusted
      // its move in place to the remaining distance) — but drop any of
      // its parts this move's side effects also resolved, and if that
      // empties the step, advance as if completed. The step stays on
      // screen only where it was on screen and is still the same step:
      // a hidden plan stays hidden, and a later step waits to be asked for.
      const idxBefore = this.plan?.index ?? -1;
      this.refresh(after);
      this.shownStep = this.shownStep && this.plan?.index === idxBefore;
    }
  }

  /** Display the stored plan's current step, re-validated (a kept plan's later
   * step may have been resolved by a followed move's side effects). Never
   * advances otherwise: advancing is driven only by moves, which is what makes
   * "recompute only when invalidated" hold. False where no plan is left. */
  reshow(look: boolean): boolean {
    this.refresh();
    if (!this.plan) return false;
    this.shownStep = true;
    this.lookFirst(look);
    this.host.emitStatusBar();
    this.host.requestRedraw();
    return true;
  }

  /** Compute, store and display a fresh plan. Returns the refusal
   * when no plan is available. */
  request(look = false): string | null {
    this.way = null;
    if (!hasHint(this.game)) {
      return "This game does not support hints";
    }
    // The two refusals every game would otherwise owe, asked in this order
    // because a finished board is not a wrong one. The second promises a
    // highlight, so it is said only once the mistakes are on the overlay.
    if (this.host.statusOf(this.host.state()) === "solved") return ALREADY_SOLVED;
    if (this.findMistakes() > 0) {
      this.way = "clear";
      return FIX_MISTAKES_FIRST;
    }
    const result = this.ask();
    if (!result.ok && result.error === DEDUCTION_EXHAUSTED) {
      // The refusal tells the player the tier allows positions that need trial
      // and error, which only an `Unreasonable` tier does. Anywhere else the
      // board was promised to solve by deduction, so the sentence would be
      // false and the board is a defect worth a report: thrown rather than
      // shown, with what it takes to reopen the board.
      const params = this.host.params();
      if (!permitsSearch(this.game, params)) {
        const tier = tierNameOf(this.game, params);
        const promise =
          tier === null
            ? "the game has no tier that allows trial and error"
            : `the board's tier, ${tier}, does not allow trial and error`;
        throw new Error(
          `${this.game.id}: the hint ran out of deduction at move ${this.host.pos()}, but ${promise} (${this.game.encodeParams(params, true)}:${this.host.desc()})`,
        );
      }
    }
    if (!result.ok) {
      this.showDeadEnd(result);
      this.way = this.wayForwardFrom(result.error);
      return result.error;
    }
    if (result.steps.length === 0) return "Game returned an empty hint plan";
    this.plan = { steps: this.host.planOf(result.steps), index: 0 };
    this.advanceOnAnimationEnd = false;
    this.shownStep = true;
    // Every displayed step comes from a plan made here, so this is the one
    // place a board can first be helped by a hint's step.
    this.host.markHelped();
    this.lookFirst(look);
    return null;
  }

  /** What applying the hint does after a game's refusal (`WAY_FORWARD`): a
   * dead end goes back to where the board can still be finished, a board past
   * the search's reach to where it is not, and a sound board the hint has no
   * reasoned step on is given a piece of the answer. A board with no one answer
   * has nowhere to be led. */
  private wayForwardFrom(refusal: HintRefusal): WayForward | null {
    if (isDeadEnd(refusal))
      return this.host.runStart() < this.host.pos() ? "rewind" : null;
    if (
      refusal === DEDUCTION_EXHAUSTED ||
      refusal === SEARCH_OUT_OF_REACH ||
      refusal === NO_MOVE_WORTH_MAKING
    ) {
      if (this.game.search) return "reveal";
      return refusal === SEARCH_OUT_OF_REACH && this.hintsFromStart()
        ? "retrace"
        : "solve";
    }
    return null;
  }

  /** Whether the hint finds a way from where this run of the board began, with
   * moves made since: a dealt board's always does, a typed one's may not. */
  private hintsFromStart(): boolean {
    const start = this.host.runStart();
    return start < this.host.pos() && this.ask(this.host.stateAt(start)).ok;
  }

  /** The way forward of the refusal on display, which is then spent. */
  takeWayForward(): WayForward | null {
    const way = this.way;
    this.way = null;
    return way;
  }

  /** The current step is about to be executed: it is displayed whole through
   * its animation, so the words describe the move in flight. */
  showExecuting(): void {
    this.shownStep = true;
    this.look = null;
  }

  /** The move that completes the current step is about to be committed. The
   * plan advances when it settles, and with `hideAfter` is then hidden. */
  stepExecuted(hideAfter: boolean): void {
    this.advanceOnAnimationEnd = true;
    this.hideAfterStep = hideAfter;
  }

  /** Whether an executed step's move has been played and has not settled. */
  get executing(): boolean {
    return this.advanceOnAnimationEnd;
  }

  /** Settle bookkeeping after a move finishes animating (or applies
   * instantly in a game with no animation): advance past an
   * executed-hint step, and drop any plan once the board is solved. */
  settle(): void {
    const before = this.displayedStep;
    if (this.advanceOnAnimationEnd) {
      this.advanceOnAnimationEnd = false;
      this.advance();
      // Re-validate the now-current step before it is previewed during
      // the rest period — the executed move's side effects may have
      // resolved part or all of it (same guarantee as the manual path).
      this.refresh();
      // Single-step mode (the Hint-button stepper): the move has landed,
      // so hide the (now-advanced) plan instead of previewing the next
      // step. Auto-play leaves this false and keeps the preview.
      if (this.hideAfterStep) {
        this.hideAfterStep = false;
        this.shownStep = false;
      }
    }
    if (this.plan && this.host.statusOf(this.host.state()) === "solved") {
      this.clearPlan();
    }
    if (this.displayedStep !== before) this.host.emitStatusBar();
  }
}
