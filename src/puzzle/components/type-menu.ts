import type WaButton from "@awesome.me/webawesome/dist/components/button/button.js";
import type WaDropdownItem from "@awesome.me/webawesome/dist/components/dropdown-item/dropdown-item.js";
import { consume } from "@lit/context";
import { SignalWatcher } from "@lit-labs/signals";
import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { mountDialog } from "../../dialogs/mount-dialog.ts";
import type { PresetMenuEntry } from "../../engine/contract/types.ts";
import { cssWATweaks } from "../../utils/css.ts";
import { closest } from "../../utils/dom.ts";
import { groupOf, rulesetOf } from "../main/catalog.ts";
import { puzzleContext } from "../main/contexts.ts";
import { dealNewGame } from "../main/deal-actions.ts";
import { playRuleset, presetsOf } from "../main/other-rulesets.ts";
import type { Puzzle } from "../main/puzzle.ts";
import type { PuzzleCustomParamsDialog } from "./config.ts";

// Register components
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/divider/divider.js";
import "@awesome.me/webawesome/dist/components/dropdown/dropdown.js";
import "@awesome.me/webawesome/dist/components/dropdown-item/dropdown-item.js";
import "@awesome.me/webawesome/dist/components/icon/icon.js";
import "./config.ts";

@customElement("puzzle-type-menu")
export class PuzzleTypeMenu extends SignalWatcher(LitElement) {
  @consume({ context: puzzleContext, subscribe: true })
  @state()
  private puzzle?: Puzzle;

  /**
   * The label for the menu
   */
  @property({ type: String })
  label = "Type";

  @property({ type: String })
  appearance?: WaButton["appearance"];

  @property({ type: String })
  variant?: WaButton["variant"];

  @property({ type: Boolean, attribute: "without-icon" })
  withoutIcon = false;

  @property({ type: Boolean, attribute: "without-label" })
  withoutLabel = false;

  @property({ type: String })
  placement: HTMLElementTagNameMap["wa-dropdown"]["placement"] = "bottom";

  /**
   * How the trigger draws.
   *
   * `button` is the Web Awesome button with a caret, used where this menu is
   * one control among several. `chips` draws the current parameter
   * description as one small monospaced chip — `7×7 Easy` — which is
   * what the puzzle screen's readout row wants: the type is a *fact about the
   * board in front of you*, and hiding it behind a caret while the board is
   * governed by it is the wrong way round.
   *
   * Both draw the same `currentGameTypeLabel`, computed once in `willUpdate`,
   * so the chips cannot say something the menu disagrees with.
   */
  @property({ type: String })
  presentation: "button" | "chips" = "button";

  // Game presets, with submenus flattened
  @state()
  private presets: PresetMenuEntry[] = [];

  /** The presets of the games whose rulesets are offered beside this one's,
   * by id, once each has answered. */
  @state()
  private others: ReadonlyMap<string, PresetMenuEntry[]> = new Map();

  private othersAskedFor: string | null = null;

  // Params for the current game
  @state()
  private currentParams: string | null = null;

  // Description of currentParams
  @state()
  private currentGameTypeLabel = "";

  @property({ type: Boolean })
  open = false;

  private customDialog?: PuzzleCustomParamsDialog;

  override disconnectedCallback() {
    super.disconnectedCallback();
    if (this.customDialog) {
      this.customDialog.remove();
      this.customDialog = undefined;
    }
  }

  override willUpdate(changedProperties: Map<string, unknown>) {
    if (changedProperties.has("puzzle")) {
      void this.loadPresets();
    }
    const { puzzle } = this;
    // After the first board, which the player is waiting for.
    if (puzzle?.hasBoard && this.othersAskedFor !== puzzle.puzzleId) {
      this.othersAskedFor = puzzle.puzzleId;
      void this.loadOthers(puzzle.puzzleId);
    }
    const currentParams = this.puzzle?.currentParams ?? null;
    if (currentParams !== this.currentParams) {
      this.currentParams = currentParams;
      void this.describeType(currentParams);
    }
  }

  private async describeType(params: string | null): Promise<void> {
    const label =
      this.puzzle && params ? await this.puzzle.getParamsDescription(params) : "";
    // Another board may have arrived while the worker answered.
    if (params === this.currentParams) this.currentGameTypeLabel = label;
  }

  private async loadPresets(): Promise<void> {
    this.presets = (await this.puzzle?.getPresets(true)) ?? [];
  }

  private async loadOthers(puzzleId: string): Promise<void> {
    this.others = new Map();
    for (const id of groupOf(puzzleId)) {
      if (id === puzzleId) continue;
      const presets = await presetsOf(id);
      if (this.puzzle?.puzzleId !== puzzleId) return;
      this.others = new Map(this.others).set(id, presets);
    }
  }

