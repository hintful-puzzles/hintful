/**
 * A value the code knows is there and its type does not say so: these give it,
 * or throw naming what was missing, where a cast or a `!` would hand the
 * `undefined` on for another file to fail on.
 *
 * Reach for one last. A type that says the value is there is better, and so is
 * a loop written so that the question does not come up.
 */

/** `value`, which `what` names in the error where it is absent. */
export function need<T>(value: T, what: string): NonNullable<T> {
  if (value === null || value === undefined) throw new Error(`missing: ${what}`);
  return value;
}

/** What `map` holds at `key`, which must be there; `what` names what it holds. */
export function needAt<K, V>(
  map: ReadonlyMap<K, V> | null,
  key: K,
  what: string,
): NonNullable<V> {
  const value = map?.get(key);
  if (value === null || value === undefined)
    throw new Error(`missing: ${what} at ${String(key)}`);
  return value;
}
