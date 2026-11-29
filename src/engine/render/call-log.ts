import type { GameDrawing, RingOptions } from "../contract/game.ts";
import { checkPolygon, paintsNothing } from "./drawing-rules.ts";

/** A `GameDrawing` that paints nothing and keeps each call the canvas would
 * paint for as a string, to tell what two frames draw differently without
 * reading a pixel. It has no palette to check an ink against. */
export class CallLog implements GameDrawing {
  readonly calls: string[] = [];

  /** `ringInk` is the palette's ring ink, which a ring hands what it draws
   * inside itself. Only a log told it names those calls as a canvas makes
   * them; logs not told it compare with each other alone. */
  constructor(private readonly ringInk = -1) {}

  /** Whether calls are kept. A frame drawn only for what it leaves in a draw
   * state need not pay for writing them out. */
  keeping = true;

  private log(name: string, ...args: unknown[]): void {
    if (this.keeping) this.calls.push(`${name} ${JSON.stringify(args)}`);
  }

  /** Where in {@link calls} are the ones `other` does not make, counting
   * repeats. Of calls alike, those are the ones out of step with `other`: two
   * marks may each draw the same line, clipped to itself. */
  notIn(other: CallLog): number[] {
    const missing = new Map<string, number>();
    for (const call of this.calls) missing.set(call, (missing.get(call) ?? 0) + 1);
    for (const call of other.calls) missing.set(call, (missing.get(call) ?? 0) - 1);
    const out: number[] = [];
    let next = 0;
    this.calls.forEach((call, i) => {
      const n = missing.get(call) ?? 0;
      if (n > 0 && other.calls[next] !== call) {
        missing.set(call, n - 1);
        out.push(i);
        return;
      }
      const at = other.calls.indexOf(call, next);
      if (at >= 0) next = at + 1;
    });
    return out;
  }

  startDraw(): void {}
  endDraw(): void {}
  drawUpdate(): void {}
  clip(...args: Parameters<GameDrawing["clip"]>): void {
    this.log("clip", ...args);
  }
  unclip(): void {
    this.log("unclip");
  }
  drawRect(...args: Parameters<GameDrawing["drawRect"]>): void {
    if (!paintsNothing.rect(args[0])) this.log("rect", ...args);
  }
  drawLine(...args: Parameters<GameDrawing["drawLine"]>): void {
    if (!paintsNothing.line(args[3])) this.log("line", ...args);
  }
  drawPolygon(...args: Parameters<GameDrawing["drawPolygon"]>): void {
    checkPolygon(args[0]);
    this.log("polygon", ...args);
  }
  drawRingInkPolygon(...args: Parameters<GameDrawing["drawRingInkPolygon"]>): void {
    checkPolygon(args[0]);
    this.log("ring ink polygon", ...args);
  }
  drawCircle(...args: Parameters<GameDrawing["drawCircle"]>): void {
    if (!paintsNothing.circle(args[1])) this.log("circle", ...args);
  }
  drawText(...args: Parameters<GameDrawing["drawText"]>): void {
    if (!paintsNothing.text(args[1].size)) this.log("text", ...args);
  }
  drawHatch(...args: Parameters<GameDrawing["drawHatch"]>): void {
    if (!paintsNothing.hatch(...args)) this.log("hatch", ...args);
  }
  drawRing(
    box: Parameters<GameDrawing["drawRing"]>[0],
    clear: Parameters<GameDrawing["drawRing"]>[1],
    thickness: number,
    { inside, ...options }: RingOptions = {},
  ): void {
    this.log("ring", box, clear, thickness, options);
    inside?.(this.ringInk);
  }

  blitterNew(): unknown {
    return {};
  }
  blitterFree(): void {}
  blitterSave(): void {}
  blitterLoad(): void {}
}
