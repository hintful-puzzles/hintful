/**
 * How many times the player has lost a board they can undo. The count is the
 * `Ui`'s and not the state's, so Undo does not take a loss back and Redo does
 * not count it again; the codec keeps it in a save.
 */

/** A `Ui` that counts losses. */
interface LossCount {
  deaths?: number;
}

/** `Game.uiCodec` of a `Ui` whose count is all it saves: `D` and the count.
 * What follows the count is read past: upstream's Mines wrote a `C` there for
 * "ever completed", which the engine's timer keeps itself. */
export const lossCodec = {
  encode: (ui: LossCount): string => `D${ui.deaths ?? 0}`,
  decode(ui: LossCount, encoded: string): void {
    const m = /^D(\d+)/.exec(encoded);
    if (m !== null) ui.deaths = Number(m[1]);
  },
};
