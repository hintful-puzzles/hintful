/**
 * What was played on a fill board, as a save holds it: every board's layers
 * here, and what a mode or an extra keeps by its own record
 * (`BoardPart.played`).
 *
 * What the player has revealed is held as where, or as the rows they wrote,
 * and the clues are read off the board's answer again. A death is left out: a
 * dead board takes no move until it is undone, and this is read where there is
 * no undo, so the board opens as it was before the press.
 */

import {
  changesOf,
  type Played,
  type PlayedCodec,
  playedOf,
  readPlayed,
  withChanges,
} from "../contract/played.ts";
import { type FillBoard, type FillModule, spaceOf } from "./board.ts";
import type { Checked } from "./check.ts";
import { elementsOf } from "./domain.ts";
import { probedList, withProbed } from "./probe.ts";
import { noRows, recordRow, rowsOf, writtenRows } from "./row-probe.ts";
import { boardSlot } from "./state.ts";
import { partsOf, stateOf } from "./states.ts";

/** The board's own layers of one value a place, each `null` on a board that
 * keeps none. */
const LAYERS = ["mark", "pencil", "tie", "squares"] as const;

/** The layer of the clues of `kind` marked done. */
const doneLayer = (kind: string): string => `done ${kind}`;

const checkedLayer = (checked: Checked | null): number[] => {
  if (checked === null) return [];
  return checked === "right" ? [1] : [0, checked.slot, checked.revealed ? 1 : 0];
};

function checkedOf(layer: readonly number[]): Checked | null {
  if (layer.length === 0) return null;
  return layer[0] === 1 ? "right" : { slot: layer[1], revealed: layer[2] === 1 };
}

/** The slots or cells revealed on `board`, in the order they were. */
const probedAt = (module: FillModule, board: FillBoard): readonly number[] =>
  module.probed === undefined || rowsOf(module) !== null
    ? []
    : Array.from(probedList(module.probed, board).at);

/** `dealt` with just the clues at `at` revealed. The board a desc opens may
 * have some revealed that the player's has not: its first probe opens round a
 * square they had marked. */
const probedAs = (
  module: FillModule,
  dealt: FillBoard,
  at: readonly number[],
): FillBoard =>
  at.length === 0 && probedAt(module, dealt).length === 0
    ? dealt
    : withProbed(module, dealt, at);

/** `dealt` with `written`, whole rows one after another, written on it. */
function rowsAs(
  module: FillModule,
  dealt: FillBoard,
  written: readonly number[],
): FillBoard {
  const rows = rowsOf(module);
  if (rows === null) return dealt;
  let board: FillBoard = {
    ...dealt,
    dealt: { ...dealt.dealt, [rows.kind]: noRows(rows) },
  };
  const wide = elementsOf(module, spaceOf(module, dealt)).length;
  for (let i = 0; i < written.length; i += wide)
    board = recordRow(module, board, written.slice(i, i + wide));
  return board;
}

/** Every board's layers of `now` that differ from `from`'s. */
const layersOf = (from: FillBoard, now: FillBoard): Played => ({
  ...Object.fromEntries(
    LAYERS.map((name) => {
      const [was, is] = [from[name], now[name]];
      return [name, was === null || is === null ? [] : changesOf(was, is)];
    }),
  ),
  ...Object.fromEntries(
    Object.entries(now.done).map(([kind, flags]) => [
      doneLayer(kind),
      changesOf(from.done[kind], flags),
    ]),
  ),
});

/** `from` with the changes {@link layersOf} writes on it. */
const withLayers = (
  from: FillBoard,
  layer: (name: string) => readonly number[],
): FillBoard => ({
  ...from,
  ...Object.fromEntries(
    LAYERS.flatMap((name) => {
      const was = from[name];
      return was === null ? [] : [[name, withChanges(was, layer(name))]];
    }),
  ),
  done: Object.fromEntries(
    Object.entries(from.done).map(([kind, flags]) => [
      kind,
      withChanges(flags, layer(doneLayer(kind))),
    ]),
  ),
});

export function fillPlayed(module: FillModule): PlayedCodec<FillBoard> {
  const state = stateOf(module);
  const parts = partsOf(module).map(({ name, played }) => ({
    slot: boardSlot(name),
    played,
  }));
  const rows = rowsOf(module);
  return {
    write(dealt, now) {
      const probed = probedAt(module, now);
      const from = probedAs(module, dealt, probed);
      return playedOf({
        probed,
        rows: rows === null ? [] : writtenRows(rows, now).flat(),
        kept: now.kept,
        // A mode's values may be read off what it keeps.
        values: state?.valued === undefined ? changesOf(from.values, now.values) : [],
        ...layersOf(from, now),
        checked: checkedLayer(now.checked),
        ...Object.assign(
          {},
          ...parts.map(({ slot, played }) => played.write(slot.of(from), slot.of(now))),
        ),
      });
    },
    read: (dealt, played) =>
      readPlayed(played, (layer) => {
        const probed = probedAs(module, dealt, layer("probed"));
        const from = rowsAs(module, probed, layer("rows"));
        const board: FillBoard = {
          ...withLayers(from, layer),
          kept: layer("kept"),
          values: withChanges(from.values, layer("values")),
          checked: checkedOf(layer("checked")),
        };
        const kept = parts.reduce(
          (b, { slot, played }) => slot.put(b, played.read(slot.of(from), layer)),
          board,
        );
        return state?.valued?.(kept) ?? kept;
      }),
  };
}
