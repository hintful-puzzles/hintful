/*
 * The engine's verdict on a desc. What a game's own sentence may say is a rule
 * about source (`scripts/checks/source-rules/desc-sentences.ts`).
 */
import { describe, expect, it } from "vitest";
import {
  DESC_MALFORMED,
  DESC_NO_SINGLE_ANSWER,
  DESC_NOT_DEDUCIBLE,
  descValue,
  descVerdict,
  loadDesc,
  validateDesc,
} from "./desc-error.ts";
import { difficultyItem, tierNames } from "./difficulty.ts";

describe("the engine's verdict on a desc", () => {
  // A game whose parse accepts only "ok", and whose build has a bug on "bug".
  const game = {
    paramConfig: [],
    newState(_p: null, desc: string): string {
      const value = descValue<string>(
        desc === "ok" || desc === "bug"
          ? { ok: true, value: desc }
          : { ok: false, error: DESC_MALFORMED },
      );
      if (value === "bug") throw new TypeError("a bug in the build");
      return value;
    },
  };

  it("is the board newState builds, or the reason its parse refused", () => {
    expect(loadDesc(game, null, "ok")).toEqual({ ok: true, value: "ok" });
    expect(loadDesc(game, null, "nope")).toEqual({ ok: false, error: DESC_MALFORMED });
    expect(validateDesc(game, null, "ok")).toBeNull();
    expect(validateDesc(game, null, "nope")).toBe(DESC_MALFORMED);
  });

  it("lets anything but a refusal propagate, since it is a bug", () => {
    expect(() => loadDesc(game, null, "bug")).toThrow(TypeError);
  });
});

describe("a board the game's solver cannot solve", () => {
  interface P {
    tier: number;
  }
  // A desc names the lowest cap that solves its board, or "never".
  const tiered = (tiers: readonly string[]) => ({
    newState: (_p: P, desc: string) => desc,
    paramConfig: [difficultyItem<P>(tiers, "tier")],
    deal: {
      tiers: {
        solveAtCap: (_p: P, desc: string, cap: number) =>
          desc !== "never" && cap >= Number(desc)
            ? ("solved" as const)
            : ("unsolved" as const),
      },
    },
  });
  const verdict = (game: ReturnType<typeof tiered>, tier: number, desc: string) =>
    descVerdict(loadDesc(game, { tier }, desc));

  it("does not load where no cap of a tiered game solves it", () => {
    const game = tiered(tierNames(3));
    expect(verdict(game, 0, "0")).toBeNull();
    expect(verdict(game, 0, "never")).toBe(DESC_NOT_DEDUCIBLE);
    expect(verdict(game, 2, "never")).toBe(DESC_NOT_DEDUCIBLE);
  });

  it("loads where a cap above the stated tier solves it", () => {
    // A shared ID does not state its tier, so the board is asked, not the ID.
    expect(verdict(tiered(tierNames(3)), 0, "2")).toBeNull();
  });

  it("loads a board that needs trial and error where a tier allows it", () => {
    // Cap 2 is Unreasonable: the board is solved there, so it loads under any
    // tier's params.
    const game = tiered(tierNames(3, { search: true }));
    expect(verdict(game, 2, "2")).toBeNull();
    expect(verdict(game, 0, "2")).toBeNull();
  });

  it("does not load a board even that tier cannot solve, and words it apart", () => {
    // Trial and error is allowed there, so it is not what is wrong.
    const game = tiered(tierNames(3, { search: true }));
    expect(verdict(game, 2, "never")).toBe(DESC_NO_SINGLE_ANSWER);
    expect(verdict(game, 0, "never")).toBe(DESC_NO_SINGLE_ANSWER);
  });

  it("is asked of an untiered game through finishesByDeduction", () => {
    const untiered = (finishesByDeduction?: (s: string) => boolean) => ({
      paramConfig: [],
      newState: (_p: null, desc: string) => desc,
      ...(finishesByDeduction ? { deal: { finishesByDeduction } } : {}),
    });
    const finishes = (s: string) => s === "fine";
    expect(descVerdict(loadDesc(untiered(finishes), null, "fine"))).toBeNull();
    expect(descVerdict(loadDesc(untiered(finishes), null, "stuck"))).toBe(
      DESC_NOT_DEDUCIBLE,
    );
    // A game that makes no such promise (a sliding puzzle) loads any board.
    expect(descVerdict(loadDesc(untiered(), null, "stuck"))).toBeNull();
  });
});
