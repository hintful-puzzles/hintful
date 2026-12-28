/**
 * The input of a board of cards (`play.cards`): one press on what the player
 * aims at. A stone is supposed, and the last guess pressed again is taken back.
 * A card is filled in from where one of its stones is left; while a card is
 * traced, pressed to combine it with that one; and else is the first or second
 * of two to combine. The card traced is pressed to keep it.
 *
 * A press that can do nothing says why in the status line, and costs nothing.
 */

import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import { click, type PointerAction } from "../../input/hint-gesture.ts";
import { stepToNearest } from "../../input/nearest-step.ts";
import type { TargetVerbs } from "../../input/target-verb.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import type { FillUi } from "../play.ts";
import {
  combined,
  forcedCards,
  letterOf,
  mayKeep,
  openStones,
  type Stone,
  tracedBy,
  valueShown,
} from "./cards.ts";
import { type CardsLayout, cardsLayout, middle, stoneIn, within } from "./geometry.ts";
import { cardsOf, guessLimit, playOf, shownCards } from "./state.ts";
import { cardsUi } from "./ui.ts";

interface Tiled {
  readonly tileSize: number;
}

/** What a target's number aims at (`geometry.ts`). */
type Aim =
  { readonly stone: Stone } | { readonly traced: true } | { readonly card: number };

const lettersOf = (b: FillBoard): number => b.values.length;
const tracedAt = (b: FillBoard): number => 2 * lettersOf(b);

function aimOf(b: FillBoard, x: number): Aim {
  const traced = tracedAt(b);
  if (x < traced) return { stone: x };
  return x === traced ? { traced: true } : { card: x - traced - 1 };
}

export const layoutOf = (module: FillModule, b: FillBoard, ts: number): CardsLayout =>
  cardsLayout(lettersOf(b), shownCards(module, b), ts);

/** Where each target is pressed, `null` for one not on the board now. */
function points(module: FillModule, b: FillBoard, ts: number): (Point | null)[] {
  const on = layoutOf(module, b, ts);
  return [
    ...Array.from({ length: tracedAt(b) }, (_, s) => stoneIn(on, s)),
    playOf(b).work === null ? null : middle(on.traced),
    ...cardsOf(module, b).map((_, i) => {
      const box = on.card(i);
      return box === null ? null : middle(box);
    }),
  ];
}

function targetAt(module: FillModule, b: FillBoard, ts: number, p: Point): number {
  const on = layoutOf(module, b, ts);
  for (let x = 0; x < lettersOf(b); x++) {
    const box = on.letter(x);
    // What the letter rests on, written beneath it, is its box's too.
    const tall = { ...box, h: Math.round(box.h * 1.4) };
    if (within(tall, p)) return 2 * x + (p.x >= box.x + box.w / 2 ? 1 : 0);
  }
  if (playOf(b).work !== null && within(on.traced, p)) return tracedAt(b);
  const card = shownCards(module, b).find((i) => {
    const box = on.card(i);
    return box !== null && within(box, p);
  });
  return card === undefined ? -1 : tracedAt(b) + 1 + card;
}

/** What a press on `aim` makes: an edit, a card picked, or why neither. */
type Pressed = Edit | { readonly pick: number } | { readonly why: string };

function pressStone(module: FillModule, b: FillBoard, s: Stone): Pressed {
  const p = playOf(b);
  const x = letterOf(s);
  if (p.work !== null) return { why: "Trace the broken card back first" };
  if (p.held[x] !== 0) {
    const last = p.guesses.at(-1);
    if (x === last && p.held[x] === valueShown(s)) return { drop: [] };
    return {
      why:
        p.level[x] === 0
          ? "That letter is proved"
          : p.guesses.includes(x)
            ? "Take back the later guess first"
            : "That letter follows from a guess",
    };
  }
  if (forcedCards(cardsOf(module, b), p).length > 0)
    return { why: "A card has one stone left: fill it in first" };
  if (p.used >= guessLimit(module, b))
    return { why: "No guesses left: combine two cards" };
  return { suppose: [x, valueShown(s)] };
}

/** A press on card `i` while one is traced. */
function pressTracing(b: FillBoard, i: number): Pressed {
  const stone = tracedBy(playOf(b), i);
  return stone === null
    ? { why: `Card ${i + 1} settled none of these stones` }
    : { trace: [i, letterOf(stone)] };
}

