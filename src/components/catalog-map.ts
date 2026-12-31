/**
 * The collection as a map: a country for each family, a cell for each puzzle,
 * and among them, paler, what the puzzles share. `npm run describe` lays it out
 * (`src/describe/catalog/map.ts`), so nothing here knows a game.
 *
 * It is another view of the home screen's list and obeys its filters: a
 * puzzle they leave out is dimmed in its place, never moved, so a player learns
 * where things are. A puzzle's cell is a link to it, and a pale cell shows which
 * puzzles have what it names.
 *
 * Where there is no room to read it whole, it opens as the countries and their
 * names alone, and pressing one shows the map with that country as wide as the
 * window. Which one is kept in the history entry, so Back shows the whole again
 * and coming back from a puzzle shows the country it was opened from.
 */
import { SignalWatcher } from "@lit-labs/signals";
import { css, html, LitElement, nothing, svg } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import type { MapCountry, MapShared, MapSpot } from "../engine/contract/catalog-map.ts";
import { catalogMap } from "../generated/catalog-map.ts";
import { cardData, familyLabel } from "../puzzle/main/catalog.ts";
import { puzzlePageUrl } from "../routing.ts";
import { isCardInProgress, isFavoriteCard, openedFrom } from "../store/cards.ts";
import { puzzleIconUrl } from "./puzzle-icon-url.ts";

const ICON = 62;

/** The narrowest the whole map can be read at, in pixels. */
const READABLE = 1024;

/** The room left at each side of a country shown as wide as the window, as a
 * share of its width. */
const MARGIN = 0.03;

/** The history entry's key for the country shown. */
const SHOWN = "mapCountry";

const entryState = (): Record<string, unknown> => ({ ...window.history.state });

const shownInHistory = (): MapCountry | null =>
  catalogMap.countries.find((c) => c.family === entryState()[SHOWN]) ?? null;

/** `text` in lines of at most `most` letters, a longer word on its own. */
function wrapped(text: string, most: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const longer = `${lines.at(-1)} ${word}`;
    if (lines.length > 0 && longer.length <= most) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

const written = (lines: readonly string[], x: number, first: number, step: number) =>
  lines.map((line, i) => svg`<text x=${x} y=${first + i * step}>${line}</text>`);

/** `lines` centered on a cell's middle. */
const centered = (lines: readonly string[], at: MapSpot, step: number) =>
  written(lines, at.x, at.y + step * (0.32 - (lines.length - 1) / 2), step);

/** Enter and Space press what is a button by its role alone. */
const pressing = (press: () => void) => (event: KeyboardEvent) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  press();
};

@customElement("catalog-map")
export class CatalogMapView extends SignalWatcher(LitElement) {
  /** The cards the home screen's controls leave in. */
  @property({ attribute: false })
  listed: readonly string[] = [];

  /** Too narrow for the whole map to be read. */
  @state()
  private narrow = false;

  /** The country a narrow window shows close up; none is all of them. */
  @state()
  private shown: MapCountry | null = null;

  @query("[part=scroller]")
  private scroller!: HTMLElement;

  private readonly resized = new ResizeObserver(() => {
    this.measure();
  });

  private measure() {
    this.narrow = this.clientWidth > 0 && this.clientWidth < READABLE;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.shown = shownInHistory();
    this.measure();
    this.resized.observe(this);
    window.addEventListener("popstate", this.followHistory);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.resized.disconnect();
    window.removeEventListener("popstate", this.followHistory);
    // The list is shown instead, where Back has nothing to undo.
    if (shownInHistory() !== null) window.history.back();
  }

  private readonly followHistory = () => {
    const shown = shownInHistory();
    if (shown === this.shown) return;
    this.shown = shown;
    this.shared = null;
  };

  private show(country: MapCountry) {
    window.history.pushState({ ...entryState(), [SHOWN]: country.family }, "");
    this.shown = country;
  }

  /** Scrolls to the country just shown, and grows it from where it was. */
  protected override updated(changed: Map<PropertyKey, unknown>) {
    if (!changed.has("shown") && !changed.has("narrow")) return;
    if (!this.narrow || this.shown === null) return;
    const { x, y, width } = this.shown.box;
    const { clientWidth } = this.scroller;
    const scale = this.closeUpWidth(this.shown) / catalogMap.width;
    this.scroller.style.setProperty("--shown-top", `${y * scale}px`);
    this.renderRoot.querySelector("[part=top]")?.scrollIntoView({ block: "start" });
    this.scroller.scrollLeft = (x - width * MARGIN) * scale;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const before = clientWidth / catalogMap.width / scale;
    this.scroller.querySelector("svg")?.animate(
      [
        {
          transformOrigin: `${(x + width / 2) * scale}px ${y * scale}px`,
          transform: `scale(${before})`,
          opacity: 0.4,
        },
        {
          transformOrigin: `${(x + width / 2) * scale}px ${y * scale}px`,
          transform: "none",
          opacity: 1,
        },
      ],
      { duration: 260, easing: "ease-out" },
    );
  }

