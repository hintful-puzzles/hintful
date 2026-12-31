/**
 * What a value is, asked so that the answer is a type: a test written out as
 * `typeof v === "object"` or `Array.isArray(v)` leaves the reader to cast.
 */

/** Whether `v` is an object of fields: no list, and no `null`. */
export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Whether `v` is a list. `Array.isArray` asks for one that may be written to,
 * so it leaves a `readonly` list among what `v` may be where it is none. */
export const isList = (v: unknown): v is readonly unknown[] => Array.isArray(v);
