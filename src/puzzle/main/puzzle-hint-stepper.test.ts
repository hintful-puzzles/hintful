// The toolbar Hint button walks three beats: the first press *shows* where to
// look for a hint step, a second press with nothing done in between *explains*
// it, and a third *applies* that one step via executeHint(true) (which hides the
// plan rather than previewing the next) and disarms, so the player gets one
// applied hint per request. A step the midend shows whole at once (a journey's
// later leg) skips the explain. Any intervening user action also disarms,
// unless it leaves the step on display as it was shown.
// These tests drive Puzzle's
// orchestration directly against a stub worker — the logic lives entirely in
// Puzzle, no midend/worker needed.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FIX_MISTAKES_FIRST,
  PUZZLE_NOT_REASONABLE,
  WAY_FORWARD,
  type WayForward,
} from "../../engine/contract/hint-refusal.ts";
import { NOT_STARTED } from "../../engine/contract/solve-failure.ts";
import type { HintSpan, PuzzleStaticAttributes } from "../../engine/contract/types.ts";
import type { RemoteWorkerPuzzle } from "../worker/worker.ts";
import type { HintPresentation } from "./hint-presentation.ts";
import { HINT_PENDING_MESSAGE, HINT_PENDING_MS, Puzzle } from "./puzzle.ts";

const ATTRS: PuzzleStaticAttributes = {
  canHint: true,
  canCheck: false,
  referenceTitle: null,
  canMarkAll: false,
  ignoresSecondaryButton: false,
  longPressHolds: false,
  wantsStatusbar: true,
  paletteScheme: { board: 0, darkSwaps: [] },
};

/** Build a Puzzle around a stub worker that records hint/executeHint calls.
 * The private constructor is bypassed via Reflect.construct (TS `private` is
 * compile-time only); we never call initialize()/delete() so no real worker is
 * needed. `dealt: false` leaves the page where a load leaves it until its
 * first board arrives; `dealBoard` is that arrival. */
function makePuzzle(
  overrides: Partial<Record<string, unknown>> = {},
  { dealt = true } = {},
): {
  puzzle: Puzzle;
  calls: string[];
  workerPuzzle: RemoteWorkerPuzzle;
  dealBoard: () => void;
  setHintError: (e: string | null) => void;
  setExecuteError: (e: string | null) => void;
  setWayForward: (w: WayForward | null) => void;
  setLooking: (l: boolean) => void;
  setKeyKeepsStep: (k: boolean) => void;
} {
  const calls: string[] = [];
  let hintError: string | null = null;
  let executeError: string | null = null;
  let wayForward: WayForward | null = null;
  // The midend shows a step whole at once unless a test says otherwise, which
  // is the stepper's two-beat rhythm.
  let looking = false;
  // What the midend has on display: a key changes it unless a test says it
  // leaves the step, as a cursor's move does.
  let shown = 0;
  let keyKeepsStep = false;
  const workerPuzzle = {
    hint: vi.fn(async () => {
      calls.push("show");
      shown++;
      return hintError;
    }),
    hintLooking: vi.fn(async () => hintError === null && looking),
    hintShown: vi.fn(async () => (hintError === null ? shown : null)),
    explainHint: vi.fn(async () => {
      calls.push("explain");
      shown++;
    }),
    hintWayForward: vi.fn(async () => (hintError === null ? null : wayForward)),
    executeHint: vi.fn(async () => {
      calls.push("apply");
      return executeError;
    }),
    undo: vi.fn(async () => {
      calls.push("undo");
    }),
    processKey: vi.fn(async () => {
      calls.push("key");
      if (!keyKeepsStep) shown++;
      return true;
    }),
    ...overrides,
  } as unknown as RemoteWorkerPuzzle;

  const puzzle = Reflect.construct(Puzzle, [
    "test",
    {} as unknown as Worker,
    workerPuzzle,
    ATTRS,
  ]) as Puzzle;
  const dealBoard = () =>
    void Reflect.get(
      puzzle,
      "notifyChange",
    )({
      type: "game-id-change",
      currentGameId: "p:d",
    });
  if (dealt) dealBoard();

  return {
    puzzle,
    calls,
    workerPuzzle,
    dealBoard,
    setHintError: (e) => {
      hintError = e;
    },
    setExecuteError: (e) => {
      executeError = e;
    },
    setWayForward: (w) => {
      wayForward = w;
    },
    setLooking: (l) => {
      looking = l;
    },
    setKeyKeepsStep: (k) => {
      keyKeepsStep = k;
    },
  };
}

