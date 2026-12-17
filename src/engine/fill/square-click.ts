/**
 * What a click does to a square (`play.click`): on a board of buttons a
 * toggle of the button's value with empty, or a cycle round empty and the
 * two values; on a board of numbers a cycle round empty and the values the
 * button goes round, from the value the square holds.
 */

/** The values each button goes round after empty (`FillPlay.click`), and
 * where one is, the press past its last value that strikes a note. */
export interface ClickCycles {
  readonly primary: readonly number[];
  readonly secondary: readonly number[];
  readonly strike?: ClickStrike;
}

/** A press of `button` past its last value that empties the square, and its
 * part's other open squares where it is played whole, and strikes `value`
 * from their notes; the next gives it back (upstream Magnets' `?`, a magnet
 * either way round). A part whose open squares hold just the rest is drawn
 * as `glyph` across it. */
export interface ClickStrike {
  readonly button: Button;
  readonly value: number;
  readonly glyph: string;
}

export type Button = "primary" | "secondary";

/** The value `button`'s cycle of `cycles` goes to from `v`: empty to the
 * first, each value to the next and the last to empty; a value the list does
 * not name stays. */
export function cycleNext(cycles: ClickCycles, button: Button, v: number): number {
  const list = cycles[button];
  if (v === 0) return list[0];
  const i = list.indexOf(v);
  return i < 0 ? v : (list[i + 1] ?? 0);
}

/** The fewest presses, by button, that take a square from `from` to `to`
 * round `cycles`. Throws where none do: a hint places only what a press can. */
export function pressesTo(cycles: ClickCycles, from: number, to: number): Button[] {
  const how = new Map<number, Button[]>([[from, []]]);
  const queue = [from];
  for (let v = queue.shift(); v !== undefined; v = queue.shift()) {
    const path = how.get(v) ?? [];
    if (v === to) return path;
    for (const button of ["primary", "secondary"] as const) {
      const next = cycleNext(cycles, button, v);
      if (!how.has(next)) {
        how.set(next, [...path, button]);
        queue.push(next);
      }
    }
  }
  throw new Error(`click: no presses take ${from} to ${to}`);
}

/** What a click on a board of buttons reads of `play`: the compiler gives
 * cycles by button to a board of numbers alone. */
interface ClickPlay {
  readonly click?: "toggle" | "cycle" | ClickCycles;
  readonly values: Readonly<Record<number, { readonly does: string }>>;
  readonly primary: number;
  readonly secondary: number;
}

/** A board's click: each button's next value from a square's, the words its
 * verb says, and the button whose click passes through a value. */
export interface Click {
  next(button: Button, v: number): number;
  /** The verb's words; `also` says what else the button does, beside the
   * value's own words. */
  does(button: Button, also?: string): string;
  buttonOf(value: number): Button;
}

export function clickOf(play: ClickPlay): Click {
  const { primary, secondary } = play;
  const own = (button: Button) => (button === "primary" ? primary : secondary);
  const toggleWords = (value: number, also: string) =>
    `${play.values[value].does}${also}, or empty it if it is already filled`;
  if (typeof play.click === "object")
    throw new Error("play click: cycles by button are a board of numbers'");
  const cycles: ClickCycles | null =
    play.click === "cycle"
      ? { primary: [primary, secondary], secondary: [secondary, primary] }
      : null;
  if (cycles === null)
    return {
      next: (button, v) => (v === 0 ? own(button) : 0),
      does: (button, also = "") => toggleWords(own(button), also),
      buttonOf: (value) => (value === secondary ? "secondary" : "primary"),
    };
  return {
    next: (button, v) => cycleNext(cycles, button, v),
    does: (button, also = "") => `${play.values[own(button)].does}${also}`,
    buttonOf: (value) => (cycles.primary.includes(value) ? "primary" : "secondary"),
  };
}
