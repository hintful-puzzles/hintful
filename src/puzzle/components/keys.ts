import { consume } from "@lit/context";
import { SignalWatcher } from "@lit-labs/signals";
import { css, html, LitElement, nothing } from "lit";
import { customElement, eventOptions, property, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { distance } from "../../engine/board/plane.ts";
import { BLACK, textOn } from "../../engine/color/colors.ts";
import type { KeyLabel, KeyStatus, Point } from "../../engine/contract/types.ts";
import { PENCIL_MODE_BUTTON } from "../../engine/input/pointer.ts";
import { symbolPath } from "../../engine/render/symbols.ts";
import { cssColorToOKLCH, oklchToColor } from "../../utils/color.ts";
import { cssStackedButton, cssWATweaks } from "../../utils/css.ts";
import { puzzleContext } from "../main/contexts.ts";
import type { Puzzle } from "../main/puzzle.ts";
import { type KeyDrag, type KeyDragPhase, LIFT, svgOfCells } from "./key-drag.ts";

// Components
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/icon/icon.js";

interface LabelIcons {
  [label: string]: string;
}

/**
 * Stop a key press moving focus off the board.
 *
 * The board listens for `keydown` on **itself** (`view-interactive.ts`), so
 * whatever holds focus decides whether a physical key reaches the game. A
 * `mousedown` focuses the button it lands on, which left every keypad game in
 * the collection deaf to the keyboard from the first on-screen key a player
 * clicked until they clicked the board again — panel and keyboard are the same
 * input, and using one should not switch the other off.
 *
 * `mousedown` rather than `pointerdown`: iOS Safari generates a click from a
 * prevented `pointerdown` anyway, and a touch press is already answered on
 * `touchstart` by {@link PuzzleKeys.handleButtonPress}. Preventing the default
 * here suppresses the focus, not the click.
 */
function keepFocusOnTheBoard(event: MouseEvent): void {
  event.preventDefault();
}

/**
 * The Web Awesome tokens that paint a key in `fill`, with a readable label on
 * top of it.
 *
 * The ink is chosen by the fill, as the board's is on a piece of it: a palette
 * is authored per color scheme, and a fill light enough to take black text in
 * one scheme is not in the other. The same value borders the key, because a
 * default `wa-button` draws a transparent border and a pale fill against a
 * pale panel would otherwise have no edge at all.
 */
function swatchProperties(fill: string): string {
  const ink = textOn(oklchToColor(cssColorToOKLCH(fill))) === BLACK ? "black" : "white";
  return `--wa-color-fill-loud: ${fill}; --wa-color-on-loud: ${ink}; --swatch-edge: ${ink};`;
}

/** How far a pointer goes from a key, in CSS pixels, before it drags it. */
const DRAG_THRESHOLD = 8;

interface DraggedKey {
  readonly key: KeyLabel;
  /** The button the board is given (`KeyLabel.drag`). */
  readonly button: number;
  readonly pointerId: number;
  readonly from: Point;
  /** The key in hand before the drag, by its code, which it is again after. */
  pickedBefore: number | null;
  moving: boolean;
}

/** Whether a click came from no pointer: a keyboard's or a screen reader's. */
const unpointed = (event: Event): boolean =>
  event.type === "click" && (event as MouseEvent).detail === 0;

/** Whether a keypad declares its keys' rows (`KeyLabel.row`), and is drawn as
 * a keyboard. */
export function isKeyboard(keys: readonly KeyLabel[]): boolean {
  return keys.some((key) => key.row !== undefined);
}

/** A keyboard's keys, a list a row, in the order each row's keys were given. */
function keyboardRows(keys: readonly KeyLabel[]): KeyLabel[][] {
  const rows: KeyLabel[][] = [];
  for (const key of keys) {
    const row = key.row ?? 0;
    rows[row] = [...(rows[row] ?? []), key];
  }
  return rows;
}

/**
 * A virtual keyboard for the puzzle: the keys it is given, drawn as buttons
 * that send each key's code to the game. Which keys a game has, and when they
 * change, is `game-controls.ts`'s to know.
 */
@customElement("puzzle-keys")
export class PuzzleKeys extends SignalWatcher(LitElement) {
  @consume({ context: puzzleContext, subscribe: true })
  @state()
  private puzzle?: Puzzle;

  // Maps KeyLabel.label to wa-icon name
  static defaultLabelIcons: LabelIcons = {
    Borders: "key-borders",
    Clear: "key-clear",
    Marks: "key-marks",
    Hints: "key-hints",
  };

  @property({ type: Object })
  labelIcons: LabelIcons = PuzzleKeys.defaultLabelIcons;

  @property({ attribute: false })
  keys: readonly KeyLabel[] = [];

  /**
   * Lay the keys out as a grid of this many columns. `null` leaves them in
   * rows that wrap to the width they are given.
   */
  @property({ type: Number })
  columns: number | null = null;

  /** Write each key's label beside its icon: for a key that is a mode and not
   * a character, which a player has to be able to read. */
  @property({ type: Boolean, reflect: true })
  labeled = false;

  /** The key being dragged, or pressed and not yet let go. */
  private dragged: DraggedKey | null = null;

  /** The picture under the pointer while it is short of the board, which draws
   * the shape itself from there. */
  @state()
  private lifted: { readonly key: KeyLabel; readonly at: Point } | null = null;

  protected override render() {
    if (this.keys.length === 0) {
      return nothing;
    }

    const keyboard = isKeyboard(this.keys);
    const pictures = this.keys.some((key) => key.cells !== undefined);
    // Rows of equal keys, two of them where there is the width.
    const columns = this.columns ?? (pictures ? Math.ceil(this.keys.length / 2) : null);
    const groups = (keyboard ? keyboardRows(this.keys) : this.keyGroups(columns))
      .filter((keys) => keys.length > 0)
      .map(
        (keys) => html`
          <div
              part="group"
              style=${keyboard || columns === null ? nothing : `--columns: ${columns}`}
            >${keys.map(this.renderVirtualKey)}</div>`,
      );
    const layout = classMap({
      keyboard,
      rows: !keyboard && columns === null,
      grid: !keyboard && columns !== null,
      pictures,
    });

    // Activate virtual keys on touchstart for better responsiveness in rapid "typing".
    // But also handle click for keyboard activation (if a virtual key somehow gets focus).
    return html`
      <div
          part="base"
          class=${layout}
          @click=${this.handleButtonPress}
          @mousedown=${keepFocusOnTheBoard}
          @touchstart=${this.handleButtonPress}
          @pointerdown=${this.handlePointerDown}
          @pointermove=${this.handlePointerMove}
          @pointerup=${this.handlePointerEnd}
          @pointercancel=${this.handlePointerEnd}
        >${groups}${this.renderLifted()}</div>
    `;
  }

  /** Without rows, more than five keys divide into two equal groups, for
   * better wrapping. */
  private keyGroups(columns: number | null): KeyLabel[][] {
    const split =
      columns === null && this.keys.length > 5
        ? Math.floor(this.keys.length / 2)
        : this.keys.length;
    return [this.keys.slice(0, split), this.keys.slice(split)];
  }

  private renderVirtualKey = (key: KeyLabel) => {
    const label = key.label;
    const icon = this.labelIcons[label];
    const status = this.statusOf(key);
    const scored = status !== null && "swatch" in status ? status : null;
    const fill =
      scored?.look === "fill"
        ? this.paletteColor(scored.swatch)
        : key.cells === undefined
          ? this.swatchFill(key)
          : null;
    const disc = scored?.look === "disc" ? this.paletteColor(scored.swatch) : null;
    const mode = this.modeIn(key);
    const classes = classMap({
      single: !this.labeled && (icon || label.length === 1),
      stacked: this.labeled && Boolean(icon),
      wide: label.length > 1,
      swatch: fill !== null,
      symbol: key.symbol !== undefined,
      faint: status?.look === "faint",
      "mode-on": mode === true,
      picked: status?.look === "picked",
      picture: key.cells !== undefined,
    });
    // The state is part of the key's name, not an `aria-pressed`: `wa-button`
    // draws its own `<button>` and passes no `aria-pressed` on to it.
    const spoken = mode === null ? status?.spoken : mode ? "on" : "off";
    const state =
      spoken === undefined ? nothing : html`<span class="spoken">${spoken}</span>`;
    // Exclude virtual keys from keyboard navigation
    // (they're not helpful for a keyboard user).
    return html`
      <wa-button
          class=${classes}
          style=${fill === null ? nothing : swatchProperties(fill)}
          data-button=${key.button}
          tabindex="-1"
        >${this.faceOf(key, disc)}${state}</wa-button>
    `;
  };

  /** What is drawn on a key: its label or icon, over a `disc` of that color,
   * or small in the corner of its picture or its symbol. */
  private faceOf(key: KeyLabel, disc: string | null) {
    const icon = this.labelIcons[key.label];
    const text = !icon
      ? key.label
      : this.labeled
        ? html`<span class="stack">
            <wa-icon name=${icon}></wa-icon><span>${key.label}</span>
          </span>`
        : html`<wa-icon name=${icon} label=${key.label}></wa-icon>`;
    const corner = html`<span class="character">${text}</span>`;
    if (key.cells !== undefined) return html`${this.pictureOf(key)}${corner}`;
    if (key.symbol !== undefined)
      return html`<svg viewBox="-1 -1 2 2" aria-hidden="true"><path d=${symbolPath(key.symbol)}></path></svg
            >${corner}`;
    return disc === null
      ? text
      : html`<span class="disc" style=${swatchProperties(disc)}>${text}</span>`;
  }

  /** What the board has shown of this key's value, or `null`: read off the
   * game's own `keyStatus` through the `Puzzle`, never kept here. */
  private statusOf(key: KeyLabel): KeyStatus | null {
    return this.puzzle?.keyStatus.find((s) => s.button === key.button) ?? null;
  }

  /** The key's shape as it now lies, in its color. */
  private pictureOf(key: KeyLabel, lifted = false) {
    const cells = this.statusOf(key)?.cells ?? key.cells ?? [];
    return svgOfCells(cells, this.swatchFill(key) ?? "currentColor", lifted);
  }

  private renderLifted() {
    if (this.lifted === null) return nothing;
    const { key, at } = this.lifted;
    return html`<div class="lifted" style="left: ${at.x}px; top: ${at.y}px"
      >${this.pictureOf(key, true)}</div>`;
  }

  /** The key an event landed on. */
  private keyOf(event: Event): KeyLabel | null {
    if (!(event.target instanceof Element)) return null;
    const code = event.target.closest("[data-button]")?.getAttribute("data-button");
    return this.keys.find((key) => String(key.button) === code) ?? null;
  }

  private handlePointerDown(event: PointerEvent) {
    const key = this.keyOf(event);
    if (key?.drag === undefined || event.button !== 0 || this.dragged !== null) return;
    this.dragged = {
      key,
      button: key.drag,
      pointerId: event.pointerId,
      from: { x: event.clientX, y: event.clientY },
      pickedBefore: null,
      moving: false,
    };
    (event.target as Element).setPointerCapture(event.pointerId);
  }

  private handlePointerMove(event: PointerEvent) {
    const d = this.dragged;
    if (d?.pointerId !== event.pointerId) return;
    const at = { x: event.clientX, y: event.clientY };
    if (!d.moving) {
      if (distance(d.from, at) < DRAG_THRESHOLD) return;
      d.moving = true;
      // The board lays what is picked, so the key is, for the drag alone.
      const picked = this.puzzle?.keyStatus.find((s) => s.look === "picked") ?? null;
      if (picked?.button !== d.key.button) {
        d.pickedBefore = picked?.button ?? null;
        void this.puzzle?.processKey(d.key.button);
      }
      this.sendDrag(d, "press", event);
    }
    this.sendDrag(d, "move", event);
  }

  private handlePointerEnd(event: PointerEvent) {
    const d = this.dragged;
    if (d?.pointerId !== event.pointerId) return;
    this.dragged = null;
    const canceled = event.type === "pointercancel";
    if (d.moving) {
      this.sendDrag(d, canceled ? "cancel" : "release", event);
      if (d.pickedBefore !== null) void this.puzzle?.processKey(d.pickedBefore);
    } else if (!canceled) void this.puzzle?.processKey(d.key.button);
    this.lifted = null;
  }

  /** Tells the board of the drag, a finger's from clear above it, and shows
   * the picture there until the board does. */
  private sendDrag(d: DraggedKey, phase: KeyDragPhase, event: PointerEvent) {
    const at = {
      x: event.clientX,
      y: event.clientY - (event.pointerType === "touch" ? LIFT : 0),
    };
    const detail: KeyDrag = { phase, at, button: d.button, onBoard: false };
    this.dispatchEvent(
      new CustomEvent("puzzle-key-drag", { bubbles: true, composed: true, detail }),
    );
    this.lifted = detail.onBoard ? null : { key: d.key, at };
  }

  private paletteColor(index: number): string | null {
    return this.puzzle?.palette[index] ?? null;
  }

  /**
   * The CSS color a key with a `swatch` is painted in, or `null` for an
   * ordinary key.
   *
   * Read off `puzzle.palette` — the very array the canvas is painted from —
   * so a key cannot drift from the board when the color scheme flips. Before
   * the first palette arrives the key renders plain rather than guessing.
   */
  private swatchFill(key: KeyLabel): string | null {
    if (key.swatch === undefined) return null;
    return this.puzzle?.palette[key.swatch] ?? null;
  }

  /**
   * Whether the mode a key toggles is on, or `null` for a key that types.
   *
   * Read off the game's own `Ui` through `puzzle.pencilMode`, never kept here:
   * a right press, the P shortcut and Right-click mode flip the mode without
   * this key, and a copy would show the mode as the key last left it.
   */
  private modeIn(key: KeyLabel): boolean | null {
    if (key.button !== PENCIL_MODE_BUTTON) return null;
    return this.puzzle?.pencilMode ?? false;
  }

  @eventOptions({ passive: false })
  private async handleButtonPress(event: PointerEvent | TouchEvent) {
    // Delegated listener for both touchstart and click events.
    // (On touch devices, preventDefault on touchstart will avoid a later click event.
    // This must be installed on touchstart rather than pointerdown, because it's
    // impossible on iOS Safari to prevent a pointerdown from generating a click.)
    // An `Element` and not an `HTMLElement`: a color's symbol is an SVG.
    if (!(event.target instanceof Element)) {
      return;
    }
    // A key that drags is pressed as its pointer lets go, unless no pointer
    // pressed it.
    if (this.keyOf(event)?.drag !== undefined && !unpointed(event)) return;
    const target = event.target.closest("[data-button]");
    const dataButton = target?.getAttribute("data-button") ?? null;
    if (dataButton !== null) {
      event.preventDefault();
      const button = Number.parseInt(dataButton, 10);
      if (!Number.isNaN(button)) {
        await this.puzzle?.processKey(button);
      } else if (!import.meta.env.PROD) {
        throw new Error(`Invalid data-button="${dataButton}"`);
      }
    }
  }

  static override styles = [
    cssWATweaks,
    cssStackedButton,
    css`
      :host {
        display: contents;
      }
      
      [part~="base"] {
        --gap: var(--wa-space-s);

        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: var(--gap);
      }
  
      [part~="group"] {
        display: flex;
        gap: var(--gap);
      }

      /* A labeled key fills the width it is given, as a button beside it
       * does. */
      :host([labeled]) [part~="base"],
      :host([labeled]) [part~="group"] {
        display: grid;
        justify-content: stretch;
      }
      :host([labeled]) wa-button {
        width: 100%;
      }

      .grid [part~="group"] {
        display: grid;
        grid-template-columns: repeat(var(--columns), auto);
        justify-content: center;
      }
  
      .single {
        /* Make all single-char buttons the same width, for uniform layout.
         * (This cheats the horizontal padding just a bit.) */
        width: var(--wa-form-control-height);
      }

      /* A keyboard: a line a row, never wrapped, ten keys of the usual size
       * wide where there is room (a side column takes its content's width),
       * and shrinking with the width where there is not, so a phone fits ten
       * to a row. */
      .keyboard {
        --gap: var(--wa-space-2xs);
        --key: var(--wa-form-control-height);

        flex-direction: column;
        flex-wrap: nowrap;
        align-items: stretch;
        width: calc(10 * var(--key) + 9 * var(--gap));
        max-width: 100%;
      }
      .keyboard [part~="group"] {
        justify-content: center;
      }
      .keyboard wa-button {
        flex: 1 1 0;
        min-width: 0;
        max-width: var(--key);
      }
      .keyboard wa-button::part(base) {
        padding-inline: 0;
      }
      .keyboard .single {
        width: auto;
      }
      .keyboard .wide {
        flex-grow: 1.5;
        max-width: calc(1.5 * var(--key));
      }
      /* The label alone: a key's height is in ems of its own font. */
      .keyboard .wide::part(label) {
        font-size: var(--wa-font-size-xs);
      }

      /* A value the board has scored somewhere in it: a disc behind the
       * label, as the board draws one. */
      .disc {
        display: inline-grid;
        place-items: center;
        width: 1.6em;
        height: 1.6em;
        border-radius: 50%;
        background-color: var(--wa-color-fill-loud);
        color: var(--wa-color-on-loud);
      }

      /* A value the board has shown is not there: faint, as the board's ink
       * for it is. */
      .faint::part(label) {
        opacity: 0.35;
      }

      .swatch::part(base) {
        /* A default wa-button's border is transparent; a key painted in a pale
         * board color needs an edge to read as a key. */
        border-color: var(--swatch-edge);
      }

      /* Keys that are pictures share the width, so that every one is in view
       * on a phone. */
      .pictures [part~="group"] {
        --gap: var(--wa-space-2xs);

        grid-template-columns: repeat(var(--columns), minmax(0, 3.5rem));
      }
      .pictures.pictures {
        flex: 1 1 100%;
        flex-direction: column;
      }
      .pictures wa-button {
        width: 100%;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }
      .pictures .single {
        width: 100%;
      }
      .pictures .single::part(base) {
        width: 100%;
      }
      .pictures .single wa-icon {
        font-size: 1.75rem;
      }
      .pictures wa-button::part(base) {
        height: 3rem;
        padding-inline: 0;
      }
      .picture {
        position: relative;
        touch-action: none;
      }
      .picture svg,
      .lifted svg {
        display: block;
        stroke: currentColor;
      }
      .picture .character {
        inset-block-start: 0.1em;
        inset-inline-end: 0.3em;
      }
      .picked::part(base) {
        outline: 3px solid var(--wa-color-brand-fill-loud);
        outline-offset: -3px;
        background-color: var(--wa-color-brand-fill-normal);
      }
      .lifted {
        position: fixed;
        z-index: 10;
        translate: -50% -50%;
        pointer-events: none;
      }

      /* A color's symbol, as the board draws it, and in the corner the
       * character that types it. */
      .symbol {
        position: relative;
      }
      .symbol svg {
        width: 1.15em;
        height: 1.15em;
        fill: currentColor;
      }
      .character {
        position: absolute;
        inset-block-start: 0.15em;
        inset-inline-end: 0.35em;
        font-size: 0.65em;
        line-height: 1.2;
        text-transform: uppercase;
      }

      /* A mode in force changes what every tap on the board does, so it is
       * filled as the bar's Right-click mode is. */
      .mode-on::part(base) {
        background-color: var(--wa-color-brand-fill-loud);
        border-color: var(--wa-color-brand-fill-loud);
        color: var(--wa-color-brand-on-loud);
      }

      /* Read out and not drawn: the fill shows the same thing. */
      .spoken {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      
      wa-button {
        /* Disable double-tap to zoom on keys that might be tapped quickly.
         * (Ineffective in iOS Safari; see preventDoubleTapZoomOnButtons.) */
        touch-action: pinch-zoom;
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "puzzle-keys": PuzzleKeys;
  }
}
