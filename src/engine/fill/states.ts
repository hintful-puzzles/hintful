/** The modes that decide something of a board (`state.ts`), registered. */

import { type BandsEdit, bandsState } from "./bands/state.ts";
import type { FillModule } from "./board.ts";
import { type CardsEdit, cardsState } from "./cards/state.ts";
import { followState } from "./follow/state.ts";
import { type SequenceEdit, sequenceState } from "./sequence/state.ts";
import { type ShapingEdit, shapingState } from "./shaping/state.ts";
import { type SpansEdit, spansState } from "./spans/state.ts";
import type { BoardState } from "./state.ts";
import { type TilingEdit, tilingState } from "./tiling/state.ts";
import { type TurningEdit, turningState } from "./turning/state.ts";

const STATES = [
  turningState,
  sequenceState,
  tilingState,
  followState,
  spansState,
  bandsState,
  cardsState,
  shapingState,
] as const;

/** The modes' own fields of an edit. */
export type ModeEdits = BandsEdit &
  CardsEdit &
  SequenceEdit &
  ShapingEdit &
  SpansEdit &
  TilingEdit &
  TurningEdit;

/** The kinds of mark the modes add to every board's. */
export type ModeMarkKind = Extract<
  (typeof STATES)[number],
  { readonly marks: readonly unknown[] }
>["marks"][number]["kind"];

export const BOARD_STATES: readonly BoardState[] = STATES;

/** The record of the mode that claims a board of `module`'s, or `null`. No
 * board has two (`mode-keys.ts`). */
export const stateOf = (module: FillModule): BoardState | null =>
  BOARD_STATES.find((s) => s.claims(module)) ?? null;
