import { provide } from "@lit/context";
import { css, html, LitElement } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { puzzleContext } from "../main/contexts.ts";
import type { Puzzle } from "../main/puzzle.ts";

/** Gives the puzzle to the components under it. */
@customElement("puzzle-context")
export class PuzzleContext extends LitElement {
  @provide({ context: puzzleContext })
  @state()
  private _puzzle?: Puzzle;

  @property({ attribute: false })
  get puzzle(): Puzzle | null {
    return this._puzzle ?? null;
  }

  set puzzle(puzzle: Puzzle | null) {
    this._puzzle = puzzle ?? undefined;
  }

  protected override render() {
    return html`<slot></slot>`;
  }

  static override styles = css`
    :host {
      display: contents;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "puzzle-context": PuzzleContext;
  }
}