describe("Hint button stepper", () => {
  it("shows where to look, then explains, then applies", async () => {
    const { puzzle, calls, workerPuzzle, setLooking } = makePuzzle();
    setLooking(true);
    expect(puzzle.hintBeat).toBe("show");
    await puzzle.hint();
    expect(workerPuzzle.hint).toHaveBeenCalledWith(true);
    expect(puzzle.hintBeat).toBe("explain");
    await puzzle.hint();
    expect(puzzle.hintBeat).toBe("apply");
    await puzzle.hint();
    expect(puzzle.hintBeat).toBe("show");
    expect(calls).toEqual(["show", "explain", "apply"]);
  });

  it("an action after where to look shows where to look again", async () => {
    const { puzzle, calls, setLooking } = makePuzzle();
    setLooking(true);
    await puzzle.hint();
    await puzzle.processKey(65);
    expect(puzzle.hintBeat).toBe("show");
    await puzzle.hint();
    expect(calls).toEqual(["show", "key", "show"]);
  });

  it("first press shows, second press applies (with hideAfter)", async () => {
    const { puzzle, calls, workerPuzzle } = makePuzzle();
    await puzzle.hint();
    await puzzle.hint();
    expect(calls).toEqual(["show", "apply"]);
    // The apply hides the plan rather than previewing the next step.
    expect(workerPuzzle.executeHint).toHaveBeenCalledWith(true);
    // …and confirms with a transient "Hint applied" banner.
    expect(puzzle.helpMessage).toBe("Hint applied");
  });

  it("alternates show, apply, show, apply over repeated presses", async () => {
    const { puzzle, calls } = makePuzzle();
    await puzzle.hint();
    await puzzle.hint();
    await puzzle.hint();
    await puzzle.hint();
    expect(calls).toEqual(["show", "apply", "show", "apply"]);
  });

  it("an intervening undo re-arms the show (does not apply a stale step)", async () => {
    const { puzzle, calls } = makePuzzle();
    await puzzle.hint(); // show, arm
    await puzzle.undo(); // intervening action disarms
    await puzzle.hint(); // shows again, does not apply
    expect(calls).toEqual(["show", "undo", "show"]);
  });

  it("an intervening keypress re-arms the show", async () => {
    const { puzzle, calls } = makePuzzle();
    await puzzle.hint(); // show, arm
    await puzzle.processKey(65); // intervening action disarms
    await puzzle.hint(); // shows again
    expect(calls).toEqual(["show", "key", "show"]);
  });

  it("a keypress that leaves the step on display keeps each beat", async () => {
    const { puzzle, calls, setLooking, setKeyKeepsStep } = makePuzzle();
    setLooking(true);
    setKeyKeepsStep(true);
    await puzzle.hint();
    await puzzle.processKey(65);
    expect(puzzle.hintBeat).toBe("explain");
    await puzzle.hint();
    await puzzle.processKey(65);
    expect(puzzle.hintBeat).toBe("apply");
    await puzzle.hint();
    expect(calls).toEqual(["show", "key", "explain", "key", "apply"]);
  });

  it("a keypress keeps no armed refusal, which shows no step", async () => {
    const { puzzle, setHintError, setWayForward, setKeyKeepsStep } = makePuzzle();
    setHintError(FIX_MISTAKES_FIRST);
    setWayForward("clear");
    setKeyKeepsStep(true);
    await puzzle.hint();
    await puzzle.processKey(65);
    expect(puzzle.hintBeat).toBe("show");
  });

  it("a refusal with no way forward does not arm the apply", async () => {
    const { puzzle, calls, setHintError } = makePuzzle();
    setHintError(PUZZLE_NOT_REASONABLE);
    await puzzle.hint(); // refused show, not armed
    await puzzle.hint(); // still a show, not an apply
    expect(calls).toEqual(["show", "show"]);
  });

  it("a refusal with a way forward arms, says what applying does, and applies", async () => {
    const { puzzle, calls, setHintError, setWayForward } = makePuzzle();
    setHintError(FIX_MISTAKES_FIRST);
    setWayForward("clear");
    await puzzle.hint();
    expect(puzzle.hintBeat).toBe("apply");
    expect(puzzle.helpMessage).toBe(`${FIX_MISTAKES_FIRST} ${WAY_FORWARD.clear}`);
    await puzzle.hint();
    expect(calls).toEqual(["show", "apply"]);
  });

  it("an action between takes the way forward's banner down with the arming", async () => {
    const { puzzle, setHintError, setWayForward } = makePuzzle();
    setHintError(FIX_MISTAKES_FIRST);
    setWayForward("clear");
    await puzzle.hint();
    await puzzle.processKey(65);
    expect(puzzle.hintBeat).toBe("show");
    expect(puzzle.helpMessage).toBe("");
  });

  it("an executeHint error disarms so the next press shows", async () => {
    const { puzzle, calls, setExecuteError } = makePuzzle();
    await puzzle.hint(); // show, arm
    setExecuteError("Already solved!");
    await puzzle.hint(); // apply -> error -> disarm
    await puzzle.hint(); // shows again
    expect(calls).toEqual(["show", "apply", "show"]);
  });
});

