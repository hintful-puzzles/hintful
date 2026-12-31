/**
 * The collection as a map: a country for each family, a cell for each puzzle,
 * and among them, paler, what the puzzles share. `npm run describe` lays it out
 * (`src/describe/catalog/map.ts`), so nothing here knows a game.
 *
 * It is another view of the home screen's list and obeys the same controls: a
 * puzzle they leave out is dimmed in its place, never moved, so a player learns
 * where things are. A puzzle's cell is a link to it, a country's title presses
 * its family's chip, and a pale cell shows which puzzles have what it names.
 */
import { SignalWatcher } from "@lit-labs/signals";
import { css, html, LitElement, nothing, svg } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { PuzzleFamily } from "../engine/contract/catalog.ts";
import type { MapCountry, MapShared, MapSpot } from "../engine/contract/catalog-map.ts";
import { catalogMap } from "../generated/catalog-map.ts";
import { cardData, familyLabel } from "../puzzle/main/catalog.ts";
import { puzzlePageUrl } from "../routing.ts";
import { isCardInProgress, isFavoriteCard, openedFrom } from "../store/cards.ts";
import { puzzleIconUrl } from "./puzzle-icon-url.ts";

export type FamilyPressEvent = CustomEvent<PuzzleFamily>;

const ICON = 62;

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

  /** The family whose chip is pressed, if any. */
  @property({ attribute: false })
  family: PuzzleFamily | null = null;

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
    return html`
      <p part="caption" aria-live="polite">${this.caption}</p>
      <div part="scroller">
        <svg viewBox="0 0 ${width} ${height}" role="group" aria-label="Map of the puzzles">
          ${countries.map((c) => this.renderCountry(c))}
          ${countries.map((c) => svg`<path class="border" d=${c.path}></path>`)}
          ${this.shared && svg`<path class="pressed" d=${this.shared.path}></path>`}
        </svg>
      </div>
    `;
  }

  private get caption(): string {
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

  private renderTitle({ family, title }: MapCountry) {
    const label = familyLabel(family);
    const press = () => {
      this.dispatchEvent(
        new CustomEvent<PuzzleFamily>("family-press", { detail: family }),
      );
    };
    return svg`<g
        class="cell title" role="button" tabindex="0" aria-label=${label}
        aria-pressed=${String(this.family === family)}
        @click=${press} @keydown=${pressing(press)}
      >
      <path d=${title.path}></path>
      ${centered(wrapped(label, Math.max(8, Math.floor(title.room / 16))), title, 30)}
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
    const lines = wrapped(card.name, 13);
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

    [part="caption"] {
      margin: 0 0 var(--wa-space-s);
      /* What it says changes, and the map below it must not move. */
      min-height: 1lh;
      @media (max-width: 64rem) {
        min-height: 3lh;
      }
      color: var(--app-color-text-quiet);
      font-size: var(--app-font-size-support);
    }

    /* A phone is too narrow for the whole of it to be read, so there it is
     * moved under the finger, within the page's column. */
    [part="scroller"] {
      overflow-x: auto;
    }

    svg {
      display: block;
      width: 100%;
      min-width: 64rem;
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

    .title[aria-pressed="true"] > path:first-child,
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
  interface HTMLElementEventMap {
    "family-press": FamilyPressEvent;
  }
}
