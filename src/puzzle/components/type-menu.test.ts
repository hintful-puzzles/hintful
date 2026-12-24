// @vitest-environment happy-dom
/**
 * **"Custom type…" opens its dialog wherever the Type menu is drawn.**
 *
 * The menu appends the dialog inside the nearest `<puzzle-context>`, so the
 * dialog and its form are provided the same puzzle as the menu. A component
 * may draw the menu inside its own shadow root, which `Element.closest` does
 * not leave, and while the lookup used it Custom type… threw there instead of
 * opening.
 * So the menu is mounted both ways, under a real `<puzzle-context>` provider,
 * and the real dialog is opened from each.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { settings } from "../../store/settings.ts";
import { cardOf, puzzleIds, rulesetOf } from "../main/catalog.ts";
import * as otherRulesets from "../main/other-rulesets.ts";
import { Puzzle } from "../main/puzzle.ts";
import { PuzzleContext } from "./context.ts";
import "./type-menu.ts";

type PuzzleTypeMenu = HTMLElementTagNameMap["puzzle-type-menu"];

// `wa-icon` fetches its SVG from Web Awesome's default library, and happy-dom
// aborts the request at teardown with a stack trace per icon.
vi.stubGlobal(
  "fetch",
  vi.fn(
    async () =>
      new Response('<svg xmlns="http://www.w3.org/2000/svg"></svg>', {
        headers: { "Content-Type": "image/svg+xml" },
      }),
  ),
);

/** A puzzle with just enough surface for the menu, the dialog and its form. */
function fakePuzzle() {
  return {
    puzzleId: "lightup",
    displayName: "Light Up",
    currentParams: "7x7",
    getPresets: async () => [],
    getParamsDescription: async () => "7x7",
    getCustomParamsConfig: async () => ({
      items: { w: { type: "string", name: "Width" } },
    }),
    getCustomParams: async () => ({ w: "7" }),
    delete: async () => {},
  };
}

let mounted: { context: PuzzleContext; menu: PuzzleTypeMenu }[] = [];

afterEach(() => {
  for (const { context, menu } of mounted) {
    // The menu removes its dialog from the context as it disconnects. A browser
    // runs that reaction after the removal that caused it; happy-dom runs it
    // during, and fails walking a child list that just changed.
    menu.remove();
    context.remove();
  }
  mounted = [];
  vi.restoreAllMocks();
});

/** A `<puzzle-context>` providing the fake puzzle, with a Type menu in it —
 * directly, or behind a shadow root. */
async function mountMenu(placement: "light DOM" | "shadow root") {
  const context = new PuzzleContext();
  context.puzzle = fakePuzzle() as never;
  const menu = document.createElement("puzzle-type-menu");
  if (placement === "shadow root") {
    const host = document.createElement("div");
    host.attachShadow({ mode: "open" }).append(menu);
    context.append(host);
  } else {
    context.append(menu);
  }
  document.body.append(context);
  mounted.push({ context, menu });
  await menu.updateComplete;
  return { context, menu };
}

describe("the Type menu drawn as chips", () => {
  it("puts a label with a comma in one chip, as the one control it is", async () => {
    const { menu } = await mountMenu("light DOM");
    const puzzle = (menu as unknown as { puzzle: ReturnType<typeof fakePuzzle> })
      .puzzle;
    puzzle.getParamsDescription = async () => "9x9, 10 mines";
    puzzle.currentParams = "9x9n10";
    menu.presentation = "chips";
    menu.requestUpdate();
    await vi.waitFor(() => {
      const chips = [...(menu.shadowRoot?.querySelectorAll('[part="chip"]') ?? [])];
      expect(chips.map((c) => c.textContent)).toEqual(["9x9, 10 mines"]);
    });
  });
});

describe("the Type menu's Custom type… dialog", () => {
  for (const placement of ["light DOM", "shadow root"] as const) {
    it(`opens from a menu in the ${placement}`, async () => {
      const { context, menu } = await mountMenu(placement);
      await menu.launchCustomDialog();
      const dialog = context.querySelector("puzzle-custom-params-dialog");
      expect(dialog, "appended inside the puzzle-context").not.toBeNull();
      expect(dialog?.open).toBe(true);
    });
  }

  it("is titled with the game's display name, not its id", async () => {
    const { context, menu } = await mountMenu("shadow root");
    await menu.launchCustomDialog();
    const dialog = context.querySelector("puzzle-custom-params-dialog");
    await dialog?.updateComplete;
    const label = dialog?.shadowRoot?.querySelector("wa-dialog")?.getAttribute("label");
    expect(label).toBe("Custom Light Up");
  });
});

