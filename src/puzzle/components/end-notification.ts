import { consume } from "@lit/context";
import { SignalWatcher } from "@lit-labs/signals";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { animateWithClass } from "../../utils/animation.ts";
import { cssWATweaks } from "../../utils/css.ts";
import { sleep } from "../../utils/timing.ts";
import { puzzleContext } from "../main/contexts.ts";
import { dealNewGame } from "../main/deal-actions.ts";
import { movesAgainstTarget } from "../main/move-target.ts";
import type { Puzzle } from "../main/puzzle.ts";
import { formatElapsed } from "../main/timer.ts";

// Register components
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/icon/icon.js";

function hash(s: string): number {
  // Simple but effective hash based on Java's String.hashCode()
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = ((hash << 5) - hash + s.charCodeAt(i)) & 0xffffffff;
  }
  return hash;
}

function pick<T>(array: ReadonlyArray<T>, index: number): T {
  return array[Math.abs(index) % array.length];
}

/** How a board was finished, in `how`: a time, or so many moves. */
const finishedIn = (how: string, assisted: boolean): string =>
  assisted ? `Finished in ${how}, with help` : `Solved in ${how}`;

@customElement("puzzle-end-notification")
export class PuzzleEndNotification extends SignalWatcher(LitElement) {
  @consume({ context: puzzleContext, subscribe: true })
  @state()
  private puzzle?: Puzzle;

  // Delay between puzzle's own flash and our animation (msec)
  @property({ type: Number })
  delay = 100;

  @property({ type: Boolean, reflect: true })
  get open(): boolean {
    return this.dialog?.open ?? false;
  }
  set open(value: boolean) {
    if (value) {
      void this.show();
    } else {
      void this.hide();
    }
  }

  // Whether the dialog should be open, ignoring running animations.
  // (So false while the hide animation is running, unlike this.open.)
  private wantsOpen = false;

  @query("dialog")
  private dialog?: HTMLDialogElement;

  protected override render() {
    if (!this.puzzle || this.puzzle.status === "ongoing") {
      return;
    }

    // Use game id to select a "random" but fixed message
    // (so the same game generates the same message on repeated solves).
    const hashCode = hash(this.puzzle.currentGameId ?? "unknown");
    let message: string;
    const actions = [
      html`
        <wa-button autofocus variant="brand" @click=${this.newGame}>
          <wa-icon slot="start" name="new-game"></wa-icon>
          New game
        </wa-button>
      `,
    ];

    switch (this.puzzle.status) {
      case "solved":
        message = pick(PuzzleEndNotification.solvedMessages, hashCode);
        // Over the target is solved all the same, and is not that.
        if (message === "Perfect!" && this.overTarget) message = "Solved!";
        actions.push(html`<slot name="extra-actions-solved"></slot>`);
        break;

      case "solved-with-help":
        message = "What’s next?";
        actions.push(html`<slot name="extra-actions-solved"></slot>`);
        break;

      case "lost":
        message = pick(PuzzleEndNotification.lostMessages, hashCode);
        actions.push(...this.renderLostActions());
        actions.push(html`<slot name="extra-actions-lost"></slot>`);
        break;
    }

    actions.push(html`<slot name="extra-actions"></slot>`);

    return html`
      <dialog
          part="dialog"
          class=${this.puzzle.status}
          aria-labelledby="message"
          @cancel=${this.handleDialogCancel}
          @click=${this.handleDialogClick}
      >
        <div part="header">
          <div part="message" id="message">${message}${this.renderTime()}${this.renderMoves()}</div>
          <wa-button part="dismiss" appearance="plain" @click=${this.handleDismissClick}>
            <wa-icon library="system" name="xmark" variant="solid" label="Close"></wa-icon>
          </wa-button>
        </div>
        <div part="footer">
          <div part="actions">${actions}</div>
        </div>
      </dialog>
    `;
  }

  /**
   * The solve time, for a player who has the timer on. **Help is said beside
   * it**: a time reached with the app's help is still the player's time,
   * but presenting it bare would claim something it is not.
   */
  private renderTime() {
    const timer = this.puzzle?.timer ?? null;
    if (timer === null || this.puzzle?.status === "lost") return nothing;
    return html`<div part="time">
      ${finishedIn(formatElapsed(timer.seconds), timer.assisted)}
    </div>`;
  }

  private get overTarget(): boolean {
    const moves = this.puzzle?.moves ?? null;
    return moves !== null && moves.count > moves.target.moves;
  }

