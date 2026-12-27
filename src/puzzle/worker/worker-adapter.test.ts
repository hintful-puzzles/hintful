import { afterEach, describe, expect, it, vi } from "vitest";
import "../../generated/games.ts";
import type { GameDrawing } from "../../engine/contract/game.ts";
import type { ChangeNotification } from "../../engine/contract/types.ts";
import { CURSOR_RIGHT } from "../../engine/input/pointer.ts";
import type { EngineCore } from "../../engine/midend/midend.ts";
import { CallLog } from "../../engine/render/call-log.ts";
import { engineOf } from "../../engine/testing/engine-of.ts";
import { referenceColors } from "../reference-colors.ts";
import { Drawing } from "./drawing.ts";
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
      movedMarks: () => [],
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
    worker.setDrawingPalette(["#000000"], "light");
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
      movedMarks: () => [],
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
    worker.setDrawingPalette(["#000000", "#ffffff"], "light");
    expect(paints(), "the first palette install must repaint").toBe(1);
  });

  it("still repaints when a palette is later replaced (light/dark toggle)", () => {
    const { engine, paints } = fakeEngine();
    const worker = new TsWorkerPuzzle("fake", engine);
    attach(worker, fakeDrawing());

    worker.setDrawingPalette(["#000000"], "light");
    expect(paints()).toBe(1);
    // A replacement invalidates any per-tile cache keyed to the old colors.
    worker.setDrawingPalette(["#ffffff"], "dark");
    expect(paints()).toBe(2);
  });
});

