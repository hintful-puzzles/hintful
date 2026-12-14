/**
 * A clue's "done" mark, which drags in games whose input is not target-verb:
 * every game declaring `Game.doneClues` is held to what its `dragMarkVerbs`
 * declaration says by the same check as every `targetVerbs.sweep`
 * (`testing/sweep-probe.ts`): a drag between two like targets marks both, and
 * one Undo takes it back. A mark no `Game` member carries is held by the test
 * of the engine module that makes it.
 */

import { describe, expect, it } from "vitest";
import { REGISTERED_GAMES } from "../engine/testing/enrollment.ts";
import { expectDragRepeatsThePress } from "../engine/testing/sweep-probe.ts";

describe("a clue's done mark is what its drag does", () => {
  const declaring = () => REGISTERED_GAMES.filter(([, g]) => g.doneClues !== undefined);

  it("is not vacuous: games declare one", () => {
    expect(declaring().length).toBeGreaterThanOrEqual(2);
  });
  it.each(declaring())("%s", (id, g) => {
    const declared = g.doneClues;
    if (!declared) throw new Error(`${id} declares no doneClues`);
    expectDragRepeatsThePress(g, id, declared);
  });
});
