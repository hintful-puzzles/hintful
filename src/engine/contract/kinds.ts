/**
 * **Kinds held by key**: a table with a record for each kind of a thing, under
 * the key an entry of that kind holds, and the one way to find an entry's
 * record in it.
 *
 * `M` maps each key to what an entry of its kind is. `read` hands its callback
 * the key and the entry as a pair of one kind, unknown which, so the callback
 * can index a table typed by `M` and call what it finds with that entry and
 * with no other. Outside `read` the two are a union each, which says nothing of
 * their belonging together.
 */

/** How an entry's kind is found in a table of the kinds of `M`. */
export interface Kinds<M> {
  readonly keys: readonly (keyof M)[];
  /** The key of `entry`'s kind. Throws where it has none. */
  keyOf(entry: object): keyof M;
  /** What `by` makes of `entry`, told the key of its kind. */
  read<R>(entry: M[keyof M], by: <K extends keyof M>(key: K, entry: M[K]) => R): R;
}

/** A kind for each key, each entry an object. */
type Entries<M> = { readonly [K in keyof M]: object };

/** A kind for each key, each entry holding the key of its kind. */
type HoldingTheirKey<M> = {
  readonly [K in keyof M]: { readonly [key in K]: unknown };
};

function kindsBy<M extends Entries<M>>(
  table: { readonly [K in keyof M]: unknown },
  choose: (held: readonly (keyof M)[], entry: object) => keyof M,
): Kinds<M> {
  // A table is a literal of its type, so it has no key its type does not.
  const keys = Object.keys(table) as (keyof M)[];
  const keyOf = (entry: object) =>
    choose(
      keys.filter((k) => k in entry),
      entry,
    );
  return { keys, keyOf, read: (entry, by) => by(keyOf(entry), entry) };
}

/** The kinds of `table`, whose entries hold one of its keys each, so its order
 * decides nothing. `what` says in the error what the key does for an entry. */
export const kindsByOneKey = <M extends HoldingTheirKey<M>>(
  table: { readonly [K in keyof M]: unknown },
  what: string,
): Kinds<M> =>
  kindsBy<M>(table, (held) => {
    if (held.length !== 1)
      throw new Error(`${what} by one key, and this by [${held.map(String)}]`);
    return held[0];
  });

/** The kinds of `table`, an entry's the first of its keys the entry holds: a
 * key that an entry of another kind may also hold comes after that kind's.
 * `none` is the error for an entry that holds none. */
export const kindsByFirstKey = <M extends Entries<M>>(
  table: { readonly [K in keyof M]: unknown },
  none: (entry: object) => Error,
): Kinds<M> =>
  kindsBy<M>(table, ([first], entry) => {
    if (first === undefined) throw none(entry);
    return first;
  });
