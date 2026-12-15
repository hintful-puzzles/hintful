import type WaDrawer from "@awesome.me/webawesome/dist/components/drawer/drawer.js";
import { css, html, LitElement, nothing, unsafeCSS } from "lit";
import { query } from "lit/decorators/query.js";
import { customElement, property, state } from "lit/decorators.js";
import cssHelpRaw from "../css/help.css?inline";
import { cssNative, cssWATweaks } from "../utils/css.ts";
import { hasAnyModifier } from "../utils/events.ts";

// Components
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/drawer/drawer.js";
import "@awesome.me/webawesome/dist/components/icon/icon.js";
import "@awesome.me/webawesome/dist/components/include/include.js";
import "./command-link"; // may appear in included help docs

/**
 * Essentially a miniature browser in an wa-drawer, constrained to subpaths
 * of its initial src (other links open a new tab/window). Renders content
 * using wa-include with a local style sheet.
 */
/** `url` without its hash. */
const pageOf = (url: URL | string): string => String(url).replace(/#.*$/, "");

@customElement("help-viewer")
export class HelpViewer extends LitElement {
  @property({ type: String })
  src = "";

  @property({ type: String })
  label = "";

  /**
   * Show an "Open in new tab" header button, which opens the current url
   * with target="_blank". (In an installed PWA, this generally opens
   * an embedded web view rather than the user's browser, which probably
   * isn't the desired behavior.)
   */
  @property({ type: Boolean, attribute: "show-popout" })
  showPopout = false;

  @query("wa-drawer")
  private drawer?: WaDrawer;

  @state()
  private currentTitle?: string;

  @state()
  private historyIndex = 0;

  @state()
  private history: URL[] = [];

  @state()
  private error?: number;

  override connectedCallback() {
    super.connectedCallback();
    this.shadowRoot?.addEventListener("click", this.handleDocumentClick);
  }

  override disconnectedCallback() {
    this.shadowRoot?.removeEventListener("click", this.handleDocumentClick);
    super.disconnectedCallback();
  }

  protected override willUpdate(changedProps: Map<string, unknown>) {
    if (changedProps.has("src")) {
      this.updateSrc();
    }
  }

  protected override render() {
    const currentSrc = this.history[this.historyIndex] ?? "";
    // The page alone: wa-include reads a `#fragment` in its src as the one
    // element to include, and this viewer shows the whole page and scrolls.
    const page = pageOf(currentSrc);
    const title = this.currentTitle ?? this.label;
    // Must use <div slot=label> rather than <wa-drawer label=...> to avoid
    // Safari bug where slotted content disappears when some other dialog is closed.
    return html`
      <wa-drawer id="help" light-dismiss>
        <div slot="label" id="drawer-label">${title}</div>
        ${this.renderHistoryButtons()}
        ${
          this.showPopout
            ? html`
              <wa-button 
                  slot="header-actions"
                  href=${currentSrc}
                  target="_blank"
                  appearance="plain"
              >
                <wa-icon label="Open in new tab" name="offsite-link"></wa-icon>
              </wa-button>
            `
            : nothing
        }
        ${
          this.error !== undefined
            ? html`<div class="error">Error ${this.error} loading ${this.src}</div>`
            : html`
              <wa-include
                  src=${page}
                  mode="same-origin"
                  @wa-include-error=${this.handleDocumentError}
                  @wa-load=${this.handleDocumentLoad}
              ></wa-include>
            `
        }
      </wa-drawer>
    `;
  }

  private renderHistoryButtons() {
    if (this.history.length <= 1) {
      // Don't bother showing the history buttons until there's history available.
      return nothing;
    }
    return html`
      <wa-button
          slot="header-actions"
          appearance="plain"
          ?disabled=${this.historyIndex < 1}
          @click=${this.goHome}
      >
        <wa-icon label="Back to start" name="history-back-to-start"></wa-icon>
      </wa-button>
      <wa-button
          slot="header-actions"
          appearance="plain"
          ?disabled=${this.historyIndex < 1}
          @click=${this.goBack}
      >
        <wa-icon label="Back" name="history-back"></wa-icon>
      </wa-button>
      <wa-button
          slot="header-actions"
          appearance="plain"
          ?disabled=${this.historyIndex >= this.history.length - 1}
          @click=${this.goForward}
      >
        <wa-icon label="Forward" name="history-forward"></wa-icon>
      </wa-button>
    `;
  }

  private baseUrl: URL = new URL(window.location.href);
  private basePath = "";

  private updateSrc() {
    this.baseUrl = new URL(this.src, window.location.href);
    // Derives the base by dropping the last path segment, which is only correct
    // because every served help page is flat (`/help/<name>`). Starting from a
    // nested page would compute a basePath of that page's directory, so
    // `isOffsite` would treat the rest of the help tree as external; the fix
    // then is a `base="/help"` attribute rather than a derivation.
    this.basePath = this.baseUrl.pathname.replace(/\/[^/]*$/, "");
    this.history = [this.baseUrl];
    this.historyIndex = 0;
    this.error = undefined;
  }

  private isOffsite(url: URL): boolean {
    return (
      url.origin !== this.baseUrl.origin || !url.pathname.startsWith(this.basePath)
    );
  }

  private handleDocumentError(event: CustomEvent<{ status: number }>) {
    console.error(`help-viewer error ${event.detail.status} loading src=${this.src}`);
    this.error = event.detail.status;
  }

  private handleDocumentLoad() {
    // wa-include fetches its src and displays it in this (light) dom.
    // This breaks any relative links in the src, as they resolve relative
    // to our current location rather than the src's location. Patch them up.
    const doc = this.shadowRoot?.querySelector("wa-include");
    if (!doc) {
      return;
    }

    const currentUrl = this.history[this.historyIndex];
    const anchors = doc.querySelectorAll<HTMLAnchorElement>("a[href]") ?? [];
    for (const anchor of anchors) {
      const href = anchor.getAttribute("href");
      if (!href) {
        continue;
      }
      let resolved: URL;
      try {
        resolved = new URL(href, currentUrl);
      } catch {
        continue; // skip malformed links
      }
      anchor.href = resolved.href;

      if (this.isOffsite(resolved)) {
        anchor.target = "_blank";
        if (!anchor.querySelector("wa-icon")) {
          const offsiteIcon = document.createElement("wa-icon");
          offsiteIcon.classList.add("offsite");
          offsiteIcon.setAttribute("name", "offsite-link");
          offsiteIcon.setAttribute("label", "Opens in new tab");
          anchor.appendChild(offsiteIcon);
        }
      }
    }

    // Same thing for src
    for (const element of doc.querySelectorAll("[src]")) {
      const src = element.getAttribute("src");
      if (!src || !("src" in element)) {
        continue;
      }
      let resolved: URL;
      try {
        resolved = new URL(src, currentUrl);
      } catch {
        continue; // skip malformed src
      }
      element.src = resolved.href;
    }

    // wa-include injects entire content into dom, which flattens head elements
    // alongside body elements (but loses the head and body tags).
    // Strip the head content to avoid breaking :first-child layout in the body.
    // (Need to keep title tag, but we move it to the end. See below.)
    // Also strip class="standalone-only" content (from our templates).
    for (const element of doc.querySelectorAll(
      "base,link,meta,noscript,script,style,.standalone-only",
    )) {
      element.remove();
    }

    // Use the title tag if available
    const titleEl = doc.querySelector("title");
    if (titleEl) {
      this.currentTitle = titleEl.innerText;
      doc.appendChild(titleEl); // move to end to avoid breaking layout
    }

    this.scrollToHash();
  }

  /** Scroll to the current url's hash, or to the top. */
  private scrollToHash() {
    const doc = this.shadowRoot?.querySelector("wa-include");
    const currentUrl = this.history[this.historyIndex];
    if (!doc || !currentUrl) return;
    let scrollTo: Element | null = null;
    if (currentUrl.hash) {
      const anchor = currentUrl.hash.slice(1);
      scrollTo = doc.querySelector(`[name="${anchor}"],[id="${anchor}"]`);
    }
    if (scrollTo) {
      scrollTo.scrollIntoView({});
    } else {
      doc.scrollTo(0, 0);
    }
  }

  /** The page shown last, which a move within it does not load again. */
  private shownPage = "";

  protected override updated(changed: Map<string, unknown>) {
    if (!changed.has("history") && !changed.has("historyIndex")) return;
    const page = pageOf(this.history[this.historyIndex] ?? "");
    if (page === this.shownPage) this.scrollToHash();
    this.shownPage = page;
  }

  private handleDocumentClick = (event: Event) => {
    const anchor = (event.target as HTMLElement).closest("a");
    // A modified click is the browser's: a new tab or window of the page.
    if (!anchor || (event instanceof MouseEvent && hasAnyModifier(event))) {
      return;
    }
    event.preventDefault();
    const url = new URL(anchor.href, window.location.href);
    if (this.isOffsite(url)) {
      window.open(url, "_blank");
    } else {
      this.history = [...this.history.slice(0, this.historyIndex + 1), url];
      this.historyIndex++;
      this.error = undefined;
    }
  };

  //
  // Public methods
  //

  show() {
    if (this.drawer) {
      this.drawer.open = true;
    }
  }

  hide() {
    if (this.drawer) {
      this.drawer.open = false;
    }
  }

  goHome() {
    this.historyIndex = 0;
    this.error = undefined;
  }

  goBack() {
    if (this.historyIndex > 0) {
      this.historyIndex--;
      this.error = undefined;
    }
  }

  goForward() {
    if (this.historyIndex < this.history.length - 1) {
      this.historyIndex++;
      this.error = undefined;
    }
  }

  //
  // Styles
  //

  static override styles = [
    cssNative,
    cssWATweaks,
    css`
      :host {
        display: contents;
      }
      
      wa-drawer {
        --size: max(50cqi, 25rem);
      }
      wa-drawer::part(title) {
        overflow: hidden;
      }
      #drawer-label {
        overflow: hidden;
        text-overflow: ellipsis;
        text-wrap: nowrap;
        max-width: 100%;
      }
      wa-drawer::part(header-actions) {
        padding-inline-start: 0;
      }
      wa-drawer::part(header) {
        /* Match bottom padding to top */
        padding-block-end: calc(var(--spacing) - var(--wa-form-control-padding-block));
        border-bottom: 1px solid var(--wa-color-neutral-border-normal);
      }
      
      wa-include {
        wa-icon.offsite {
          margin-inline-start: 0.1em;
          vertical-align: -2px; /* visual baseline alignment*/
        }
        
        .standalone-only {
          display: none;
        }
        
        ${unsafeCSS(cssHelpRaw)}
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "help-viewer": HelpViewer;
  }
}
