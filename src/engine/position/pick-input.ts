/**
 * The input of a planning game whose moves bind the same two cells, one move
 * for each of a row of buttons (`PickingMove`), laid under a board of cards:
 * a card picked, a button chosen, and a second card make the button's move
 * that binds the two, in either order. As Numgame's hand-written input had
 * it: a click on the picked card puts it down, another card moves the pick
 * while no button is chosen, and one no move of the chosen button joins with
 * the picked card does nothing. A button's keys choose it, picking the card
 * under the cursor first where none is picked, so from the keyboard a move is
 * a card, a button's key and Enter on the other card.
 */

import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { MarkKind } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import { click, type PointerAction } from "../input/hint-gesture.ts";
import {
  type GridCursor,
  isCancelKey,
  newCursor,
  stripModifiers,
} from "../input/pointer.ts";
import {
  interpretTargetVerbs,
  type TargetGeometry,
  type TargetVerbs,
} from "../input/target-verb.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { PositionMove, PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { gestureSlot } from "./slot.ts";

/** One button of a pick's row: the move it chooses, what it shows, and the
 * characters whose keys choose it. */
export interface PickButton {
  readonly move: string;
  readonly sign: string;
  readonly keys: string;
}

/** The moves of a row of buttons, each binding the same two cells `picks`.
 * `noun` is what a button is called and `does` what a click does, as the
 * controls say them. */
export interface PickingMove {
  readonly picks: readonly [string, string];
  readonly noun: string;
  readonly does: string;
  readonly buttons: readonly PickButton[];
}

/** A button of a pick's row, by the move it chooses: what a hint's mark on
 * a button names. */
export const BUTTON: MarkKind<string> = { name: "button", key: String };

/** The card picked, and the button chosen, by its index in the row. */
export interface Picked {
  readonly at: number;
  readonly button: number | null;
}

/** The card picked and the button chosen, until a move or Escape puts them
 * down. */
export const PICK = gestureSlot<{ pick: Picked | null }>("pick");

/** The legal moves of a pick, read off the rules. */
function pickedMoves<P extends Layers, M extends { readonly move: string }>(
  { picks: [a, b], buttons }: PickingMove,
  rules: Pick<PositionRules<P, M, string>, "moves">,
  position: P,
) {
  const cellOf = (m: M, name: string): number =>
    (m as Readonly<Record<string, unknown>>)[name] as number;
  const all = rules.moves(position);
  /** The move of button `k` that binds `p` and `q`, in either order, or
   * `null` where none is legal. */
  const joining = (k: number, p: number, q: number): M | null => {
    const { move } = buttons[k];
    return (
      all.find((m) => {
        if (m.move !== move) return false;
        const [x, y] = [cellOf(m, a), cellOf(m, b)];
        return (x === p && y === q) || (x === q && y === p);
      }) ?? null
    );
  };
  /** The cells some move of the row binds. */
  const pickable = new Set(
    all.flatMap((m) =>
      buttons.some((bt) => bt.move === m.move) ? [cellOf(m, a), cellOf(m, b)] : [],
    ),
  );
  return { joining, pickable };
}

/** The cards a pick dims: with a card picked and a button chosen, the ones
 * holding a number that no move of the button joins with the picked card. */
export function dimmedBy<P extends Layers, M extends { readonly move: string }>(
  gesture: PickingMove,
  rules: Pick<PositionRules<P, M, string>, "moves">,
  position: P,
  pick: Picked | null,
): ReadonlySet<number> {
  if (pick === null || pick === undefined || pick.button === null) return new Set();
  const { joining, pickable } = pickedMoves(gesture, rules, position);
  const { at, button } = pick;
  return new Set(
    [...pickable].filter((c) => c !== at && joining(button, at, c) === null),
  );
}

/** The input of a game whose moves are picked by `gesture`, on cards laid
 * out by `geometry`. */
export function pickInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
  Ds extends { readonly tileSize: number },
