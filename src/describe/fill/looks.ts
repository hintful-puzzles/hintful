/**
 * What a description's values look like on the board: an alphabet of letters,
 * or pictures in the glyphs' place, refused where a board cannot draw them.
 */

import { PAINTERS, type Painter } from "../../engine/render/pieces/index.ts";
import { CompileError } from "../compile-sorts.ts";
import type { PlayJson } from "../description.ts";

/** Refuses an alphabet (`letters`, a string) that draws two values alike:
 * a letter of either case types one value. */
export function checkAlphabet(at: string, letters?: true | string): void {
  if (typeof letters !== "string") return;
  if (new Set(letters.toUpperCase()).size !== letters.length)
    throw new CompileError(`${at}: letters ${letters} draws two values alike`);
}

/** Refuses pictures (`numbers.pictures`) a board cannot draw: a painter no
 * description may name; values painted that are not 1 up, or not those
 * named, or an alphabet
 * they do not each have a letter of; a raised value, a block as tall as its
 * number; an empty square, which is a cross; and, where the player may
 * switch the pictures for the glyphs, a letter A, whose key switches them. */
export function checkPictures(numbers: PlayJson["numbers"]): void {
  const pictures = numbers?.pictures;
  if (pictures === undefined) return;
  const values = Object.keys(pictures.paint).map(Number);
  for (const [v, paint] of Object.entries(pictures.paint))
    if (!(paint in PAINTERS))
      throw new CompileError(`play numbers pictures: ${v}'s painter ${paint} is none`);
  if (!values.sort((a, b) => a - b).every((v, i) => v === i + 1))
    throw new CompileError("play numbers pictures: the values painted are not 1 up");
  const named = Object.keys(pictures.names).map(Number);
  if (named.length !== values.length || !values.every((v) => named.includes(v)))
    throw new CompileError(
      "play numbers pictures: the values named are not those painted",
    );
  const letters = numbers?.letters;
  if (typeof letters === "string" && letters.length !== values.length)
    throw new CompileError(
      `play numbers pictures: ${values.length} values painted, and the alphabet ${letters} has ${letters.length} letters`,
    );
  if (
    pictures.pref !== undefined &&
    (letters === true || (typeof letters === "string" && /a/i.test(letters)))
  )
    throw new CompileError(
      "play numbers pictures: A switches the pictures, and types a letter",
    );
  if (numbers?.raised === true)
    throw new CompileError("play numbers: raised, and drawn as pictures");
  if (numbers?.empty !== undefined)
    throw new CompileError("play numbers: an empty square, and drawn as pictures");
  if (pictures.labeled !== true) return;
  for (const [v, paint] of Object.entries(pictures.paint))
    if ((PAINTERS as Record<string, Painter>)[paint].label === undefined)
      throw new CompileError(
        `play numbers pictures: labeled, and ${v}'s painter ${paint} takes no numeral`,
      );
  if (letters === true || (typeof letters === "string" && /l/i.test(letters)))
    throw new CompileError("play numbers pictures: L numbers them, and types a letter");
}