  /** How wide the map is where `country` is as wide as the window. */
  private closeUpWidth({ box }: MapCountry): number {
    return (this.clientWidth * catalogMap.width) / (box.width * (1 + 2 * MARGIN));
  }

  /** The pale cell that is pressed, if any. */
  @state()
  private shared: MapShared | null = null;

  private isLit(puzzleId: string): boolean {
    return (
      this.listed.includes(puzzleId) &&
      (this.shared === null || this.shared.users.includes(puzzleId))
    );
  }

  protected override render() {
    const { width, height, countries } = catalogMap;
    const whole = this.narrow && this.shown === null;
    const closeUp = this.narrow ? this.shown : null;
    return html`
      <div part=${closeUp ? "bar close-up" : "bar"}>
        ${
          closeUp &&
          html`<button part="back" type="button" @click=${() => window.history.back()}>
            Whole map
          </button>`
        }
        <p part="caption" aria-live="polite">${this.caption}</p>
      </div>
      <div part="scroller">
        <div part="top"></div>
        <svg
            viewBox="0 0 ${width} ${height}" role="group" aria-label="Map of the puzzles"
            style=${closeUp ? `width: ${this.closeUpWidth(closeUp)}px` : ""}
        >
          ${countries.map((c) => (whole ? this.renderWhole(c) : this.renderCountry(c)))}
          ${countries.map((c) => svg`<path class="border" d=${c.path}></path>`)}
          ${!whole && this.shared && svg`<path class="pressed" d=${this.shared.path}></path>`}
        </svg>
      </div>
    `;
  }

  private get caption(): string {
    if (this.narrow && this.shown === null)
      return "Press a kind of puzzle to see its puzzles.";
    if (this.shared === null)
      return "Each color is a kind of puzzle. The pale cells are what puzzles have in common: press one to see which.";
    const names = this.shared.users.map((id) => cardData(id)?.name ?? id);
    return `${this.shared.label}: ${new Intl.ListFormat("en").format(names)}.`;
  }

  private renderCountry(country: MapCountry) {
    return svg`<g class="country" style="--family: var(--app-family-${country.family})">
      ${this.renderTitle(country)}
      ${country.shared.map((s) => this.renderShared(s))}
      ${country.cards.map((c) => this.renderCard(c.id, c))}
    </g>`;
  }

  /** A country as its name alone, with how many of its puzzles the home
   * screen's controls leave in where they leave some out. */
  private renderWhole(country: MapCountry) {
    const { family, cards } = country;
    const label = familyLabel(family);
    const left = cards.filter(({ id }) => this.listed.includes(id)).length;
    const some = left < cards.length;
    const name = label.replace("& ", "&\u00a0").split(" ");
    const lines = [...name, ...(some && left > 0 ? [String(left)] : [])];
    // As large as the longest word leaves room for, at a letter's usual width.
    const longest = Math.max(...name.map((word) => word.length));
    const size = Math.min(72, Math.floor(country.room / (longest * 0.58)));
    return svg`<g
        class="cell whole ${left > 0 ? "" : "dimmed"}"
        style="--family: var(--app-family-${family}); font-size: ${size}px"
        role="button" tabindex="0"
        aria-label=${some ? `${label}, ${left}` : label}
        @click=${() => this.show(country)} @keydown=${pressing(() => this.show(country))}
      >
      <path d=${country.path}></path>
      ${centered(lines, country, size * 1.1)}
    </g>`;
  }

  private renderTitle({ family, title }: MapCountry) {
    const most = Math.max(8, Math.floor(title.room / 16));
    return svg`<g class="title">
      <path d=${title.path}></path>
      ${centered(wrapped(familyLabel(family), most), title, 30)}
    </g>`;
  }

  private renderShared(shared: MapShared) {
    const pressed = this.shared === shared;
    const press = () => {
      this.shared = pressed ? null : shared;
    };
    const most = Math.max(8, Math.min(14, Math.floor(shared.room / 8.6)));
    return svg`<g
        class="cell shared" role="button" tabindex="0" aria-label=${shared.label}
        aria-pressed=${String(pressed)}
        @click=${press} @keydown=${pressing(press)}
      >
      <path d=${shared.path}></path>
      ${centered(wrapped(shared.label, most), shared, 17)}
    </g>`;
  }