/** A press on card `i` to combine it, after `picked` where one is. */
function pressPair(
  module: FillModule,
  b: FillBoard,
  i: number,
  picked: number,
): Pressed {
  const p = playOf(b);
  if (picked < 0 || picked === i) return { pick: picked === i ? -1 : i };
  const made = combined(cardsOf(module, b), p, [picked, i]);
  const both = `Cards ${picked + 1} and ${i + 1}`;
  switch (made) {
    case "agree":
      return { why: `${both} disagree about no letter` };
    case "many":
      return { why: `${both} disagree about more than one letter` };
    case "known":
      return { why: `${both} say nothing new` };
    default:
      return { combine: [picked, i] };
  }
}

function pressCard(
  module: FillModule,
  b: FillBoard,
  i: number,
  picked: number,
): Pressed {
  const p = playOf(b);
  if (p.work !== null) return pressTracing(b, i);
  const open = openStones(p, cardsOf(module, b)[i]);
  if (open?.length === 1) return { fill: [i, letterOf(open[0])] };
  if (open === null) return { why: `Card ${i + 1} already has a right stone` };
  if (p.guesses.length > 0)
    return { why: `Card ${i + 1} still has ${open.length} stones that can be right` };
  return pressPair(module, b, i, picked);
}

function pressed(module: FillModule, b: FillBoard, aim: Aim, picked: number): Pressed {
  if ("stone" in aim) return pressStone(module, b, aim.stone);
  if ("card" in aim) return pressCard(module, b, aim.card, picked);
  return mayKeep(playOf(b))
    ? { keep: [] }
    : { why: "More than one stone here follows from the last guess" };
}

export function cardsVerbs<D extends Tiled>(
  module: FillModule,
): TargetVerbs<FillBoard, FillUi, D, Point, Edit> {
  return {
    geometry: {
      noun: "stone or a card",
      pointerTarget(b, ds, p) {
        const x = targetAt(module, b, ds.tileSize, p);
        return x < 0 ? null : { x, y: 0 };
      },
      pointAt: (b, ds, { x }) => {
        const at = points(module, b, ds.tileSize)[x];
        if (at == null) throw new Error(`cards: nothing to press at ${x}`);
        return at;
      },
      cursorTarget: (b, { cursor }) =>
        points(module, b, 100)[cursor.x] == null ? null : { x: cursor.x, y: 0 },
      parkCursor({ cursor }, { x }) {
        cursor.x = x;
        cursor.y = 0;
      },
      moveCursor: (b, { cursor }, button) =>
        stepToNearest(points(module, b, 100), cursor, button),
    },
    primary: {
      does: "suppose a stone, fill in from a card, or combine two cards",
      apply(b, { x }, ui): Edit | UiUpdate {
        const slot = cardsUi.of(ui);
        const made = pressed(module, b, aimOf(b, x), slot.picked);
        slot.said = "why" in made ? made.why : "";
        if ("why" in made) return UI_UPDATE;
        slot.picked = "pick" in made ? made.pick : -1;
        return "pick" in made ? UI_UPDATE : made;
      },
    },
  };
}

/** The clicks that make `edit`: a card picked already is not pressed again,
 * and another is let go first. */
export function cardsGesture(
  module: FillModule,
  b: FillBoard,
  ui: FillUi,
  { tileSize }: Tiled,
  edit: Edit,
): PointerAction[] {
  const at = points(module, b, tileSize);
  const cardTarget = (i: number) => tracedAt(b) + 1 + i;
  const { picked } = cardsUi.of(ui);
  const targets = (): number[] => {
    if (edit.suppose !== undefined) return [2 * edit.suppose[0] + edit.suppose[1] - 1];
    if (edit.drop !== undefined) {
      const x = playOf(b).guesses.at(-1) as number;
      return [2 * x + playOf(b).held[x] - 1];
    }
    if (edit.keep !== undefined) return [tracedAt(b)];
    if (edit.fill !== undefined) return [cardTarget(edit.fill[0])];
    if (edit.trace !== undefined) return [cardTarget(edit.trace[0])];
    if (edit.combine === undefined) throw new Error("cards: no gesture for the move");
    const pair = edit.combine;
    if (picked < 0) return pair.map(cardTarget);
    if (!pair.includes(picked)) return [picked, ...pair].map(cardTarget);
    return pair.filter((i) => i !== picked).map(cardTarget);
  };
  return targets().map((x) => {
    const p = at[x];
    if (p == null) throw new Error(`cards: nothing to press at ${x}`);
    return click(p);
  });
}
