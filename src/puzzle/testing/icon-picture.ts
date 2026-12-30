/**
 * What a catalog icon shows, and its drawing: a position of a game, stored
 * beside the pictures as `src/assets/icons/<puzzleId>-icon.json`, and the
 * square of the board the icon is cut from.
 *
 * `scripts/icons.ts` loads this in a page of the dev server to make the
 * pictures, with the canvas code the app draws a board with. The guard that
 * refuses a stale icon draws the same position on a recorder and compares
 * digests, which needs no browser.
 *
 * Dev/test-only; never imported by production code.
 */
import type { Played } from "../../engine/contract/played.ts";
import type { Color, FontInfo, Size } from "../../engine/contract/types.ts";
import { Midend } from "../../engine/midend/midend.ts";
import { decodeSave } from "../../engine/midend/save.ts";
import type { AnyGame } from "../../engine/testing/input-probe.ts";
import { RecordingDrawing, rgbLabel } from "../../engine/testing/recording-drawing.ts";
import { Drawing } from "../worker/drawing.ts";
import { gameOf, schemeOf, schemePalettes } from "./scheme-palettes.ts";
import "../../generated/games.ts";

/** What an icon is cut from. */
export interface IconPosition {
  /** The board, as a game ID names it. */
  readonly id: string;
  /** What is played on it. */
  readonly played: Played;
  /** The square shown, in tiles from the drawn board's top left corner. */
  readonly square: { readonly x: number; readonly y: number; readonly side: number };
}

/** An icon as it is stored. */
export interface StoredIcon extends IconPosition {
  /** The digest of the drawing the pictures were made from. */
  readonly drawn: string;
}

/** The icons stored, by puzzle. */
export const STORED_ICONS: ReadonlyMap<string, StoredIcon> = new Map(
  Object.entries(
    import.meta.glob<StoredIcon>("../../assets/icons/*-icon.json", {
      import: "default",
      eager: true,
    }),
  ).map(([path, icon]) => [path.replace(/^.*\/|-icon\.json$/g, ""), icon]),
);

/** The side of the square as drawn, in CSS pixels, before it is made small:
 * large enough that a line keeps its weight beside a tile. */
const DRAWN_SIDE = 256;
/** Device pixels to a CSS pixel in the drawing. */
const DRAWN_DPR = 2;
/** The sides of an icon's pictures, for a plain display and a dense one. */
const ICON_SIDES = [64, 128] as const;
const SCHEMES = ["light", "dark"] as const;

type AnyMidend = Midend<unknown, unknown, unknown, unknown, unknown>;

/** The board of `icon` at rest in its position, and the tile it is drawn at. */
function boardOf(
  game: AnyGame,
  { id, played, square }: IconPosition,
): { midend: AnyMidend; tile: number; size: Size } {
  const midend: AnyMidend = new Midend(game);
  const refused = midend.newGameFromId(id, played);
  if (refused !== null) throw new Error(`${game.id}: its icon's position: ${refused}`);
  const tile = Math.round(DRAWN_SIDE / square.side);
  const params = game.decodeParams(id.slice(0, id.indexOf(":")));
  const size = midend.size(game.computeSize(params, tile));
  // Any animation run out, so the frame is the one a player is left with.
  midend.timer(60);
  return { midend, tile, size };
}

/** A digest of all that `icon`'s board draws, in both schemes' colors. */
export async function digestOf(puzzleId: string, icon: IconPosition): Promise<string> {
  const { midend } = boardOf(gameOf(puzzleId), icon);
  const palettes = schemePalettes(puzzleId);
  const ops = SCHEMES.map((scheme) => {
    const recorder = new RecordingDrawing(palettes[scheme]);
    midend.forceRedraw(recorder);
    return recorder.ops;
  });
  const bytes = new TextEncoder().encode(JSON.stringify([icon.square, ops]));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(hash.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The name of a picture's file: the light one's carries no scheme. */
const fileOf = (puzzleId: string, scheme: "light" | "dark", side: number): string =>
  `${puzzleId}${scheme === "dark" ? "-dark" : ""}-${side}d8.png`;

/** `source`, a square, as a PNG `side` pixels on a side, in base 64. */
async function shrunk(source: OffscreenCanvas, side: number): Promise<string> {
  const canvas = new OffscreenCanvas(side, side);
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("no 2d context");
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, side, side);
  const blob = await canvas.convertToBlob({ type: "image/png" });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
}

/** An icon's files, each a PNG in base 64 by its name, and the icon to store.
 * For a browser: it draws on a canvas. */
export async function drawIcon(
  puzzleId: string,
  { id, played, square }: IconPosition,
  font: FontInfo,
): Promise<{ stored: StoredIcon; files: Record<string, string> }> {
  const icon = { id, played, square };
  const { midend, tile } = boardOf(gameOf(puzzleId), icon);
  const palettes = schemePalettes(puzzleId);
  const files: Record<string, string> = {};
  for (const scheme of SCHEMES) {
    const canvas = new OffscreenCanvas(1, 1);
    const drawing = new Drawing(canvas, font);
    const palette: readonly Color[] = palettes[scheme];
    drawing.setPalette(palette.map(rgbLabel));
    const side = Math.round(square.side * tile);
    const origin = { x: Math.round(square.x * tile), y: Math.round(square.y * tile) };
    drawing.resize(side, side, DRAWN_DPR, origin);
    // A square may reach past the board, which lies on its own color.
    drawing.drawRect({ ...origin, w: side, h: side }, schemeOf(puzzleId).board);
    midend.forceRedraw(drawing);
    for (const px of ICON_SIDES)
      files[fileOf(puzzleId, scheme, px)] = await shrunk(canvas, px);
  }
  return { stored: { ...icon, drawn: await digestOf(puzzleId, icon) }, files };
}

/** Where a new icon's position comes from: a board and how many of the hint's
 * steps are taken on it, or a save the app wrote. */
export type IconSource = (
  | { readonly id: string; readonly steps: number }
  | { readonly save: string }
) & { readonly square: IconPosition["square"] | null };

/** The position `source` says. With no square named, the whole board's width
 * or height, whichever is less, from its middle. */
export function positionFrom(puzzleId: string, source: IconSource): IconPosition {
  const game = gameOf(puzzleId);
  const midend: AnyMidend = new Midend(game);
  if ("save" in source) {
    const refused = midend.loadGame(new TextEncoder().encode(source.save));
    if (refused !== null) throw new Error(`${puzzleId}: ${refused}`);
  } else {
    const refused = midend.newGameFromId(source.id);
    if (refused !== null) throw new Error(`${puzzleId}: ${refused}`);
    for (let i = 0; i < source.steps; i++) {
      const stuck = midend.hint() ?? midend.executeHint(true);
      if (stuck !== null) throw new Error(`${puzzleId}: step ${i + 1}: ${stuck}`);
    }
  }
  const { params, desc } = decodeSave(midend.saveGame());
  const tile = game.preferredTileSize;
  const { w, h } = game.computeSize(game.decodeParams(params), tile);
  const side = Math.min(w, h) / tile;
  const middle = { x: (w / tile - side) / 2, y: (h / tile - side) / 2, side };
  return {
    id: `${params}:${desc}`,
    played: midend.playedOn(),
    square: source.square ?? middle,
  };
}
