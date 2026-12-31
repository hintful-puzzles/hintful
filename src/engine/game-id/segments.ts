/**
 * **A desc written and read by segments**: a description's `id:` lists
 * entries, and each entry's kind writes and reads its own part of the desc,
 * in the order listed. A family of games registers its kinds by the key that
 * names each, with what its kinds write from (`E`) and read into (`D`).
 *
 * The idea is cspuz's serializer combinators.
 */

import { kindsByFirstKey } from "../contract/kinds.ts";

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

/** A desc's writer and reader, by the kinds of `kinds`. An entry's kind is the
 * first whose key it holds. */
export function segmentCodec<E, D>() {
  return <M extends { readonly [K in keyof M]: object }>(
    table: {
      readonly [K in keyof M]: SegmentKind<M[K], E, D>;
    },
  ) => {
    const kinds = kindsByFirstKey<M>(
      table,
      (seg) => new Error(`id: no segment kind for ${JSON.stringify(seg)}`),
    );
    return {
      encode: (id: readonly M[keyof M][], cx: E): string =>
        id
          .map((entry) => kinds.read(entry, (key, seg) => table[key].encode(seg, cx)))
          .join(""),
      decode: (id: readonly M[keyof M][], cx: D): void => {
        for (const entry of id)
          kinds.read(entry, (key, seg) => table[key].decode(seg, cx));
      },
    };
  };
}
