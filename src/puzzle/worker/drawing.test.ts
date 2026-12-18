/**
 * The canvas drawing and the test recorder agree on every call: each throws
 * where the other throws, and the recorder records exactly the calls the
 * canvas paints. A test that passes on the recorder then cannot crash the app
 * on a color, and its record holds nothing the player never sees.
 *
 * The canvas runs on a stand-in 2D context that counts its painting calls, so
 * what is compared is `Drawing`'s own handling of its arguments.
 */
import { describe, expect, it, vi } from "vitest";
import type { GameDrawing } from "../../engine/contract/game.ts";
import type { Color } from "../../engine/contract/types.ts";
import { NOTHING_TO_CLEAR } from "../../engine/render/ring.ts";
import { RecordingDrawing } from "../../engine/testing/recording-drawing.ts";
import { Drawing } from "./drawing.ts";

const PAINTS = new Set(["fill", "stroke", "fillRect", "fillText"]);

/** A 2D context that counts each call by name, and takes every setting. */
function countingContext(): { context: object; calls: Map<string, number> } {
  const calls = new Map<string, number>();
  const context = new Proxy(
    {},
    {
      get(_target, key) {
        if (key === "measureText")
          return () => ({ actualBoundingBoxAscent: 7, actualBoundingBoxDescent: 0 });
        return (..._args: unknown[]) => {
          if (typeof key === "string") calls.set(key, (calls.get(key) ?? 0) + 1);
        };
      },
      set: () => true,
    },
  );
  return { context, calls };
}

/** The calls made on every canvas the drawing makes of its own. */
let madeCalls = new Map<string, number>();

// The canvases a hatch keeps its ground on, and a halo is masked on, are made
// by the drawing; Node has no OffscreenCanvas.
vi.stubGlobal(
  "OffscreenCanvas",
  class {
    constructor(
      public width: number,
      public height: number,
    ) {}
    getContext() {
      const { context } = countingContext();
      return new Proxy(context, {
        get(target, key) {
          const value = Reflect.get(target, key);
          if (typeof key !== "string" || typeof value !== "function") return value;
          return (...args: unknown[]) => {
            madeCalls.set(key, (madeCalls.get(key) ?? 0) + 1);
            return value(...args);
          };
        },
        set: () => true,
      });
    }
  },
);

/** A `Drawing` whose context counts the calls that put ink on the canvas. */
function countingCanvas(paletteSize: number): {
  drawing: Drawing;
  painted: () => number;
  calls: Map<string, number>;
} {
  const { context, calls } = countingContext();
  const canvas = { getContext: () => context } as unknown as OffscreenCanvas;
  const drawing = new Drawing(canvas);
  drawing.setPalette(Array.from({ length: paletteSize }, (_, i) => `#00000${i}`));
  const painted = () =>
    [...calls].reduce((n, [key, k]) => (PAINTS.has(key) ? n + k : n), 0);
  return { drawing, painted, calls };
}

const PALETTE: Color[] = [
  [0, 0, 0],
  [1, 1, 1],
  [0.5, 0.5, 0.5],
];

const BAD_INKS = [-1, 99, 1.5, Number.NaN];
const INKS = [0, 2, ...BAD_INKS];
const box = { x: 1, y: 1, w: 4, h: 4 };
const tri = [
  { x: 0, y: 0 },
  { x: 4, y: 0 },
  { x: 2, y: 3 },
];
const font = (size: number) =>
  ({ align: "center", baseline: "mathematical", fontType: "variable", size }) as const;

/** Every call worth comparing: each primitive with good and bad inks, at a
 * size that paints and one that does not. */
