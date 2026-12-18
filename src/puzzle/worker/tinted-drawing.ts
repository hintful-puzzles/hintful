import type { GameDrawing } from "../../engine/contract/game.ts";
import { CallLog } from "../../engine/render/call-log.ts";

/** A `GameDrawing` that makes each call on another, in the color of the
 * reference whose mark it draws. The calls are told apart, and not the inks,
 * since the marks of every reference of a role are drawn in one ink. */
export class TintedDrawing implements GameDrawing {
  private color: string | null = null;
  private readonly made = new Map<string, number>();

  constructor(
    private readonly to: GameDrawing,
    /** Whose each call is (`EngineCore.markCalls`). */
    private readonly owners: ReadonlyMap<string, readonly (number | null)[]>,
    private readonly colors: readonly (string | null)[],
    /** Have `to` paint the hint's inks in a color, or in their own. */
    private readonly paintIn: (color: string | null) => void,
  ) {}

  /** Make `call` on the drawing, and on a log to find whose it is. */
  private make(
    call: (dr: GameDrawing) => void,
    logged: (dr: GameDrawing) => void = call,
  ): void {
    const log = new CallLog();
    logged(log);
    const [key] = log.calls;
    const owners = key === undefined ? undefined : this.owners.get(key);
    let owner: number | null = null;
    if (owners) {
      const n = this.made.get(key) ?? 0;
      this.made.set(key, n + 1);
      owner = owners[n] ?? null;
    }
    const outer = this.color;
    this.tint(owner === null ? null : (this.colors[owner] ?? null));
    call(this.to);
    // A ring is stroked after what it has drawn inside it.
    this.tint(outer);
  }

  private tint(color: string | null): void {
    if (color === this.color) return;
    this.color = color;
    this.paintIn(color);
  }

  startDraw(): void {
    this.to.startDraw();
  }
  endDraw(): void {
    this.to.endDraw();
  }
  drawUpdate(...args: Parameters<GameDrawing["drawUpdate"]>): void {
    this.to.drawUpdate(...args);
  }
  clip(...args: Parameters<GameDrawing["clip"]>): void {
    this.to.clip(...args);
  }
  unclip(): void {
    this.to.unclip();
  }
  drawRect(...args: Parameters<GameDrawing["drawRect"]>): void {
    this.make((dr) => dr.drawRect(...args));
  }
  drawLine(...args: Parameters<GameDrawing["drawLine"]>): void {
    this.make((dr) => dr.drawLine(...args));
  }
  drawPolygon(...args: Parameters<GameDrawing["drawPolygon"]>): void {
    this.make((dr) => dr.drawPolygon(...args));
  }
  drawRingInkPolygon(...args: Parameters<GameDrawing["drawRingInkPolygon"]>): void {
    this.make((dr) => dr.drawRingInkPolygon(...args));
  }
  drawCircle(...args: Parameters<GameDrawing["drawCircle"]>): void {
    this.make((dr) => dr.drawCircle(...args));
  }
  drawText(...args: Parameters<GameDrawing["drawText"]>): void {
    this.make((dr) => dr.drawText(...args));
  }
  drawHatch(...args: Parameters<GameDrawing["drawHatch"]>): void {
    this.make((dr) => dr.drawHatch(...args));
  }
  drawRing(...args: Parameters<GameDrawing["drawRing"]>): void {
    const [box, clear, thickness, options] = args;
    this.make(
      (dr) => dr.drawRing(...args),
      // Without what it draws inside, which comes here as calls of its own.
      (log) => log.drawRing(box, clear, thickness, { ...options, inside: undefined }),
    );
  }

  blitterNew(...args: Parameters<GameDrawing["blitterNew"]>): unknown {
    return this.to.blitterNew(...args);
  }
  blitterFree(...args: Parameters<GameDrawing["blitterFree"]>): void {
    this.to.blitterFree(...args);
  }
  blitterSave(...args: Parameters<GameDrawing["blitterSave"]>): void {
    this.to.blitterSave(...args);
  }
  blitterLoad(...args: Parameters<GameDrawing["blitterLoad"]>): void {
    this.to.blitterLoad(...args);
  }
}
