/**
 * A board of numbers whose presses go round its cycles (`play.click` by
 * button, upstream Magnets'): outside notes a press goes round its button's
 * values at the square, and in notes it selects the square, either button
 * as the left; the hint's gesture makes its move by those presses.
 */

import { type HintTrackVerdict, UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { click, key, markAllPress, type PointerAction } from "../input/hint-gesture.ts";
import { LEFT_BUTTON, PENCIL_MODE_BUTTON, RIGHT_BUTTON } from "../input/pointer.ts";
import { joinToward } from "../render/piece.ts";
import {
  type FillBoard,
  type FillModule,
  type LadderedFillModule,
  spaceOf,
} from "./board.ts";
import {
  candidateGesture,
  isCandidateMove,
  type Mark,
} from "./candidates/candidate-hint.ts";
import { partitionIn } from "./clues.ts";
import { applyEdit, type Edit, wholeWrites } from "./edit.ts";
import { boardGlyphs } from "./glyphs.ts";
import type { NoteTakingUi } from "./note-taking-cell.ts";
import { type FillMove, markAll } from "./notes.ts";
import {
  type Button,
  type ClickCycles,
  type ClickStrike,
  cycleNext,
  pressesTo,
} from "./square-click.ts";

/** A board of cycles' presses and its hint's gesture. */
export interface CyclesInput {
  /** What a press of `button` on square `at` makes outside notes, or `null`
   * where it is the selection's: in notes, off the squares, or no button's
   * press. */
  press(
    b: FillBoard,
    ui: NoteTakingUi,
    at: Point | null,
    button: number,
  ): Edit | UiUpdate | null;
  /** The button a press selects with: the right button's press outside
   * notes is a cycle's, so in notes it selects as the left's does, and
   * switches nothing. */
  readonly selectsWith: number;
  /** The hint's gesture for `move`, a square at `pointAt(c)`. */
  gesture(
    b: FillBoard,
    ui: NoteTakingUi,
    pointAt: (c: number) => Point,
    move: FillMove,
  ): PointerAction[];
}

/** Whether square `c` of `b` is open with notes that leave out the value
 * of bit `bit`: where a strike's press gives the value back. */
const isStruck = (b: FillBoard, c: number, bit: number): boolean => {
  const notes = b.pencil?.[c] ?? 0;
  return !b.fixed[c] && b.values[c] === 0 && notes !== 0 && (notes & bit) === 0;
};

/** Square `c` and the other squares of its part played whole, or `c` alone
 * on a board that plays none whole. */
export function partOf(module: FillModule, b: FillBoard, c: number): readonly number[] {
  const part = module.play?.whole?.part;
  if (part === undefined) return [c];
  const { cells, of } = partitionIn(b.dealt, part);
  return cells[of[c]] ?? [c];
}

/**
 * A press of `strike`'s button on open square `c`: on a square whose notes
 * leave the value out, the value given back to each of its part's squares
 * that leave it out, notes that then hold every value cleared; on one holding
 * the button's last value, its part emptied and the value struck from each
 * open square's notes, none read as every value. `null` elsewhere, where the
 * button's cycle goes on by value.
 */
function strikePress(
  module: FillModule,
  b: FillBoard,
  c: number,
  strike: ClickStrike,
  list: readonly number[],
): Edit | null {
  const bit = 1 << strike.value;
  const back = isStruck(b, c, bit);
  if (!back && b.values[c] !== list[list.length - 1]) return null;
  const sp = spaceOf(module, b);
  const notes: number[] = [];
  for (const p of partOf(module, b, c)) {
    if (b.fixed[p]) continue;
    const every = module.domainOf(sp, b.dealt, p);
    const now = b.pencil?.[p] ?? 0;
    if (back) {
      if (isStruck(b, p, bit)) notes.push(p, (now | bit) === every ? 0 : now | bit);
      continue;
    }
    // A note left with no value would read as every value.
    const left = (now === 0 ? every : now) & ~bit;
    notes.push(p, left === 0 ? every & ~bit : left);
  }
  return back ? { notes } : { set: [c, 0], notes };
}

/**
 * Where `b` draws its strike's glyph (`play.click.strike`): each square of a
 * part whose open squares all hold just the values but the struck one, the
 * side its part's other square lies on (`JOIN_*`), 0 for a part of one
 * square; -1 on every other square, on every square of a part with a square
 * `marked`, and on every square of a board with no strike.
 */
export function strikesShown(
  module: FillModule,
  b: FillBoard,
  marked: (c: number) => boolean = () => false,
): Int8Array {
  const out = new Int8Array(b.values.length).fill(-1);
  const strike =
    typeof module.play?.click === "object" ? module.play.click.strike : undefined;
  if (strike === undefined || b.pencil === null) return out;
  const sp = spaceOf(module, b);
  const bit = 1 << strike.value;
  const just = (p: number) =>
    isStruck(b, p, bit) && b.pencil?.[p] === (module.domainOf(sp, b.dealt, p) & ~bit);
  for (const c of sp.cells) {
    const part = partOf(module, b, c);
    if (!part.every(just) || part.some(marked)) continue;
    const other = part.find((p) => p !== c);
    out[c] = other === undefined ? 0 : joinToward(b.w, c, other);
  }
  return out;
}

/** The square of `c`'s part to press, and the fewest presses there, that
 * leave `c` holding `n`: a press on another square of a part played whole
 * writes `c` too (upstream Magnets' − is a press on its tile's other end),
 * so the fewest over the part's squares, `c`'s own where it ties. */
function fewestPresses(
  module: FillModule,
  cycles: ClickCycles,
  b: FillBoard,
  c: number,
  n: number,
): readonly [number, readonly Button[]] {
  const values = [...new Set([...cycles.primary, ...cycles.secondary])];
  let best: readonly [number, readonly Button[]] = [
    c,
    pressesTo(cycles, b.values[c], n),
  ];
  for (const q of partOf(module, b, c)) {
    if (q === c || b.fixed[q]) continue;
    for (const m of values) {
      if (!wholeWrites(module, b, q, m).some(([p, v]) => p === c && v === n)) continue;
      const presses = pressesTo(cycles, b.values[q], m);
      if (presses.length < best[1].length) best = [q, presses];
    }
  }
  return best;
}

/**
 * How move `edit`, a press setting a value at one square, keeps to a step placing
 * `target`, where `b` is the board it is made on: completed where it leaves
 * the target's square holding the value, on track where it changes it to
 * another value of the cycle that goes round to it (a + on the way to a −,
 * pressed there or on its tile's other end), and off otherwise. `null`
 * where the edit is no press's.
 */
export function pressTrack(
  module: FillModule,
  b: FillBoard,
  edit: FillMove,
  target: Mark,
): HintTrackVerdict | null {
  const cycles = module.play?.click;
  if (typeof cycles !== "object" || "type" in edit) return null;
  const set = edit.set ?? [];
  if (set.length !== 2 || edit.notes !== undefined) return null;
  const c = target.y * b.w + target.x;
  const after = applyEdit(module, b, edit);
  if (after.values[c] === target.n) return "completed";
  const round = cycles.primary.includes(target.n) ? cycles.primary : cycles.secondary;
  return after.values[c] !== b.values[c] && round.includes(after.values[c])
    ? "onTrack"
    : "off";
}

/** The gesture `marks` makes in notes, the mode switched on before it and off
 * after where it is off; mark-all needs no mode. */
function inNotes(
  ui: NoteTakingUi,
  marks: (ui: NoteTakingUi) => PointerAction[],
): PointerAction[] {
  const { notes } = ui;
  if (notes === null) throw new Error("cycles: a note on a board that takes none");
  if (notes.on) return marks(ui);
  const made = marks({
    ...ui,
    cursor: { ...ui.cursor },
    notes: { ...notes, on: true },
  });
  return made.length === 1 && made[0] === markAllPress
    ? made
    : [key(PENCIL_MODE_BUTTON), ...made, key(PENCIL_MODE_BUTTON)];
}

/** The cycles of `module`'s board, `null` where its presses select. */
export function cyclesInput(module: LadderedFillModule): CyclesInput | null {
  const cycles = module.play?.click;
  if (typeof cycles !== "object") return null;
  return {
    selectsWith: LEFT_BUTTON,
    press(b, ui, at, button) {
      if (at === null || ui.notes?.on) return null;
      if (button !== LEFT_BUTTON && button !== RIGHT_BUTTON) return null;
      // The cursor follows the press, hidden, as a board of buttons' click
      // leaves it.
      const c = at.y * b.w + at.x;
      Object.assign(ui.cursor, { x: at.x, y: at.y, visible: false });
      ui.cursorFromKeyboard = false;
      const strike = cycles.strike;
      if (
        strike !== undefined &&
        button === (strike.button === "primary" ? LEFT_BUTTON : RIGHT_BUTTON) &&
        !b.fixed[c]
      ) {
        const made = strikePress(module, b, c, strike, cycles[strike.button]);
        if (made !== null) return made;
      }
      const v = cycleNext(
        cycles,
        button === LEFT_BUTTON ? "primary" : "secondary",
        b.values[c],
      );
      return b.fixed[c] || v === b.values[c] ? UI_UPDATE : { set: [c, v] };
    },
    // A note is made in notes, switched on before the press that selects its
    // square; a value is placed by the fewest presses that take its square
    // there from what it holds, each played on the board, since it may write
    // a part's other squares too.
    gesture(b, ui, pointAt, move) {
      const marks = (m: NoteTakingUi): PointerAction[] =>
        candidateGesture(
          move,
          m,
          (x, y) => pointAt(y * b.w + x),
          boardGlyphs(module, spaceOf(module, b), b.dealt).keyCode,
          markAll(module, b),
        );
      const set: number[] = [];
      if (isCandidateMove(move)) {
        if (move.type !== "set" || move.pencil) {
          return inNotes(ui, marks);
        }
        set.push(move.y * b.w + move.x, move.n);
      } else if ("type" in move) {
        throw new Error(`no gesture for ${JSON.stringify(move)}`);
      } else set.push(...(move.set ?? []));
      const out: PointerAction[] = ui.notes?.on ? [key(PENCIL_MODE_BUTTON)] : [];
      let now = b;
      for (let i = 0; i < set.length; i += 2) {
        const [at, presses] = fewestPresses(module, cycles, now, set[i], set[i + 1]);
        for (const button of presses) {
          out.push(click(pointAt(at), button));
          now = applyEdit(module, now, {
            set: [at, cycleNext(cycles, button, now.values[at])],
          });
        }
      }
      if (ui.notes?.on) out.push(key(PENCIL_MODE_BUTTON));
      return out;
    },
  };
}
