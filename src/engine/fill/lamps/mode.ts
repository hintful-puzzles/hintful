/** A board of lamps (`play.lamps`). */

import { newCursor } from "../../input/pointer.ts";
import { interpretTargetVerbs } from "../../input/target-verb.ts";
import type { FillMode, ModeBoard, ModeContext } from "../mode.ts";
import { editOf, withoutDrag } from "../mode.ts";
import { hasModeKey } from "../mode-keys.ts";
import type { FillDrawState } from "../render.ts";
import { lampsRender } from "./draw.ts";
import { lampsHint } from "./hint.ts";
import { lampsGesture, lampsVerbs } from "./input.ts";
import { type Lamp, switchOf, UP, wayOf } from "./lamps.ts";
import { mergeLength } from "./merge-draw.ts";
import { dealtLamps } from "./state.ts";
import { lampsUi } from "./ui.ts";

/** A lamp as text, as the game ID writes it. */
const lampText = (lamp: Lamp): string =>
  lamp
    .map((s) =>
      String.fromCharCode((wayOf(s) === UP ? "a" : "A").charCodeAt(0) + switchOf(s)),
    )
    .join(" ");

export const lamps: FillMode = {
  name: "lamps",
  claims: (module) => hasModeKey("lamps", module),
  build(cx: ModeContext): ModeBoard {
    const { id, module } = cx;
    const named = module.play.lamps;
    if (named === undefined) throw new Error("play: no board of lamps");
    const targetVerbs = lampsVerbs<FillDrawState>(module);
    return {
      render: cx.decorate(lampsRender(module)),
      inputs: {
        targetVerbs,
        interpretMove: (b, ui, ds, p, button) =>
          interpretTargetVerbs(targetVerbs, b, ui, ds, p, button),
        // The board shows which lamps are lit, so it says only why the last
        // two lamps pressed made no note.
        statusbarText: (_, ui) => lampsUi.of(ui).said,
        input: { ignoresSecondaryButton: true },
      },
      start(ui) {
        withoutDrag(ui);
        ui.cursor = newCursor(0, 0);
        ui.cursorFromKeyboard = false;
        lampsUi.put(ui, { picked: -1, said: "", saidBy: -1 });
      },
      changed(ui) {
        Object.assign(lampsUi.of(ui), { picked: -1, said: "", saidBy: -1 });
      },
      animLength: (a, b) => mergeLength(module, a, b),
      gesture: (b, ui, ds, move) => lampsGesture(module, b, ui, ds, editOf(id, move)),
      hint: lampsHint(module, named.says, (v) => named.ways[v - 1]),
      textCopy: (b) => `${dealtLamps(module, b).map(lampText).join("\n")}\n`,
      countsNumbers: () => false,
    };
  },
};
