/**
 * The check a bound game's every hint step owes (`Game.hint.marks`): its words
 * and its marks say the same thing, measured on the frame `redraw` paints.
 * A refusal that marks its cause (`markedDeadEnd`) owes the same, through
 * `redraw`'s `deadEnd`.
 *
 * 1. The explanation is the words' text.
 * 2. Every element the words name is drawn: narrowing it out of the words
 *    changes the frame.
 * 3. Nothing is drawn that the words do not name: with every reference
 *    narrowed out, the frame is the one with no hint shown, save content
 *    previewing the step's move, which lies inside a ring the words do name
 *    (a row the hint suggests, shown where it is to be written). Its ring is
 *    the mark and the content is not, so the app's flash of a mark, which
 *    takes what a frame without it lacks, leaves the content as it is.
 * 4. Every role the words name is one the game's legend lists, so the help's
 *    list of marks covers it.
 *
 * 2 and 3 hold only for a renderer that paints its hint marks from the words
 * (`hint-words.ts`'s `stepMarks`), which is the point: they need no statement
 * of what a glyph looks like or where an element sits, only whether the paint
 * comes and goes with the reference. Each frame is rendered from a fresh draw
 * state, so no tile cache can hide a difference.
 *
 * Dev/test-only; the hint-quality walk runs it on every step it visits.
 */

import type { HintStep } from "../contract/game.ts";
import type { MarkedDeadEnd } from "../contract/hint-refusal.ts";
import type { Narration } from "../contract/hint-words.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import type { AnyGame } from "./enrollment.ts";
import { type DrawOp, RecordingDrawing } from "./recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "./render-scenario.ts";

/** Whether `left`, a frame whose words name nothing, is `bare`, one with no
 * hint, plus only content inside the rings `marked` draws. */
function onlyPreviews(
  bare: readonly DrawOp[],
  left: readonly DrawOp[],
  marked: readonly DrawOp[],
): boolean {
  const unmatched = new Map<string, number>();
  for (const op of bare) {
    const key = JSON.stringify(op);
    unmatched.set(key, (unmatched.get(key) ?? 0) + 1);
  }
  const added = left.filter((op) => {
    const key = JSON.stringify(op);
    const n = unmatched.get(key) ?? 0;
    if (n > 0) unmatched.set(key, n - 1);
    return n === 0;
  });
  if ([...unmatched.values()].some((n) => n > 0)) return false;
  const rings = marked.flatMap((op) => (op.op === "ring" ? [op] : []));
  return added.every((op) => {
    const box = previewBox(op);
    return (
      box !== null &&
      rings.some(
        (r) =>
          box.x0 >= r.x - r.thickness &&
          box.y0 >= r.y - r.thickness &&
          box.x1 <= r.x + r.w + r.thickness &&
          box.y1 <= r.y + r.h + r.thickness,
      )
    );
  });
}

/** Where a piece of content lies: a disc, a block or a glyph's anchor. Any
 * other op is no preview. */
function previewBox(
  op: DrawOp,
): { x0: number; y0: number; x1: number; y1: number } | null {
  switch (op.op) {
    case "circle":
      return { x0: op.cx - op.r, y0: op.cy - op.r, x1: op.cx + op.r, y1: op.cy + op.r };
    case "rect":
      return { x0: op.x, y0: op.y, x1: op.x + op.w, y1: op.y + op.h };
    case "text":
      return { x0: op.x, y0: op.y, x1: op.x, y1: op.y };
    default:
      return null;
  }
}

/** What is wrong with `step`, displayed over `state`, one line per defect;
 * empty when it is bound. */
export function bindingDefects(
  game: AnyGame,
  state: unknown,
  ui: unknown,
  step: HintStep<unknown>,
): string[] {
  if (!step.words) return ["the step has no words"];
  return defects(game, state, ui, step.words, step.explanation, (w) => ({
    hint: { ...step, words: w },
  }));
}

/** What is wrong with a marked refusal, displayed over `state`; empty when it
 * is bound. */
export function deadEndBindingDefects(
  game: AnyGame,
  state: unknown,
  ui: unknown,
  deadEnd: MarkedDeadEnd,
): string[] {
  return defects(game, state, ui, deadEnd.words, deadEnd.error, (w) => ({
    deadEnd: { ...deadEnd, words: w },
  }));
}

/** What `redraw` is given to show `words`. */
type Shown<W> = (words: W) => {
  hint?: HintStep<unknown>;
  deadEnd?: MarkedDeadEnd;
};

function defects<W extends Narration>(
  game: AnyGame,
  state: unknown,
  ui: unknown,
  words: W,
  explanation: string,
  shown: Shown<W>,
): string[] {
  const legend = game.hint.marks;
  if (!legend) return ["the game declares no hintMarks"];
  const out: string[] = [];
  if (words.text !== explanation)
    out.push(`explanation "${explanation}" is not its words "${words.text}"`);
  for (const r of words.refs)
    if (!(r.role in legend.roles))
      out.push(`names the ${r.role} role, which the legend does not list`);

  const palette = game.colors(DEFAULT_BACKGROUND);
  const tileSize = game.preferredTileSize;
  const frame = (w?: W): DrawOp[] => {
    const rec = new RecordingDrawing(palette);
    const ds = game.newDrawState(state, tileSize);
    const { hint, deadEnd } = w ? shown(w) : {};
    game.redraw(rec, ds, {
      prev: null,
      state,
      dir: 1,
      ui,
      animTime: 0,
      flash: NO_FLASH,
      hint,
      deadEnd,
    });
    return rec.ops;
  };

  const ops = frame(words);
  const full = JSON.stringify(ops);
  if (!onlyPreviews(frame(), frame(words.narrow(() => false)), ops))
    out.push(
      "draws a mark no word names (the frame without its references is not the unhinted one)",
    );
  const named = new Set<string>();
  for (const r of words.refs)
    for (const e of r.elements) {
      const key = r.kind.key(e);
      const id = `${r.role}|${r.kind.name}|${key}`;
      if (named.has(id)) continue;
      named.add(id);
      // An element drawn inside this one marks it too (`MarkKind.within`), so
      // it goes with it: a struck note marks its cell.
      const drop = new Set([id]);
      for (const q of words.refs)
        if (q.role === r.role)
          for (const f of q.elements) {
            const w = q.kind.within?.(f);
            if (w && w.kind === r.kind.name && w.key === key)
              drop.add(`${q.role}|${q.kind.name}|${q.kind.key(f)}`);
          }
      const without = words.narrow(
        (role, kind, k) => !drop.has(`${role}|${kind}|${k}`),
      );
      if (JSON.stringify(frame(without)) === full)
        out.push(`names ${id}, which is not drawn`);
    }
  return out;
}
