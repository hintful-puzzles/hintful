// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "./first-open-card.ts";

afterEach(() => {
  document.body.replaceChildren();
});

async function openCard() {
  const card = document.createElement("first-open-card");
  document.body.append(card);
  await card.show("mines", "Mines", document.createDocumentFragment());
  const buttons = [...(card.shadowRoot?.querySelectorAll("wa-button") ?? [])];
  const button = (label: string) => {
    const found = buttons.find((b) => b.textContent?.trim() === label);
    if (!found) throw new Error(`the card has no ${label} button`);
    return found;
  };
  const dialog = card.shadowRoot?.querySelector("wa-dialog");
  if (!dialog) throw new Error("the card has no dialog");
  return { card, buttons, button, dialog };
}

describe("the first-open card", () => {
  it("offers the full rules, a solved example and Play, with Play focused", async () => {
    const { buttons } = await openCard();
    expect(buttons.map((b) => b.textContent?.trim())).toEqual([
      "Full rules and controls",
      "Examine a solved example",
      "Play",
    ]);
    expect(buttons.map((b) => b.hasAttribute("autofocus"))).toEqual([
      false,
      false,
      true,
    ]);
  });

  it("asks for the example, and stays open for what shows it to close", async () => {
    const { card, button, dialog } = await openCard();
    const asked = vi.fn();
    card.addEventListener("examine-example", asked);
    button("Examine a solved example").click();
    expect(asked).toHaveBeenCalledOnce();
    expect(dialog.open).toBe(true);
  });
});