describe("Solve answers in the same banner (show-a-refused-solve)", () => {
  it("shows a refusal", async () => {
    const { puzzle } = makePuzzle({
      solve: vi.fn(async () => NOT_STARTED),
    });
    expect(await puzzle.solve()).toBe(NOT_STARTED);
    expect(puzzle.helpMessage).toBe(NOT_STARTED);
  });

  it("shows nothing when the solve lands", async () => {
    const { puzzle, workerPuzzle } = makePuzzle({ solve: vi.fn(async () => null) });
    expect(await puzzle.solve()).toBeNull();
    expect(workerPuzzle.solve).toHaveBeenCalledOnce();
    expect(puzzle.helpMessage).toBe("");
  });

  it("waits behind a step already in flight rather than landing inside it", async () => {
    let releaseApply = () => {};
    const base = makePuzzle({
      executeHint: vi.fn(async () => {
        base.calls.push("apply");
        await new Promise<void>((resolve) => {
          releaseApply = resolve;
        });
        return null;
      }),
      solve: vi.fn(async () => {
        base.calls.push("solve");
        return null;
      }),
    });
    const apply = base.puzzle.executeHint();
    const solve = base.puzzle.solve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(base.calls).toEqual(["apply"]);
    releaseApply();
    await apply;
    await solve;
    expect(base.calls).toEqual(["apply", "solve"]);
  });
});

/** A worker whose `hint`/`executeHint` do not answer until the test says so —
 * the shape of a Sixteen endgame search, where a press costs seconds. */
function makeSlowPuzzle() {
  // One gate per worker call, answered oldest first, after a macrotask so a
  // call reached through `enqueueInput`'s promise chain has been made.
  const pending: (() => void)[] = [];
  const gate = () =>
    new Promise<void>((resolve) => {
      pending.push(resolve);
    });
  let hintError: string | null = null;
  const base = makePuzzle({
    hint: vi.fn(async () => {
      base.calls.push("show");
      await gate();
      return hintError;
    }),
    executeHint: vi.fn(async () => {
      base.calls.push("apply");
      await gate();
      return null;
    }),
  });
  const release = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    pending.shift()?.();
  };
  return {
    ...base,
    release,
    setHintError: (e: string | null) => {
      hintError = e;
    },
  };
}

describe("Hint presses coalesce while one is in flight (coalesce-hint-requests)", () => {
  it("presses during a slow show are dropped, and the show still arms", async () => {
    const { puzzle, calls, release } = makeSlowPuzzle();
    const first = puzzle.hint();
    // Dropped: nothing to apply yet, nothing queued. Asserted before awaiting
    // them, so a regression to queuing fails here rather than hanging on a
    // gate nothing releases (the file's test timeout is an hour).
    const dropped = [puzzle.hint(), puzzle.hint()];
    // A press reaches the worker a tick after it is made (`Puzzle.board`).
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(calls).toEqual(["show"]);
    expect(puzzle.hintBeat).toBe("show");
    await release();
    await first;
    expect(await Promise.all(dropped)).toEqual([null, null]);
    expect(puzzle.hintBeat).toBe("apply");
    // The next press is the apply — the rhythm survived the dropped presses.
    const apply = puzzle.hint();
    await release();
    await apply;
    expect(calls).toEqual(["show", "apply"]);
  });

  it("presses during a slow apply are dropped, and the next press shows", async () => {
    const { puzzle, calls, release } = makeSlowPuzzle();
    const show = puzzle.hint();
    await release();
    await show;
    const apply = puzzle.hint(); // disarms on the way in
    const dropped = puzzle.hint();
    // The apply reaches the worker through `enqueueInput`, a tick later.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(calls).toEqual(["show", "apply"]);
    await release();
    await apply;
    expect(await dropped).toBeNull();
    const next = puzzle.hint();
    await release();
    await next;
    expect(calls).toEqual(["show", "apply", "show"]);
  });

  it("a show that lands after Auto-Hint started does not arm behind it", async () => {
    const { puzzle, calls, release, workerPuzzle } = makeSlowPuzzle();
    // Auto-Hint asks for the move's animation length after each apply.
    (
      workerPuzzle as unknown as { currentAnimationMs: () => Promise<number> }
    ).currentAnimationMs = async () => 0;
    const show = puzzle.hint();
    puzzle.startAutoHint(); // its loop's first apply is now in flight too
    await release(); // answers the show, oldest first
    await show;
    expect(puzzle.hintBeat).toBe("show");
    puzzle.stopAutoHint();
    await release(); // lets the loop's apply finish
    expect(calls.slice(0, 2)).toEqual(["show", "apply"]);
  });
});

