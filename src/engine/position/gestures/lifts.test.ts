/**
 * A hint played while the player has a piece in hand: each lifting game's
 * hint, after a tap, and after a press with no release, on points over the
 * whole board. The population is every fixture whose pieces are lifted.
 */

import { expect, it } from "vitest";
import { LEFT_BUTTON, LEFT_RELEASE } from "../../input/pointer.ts";
import { Midend } from "../../midend/midend.ts";
import { randomNew } from "../../random/index.ts";
import { leafPresets } from "../../testing/presets.ts";
import { positionGame } from "../game.ts";
import { gestureKinds } from "./registry.ts";

type Module = Parameters<typeof positionGame>[1];

const fixtures = Object.entries(
  import.meta.glob<Partial<Module>>(
    "../../../generated/engine/testing/fixtures/**/*.compiled.ts",
    { eager: true },
  ),
).flatMap(([path, m]) =>
  m.play?.gesture !== undefined &&
  m.planner &&
  gestureKinds.keyOf(m.play.gesture) === "lifts"
    ? [[path.split("/").at(-2) as string, m as Module] as const]
    : [],
);

const ACROSS = 9;

it.each(fixtures)("%s: a hint plays whatever is in hand", (id, module) => {
  const game = positionGame(id, module);
  const [{ params }] = leafPresets(game);
  const { desc } = game.newDesc(params, randomNew("in hand"));
  for (let i = 0; i < ACROSS * ACROSS; i++) {
    const midend = new Midend(game);
    midend.newGameFromId(`${game.encodeParams(params, true)}:${desc}`);
    const { w, h } = midend.size({ w: 600, h: 600 });
    const x = Math.floor((((i % ACROSS) + 0.5) * w) / ACROSS);
    const y = Math.floor(((Math.floor(i / ACROSS) + 0.5) * h) / ACROSS);
    midend.processInput(x, y, LEFT_BUTTON);
    if (i % 2 === 0) midend.processInput(x, y, LEFT_RELEASE);
    if (midend.hint() !== null) continue;
    expect(() => midend.executeHint(), `after a press at ${x},${y}`).not.toThrow();
  }
});