describe("TsWorkerPuzzle — marks a move carries off", () => {
  /** A worker whose engine draws two rings and says `moved` are carried off;
   * which references it is asked to tell apart, and the colors put on. */
  function moving(moved: number[]) {
    const asked: (readonly number[])[] = [];
    const colors: (string | null)[] = [];
    const ring = (x: number) => (dr: GameDrawing) =>
      dr.drawCircle({ x, y: 0 }, 3, -1, 0);
    let repaint = () => {};
    const draw = (dr: GameDrawing) => {
      ring(0)(dr);
      ring(9)(dr);
    };
    const engine = {
      setCallbacks: (_c: unknown, _t: unknown, redraw: () => void) => {
        repaint = redraw;
      },
      redraw: draw,
      forceRedraw: draw,
      hideHintReference: () => repaint(),
      movedMarks: () => moved,
      hintInkIndices: () => [0],
      hintReferenceRoles: () => ["ring", "ring"],
      hintReferenceNames: () => ["ring|tile|3", "ring|square|2"],
      markCalls: (refs: readonly number[]) => {
        asked.push(refs);
        const log = new CallLog();
        draw(log);
        return new Map(refs.map((i) => [log.calls[i], [i]]));
      },
    } as unknown as EngineCore;
    const worker = new TsWorkerPuzzle("fake", engine);
    worker.setCallbacks(
      () => {},
      () => {},
    );
    const drawing = Object.assign(new CallLog(), {
      setPalette: () => false,
      overrideColors: (_: readonly number[], color: string | null) =>
        colors.push(color),
      showOnly: () => {},
      pixels: () => ({ width: 1, height: 1, data: new Uint8ClampedArray(4) }),
    });
    Reflect.set(worker, "drawing", drawing);
    return { worker, asked, colors };
  }

  it("takes each in its own color in the palette's scheme", () => {
    const { worker, asked, colors } = moving([0, 1]);
    for (const scheme of ["light", "dark"] as const) {
      colors.length = 0;
      worker.setDrawingPalette(["#000000"], scheme);
      worker.redraw();
      const second = referenceColors(["a", "b"], ["ring", "ring"], scheme)[1]?.hex;
      expect(colors.slice(-2)).toEqual([second, null]);
    }
    // Never the first of its role, which its ink draws in its color.
    expect(new Set(asked.flat())).toEqual(new Set([1]));
  });

  // The whole way, on a real canvas drawing: a ring hands what it draws inside
  // itself the palette's ink, which the frames drawn apart must name alike.
  it("draws what a ring holds in the ring's color (Untangle)", () => {
    const strokes: { style: string; width: number }[] = [];
    const discs: string[] = [];
    let arc = 0;
    const style = { strokeStyle: "", fillStyle: "", lineWidth: 1 };
    const context = new Proxy(style, {
      get: (target, key) => {
        if (key in target) return Reflect.get(target, key);
        return (...args: number[]) => {
          if (key === "beginPath") arc = 0;
          if (key === "arc") arc = args[2];
          if (key === "stroke" && target.lineWidth === 2)
            strokes.push({ style: target.strokeStyle, width: target.lineWidth });
          if (key === "fill" && arc > 0) discs.push(target.fillStyle);
        };
      },
    });
    const canvas = { getContext: () => context } as unknown as OffscreenCanvas;
    const engine = engineOf("untangle");
    const worker = new TsWorkerPuzzle("untangle", engine);
    worker.setCallbacks(
      () => {},
      () => {},
    );
    Reflect.set(worker, "drawing", new Drawing(canvas));
    // Set rather than called: a timer frame asks for a callback that this
    // environment has not.
    Reflect.set(worker, "activateTimer", () => {});
    worker.newGame();
    worker.size({ w: 500, h: 500 });
    const palette = engine.getColorPalette([1, 1, 1]);
    worker.setDrawingPalette(
      palette.map((_, i) => `ink ${i}`),
      "light",
    );
    worker.hint();
    worker.executeHint();
    strokes.length = 0;
    discs.length = 0;
    engine.timer(0.2); // and so one frame of the move
    const names = engine.hintReferenceNames();
    const roles = engine.hintReferenceRoles();
    const colors = referenceColors(names, roles, "light");
    const spot = names.findIndex((n) => n.includes("spot"));
    expect(engine.movedMarks()).toContain(spot);
    expect(colors[spot]?.inkOwn).toBe(false);

    expect(discs).toContain(colors[spot]?.hex);
    const ringInk = `ink ${palette.length - 2}`;
    expect(discs).not.toContain(ringInk);
    // The spot's ring, and its end of the move's line.
    const own = strokes.filter((s) => s.style === colors[spot]?.hex);
    expect(own).toHaveLength(2);
  });

  it("draws no frame to tell apart those drawn in their ink's own color", () => {
    const { worker, asked, colors } = moving([0]);
    worker.setDrawingPalette(["#000000"], "light");
    worker.redraw();
    expect([asked, colors]).toEqual([[], []]);
  });

  it("leaves the inks alone while they are measured in other colors", () => {
    const { worker, colors } = moving([0, 1]);
    worker.setDrawingPalette(["#000000"], "light");
    colors.length = 0;
    worker.hintReferenceMarks(2);
    expect(colors).toEqual(["#fff", "#000", null]);
    worker.redraw();
    expect(colors.length).toBeGreaterThan(3);
  });
});

describe("TsWorkerPuzzle: a frame that comes late", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("skips none of a move's animation, and all of it counts as time played", () => {
    let frame: ((ms: number) => void) | null = null;
    let now = 0;
    vi.stubGlobal("self", {
      performance: { now: () => now },
      requestAnimationFrame: (f: (ms: number) => void) => {
        frame = f;
        return 1;
      },
    });
    const painted = (ms: number) => {
      now += ms;
      frame?.(now);
    };
    const engine = engineOf("knots");
    const worker = new TsWorkerPuzzle("knots", engine);
    worker.setCallbacks(
      () => {},
      () => {},
    );
    const passed: number[][] = [];
    const timer = engine.timer.bind(engine);
    engine.timer = (tplus, shown = tplus) => {
      passed.push([tplus, shown]);
      timer(tplus, shown);
    };
    worker.newGame();
    worker.hint();
    worker.executeHint(true);
    expect(engine.currentAnimationMs()).toBeGreaterThan(0);
    // The hint took three seconds to apply.
    painted(3000);
    expect(passed).toEqual([[3, 0.05]]);
    expect(engine.currentAnimationMs()).toBeGreaterThan(0);
    // Frames at their own pace then play it to its end.
    let frames = 0;
    while (engine.currentAnimationMs() > 0 && frames < 200) {
      painted(16);
      frames++;
    }
    expect(frames).toBeGreaterThan(50);
    expect(frames).toBeLessThan(70);
  });
});

