import { consume } from "@lit/context";
import { ResizeController } from "@lit-labs/observers/resize-controller.js";
import { SignalWatcher } from "@lit-labs/signals";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, query, queryAll, state } from "lit/decorators.js";
import { keyed } from "lit/directives/keyed.js";
import { when } from "lit/directives/when.js";
import { AppDialog } from "../../dialogs/app-dialog.ts";
import type {
  ConfigDescription,
  ConfigItem,
  ConfigValues,
} from "../../engine/contract/types.ts";
import { offeredOf, offeredValues } from "../../engine/game-id/config-narrowing.ts";
import { RULESET_KW } from "../../engine/game-id/ruleset.ts";
import { cssWATweaks } from "../../utils/css.ts";
import { equalSet } from "../../utils/equal.ts";
import { rulesetsOf } from "../main/catalog.ts";
import { puzzleContext } from "../main/contexts.ts";
import { askingPuzzle } from "../main/other-rulesets.ts";
import type { Puzzle } from "../main/puzzle.ts";
import "./context.ts";

// Register components
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/checkbox/checkbox.js";
import "@awesome.me/webawesome/dist/components/dialog/dialog.js";
import "@awesome.me/webawesome/dist/components/divider/divider.js";
import "@awesome.me/webawesome/dist/components/input/input.js";
import "@awesome.me/webawesome/dist/components/option/option.js";
import "@awesome.me/webawesome/dist/components/scroller/scroller.js";
import "@awesome.me/webawesome/dist/components/select/select.js";
import "@awesome.me/webawesome/dist/components/radio/radio.js";
import "@awesome.me/webawesome/dist/components/radio-group/radio-group.js";

const isNumeric = (value: unknown) =>
  typeof value === "number" || (typeof value === "string" && /[0-9]+/.test(value));

interface PuzzleConfigChangeDetail {
  puzzle: Puzzle;
  changes: ConfigValues;
  value: ConfigValues;
}
export type PuzzleConfigChangeEvent = CustomEvent<PuzzleConfigChangeDetail>;

/** The Game mode chosen is another game's, whose fields the form should show. */
export type PuzzleRulesetChangeEvent = CustomEvent<{ puzzleId: string }>;

/**
 * Common code for configuration forms.
 * Must be used within a puzzle-context component.
 */
abstract class PuzzleConfigForm extends SignalWatcher(LitElement) {
  @consume({ context: puzzleContext, subscribe: true })
  @state()
  protected puzzle?: Puzzle;

  @property({ type: Boolean })
  autosubmit = false;

  @property({ type: Number, attribute: "choices-button-group-limit" })
  choicesButtonGroupLimit = 8;

  @state()
  protected config: ConfigDescription | null = null;

  @state()
  protected values: ConfigValues = {};

  @state()
  protected changes: ConfigValues = {};

  // Ids of choices sets where a horizontal radio-group fits.
  // If not, show a select menu instead.
  @state()
  private showAsButtonGroup = new Set<string>();

  @state()
  protected error?: string;

  protected abstract submitEventType: string;
  protected abstract getConfig(): Promise<ConfigDescription | null>;
  protected abstract getValues(): Promise<ConfigValues>;
  protected abstract setValues(values: ConfigValues): Promise<string | null>;

  protected async loadConfig(): Promise<void> {
    this.config = await this.getConfig();
    await this.loadValues();
  }

  protected async loadValues() {
    this.values = await this.getValues();
    this.changes = {};
    this.error = undefined;
  }

  protected override willUpdate(changedProperties: Map<string, unknown>) {
    if (changedProperties.has("puzzle") && this.puzzle) {
      this.configLoaded = this.loadConfig();
    }
  }

  private configLoaded: Promise<void> = Promise.resolve();

  /** Put the keyboard in field `id`, once the form shows it. */
  async focusField(id: string): Promise<void> {
    // A new form asks for its fields in its first update.
    await this.updateComplete;
    await this.configLoaded;
    await this.updateComplete;
    this.shadowRoot?.querySelector<HTMLElement>(`[name="${id}"]:not(.hidden)`)?.focus();
  }

  protected override updated(changedProperties: Map<string, unknown>) {
    if (
      changedProperties.has("config") ||
      changedProperties.has("choicesButtonGroupLimit")
    ) {
      this.updateShowAsButtonGroup();
    }
  }

