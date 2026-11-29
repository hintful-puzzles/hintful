import type { GameDrawing, RingOptions } from "../contract/game.ts";
import { checkPolygon, paintsNothing } from "./drawing-rules.ts";

/** A `GameDrawing` that paints nothing and keeps each call the canvas would
 * paint for as a string, to tell what two frames draw differently without
 * reading a pixel. It has no palette to check an ink against. */
export class CallLog implements GameDrawing {
  readonly calls: string[] = [];

  private log(name: string, ...args: unknown[]): void {
    this.calls.push(`${name} ${JSON.stringify(args)}`);
  }

  /** The calls `other` does not make, counting repeats. */
  without(other: CallLog): string[] {
    const left = new Map<string, number>();
    for (const call of other.calls) left.set(call, (left.get(call) ?? 0) + 1);
    return this.calls.filter((call) => {
      const n = left.get(call) ?? 0;
      if (n > 0) left.set(call, n - 1);
      return n === 0;
    });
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
    // Any palette index will do: it is only ever compared with itself.
    inside?.(0);
  }

  blitterNew(): unknown {
    return {};
  }
  blitterFree(): void {}
  blitterSave(): void {}
  blitterLoad(): void {}
}
