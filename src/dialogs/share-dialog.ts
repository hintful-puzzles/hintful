import { consume } from "@lit/context";
import { SignalWatcher } from "@lit-labs/signals";
import { css, html, nothing } from "lit";
import { customElement, state } from "lit/decorators.js";
import { puzzleContext } from "../puzzle/main/contexts.ts";
import { writePosition } from "../puzzle/main/position-link.ts";
import type { Puzzle } from "../puzzle/main/puzzle.ts";
import { puzzlePageUrl } from "../routing.ts";
import { cssNative, cssWATweaks } from "../utils/css.ts";
import { AppDialog } from "./app-dialog.ts";

// Register components
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/copy-button/copy-button.js";
import "@awesome.me/webawesome/dist/components/details/details.js";
import "@awesome.me/webawesome/dist/components/dialog/dialog.js";
import "@awesome.me/webawesome/dist/components/icon/icon.js";
import "@awesome.me/webawesome/dist/components/input/input.js";
import "@awesome.me/webawesome/dist/components/qr-code/qr-code.js";
import "@awesome.me/webawesome/dist/components/textarea/textarea.js";

/** The longest link worth a code, in characters. Screenshots of codes at a
 * phone's width, tilted and blurred, were read by Chrome's detector up to here
 * and not at half as much again. */
const LONGEST_CODE = 600;

@customElement("share-dialog")
export class ShareDialog extends SignalWatcher(AppDialog) {
  @consume({ context: puzzleContext, subscribe: true })
  @state()
  private puzzle?: Puzzle;

  @state()
  private gameTypeDescription?: string;

  @state()
  private formattedText: string | null = null;

  /** What is played on the board, as its link carries it; `null` where that
   * is nothing. */
  @state()
  private position: string | null = null;

  protected override async prepare() {
    this.gameTypeDescription = this.puzzle?.currentParams
      ? await this.puzzle.getParamsDescription(this.puzzle.currentParams)
      : undefined;
    const played = (await this.puzzle?.playedOn()) ?? {};
    this.position =
      Object.keys(played).length === 0 ? null : await writePosition(played);
    this.formattedText = (await this.puzzle?.formatAsText()) ?? null;
  }

  protected override render() {
    const puzzleName = this.puzzle?.displayName ?? "Unknown puzzle";
    const puzzleParams = this.puzzle?.currentParams ?? null;
    const gameId = this.puzzle?.currentGameId ?? null;
    const puzzleId = this.puzzle?.puzzleId ?? null;
    const typeDescription = this.gameTypeDescription
      ? `type “${this.gameTypeDescription}”`
      : "this custom type";

    const puzzleTypeLink =
      puzzleId && puzzleParams ? puzzlePageUrl({ puzzleId, puzzleParams }).href : null;
    const currentGameLink =
      puzzleId && gameId
        ? puzzlePageUrl({ puzzleId, puzzleGameId: gameId }).href
        : null;
    const positionLink =
      puzzleId && gameId && this.position
        ? puzzlePageUrl({ puzzleId, puzzleGameId: gameId, position: this.position })
            .href
        : null;

    return html`
      <wa-dialog light-dismiss>
        <div slot="label">Share</div>
        
        <wa-details open id="link" name="share">
          <div slot="summary">Link to ${puzzleName}</div>
          ${this.renderCopyableInput({
            label: "This specific game",
            value: currentGameLink,
            hint: "Challenge a friend to solve the same puzzle",
          })}
          ${this.renderCopyableInput({
            label: "This game as you have it now",
            value: positionLink,
            hint: "With your marks on it, to go on from here on another device",
          })}
          ${this.renderCopyableInput({
            label: "This puzzle type",
            value: puzzleTypeLink,
            hint: `Random games of ${typeDescription}`,
          })}
        </wa-details>

        ${this.renderCode(positionLink, currentGameLink)}
        
        ${
          this.formattedText
            ? html`
              <wa-details id="text" name="share">
                <div slot="summary" id="text-label">Copy as text</div>
                <wa-textarea 
                    id="formatted-text"
                    aria-labelledby="text-label"
                    hint="An ASCII art version of the game’s current state"
                    readonly 
                    rows=${Math.min(15, this.formattedText.split("\n").length - 1)}
                    resize="vertical" 
                    .value=${this.formattedText}
                    @focus=${this.selectAllOnFocus}
                ></wa-textarea>
                <wa-copy-button class="inset" from="formatted-text.value"></wa-copy-button>
              </wa-details>
            `
            : nothing
        }
      </wa-dialog>
    `;
  }

