/** The fill modes, registered. */

import { bands } from "./bands/mode.ts";
import { buttons } from "./buttons/mode.ts";
import { cards } from "./cards/mode.ts";
import { follow } from "./follow/mode.ts";
import type { BornModule } from "./game.ts";
import { hubs } from "./hubs/mode.ts";
import type { FillMode } from "./mode.ts";
import { numbers } from "./numbers/mode.ts";
import { parts } from "./parts/mode.ts";
import { sequence } from "./sequence/mode.ts";
import { pieces, shaping } from "./shaping/mode.ts";
import { spans } from "./spans/mode.ts";
import { tiling } from "./tiling/mode.ts";
import { trace } from "./trace/mode.ts";
import { turning } from "./turning/mode.ts";

/**
 * In the order a board is offered to them: the first that claims it takes it.
 * The modes down to `pieces` each read a key of their own (`mode-keys.ts`),
 * and the compiler refuses a board with two, so their order among themselves decides nothing (`modes.test.ts`).
 */
export const FILL_MODES: readonly FillMode[] = [
  turning,
  sequence,
  tiling,
  follow,
  hubs,
  spans,
  bands,
  cards,
  trace,
  shaping,
  pieces,
  // Before `numbers`: a board of parts is typed into as well.
  parts,
  numbers,
  // Last: it claims every board.
  buttons,
];

/** The mode whose board `module` compiles. */
export function modeOf(module: BornModule): FillMode {
  const mode = FILL_MODES.find((m) => m.claims(module));
  if (mode === undefined) throw new Error("fill: no mode claims the board");
  return mode;
}
