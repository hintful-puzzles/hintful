/**
 * The input of a board of cards (`play.cards`): one press on what the player
 * aims at. A stone is tried, and the last try pressed again is taken back. A
 * clue is filled in from where one of its stones is left; while a clue is
 * worked out, pressed to combine it with that one; and else is the first or
 * second of two to combine. The clue worked out is pressed for its next step,
 * whatever that is, and to add it.
 *
 * A press that can do nothing says why in the band, and costs nothing.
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
  cardNumber,
  catchCard,
  combined,
  letterOf,
  mayKeep,
  newestTraced,
  openStones,
  type Stone,
  tracedBy,
  valueShown,
} from "./cards.ts";
import {
  barButtons,
  type CardsLayout,
  cardsLayout,
  middle,
  stoneIn,
  within,
} from "./geometry.ts";
import { letterName } from "./names.ts";
import { NO_TRIES, type Prompted, pressWord } from "./prompt.ts";
import {
  cardsOf,
  dealtCards,
  guessLimit,
  makingEdit,
  playOf,
  shownCards,
} from "./state.ts";
import { cardsUi } from "./ui.ts";

interface Tiled {
  readonly tileSize: number;
}

/** What a target's number aims at (`geometry.ts`). */
type Aim =
  | { readonly stone: Stone }
  | { readonly traced: true }
  | { readonly skip: true }
  | { readonly card: number };

const lettersOf = (b: FillBoard): number => b.values.length;
const tracedAt = (b: FillBoard): number => 2 * lettersOf(b);

/** The button that works a clue out whole, numbered after every card. */
const skipAt = (module: FillModule, b: FillBoard): number =>
  tracedAt(b) + 1 + cardsOf(module, b).length;

function aimOf(module: FillModule, b: FillBoard, x: number): Aim {
  const traced = tracedAt(b);
  if (x < traced) return { stone: x };
  if (x === skipAt(module, b)) return { skip: true };
  return x === traced ? { traced: true } : { card: x - traced - 1 };
}

/** Whether the band has a button to work the clue out whole. */
const maySkip = (b: FillBoard): boolean =>
  playOf(b).work !== null && !mayKeep(playOf(b));

export const layoutOf = (module: FillModule, b: FillBoard, ts: number): CardsLayout =>
  cardsLayout(lettersOf(b), shownCards(module, b), ts);

/** Where each target is pressed, `null` for one not on the board now. */
function points(module: FillModule, b: FillBoard, ts: number): (Point | null)[] {
  const on = layoutOf(module, b, ts);
  return [
    ...Array.from({ length: tracedAt(b) }, (_, s) => stoneIn(on, s)),
    playOf(b).work === null ? null : middle(barButtons(on.traced).next),
    ...cardsOf(module, b).map((_, i) => {
      const box = on.card(i);
      return box === null ? null : middle(box);
    }),
    maySkip(b) ? middle(barButtons(on.traced).skip) : null,
  ];
}

function targetAt(module: FillModule, b: FillBoard, ts: number, p: Point): number {
  const on = layoutOf(module, b, ts);
  for (let x = 0; x < lettersOf(b); x++) {
    const box = on.letter(x);
    // What the letter rests on, written beneath it, is its box's too.
    const tall = { ...box, h: Math.round(box.h * 1.4) };
    if (!within(tall, p)) continue;
    const off = p.x - (box.x + box.w / 2);
    // Between the two stones is neither, while there are two.
    if (playOf(b).held[x] === 0 && Math.abs(off) < box.w * 0.08) return -1;
    return 2 * x + (off >= 0 ? 1 : 0);
  }
  if (maySkip(b) && within(barButtons(on.traced).skip, p)) return skipAt(module, b);
  if (playOf(b).work !== null && within(on.traced, p)) return tracedAt(b);
  const card = shownCards(module, b).find((i) => {
    const box = on.card(i);
    return box !== null && within(box, p);
  });
  return card === undefined ? -1 : tracedAt(b) + 1 + card;
}

/** What card `i` is numbered on the board. */
const numberOf = (module: FillModule, b: FillBoard, i: number): number =>
  cardNumber(dealtCards(module, b), playOf(b), i);

/** What a press on `aim` makes: an edit, a card picked, or why neither. */
type Pressed = Edit | { readonly pick: number } | { readonly why: string };

