/** What a cell of the map shows stays inside it, on shapes written here and on
 * every cell of the map. */
import { describe, expect, it } from "vitest";
import { catalogMap } from "../generated/catalog-map.ts";
import { cardData } from "../puzzle/main/catalog.ts";
import { fitInside, widthOf } from "./cell-fit.ts";

const cell = (path: string) => ({ x: 50, y: 50, room: 100, path });
const words = (text: string) => ({
  pictures: [],
  texts: [{ text }],
  largest: 30,
  smallest: 10,
});

describe("what fits a cell", () => {
  it("is larger in a larger cell, and breaks a name where that is larger", () => {
    const small = fitInside(cell("M0 0L100 0L100 100L0 100Z"), words("Peg Solitaire"));
    const wide = fitInside(
      cell("M-50 0L150 0L150 100L-50 100Z"),
      words("Peg Solitaire"),
    );
    expect(small.texts[0].map((l) => l.text)).toEqual(["Peg", "Solitaire"]);
    expect(wide.size).toBeGreaterThan(small.size);
  });

  it("stands where a cell that narrows has room", () => {
    const { texts } = fitInside(cell("M50 0L150 100L-50 100Z"), words("Skyscrapers"));
    expect(texts[0][0].y).toBeGreaterThan(50);
  });

  it("gives up the picture's size before the words' smallest", () => {
    const { picture, size } = fitInside(cell("M0 0L100 0L100 70L0 70Z"), {
      pictures: [62, 40],
      texts: [{ text: "Net" }],
      largest: 20,
      smallest: 12,
    });
    expect([picture, size >= 12]).toEqual([40, true]);
  });

  it("is found in every cell of the map at a size that can be read", () => {
    const cards = catalogMap.countries.flatMap((c) => c.cards);
    expect(cards.length).toBeGreaterThan(50);
    const sizes = cards.map((at) => {
      const text = cardData(at.id)?.name ?? "";
      expect(widthOf(text)).toBeGreaterThan(0);
      const content = { pictures: [62, 56, 50], largest: 22, smallest: 18 };
      const play = { ...content, largest: 24, smallest: 20 };
      return {
        text,
        name: fitInside(at, { ...content, texts: [{ text }] }).size,
        play: fitInside(at, {
          ...play,
          texts: [
            { text: "Resume", lead: 0.9 },
            { text, by: 0.8 },
          ],
        }).size,
      };
    });
    expect(sizes.filter((s) => s.name < 18 || s.play < 20)).toEqual([]);
  });
});
