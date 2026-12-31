/**
 * What a placement rules out, from the description (`Game.rulesOut`): the
 * techniques the description's `rulesOut` names are run on the board after the
 * move, and the move brings the conclusions of the firings that read a square
 * it placed. The game writes no `bring` of its own, so the marks cannot drift
 * from the rule the hint and the solver run (docs/descriptions.md
 * § "What a placement rules out").
 *
 * A firing that reads no placed square is not the move's, though it concludes
 * the same squares: an older placement's, which the player has left open, is
 * not marked again. A square the move itself changed is never brought: the
 * player has just decided it. A technique that finds the marks inconsistent
 * brings nothing, since a firing on a broken board proves nothing a player
 * could read off.
 */

import type { RulesOut } from "../../contract/game.ts";
import { PLACE } from "../../solve/describe-runtime.ts";
import { stepBudget } from "../../solve/step-budget.ts";
import type { FillBoard } from "../board.ts";
import type { FillMove } from "../notes.ts";
import type { FiringHintSpec } from "./described-firing-hint.ts";
import { premiseOf } from "./described-hint.ts";

/** The compiled module's `RULES_OUT`. */
export interface DescribedRulesOut {
  readonly name: string;
  /** The value a placement gives a square, as the description reads it. */
  readonly placing: number;
  /** Technique ids, or `<id>.<arm>` for the firings of one of its arms. */
  readonly techniques: readonly string[];
}

/** The arm a firing's reason says held, or `null` where its technique has
 * none. */
const armOf = (reason: object): string | null =>
  (reason as { says?: { arm?: string } }).says?.arm ?? null;

/** The elements a move changed, and of those the ones it gave `placing`. */
function movedElements(
  placing: number,
  spec: Pick<FiringHintSpec, "size" | "valueAt">,
  before: FillBoard,
  after: FillBoard,
): { placed: Set<number>; changed: Set<number> } {
  const placed = new Set<number>();
  const changed = new Set<number>();
  for (let c = 0; c < spec.size(after); c++) {
    const was = spec.valueAt(before, c);
    const now = spec.valueAt(after, c);
    if (was === now) continue;
    changed.add(c);
    if (now === placing) placed.add(c);
  }
  return { placed, changed };
}

/** `Game.rulesOut` of a game whose description states `rulesOut`. */
export function describedRulesOut(
  rulesOut: DescribedRulesOut,
  spec: Pick<FiringHintSpec, "walk" | "elements" | "size" | "valueAt" | "move">,
): RulesOut<FillBoard, FillMove> {
  return {
    name: rulesOut.name,
    bring(before, after) {
      const { placed, changed } = movedElements(rulesOut.placing, spec, before, after);
      if (placed.size === 0) return null;
      const walked = spec.walk(after, Number.MAX_SAFE_INTEGER);
      if (walked === null) return null;
      const { marks, entries } = walked;
      marks.budget = stepBudget("fill rules out");
      const brought = new Map<number, number>();
      for (const named of rulesOut.techniques) {
        const [id, arm] = named.split(".");
        const entry = entries.find((e) => e.id === id);
        if (entry === undefined)
          throw new Error(`${rulesOut.name}: no technique ${id}`);
        const firings = entry.run.firings(marks);
        if (firings === "contradiction") return null;
        for (const firing of firings) {
          if (arm !== undefined && armOf(firing.reasons[0]) !== arm) continue;
          if (!premiseOf(marks, { ...firing, entry }).some((c) => placed.has(c)))
            continue;
          for (let i = 0; i < firing.facts.length; i += 3) {
            const cell = firing.facts[i + 1];
            if (firing.facts[i] === PLACE && !changed.has(cell))
              brought.set(cell, firing.facts[i + 2]);
          }
        }
      }
      if (brought.size === 0) return null;
      const { w } = after;
      const targets = [...brought]
        .sort(([a], [b]) => a - b)
        .map(([e, value]) => ({
          ...(spec.elements?.point(after, e) ?? { x: e % w, y: Math.floor(e / w) }),
          value,
        }));
      return spec.move(targets, after);
    },
  };
}
