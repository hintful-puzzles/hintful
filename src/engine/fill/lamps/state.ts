/** What a board of lamps (`play.lamps`) keeps beside its switches, which are its
 * values: the lamps the player penciled in, and the switches tied together. */

import { type Answer, answerCache, answerUpToTwo } from "../../solve/answer-search.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { recordsIn, rowsIn } from "../clues.ts";
import { hasModeKey } from "../mode-keys.ts";
import { type BoardState, boardSlot } from "../state.ts";
import { isOpen, type Lamp, noteOf, type Tie, tied, tieOf, wireOf } from "./lamps.ts";
import { answersOf, tierOfLamps } from "./plan.ts";

export interface LampsEdit {
  /** Two lamps, by number, joined into a note, or tying their two switches. */
  readonly combine?: readonly number[];
}

interface LampsNotes {
  readonly notes: readonly Lamp[];
  /** In the order made, each in the terms the ones before it left; left out while
   * there are none, as in every save from before there were any. */
  readonly ties?: readonly Tie[];
}

const slot = boardSlot<LampsNotes>("lamps");

/** The lamps `b` is dealt, each read off its value for every switch, 0 where it
 * is not wired to it. */
export function dealtLamps(module: FillModule, b: FillBoard): readonly Lamp[] {
  const named = module.play?.lamps;
  if (named === undefined) throw new Error("play: no board of lamps");
  const clue = recordsIn(b.dealt, named.kind);
  return rowsIn(clue, named.wires).map((lamp) =>
    lamp.flatMap((v, x) => (v === 0 ? [] : [wireOf(x, v)])),
  );
}

/** The two lamps each note was made of, by number, for the merge that shows it.
 * Kept beside the board and not on it: a position is the same whichever two made
 * its notes. */
const pairs = new WeakMap<Lamp, readonly [number, number]>();
export const pairOf = (note: Lamp): readonly [number, number] | null =>
  pairs.get(note) ?? null;

export const tiesOf = (b: FillBoard): readonly Tie[] => slot.of(b).ties ?? [];

const allOf = (
  dealt: readonly Lamp[],
  { notes, ties = [] }: LampsNotes,
): readonly Lamp[] => [...dealt.map((lamp) => ties.reduce(tied, lamp)), ...notes];

/** Every lamp on `b`, the dealt ones first, each as its ties leave it. */
export const lampsOf = (module: FillModule, b: FillBoard): readonly Lamp[] =>
  allOf(dealtLamps(module, b), slot.of(b));

/** Keyed on a board's clues, which every state of one game shares. */
const answers = answerCache<object, Int16Array>();

/** What the dealt lamps leave: one answer, none or several. */
export const answersIn = (module: FillModule, b: FillBoard): Answer<Int16Array> =>
  answers(b.dealt as object, () =>
    answerUpToTwo(answersOf(b.values.length, dealtLamps(module, b), 2), (g) =>
      Int16Array.from(g),
    ),
  );

export const lampsState = {
  name: "lamps",
  claims: (module) => hasModeKey("lamps", module),
  fresh: () => ({ notes: [] }),
  asDealt: () => ({ notes: [] }),
  // Each note is how many wires it has, then them.
  played: {
    write: (_dealt, { notes, ties = [] }) => ({
      lamps: notes.flatMap((note) => [note.length, ...note]),
      ties: ties.flatMap(({ kept, gone }) => [kept, gone]),
    }),
    read(_dealt, layer) {
      const wires = layer("lamps");
      const notes: Lamp[] = [];
      for (let i = 0; i < wires.length; i += wires[i] + 1) {
        if (!(wires[i] >= 0)) throw new Error(`played: no lamp of ${wires[i]} wires`);
        notes.push(wires.slice(i + 1, i + 1 + wires[i]));
      }
      const pairs = layer("ties");
      const ties = Array.from({ length: pairs.length / 2 }, (_, i) => ({
        kept: pairs[2 * i],
        gone: pairs[2 * i + 1],
      }));
      return ties.length === 0 ? { notes } : { notes, ties };
    },
  },
  fields: ["combine"],
  apply(module, state, { combine }, board) {
    if (combine === undefined) return state;
    const lamps = allOf(dealtLamps(module, board), state);
    const [i, j] = combine;
    if (!(i in lamps && j in lamps)) throw new Error(`edit: no lamps ${combine}`);
    const tie = isOpen(board.values, lamps[i]) ? tieOf(lamps[i], lamps[j]) : null;
    if (tie !== null)
      return {
        notes: state.notes.map((note) => tied(note, tie)),
        ties: [...(state.ties ?? []), tie],
      };
    const note = noteOf(lamps, i, j);
    if (note === null) throw new Error(`edit: lamps ${combine} make nothing`);
    pairs.set(note, [i, j]);
    return { ...state, notes: [...state.notes, note] };
  },
  answers: answersIn,
  finishes: (module, board, cap) =>
    answersIn(module, board).kind === "one" &&
    tierOfLamps(board.values.length, dealtLamps(module, board)) <= cap,
  noUnits: true,
} satisfies BoardState<LampsNotes>;