  /** The moves made against the board's target, for a player who has that on.
   * The time above it has said whether there was help. */
  private renderMoves() {
    const moves = this.puzzle?.moves ?? null;
    if (moves === null || this.puzzle?.status === "lost") return nothing;
    const made = movesAgainstTarget(moves);
    return html`<div part="moves">
      ${this.puzzle?.timer ? made : finishedIn(made, moves.assisted)}
    </div>`;
  }

  /** What the engine's refusal on a lost board says to do: Solve refuses there,
   * so it is not offered. */
  private renderLostActions() {
    const actions = [
      html`
        <wa-button @click=${this.restartGame}>
          <wa-icon slot="start" name="restart-game"></wa-icon>
          Start over
        </wa-button>
      `,
    ];
    if (this.puzzle?.canUndo) {
      actions.push(html`
        <wa-button @click=${this.undo}>
          <wa-icon slot="start" name="undo"></wa-icon>
          Undo
        </wa-button>
      `);
    }
    return actions;
  }

  protected override updated() {
    void this.showWhenQuiet();
  }

  private async showWhenQuiet() {
    // Show the dialog once it's in the DOM (rendering it open would skip the
    // show animation), after any game animation or flash has finished.
    await sleep(10); // ensure timer start notification arrives from worker
    await Promise.all([this.updateComplete, this.puzzle?.timerComplete]);
    await sleep(this.delay); // brief break between animations
    if (this.isConnected && this.dialog && !this.wantsOpen) {
      await this.show();
    }
  }

  private async handleDialogCancel(event: Event) {
    // User pressed Esc key. We want to run our animation before closing.
    event.preventDefault();
    await this.hide();
  }

  private async handleDialogClick(event: MouseEvent) {
    // Could be click on backdrop pseudo-element, dialog proper,
    // or child of dialog. Dismiss only on backdrop clicks.
    if (event.target === this.dialog) {
      const { clientX, clientY } = event;
      const { top, bottom, left, right } = this.dialog.getBoundingClientRect();
      const inClientRect =
        clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
      if (!inClientRect) {
        await this.hide();
      }
    }
  }

  private async handleDismissClick() {
    await this.hide();
  }

  async show() {
    if (this.dialog && !this.wantsOpen) {
      this.wantsOpen = true;
      this.dialog.showModal();
      const autofocus = this.dialog.querySelector("[autofocus]");
      if (autofocus instanceof HTMLElement && typeof autofocus.focus === "function") {
        autofocus.focus();
      }
      return animateWithClass(this.dialog, "show");
    }
  }

  async hide() {
    if (this.dialog?.open && this.wantsOpen) {
      this.wantsOpen = false;
      await animateWithClass(this.dialog, "hide");
      if (!this.wantsOpen) {
        this.dialog?.close();
      }
    }
  }

  private async newGame() {
    await this.hide();
    if (this.puzzle) await dealNewGame(this.puzzle);
  }

  private async undo() {
    await this.hide();
    await this.puzzle?.undo();
  }

  private async restartGame() {
    await this.hide();
    await this.puzzle?.restartGame();
  }

  static solvedMessages = [
    "Awesome!",
    "Brilliant!",
    "Clever!",
    "Complete!",
    "Genius!",
    "Good job!",
    "Nice work!",
    "Outstanding!",
    "Perfect!",
    "Solved!",
    "Splendid!",
    "Success!",
    "Superb!",
    "Victory!",
    "Way to go!",
    "Well done!",
    "Woo hoo!",
    "You got it!",
  ] as const;

  static lostMessages = ["Can’t go on from here"] as const;