  override render(): TemplateResult {
    return html`
      <wa-dropdown 
          placement=${this.placement}
          @wa-show=${this.handleDropdownShow}
          @wa-after-show=${this.handleDropdownAfterShow}
          @wa-hide=${this.handleDropdownHide}
          @wa-select=${this.handleDropdownSelect}
      >
        ${
          this.presentation === "chips"
            ? html`
              <button
                  slot="trigger"
                  part="trigger"
                  type="button"
                  class="chips"
                  aria-label="${this.label}: ${this.currentGameTypeLabel}"
              >${this.renderChips()}</button>`
            : html`
              <wa-button
                  slot="trigger"
                  part="trigger"
                  exportparts="base:trigger-base"
                  appearance=${this.appearance ?? nothing}
                  variant=${this.variant ?? nothing}
                  with-caret
              >${this.renderTriggerContent()}</wa-button>`
        }
        ${this.renderPresetMenuItems()}
        <slot></slot>
      </wa-dropdown>
    `;
  }

  /** The parameter description as one chip. The row is one control, the
   * trigger of one menu whose presets set every field at once, so its words
   * share one box: two boxes read as two choices to be made apart. A game with
   * nothing to say yet gets "Type…", so the control is never an empty
   * target. */
  private renderChips() {
    const label = this.currentGameTypeLabel.trim();
    return html`<span part="chip">${label || "Type…"}</span>`;
  }

  private renderTriggerContent() {
    if (this.withoutLabel) {
      return html`
        <wa-icon 
            name="puzzle-type" 
            label="${this.label}: ${this.currentGameTypeLabel}"
        ></wa-icon>
      `;
    }

    const labelContentClasses = classMap({
      "dropdown-label-content": true,
      "show-value": this.puzzle !== undefined && !this.open,
    });
    return html`
      ${
        this.withoutIcon
          ? nothing
          : html`<wa-icon slot="start" name="puzzle-type"></wa-icon>`
      }
      <div class="dropdown-label">
        <div class=${labelContentClasses}>
          <div>${this.label}</div>
          <div>${this.currentGameTypeLabel}</div>
        </div>
      </div>
    `;
  }

  private renderPresetMenuItems(): TemplateResult[] {
    const result = groupOf(this.puzzle?.puzzleId ?? "").flatMap((id) =>
      this.renderPresets(id),
    );

    // Every game has a custom-params form (`custom-params.test.ts` asserts it),
    // so the only condition is that there is a puzzle to configure.
    if (this.puzzle) {
      const checkedParams = this.puzzle.params;
      const isCustom = !this.presets.some((preset) => preset.params === checkedParams);
      result.push(html`<wa-divider></wa-divider>`);
      result.push(html`
        <wa-dropdown-item 
            type="checkbox"
            role="menuitemradio"
            ?checked=${isCustom} 
            value="#custom"
          >Custom type…</wa-dropdown-item>
      `);
    }

    return result;
  }

  /** The presets of game `id` of the group, under its ruleset's name where it
   * has one there. */
  private renderPresets(id: string): TemplateResult[] {
    const own = id === this.puzzle?.puzzleId;
    const presets = own ? this.presets : (this.others.get(id) ?? []);
    const heading = (title: string) => html`<wa-divider></wa-divider><h3>${title}</h3>`;
    const ruleset = rulesetOf(id);
    const result: TemplateResult[] = [];
    if (ruleset !== null && presets.length > 0) result.push(heading(ruleset.name));
    // Show the checkmark by params that will be used for the next "new game".
    // (This may not match "currentParams" after loading a game by id, or after
    // undoing into an earlier game with different params.)
    const checkedParams = this.puzzle?.params;

    for (const { submenu, title, params } of presets) {
      if (submenu) {
        // The headings are one level, so a section says whose it is.
        result.push(heading(ruleset === null ? title : `${ruleset.name}: ${title}`));
      } else {
        result.push(html`
          <wa-dropdown-item
              type="checkbox"
              role="menuitemradio"
              ?checked=${own && params === checkedParams}
              value=${params}
              data-puzzle=${own ? nothing : id}
            >${title}</wa-dropdown-item>
        `);
      }
    }

    return result;
  }

  private async handleDropdownShow() {
    this.open = true;
  }

  private handleDropdownHide() {
    this.open = false;
  }

