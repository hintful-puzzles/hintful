import type WaDialog from "@awesome.me/webawesome/dist/components/dialog/dialog.js";
import { provide } from "@lit/context";
import { SignalWatcher } from "@lit-labs/signals";
import { css, html, LitElement, nothing } from "lit";
import { query } from "lit/decorators/query.js";
import { customElement, property, state } from "lit/decorators.js";
import { currentColorScheme } from "../color-scheme.ts";
import { puzzleContext } from "../puzzle/contexts.ts";
import { dealFirstPreset } from "../puzzle/deal-actions.ts";
import { type WindowShape, windowShape } from "../puzzle/layout.ts";
import { Puzzle } from "../puzzle/puzzle.ts";
import { settings } from "../store/settings.ts";
import { cssWATweaks } from "../utils/css.ts";
import { windowSize } from "../utils/window-size.ts";

// Components
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/dialog/dialog.js";
import "@awesome.me/webawesome/dist/components/skeleton/skeleton.js";
import "../puzzle/components/view.ts";

/** Deal a board at `params` and play it to its end. A type whose boards are
 * not found, or not finished, gives way to the first preset. */
export async function dealSolved(puzzle: Puzzle, params: string | null) {
  if (
    params !== null &&
    (await puzzle.setParams(params)) === null &&
    (await puzzle.newGame({ canStop: false })) === "dealt" &&
    (await puzzle.playOut()) === null
  ) {
    return;
  }
  await dealFirstPreset(puzzle);
  const refusal = await puzzle.playOut();
  if (refusal !== null) {
    throw new Error(`${puzzle.puzzleId}'s example was not solved: ${refusal}`);
  }
}

/**
 * A solved example of a game, over the whole window. Only read, so it
 * light-dismisses, though it leaves nothing beside it to click.
 *
 * The example is a `Puzzle` of its own, handed straight to the board's view
 * with no `<puzzle-context>` between them: that element's events are what the
 * puzzle screen saves and remembers a board by, and none is dispatched here.
 * So nothing about the example can count as the player's.
 */
@customElement("example-view")
export class ExampleView extends SignalWatcher(LitElement) {
  @provide({ context: puzzleContext })
  @state()
  private puzzle?: Puzzle;

  /** Whether the example is solved, and the view at rest for its board to be
   * measured in: the dialog opens at a smaller scale. */
  @state()
  private ready = false;

  /** Each callout's words, `null` for one the example has no instance of. */
  @state()
  private callouts: readonly (string | null)[] = [];

  /** The callout marked on the board. */
  @state()
  private picked: number | null = null;

  @state()
  private name = "";

  /** The window's shape, for the styles that follow it. */
  @property({ type: String, reflect: true })
  shape: WindowShape = "wide";

  @query("wa-dialog")
  private dialog?: WaDialog;

  /** Counts the examples opened and closed, so that one still being dealt
   * knows whether it is still wanted. */
  private turn = 0;

  /** Open over the page, and deal the example. Resolves once it covers the
   * page, whether or not the example is there yet. */
  async show(puzzleId: string, name: string, params: string | null): Promise<void> {
    const turn = ++this.turn;
    this.name = name;
    await this.updateComplete;
    const { dialog } = this;
    if (!dialog) throw new Error("example-view has no dialog");
    const covered = new Promise<void>((resolve) => {
      dialog.addEventListener("wa-after-show", () => resolve(), { once: true });
    });
    dialog.open = true;
    void this.deal(turn, puzzleId, params, covered);
    await covered;
  }

  private async deal(
    turn: number,
    puzzleId: string,
    params: string | null,
    covered: Promise<void>,
  ): Promise<void> {
    const puzzle = await Puzzle.create(puzzleId, { dealsAhead: false });
    // Closed meanwhile: `discard` had no puzzle to end.
    if (turn !== this.turn) return puzzle.delete();
    this.puzzle = puzzle;
    const preferences = await settings.getPuzzlePreferences(puzzleId);
    if (turn !== this.turn) return;
    await puzzle.setPreferences(preferences);
    try {
      await dealSolved(puzzle, params);
    } catch (error) {
      // Closed part-way: its puzzle has ended, and answers nothing more.
      if (turn !== this.turn) return;
      throw error;
    }
    const callouts = await puzzle.callouts();
    await covered;
    if (turn !== this.turn) return;
    this.callouts = callouts;
    this.ready = true;
    // The first is picked, so the player sees what picking one does.
    const first = callouts.findIndex((words) => words !== null);
    if (first >= 0) await this.pick(first);
  }

  /** Mark the callout at `index` in place of the last one, or clear it where
   * it is the one picked. */
  private async pick(index: number): Promise<void> {
    this.picked = this.picked === index ? null : index;
    await this.puzzle?.showCallout(this.picked);
  }

  private close = () => {
    if (this.dialog) this.dialog.open = false;
  };

  private handleAfterHide = (event: Event) => {
    if (event.target !== this.dialog) return;
    this.discard();
    this.dispatchEvent(new Event("example-closed"));
  };

  private discard() {
    this.turn++;
    const { puzzle } = this;
    this.puzzle = undefined;
    this.ready = false;
    this.callouts = [];
    this.picked = null;
    void puzzle?.delete();
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.discard();
  }

  protected override willUpdate() {
    const { width, height, rem } = windowSize.get();
    this.shape = windowShape(width, height, rem);
  }

