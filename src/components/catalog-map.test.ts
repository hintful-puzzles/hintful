// @vitest-environment happy-dom
/** The home screen's map: every puzzle a link, dimmed where the controls leave
 * it out or a pressed cell does. */
import { beforeEach, describe, expect, it } from "vitest";
import { catalogMap } from "../generated/catalog-map.ts";
import { cardIds, puzzlesInFamily } from "../puzzle/main/catalog.ts";
import { CatalogMapView } from "./catalog-map.ts";

let map: CatalogMapView;
const all = (selector: string): Element[] => [
  ...(map.shadowRoot?.querySelectorAll(selector) ?? []),
];
const lit = (): (string | null)[] =>
  all(".card:not(.dimmed)")
    .map((a) => a.getAttribute("data-puzzle"))
    .sort();

beforeEach(async () => {
  document.body.replaceChildren();
  map = new CatalogMapView();
  map.listed = cardIds;
  document.body.append(map);
  await map.updateComplete;
});

describe("the map of the puzzles", () => {
  it("links to every card", () => {
    expect(all("a.card[href]").length).toBe(cardIds.length);
    expect(lit()).toEqual([...cardIds].sort());
  });

  it("dims what the controls leave out, and keeps it in its place", async () => {
    map.listed = puzzlesInFamily("latin");
    await map.updateComplete;
    expect(lit()).toEqual([...puzzlesInFamily("latin")].sort());
    expect(all("a.card").length).toBe(cardIds.length);
  });

  it("lights the puzzles of a pressed cell, says them, and lets go again", async () => {
    const shared = catalogMap.countries.flatMap((c) => c.shared)[0];
    const cell = all(".shared").find(
      (g) => g.getAttribute("aria-label") === shared.label,
    );
    cell?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    await map.updateComplete;
    expect(lit()).toEqual([...shared.users].sort());
    expect(map.shadowRoot?.querySelector("[part=caption]")?.textContent).toContain(
      `${shared.label}: `,
    );
    cell?.dispatchEvent(new MouseEvent("click"));
    await map.updateComplete;
    expect(lit().length).toBe(cardIds.length);
  });

  it("asks for a family where its country's title is pressed", () => {
    const asked: string[] = [];
    map.addEventListener("family-press", (e) => asked.push(e.detail));
    all(".title")[0].dispatchEvent(new MouseEvent("click"));
    expect(asked).toEqual([catalogMap.countries[0].family]);
  });
});