describe("Auto-Hint", () => {
  it("a step that throws stops the loop and lets the error through", async () => {
    const broken = new Error("the hint broke a promise");
    const { puzzle } = makePuzzle({
      executeHint: vi.fn(async () => {
        throw broken;
      }),
    });
    // `startAutoHint` runs the loop unawaited, which is what hands the error to
    // the app's unhandled-rejection reporter; driving it directly lets the test
    // see the same rejection.
    const internals = puzzle as unknown as {
      _autoHintActive: { set: (v: boolean) => void };
      runAutoHintLoop: () => Promise<void>;
    };
    internals._autoHintActive.set(true);
    await expect(internals.runAutoHintLoop()).rejects.toBe(broken);
    expect(puzzle.autoHintActive).toBe(false);
  });
});

describe("a slow hint says it is thinking (coalesce-hint-requests)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** `release` waits a macrotask, so drive it under fake timers explicitly. */
  const releaseUnderFakeTimers = async (release: () => Promise<void>) => {
    const done = release();
    await vi.advanceTimersByTimeAsync(0);
    await done;
  };

  it("labels a press unanswered for HINT_PENDING_MS, and clears when it lands", async () => {
    const { puzzle, release } = makeSlowPuzzle();
    const show = puzzle.hint();
    await vi.advanceTimersByTimeAsync(HINT_PENDING_MS - 1);
    expect(puzzle.hintPending).toBe(false);
    expect(puzzle.helpMessage).toBe("");
    await vi.advanceTimersByTimeAsync(1);
    expect(puzzle.hintPending).toBe(true);
    expect(puzzle.helpMessage).toBe(HINT_PENDING_MESSAGE);
    await releaseUnderFakeTimers(release);
    await show;
    // The show succeeded: nothing else replaced the message, so it is taken
    // down rather than left under the explanation; and the press armed.
    expect(puzzle.hintPending).toBe(false);
    expect(puzzle.helpMessage).toBe("");
    expect(puzzle.hintBeat).toBe("apply");
  });

  it("never labels a hint that answers in time", async () => {
    const { puzzle, release } = makeSlowPuzzle();
    const show = puzzle.hint();
    await vi.advanceTimersByTimeAsync(HINT_PENDING_MS / 2);
    await releaseUnderFakeTimers(release);
    await show;
    await vi.advanceTimersByTimeAsync(HINT_PENDING_MS * 2);
    expect(puzzle.hintPending).toBe(false);
    expect(puzzle.helpMessage).toBe("");
  });

  it("a refusal that lands late replaces the label rather than being wiped by it", async () => {
    const { puzzle, release, setHintError } = makeSlowPuzzle();
    setHintError("Fix the highlighted mistakes first");
    const show = puzzle.hint();
    await vi.advanceTimersByTimeAsync(HINT_PENDING_MS);
    expect(puzzle.helpMessage).toBe(HINT_PENDING_MESSAGE);
    await releaseUnderFakeTimers(release);
    await show;
    expect(puzzle.hintPending).toBe(false);
    expect(puzzle.helpMessage).toBe("Fix the highlighted mistakes first");
  });
});