  private async handleDropdownAfterShow() {
    const selectedItem = this.shadowRoot?.querySelector<WaDropdownItem>(
      "wa-dropdown-item[checked]",
    );
    if (selectedItem) {
      // Make sure the selectedItem is the only active one,
      // which makes it the starting point for key nav.
      // (WaDropdownItem.active is an @internal, but not private, property.)
      for (const item of this.shadowRoot?.querySelectorAll("wa-dropdown-item") ?? []) {
        item.active = item === selectedItem;
      }
      // Focus scrolls the item into view (without actually showing it focused).
      selectedItem.focus();
    }
  }

  private async handleDropdownSelect(event: CustomEvent<{ item: WaDropdownItem }>) {
    if (!this.puzzle) return;
    const { value, dataset } = event.detail.item;
    if (dataset["puzzle"] !== undefined) {
      playRuleset(dataset["puzzle"], value);
      return;
    }
    if (value === "#custom") {
      // wa-dropdown automatically toggles checked, which results in custom getting
      // stuck in checked state even if user cancels dialog or matches some other
      // preset. Undo the automatic checked to prevent that.
      const customItem = this.shadowRoot?.querySelector<WaDropdownItem>(
        'wa-dropdown-item[value="#custom"]',
      );
      if (customItem) {
        customItem.checked = false;
      }
      await this.launchCustomDialog();
    } else {
      if (value !== this.puzzle.currentParams) {
        const error = await this.puzzle.setParams(value);
        if (error) {
          // This shouldn't happen: the presets list shouldn't include invalid params.
          throw new Error(`Error on setParams to preset "${value}": ${error}`);
        }
        await dealNewGame(this.puzzle);
      }
    }
  }

  async launchCustomDialog(): Promise<void> {
    if (!this.puzzle) {
      throw new Error("launchCustomDialog() called without a puzzle");
    }

    // The rail draws this menu inside its own shadow root, which
    // `Element.closest` does not leave.
    const container = closest(this, "puzzle-context");
    if (!container) {
      throw new Error("launchCustomDialog() can't find puzzle-context container");
    }
    const dialog = mountDialog("puzzle-custom-params-dialog", container, (made) => {
      made.addEventListener("puzzle-custom-params-change", async (event) => {
        const { puzzle, changes } = event.detail;
        if (puzzle.puzzleId !== this.puzzle?.puzzleId) {
          playRuleset(puzzle.puzzleId, await puzzle.getParams());
        } else if (Object.keys(changes).length > 0) {
          await dealNewGame(this.puzzle);
        }
      });
    });
    await dialog.show();
  }

  show() {
    const menu = this.shadowRoot?.querySelector("wa-dropdown");
    if (menu) {
      menu.open = true;
    }
  }

  hide() {
    const menu = this.shadowRoot?.querySelector("wa-dropdown");
    if (menu) {
      menu.open = false;
    }
  }

  //
  // Styles
  //
  static override styles = [
    cssWATweaks,
    css`
      :host {
        display: block;
      }
      
      /* Allow flexing */
      wa-dropdown, wa-button {
        width: 100%;
      }

      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem;
        align-items: center;
        width: 100%;
        min-height: var(--app-tap-min);
        padding: 0;
        border: none;
        background: none;
        cursor: pointer;
        text-align: start;

        &:focus-visible {
          outline: var(--wa-focus-ring);
          outline-offset: var(--wa-focus-ring-offset);
        }
      }

      [part="chip"] {
        font-family: var(--app-font-mono);
        font-size: var(--app-font-size-micro);
        line-height: 1;
        padding: 4px 6px;
        border: 1px solid var(--app-color-control-border);
        border-radius: var(--app-radius-icon);
        color: var(--app-color-text-secondary);
        white-space: nowrap;
      }
      wa-button::part(label) {
        flex: 0 1 auto;
        min-width: 1rem;
      }
      wa-button::part(start), wa-button::part(end), wa-button::part(caret) {
        flex: none;
      }
      
      /* Style checked item like a wa-select, except when using keyboard nav. */
      wa-dropdown:not(:has(:focus-visible)) wa-dropdown-item[checked] {
        background-color: var(--wa-color-brand-fill-loud);
        color: var(--wa-color-brand-on-loud);
        opacity: 1;
      }
  
      /* Crop the trigger button's two-line label to show either the menu
       * label or its current value (both are rendered for accessibility). */
      .dropdown-label {
        height: 1lh;
        overflow: hidden;
      }
      .dropdown-label-content {
        width: 100%;
        overflow: hidden;
        
        > div {
          width: 100%;
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
        }
  
        text-align: start;
        transform: translateY(0); /* first line: menu label */
        &.show-value {
          transform: translateY(-50%); /* second line: current value */
        }
        @media (prefers-reduced-motion: no-preference) {
          transition: transform 50ms ease; /* match wa-dropdown animation timing */
        }
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "puzzle-type-menu": PuzzleTypeMenu;
  }
}
