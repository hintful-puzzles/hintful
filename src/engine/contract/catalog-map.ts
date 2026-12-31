/**
 * The map the home screen draws of the collection: a country for each family,
 * a cell for each card, and among them what the cards share. The compiler lays
 * it out (`npm run describe`), and the app draws it as it is.
 */
import type { PuzzleFamily } from "./catalog.ts";

/** One cell of the map, in the map's own units. */
export interface MapSpot {
  /** Its middle, where what it shows is centered. */
  readonly x: number;
  readonly y: number;
  /** How wide it is there. */
  readonly room: number;
  /** Its outline, as an SVG path. */
  readonly path: string;
}

/** Something several cards share, in a player's words. */
export interface MapShared extends MapSpot {
  readonly label: string;
  /** The cards that have it, some of them in other countries. */
  readonly users: readonly string[];
}

/** The middle and outline are the whole country's. */
export interface MapCountry extends MapSpot {
  readonly family: PuzzleFamily;
  /** The rectangle it fills. */
  readonly box: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
  /** The cell that holds its name among the others. */
  readonly title: MapSpot;
  readonly cards: readonly (MapSpot & { readonly id: string })[];
  readonly shared: readonly MapShared[];
}

export interface CatalogMap {
  readonly width: number;
  readonly height: number;
  readonly countries: readonly MapCountry[];
}