function pressStone(module: FillModule, b: FillBoard, s: Stone): Pressed {
  const p = playOf(b);
  const x = letterOf(s);
  if (p.work !== null)
    return p.why[x] >= 0 && p.work.some((t) => letterOf(t) === x)
      ? { trace: [p.why[x], x] }
      : {
          why: mayKeep(p)
            ? `First press ${pressWord(dealtCards(module, b), p)}.`
            : "First follow up the contradiction: press Why? or Skip.",
        };
  if (p.held[x] !== 0) {
    const last = p.guesses.at(-1);
    if (x === last) return { drop: [] };
    return {
      why:
        p.level[x] === 0
          ? `${letterName(x)} is proved.`
          : p.guesses.includes(x)
            ? "Take back your latest try first."
            : `${letterName(x)} follows from clue ${numberOf(module, b, p.why[x])}. To undo it, take back your try.`,
    };
  }
  if (p.used >= guessLimit(module, b))
    return {
      why: p.guesses.length > 0 ? "No tries left. Take this one back first." : NO_TRIES,
    };
  return { suppose: [x, valueShown(s)] };
}

/** A press on card `i` while one is traced. */
function pressTracing(module: FillModule, b: FillBoard, i: number): Pressed {
  const p = playOf(b);
  if (mayKeep(p)) return { why: `First press ${pressWord(dealtCards(module, b), p)}.` };
  const stone = tracedBy(p, i);
  return stone === null
    ? {
        why: `Clue ${numberOf(module, b, i)} ruled out none of these. Press Why? to see which did.`,
      }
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
  const both = `Clues ${numberOf(module, b, picked)} and ${numberOf(module, b, i)}`;
  switch (made) {
    case "agree":
      return { why: `${both} disagree on no letter, so they make nothing new.` };
    case "many":
      return {
        why: `${both} disagree on more than one letter, so they make nothing new.`,
      };
    case "known":
      return { why: `${both} make nothing you don't have already.` };
    default:
      return makingEdit(dealtCards(module, b), p, [picked, i]);
  }
}

function pressCard(
  module: FillModule,
  b: FillBoard,
  i: number,
  picked: number,
): Pressed {
  const p = playOf(b);
  if (p.work !== null) return pressTracing(module, b, i);
  const open = openStones(p, cardsOf(module, b)[i]);
  if (open?.length === 0) {
    const caught = catchCard(dealtCards(module, b), p, i);
    return { catch: [i, newestTraced(caught)] };
  }
  if (open?.length === 1) return { fill: [i, letterOf(open[0])] };
  if (open === null) return { why: `Clue ${numberOf(module, b, i)} is already met.` };
  if (p.guesses.length > 0)
    return {
      why: `Clue ${numberOf(module, b, i)} still has ${open.length} that can hold.`,
    };
  return pressPair(module, b, i, picked);
}

/** A press on the clue being worked out: its next step, the newest letter's
 * first, so that it runs back toward the try. */
function pressBar(module: FillModule, b: FillBoard): Pressed {
  const p = playOf(b);
  if (mayKeep(p)) return makingEdit(dealtCards(module, b), p, null);
  const x = newestTraced(p);
  return { trace: [p.why[x], x] };
}

/** What the band's words are chosen by. */
export function promptedBy(module: FillModule, b: FillBoard, ui: FillUi): Prompted {
  const named = module.play?.cards;
  if (named === undefined) throw new Error("play: no board of cards");
  return {
    dealt: dealtCards(module, b),
    play: playOf(b),
    limit: guessLimit(module, b),
    ...cardsUi.of(ui),
    color: (v) => named.colors[v - 1],
  };
}

function pressed(module: FillModule, b: FillBoard, aim: Aim, picked: number): Pressed {
  if ("stone" in aim) return pressStone(module, b, aim.stone);
  if ("skip" in aim) return { skip: [] };
  if ("card" in aim) return pressCard(module, b, aim.card, picked);
  return pressBar(module, b);
}

export function cardsVerbs<D extends Tiled>(
  module: FillModule,
): TargetVerbs<FillBoard, FillUi, D, Point, Edit> {
  return {
    geometry: {
      noun: "stone or a clue",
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
      does: "try a color, fill in from a clue, or combine two clues",
      apply(b, { x }, ui): Edit | UiUpdate {
        const slot = cardsUi.of(ui);
        const made = pressed(module, b, aimOf(module, b, x), slot.picked);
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
    if (edit.catch !== undefined) return [cardTarget(edit.catch[0])];
    if (edit.trace !== undefined) return [cardTarget(edit.trace[0])];
    if (edit.combine === undefined) {
      if (edit.fill === undefined) throw new Error("cards: no gesture for the move");
      return [cardTarget(edit.fill[0])];
    }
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
