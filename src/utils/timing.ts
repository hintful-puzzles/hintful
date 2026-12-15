/**
 * Returns a promise that resolves on the next animation frame.
 */
export const nextAnimationFrame = () =>
  new Promise((resolve) => requestAnimationFrame(resolve));

/**
 * Returns a promise that resolves after ms milliseconds.
 */
export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A debounced function, with `flush()` to make a pending call at once. */
export type Debounced<A extends unknown[], R> = ((...args: A) => void) & {
  /** The pending call's result, or `null` when nothing was pending. */
  flush(): R | null;
};

/**
 * Returns a function that collapses multiple calls to func during delayMs
 * into a single call occurring at the end of delayMs. Timing restarts on each
 * call, so periodic calls at slightly less than delayMs will result in func
 * never getting called.
 *
 * `flush()` makes the pending call, with the latest arguments, at once, and
 * returns its result; with nothing pending it does nothing. A page about to be
 * hidden flushes, because a hidden page may be frozen or discarded before the
 * timer fires.
 *
 * Delay is in milliseconds, and may be 0 to debounce only until the next tick.
 */
export const debounce = <A extends unknown[], R>(
  func: (...args: A) => R,
  delayMs: number,
): Debounced<A, R> => {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let pendingArgs: A | null = null;

  const run = (): R | null => {
    const args = pendingArgs;
    if (timeoutId !== null) clearTimeout(timeoutId);
    timeoutId = null;
    pendingArgs = null;
    return args === null ? null : func(...args);
  };

  const debounced = (...args: A) => {
    pendingArgs = args;
    if (timeoutId !== null) clearTimeout(timeoutId);
    timeoutId = setTimeout(() => void run(), delayMs);
  };
  return Object.assign(debounced, { flush: run });
};

/**
 * Similar to debounce(), but allows one call to func every delayMs milliseconds.
 */
export const throttle = <T extends (...args: unknown[]) => unknown>(
  func: T,
  delayMs: number,
): ((this: ThisParameterType<T>, ...args: Parameters<T>) => void) => {
  let lastRun = 0;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  return function (this: ThisParameterType<T>, ...args: Parameters<T>) {
    const now = Date.now();
    if (now - lastRun >= delayMs) {
      func.apply(this, args);
      lastRun = now;
    } else if (!timeoutId) {
      timeoutId = setTimeout(
        () => {
          func.apply(this, args);
          lastRun = Date.now();
          timeoutId = null;
        },
        delayMs - (now - lastRun),
      );
    }
  };
};
