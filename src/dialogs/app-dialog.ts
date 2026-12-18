import { LitElement } from "lit";
import { query } from "lit/decorators/query.js";
import { property } from "lit/decorators.js";

/**
 * An element whose dialog is one `wa-dialog` in its shadow root: it opens with
 * `show()`, and `open` is that dialog's.
 */
export class AppDialog extends LitElement {
  @query("wa-dialog")
  protected dialog?: HTMLElementTagNameMap["wa-dialog"];

  constructor() {
    super();
    // The dialog closes itself on Escape and on its own buttons, so the
    // reflected attribute is read again after it has moved.
    const reflect = () => this.requestUpdate("open");
    this.addEventListener("wa-after-show", reflect);
    this.addEventListener("wa-after-hide", reflect);
  }

  @property({ type: Boolean, reflect: true })
  get open(): boolean {
    return this.dialog?.open ?? false;
  }
  set open(value: boolean) {
    if (this.dialog) {
      this.dialog.open = value;
    }
  }

  /** Open, after `prepare()`. A dialog already open is left as it is. */
  async show(): Promise<void> {
    await this.updateComplete;
    if (this.open) return;
    await this.prepare();
    this.open = true;
  }

  hide(): void {
    this.open = false;
  }

  /** What each opening starts from: the element outlives its openings. */
  protected prepare(): void | Promise<void> {}

  /** Expand one of the dialog's `wa-details` and bring it into view. */
  async showPanel(panelId: string): Promise<void> {
    const panel = this.shadowRoot?.querySelector<HTMLElementTagNameMap["wa-details"]>(
      `wa-details#${panelId}`,
    );
    if (panel) {
      panel.open = true;
      await panel.updateComplete;
      panel.scrollIntoView({});
    }
  }
}
