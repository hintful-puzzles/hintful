/**
 * The taps and keys that write a hint step's numbers on a board numbered
 * along one path (`play.sequence`): each is tried on copies of the board and
 * the `Ui` through the board's own input, since a press next to the number
 * held places the one it offers and a second on the square held lets it go,
 * so what a number needs depends on the live `Ui`.
 */

import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import type { PointerAction } from "../../input/hint-gesture.ts";
import { clearKey } from "../../input/key-labels.ts";
import { LEFT_BUTTON, LEFT_RELEASE } from "../../input/pointer.ts";
import type { FillBoard } from "../board.ts";
import type { Edit } from "../edit.ts";
import type { FillUi } from "../play.ts";
import type { FillRenderModule } from "../render/setup.ts";
import type { SequenceLayout } from "./geometry.ts";
import { readOf, sequenceUi, sequenceUiOf } from "./selection.ts";
import { numberAt } from "./sequence.ts";

/** The input a rehearsal plays through, and how its moves apply. */
export interface Played<D> {
  readonly module: FillRenderModule;
  interpretMove(
    board: FillBoard,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): Edit | UiUpdate | null;
  changedState(ui: FillUi, old: FillBoard | null, board: FillBoard): void;
  apply(board: FillBoard, edit: Edit): FillBoard;
}

/** A board, its `Ui` and its draw state, as a rehearsal reaches them. */
interface Playing<D> {
  readonly board: FillBoard;
  readonly ui: FillUi;
  readonly ds: D;
}

type Tap = Extract<PointerAction, { kind: "key" } | { kind: "click" }>;

const keyFor = (code: number): Tap => ({ kind: "key", code });

/** A tap on the middle of square `c`. */
function tapAt(layout: SequenceLayout, c: number): Tap {
  const m = layout.center(c);
  return {
    kind: "click",
    button: "primary",
    at: { x: Math.round(m.x), y: Math.round(m.y) },
  };
}

/** The taps and keys that write each of `move`'s numbers, `[]` where one of
 * them cannot be written. */
export function sequenceGesture<D>(
  played: Played<D>,
  layout: SequenceLayout,
  from: Playing<D>,
  move: Edit,
): PointerAction[] {
  const out: Tap[] = [];
  let at = from;
  const set = move.set ?? [];
  for (let k = 0; k < set.length; k += 2) {
    // A number written at one end of a line writes the rest of the line's.
    if (at.board.values[set[k]] === set[k + 1]) continue;
    const found = writing(played, layout, at, set[k], set[k + 1]);
    // Nothing here writes the number: the midend reports the step unplayable.
    if (found === null) return [];
    out.push(...found.actions);
    at = found.after;
  }
  return out;
}

/** The ways to write number `n` on square `cell` from `at`, simplest first. */
function candidatesFor<D>(
  played: Played<D>,
  layout: SequenceLayout,
  at: Playing<D>,
  cell: number,
  n: number,
): Tap[][] {
  const { board: b, ui: u } = at;
  const s = sequenceUiOf(u);
  const { f } = readOf(played.module, b);
  const tap = tapAt(layout, cell);
  const typed = [...String(n)].map((d) => keyFor(d.charCodeAt(0)));
  const deselect = s.held >= 0 ? [tapAt(layout, s.held)] : [];
  // A number held away from the square moves the selection off it.
  const away = Array.from(b.values.keys()).find(
    (c) =>
      numberAt(b.values, f, c) > 0 &&
      c !== s.held &&
      c !== s.tapCycle?.cell &&
      !f.steps[c].includes(cell),
  );
  return [
    [tap],
    [tap, ...typed, tap],
    [...deselect, tap, ...typed, tap],
    [...deselect, ...deselect, tap, ...typed, tap],
    ...(away === undefined ? [] : [[tapAt(layout, away), tap, ...typed, tap]]),
  ];
}

/** The first of the candidates that makes exactly the one move writing `n`
 * on `cell`, with where it leaves the board and `Ui`; `null` where none
 * does. */
function writing<D>(
  played: Played<D>,
  layout: SequenceLayout,
  at: Playing<D>,
  cell: number,
  n: number,
): { actions: Tap[]; after: Playing<D> } | null {
  const s = sequenceUiOf(at.ui);
  // A number half typed elsewhere would be placed by the first tap, so it is
  // rubbed out a digit at a time.
  const digits = s.typingCell < 0 ? 0 : String(s.typingNumber).length;
  const erase = Array.from({ length: digits }, () => keyFor(clearKey.button));
  for (const candidate of candidatesFor(played, layout, at, cell, n)) {
    const actions = [...erase, ...candidate];
    const r = rehearse(played, at, actions);
    const [made, ...more] = r.moves;
    if (more.length > 0 || made?.set?.join() !== `${cell},${n}`) continue;
    return { actions, after: { board: r.board, ui: r.ui, ds: at.ds } };
  }
  return null;
}

/** What a run of taps and keys makes, played through the input on copies. */
function rehearse<D>(
  played: Played<D>,
  at: Playing<D>,
  actions: readonly Tap[],
): { board: FillBoard; ui: FillUi; moves: Edit[] } {
  const { ui, ds } = at;
  let b = at.board;
  const u: FillUi = { ...ui, cursor: { ...ui.cursor } };
  sequenceUi.put(u, structuredClone(sequenceUiOf(ui)));
  const moves: Edit[] = [];
  const send = (p: Point, button: number) => {
    const made = played.interpretMove(b, u, ds, p, button);
    if (made === null || made === UI_UPDATE) return;
    const next = played.apply(b, made);
    played.changedState(u, b, next);
    b = next;
    moves.push(made);
  };
  for (const a of actions) {
    if (a.kind === "key") send({ x: 0, y: 0 }, a.code);
    else {
      send(a.at, LEFT_BUTTON);
      send(a.at, LEFT_RELEASE);
    }
  }
  return { board: b, ui: u, moves };
}
