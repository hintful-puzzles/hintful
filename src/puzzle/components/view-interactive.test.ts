// @vitest-environment happy-dom
//
// Tier-3 component tests for the input layer above the engine.
//
// 1. Cmd/Ctrl+C is a deliberate "copy the board as an image" shortcut. It must
//    step aside when the user has a real text selection (e.g. the hint banner),
//    so the browser's native text copy can run instead. `wantsKeyEvent` is the
//    guard that decides whether the puzzle claims the keystroke.
// 2. Every press delivered to a puzzle is followed by exactly one release, even
//    when the release beats the press's round-trip to the engine. That ordering
//    lives entirely in this component, so a tier-1 engine test cannot see it.
import { afterEach, describe, expect, it, vi } from "vitest";
import "./view-interactive.ts";
import { PuzzleButton } from "../../engine/contract/types.ts";
import type { PuzzleViewInteractive } from "./view-interactive.ts";

function makeView(): PuzzleViewInteractive {
  return document.createElement("puzzle-view-interactive") as PuzzleViewInteractive;
}

/**
 * A selection as Chrome reports one made inside a shadow root, which is where
 * the hint explanation is: anchor and focus are retargeted to the host, so
 * `isCollapsed` is `true` even while text is selected. Modeling the idealized
 * selection instead (`isCollapsed` exactly when empty) is what let the guard
 * read `isCollapsed` and pass here while copying an image in the app.
 */
function stubSelection(text: string): void {
  vi.spyOn(window, "getSelection").mockReturnValue({
    isCollapsed: true,
    type: text.length === 0 ? "Caret" : "Range",
    toString: () => text,
  } as unknown as Selection);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("wantsKeyEvent copy handling", () => {
  // `hasCtrlKey` resolves the platform copy modifier (Cmd on Apple, Ctrl
  // elsewhere); the test environment is non-Apple, so assert with `ctrlKey`.
  it("does NOT claim Ctrl/Cmd+C while text is selected", () => {
    const view = makeView();
    stubSelection("Clue 7 can only reach its 7 cells...");
    expect(
      view.wantsKeyEvent(new KeyboardEvent("keydown", { key: "c", ctrlKey: true })),
    ).toBe(false);
    expect(view.wantsKeyEvent(new KeyboardEvent("keydown", { key: "Copy" }))).toBe(
      false,
    );
  });

  it("claims Ctrl/Cmd+C (copy-as-image) when there is no selection", () => {
    const view = makeView();
    stubSelection("");
    expect(
      view.wantsKeyEvent(new KeyboardEvent("keydown", { key: "c", ctrlKey: true })),
    ).toBe(true);
    expect(view.wantsKeyEvent(new KeyboardEvent("keydown", { key: "Copy" }))).toBe(
      true,
    );
  });

  it("treats a whitespace-only selection as no selection", () => {
    const view = makeView();
    stubSelection("   \n  ");
    expect(
      view.wantsKeyEvent(new KeyboardEvent("keydown", { key: "c", ctrlKey: true })),
    ).toBe(true);
  });

  // The board is usually the one focused, not the page: every rail command hands
  // focus back to it (`focusBoard`), so a player who pressed Hint and then
  // selected its text copies through `handleKeyEvent`, never through the
  // `wantsKeyEvent` redirect above. Both paths have to step aside.
  it("leaves Ctrl/Cmd+C to the browser when the focused board sees it with text selected", async () => {
    const copyImage = vi.fn();
    const view = makeView();
    (view as unknown as { puzzle: { copyImage: () => void } }).puzzle = { copyImage };

    stubSelection("Both ringed dots already have a line");
    const withText = new KeyboardEvent("keydown", {
      key: "c",
      ctrlKey: true,
      cancelable: true,
    });
    await view.handleKeyEvent(withText);
    expect(copyImage).not.toHaveBeenCalled();
    expect(withText.defaultPrevented).toBe(false);

    vi.restoreAllMocks();
    stubSelection("");
    const without = new KeyboardEvent("keydown", {
      key: "c",
      ctrlKey: true,
      cancelable: true,
    });
    await view.handleKeyEvent(without);
    expect(copyImage).toHaveBeenCalledTimes(1);
    expect(without.defaultPrevented).toBe(true);
  });

  it("still claims non-copy puzzle keys regardless of selection", () => {
    const view = makeView();
    stubSelection("some selected hint text");
    // Arrow keys drive the puzzle cursor and are unaffected by the copy guard.
    expect(view.wantsKeyEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }))).toBe(
      true,
    );
  });
});

