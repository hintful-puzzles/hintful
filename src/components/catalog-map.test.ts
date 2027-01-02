// @vitest-environment happy-dom
/** The home screen's map: every puzzle a link, dimmed where the controls leave
 * it out or what is pressed does. */
import { beforeEach, describe, expect, it } from "vitest";
import { catalogMap } from "../generated/catalog-map.ts";
import {
  cardData,
  cardIds,
  familyLabel,
  puzzlesInFamily,
} from "../puzzle/main/catalog.ts";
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
  window.history.replaceState(null, "");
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

  it("says only its caption where nothing is pressed", () => {
    const caption = all("[part=caption]")[0].textContent;
    expect(all("[part~=bar]")[0].textContent?.trim()).toBe(caption?.trim());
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
      `${shared.label}:`,
    );
    cell?.dispatchEvent(new MouseEvent("click"));
    await map.updateComplete;
    expect(lit().length).toBe(cardIds.length);
  });

  it("shows what a pressed puzzle shares, and opens it pressed again", async () => {
    const [shared] = catalogMap.countries.flatMap((c) => c.shared);
    const [puzzleId] = shared.users;
    const has = catalogMap.countries
      .flatMap((c) => c.shared)
      .filter((s) => s.users.includes(puzzleId))
      .map((s) => s.label);
    const card = all(`a[data-puzzle=${puzzleId}]`)[0];
    const click = () => new MouseEvent("click", { cancelable: true, bubbles: true });
    expect(card.dispatchEvent(click())).toBe(false);
    await map.updateComplete;
    expect(lit()).toEqual([puzzleId]);
    const pale = all(".shared:not(.dimmed)").map((g) => g.getAttribute("aria-label"));
    expect(pale.sort()).toEqual([...has].sort());
    expect(all("[part=open]")[0].getAttribute("href")).toBe(card.getAttribute("href"));
    let prevented = true;
    window.addEventListener(
      "click",
      (e) => {
        prevented = e.defaultPrevented;
        e.preventDefault();
      },
      { once: true },
    );
    card.dispatchEvent(
      new MouseEvent("click", { cancelable: true, bubbles: true, composed: true }),
    );
    expect(prevented).toBe(false);
  });

  it("turns a pressed puzzle into its Play button", async () => {
    const [puzzleId] = cardIds;
    const name = cardData(puzzleId)?.name ?? "";
    expect(all(".play")).toEqual([]);
    all(`a[data-puzzle=${puzzleId}]`)[0].dispatchEvent(
      new MouseEvent("click", { cancelable: true }),
    );
    await map.updateComplete;
    expect(all(".play .word").map((t) => t.textContent?.trim())).toEqual(["Play"]);
    expect(all(".play image").length).toBe(1);
    expect(all("a[aria-current]").map((a) => a.getAttribute("aria-label"))).toEqual([
      `Play ${name}`,
    ]);
    expect(all("[part=open]")[0].textContent).toBe(`Play ${name}`);
  });

  it.each([
    ["Show all", () => all("[part=let-go]")[0], () => new MouseEvent("click")],
    [
      "Escape",
      () => all("a[aria-current]")[0],
      () => new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    ],
    [
      "a press on a country's name",
      () => all(".title path")[0],
      () => new MouseEvent("click", { bubbles: true }),
    ],
  ])("lets go by %s", async (_, on, event) => {
    all(`a[data-puzzle=${cardIds[0]}]`)[0].dispatchEvent(
      new MouseEvent("click", { cancelable: true }),
    );
    await map.updateComplete;
    expect(lit().length).toBe(1);
    on().dispatchEvent(event());
    await map.updateComplete;
    expect(lit().length).toBe(cardIds.length);
    expect(window.history.state).toEqual({});
  });

  it("goes from a puzzle to what it shares and on to another", async () => {
    const [shared] = catalogMap.countries.flatMap((c) => c.shared);
    const step = async (name: string) => {
      const button = all("[part=step]").find((b) => b.textContent?.trim() === name);
      button?.dispatchEvent(new MouseEvent("click"));
      await map.updateComplete;
    };
    all(`a[data-puzzle=${shared.users[0]}]`)[0].dispatchEvent(
      new MouseEvent("click", { cancelable: true }),
    );
    await map.updateComplete;
    await step(shared.label);
    expect(lit()).toEqual([...shared.users].sort());
    const other = shared.users[1];
    await step(cardData(other)?.name ?? "");
    expect(lit()).toEqual([other]);
    expect(window.history.state).toEqual({ mapPressed: other });
  });

  it("names each country, and none of the names is a button", () => {
    expect(all(".title").length).toBe(catalogMap.countries.length);
    expect(all(".title[role=button]")).toEqual([]);
  });
});

describe("the map where it is too narrow to be read whole", () => {
  const narrow = async () => {
    (map as unknown as { narrow: boolean }).narrow = true;
    await map.updateComplete;
  };
  const back = async () => {
    window.history.replaceState(null, "");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await map.updateComplete;
  };

  it("opens as the countries alone", async () => {
    await narrow();
    expect(all(".whole").map((g) => g.getAttribute("aria-label"))).toEqual(
      catalogMap.countries.map((c) => familyLabel(c.family)),
    );
    expect(all("a.card")).toEqual([]);
  });

  it("shows the puzzles where one is pressed, and the whole again on Back", async () => {
    await narrow();
    all(".whole")[1].dispatchEvent(new MouseEvent("click"));
    await map.updateComplete;
    expect(all("a.card").length).toBe(cardIds.length);
    expect(all("[part=back]").length).toBe(1);
    expect(window.history.state).toEqual({
      mapCountry: catalogMap.countries[1].family,
    });
    await back();
    expect(all(".whole").length).toBe(catalogMap.countries.length);
  });

  it("says how many puzzles a search leaves in each country", async () => {
    await narrow();
    const [{ family, cards }] = catalogMap.countries;
    map.listed = [cards[0].id];
    await map.updateComplete;
    expect(all(".whole:not(.dimmed)").map((g) => g.getAttribute("aria-label"))).toEqual(
      [`${familyLabel(family)}, 1`],
    );
  });
});
