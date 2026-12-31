/** The gesture of a tap (`input.ts`), with the marks (`wait-input.ts`), the
 * keys (`aim-input.ts`) and the run (`run-input.ts`) it may have beside it. */

import { UI_UPDATE } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import { click, drag } from "../../input/hint-gesture.ts";
import { playedByTargetVerbs } from "../../input/target-verb.ts";
import { aimInput, keysBeside } from "../aim-input.ts";
import type { PositionState } from "../board.ts";
import type { Drawing } from "../drawings/drawing.ts";
import {
  type PositionUi,
  SELECT,
  selectingAt,
  type TapGesture,
  tapInput,
} from "../input.ts";
import { binderOf, type NamedMove } from "../named-move.ts";
import type { Layers } from "../position-runtime.ts";
import type { PositionDrawState } from "../render.ts";
import { type RunningMove, runInput } from "../run-input.ts";
import { WAITS, waitInput } from "../wait-input.ts";
import type { WaitPieces } from "../waits.ts";
import {
  COMPILED_ALONE,
  compiled,
  type GestureGame,
  type GestureInput,
  type GestureKind,
  type PlayedStep,
  type SelectedMove,
  SHOWS_NOTHING,
} from "./gesture.ts";

/** The move a press on the piece at a target makes where it cannot leave,
 * whether or not it could. */
const snagOf =
  <P extends Layers, M extends NamedMove, B, D extends string>(
    tap: TapGesture,
    { rulesOf }: GestureGame<P, M, B, D>,
    pieces: WaitPieces,
  ) =>
  (s: PositionState<P, B>, { x, y }: Point): M | null => {
    const pieceOf = (c: number): number => pieces.at(s.position, c);
    const piece = pieceOf(y * s.board.w + x);
    return (
      rulesOf(s)
        .moves(s.position)
        .find(
          (m) => m.move === tap.otherwise && pieceOf(binderOf(m, tap.tap)) === piece,
        ) ?? null
    );
  };

/** A tap's target verbs, waiting where the board waits, with the keys of its
 * own beside them and its run over both. */
function tapped<P extends Layers, M extends NamedMove, B, D extends string>(
  tap: TapGesture,
  game: GestureGame<P, M, B, D>,
  { targets, token }: Drawing,
): GestureInput<P, M, B> {
  const { rulesOf, selection, waits, wrap } = game;
  type State = PositionState<P, B>;
  const { verbs, ...keys } = tapInput<P, M, B, D, PositionDrawState>(tap, rulesOf, {
    ...(wrap ? { wrap } : {}),
    ...(selection === null ? {} : { selection }),
    ...(targets === null ? {} : { laidOut: targets }),
  });
  const played: GestureInput<P, M, B> = {
    ...keys,
    ...(waits === null
      ? playedByTargetVerbs(verbs)
      : {
          newUi: () => WAITS.start(keys.newUi(), { picked: null, pressed: null }),
          ...waitInput(verbs, waits.pieces, waits.noun, {
            isLost: (s: State) => rulesOf(s).lost(s.position),
            play: game.executeMove,
            snag: snagOf(tap, game, waits.pieces),
          }),
        }),
  };
  const keyed =
    tap.keys === undefined
      ? played
      : keysBeside(played, aimInput(tap.keys, rulesOf, token ?? null));
  if (tap.run === undefined) return keyed;
  return runInput(keyed, tap.run, rulesOf, (s: State, at: Point, ui: PositionUi) => {
    const made = verbs.primary.apply(s, at, ui);
    return made !== null && made !== UI_UPDATE;
  });
}

/** A step on a board of runs: a drag of one square from the cell a run drags,
 * and a tap's press. */
const runStep =
  <P extends Layers, M extends NamedMove, B>(
    { move, otherwise, tap }: TapGesture,
    run: RunningMove,
    { middle }: Drawing,
  ): PlayedStep<P, M, B> =>
  (s, _ui, tileSize, made) => {
    const m = compiled(made, "move at a time");
    if (m.move === move || m.move === otherwise)
      return [click(middle(s, tileSize, binderOf(m, tap)))];
    if (m.move !== run.runs)
      throw new Error(`position: a hint's ${m.move}, which no pointer makes`);
    const { w } = s.board;
    const [from, back] = [binderOf(m, run.drag), binderOf(m, run.behind)];
    const to =
      from +
      (Math.floor(from / w) - Math.floor(back / w)) * w +
      (from % w) -
      (back % w);
    return [drag(middle(s, tileSize, from), middle(s, tileSize, to))];
  };

/** A step where a press selects the move's cells and a second makes it: one
 * press, where they are selected. */
const selectStep =
  <P extends Layers, M extends NamedMove, B>(
    { tap }: TapGesture,
    { middle }: Drawing,
  ): PlayedStep<P, M, B> =>
  (s, ui, tileSize, m) => {
    const cell = binderOf(compiled(m, "tap at a time"), tap);
    const at = click(middle(s, tileSize, cell));
    return SELECT.peek(ui).selected?.cells.includes(cell) === true ? [at] : [at, at];
  };

/** A cell whose value of `layer` is the one the tap gives `m`: the first
 * beside a cell whose value `m` changes, where the player looks, or else the
 * first. */
function showing<P extends Layers, M extends NamedMove, B, D extends string>(
  { rulesOf, spaceOf }: GestureGame<P, M, B, D>,
  s: PositionState<P, B>,
  m: M,
  value: number,
  layer: string,
): number {
  const values = s.position[layer];
  const after = rulesOf(s).play(s.position, m)[layer];
  const changed = (c: number) => after[c] !== values[c];
  const { adj4 } = spaceOf(s);
  const cells = Array.from(values.keys()).filter((c) => values[c] === value);
  const pressed = cells.find((c) => adj4[c].some(changed)) ?? cells[0];
  if (pressed === undefined)
    throw new Error(`position: no cell shows the value ${value} a hint taps`);
  return pressed;
}

/** What a tap that selects first has selected. */
function selectedBy<P extends Layers, M extends NamedMove, B, D extends string>(
  tap: TapGesture,
  { rulesOf, selection }: GestureGame<P, M, B, D>,
  s: PositionState<P, B>,
  ui: PositionUi,
): SelectedMove<M> | null {
  const { selected = null } = SELECT.peek(ui);
  if (selected === null || selection === null) return null;
  const found = selectingAt(tap, rulesOf, selection, s, selected.at);
  return { count: selected.cells.length, made: found?.made ?? null };
}

export const tapGesture: GestureKind<TapGesture> = {
  moves: () => COMPILED_ALONE,
  make: (gesture, game) => ({
    shown: SHOWS_NOTHING,
    input: (drawing) => tapped(gesture, game, drawing),
    step: (drawing) =>
      gesture.run !== undefined
        ? runStep(gesture, gesture.run, drawing)
        : gesture.selects !== undefined
          ? selectStep(gesture, drawing)
          : null,
    press: {
      binder: gesture.tap,
      cell(s, m) {
        const given = binderOf(m, gesture.tap);
        return gesture.of === undefined
          ? given
          : showing(game, s, m, given, gesture.of);
      },
    },
    // It marks between pieces, or lets go of a selection.
    secondary: game.waits !== null || game.selection !== null,
    takes: { move: gesture.move, anywhere: gesture.along !== undefined },
    selected: (s, ui) => selectedBy(gesture, game, s, ui),
  }),
};
