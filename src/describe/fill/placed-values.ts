/** The values the player places on a board, as `play:` states them: the
 * buttons that place them, how each prints, the keypad that offers them, and
 * the ways a board of numbers draws one. */

import { EDGE_VALUE_PAINTERS } from "../../engine/render/pieces/edge-value.ts";
import { CompileError, type Env } from "../compile-sorts.ts";
import type { Description, DescriptionJson, PlayJson } from "../description.ts";
import { states } from "../expr.ts";
import { checkAlphabet } from "../settings/choice.ts";
import { checkPictures } from "./looks.ts";
import { checkPegs, probesRows } from "./row-score.ts";
import { partBound } from "./values.ts";

/** Refuses a typist's keyboard off the one board that takes it. */
function checkKeyboard(json: DescriptionJson, p: PlayJson): void {
  if (
    p.numbers?.keyboard === true &&
    (p.numbers.letters !== true || p.pegs !== undefined || !probesRows(json))
  )
    throw new CompileError(
      "play numbers: a keyboard, of letters from A on a board probed by rows with no pegs",
    );
}

/** The clue kinds whose number is a value, drawn as its glyph: each at a
 * slot of a board of numbers. */
export function glyphCluesOf(json: DescriptionJson): string[] {
  // A clue saying a value is drawn as its glyph, beyond a line's end.
  const glyphClues = Object.entries(json.clues ?? {})
    .filter(([, c]) => c.glyph === true)
    .map(([k]) => k);
  for (const k of glyphClues)
    if (json.play?.numbers === undefined || json.clues?.[k]?.at !== "slot")
      throw new CompileError(`clue ${k}: a glyph, not at a slot of a board of numbers`);
  return glyphClues;
}

/** Refuses a button value the player cannot place, and a value that does
 * not print the way its place prints values. */
export function checkValues(
  json: DescriptionJson,
  p: PlayJson,
  values: NonNullable<PlayJson["values"]>,
): void {
  for (const [button, v] of [
    ["primary", p.primary],
    ["secondary", p.secondary],
  ] as const)
    if (v !== undefined && values[v] === undefined)
      throw new CompileError(
        `play: the ${button} value ${v} is not one the player places`,
      );
  // A value on a cell prints as its glyph; one on an edge, which runs one of
  // two ways, as its edge painter says.
  const onEdges = json.answer.value.sort === "edge";
  for (const [v, { glyph, paint }] of Object.entries(values)) {
    if (!onEdges && glyph === undefined)
      throw new CompileError(`play values: ${v} has no glyph`);
    if (onEdges && glyph !== undefined)
      throw new CompileError(
        `play values: ${v} is on an edge, which its painter prints, and has a glyph`,
      );
    if (onEdges && !(paint in EDGE_VALUE_PAINTERS))
      throw new CompileError(
        `play values: ${v} is on an edge, and ${paint} is no edge painter`,
      );
  }
}

/** Refuses a keypad the params alone cannot give. */
export function checkKeypad(
  json: DescriptionJson,
  d: Description,
  env: Env,
  p: PlayJson,
): void {
  // The keypad is the domain, which the params alone must give: the board's,
  // or the numbers 1 to a cell's part's size, the part dealt to sizes drawn
  // from a list (Seismic's areas), whose largest is the keypad's last; or,
  // where the deal alone places some values (Undead's mirrors), the numbers
  // below them, those values differing from cell to cell.
  const given = Object.keys(p.given ?? {}).map(Number);
  if (p.numbers !== undefined && given.length > 0) {
    const least = Math.min(...given);
    if (given.some((v) => !given.includes(v + 1) && v !== Math.max(...given)))
      throw new CompileError(
        "play given: on a board of numbers, the values the deal alone places run on from one another",
      );
    for (const v of Object.keys(p.numbers.pictures?.paint ?? {}).map(Number))
      if (v >= least)
        throw new CompileError(
          `play given: ${least} and above are the deal's, and pictures paint ${v}`,
        );
  } else if (
    p.numbers !== undefined &&
    env.cellDomain &&
    partBound(d.domain, json) === null
  )
    throw new CompileError(
      "play numbers: the domain differs from cell to cell, and is no part's numbers",
    );
}

/** Refuses a board of numbers whose ways of drawing a value clash. */
export function checkNumbers(json: DescriptionJson, d: Description, p: PlayJson): void {
  // A raised value leans into the squares next door, where a gap or a clue
  // at a part's first square would be.
  if (p.numbers?.raised === true && (p.gaps !== undefined || p.signs !== undefined))
    throw new CompileError("play numbers: raised, on a board with gaps or part clues");
  // A block as tall as its value is a number's.
  if (p.numbers?.raised === true && p.numbers.letters !== undefined)
    throw new CompileError("play numbers: raised letters");
  checkAlphabet("play numbers", p.numbers?.letters);
  checkPictures(p.numbers);
  checkPegs(json, p);
  checkKeyboard(json, p);
  if (
    p.numbers?.zero === true &&
    (p.numbers.letters !== undefined || p.numbers.empty !== undefined)
  )
    throw new CompileError("play numbers: zero, with letters or an empty square");
  if (p.labels?.glyph === true && p.numbers === undefined)
    throw new CompileError(
      "play labels glyph: a label is drawn as a value, and play has no `numbers`",
    );
  // The empty square is the value a line holds more than once; its ball is
  // a clue at a square ruling that value out of it, and holds none itself.
  const empty = p.numbers?.empty;
  if (empty !== undefined) {
    if (d.repeat === null)
      throw new CompileError("play numbers empty: the answer declares no `repeat`");
    // A raised block is as tall as its number, and a cross has none.
    if (p.numbers?.raised === true)
      throw new CompileError("play numbers: raised, with an empty square");
    const ball = json.clues?.[empty.ball];
    if (ball?.at !== "cell" || !states(ball.value ?? null, "range(0, 0)"))
      throw new CompileError(
        `play numbers empty: ${empty.ball} is not a clue at a square holding no value`,
      );
  }
}
