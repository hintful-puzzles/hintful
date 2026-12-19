/*
 * Touch input utilities
 */

export interface DetectSecondaryButtonOptions {
  /**
   * Whether to detect long-press as the secondary button.
   */
  longPress?: boolean;

  /**
   * Whether to detect two-finger-tap as the secondary button. (Detection
   * occurs when the second finger is released; the first finger can remain
   * down for a right-drag.)
   */
  twoFingerTap?: boolean;

  /**
   * How long (in msec) to wait before deciding whether it's the secondary
   * button. This is both the minimum length of a long-press and the maximum
   * time between first and second fingers in a two-finger-tap.
   */
  holdTime?: number;

  /**
   * If the finger moves further than this before holdTime, it's _not_ the
   * secondary button. (CSS pixels, radius around the initial pointerdown.)
   */
  dragThreshold?: number;
}

export interface DetectSecondaryButtonResult {
  isSecondary: boolean;
  /** Whether it was a long press, and not a two-finger tap. */
  longPress?: true;
  unhandledEvent?: PointerEvent;
}

/**
 * Detects emulated secondary (right-click) button on a touch device, using
 * either long-press, two-finger-tap, or both.
 *
 * May delay up to twice holdTime. Note that browsers reuse event objects,
 * so the event should not be used after calling (since this is async).
 *
 * May also return a later PointerEvent that was received during the detection
 * process (e.g., the pointerup event for a short tap). This unhandledEvent
 * will have the same target as the initial event, but not necessarily the
 * same pointerId.
 */
export async function detectSecondaryButton(
  event: PointerEvent,
  {
    longPress = true,
    twoFingerTap = true,
    holdTime = 350,
    dragThreshold = 8,
  }: DetectSecondaryButtonOptions,
): Promise<DetectSecondaryButtonResult> {
  if (!(longPress || twoFingerTap) || holdTime <= 0 || event.pointerType !== "touch") {
    return { isSecondary: false };
  }
  if (
    event.type !== "pointerdown" ||
    !event.isPrimary ||
    !(event.target instanceof HTMLElement)
  ) {
    throw new TypeError(
      `Invalid initial event type=${event.type} isPrimary=${event.isPrimary}`,
    );
  }

  // Captured now, since the event may be reused.
  const { pointerId, pointerType, clientX, clientY, target } = event;
  return new Promise<DetectSecondaryButtonResult>((answer) => {
    const options = { longPress, twoFingerTap, holdTime, dragThreshold };
    const press: Press = {
      ...{ pointerId, pointerType, clientX, clientY, target, options },
      second: null,
      timeoutId: 0,
      resolve: answer,
    };
    watch(press, answer);
  });
}

/** The press being watched: what its first finger was, and what has joined it. */
interface Press {
  readonly pointerId: number;
  readonly pointerType: string;
  readonly clientX: number;
  readonly clientY: number;
  readonly target: HTMLElement;
  readonly options: Required<DetectSecondaryButtonOptions>;
  /** A second finger, once one is down. */
  second: { pointerId: number; clientX: number; clientY: number } | null;
  timeoutId: number;
  /** Stop listening and answer. */
  resolve: (result: DetectSecondaryButtonResult) => void;
}

type Handler = (e: PointerEvent) => void;

function movedPast(
  press: Press,
  from: { clientX: number; clientY: number },
  e: PointerEvent,
): boolean {
  const dx = e.clientX - from.clientX;
  const dy = e.clientY - from.clientY;
  const { dragThreshold } = press.options;
  return dx * dx + dy * dy > dragThreshold * dragThreshold;
}

/** What the press's own element says of the first finger. */
function targetHandlers(press: Press): Record<"move" | "up" | "cancel", Handler> {
  return {
    move: (e) => {
      if (e.pointerId === press.pointerId && movedPast(press, press, e)) {
        press.resolve({ isSecondary: false, unhandledEvent: e }); // drag
      }
    },
    up: (e) => {
      if (e.pointerId === press.pointerId) {
        // If two fingers are down, releasing either is a two finger tap
        const isSecondary = press.second !== null;
        press.resolve({ isSecondary, unhandledEvent: e });
      } else if (e.pointerType === press.pointerType) {
        // Any other finger is some other gesture
        press.resolve({ isSecondary: false });
      }
    },
    cancel: (e) => {
      if (e.pointerId === press.pointerId) {
        press.resolve({ isSecondary: false, unhandledEvent: e });
      } else if (e.pointerType === press.pointerType) {
        press.resolve({ isSecondary: false });
      }
    },
  };
}

function secondFingerDown(press: Press, e: PointerEvent): void {
  if (e.pointerType !== press.pointerType) return;
  if (
    e.pointerId === press.pointerId || // double click?
    e.pointerId === press.second?.pointerId || // multi double click?
    !press.options.twoFingerTap ||
    press.second !== null // three or more fingers down
  ) {
    press.resolve({ isSecondary: false });
  } else {
    // A second finger is down; reset timeout and wait for up
    press.second = { pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY };
    clearTimeout(press.timeoutId);
    press.timeoutId = window.setTimeout(() => {
      // Since two fingers were involved, cannot be a long press
      press.resolve({ isSecondary: false });
    }, press.options.holdTime);
  }
}

/**
 * What the window says of every other finger. For two finger tap, must watch
 * the entire window, not just the target element. (Also used to reject long
 * press if another finger goes down anywhere.) These are passive, capture phase
 * handlers on the window, so the events are never unhandledEvent.
 */
function windowHandlers(press: Press): Record<"down" | "move" | "up", Handler> {
  return {
    down: (e) => secondFingerDown(press, e),
    move: (e) => {
      const { second } = press;
      if (second && e.pointerId === second.pointerId && movedPast(press, second, e)) {
        press.resolve({ isSecondary: false });
      }
    },
    up: (e) => {
      if (e.pointerId === press.second?.pointerId) {
        // Second finger up before timeout: two finger tap
        press.resolve({ isSecondary: true });
      } else if (
        e.pointerType === press.pointerType &&
        e.pointerId !== press.pointerId
      ) {
        press.resolve({ isSecondary: false });
      } // else pointerId covered by the target's own `up`
    },
  };
}

/** Listen for how the press turns out, and answer once. */
function watch(press: Press, answer: (result: DetectSecondaryButtonResult) => void) {
  const { target } = press;
  const own = targetHandlers(press);
  const all = windowHandlers(press);
  press.resolve = (result) => {
    clearTimeout(press.timeoutId);
    target.removeEventListener("pointermove", own.move);
    target.removeEventListener("pointerup", own.up);
    target.removeEventListener("pointercancel", own.cancel);
    window.removeEventListener("pointerdown", all.down);
    window.removeEventListener("pointermove", all.move);
    window.removeEventListener("pointerup", all.up);
    answer(result);
  };

  target.addEventListener("pointermove", own.move, { passive: true });
  target.addEventListener("pointerup", own.up);
  target.addEventListener("pointercancel", own.cancel);

  const windowOptions = { capture: true, passive: true };
  window.addEventListener("pointerdown", all.down, windowOptions);
  window.addEventListener("pointermove", all.move, windowOptions);
  window.addEventListener("pointerup", all.up, windowOptions);

  press.timeoutId = window.setTimeout(() => {
    press.resolve(
      press.options.longPress
        ? { isSecondary: true, longPress: true }
        : { isSecondary: false },
    );
  }, press.options.holdTime);
}
