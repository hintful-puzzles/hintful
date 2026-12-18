import { describe, expect, it } from "vitest";
import type { GameDrawing } from "../../engine/contract/game.ts";
import { CallLog } from "../../engine/render/call-log.ts";
import { NOTHING_TO_CLEAR } from "../../engine/render/ring.ts";
import { TintedDrawing } from "./tinted-drawing.ts";

const box = { x: 1, y: 1, w: 8, h: 8 };
const line = (dr: GameDrawing) => dr.drawLine(box, { x: 9, y: 9 }, 5, 2);

/** The key `CallLog` keeps a call under. */
function keyOf(call: (dr: GameDrawing) => void): string {
  const log = new CallLog();
  call(log);
  return log.calls[0];
}

/** A drawing that notes the color in force as each line and ring is stroked,
 * a ring after what is inside it, as the canvas does. */
function canvas() {
  const painted: [string, string | null][] = [];
  let color: string | null = null;
  const to = new (class extends CallLog {
    override drawLine(): void {
      painted.push(["line", color]);
    }
    override drawRing(...[, , , options]: Parameters<GameDrawing["drawRing"]>): void {
      options?.inside?.(5);
      painted.push(["ring", color]);
    }
  })();
  const paintIn = (c: string | null) => {
    color = c;
  };
  return { to, painted, paintIn, color: () => color };
}

describe("a drawing that tints the marks a move carries off", () => {
  it("draws each call alike in the color of whose it is, in turn", () => {
    const { to, painted, paintIn, color } = canvas();
    const owners = new Map([[keyOf(line), [1, null, 0]]]);
    const dr = new TintedDrawing(to, owners, ["teal", "plum"], paintIn);
    for (let i = 0; i < 4; i++) line(dr);
    expect(painted.map(([, c]) => c)).toEqual(["plum", null, "teal", null]);
    expect(color()).toBeNull();
  });

  it("strokes a ring in its own color after another's call inside it", () => {
    const { to, painted, paintIn, color } = canvas();
    const owners = new Map([
      [keyOf((dr) => dr.drawRing(box, NOTHING_TO_CLEAR, 2)), [0]],
      [keyOf(line), [1, null]],
    ]);
    const dr = new TintedDrawing(to, owners, ["teal", "plum"], paintIn);
    dr.drawRing(box, NOTHING_TO_CLEAR, 2, {
      inside: () => {
        line(dr);
        line(dr);
      },
    });
    expect(painted).toEqual([
      ["line", "plum"],
      ["line", null],
      ["ring", "teal"],
    ]);
    expect(color()).toBeNull();
  });
});
