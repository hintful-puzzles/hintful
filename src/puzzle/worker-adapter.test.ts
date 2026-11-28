import { describe, expect, it } from "vitest";
import type { EngineCore } from "../engine/midend/midend.ts";
import { TsWorkerPuzzle } from "./worker-adapter.ts";

describe("TsWorkerPuzzle — an image of the whole board", () => {
  /** An adapter whose engine logs what it is sized for and which canvas it
   * paints, and asks for a repaint whenever a reference is hidden, as the
   * midend does. */
  function zoomed(failing = false) {
    const log: string[] = [];
    const canvas = (name: string) => ({
      name,
      setPalette: () => false,
      overrideColors: () => {},
      showOnly: () => {},
      pixels: () => ({ width: 1, height: 1, data: new Uint8ClampedArray(4) }),
      getImage: async () => new Blob([name]),
    });
    const paint = (dr: unknown) => {
      const { name } = dr as { name: string };
      log.push(name);
      if (failing && name === "image") throw new Error("cannot draw");
    };
    let repaint = () => {};
    const engine = {
      size: (s: { w: number; h: number }) => {
        log.push(`size ${s.w}`);
        return s;
      },
      setCallbacks: (_c: unknown, _t: unknown, redraw: () => void) => {
        repaint = redraw;
      },
      redraw: paint,
      forceRedraw: paint,
      hideHintReference: () => repaint(),
      hintInkIndices: () => [],
      hintReferenceRoles: () => ["outline"],
      hintReferenceNames: () => ["outline|cell|0,0"],
    } as unknown as EngineCore;
    const worker = new TsWorkerPuzzle("fake", engine);
    worker.setCallbacks(
      () => {},
      () => {},
    );
    const screen = { ...canvas("screen"), offscreen: () => canvas("image") };
    Reflect.set(worker, "drawing", screen);
    worker.setDrawingPalette(["#000000"]);
    worker.size({ w: 600, h: 600 });
    log.length = 0;
    return { worker, log };
  }

  it("is drawn and measured off the screen, which is then put back", async () => {
    const { worker, log } = zoomed();
    const { image, marks } = await worker.getImage({ w: 100, h: 100 }, 1, 1);
    expect(await image.text()).toBe("image");
    expect(marks?.refs).toHaveLength(1);
    expect(log[0]).toBe("size 100");
    expect(log.slice(-2)).toEqual(["size 600", "screen"]);
    const during = log.slice(1, -2);
    expect(during.length).toBeGreaterThan(1);
    expect(new Set(during)).toEqual(new Set(["image"]));
  });

  it("puts the screen back when the drawing fails", async () => {
    const { worker, log } = zoomed(true);
    await expect(worker.getImage({ w: 100, h: 100 }, 1, 0)).rejects.toThrow(
      "cannot draw",
    );
    expect(log).toEqual(["size 100", "image", "size 600", "screen"]);
  });
});

describe("TsWorkerPuzzle — the first palette install must repaint", () => {
  /**
   * `redraw()` is gated on `paletteReady` because the canvas `Drawing` throws
   * if asked to paint before a palette exists — so every repaint requested
   * before then is **silently dropped**. The midend requests one on the initial
   * game transition, which is a race the game loses whenever generation is
   * fast, so the first palette install has to repaint, not only a replacement.
   *
   * The player-visible symptom was a board that never appeared: deep-linking to
   * a non-default type left the canvas blank, while the same params chosen from
   * the in-app menu painted at once (by then the palette was long installed).
   *
   * The test drives the adapter's real ordering — a repaint arriving *before*
   * the palette — through a fake engine that counts paints.
   */
  function fakeEngine(): { engine: EngineCore; paints: () => number } {
    let paints = 0;
    const engine = {
      redraw: () => {
        paints++;
      },
      forceRedraw: () => {
        paints++;
      },
      canvasCleared: () => {},
    } as unknown as EngineCore;
    return { engine, paints: () => paints };
  }

  /** Minimal stand-in for the canvas `Drawing`: `setPalette` reports `true`
   * only when it *replaces* a palette, exactly as the real one does. */
  function fakeDrawing(): { setPalette(colors: string[]): boolean } {
    let installed = false;
    return {
      setPalette(colors: string[]): boolean {
        const replaced = installed && colors.length > 0;
        if (colors.length > 0) installed = true;
        return replaced;
      },
    };
  }

  function attach(worker: TsWorkerPuzzle, drawing: unknown): void {
    // The real `attachCanvas` needs an OffscreenCanvas; reach past it, since
    // what is under test is the palette/redraw ordering, not canvas creation.
    (worker as unknown as { drawing: unknown }).drawing = drawing;
  }

  it("paints once the palette arrives, even though the earlier repaint was dropped", () => {
    const { engine, paints } = fakeEngine();
    const worker = new TsWorkerPuzzle("fake", engine);
    attach(worker, fakeDrawing());

    // The midend's initial-transition repaint, arriving before the palette.
    worker.redraw();
    expect(paints(), "a pre-palette repaint must not reach the canvas").toBe(0);

    // Installing the palette must flush that dropped repaint.
    worker.setDrawingPalette(["#000000", "#ffffff"]);
    expect(paints(), "the first palette install must repaint").toBe(1);
  });

  it("still repaints when a palette is later replaced (light/dark toggle)", () => {
    const { engine, paints } = fakeEngine();
    const worker = new TsWorkerPuzzle("fake", engine);
    attach(worker, fakeDrawing());

    worker.setDrawingPalette(["#000000"]);
    expect(paints()).toBe(1);
    // A replacement invalidates any per-tile cache keyed to the old colors.
    worker.setDrawingPalette(["#ffffff"]);
    expect(paints()).toBe(2);
  });
});
