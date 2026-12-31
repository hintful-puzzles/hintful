/** The painters a description's `paint:` may name, by name. */

import { sheep, wolf } from "./animal.ts";
import { arrowDown, arrowLeft, arrowRight, arrowUp, goal } from "./arrow.ts";
import { across, down } from "./bar.ts";
import { ground, tent, tree } from "./camp.ts";
import { falling, rising } from "./diagonal.ts";
import type { EdgeValuePainterName } from "./edge-value.ts";
import { flag } from "./flag.ts";
import { hull, sea } from "./fleet.ts";
import { pink, teal, violet, yellow } from "./four.ts";
import { bulb, wall } from "./lamp.ts";
import { mine } from "./mine.ts";
import {
  fallPiece,
  ghostPiece,
  risePiece,
  vampirePiece,
  zombiePiece,
} from "./monster.ts";
import type { Painter } from "./painter.ts";
import { block, disc } from "./pair.ts";
import { peg1, peg2, peg3, peg4, peg5, peg6, peg7, peg8, peg9, peg10 } from "./peg.ts";
import { minus, neutral, plus } from "./pole.ts";
import { star } from "./star.ts";
import { clear, cross, domino, open, ring, shade } from "./stock.ts";

export const PAINTERS = {
  across,
  arrowDown,
  arrowLeft,
  arrowRight,
  arrowUp,
  block,
  bulb,
  clear,
  cross,
  disc,
  domino,
  down,
  falling,
  fall: fallPiece,
  flag,
  ghost: ghostPiece,
  goal,
  ground,
  hull,
  mine,
  minus,
  neutral,
  open,
  peg1,
  peg2,
  peg3,
  peg4,
  peg5,
  peg6,
  peg7,
  peg8,
  peg9,
  peg10,
  pink,
  plus,
  rise: risePiece,
  ring,
  rising,
  sea,
  shade,
  sheep,
  star,
  teal,
  tent,
  tree,
  vampire: vampirePiece,
  violet,
  wall,
  wolf,
  yellow,
  zombie: zombiePiece,
} as const satisfies Record<string, Painter>;

export type PainterName = keyof typeof PAINTERS;

/** What a value the player places may be painted by: one on a square, or one
 * on an edge. */
export type ValuePainterName = PainterName | EdgeValuePainterName;

export type { Painter } from "./painter.ts";