  protected override render() {
    return html`
      <form part="form" @submit=${this.submit} ${this.resizeController.target(true)}>
        ${when(this.error, () => html`<div part="error">${this.error}</div>`)}

        ${Object.entries(this.config?.items ?? {}).map(([id, config]) => this.renderConfigItem(id, config))}
      </form>
    `;
  }

  /** The values as the player set them. */
  private get chosen(): ConfigValues {
    return { ...this.values, ...this.changes };
  }

  /** The values the form shows and submits: {@link chosen}, with a field that
   * another narrows at a value it is offered. */
  protected get shown(): ConfigValues {
    return this.config ? offeredValues(this.config, this.chosen) : this.chosen;
  }

  private renderConfigItem(id: string, config: ConfigItem) {
    const value = this.shown[id];
    // Read at the values shown, where a deciding field the ruleset narrows
    // decides at the value it is offered.
    const offered = this.config ? offeredOf(this.config, this.shown, id) : null;
    const narrowed = (choice: number) =>
      Array.isArray(offered) && !offered.includes(choice);
    // A leading "%" reads badly (Bridges), and "Size (s*s)" better as
    // "Size (s × s)" (Unequal).
    const label = config.name.replace(/^%/, "Percent").replace("s*s", "s × s");

    switch (config.type) {
      case "string":
        return html`
          <wa-input
            name=${id}
            inputmode=${isNumeric(value) ? "decimal" : "text"}
            label=${label}
            value=${value}
            @focus=${this.autoSelectInput}
            @change=${this.updateTextValue}
          ></wa-input>
        `;

      case "boolean":
        return html`
          <wa-checkbox 
            name=${id}
            ?checked=${value}
            ?disabled=${offered !== null}
            @change=${this.updateCheckboxValue}
          >${label}</wa-checkbox>
        `;

      case "choices": {
        // Render choices as a select menu, or as a horizontal radio button group
        // for small numbers of choices if the button group fits on one line.
        // There's no way to know if it fits until it's rendered, so always render
        // both and use a resize observer to update showAsButtonGroup so that
        // only one is visible.
        const showButtonGroup = this.showAsButtonGroup.has(id);
        const select = html`
          <wa-select
            name=${id}
            class=${showButtonGroup ? "hidden" : nothing}
            label=${label}
            value=${value}
            ?disabled=${Array.isArray(offered) && offered.length === 1}
            @change=${this.updateSelectValue}
          >
            ${config.choicenames.map(
              (choice, value) => html`
              <wa-option value=${value} ?disabled=${narrowed(value)}>${choice}</wa-option>
            `,
            )}
          </wa-select>
        `;

        if (
          config.choicenames.length > this.choicesButtonGroupLimit &&
          !showButtonGroup
        ) {
          return select;
        }

        // Bind to .value (property) rather than value (attribute) to work
        // around a wa-radio-group bug where attribute changes aren't rendered.
        // https://github.com/shoelace-style/webawesome/issues/1273
        return html`
          <div class="choices">
            <wa-radio-group
              name=${id}
              class=${showButtonGroup ? nothing : "hidden"}
              label=${label}
              .value=${value}
              orientation="horizontal"
              @change=${this.updateSelectValue}
            >
              ${config.choicenames.map(
                (choice, value) => html`
                  <wa-radio value=${value} appearance="button" ?disabled=${narrowed(value)}>${choice}</wa-radio>
                `,
              )}
            </wa-radio-group>
            ${select}
          </div>
        `;
      }

      default:
        // @ts-expect-error: config.type never
        throw new Error(`Unknown config item type ${config.type}`);
    }
  }

  private resetFormItemValues() {
    // If the form has already been rendered, re-rendering with new value attributes
    // won't update input element state. Flush current values into item properties.
    const shown = this.shown;
    for (const [id, { type }] of Object.entries(this.config?.items ?? [])) {
      const value = shown[id];
      if (value !== undefined) {
        for (const element of this.shadowRoot?.querySelectorAll<HTMLInputElement>(
          `[name="${id}"]`,
        ) ?? []) {
          if (type === "boolean") {
            element.checked = Boolean(value);
          } else {
            element.value = String(value);
          }
        }
      }
    }
  }

  private autoSelectInput(event: FocusEvent) {
    const target = event.target as HTMLInputElement;
    target.select();
  }

  private async updateTextValue(event: CustomEvent) {
    const target = event.target as HTMLInputElement;
    this.changes[target.name] = target.value; // doesn't force redraw
    if (this.autosubmit) {
      await this.submit();
    }
  }