describe("a hint's measured marks", () => {
  // The hint's marks are repainted over the board in their colors for as long
  // as `hint.marks` holds them, so a board that drops the hint must drop them
  // too: the engine's next message carries no words, which reads as no change
  // once the words were cleared here.
  it("go with the hint when the board is restarted", async () => {
    const marks = { width: 1, height: 1, refs: [], roles: [], names: [] };
    const { puzzle } = makePuzzle({
      currentAnimationMs: vi.fn(async () => 0),
      hintReferenceMarks: vi.fn(async () => marks),
      restartGame: vi.fn(async () => {}),
    });
    const notify = (spans?: { light: HintSpan[]; dark: HintSpan[] }) =>
      Reflect.get(
        puzzle,
        "notifyChange",
      )({
        type: "status-bar-change",
        statusBarText: "",
        movedMarks: [],
        activeHintSpans: spans,
      });
    const words = [{ text: "this square", ref: 0 }];
    notify({ light: words, dark: words });
    await vi.waitFor(() => expect(puzzle.hintMarks).toBe(marks));

    await puzzle.restartGame();
    notify();
    expect(puzzle.hintMarks).toBeNull();
  });

  // A zoomed canvas shows some of a step's marks: two references out of sight
  // measure alike, and neither may lose its color or take the other's.
  it("are colored by the marks named, whatever part of the board shows", () => {
    const { puzzle } = makePuzzle();
    const hint: HintPresentation = Reflect.get(puzzle, "hintPresentation");
    const colors = (...shown: boolean[]) =>
      hint.referenceColorsIn("light", {
        width: 1,
        height: 1,
        refs: shown.map((s) => ({
          alpha: new Uint8ClampedArray([s ? 255 : 0]),
          box: s ? { x: 0, y: 0, w: 1, h: 1 } : null,
        })),
        roles: shown.map(() => "outline" as const),
        names: ["outline|cell|0,0", "outline|cell|9,9", "outline|cell|0,0", ""],
        covered: new Uint8ClampedArray(1),
      });
    const [here, there, again, none] = colors(true, true, true, false);
    expect(here).not.toBeNull();
    expect(there).not.toBeNull();
    expect(there).not.toBe(here);
    expect(again).toBe(here);
    expect(none).toBeNull();
    expect(colors(false, false, false, false)).toEqual([here, there, again, none]);
    expect(colors(true, false, true, false)).toEqual([here, there, again, none]);
  });

  // A ring that rides its piece would be seen twice; its pill keeps its color.
  it("leave those a move carries off to the board, in their own colors", async () => {
    const ref = (p: number) => ({
      alpha: new Uint8ClampedArray([0, 0, 0].with(p, 255)),
      box: { x: p, y: 0, w: 1, h: 1 },
    });
    const { puzzle } = makePuzzle({
      currentAnimationMs: vi.fn(async () => 0),
      hintReferenceMarks: vi.fn(async () => ({
        width: 3,
        height: 1,
        refs: [ref(0), ref(2)],
        roles: ["ring", "ring"],
        names: ["ring|tile|3", "ring|square|2"],
        covered: new Uint8ClampedArray(3),
      })),
    });
    const words = [
      { text: "tile 3", ref: 0 },
      { text: "the square", ref: 1 },
    ];
    const notify = (movedMarks: number[]) =>
      Reflect.get(
        puzzle,
        "notifyChange",
      )({
        type: "status-bar-change",
        statusBarText: "",
        movedMarks,
        activeHintSpans: { light: words, dark: words },
      });
    const painted = () => {
      const pixels = puzzle.hintRepaintIn("light");
      return [0, 2].map((p) => [...(pixels?.subarray(p * 4, p * 4 + 4) ?? [])]);
    };
    notify([]);
    await vi.waitFor(() => expect(puzzle.hintMarks).not.toBeNull());
    const colors = puzzle.hintReferenceColorsIn("light");
    const [tile, square] = painted();
    expect(tile[3]).toBe(255);

    notify([0]);
    expect(painted()).toEqual([[0, 0, 0, 0], square]);
    expect(puzzle.hintReferenceColorsIn("light")).toEqual(colors);

    notify([]);
    expect(painted()).toEqual([tile, square]);
  });

  // A move that makes part of a step keeps its sentence and drops a ring
  // (Tents' grass); marks measured before it would paint that ring on.
  it("are measured again when the same words mark other squares", async () => {
    const measure = vi.fn(async () => ({
      width: 1,
      height: 1,
      refs: [],
      roles: [],
      names: [],
    }));
    const { puzzle } = makePuzzle({
      currentAnimationMs: vi.fn(async () => 0),
      hintReferenceMarks: measure,
    });
    const words = [{ text: "every ringed square", ref: 0 }];
    const notify = (marks: string[]) =>
      Reflect.get(
        puzzle,
        "notifyChange",
      )({
        type: "status-bar-change",
        statusBarText: "",
        movedMarks: [],
        activeHintSpans: { light: words, dark: words },
        activeHintMarks: marks,
      });
    notify(["ring|cell|1,0 ring|cell|2,0"]);
    await vi.waitFor(() => expect(measure).toHaveBeenCalledTimes(1));
    notify(["ring|cell|1,0 ring|cell|2,0"]);
    notify(["ring|cell|2,0"]);
    await vi.waitFor(() => expect(measure).toHaveBeenCalledTimes(2));
  });
});
