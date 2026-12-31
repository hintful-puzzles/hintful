/**
 * A board opened a square at a time, dug out by the ladder: each square it
 * proves safe is opened, and the clue that shows is one more it reads. The
 * deal's certificate (`deal/mend-held.ts`), the load check and the hint
 * (`dig-hint.ts`) all go on this way.
 */

import { need } from "../../contract/need.ts";
import type { CellMarks } from "../../solve/cell-marks.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { Clue } from "../clues.ts";
import { probe, probedList } from "./probe.ts";

export interface Dig {
  /** The board as dug so far. Its `dealt` is this dig's own and is written to
   * as squares open, so a ladder built on it reads every clue shown. */
  readonly board: FillBoard;
  /** Whether every square that opens is open. */
  done(): boolean;
  /** Open each square `marks` proves is to be opened, and place on `marks`
   * every square that opened; `false` where it proves none. */
  open(marks: CellMarks): boolean;
}

export function dig(module: FillModule, start: FillBoard): Dig {
  const probed = need(module.probed, "the probed kind of a board dug");
  const opens = need(probed.opens, "the value an opened square takes");
  const held = need(start.held, "the answer of a board dug");
  const dealt: Record<string, Clue> = { ...start.dealt };
  let board: FillBoard = { ...start, dealt };
  return {
    get board() {
      return board;
    },
    done: () => held.every((v, c) => v !== opens || board.fixed[c] === 1),
    open(marks) {
      const safe: number[] = [];
      for (let c = 0; c < held.length; c++)
        if (!board.fixed[c] && marks.known(c) && marks.value(c) === opens) safe.push(c);
      if (safe.length === 0) return false;
      const next = probe(module, board, safe);
      // The ladder is sound, so what it proves safe is.
      if (next.dead !== null) throw new Error("dig: the ladder opened a listed cell");
      dealt[probed.kind] = probedList(probed, next);
      board = { ...next, dealt };
      for (let c = 0; c < held.length; c++)
        if (board.fixed[c] && !marks.known(c)) marks.placeAt(c, opens);
      return true;
    },
  };
}