  protected override render() {
    return html`
      <wa-dialog light-dismiss @wa-after-hide=${this.handleAfterHide}>
        <div slot="label">${this.name}: a solved example</div>
        <div class="layout">
          <div class="board">
            ${this.ready ? this.renderBoard() : this.renderWait()}
          </div>
          <div class="beside">
            ${this.ready ? this.renderCallouts() : nothing}
            <wa-button variant="brand" autofocus @click=${this.close}>Play</wa-button>
          </div>
        </div>
      </wa-dialog>
    `;
  }

  private renderBoard() {
    return html`
      <puzzle-view
          role="figure"
          aria-label="a solved example of ${this.name}"
          max-scale=${settings.maxScale}
      ></puzzle-view>
    `;
  }

  private renderCallouts() {
    if (this.callouts.every((words) => words === null)) return nothing;
    return html`
      <ul class="callouts">
        ${this.callouts.map((words, i) =>
          words === null
            ? nothing
            : html`<li><button
                  type="button"
                  class="callout"
                  aria-pressed=${this.picked === i ? "true" : "false"}
                  @click=${() => this.pick(i)}
              >${this.picked === i ? this.renderPicked(words) : words}</button></li>`,
        )}
      </ul>
    `;
  }

  /** The picked callout's words, each reference in its marks' color. The
   * last one's are said until the engine says these. */
  private renderPicked(words: string) {
    const scheme = currentColorScheme.get();
    const spans = this.puzzle?.activeHintSpansIn(scheme) ?? [];
    if (spans.map((s) => s.text).join("") !== words) return words;
    const colors = this.puzzle?.hintReferenceColorsIn(scheme) ?? [];
    return spans.map(({ text, ref }) => {
      const color = ref === null ? null : colors[ref];
      return color
        ? html`<span class="named" style="--ref-color: ${color}">${text}</span>`
        : text;
    });
  }

  private renderWait() {
    const message = this.puzzle?.dealMessage;
    return html`
      <wa-skeleton effect="sheen"></wa-skeleton>
      ${
        message
          ? html`<p class="wait">
              <span role="status">${message}</span> ${this.puzzle?.dealWait}
            </p>`
          : nothing
      }
    `;
  }

  static override styles = [
    cssWATweaks,
    css`
      :host {
        display: contents;
      }

      wa-dialog {
        --width: 100vw;
        --spacing: var(--wa-space-m);
      }
      wa-dialog::part(dialog) {
        /* The window's measured height; see utils/app-height.ts. */
        height: var(--app-height, 100dvh);
        max-width: none;
        max-height: none;
        margin: 0;
        border-radius: 0;
      }
      wa-dialog::part(body) {
        flex: 1 1 auto;
        min-height: 0;
        overflow: hidden;
      }

      .layout {
        height: 100%;
        display: grid;
        gap: var(--wa-space-m);
        grid-template: minmax(0, 1fr) auto / minmax(0, 1fr);
      }
      :host(:not([shape="tall"])) .layout {
        grid-template: minmax(0, 1fr) / minmax(0, 1fr) auto;
      }

      .board {
        position: relative;
        display: flex;
        min-width: 0;
        min-height: 0;
      }
      puzzle-view {
        flex: 1 1 auto;
        min-width: 0;
        min-height: 0;
        --spacing: var(--wa-space-xs);
        --background-color: var(--wa-color-surface-default);
        --border-radius: var(--app-radius-container);
      }
      wa-skeleton {
        --border-radius: var(--app-radius-container);
        margin: auto;
        height: 100%;
        max-width: 100%;
        aspect-ratio: 1;
      }
      wa-skeleton::part(indicator) {
        min-height: 100%;
      }
      .wait {
        position: absolute;
        inset: 0;
        margin: auto;
        height: fit-content;
        text-align: center;
      }

      .beside {
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        gap: var(--wa-space-m);
        min-height: 0;
      }
      /* They scroll in their own area, so the board and Play stay in view. */
      .callouts {
        margin: 0;
        padding: 0;
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: var(--wa-space-xs);
        min-height: 0;
        overflow-y: auto;
      }
      :host([shape="tall"]) .callouts {
        max-height: 30vh;
      }
      :host(:not([shape="tall"])) .callouts {
        flex: 1 1 auto;
        width: 18rem;
        max-width: 35vw;
      }
      .callout {
        box-sizing: border-box;
        width: 100%;
        min-height: 2.75rem;
        padding: var(--wa-space-xs) var(--wa-space-s);
        border: 1px solid var(--wa-color-surface-border);
        border-radius: var(--app-radius-container);
        background-color: var(--wa-color-surface-default);
        color: var(--wa-color-text-normal);
        font: inherit;
        text-align: start;
        cursor: pointer;
      }
      .callout[aria-pressed="true"] {
        border-color: var(--wa-color-brand-border-loud);
        background-color: var(--wa-color-brand-fill-quiet);
      }
      .callout:focus-visible {
        outline: var(--wa-focus-ring);
        outline-offset: calc(-1 * var(--wa-focus-ring-width));
      }
      .named {
        padding: 0 0.2em;
        border-radius: 0.3em;
        background-color: color-mix(in srgb, var(--ref-color) 18%, transparent);
        box-shadow: inset 0 0 0 1.5px var(--ref-color);
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "example-view": ExampleView;
  }
}