const CALLS: [string, (d: GameDrawing) => void][] = [
  ...INKS.flatMap((c): [string, (d: GameDrawing) => void][] => [
    [`rect ${c}`, (d) => d.drawRect(box, c)],
    [`empty rect ${c}`, (d) => d.drawRect({ ...box, w: 0.5 }, c)],
    [`line ${c}`, (d) => d.drawLine(box, { x: 9, y: 9 }, c, 1)],
    [`hairline ${c}`, (d) => d.drawLine(box, { x: 9, y: 9 }, c, 0)],
    [`text ${c}`, (d) => d.drawText(box, font(12), c, "5")],
    [`tiny text ${c}`, (d) => d.drawText(box, font(0.5), c, "5")],
    ...INKS.flatMap((o): [string, (d: GameDrawing) => void][] => [
      [`polygon ${c}/${o}`, (d) => d.drawPolygon(tri, c, o)],
      [`circle ${c}/${o}`, (d) => d.drawCircle(box, 3, c, o)],
      [`dot ${c}/${o}`, (d) => d.drawCircle(box, 0, c, o)],
    ]),
    [`ring-ink polygon ${c}`, (d) => d.drawRingInkPolygon(tri, c)],
  ]),
  ["empty polygon", (d) => d.drawPolygon([], 0, 0)],
  ["hatch", (d) => d.drawHatch(box, 4)],
  ["fine hatch", (d) => d.drawHatch(box, 1)],
  ["ring", (d) => d.drawRing(box, NOTHING_TO_CLEAR, 2)],
];

/** Whether `call` threw, and how many marks it left. */
function outcome(
  call: () => void,
  marks: () => number,
): { threw: boolean; marks: number } {
  try {
    call();
    return { threw: false, marks: marks() };
  } catch {
    return { threw: true, marks: 0 };
  }
}

/** What the canvas and the recorder each did with `call`; marks are counted
 * as painted or not, since one recorded op may be several canvas calls. */
function both(call: (d: GameDrawing) => void) {
  const canvas = countingCanvas(PALETTE.length + 2);
  const recorder = new RecordingDrawing(PALETTE);
  return {
    canvas: outcome(
      () => call(canvas.drawing),
      () => Math.min(canvas.painted(), 1),
    ),
    recorder: outcome(
      () => call(recorder),
      () => Math.min(recorder.ops.length, 1),
    ),
  };
}

describe("the recorder accepts what the canvas accepts", () => {
  it.each(CALLS)("%s", (_name, call) => {
    const { canvas, recorder } = both(call);
    expect(recorder).toEqual(canvas);
  });

  it("the calls include ones the canvas refuses and ones it paints nothing for", () => {
    const outcomes = CALLS.map(([, call]) => both(call).canvas);
    expect(outcomes.filter((o) => o.threw).length).toBeGreaterThan(0);
    expect(outcomes.filter((o) => !o.threw && o.marks === 0).length).toBeGreaterThan(0);
    expect(outcomes.filter((o) => !o.threw && o.marks === 1).length).toBeGreaterThan(0);
  });
});

describe("a glyph drawn over a hatch", () => {
  /** How many halos the canvas stamped while `draw` ran: each is one image
   * drawn onto the board's own context. */
  const halos = (draw: (d: Drawing) => void): number => {
    const { drawing, calls } = countingCanvas(PALETTE.length + 2);
    draw(drawing);
    return calls.get("drawImage") ?? 0;
  };
  const cell = { x: 10, y: 10, w: 20, h: 20 };
  const glyph = (d: Drawing, at = { x: 20, y: 20 }) => d.drawText(at, font(12), 0, "5");

  it("is haloed inside the hatched rect, after the hatch, in the same frame", () => {
    expect(
      halos((d) => {
        d.drawHatch(cell, 6);
        glyph(d);
      }),
    ).toBe(1);
  });

  it("is not haloed outside it, before it, or in a later frame", () => {
    expect(
      halos((d) => {
        d.drawHatch(cell, 6);
        glyph(d, { x: 40, y: 20 });
      }),
    ).toBe(0);
    expect(
      halos((d) => {
        glyph(d);
        d.drawHatch(cell, 6);
      }),
    ).toBe(0);
    expect(
      halos((d) => {
        d.drawHatch(cell, 6);
        d.endDraw();
        d.startDraw();
        glyph(d);
      }),
    ).toBe(0);
  });

  it("clears the disc it asks for, a struck note the reach of its X", () => {
    const discs = (clearRadius?: number): number => {
      madeCalls = new Map();
      halos((d) => {
        d.drawHatch(cell, 6);
        d.drawText({ x: 20, y: 20 }, { ...font(12), clearRadius }, 0, "5");
      });
      return madeCalls.get("arc") ?? 0;
    };
    expect(discs(6)).toBe(1);
    expect(discs()).toBe(0);
  });

  it("is not haloed where the hatched rect was painted over", () => {
    expect(
      halos((d) => {
        d.drawHatch(cell, 6);
        d.drawRect(cell, 0);
        glyph(d);
      }),
    ).toBe(0);
  });
});