describe("a puzzle with other games listed as its rulesets", () => {
  const listed = puzzleIds.find((id) => cardOf(id) !== id) ?? "";
  const card = cardOf(listed);

  /** The menu on the card's own page, the other game answering as `other`. */
  async function mountGroup() {
    const page = {
      ...fakePuzzle(),
      puzzleId: card,
      hasBoard: true,
      params: "20",
      getPresets: async () => [{ title: "20 pieces", params: "20" }],
      getParams: async () => "20",
      setCustomParams: vi.fn(async (_: object) => null),
    };
    const other = {
      ...page,
      puzzleId: listed,
      getPresets: async () => [
        { title: "8 ropes", params: "8" },
        { title: "More", params: "", submenu: [] },
      ],
      getCustomParamsConfig: async () => ({
        items: { n: { type: "string", name: "Ropes" } },
      }),
      getCustomParams: async () => ({ n: "8" }),
      getParams: async () => "8",
      setParams: async () => null,
      setCustomParams: vi.fn(async (_: object) => null),
    };
    await settings.loaded;
    vi.spyOn(Puzzle, "create").mockResolvedValue(other as unknown as Puzzle);
    const play = vi.spyOn(otherRulesets, "playRuleset").mockReturnValue(undefined);
    const context = new PuzzleContext();
    context.puzzle = page as never;
    const menu = document.createElement("puzzle-type-menu");
    context.append(menu);
    document.body.append(context);
    mounted.push({ context, menu });
    return { context, menu, page, other, play };
  }

  const itemsOf = (menu: PuzzleTypeMenu) => [
    ...(menu.shadowRoot?.querySelectorAll("wa-dropdown-item") ?? []),
  ];

  it("offers every ruleset's types under its name, and goes to the one chosen", async () => {
    const { menu, play } = await mountGroup();
    await vi.waitFor(() => {
      const heads = [...(menu.shadowRoot?.querySelectorAll("h3") ?? [])];
      expect(heads.map((h) => h.textContent)).toEqual(
        // A section of a game's own is told from the rulesets.
        [card, listed, listed].map((id, i) => {
          const name = rulesetOf(id)?.name;
          return i < 2 ? name : `${name}: More`;
        }),
      );
    });
    const items = itemsOf(menu);
    expect(items.map((i) => i.getAttribute("value"))).toEqual(["20", "8", "#custom"]);
    const item = { value: "8", dataset: { puzzle: listed } };
    expect(items[1].getAttribute("data-puzzle")).toBe(listed);
    expect(items[0].hasAttribute("data-puzzle")).toBe(false);
    menu.shadowRoot
      ?.querySelector("wa-dropdown")
      ?.dispatchEvent(new CustomEvent("wa-select", { detail: { item } }));
    expect(play).toHaveBeenCalledWith(listed, "8");
  });

  it("has every ruleset as the Custom dialog's Game mode, each with its fields", async () => {
    const { context, menu, page, other, play } = await mountGroup();
    await menu.launchCustomDialog();
    const dialog = context.querySelector("puzzle-custom-params-dialog");
    const form = () =>
      dialog?.shadowRoot?.querySelector("puzzle-custom-params-form")?.shadowRoot;
    const names = () =>
      new Set(
        [...(form()?.querySelectorAll("[name]") ?? [])].map((e) =>
          e.getAttribute("name"),
        ),
      );
    await vi.waitFor(() => expect(names()).toEqual(new Set(["ruleset", "w"])));

    const mode = form()?.querySelector<HTMLInputElement>('wa-select[name="ruleset"]');
    if (!mode) throw new Error("no Game mode");
    mode.value = "1";
    mode.dispatchEvent(new CustomEvent("change"));
    await vi.waitFor(() => expect(names()).toEqual(new Set(["ruleset", "n"])));

    dialog?.shadowRoot
      ?.querySelector<HTMLElement>('wa-button[variant="brand"]')
      ?.click();
    await vi.waitFor(() => expect(play).toHaveBeenCalledWith(listed, "8"));
    // The other engine has no such field, and the page's is not asked.
    expect(other.setCustomParams).toHaveBeenCalledWith({});
    expect(page.setCustomParams).not.toHaveBeenCalled();
  });
});