// --- press/release delivery -------------------------------------------------

/** The private pointer handlers, reached without going through Lit's render. */
interface PointerHost {
  handlePointerDown(event: PointerEvent): Promise<void>;
  handlePointerMove(event: PointerEvent): Promise<void>;
  handlePointerUp(event: PointerEvent): Promise<void>;
  handlePointerCancel(event: PointerEvent): Promise<void>;
}

/** A mouse `PointerEvent`, minus everything these handlers never read. */
function pointerEvent(type: string, overrides: Record<string, unknown> = {}) {
  return {
    type,
    pointerId: 1,
    pointerType: "mouse",
    isPrimary: true,
    button: 0,
    buttons: type === "pointerdown" ? 1 : 0,
    clientX: 40,
    clientY: 40,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    ...overrides,
  } as unknown as PointerEvent;
}

/**
 * A view wired to a fake puzzle whose press round-trip resolves only when the
 * test says so — the pending window in which a release can be lost. Returns
 * the buttons the puzzle actually received, in order.
 */
function makePointerView(consumed = true, canvasOrigin = { left: 0, top: 0 }) {
  const received: (number | "cancel")[] = [];
  const locations: { x: number; y: number }[] = [];
  let releasePress: (() => void) | null = null;
  const pressLanded = new Promise<void>((resolve) => {
    releasePress = resolve;
  });

  const puzzle = {
    cancelPress: vi.fn(async () => {
      received.push("cancel");
    }),
    processMouse: vi.fn(async (location: { x: number; y: number }, button: number) => {
      received.push(button);
      locations.push(location);
      if (button === PuzzleButton.LEFT_BUTTON) await pressLanded;
      return consumed;
    }),
  };
  const canvas = {
    getBoundingClientRect: () => canvasOrigin,
    setPointerCapture: vi.fn(),
    hasPointerCapture: () => false,
    releasePointerCapture: vi.fn(),
  };

  const view = makeView();
  Object.defineProperty(view, "puzzle", { value: puzzle, writable: true });
  Object.defineProperty(view, "canvas", { value: canvas, writable: true });

  return {
    host: view as unknown as PointerHost,
    received,
    locations,
    // Let the press reach `processMouse` and park there.
    inFlight: async () => {
      await Promise.resolve();
      await Promise.resolve();
    },
    answerPress: () => releasePress?.(),
  };
}

describe("press/release delivery", () => {
  it("delivers the release of a click that beat the press round-trip", async () => {
    // A `pointerup` that arrives before `pointerTracking` is installed must not
    // be dropped, or the puzzle keeps showing press-only state (Spokes' green
    // hub rim) until the next input.
    const { host, received, inFlight, answerPress } = makePointerView();

    const down = host.handlePointerDown(pointerEvent("pointerdown"));
    await inFlight();
    expect(received).toEqual([PuzzleButton.LEFT_BUTTON]);

    await host.handlePointerUp(pointerEvent("pointerup"));
    answerPress();
    await down;

    expect(received).toEqual([PuzzleButton.LEFT_BUTTON, PuzzleButton.LEFT_RELEASE]);
  });

  it("delivers a cancel that beat the press round-trip", async () => {
    const { host, received, inFlight, answerPress } = makePointerView();

    const down = host.handlePointerDown(pointerEvent("pointerdown"));
    await inFlight();
    await host.handlePointerCancel(pointerEvent("pointercancel"));
    answerPress();
    await down;

    // The press, then its cancel: no drag and no release at any position.
    expect(received).toEqual([PuzzleButton.LEFT_BUTTON, "cancel"]);
  });

  it("delivers exactly one release for an ordinary press-then-release", async () => {
    const { host, received, answerPress } = makePointerView();

    answerPress(); // press round-trip completes immediately
    await host.handlePointerDown(pointerEvent("pointerdown"));
    await host.handlePointerUp(pointerEvent("pointerup"));
    // A stray second release (e.g. a replayed one) must not reach the puzzle.
    await host.handlePointerUp(pointerEvent("pointerup"));

    expect(received).toEqual([PuzzleButton.LEFT_BUTTON, PuzzleButton.LEFT_RELEASE]);
  });

  it("still releases immediately when the puzzle declines the press", async () => {
    const { host, received, inFlight, answerPress } = makePointerView(false);

    const down = host.handlePointerDown(pointerEvent("pointerdown"));
    await inFlight();
    await host.handlePointerUp(pointerEvent("pointerup"));
    answerPress();
    await down;

    // The declined path's own release is the one and only one.
    expect(received).toEqual([PuzzleButton.LEFT_BUTTON, PuzzleButton.LEFT_RELEASE]);
  });

  it("ignores a release from an unrelated pointer during the round-trip", async () => {
    const { host, received, inFlight, answerPress } = makePointerView();

    const down = host.handlePointerDown(pointerEvent("pointerdown"));
    await inFlight();
    await host.handlePointerUp(pointerEvent("pointerup", { pointerId: 7 }));
    answerPress();
    await down;

    expect(received).toEqual([PuzzleButton.LEFT_BUTTON]);
  });
});