>(
  gesture: PickingMove,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
  geometry: TargetGeometry<PositionState<P, B>, { cursor: GridCursor }, Ds, Point>,
) {
  type State = PositionState<P, B>;
  const movesOf = (s: State) => pickedMoves(gesture, rulesOf(s), s.position);
  const putDown = (ui: PositionUi): UiUpdate | null => {
    if (PICK.of(ui).pick === null) return null;
    PICK.of(ui).pick = null;
    return UI_UPDATE;
  };
  /** Button `k` chosen, or unchosen where it was; only once a card is
   * picked. */
  const choose = (ui: PositionUi, k: number): UiUpdate | null => {
    const { pick } = PICK.of(ui);
    if (pick === null) return null;
    PICK.of(ui).pick = { at: pick.at, button: pick.button === k ? null : k };
    return UI_UPDATE;
  };
  const verbs: TargetVerbs<State, PositionUi, Ds, Point, PositionMove<M>> = {
    geometry: {
      ...geometry,
      noun: `${geometry.noun} or ${gesture.noun}`,
    } as TargetVerbs<State, PositionUi, Ds, Point, PositionMove<M>>["geometry"],
    primary: {
      does: gesture.does,
      apply(s, { x, y }, ui) {
        if (y === 1) return choose(ui, x);
        const { joining, pickable } = movesOf(s);
        if (!pickable.has(x)) return null;
        const { pick } = PICK.of(ui);
        if (pick?.at === x) return putDown(ui);
        if (pick === null || pick.button === null) {
          PICK.of(ui).pick = { at: x, button: null };
          return UI_UPDATE;
        }
        return joining(pick.button, pick.at, x);
      },
    },
  };
  /** Each key's button. */
  const keyed = new Map(
    gesture.buttons.flatMap(({ keys }, k) =>
      [...keys].map((ch) => [ch.charCodeAt(0), k] as const),
    ),
  );
  return {
    newUi: (): PositionUi => PICK.start({ cursor: newCursor() }, { pick: null }),
    /** A pick names cards of the board it was made on. */
    changedState(ui: PositionUi): void {
      PICK.of(ui).pick = null;
    },
    targetVerbs: verbs,
    interpretMove(
      s: State,
      ui: PositionUi,
      ds: Ds,
      p: Point,
      button: number,
    ): PositionMove<M> | UiUpdate | null {
      const k = keyed.get(stripModifiers(button));
      if (k !== undefined) {
        const { cursor } = ui;
        if (PICK.of(ui).pick === null && cursor?.visible === true) {
          if (cursor.y !== 0 || !movesOf(s).pickable.has(cursor.x)) return null;
          PICK.of(ui).pick = { at: cursor.x, button: null };
        }
        return choose(ui, k);
      }
      if (isCancelKey(button)) return putDown(ui);
      return interpretTargetVerbs(verbs, s, ui, ds, p, button);
    },
  };
}

/** The taps that make `m` from the pick as it stands: the first card (unless
 * one of its two is picked), the button (unless it is chosen), the other
 * card. A pick with a button chosen on another card is put down first, since
 * a tap would join with it. */
export function pickGesture<M extends { readonly move: string }>(
  { picks: [a, b], buttons }: PickingMove,
  m: M,
  pick: Picked | null,
  at: (t: Point) => Point,
): PointerAction[] {
  const cellOf = (name: string): number =>
    (m as Readonly<Record<string, unknown>>)[name] as number;
  const k = buttons.findIndex((bt) => bt.move === m.move);
  if (k < 0) throw new Error(`position: a hint's ${m.move}, which no button makes`);
  const tap = (t: Point) => click(at(t));
  const card = (c: number): Point => ({ x: c, y: 0 });
  const [p, q] = [cellOf(a), cellOf(b)];
  const held = pick?.at === p || pick?.at === q;
  const first = held ? (pick?.at as number) : p;
  const second = first === p ? q : p;
  const out: PointerAction[] = [];
  if (!held && pick !== null && pick !== undefined && pick.button !== null)
    out.push(tap(card(pick.at)));
  if (!held) out.push(tap(card(first)));
  if (!held || pick?.button !== k) out.push(tap({ x: k, y: 1 }));
  out.push(tap(card(second)));
  return out;
}
