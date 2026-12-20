/**
 * Runs `job` over `items` in order, with at most `limit` in flight, and gives
 * each item's outcome: what its job resolved to, or `false` if it threw. No
 * outcome rejects, so a caller can await one without guarding it.
 *
 * Jobs start in the order given, so a consumer that walks the same list in
 * the same order always finds its next item among those already started.
 */
export function runBounded<T>(
  items: readonly T[],
  limit: number,
  job: (item: T) => Promise<boolean>,
): Map<T, Promise<boolean>> {
  const outcomes = new Map<T, Promise<boolean>>();
  const starts: (() => void)[] = [];
  let running = 0;

  const next = () => {
    while (running < limit && starts.length > 0) {
      running++;
      starts.shift()?.();
    }
  };

  for (const item of items) {
    outcomes.set(
      item,
      new Promise<boolean>((resolve) => {
        starts.push(() => {
          // Settled by the catch, so it never rejects.
          void job(item)
            .catch(() => false)
            .then((outcome) => {
              running--;
              resolve(outcome);
              next();
            });
        });
      }),
    );
  }
  next();
  return outcomes;
}