// --- Escape delivery --------------------------------------------------------

/**
 * Escape is the collection's "put it back down" key: Pearl's and Rectangles'
 * `button === 27` arms abandon a keyboard drag, so `handleKeyEvent` must not
 * swallow it when there is no gesture to cancel.
 *
 * The two arms are asserted separately because they are different jobs: with a
 * pointer down, Escape abandons *that gesture* and the puzzle hears its cancel,
 * so it must not also arrive as a keypress.
 */
describe("Escape delivery", () => {
  function makeKeyView() {
    const keys: number[] = [];
    const mouse: (number | "cancel")[] = [];
    const puzzle = {
      cancelPress: vi.fn(async () => {
        mouse.push("cancel");
      }),
      processKey: vi.fn(async (button: number) => {
        keys.push(button);
        return true;
      }),
      processMouse: vi.fn(async (_l: { x: number; y: number }, button: number) => {
        mouse.push(button);
        return true;
      }),
    };
    const view = makeView();
    Object.defineProperty(view, "puzzle", { value: puzzle, writable: true });
    Object.defineProperty(view, "canvas", {
      value: {
        getBoundingClientRect: () => ({ left: 0, top: 0 }),
        setPointerCapture: vi.fn(),
        hasPointerCapture: () => false,
        releasePointerCapture: vi.fn(),
      },
      writable: true,
    });
    return { view, keys, mouse };
  }

  it("sends Escape to the puzzle as button 27 when no gesture is in flight", async () => {
    const { view, keys } = makeKeyView();
    await view.handleKeyEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(keys).toEqual([27]);
  });

  it("cancels the gesture instead, when a pointer is down", async () => {
    const { view, keys, mouse } = makeKeyView();
    const host = view as unknown as PointerHost;
    await host.handlePointerDown(pointerEvent("pointerdown"));
    mouse.length = 0;

    await view.handleKeyEvent(new KeyboardEvent("keydown", { key: "Escape" }));

    // The gesture ends as a cancel, with no drag or release, and Escape does
    // *not* also arrive as a keypress.
    expect(mouse).toEqual(["cancel"]);
    expect(keys).toEqual([]);
  });

  it("marks a number-pad digit, and sends the pad's other keys as the keys they name", async () => {
    const { view, keys } = makeKeyView();
    const NUMPAD = 3;
    for (const key of ["7", "ArrowUp", "Enter"])
      await view.handleKeyEvent(
        new KeyboardEvent("keydown", { key, location: NUMPAD }),
      );
    await view.handleKeyEvent(new KeyboardEvent("keydown", { key: "7" }));
    expect(keys).toEqual([
      PuzzleButton.MOD_NUM_KEYPAD | 0x37,
      PuzzleButton.CURSOR_UP,
      PuzzleButton.CURSOR_SELECT,
      0x37,
    ]);
  });

  it("keeps claiming Escape at the document level", () => {
    // The bubbled path only forwards keys `wantsKeyEvent` claims, so the fix
    // above reaches a puzzle that is not focused only if this stays true.
    expect(
      makeView().wantsKeyEvent(new KeyboardEvent("keydown", { key: "Escape" })),
    ).toBe(true);
  });
});