  private renderCard(puzzleId: string, at: MapSpot) {
    const card = cardData(puzzleId);
    if (card === null) return nothing;
    // As many letters to a line as its cell has room for, at their usual width.
    const lines = wrapped(card.name, Math.min(13, Math.floor(at.room / 10)));
    const top = at.y - 40 - (lines.length - 1) * 9;
    const left = at.x - ICON / 2;
    return svg`<a
        class="cell card ${this.isLit(puzzleId) ? "" : "dimmed"}"
        data-puzzle=${puzzleId}
        href=${puzzlePageUrl({ puzzleId: openedFrom(puzzleId) }).toString()}
      >
      <title>${card.objective}</title>
      <path d=${at.path}></path>
      <image
        href=${puzzleIconUrl(puzzleId, 128)} x=${left} y=${top}
        width=${ICON} height=${ICON}
      ></image>
      ${written(lines, at.x, top + ICON + 18, 19)}
      ${this.renderMarks(puzzleId, left + ICON, top)}
    </a>`;
  }

  /** What the list marks a row with: a game in progress, and a favorite. */
  private renderMarks(puzzleId: string, x: number, y: number) {
    return [
      isCardInProgress(puzzleId)
        ? svg`<path class="in-progress" d="M${x - 8} ${y - 9}l18 10l-18 10z"><title>Game in progress</title></path>`
        : nothing,
      isFavoriteCard(puzzleId)
        ? svg`<path class="favorite" d="M${x + 1} ${y + ICON + 3}c-18 -12 -11 -23 -5 -23c3 0 5 3 5 4c0 -1 2 -4 5 -4c6 0 13 11 -5 23z"><title>Favorite</title></path>`
        : nothing,
    ];
  }

  static override styles = css`
    :host {
      display: block;
    }

    [part~="bar"] {
      display: flex;
      align-items: center;
      gap: var(--wa-space-s);
      margin-block-end: var(--wa-space-s);
      /* What the caption says changes, and the map below it must not move. */
      min-height: 2lh;
    }

    /* Stays in reach under the page's own header, since it holds the way out. */
    [part~="close-up"] {
      position: sticky;
      top: var(--app-header-height, 0);
      z-index: 1;
      padding-block: var(--wa-space-2xs);
      background: var(--app-color-ground);
    }

    [part="caption"] {
      margin: 0;
      color: var(--app-color-text-quiet);
      font-size: var(--app-font-size-support);
    }

    [part="back"] {
      flex: none;
      min-height: 2.75rem;
      padding-inline: var(--wa-space-m);
      border: 1px solid var(--app-color-link);
      border-radius: var(--wa-border-radius-m);
      background: none;
      color: var(--app-color-link);
      font: inherit;
      cursor: pointer;
    }

    /* A country shown close up has its neighbors beside it, to be moved to
     * within the page's column. */
    [part="scroller"] {
      position: relative;
      overflow-x: auto;
    }

    /* Where the country shown begins, for the page to be scrolled to. */
    [part="top"] {
      position: absolute;
      inset-block-start: var(--shown-top, 0);
      width: 1px;
      height: 1px;
      scroll-margin-block-start: calc(var(--app-header-height, 0px) + 5.5rem);
    }

    svg {
      display: block;
      width: 100%;
      height: auto;
    }

    text {
      fill: var(--app-color-text);
      text-anchor: middle;
      pointer-events: none;
    }

    path {
      fill: var(--family);
      stroke: var(--app-color-ground);
      stroke-width: 2;
    }

    .border {
      fill: none;
      stroke-width: 9;
      stroke-linejoin: round;
      pointer-events: none;
    }

    .whole text {
      font-weight: var(--wa-font-weight-bold);
    }

    .cell {
      cursor: pointer;
      outline: none;
      transition: opacity var(--wa-transition-fast) var(--wa-transition-easing);
      @media (prefers-reduced-motion: reduce) {
        transition: none;
      }
    }

    .title text {
      font-size: 28px;
      font-weight: var(--wa-font-weight-bold);
    }

    .shared {
      text {
        font-size: 15px;
      }
      path {
        fill: color-mix(in oklab, var(--family) 38%, var(--app-color-ground));
      }
    }

    .card {
      text {
        font-size: 18px;
        font-weight: var(--wa-font-weight-semibold);
      }
      image {
        clip-path: inset(0 round 8px);
      }
      .in-progress {
        fill: var(--app-color-link);
      }
      .favorite {
        fill: var(--app-color-text-secondary);
      }
    }

    .dimmed {
      opacity: 0.22;
    }

    /* Drawn last, or the neighbors drawn after it would cover its edge. */
    .pressed {
      fill: none;
      stroke: var(--app-color-link);
      stroke-width: 6;
      pointer-events: none;
    }

    .cell:focus-visible > path:first-of-type {
      stroke: var(--app-color-link);
      stroke-width: 6;
    }

    @media (hover: hover) {
      .cell:hover > path:first-of-type {
        fill: color-mix(in oklab, var(--family) 85%, var(--app-color-link));
      }
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "catalog-map": CatalogMapView;
  }
}