describe("TsWorkerPuzzle: the save it sends the page", () => {
  /** A worker over `id`, and every save it has sent. */
  function watched(id: string) {
    const worker = new TsWorkerPuzzle(id, engineOf(id));
    const sent: ChangeNotification[] = [];
    worker.setCallbacks(
      (message) => sent.push(message),
      () => {},
    );
    const saves = () => sent.flatMap((m) => (m.type === "save-change" ? [m.save] : []));
    return { worker, sent, saves };
  }
  const text = (save?: Uint8Array) => new TextDecoder().decode(save);

  it("sends the board's save once, after the call that changed it", async () => {
    const { worker, saves } = watched("guess");
    worker.newGame();
    expect(saves()).toHaveLength(0);
    await Promise.resolve();
    expect(saves().map(text)).toEqual([text(worker.saveGame())]);
  });

  it("sends none before there is a board to save", async () => {
    const { worker, sent, saves } = watched("guess");
    worker.setPreferences({ "show-timer": false });
    await Promise.resolve();
    expect(sent.length).toBeGreaterThan(0);
    expect(saves()).toHaveLength(0);
  });

  it("carries a Ui edit that is not a move, and no change for a cursor", async () => {
    // A composed Guess row is a `UI_UPDATE`: no move index, game id or
    // checkpoint changes, so only the save's own bytes can say it is new.
    const { worker, saves } = watched("guess");
    worker.newGame();
    await Promise.resolve();
    const latest = () => text(saves().at(-1));
    const dealt = latest();

    expect(worker.processKey(CURSOR_RIGHT)).toBe(true);
    await Promise.resolve();
    expect(latest()).toBe(dealt);

    const color = worker.requestKeys().find((k) => k.swatch !== undefined);
    expect(color).toBeDefined();
    expect(worker.processKey(color?.button ?? 0)).toBe(true);
    await Promise.resolve();
    expect(latest()).not.toBe(dealt);
  });
});

describe("TsWorkerPuzzle — a canvas whose context the browser lost", () => {
  // A phone's browser drops a canvas's context while the app is behind another,
  // and hands it back blank, with its scale and origin gone.
  it("is sized and painted from scratch when the context is restored", () => {
    let transform = [1, 0, 0];
    const context = {
      scale: (x: number) => {
        transform = [transform[0] * x, transform[1], transform[2]];
      },
      translate: (x: number, y: number) => {
        transform = [transform[0], x, y];
      },
    };
    const canvas = Object.assign(new EventTarget(), {
      width: 0,
      height: 0,
      getContext: () => context,
    });
    const log: string[] = [];
    const engine = {
      canvasCleared: () => log.push("cleared"),
      redraw: () => log.push(`painted at ${transform}`),
      forceRedraw: () => {},
      movedMarks: () => [],
    } as unknown as EngineCore;
    const worker = new TsWorkerPuzzle("fake", engine);
    worker.attachCanvas(canvas as unknown as OffscreenCanvas, {
      fontFamily: "sans",
      fontWeight: "400",
      fontStyle: "normal",
    });
    worker.setDrawingPalette(["#000000"], "light");
    worker.resizeDrawing({ w: 100, h: 80 }, 3.5, { x: 5, y: 7 });
    log.length = 0;
    transform = [1, 0, 0];
    canvas.dispatchEvent(new Event("contextrestored"));
    expect(log).toEqual(["cleared", "painted at 4,-5,-7"]);
    expect([canvas.width, canvas.height]).toEqual([400, 320]);
  });
});
