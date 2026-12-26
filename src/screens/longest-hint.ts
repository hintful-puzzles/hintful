import { NARRATION_LIMIT } from "../engine/contract/hint-words.ts";
import type { HintSpan } from "../engine/contract/types.ts";

/** Words of a hint's usual make: plain words, references, and a number or a
 * color among them, longer together than any hint may be. */
const SAMPLE: readonly HintSpan[] = [
  { text: "Region 1 or, via the chain, region 4 is violet, both beside ", ref: null },
  { text: "the ringed region", ref: 0 },
  { text: ", so it can't be violet; ", ref: null },
  { text: "the outlined pair", ref: 1 },
  { text: " uses both green and yellow, which leaves ", ref: null },
  { text: "this region", ref: 2 },
  {
    text: " only red, and red must go there, since no other color is left.",
    ref: null,
  },
];

/**
 * A sentence as long as a hint's may be ({@link NARRATION_LIMIT}), cut from
 * {@link SAMPLE}: the room kept for a hint is measured by it, so that room
 * follows the limit and the window's width. It takes three rows from 360 px up,
 * as every hint does there, and four at 320.
 */
export const LONGEST_HINT: readonly HintSpan[] = (() => {
  const out: HintSpan[] = [];
  let left = NARRATION_LIMIT;
  for (const span of SAMPLE) {
    if (left === 0) break;
    const text = span.text.slice(0, left);
    out.push({ ...span, text });
    left -= text.length;
  }
  return out;
})();

/** The longest journey label a hint shows over its words. */
export const LONGEST_JOURNEY = "Step 9 of 9";