/**
 * A game reads the same two buttons from a mouse and a finger, with nothing
 * telling it which pressed them, and no key held with a press changes them
 * (`one-pointer-for-mouse-and-touch`). That is what makes "touch alone" follow
 * from "mouse alone", so it is asserted here, on the codes a game receives, and
 * nowhere below.
 */
describe("one pointer, two buttons", () => {
  function sent(overrides: Record<string, unknown>) {
    const received: number[] = [];
    const puzzle = {
      processMouse: vi.fn(async (_l: { x: number; y: number }, button: number) => {
        received.push(button);
        return true;
      }),
    };
    const view = makeView();
    // The long-press and two-finger detectors are `touch.test.ts`'s; here a
    // touch press is delivered at once, as a tap.
    view.longPress = false;
    view.twoFingerTap = false;
    Object.defineProperty(view, "puzzle", { value: puzzle, writable: true });
    Object.defineProperty(view, "canvas", {
      value: {
        getBoundingClientRect: () => ({ left: 0, top: 0 }),
        setPointerCapture: vi.fn(),
        hasPointerCapture: () => false,
        releasePointerCapture: vi.fn(),
      },
      writable: true,
    });
    const host = view as unknown as PointerHost;
    return (async () => {
      await host.handlePointerDown(pointerEvent("pointerdown", overrides));
      await host.handlePointerUp(pointerEvent("pointerup", overrides));
      return received;
    })();
  }

  const LEFT = [PuzzleButton.LEFT_BUTTON, PuzzleButton.LEFT_RELEASE];
  const RIGHT = [PuzzleButton.RIGHT_BUTTON, PuzzleButton.RIGHT_RELEASE];
  const RIGHT_PRESS = { button: 2, buttons: 2 };

  it("a finger's or a pen's tap sends exactly what a click sends", async () => {
    expect(await sent({})).toEqual(LEFT);
    expect(await sent({ pointerType: "touch" })).toEqual(LEFT);
    expect(await sent({ pointerType: "pen" })).toEqual(LEFT);
  });

  it("a right-click sends the right button", async () => {
    expect(await sent(RIGHT_PRESS)).toEqual(RIGHT);
  });

  it("a key held with a press changes nothing", async () => {
    for (const held of [{ shiftKey: true }, { ctrlKey: true }, { metaKey: true }]) {
      expect(await sent(held)).toEqual(LEFT);
      expect(await sent({ ...RIGHT_PRESS, ...held })).toEqual(RIGHT);
    }
  });

  it("the middle button sends nothing", async () => {
    expect(await sent({ button: 1, buttons: 4 })).toEqual([]);
  });
});

describe("a finger held still", () => {
  /** What a finger held past the hold time, then lifted, sends to a game
   * that holds a long press or does not. */
  async function held(longPressHolds: boolean, swapMouseButtons = false) {
    vi.useFakeTimers();
    try {
      const received: (number | "cancel")[] = [];
      const puzzle = {
        longPressHolds,
        ignoresSecondaryButton: false,
        cancelPress: vi.fn(async () => {
          received.push("cancel");
        }),
        processMouse: vi.fn(async (_l: { x: number; y: number }, button: number) => {
          received.push(button);
          return true;
        }),
      };
      const view = makeView();
      view.twoFingerTap = false;
      view.secondaryButtonAudioVolume = 0;
      view.swapMouseButtons = swapMouseButtons;
      Object.defineProperty(view, "puzzle", { value: puzzle, writable: true });
      Object.defineProperty(view, "canvas", {
        value: {
          getBoundingClientRect: () => ({ left: 0, top: 0 }),
          setPointerCapture: vi.fn(),
          hasPointerCapture: () => false,
          releasePointerCapture: vi.fn(),
        },
        writable: true,
      });
      const host = view as unknown as PointerHost;
      const touch = { pointerType: "touch", target: document.createElement("div") };
      const down = host.handlePointerDown(pointerEvent("pointerdown", touch));
      await vi.advanceTimersByTimeAsync(view.secondaryButtonHoldTime + 1);
      await down;
      await host.handlePointerUp(pointerEvent("pointerup", touch));
      return received;
    } finally {
      vi.useRealTimers();
    }
  }

  it("is the left press held, which its lift cancels, where the game holds it", async () => {
    expect(await held(true)).toEqual([PuzzleButton.LEFT_BUTTON, "cancel"]);
    // The Right click toggle changes a tap, and not the hold.
    expect(await held(true, true)).toEqual([PuzzleButton.LEFT_BUTTON, "cancel"]);
  });

  it("is the right button where the game does not", async () => {
    expect(await held(false)).toEqual([
      PuzzleButton.RIGHT_BUTTON,
      PuzzleButton.RIGHT_RELEASE,
    ]);
  });
});

