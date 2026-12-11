/** What a code of a segment's `codes` stands for, read alike by the segment
 * and by the compiler's check of it. The compiler runs under node's type
 * stripping, so this module imports nothing. */

/** What a code stands for: a kind whose number follows the code (`sum`); a
 * kind and one of its values, the code whole (`parity 0`); or that, and a
 * kind whose number may follow it at its element (`block 0, joins`), which
 * where nothing follows is none there, or the value after it
 * (`shape 1, number 0`: Patches' `S` a `?`, `S3` a 3). */
export interface CodeSaid {
  readonly kind: string;
  readonly value: number | null;
  readonly follows: string | null;
  /** The value of `follows` where no number follows the code; `null` where
   * it then has no clue there. */
  readonly unwritten: number | null;
}

export function codeSaid(said: string): CodeSaid {
  const [clue, after] = said.split(", ");
  const [kind, value] = clue.split(" ");
  const [follows, unwritten] = after === undefined ? [] : after.split(" ");
  return {
    kind,
    value: value === undefined ? null : Number(value),
    follows: follows ?? null,
    unwritten: unwritten === undefined ? null : Number(unwritten),
  };
}

/** Whether `code` is a number, which stands in place of a number of the
 * segment's own kind (Bricks' `7`), and not a code a clue is read by. */
export const isNumberCode = (code: string): boolean => /^[0-9]+$/.test(code);