  private async updateCheckboxValue(event: CustomEvent) {
    const target = event.target as HTMLInputElement;
    this.changes[target.name] = target.checked; // doesn't force redraw
    await this.showNarrowedBy(target.name);
    if (this.autosubmit) {
      await this.submit();
    }
  }

  protected async updateSelectValue(event: CustomEvent) {
    const target = event.target as HTMLInputElement;
    this.changes[target.name] = Number.parseInt(target.value, 10); // doesn't force redraw
    await this.showNarrowedBy(target.name);
    if (this.autosubmit) {
      await this.submit();
    }
  }

  /** After the field `name` changed: if it decides what other fields offer,
   * show them at what they are offered now. */
  private async showNarrowedBy(name: string) {
    if (!this.config?.narrowing?.some(({ by }) => by === name)) return;
    this.requestUpdate();
    await this.updateComplete;
    this.resetFormItemValues();
  }

  public get hasErrors(): boolean {
    return this.error !== undefined;
  }

  public async submit(event?: Event) {
    event?.preventDefault();

    // A narrowed field goes as it is shown, whether or not the player set it.
    const { chosen, shown } = this;
    const submitted = { ...this.changes };
    for (const [id, value] of Object.entries(shown)) {
      if (value !== chosen[id]) submitted[id] = value;
    }
    const result = await this.setValues(submitted);
    if (result) {
      // If there's a result string, it's an error message
      this.error = result;
    } else {
      this.error = undefined;
      if (this.puzzle) {
        this.dispatchEvent(
          new CustomEvent<PuzzleConfigChangeDetail>(this.submitEventType, {
            bubbles: true,
            composed: true,
            detail: {
              puzzle: this.puzzle,
              changes: submitted,
              value: this.values,
            },
          }),
        );
      }

      this.values = { ...this.values, ...submitted };
      this.changes = {};
    }
  }

  public async reset() {
    this.changes = {};
    this.error = undefined;
    this.resetFormItemValues();
  }

  public async reloadValues() {
    await this.loadValues();
    await this.updateComplete;
    this.resetFormItemValues();
  }

  //
  // showAsButtonGroup logic and resize observer
  //

  @queryAll("wa-radio-group")
  protected radioGroups?: HTMLElementTagNameMap["wa-radio-group"][];

  protected updateShowAsButtonGroup = (entries?: ResizeObserverEntry[]) => {
    // Update showButtonGroup state to indicate which
    // wa-radio-group elements fit without wrapping.
    const availableWidth = this.getFormContentWidth(entries);
    const idsThatFit = new Set<string>();
    for (const radioGroup of this.radioGroups ?? []) {
      const width = radioGroup.clientWidth;
      if (radioGroup.name && width > 0 && width <= availableWidth) {
        idsThatFit.add(radioGroup.name);
      }
    }
    if (!equalSet(this.showAsButtonGroup, idsThatFit)) {
      const focused = this.shadowRoot?.activeElement?.closest("[name]");
      this.showAsButtonGroup = idsThatFit;
      // The control the keyboard is in may be the one now hidden.
      const id = focused?.getAttribute("name");
      if (id) void this.focusField(id);
    }
  };

  protected resizeController = new ResizeController(this, {
    target: null, // Initialized to form during render
    callback: this.updateShowAsButtonGroup,
  });

  protected getFormContentWidth(entries?: ResizeObserverEntry[]): number {
    const form = this.shadowRoot?.querySelector('[part="form"]');
    if (!form) {
      return 0;
    }

    const formEntry = entries?.find((entry) => entry.target === form);
    if (formEntry) {
      return formEntry.contentRect.width;
    }

    const style = getComputedStyle(form);
    const inlinePadding =
      Number.parseFloat(style.paddingInlineStart) +
      Number.parseFloat(style.paddingInlineEnd);
    if (Number.isNaN(inlinePadding)) {
      console.warn(
        `Parse paddingInline failed: start='${style.paddingInlineStart}' end='${style.paddingInlineEnd}'`,
      );
      return 0; // uses wa-select, which should work at any width
    }
    return form.clientWidth - inlinePadding;
  }