describe("two moving fingers are the view's", () => {
  const finger = (type: string, pointerId: number, clientX: number) =>
    pointerEvent(type, {
      pointerType: "touch",
      pointerId,
      isPrimary: pointerId === 1,
      clientX,
      clientY: 0,
    });

  /** A view whose touch presses are sent at once, recording its zooms. */
  function touchView() {
    const made = makePointerView();
    const view = made.host as unknown as PuzzleViewInteractive;
    view.longPress = false;
    view.twoFingerTap = false;
    const zooms: number[] = [];
    Reflect.set(view, "gestureView", (factor: number) => zooms.push(factor));
    Reflect.set(view, "settleView", async () => {});
    return { ...made, zooms };
  }

  /** A second finger lands and pinches: taken in one frame, then moved in the
   * next, which its lift ends. */
  async function pinch(host: PointerHost) {
    await host.handlePointerDown(finger("pointerdown", 2, 100));
    await host.handlePointerMove(finger("pointermove", 2, 120));
    Reflect.get(host, "stepTouches").call(host);
    await host.handlePointerMove(finger("pointermove", 2, 200));
  }

  it("a pinch cancels the stroke, and a finger left behind starts none", async () => {
    const { host, received, zooms, answerPress } = touchView();
    answerPress();
    await host.handlePointerDown(finger("pointerdown", 1, 0));
    await pinch(host);
    await host.handlePointerUp(finger("pointerup", 2, 200));
    await host.handlePointerMove(finger("pointermove", 1, 80));
    await host.handlePointerUp(finger("pointerup", 1, 80));
    expect(received).toEqual([PuzzleButton.LEFT_BUTTON, "cancel"]);
    expect(zooms).toEqual([200 / 120]);
  });

  it("a pinch cancels a press the game has not answered yet", async () => {
    const { host, received, inFlight, answerPress } = touchView();
    const down = host.handlePointerDown(finger("pointerdown", 1, 0));
    await inFlight();
    await pinch(host);
    await host.handlePointerUp(finger("pointerup", 2, 200));
    await host.handlePointerUp(finger("pointerup", 1, 0));
    answerPress();
    await down;
    expect(received).toEqual([PuzzleButton.LEFT_BUTTON, "cancel"]);
  });

  it("the next stroke after a pinch is the game's", async () => {
    const { host, received, answerPress } = touchView();
    answerPress();
    await host.handlePointerDown(finger("pointerdown", 1, 0));
    await pinch(host);
    await host.handlePointerUp(finger("pointerup", 1, 0));
    await host.handlePointerUp(finger("pointerup", 2, 200));
    received.length = 0;
    await host.handlePointerDown(finger("pointerdown", 1, 0));
    await host.handlePointerUp(finger("pointerup", 1, 0));
    expect(received).toEqual([PuzzleButton.LEFT_BUTTON, PuzzleButton.LEFT_RELEASE]);
  });
});