  static override styles = [
    cssWATweaks,
    css`
      :host {
        display: contents;

        --width: min(calc(100vw - 2 * var(--wa-space-l)), 25rem);
        --padding: var(--wa-space-l);
        --show-duration: 200ms;
        --hide-duration: 200ms;
        --opacity: 1; /* Overrides dialog and backdrop, e.g., for stacking dialogs */
      }
      
      * {
        box-sizing: border-box;
      }
      
      dialog:focus:not(:focus-visible) {
        outline: none;
      }
      dialog:focus-visible {
        /* Inset the focus ring so it doesn't compete with the backdrop shadow */
        outline: var(--wa-focus-ring);
        outline-offset: calc(-1 * (var(--wa-focus-ring-offset) + var(--wa-focus-ring-width)));
      }
      
      dialog[open] {
        display: flex;
        flex-direction: column;
        inline-size: var(--width);
        max-inline-size: calc(100% - var(--wa-space-2xl));
        max-block-size: calc(100% - var(--wa-space-2xl));

        /* Ensure there's enough vertical padding for phones 
         * with non-updating vh (e.g. iOS Safari) */
        @media screen and (max-width: 420px) {
          max-block-size: min(80vh, calc(100% - var(--wa-space-2xl)));
          max-block-size: min(80dvh, calc(100% - var(--wa-space-2xl)));
        }
        
        background-color: var(--wa-color-surface-raised);
        border-radius: var(--wa-panel-border-radius);
        border: none;
        box-shadow: var(--wa-shadow-l);
        margin: auto;

        padding: var(--padding);
        gap: var(--padding);
      }
      
      dialog[open]::backdrop {
        /* (Fallback rgb() is technically unnecessary here as of Safari 17.4.) */
        background-color: var(--wa-color-overlay-modal, rgb(0 0 0 / 0.25));
      }
      
      dialog[open], dialog[open]::backdrop {
        opacity: var(--opacity);
        transition: opacity var(--wa-transition-normal) var(--wa-transition-easing);
      }
      
      [part~="header"] {
        display: flex;
        align-items: center;
        gap: var(--wa-space-m);
      }
      [part~="message"] {
        flex: 1 1 auto;
        font-size: var(--wa-font-size-l);
        font-weight: var(--wa-font-weight-semibold);
        line-height: var(--wa-line-height-condensed);
      }
      [part~="time"],
      [part~="moves"] {
        margin-block-start: var(--wa-space-2xs);
        font-size: var(--wa-font-size-s);
        font-weight: var(--wa-font-weight-normal);
        color: var(--wa-color-text-quiet);
        font-variant-numeric: tabular-nums;
      }
      [part~="dismiss"] {
        margin: calc(-1 * var(--wa-space-xs));
        &::part(base) {
          padding: var(--wa-space-xs);
          height: auto;
          width: auto;
        }
      }
      [part~="footer"] {
        /* Stretch to full available width */
        display: flex;
        align-items: center;
        justify-content: center;
      }
      [part~="actions"] {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        justify-content: center;
        align-items: center;
        gap: var(--wa-space-s);
        
        inline-size: fit-content;

        /* Single, non-stretched column when narrow */
        container-type: inline-size;
        @container (max-inline-size: 26em) {
          grid-template-columns: auto;
        }
      }
      
      wa-button::part(label) {
        /* Align action button icons at left.
         * No way to target ::slotted(wa-button)::part(label),
         * so this must be repeated in the parent for slotted buttons. */
        flex: 1 1 auto;
        text-align: center;
      }

      dialog.show {
        animation: scale-in var(--show-duration) ease forwards;
        &::backdrop {
          animation: fade-in var(--show-duration) ease forwards;
        }
      }
      dialog.hide {
        animation: scale-in var(--hide-duration) ease reverse forwards;
        &::backdrop {
          animation: fade-in var(--hide-duration) ease reverse forwards;
        }
      }

      @media (prefers-reduced-motion: no-preference) {
        /* Longer, flashier animation on the dialog itself */
        dialog.show {
          animation: swoop-in 500ms ease forwards;
        }
        dialog.hide {
          animation: drop-out 300ms ease forwards;
        }
      }
      
      @keyframes fade-in {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }
      
      @keyframes scale-in {
        from {
          opacity: 0;
          scale: 0.8;
        }
        to {
          opacity: 1;
          scale: 1;
        }
      }

      @keyframes swoop-in {
        from {
          opacity: 0;
          scale: 0.2;
          translate: 0 calc(-50vh + 50%);
        }
        30% {
          translate: 0 calc(-50vh + 50% - var(--wa-space-l));
        }
        70% {
          translate: 0 var(--wa-space-m);
          scale: 1;
        }
        85% {
          opacity: 1;
          scale: 1.03;
          translate: 0 0;
        }
        to {
          scale: 1;
        }
      }
      
      @keyframes drop-out {
        from {
          opacity: 1;
          scale: 1;
          translate: 0 0;
        }
        30% {
          opacity: 1;
          translate: 0 calc(-1 * var(--wa-space-xl));
        }
        to {
          scale: 0.4;
          opacity: 0;
          translate: 0 50%;
        }
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "puzzle-end-notification": PuzzleEndNotification;
  }
}
