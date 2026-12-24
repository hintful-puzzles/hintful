/**
 * A planning game's start of straight sticks in a pile: each laid at random
 * on the square, and the pile then put in a random order. Every order of
 * straight sticks can be taken apart from the top, as no two of them each lie
 * over the other, so the order needs no check.
 *
 * A stick is laid again where a player could not read the pile: an end too
 * near another stick, or a crossing too near either stick's end or at too
 * narrow an angle to see which stick runs whole through it. Two sticks that
 * do not cross are nearest at an end of one of them, so the first of these
 * also keeps sticks from lying close alongside each other.
 */

import { distance } from "../board/plane.ts";
import { shuffle } from "../board/shuffle.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import { extentOf } from "../points/points.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import type { Layers } from "../solve/position-runtime.ts";
import { type OfRuleset, ofRuleset } from "./of-ruleset.ts";
import { ropedStart } from "./rope-deal.ts";
import { pointLayers } from "./segments/sticks.ts";
import {
  crossingOf,
  STICKS_SIDE,
  type Stick,
  type StickEnds,
  stickDistance2,
  stickThrough,
} from "./sticks.ts";

/** The start of one board a deal piles. */
export interface Pile {
  /** The layers of the pieces' points. */
  readonly pile: StickEnds;
  /** The square's units of area a stick, as the board is drawn. */
  readonly density: number;
  /** The shortest and the longest stick, in tiles. */
  readonly length: readonly [number, number];
}

/** What a deal piles, of which a ruleset may choose how many points a piece
 * runs through, how close the pile lies and how long its pieces are. */
export interface PileDeal {
  readonly pile: StickEnds;
  readonly through?: OfRuleset<number>;
  readonly density: OfRuleset<number>;
  readonly length: OfRuleset<readonly [number, number]>;
  /** Whether the order of pieces through more than two points shows at their
   * dots, so they are laid as ropes (`rope-deal.ts`). */
  readonly dots?: boolean;
}

/** The start `deal` piles on a board of `sizes`. */
export const pileFor = (deal: PileDeal, sizes: object): Pile => ({
  pile: pointLayers({ sticks: deal.pile, through: deal.through }, sizes),
  density: ofRuleset(deal.density, sizes),
  length: ofRuleset(deal.length, sizes),
});

/** How far a stick's end keeps from another stick, and a crossing from either
 * stick's end, in tiles of the board as drawn. */
const END_CLEARANCE = 0.5;
/** How far a stick's end keeps from the square's edge, in tiles. */
const EDGE_CLEARANCE = 0.3;
/** The narrowest angle two sticks cross at. */
const LEAST_ANGLE = (20 * Math.PI) / 180;
/** How many places a stick is tried at before the pile is laid again. */
const TRIES_A_STICK = 400;

/** Whether `s` may lie in a pile with `laid`, `clear` units being an end's
 * clearance. */
function fits(s: Stick, laid: readonly Stick[], clear: number): boolean {
  const len = distance(s.a, s.b);
  for (const t of laid) {
    const crossing = crossingOf(s, t);
    if (crossing !== null) {
      const other = distance(t.a, t.b);
      const { along, alongOther, sine } = crossing;
      if (sine < Math.sin(LEAST_ANGLE)) return false;
      if (Math.min(along, 1 - along) * len < clear) return false;
      if (Math.min(alongOther, 1 - alongOther) * other < clear) return false;
      continue;
    }
    for (const [p, q] of [
      [s.a, t],
      [s.b, t],
      [t.a, s],
      [t.b, s],
    ] as const)
      if (stickDistance2(p, q) < clear * clear) return false;
  }
  return true;
}

/** A stick at random, its length within `length` units and both ends
 * `edge` units inside the square, or `null` where the one tried is not. */
function randomStick(
  rng: RandomState,
  [least, most]: readonly [number, number],
  edge: number,
): Stick | null {
  const len = least + randomUpto(rng, Math.floor(most - least) + 1);
  // A tenth of a degree is finer than any pixel of a stick's end.
  const angle = (randomUpto(rng, 1800) * Math.PI) / 1800;
  const dx = (Math.cos(angle) * len) / 2;
  const dy = (Math.sin(angle) * len) / 2;
  const across = Math.floor(STICKS_SIDE - 2 * edge) + 1;
  const cx = edge + randomUpto(rng, across);
  const cy = edge + randomUpto(rng, across);
  const a = { x: Math.round(cx - dx), y: Math.round(cy - dy) };
  const b = { x: Math.round(cx + dx), y: Math.round(cy + dy) };
  const inside = (p: { x: number; y: number }) =>
    p.x >= edge &&
    p.y >= edge &&
    p.x <= STICKS_SIDE - edge &&
    p.y <= STICKS_SIDE - edge;
  return inside(a) && inside(b) ? stickThrough([a, b]) : null;
}

/** `n` sticks laid as `start` says, from the bottom of the pile up. */
function pileOf(start: Pile, n: number, rng: RandomState): Stick[] {
  const tile = STICKS_SIDE / extentOf(n, start.density);
  const clear = END_CLEARANCE * tile;
  const edge = EDGE_CLEARANCE * tile;
  const length = [start.length[0] * tile, start.length[1] * tile] as const;
  const again = retryLimit("position: a pile of sticks a player can read");
  for (;;) {
    again();
    const laid: Stick[] = [];
    for (let tries = 0; laid.length < n && tries < TRIES_A_STICK * n; tries++) {
      const s = randomStick(rng, length, edge);
      if (s !== null && fits(s, laid, clear)) laid.push(s);
    }
    if (laid.length < n) continue;
    shuffle(laid, rng);
    return laid;
  }
}

/** The layers of the pile `deal` lays of `n` pieces on a board of
 * `sizes`. */
export function pileDealt(
  deal: PileDeal,
  n: number,
  sizes: object,
  rng: RandomState,
): Layers {
  const start = pileFor(deal, sizes);
  return deal.dots === true && start.pile.length > 4
    ? ropedStart(start, n, rng)
    : piledStart(start, n, rng);
}

/** The layers of the pile `start` deals of `n` straight sticks. */
export function piledStart(start: Pile, n: number, rng: RandomState): Layers {
  const sticks = pileOf(start, n, rng);
  const [x1, y1, x2, y2] = start.pile;
  return {
    [x1]: Float64Array.from(sticks, (s) => s.a.x),
    [y1]: Float64Array.from(sticks, (s) => s.a.y),
    [x2]: Float64Array.from(sticks, (s) => s.b.x),
    [y2]: Float64Array.from(sticks, (s) => s.b.y),
  };
}
