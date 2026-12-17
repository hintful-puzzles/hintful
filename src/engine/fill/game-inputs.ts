/**
 * The input hooks a fill game takes from the kind of board it is
 * (`game.ts`): one input of the engine's for each kind, and the typed one for
 * a board of numbers, which is the rest.
 */

import type { Point } from "../contract/types.ts";
import { numberKeys } from "../input/key-labels.ts";
import type { Clues, FillBoard } from "./board.ts";
import type { FillInput } from "./buttons.ts";
import type { FollowInput } from "./follow-input.ts";
import type { FillParams } from "./game-id.ts";
import type { HubsInput } from "./hubs-input.ts";
import type { NumberInput } from "./numbers.ts";
import { interpretOnView } from "./order.ts";
import type { FillPlay, FillUi } from "./play.ts";
import type { FillDrawState } from "./render.ts";
import type { sequenceBoard } from "./sequence-input.ts";
import type { SpansInput } from "./spans-input.ts";
import type { TilingInput } from "./tiling-input.ts";
import type { TraceInput } from "./trace-input.ts";
import type { TurningInput } from "./turning-input.ts";

/** The input hooks of a board of numbers, which is typed into. */
function typedInputs<C extends Clues<C> & object>(
  play: FillPlay,
  typed: NumberInput<C, FillDrawState>,
) {
  return {
    ...(typed.targetVerbs === null ? {} : { targetVerbs: typed.targetVerbs }),
    interpretMove: (
      b: FillBoard<C>,
      ui: FillUi,
      ds: FillDrawState,
      p: Point,
      button: number,
    ) => interpretOnView(b, ui, (v) => typed.interpretMove(v, ui, ds, p, button)),
    // A board of features types nothing: its notes are its slots'.
    ...(play.numbers?.features === undefined
      ? {
          input: {
            requestKeys: (p: FillParams, board?: FillBoard<C>) =>
              typed.requestKeys(p, board),
          },
        }
      : { input: { notesWithoutMode: true as const } }),
  };
}

/** The input hooks of the board's kind: the one of `kinds` it has, a board of
 * numbers being the rest. */
export function inputsOf<C extends Clues<C> & object>(
  play: FillPlay,
  kinds: {
    readonly turns: TurningInput<C, FillDrawState> | null;
    readonly sequence: ReturnType<typeof sequenceBoard<C, FillDrawState>> | null;
    readonly tiling: TilingInput<C, FillDrawState> | null;
    readonly following: FollowInput<C, FillDrawState> | null;
    readonly hubs: HubsInput<C, FillDrawState> | null;
    readonly spans: SpansInput<C, FillDrawState> | null;
    readonly trace: TraceInput<C, FillDrawState> | null;
    readonly buttons: FillInput<C, FillDrawState> | null;
    readonly typed: NumberInput<C, FillDrawState> | null;
  },
) {
  const { turns, sequence, tiling, following, hubs, spans, trace, buttons } = kinds;
  if (turns !== null)
    return {
      targetVerbs: turns.targetVerbs,
      interpretMove: turns.interpretMove,
      input: { requestKeys: turns.requestKeys },
      statusbarText: turns.statusbarText,
      uiCodec: turns.uiCodec,
    };
  if (sequence !== null)
    return {
      interpretMove: sequence.input.interpretMove,
      input: { requestKeys: () => numberKeys() },
    };
  if (tiling !== null)
    return {
      targetVerbs: tiling.targetVerbs,
      interpretMove: tiling.interpretMove,
      hover: tiling.hover,
    };
  if (following !== null) return { interpretMove: following.interpretMove };
  if (hubs !== null)
    return { targetVerbs: hubs.targetVerbs, interpretMove: hubs.interpretMove };
  if (spans !== null) return { interpretMove: spans.interpretMove };
  if (trace !== null) return { interpretMove: trace.interpretMove };
  if (buttons !== null)
    return {
      targetVerbs: buttons.targetVerbs,
      interpretMove: buttons.interpretMove,
    };
  return typedInputs(play, kinds.typed as NumberInput<C, FillDrawState>);
}
