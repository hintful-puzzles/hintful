import type { GameDrawing, RingOptions } from "../engine/contract/game.ts";
import type {
  DrawTextOptions,
  FontInfo,
  Point,
  Rect,
  Size,
} from "../engine/contract/types.ts";
import {
  checkPolygon,
  hasFill,
  paintsNothing,
  paletteInk,
} from "../engine/render/drawing-rules.ts";
import { HATCH_OPACITY, haloWidth, hatchBands } from "../engine/render/hatch.ts";
import { type RingClear, ringShape } from "../engine/render/ring.ts";

const defaultFontInfo: FontInfo = {
  fontFamily: "sans-serif",
  fontWeight: "normal",
  fontStyle: "normal",
} as const;

interface Blitter {
  w: number;
  h: number;
  imageData?: ImageData;
  $type: "blitter";
}

const contains = (r: Rect, { x, y }: Point): boolean =>
  x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** Whether `outer` covers all of `inner`. */
const covers = (outer: Rect, inner: Rect): boolean =>
  outer.x <= inner.x &&
  outer.y <= inner.y &&
  outer.x + outer.w >= inner.x + inner.w &&
  outer.y + outer.h >= inner.y + inner.h;

/** The `GameDrawing` every game paints through: a 2D canvas context on the
 * `OffscreenCanvas` transferred to the worker. */
export class Drawing implements GameDrawing<Blitter> {
  private context: OffscreenCanvasRenderingContext2D;
  private palette: string[] = [];
  private fontInfo: FontInfo;
  private dpr = 1; // devicePixelRatio of the canvas

  constructor(
    private readonly canvas: OffscreenCanvas,
    fontInfo?: FontInfo,
    /** For a canvas made here to be read: not one transferred (below). */
    willReadFrequently = false,
  ) {
    this.fontInfo = fontInfo ?? defaultFontInfo;
    const context = this.canvas.getContext("2d", {
      alpha: false,
      ...(willReadFrequently ? { willReadFrequently } : {}),
      // willReadFrequently causes lost context when used with
      // OffscreenCanvas transferred to worker in Android Chrome:
      // https://issues.chromium.org/issues/417354558#comment3.
      // (Otherwise it would be helpful for blitter use.)
      //   willReadFrequently: true,
    });
    if (!context) {
      throw new Error("Failed to get canvas 2d context");
    }
    this.context = context;
  }

  /**
   * Install the color palette, which must be CSS color strings
   * in the same order as the game's `colors()` return.
   * (Does not redraw anything already on the canvas.)
   * Returns true if an already set palette was replaced.
   */
  setPalette(colors: string[]): boolean {
    const hadPalette = this.palette.length > 0;
    this.palette = colors;
    return hadPalette;
  }

  /** Paint the palette's `indices` in `color` until called with `null`; the
   * rest of the palette is left as it is. */
  overrideColors(indices: readonly number[], color: string | null): void {
    if (color === null) {
      if (this.overridden) this.palette = this.overridden;
      this.overridden = null;
      return;
    }
    this.overridden ??= this.palette;
    const palette = [...this.overridden];
    for (const i of indices) palette[i] = color;
    this.palette = palette;
  }

  /** Paint only the palette's `indices`, in black on a canvas made white,
   * until {@link overrideColors} is called with `null`: every other color is
   * transparent, so the frame shows what those colors would cover with
   * nothing drawn over them. */
  showOnly(indices: readonly number[]): void {
    this.overridden ??= this.palette;
    const keep = new Set(indices);
    this.palette = this.overridden.map((_, i) =>
      keep.has(i) ? "#000" : "rgba(0,0,0,0)",
    );
    this.context.save();
    this.context.setTransform(1, 0, 0, 1, 0, 0);
    this.context.fillStyle = "#fff";
    this.context.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.context.restore();
  }

  private overridden: string[] | null = null;

  // The font is chosen once, at `attachCanvas`, from the host page's computed
  // style. There is no `setFontInfo`, because nothing would call it without a
  // font preference to trigger it: add both together or neither.

  /** Where the board's (0, 0) is drawn from: the board's point at the
   * canvas's top left, in whole CSS pixels. */
  private origin: Point = { x: 0, y: 0 };