describe("one finger on a zoomed board", () => {
  const at = (type: string, clientX: number, overrides: Record<string, unknown> = {}) =>
    pointerEvent(type, { clientX, clientY: 40, ...overrides });

  /** A zoomed view whose game answers `dragAddsNothing` when the test says,
   * recording what it asked and how the view moved. */
  function zoomedView({ consumed = true, zoom = 2 } = {}) {
    const made = makePointerView(consumed);
    const { host } = made;
    made.answerPress();
    Reflect.set(host, "zoom", zoom);
    Reflect.set(host, "boardView", {
      board: { w: 900, h: 900 },
      canvas: { w: 300, h: 300 },
      origin: { x: 0, y: 0 },
    });
    Reflect.set(host, "settleView", async () => {});
    const pans: { x: number; y: number }[] = [];
    Reflect.set(
      host,
      "gestureView",
      (_f: number, _at: unknown, by?: { x: number; y: number }) => {
        if (by) pans.push(by);
      },
    );
    const asked: unknown[][] = [];
    let answer: (pans: boolean) => void = () => {};
    const puzzle = Reflect.get(host, "puzzle") as Record<string, unknown>;
    puzzle["dragAddsNothing"] = vi.fn(
      (...args: unknown[]) =>
        new Promise<boolean>((resolve) => {
          asked.push(args);
          answer = resolve;
        }),
    );
    const settled = async () => {
      for (let i = 0; i < 5; i++) await Promise.resolve();
    };
    return { ...made, pans, asked, answer: (p: boolean) => answer(p), settled };
  }

  it("pans where the drag means nothing, from where the threshold was passed", async () => {
    const { host, received, pans, asked, answer, settled } = zoomedView();
    await host.handlePointerDown(at("pointerdown", 40));
    await host.handlePointerMove(at("pointermove", 45));
    await host.handlePointerMove(at("pointermove", 60));
    await host.handlePointerMove(at("pointermove", 65));
    expect(asked).toEqual([
      [{ x: 40, y: 40 }, { x: 299, y: 40 }, PuzzleButton.LEFT_BUTTON],
    ]);
    answer(true);
    await settled();
    await host.handlePointerMove(at("pointermove", 75));
    await host.handlePointerUp(at("pointerup", 75));
    expect(received).toEqual([
      PuzzleButton.LEFT_BUTTON,
      PuzzleButton.LEFT_DRAG,
      "cancel",
    ]);
    expect(pans).toEqual([
      { x: 5, y: 0 },
      { x: 10, y: 0 },
    ]);
  });

  it("gives the game every held event where the drag means something", async () => {
    const { host, received, pans, answer, settled } = zoomedView();
    await host.handlePointerDown(at("pointerdown", 40));
    await host.handlePointerMove(at("pointermove", 60));
    await host.handlePointerMove(at("pointermove", 70));
    await host.handlePointerUp(at("pointerup", 70));
    expect(received).toEqual([PuzzleButton.LEFT_BUTTON]);
    answer(false);
    await settled();
    expect(received).toEqual([
      PuzzleButton.LEFT_BUTTON,
      PuzzleButton.LEFT_DRAG,
      PuzzleButton.LEFT_DRAG,
      PuzzleButton.LEFT_RELEASE,
    ]);
    expect(pans).toEqual([]);
  });

  it("a release while the game is asked ends the pan, and makes no move", async () => {
    const { host, received, answer, settled } = zoomedView();
    await host.handlePointerDown(at("pointerdown", 40));
    await host.handlePointerMove(at("pointermove", 60));
    await host.handlePointerUp(at("pointerup", 60));
    answer(true);
    await settled();
    await host.handlePointerMove(at("pointermove", 90));
    expect(received).toEqual([PuzzleButton.LEFT_BUTTON, "cancel"]);
    expect(Reflect.get(host, "panning")).toBeNull();
  });

  it("asks nothing on a fitted board, or of the right button", async () => {
    for (const [zoom, press] of [
      [1, {}],
      [2, { button: 2, buttons: 2 }],
    ] as const) {
      const { host, received, asked } = zoomedView({ zoom });
      await host.handlePointerDown(at("pointerdown", 40, press));
      await host.handlePointerMove(at("pointermove", 80, press));
      await host.handlePointerUp(at("pointerup", 80, press));
      expect(asked).toEqual([]);
      expect(received).toHaveLength(3);
    }
  });

  it("pans at once from a press the game declines", async () => {
    const { host, received, pans, asked } = zoomedView({ consumed: false });
    await host.handlePointerDown(at("pointerdown", 40));
    await host.handlePointerMove(at("pointermove", 50));
    await host.handlePointerUp(at("pointerup", 50));
    expect(asked).toEqual([]);
    expect(received).toEqual([PuzzleButton.LEFT_BUTTON, PuzzleButton.LEFT_RELEASE]);
    expect(pans).toEqual([{ x: 10, y: 0 }]);
  });
});

