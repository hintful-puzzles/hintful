/**
 * A bitmap in a game ID as lowercase hex (upstream flip.c's `encode_bitmap`
 * and `decode_bitmap`): four bits a digit, the first bit the highest of its
 * digit, and the unused low bits of the last digit clear, so a bitmap is
 * written one way alone.
 */

import type { DescReader } from "./desc-reader.ts";

const HEX = "0123456789abcdef";

/** The first `len` values of `bmp`, each a bit set where it is not 0. */
export function encodeBitmap(bmp: ArrayLike<number>, len: number): string {
  const slen = (len + 3) >> 2;
  let out = "";
  for (let i = 0; i < slen; i++) {
    let v = 0;
    for (let j = 0; j < 4; j++) {
      if (i * 4 + j < len && bmp[i * 4 + j]) v |= 8 >> j;
    }
    out += HEX[v];
  }
  return out;
}

/** Read `len` bits, refusing any but as {@link encodeBitmap} writes them. */
export function readBitmap(r: DescReader, len: number): Uint8Array {
  const bmp = new Uint8Array(len);
  for (let i = 0; i * 4 < len; i++) {
    const used = Math.min(4, len - i * 4);
    const padding = (1 << (4 - used)) - 1;
    const v = HEX.indexOf(
      r.char((c) => HEX.includes(c) && (HEX.indexOf(c) & padding) === 0),
    );
    for (let j = 0; j < used; j++) bmp[i * 4 + j] = v & (8 >> j) ? 1 : 0;
  }
  return bmp;
}