  static override styles = [
    cssWATweaks,
    css`
      :host {
        display: contents;
        --item-spacing: var(--wa-space-l);
      }
  
      [part="form"] {
        display: flex;
        flex-direction: column;
        gap: var(--item-spacing);
        align-items: flex-start;
      }
  
      [part="error"] {
        color: var(--wa-color-danger-on-normal);
        margin-bottom: var(--item-spacing);
      }
      
      .choices {
        position: relative;
        
        wa-radio-group {
          position: absolute;
          inset-block-start: 0;
          inset-inline-start: 0;
        }
      }
      .hidden {
        visibility: hidden;
      }

      /* Prevent radio-group and radio labels from wrapping */
      wa-radio-group::part(form-control-input) {
        flex-wrap: nowrap;
      }
      wa-radio::part(label) {
        white-space: nowrap;
      }
    `,
  ];
}

// PuzzleConfigForm calculates sizes that affect display after rendering
PuzzleConfigForm.disableWarning?.("change-in-update");

/**
 * Form for editing custom game params (custom puzzle type)
 */
@customElement("puzzle-custom-params-form")
export class PuzzleCustomParamsForm extends PuzzleConfigForm {
  protected override submitEventType = "puzzle-custom-params-change";

  /**
   * The Game mode field where other games are listed as this one's rulesets.
   * A game that states rulesets has the field already, whose choices are the
   * first here at the same places; one that states none gains the field, and
   * its engine is told nothing of it.
   */
  private get gameMode() {
    const puzzleId = this.puzzle?.puzzleId ?? "";
    const rulesets = rulesetsOf(puzzleId);
    const own = rulesets.filter((r) => r.puzzleId === puzzleId);
    return { rulesets, at: rulesets.indexOf(own[0]), added: own.length === 1 };
  }

  protected override async getConfig() {
    const config = (await this.puzzle?.getCustomParamsConfig()) ?? null;
    const { rulesets } = this.gameMode;
    if (config === null || rulesets.length === 0) return config;
    const { [RULESET_KW]: _, ...items } = config.items;
    const mode: ConfigItem = {
      type: "choices",
      name: "Game mode",
      choicenames: rulesets.map((r) => r.name),
    };
    return { ...config, items: { [RULESET_KW]: mode, ...items } };
  }

  protected override async getValues() {
    const values = (await this.puzzle?.getCustomParams()) ?? {};
    const { at, added } = this.gameMode;
    return added ? { ...values, [RULESET_KW]: at } : values;
  }

  protected override async setValues(values: ConfigValues) {
    return (await this.puzzle?.setCustomParams(this.engineValues(values))) ?? null;
  }

  private engineValues(values: ConfigValues): ConfigValues {
    if (!this.gameMode.added) return values;
    const { [RULESET_KW]: _, ...rest } = values;
    return rest;
  }

  protected override async updateSelectValue(event: CustomEvent) {
    const { name, value } = event.target as HTMLInputElement;
    const chosen = this.gameMode.rulesets[Number(value)];
    if (
      name !== RULESET_KW ||
      chosen === undefined ||
      chosen.puzzleId === this.puzzle?.puzzleId
    )
      return super.updateSelectValue(event);
    this.dispatchEvent(
      new CustomEvent("puzzle-ruleset-change", {
        bubbles: true,
        composed: true,
        detail: { puzzleId: chosen.puzzleId },
      }),
    );
  }

  /**
   * Return encoded params for current form values
   */
  async getParams(): Promise<string | null> {
    if (this.puzzle) {
      const result = await this.puzzle.encodeCustomParams(
        this.engineValues(this.shown),
      );
      if (result.ok) {
        return result.params;
      }
      console.warn(`PuzzleCustomParamsForm.getParams: ${result.error}`);
    }
    return null;
  }
}

/**
 * Form for editing puzzle preferences
 */
@customElement("puzzle-preferences-form")
export class PuzzlePreferencesForm extends PuzzleConfigForm {
  protected override submitEventType = "puzzle-preferences-change";

  protected override async getConfig() {
    return (await this.puzzle?.getPreferencesConfig()) ?? null;
  }

  protected override async getValues() {
    return this.puzzle?.getPreferences() ?? {};
  }

  protected override async setValues(values: ConfigValues) {
    await this.puzzle?.setPreferences(values);
    await this.puzzle?.redraw();
    return null;
  }
}

/**
 * Dialog for editing custom game params (custom puzzle type)
 */
@customElement("puzzle-custom-params-dialog")
export class PuzzleCustomParamsDialog extends SignalWatcher(AppDialog) {
  @consume({ context: puzzleContext, subscribe: true })
  @state()
  private puzzle?: Puzzle;

