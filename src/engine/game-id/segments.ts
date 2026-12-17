/**
 * **A desc written and read by segments**: a description's `id:` lists
 * entries, and each entry's kind writes and reads its own part of the desc,
 * in the order listed. A family of games registers its kinds by the key that
 * names each, with what its kinds write from (`E`) and read into (`D`).
 *
 * The idea is cspuz's serializer combinators.
 */

/** A kind of desc segment, `S` its entry in the description's `id:`. */
export interface SegmentKind<S, E, D> {
  /** What `seg` writes. */
  encode(seg: S, cx: E): string;
  /** Reads what `seg` wrote into `cx`, failing its reader on a desc that does
   * not hold. */
  decode(seg: S, cx: D): void;
}

/** The entry a registered kind `K` takes. */
type EntryOf<K> = K extends { encode(seg: infer S, cx: never): string } ? S : never;

/** The entry of any kind of the registered `K`. */
export type EntryIn<K> = { [key in keyof K]: EntryOf<K[key]> }[keyof K];

/**
 * What `table` holds for an entry's kind: the value under the first of its
 * keys the entry holds, so a key an entry of another kind may also hold comes
 * after that kind's.
 */
function byKind<V>(table: Readonly<Record<string, V>>): (seg: object) => V {
  const keys = Object.keys(table);
  return (seg) => {
    const key = keys.find((k) => k in seg);
    if (key === undefined)
      throw new Error(`id: no segment kind for ${JSON.stringify(seg)}`);
    return table[key];
  };
}

/** A desc's writer and reader, by the kinds of `kinds`. */
export function segmentCodec<E, D>() {
  return <K extends Readonly<Record<string, SegmentKind<never, E, D>>>>(kinds: K) => {
    // An entry holds its kind's key, so the kind found for it is its own.
    const kindOf = byKind(kinds) as (seg: object) => SegmentKind<object, E, D>;
    return {
      encode: (id: readonly (EntryIn<K> & object)[], cx: E): string =>
        id.map((seg) => kindOf(seg).encode(seg, cx)).join(""),
      decode: (id: readonly (EntryIn<K> & object)[], cx: D): void => {
        for (const seg of id) kindOf(seg).decode(seg, cx);
      },
    };
  };
}
