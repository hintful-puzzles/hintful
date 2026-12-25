/**
 * The twelve pentominoes as a reference aid (`play.shapes`): each drawn beside
 * its letter. A pick lights the squares whose clue is that letter. It reads the
 * dealt clues, never the answer.
 */

import { PENTOMINO_LETTERS, PENTOMINO_LYINGS } from "../board/pentominoes.ts";
import { type ReferenceAid, UI_UPDATE } from "../contract/game.ts";
import type { ReferenceItem } from "../contract/types.ts";
import type { FillBoard } from "./board.ts";
import { listOf } from "./board.ts";
import type { Edit } from "./edit.ts";
import type { FillUi } from "./play.ts";

/** The squares of board `b` whose clue of `kind` is the letter `key`. */
export function squaresOfShape(b: FillBoard, kind: string, key: string): number[] {
  const { at, v } = listOf(b.dealt, kind);
  return [...at].filter((_, k) => PENTOMINO_LETTERS[v[k]] === key);
}

const ITEMS: readonly ReferenceItem[] = [...PENTOMINO_LETTERS].map((letter, shape) => {
  const way = PENTOMINO_LYINGS.find((l) => l.shape === shape);
  if (way === undefined) throw new Error(`no pentomino ${letter}`);
  return { key: letter, label: letter, cells: way.cells, status: "outstanding" };
});

/** The reference aid of a board whose clues of `kind` are the pentominoes'
 * numbers. */
export function shapePanel(kind: string): ReferenceAid<FillBoard, FillUi, Edit> {
  return {
    title: "Shapes",
    model: (_, ui) => ({
      instructions:
        "Any of these may be turned or mirrored. Tap one to highlight its letter.",
      search: false,
      filters: [],
      sections: [{ heading: null, group: null, items: [...ITEMS] }],
      selected: ui.spotItem ?? null,
      hinted: [],
    }),
    watches: (ui) => `${ui.spotItem}`,
    select(b, ui, key) {
      if ((ui.spotItem ?? null) === key) return null;
      if (key !== null && squaresOfShape(b, kind, key).length === 0 && !ui.spotItem)
        return null;
      ui.spotItem = key;
      return UI_UPDATE;
    },
  };
}
