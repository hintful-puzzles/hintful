/** Lamps as a game ID writes them, for the tests: a `.` between two, a small
 * letter a wire live where its switch is up, and a capital one live where it is
 * down. */

import { DOWN, type Lamp, UP, wireOf } from "../fill/lamps/lamps.ts";

export const lampsOfText = (text: string): Lamp[] =>
  text
    .split(".")
    .map((lamp) =>
      [...lamp].map((ch) =>
        wireOf(
          ch.toLowerCase().charCodeAt(0) - 97,
          ch === ch.toLowerCase() ? UP : DOWN,
        ),
      ),
    );