  /** Size the canvas, which clears it, to show the `w` by `h` part of the
   * board at `origin`. A game draws in the whole board's coordinates. */
  public resize(
    w: number,
    h: number,
    dpr: number,
    origin: Point = { x: 0, y: 0 },
  ): void {
    // https://web.dev/articles/canvas-hidipi
    // Most canvas operations will be scaled by the dpr,
    // allowing the puzzle to work in CSS pixels.
    // The drawing API expects rects and vertical/horizontal lines
    // are constrained to integer pixel boundaries (no anti-aliasing),
    // so round a fractional dpr up. (It's OK that the onscreen results
    // will anti-alias the integral offscreen original.)
    const effectiveDpr = Math.ceil(dpr);
    this.dpr = effectiveDpr;
    this.canvas.width = w * effectiveDpr;
    this.canvas.height = h * effectiveDpr;
    this.context.scale(effectiveDpr, effectiveDpr);
    this.origin = origin;
    this.context.translate(-origin.x, -origin.y);
  }

  /** A `w` by `h` canvas of its own, off the screen, that paints in this
   * one's palette and font. */
  public offscreen({ w, h }: Size, dpr: number): Drawing {
    const other = new Drawing(new OffscreenCanvas(1, 1), this.fontInfo);
    other.palette = this.palette;
    other.resize(w, h, dpr);
    return other;
  }

  /** As {@link offscreen}, with the `w` by `h` board drawn `scale` times its
   * size, a fraction: for finding what is drawn where, not for showing. */
  public miniature({ w, h }: Size, scale: number): Drawing {
    const other = new Drawing(new OffscreenCanvas(1, 1), this.fontInfo, true);
    other.palette = this.palette;
    other.dpr = scale;
    // Rounded down: a pixel the board only partly covers would show what the
    // last frame left there, and every two frames would differ in it.
    other.canvas.width = Math.floor(w * scale);
    other.canvas.height = Math.floor(h * scale);
    other.context.scale(scale, scale);
    return other;
  }

  /**
   * Return a Blob containing the current image of the canvas.
   *
   * Any options are passed to OffscreenCanvas.convertToBlob(); if not provided
   * the result will be type image/png.
   */
  public async getImage(options?: ImageEncodeOptions): Promise<Blob> {
    return this.canvas.convertToBlob(options);
  }

  /** Every pixel of the canvas, at its backing resolution. */
  public pixels(): ImageData {
    return this.context.getImageData(0, 0, this.canvas.width, this.canvas.height);
  }

  /*
   * GameDrawing
   */

  // cached text metrics
  private mathematicalBaselineOffset: Record<string, number> = {};

  drawText(
    origin: Point,
    { align, baseline, fontType, size, clearRadius }: DrawTextOptions,
    color: number,
    text: string,
  ): void {
    if (paintsNothing.text(size)) return;
    const { x } = origin;
    let { y } = origin;
    this.context.font = [
      this.fontInfo.fontStyle,
      this.fontInfo.fontWeight,
      `${size}px`,
      fontType === "variable" ? this.fontInfo.fontFamily : "monospace",
    ].join(" ");
    this.context.textAlign = align;
    if (baseline === "mathematical") {
      // CanvasRenderingContext2D.textBaseline doesn't support "mathematical".
      // (And "middle" centers on em height--including descenders--which is not
      // what the puzzles want.) Approximate mathematical alignment by centering
      // digits. (Relies on TextMetrics.actual* props that landed ~2018-2020.)
      this.context.textBaseline = "alphabetic";
      let offset = this.mathematicalBaselineOffset[this.context.font];
      if (offset === undefined) {
        // Measure digits only: puzzles tend to center digits or digits+lowercase,
        // not uppercase. (Compare js_canvas_find_font_midpoint in upstream's emcclib.js.)
        const { actualBoundingBoxAscent, actualBoundingBoxDescent } =
          this.context.measureText("0123456789");
        offset = (actualBoundingBoxAscent + actualBoundingBoxDescent) / 2;
        this.mathematicalBaselineOffset[this.context.font] = offset;
      }
      y += offset;
    } else {
      this.context.textBaseline = baseline;
    }
    const hatched = this.hatched.find(({ rect }) => contains(rect, origin));
    if (hatched)
      this.halo(
        hatched,
        text,
        x,
        y,
        size,
        clearRadius ? origin : null,
        clearRadius ?? 0,
      );
    this.setUpContext({ fillColor: color });
    this.context.fillText(text, x, y);
  }

  /**
   * The rects hatched since the frame began, each with the ground it covered
   * as the canvas held it: a glyph drawn inside one is haloed in that ground
   * (`haloWidth`). Kept for one frame, since a tile drawn again in a later
   * frame lays its hatch again, or none.
   */
  private hatched: { rect: Rect; ground: OffscreenCanvas }[] = [];

