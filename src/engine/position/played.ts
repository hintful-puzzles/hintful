/** What was played on a planning board, as a save holds it: the position's
 * layers, the moves counted, and the player's marks between pieces. */

import {
  changesOf,
  type PlayedCodec,
  playedOf,
  readPlayed,
  withChanges,
} from "../contract/played.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";

/** Beside the layers, whose names are a description's and so never hold a
 * `#`. */
const COUNT = "#count";
const WAITS = "#waits";
/** After the name of a layer held whole: a rope's bends come and go, and with
 * them the layer's length. */
const WHOLE = "#whole";

/** `unused` are layers older saves hold and the game no longer has. */
export function positionPlayed<P extends Layers, B>(
  unused: readonly string[] = [],
): PlayedCodec<PositionState<P, B>> {
  return {
    counts: [COUNT],
    write: (dealt, now) =>
      playedOf({
        ...Object.fromEntries(
          Object.entries(now.position).map(([name, layer]) => {
            const was = dealt.position[name];
            return was.length === layer.length
              ? [name, changesOf(was, layer)]
              : [name + WHOLE, Array.from(layer)];
          }),
        ),
        [COUNT]: now.count === 0 ? [] : [now.count],
        [WAITS]: now.waits.flatMap(({ wait, on }) => [wait, on]),
      }),
    read: (dealt, played) =>
      readPlayed(played, (layer) => {
        const position = Object.fromEntries(
          Object.entries(dealt.position).map(([name, was]) => {
            const whole = layer(name + WHOLE);
            return [
              name,
              whole.length === 0
                ? withChanges(was, layer(name))
                : was instanceof Int32Array
                  ? Int32Array.from(whole)
                  : Float64Array.from(whole),
            ];
          }),
        ) as unknown as P;
        for (const name of unused) layer(name);
        const [count = 0] = layer(COUNT);
        const pairs = layer(WAITS);
        const waits = Array.from({ length: pairs.length / 2 }, (_, i) => ({
          wait: pairs[2 * i],
          on: pairs[2 * i + 1],
        }));
        return { ...dealt, position, count, waits };
      }),
  };
}