  /**
   * The label for the submit button
   */
  @property({ type: String, attribute: "submit-label" })
  submitLabel = "OK";

  /**
   * The label for the cancel button
   */
  @property({ type: String, attribute: "cancel-label" })
  cancelLabel = "Cancel";

  @query("puzzle-custom-params-form")
  protected form?: PuzzleCustomParamsForm;

  /** The puzzle of the Game mode chosen where that is another game's, whose
   * fields the form shows in place of the page's. */
  @state()
  private other: Puzzle | null = null;

  /** Show the fields of game `puzzleId` of the group. */
  private handleRulesetChange = async (event: PuzzleRulesetChangeEvent) => {
    const { puzzleId } = event.detail;
    const before = this.other;
    this.other =
      puzzleId === this.puzzle?.puzzleId ? null : await askingPuzzle(puzzleId);
    await this.updateComplete;
    // The form is another one now, and the control the player was at is gone.
    await this.form?.focusField(RULESET_KW);
    await before?.delete();
  };

  private async dropOther() {
    const { other } = this;
    this.other = null;
    await this.updateComplete;
    await other?.delete();
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    void this.dropOther();
  }

  protected override render() {
    const shown = this.other ?? this.puzzle ?? null;
    const title = this.puzzle ? `Custom ${this.puzzle.displayName}` : "Custom type";
    return html`
      <wa-dialog label=${title}>
        <wa-scroller orientation="vertical">
          <puzzle-context
              .puzzle=${shown}
              @puzzle-ruleset-change=${this.handleRulesetChange}
          >${keyed(
            shown?.puzzleId,
            html`<puzzle-custom-params-form part="form"></puzzle-custom-params-form>`,
          )}</puzzle-context>
        </wa-scroller>

        <div slot="footer" part="footer">
          <wa-button @click=${this.handleCancel}>${this.cancelLabel}</wa-button>
          <wa-button variant="brand" @click=${this.handleSubmit}>${this.submitLabel}</wa-button>
        </div>
      </wa-dialog>
    `;
  }

  async getParams(): Promise<string | null> {
    return (await this.form?.getParams()) ?? null;
  }

  protected async handleSubmit() {
    await this.form?.submit();
    if (!this.form?.hasErrors) {
      await this.hide();
    }
  }

  protected async handleCancel() {
    await this.form?.reset();
    await this.hide();
  }

  protected override async prepare() {
    await this.dropOther();
    // The current params may have changed since the form last read them.
    await this.form?.reloadValues();
  }

  static override styles = [
    cssWATweaks,
    css`
      :host {
        display: contents;
      }
      
      wa-dialog::part(body) {
        display: flex;
        flex-direction: column;
        
        /* Move overflow scrolling to wa-scroller; constrain size */
        /* Move half of padding to form to avoid clipping focus rings */
        --padding: var(--wa-space-l);
        padding: calc(var(--padding) / 2);
      }
      
      wa-scroller {
        min-height: 1em; /* flex to body size */
        
        /* Make the shadow visibly larger than puzzle-config-form --item-spacing, 
           but leave at least enough room for a full form control between shadows. */
        --shadow-size: min(
            calc(2.5 * var(--wa-space-l)),
            calc((100% - var(--wa-form-control-height)) / 2) 
        );
        
        /* Try to avoid shadowing focused item during keyboard nav. */
        &::part(content) {
          scroll-padding-block: var(--shadow-size);
        }
      }
      
      [part="form"]::part(form) {
        /* Ensure focus rings don't get clipped.
         * Related: https://github.com/shoelace-style/webawesome/discussions/1459 */
        padding: calc(var(--padding) / 2);
      }
  
      [part="footer"] {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: 1fr;
        justify-content: end;
        align-items: center;
        gap: var(--wa-space-s);
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "puzzle-custom-params-form": PuzzleCustomParamsForm;
    "puzzle-preferences-form": PuzzlePreferencesForm;
    "puzzle-custom-params-dialog": PuzzleCustomParamsDialog;
  }

  interface HTMLElementEventMap {
    "puzzle-custom-params-change": PuzzleConfigChangeEvent;
    "puzzle-ruleset-change": PuzzleRulesetChangeEvent;
    "puzzle-preferences-change": PuzzleConfigChangeEvent;
  }
}