  /** The ground under `rect` as the canvas holds it now, at its backing
   * resolution. */
  private groundUnder(rect: Rect): OffscreenCanvas {
    const d = this.dpr;
    const ground = new OffscreenCanvas(
      Math.max(1, Math.ceil(rect.w * d)),
      Math.max(1, Math.ceil(rect.h * d)),
    );
    ground
      .getContext("2d")
      ?.drawImage(
        this.canvas,
        (rect.x - this.origin.x) * d,
        (rect.y - this.origin.y) * d,
        ground.width,
        ground.height,
        0,
        0,
        ground.width,
        ground.height,
      );
    return ground;
  }

  /** Stamp `hatched`'s ground through `text`'s outline, set as the context's
   * font and alignment set it, so the bands stop short of the glyph; and
   * through a disc of `clearRadius` at `clearAt`, where one is asked for. */
  private halo(
    { rect, ground }: { rect: Rect; ground: OffscreenCanvas },
    text: string,
    x: number,
    y: number,
    size: number,
    clearAt: Point | null,
    clearRadius: number,
  ): void {
    const mask = new OffscreenCanvas(ground.width, ground.height);
    const m = mask.getContext("2d");
    if (!m) return;
    m.scale(this.dpr, this.dpr);
    m.translate(-rect.x, -rect.y);
    m.font = this.context.font;
    m.textAlign = this.context.textAlign;
    m.textBaseline = this.context.textBaseline;
    m.lineWidth = haloWidth(size);
    m.lineJoin = "round";
    m.strokeText(text, x, y);
    m.fillText(text, x, y);
    if (clearAt) {
      m.beginPath();
      m.arc(clearAt.x, clearAt.y, clearRadius, 0, 2 * Math.PI);
      m.fill();
    }
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.globalCompositeOperation = "source-in";
    m.drawImage(ground, 0, 0);
    this.context.drawImage(mask, rect.x, rect.y, rect.w, rect.h);
  }

  drawRect({ x, y, w, h }: Rect, color: number): void {
    if (paintsNothing.rect({ x, y, w, h })) return;
    // A rect painted over a hatched one takes its hatch away.
    this.hatched = this.hatched.filter(({ rect }) => !covers({ x, y, w, h }, rect));
    this.setUpContext({ fillColor: color, strokeColor: color, lineWidth: 1 });
    this.context.fillRect(x, y, w, h);
  }

  drawLine(p1: Point, p2: Point, color: number, thickness: number): void {
    if (paintsNothing.line(thickness)) return;
    this.context.beginPath();
    // Drawing API points are pixel center; canvas is pixel top left.
    this.context.moveTo(p1.x + 0.5, p1.y + 0.5);
    this.context.lineTo(p2.x + 0.5, p2.y + 0.5);
    this.setUpContext({ strokeColor: color, fillColor: color, lineWidth: thickness });
    this.context.stroke();
    // Draw the pixel at each end of the line (copied from upstream's emcclib.js).
    this.context.fillRect(p1.x, p1.y, 1, 1);
    this.context.fillRect(p2.x, p2.y, 1, 1);
  }

  drawRingInkPolygon(coords: Point[], outlinecolor: number): void {
    this.drawPolygon(coords, this.palette.length - 2, outlinecolor);
  }

  drawPolygon(coords: Point[], fillcolor: number, outlinecolor: number): void {
    checkPolygon(coords);
    // Drawing API points are pixel center; canvas is pixel top left.
    this.context.beginPath();
    this.context.moveTo(coords[0].x + 0.5, coords[0].y + 0.5);
    for (const { x, y } of coords.slice(1)) {
      this.context.lineTo(x + 0.5, y + 0.5);
    }
    this.context.closePath();
    this.setUpContext({
      strokeColor: outlinecolor,
      fillColor: hasFill(fillcolor) ? fillcolor : undefined,
    });
    if (hasFill(fillcolor)) this.context.fill();
    this.context.stroke();
  }

  drawCircle(
    { x: cx, y: cy }: Point,
    radius: number,
    fillcolor: number,
    outlinecolor: number,
  ): void {
    if (paintsNothing.circle(radius)) return;
    this.context.beginPath();
    this.context.arc(cx + 0.5, cy + 0.5, radius, 0, Math.PI * 2, false);
    this.context.closePath();
    this.setUpContext({
      strokeColor: outlinecolor,
      fillColor: hasFill(fillcolor) ? fillcolor : undefined,
    });
    if (hasFill(fillcolor)) this.context.fill();
    this.context.stroke();
  }

