/** What a board of lamps (`play.lamps`) keeps beside its switches, which are its
 * values: the lamps the player penciled in. */

import { type Answer, answerCache, answerUpToTwo } from "../../solve/answer-search.ts";
import type { FieldClue, FillBoard, FillModule } from "../board.ts";
import { hasModeKey } from "../mode-keys.ts";
import { type BoardState, boardSlot } from "../state.ts";
import { type Lamp, noteOf, wireOf } from "./lamps.ts";
import { answersOf, tierOfLamps } from "./plan.ts";

export interface LampsEdit {
  /** Two lamps, by number, joined into a note. */
  readonly combine?: readonly number[];
}

interface LampsNotes {
  readonly notes: readonly Lamp[];
}

const slot = boardSlot<LampsNotes>("lamps");

/** The lamps `b` is dealt, each read off its value for every switch, 0 where it
 * is not wired to it. */
export function dealtLamps(module: FillModule, b: FillBoard): readonly Lamp[] {
  const named = module.play?.lamps;
  if (named === undefined) throw new Error("play: no board of lamps");
  const clue = b.dealt[named.kind] as FieldClue;
  return (clue[named.wires] as readonly (readonly number[])[]).map((lamp) =>
    lamp.flatMap((v, x) => (v === 0 ? [] : [wireOf(x, v)])),
  );
}

/** The two lamps each note was made of, by number, for the merge that shows it.
 * Kept beside the board and not on it: a position is the same whichever two made
 * its notes. */
const pairs = new WeakMap<Lamp, readonly [number, number]>();
export const pairOf = (note: Lamp): readonly [number, number] | null =>
  pairs.get(note) ?? null;

/** Every lamp on `b`, the dealt ones first. */
export const lampsOf = (module: FillModule, b: FillBoard): readonly Lamp[] => [
  ...dealtLamps(module, b),
  ...slot.of(b).notes,
];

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
  fields: ["combine"],
  apply(module, state, { combine }, board) {
    if (combine === undefined) return state;
    const lamps = [...dealtLamps(module, board), ...state.notes];
    const [i, j] = combine;
    const note = i in lamps && j in lamps ? noteOf(lamps, i, j) : null;
    if (note === null) throw new Error(`edit: lamps ${combine} make no note`);
    pairs.set(note, [i, j]);
    return { notes: [...state.notes, note] };
  },
  answers: answersIn,
  finishes: (module, board, cap) =>
    answersIn(module, board).kind === "one" &&
    tierOfLamps(board.values.length, dealtLamps(module, board)) <= cap,
  noUnits: true,
} satisfies BoardState<LampsNotes>;