  /** A code of the link to where the player is, or to the board where they are
   * at its start or that link is past what a camera reads. */
  private renderCode(positionLink: string | null, gameLink: string | null) {
    const link = [positionLink, gameLink].find(
      (url) => url !== null && url.length <= LONGEST_CODE,
    );
    if (!link) return nothing;
    const says =
      link === positionLink
        ? "This game as you have it now, with your marks on it."
        : "This specific game, as it was dealt.";
    return html`
      <wa-details id="code" name="share">
        <div slot="summary">QR code</div>
        <div class="code">
          <wa-qr-code
              value=${link}
              label="QR code of the link"
              size="480"
              error-correction="L"
          ></wa-qr-code>
        </div>
        <p>${says} Point another device’s camera at it to open it there.</p>
      </wa-details>
    `;
  }

  private renderCopyableInput({
    label,
    hint,
    value,
  }: {
    label: string;
    hint?: string;
    value: string | null;
  }) {
    if (!value) {
      return nothing;
    }
    return html`
      <wa-input
          label=${label}
          hint=${hint}
          readonly
          .value=${value}
          @focus=${this.selectAllOnFocus}
      >
        <wa-copy-button slot="end" value=${value}></wa-copy-button>
      </wa-input>
    `;
  }

  private selectAllOnFocus(event: FocusEvent) {
    (event.target as HTMLInputElement | HTMLTextAreaElement).select();
  }

  static override styles = [
    cssNative,
    cssWATweaks,
    css`
      :host {
        display: contents;
      }
  
      wa-dialog {
        --width: min(calc(100vw - 2 * var(--wa-space-l)), 35rem);
      }
  
      wa-dialog::part(body) {
        display: flex;
        flex-direction: column;
        gap: var(--wa-space-l);
      }
  
      wa-dialog::part(dialog) {
        background-color: var(--wa-color-brand-fill-quiet);
      }
  
      wa-details[open]::part(header) {
        border-block-end:
            var(--wa-panel-border-width)
            var(--wa-color-surface-border)
            var(--wa-panel-border-style);
      }
      
      wa-details::part(header) {
        color: var(--wa-form-control-label-color);
        font-weight: var(--wa-form-control-label-font-weight);
      }
  
      wa-details::part(content) {
        max-width: 100%;
  
        display: flex;
        flex-direction: column;
        gap: var(--wa-space-l);
        
        position: relative; /* For .inset copy button */
      }
      
      wa-input::part(label) {
        color: inherit;
        font-weight: inherit;
      }
      
      wa-input:has(:focus-within)::part(input):focus-within {
        /* Prevent double focus rect when focus on copy-button inside input*/
        outline: none;
      }
      
      wa-input wa-copy-button {
        /* Reduce horizontal spacing at start, overlap padding at end */
        margin-inline: 0.5em -0.75em;
      }
      
      .code {
        /* A camera needs dark on light, whatever the scheme, and a margin of
         * four squares round the code: a link's code is some 33 across. */
        align-self: center;
        box-sizing: border-box;
        width: min(100%, 26rem);
        padding: min(8%, 2rem);
        background-color: white;
      }

      wa-qr-code {
        display: block;
        color: black;

        &::part(qr-code) {
          /* The component writes the size it draws at on the canvas itself, as
           * the least it may be too, which is wider than a phone. */
          display: block;
          min-width: 0 !important;
          min-height: 0 !important;
          height: auto;
        }
      }

      wa-textarea {
        &::part(textarea) {
          font-family: var(--wa-font-family-code);
          min-height: 2lh;
          white-space: pre;
        }
      }
      
      wa-copy-button.inset {
        /* align icon with textarea content area: 
         * details content padding + textarea padding - copy-button padding */
        position: absolute;
        inset-block-start: 
            calc(var(--wa-space-m) + var(--wa-form-control-padding-block) - 0.5em);
        inset-inline-end: 
            calc(var(--wa-space-m) + var(--wa-form-control-padding-inline) - 0.75em);
        
        &:not(:hover)::part(button) {
          /* It's transparent by default; may have text under it */
          background-color: var(--wa-form-control-background-color);
        }
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "share-dialog": ShareDialog;
  }
}