  drawHatch({ x, y, w, h }: Rect, period: number): void {
    if (paintsNothing.hatch({ x, y, w, h }, period)) return;
    this.hatched.push({
      rect: { x, y, w, h },
      ground: this.groundUnder({ x, y, w, h }),
    });
    this.context.save();
    this.context.beginPath();
    this.context.rect(x, y, w, h);
    this.context.clip();
    this.context.globalAlpha = HATCH_OPACITY;
    this.setUpContext({ fillColor: this.palette.length - 1 });
    this.context.beginPath();
    for (const band of hatchBands({ x, y, w, h }, period)) {
      this.context.moveTo(band[0].x, band[0].y);
      for (const p of band.slice(1)) this.context.lineTo(p.x, p.y);
      this.context.closePath();
    }
    this.context.fill();
    this.context.restore();
  }

  drawRing(
    box: Rect,
    clear: RingClear,
    thickness: number,
    { room, inside, centered, corner }: RingOptions = {},
  ): void {
    const { rect, radius } = ringShape(box, clear, thickness, room, centered, corner);
    const ink = this.palette.length - 2;
    const path = (): void => {
      this.context.beginPath();
      this.context.roundRect(rect.x, rect.y, rect.w, rect.h, radius);
    };
    if (inside) {
      this.context.save();
      path();
      this.context.clip();
      inside(ink);
      this.context.restore();
    }
    path();
    this.setUpContext({ strokeColor: ink, lineWidth: thickness });
    this.context.stroke();
  }

  // Invalidation region management (startDraw/drawUpdate/endDraw):
  // Because our offscreen canvas automatically syncs to the onscreen canvas,
  // there's no need to keep track of the dirty region or notify about updates.
  startDraw(): void {
    this.hatched = [];
  }

  drawUpdate(_rect: Rect): void {}

  endDraw(): void {
    this.hatched = [];
  }

  clip({ x, y, w, h }: Rect): void {
    this.context.save();
    if (w < 1 || h < 1) return;
    this.context.beginPath();
    this.context.rect(x, y, w, h);
    this.context.clip();
  }

  unclip(): void {
    this.context.restore();
  }

  blitterNew({ w, h }: Size): Blitter {
    return { w, h, $type: "blitter" };
  }

  blitterFree(blitter: Blitter): void {
    blitter.imageData = undefined;
  }

  /**
   * Callers must pass a whole-pixel origin. `getImageData`/`putImageData` take
   * integer arguments, so a fractional origin is truncated -- while whatever
   * the game draws over it is *not*, and a blitter sized to fit its sprite
   * exactly (upstream's are) then fails to erase the sprite's last column and
   * row. Map's drag blob trailed scratch marks across the board that way.
   */
  blitterSave(blitter: Blitter, { x, y }: Point): void {
    const { w, h } = blitter;
    if (w < 1 || h < 1) return;
    // getImageData ignores the transformation matrix, so must apply the origin
    // and dpr scaling. What it reads past the canvas is transparent, and
    // putImageData writes none of that back, so a sprite may cross the edge.
    // Rounded up for a miniature, where a small sprite would be no pixels.
    blitter.imageData = this.context.getImageData(
      (x - this.origin.x) * this.dpr,
      (y - this.origin.y) * this.dpr,
      Math.ceil(w * this.dpr),
      Math.ceil(h * this.dpr),
    );
  }

  blitterLoad(blitter: Blitter, { x, y }: Point): void {
    const { w, h } = blitter;
    if (w < 1 || h < 1) return;
    if (!blitter.imageData) {
      throw new Error("Blitter loaded before saved");
    }
    this.context.putImageData(
      blitter.imageData,
      (x - this.origin.x) * this.dpr,
      (y - this.origin.y) * this.dpr,
    );
  }

  /**
   * Set up the drawing context for filling/stroking paths.
   * lineWidth defaults to 1 (the puzzle drawing_api standard width).
   * If fillColor is not provided, fillStyle will not be changed.
   */
  private setUpContext({
    strokeColor,
    fillColor,
    lineWidth,
  }: {
    strokeColor?: number;
    fillColor?: number;
    lineWidth?: number;
  }): void {
    this.context.lineWidth = lineWidth ?? 1;
    this.context.lineCap = "round";
    this.context.lineJoin = "round";
    if (strokeColor !== undefined) {
      this.context.strokeStyle = paletteInk(this.palette, strokeColor, "strokeColor");
    }
    if (fillColor !== undefined) {
      this.context.fillStyle = paletteInk(this.palette, fillColor, "fillColor");
    }
  }
}