describe("a wheel over the board", () => {
  function wheeled(zoomed: boolean, init: WheelEventInit) {
    const { host } = makePointerView();
    const moves: [number, { x: number; y: number } | null][] = [];
    Reflect.set(host, "zoom", zoomed ? 2 : 1);
    Reflect.set(host, "settleView", async () => {});
    Reflect.set(
      host,
      "gestureView",
      (factor: number, _at: unknown, by?: { x: number; y: number }) =>
        moves.push([factor, by ?? null]),
    );
    const event = new WheelEvent("wheel", { ...init, cancelable: true });
    // happy-dom's `WheelEvent` is no `MouseEvent`, so it drops this.
    Object.defineProperty(event, "ctrlKey", { value: init.ctrlKey === true });
    Reflect.get(host, "handleWheel").call(host, event);
    return { moves, prevented: event.defaultPrevented };
  }

  it("is the page's when fitted, and pans when zoomed", () => {
    expect(wheeled(false, { deltaY: 100 })).toEqual({ moves: [], prevented: false });
    expect(wheeled(true, { deltaX: 5, deltaY: 100 })).toEqual({
      moves: [[1, { x: -5, y: -100 }]],
      prevented: true,
    });
  });

  it("zooms in with Ctrl when turned away, fitted or not", () => {
    for (const zoomed of [false, true]) {
      const { moves, prevented } = wheeled(zoomed, { deltaY: -100, ctrlKey: true });
      expect(prevented).toBe(true);
      expect(moves).toHaveLength(1);
      expect(moves[0][0]).toBeGreaterThan(1);
    }
  });
});

describe("pointer coordinates", () => {
  // Both terms of the canvas-relative subtraction are fractional in general: a
  // pointer reports a sub-pixel position, and a centered canvas routinely lands
  // on a half-pixel edge. Games draw with whole-pixel arithmetic that has no
  // slack for the difference -- Map's drag blob saves a TILESIZE+3 blitter that
  // is exactly flush with the circle it covers at even tile sizes, so a
  // fractional origin (truncated by getImageData) left the circle's rightmost
  // column and bottom row unerased: a trail of scratch marks along the drag.
  const HALF_PIXEL_CANVAS = { left: 263.5, top: 109.5 };

  it("delivers whole-pixel coordinates from a sub-pixel pointer", async () => {
    const { host, locations, answerPress } = makePointerView(true, HALF_PIXEL_CANVAS);

    answerPress(); // press round-trip completes immediately
    await host.handlePointerDown(
      pointerEvent("pointerdown", { clientX: 522.1099853, clientY: 312.4400024 }),
    );
    await host.handlePointerMove(
      pointerEvent("pointermove", { clientX: 529.4799805, clientY: 315.5499878 }),
    );

    // Floor, not round: the second point's .98 must not carry to 266. Games
    // locate a cell by `Math.floor(x / tileSize)`, and flooring first leaves
    // that unchanged -- rounding would shift every cell boundary by half a
    // pixel.
    expect(locations).toEqual([
      { x: 258, y: 202 },
      { x: 265, y: 206 },
    ]);
  });
});

describe("the board, to a screen reader", () => {
  it("names the focused wrapper for the game and carries the status line", async () => {
    const view = makeView();
    (view as unknown as { puzzle: object }).puzzle = {
      displayName: "Net",
      statusbarText: "Active: 8/25",
      hintRepaintIn: () => null,
      setBoardArea: () => {},
      tracksHover: async () => false,
    };
    document.body.append(view);
    await view.updateComplete;
    const wrapper = view.shadowRoot?.querySelector('[part="content"]');
    expect(wrapper?.getAttribute("role")).toBe("group");
    expect(wrapper?.getAttribute("aria-label")).toBe("Net board");
    // What the canvas is described by (`createCanvas`).
    expect(view.shadowRoot?.getElementById("boardStatus")?.textContent).toBe(
      "Active: 8/25",
    );
    view.remove();
  });
});
