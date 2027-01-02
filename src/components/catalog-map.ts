/**
 * The collection as a map: a country for each family, a cell for each puzzle,
 * and among them, paler, what the puzzles share. `npm run describe` lays it out
 * (`src/describe/catalog/map.ts`), so nothing here knows a game.
 *
 * It is another view of the home screen's list and obeys its filters: a
 * puzzle they leave out is dimmed in its place, never moved, so a player learns
 * where things are. Pressing a puzzle shows what it shares, and pressing a pale
 * cell which puzzles have what it names, so a player goes from one puzzle to
 * others like it. The cell of the puzzle pressed turns into its Play button, so a
 * second press plays it, as the line above the map does; it is a link still, for
 * a new tab.
 *
 * Where there is no room to read it whole, it opens as the countries and their
 * names alone, and pressing one shows the map with that country as wide as the
 * window. Which one is kept in the history entry, so Back shows the whole again
 * and coming back from a puzzle shows the country it was opened from. What is
 * pressed is kept there too, for coming back to it.
 */
import { SignalWatcher } from "@lit-labs/signals";
import { css, html, LitElement, nothing, svg } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import type { MapCountry, MapShared, MapSpot } from "../engine/contract/catalog-map.ts";
import { catalogMap } from "../generated/catalog-map.ts";
import { cardData, familyLabel } from "../puzzle/main/catalog.ts";
import { puzzlePageUrl } from "../routing.ts";
import { isCardInProgress, isFavoriteCard, openedFrom } from "../store/cards.ts";
import {
  type Content,
  type Fitted,
  type FittedLine,
  fitInside,
  widthOf,
} from "./cell-fit.ts";
import { puzzleIconUrl } from "./puzzle-icon-url.ts";

/** The sides of a puzzle's picture, in the map's units: the first, unless its
 * name would then not fit its cell. */
const PICTURES = [62, 56, 50];

/** The narrowest the whole map can be read at, in pixels. */
const READABLE = 1024;

/** The smallest a country is shown close up, in pixels to a unit of the map, so
 * that its names can be read: one too wide for that is moved sideways. */
const CLOSEST = 0.6;

/** The room left at each side of a country shown as wide as the window, as a
 * share of its width. */
const MARGIN = 0.03;

/** The history entry's key for the country shown. */
const SHOWN = "mapCountry";

/** The history entry's key for what is pressed: a puzzle's id, or a pale
 * cell's label. */
const PRESSED = "mapPressed";

const everyShared: readonly MapShared[] = catalogMap.countries.flatMap((c) => c.shared);

/** What is pressed: a puzzle, or a pale cell. */
type Pressed = { readonly puzzleId: string } | { readonly shared: MapShared };

const countryOf = (puzzleId: string): MapCountry | null =>
  catalogMap.countries.find((c) => c.cards.some(({ id }) => id === puzzleId)) ?? null;

const sharedOf = (puzzleId: string): readonly MapShared[] =>
  everyShared.filter((s) => s.users.includes(puzzleId));

const nameOfCard = (puzzleId: string): string => cardData(puzzleId)?.name ?? puzzleId;

/** The room of the triangle before the word, beside the word's size. */
const TRIANGLE = 0.9;

/** What playing a puzzle is called: one with a game begun is gone back to. */
const playWord = (puzzleId: string): string =>
  isCardInProgress(puzzleId) ? "Resume" : "Play";

const entryState = (): Record<string, unknown> => ({ ...window.history.state });

const shownInHistory = (): MapCountry | null =>
  catalogMap.countries.find((c) => c.family === entryState()[SHOWN]) ?? null;

const pressedInHistory = (): Pressed | null => {
  const key = entryState()[PRESSED];
  if (typeof key !== "string") return null;
  const shared = everyShared.find(({ label }) => label === key);
  if (shared !== undefined) return { shared };
  return countryOf(key) === null ? null : { puzzleId: key };
};

/** What a cell shows, fitted to its shape. The map never changes, so each is
 * worked out once. */
const fits = new Map<string, Fitted>();
function fitted(cell: MapSpot, content: Content): Fitted {
  const key = JSON.stringify([cell.path, content]);
  const known = fits.get(key) ?? fitInside(cell, content);
  fits.set(key, known);
  return known;
}

const linesOf = (lines: readonly FittedLine[]) =>
  lines.map(
    ({ text, x, y, size }) =>
      svg`<text x=${x} y=${y} style="font-size: ${size}px">${text}</text>`,
  );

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
    this.pressed = pressedInHistory();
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
    this.pressed = pressedInHistory();
  };

  private show(country: MapCountry) {
    const { [PRESSED]: _, ...entry } = entryState();
    window.history.pushState({ ...entry, [SHOWN]: country.family }, "");
    this.pressed = null;
    this.shown = country;
  }

  /** Scrolls to the country just shown, and grows it from where it was. */
  protected override updated(changed: Map<PropertyKey, unknown>) {
    if (changed.has("pressed"))
      this.renderRoot.querySelector("[part=caption]")?.scrollTo({ left: 0 });
    if (!changed.has("shown") && !changed.has("narrow")) return;
    if (!this.narrow || this.shown === null) return;
    const { x, y, width } = this.shown.box;
    const { clientWidth } = this.scroller;
    const scale = this.closeUpWidth(this.shown) / catalogMap.width;
    this.scroller.style.setProperty("--shown-top", `${y * scale}px`);
    this.renderRoot.querySelector("[part=top]")?.scrollIntoView({ block: "start" });
    this.scroller.scrollLeft = (x + width / 2) * scale - clientWidth / 2;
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

  /** How wide the map is where `country` is as wide as the window, or as small
   * as it can be read. */
  private closeUpWidth({ box }: MapCountry): number {
    const scale = this.clientWidth / (box.width * (1 + 2 * MARGIN));
    return Math.max(scale, CLOSEST) * catalogMap.width;
  }

  @state()
  private pressed: Pressed | null = null;

  /** Presses `pressed`, or lets go. Where one country is shown, it is the one
   * of a puzzle pressed by its name above the map. */
  private press(pressed: Pressed | null) {
    const entry = entryState();
    delete entry[PRESSED];
    if (pressed !== null)
      entry[PRESSED] = "shared" in pressed ? pressed.shared.label : pressed.puzzleId;
    if (this.shown !== null && pressed !== null && "puzzleId" in pressed) {
      this.shown = countryOf(pressed.puzzleId) ?? this.shown;
      entry[SHOWN] = this.shown.family;
    }
    window.history.replaceState(entry, "");
    this.pressed = pressed;
  }

  /** Presses what the line above the map names, or lets go, and moves the focus
   * to the cell it was about, since the button pressed is gone from there. */
  private async pressFromLine(pressed: Pressed | null) {
    const about = pressed ?? this.pressed;
    this.press(pressed);
    await this.updateComplete;
    if (about === null) return;
    const cell =
      "shared" in about
        ? [...this.renderRoot.querySelectorAll<SVGElement>(".shared")].find(
            (g) => g.getAttribute("aria-label") === about.shared.label,
          )
        : this.renderRoot.querySelector<SVGElement>(
            `[data-puzzle="${about.puzzleId}"]`,
          );
    cell?.focus({ preventScroll: true });
    // A country wider than the window may have it out of sight.
    if (this.narrow && "puzzleId" in about)
      cell?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  /** Escape lets go of what is pressed. */
  private readonly onKeydown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || this.pressed === null) return;
    event.preventDefault();
    void this.pressFromLine(null);
  };

  /** So does a press on the map where there is nothing to press. */
  private readonly onPressed = (event: Event) => {
    const on = event.target;
    if (this.pressed !== null && on instanceof Element && on.closest(".cell") === null)
      this.press(null);
  };

  private isPressed(puzzleId: string): boolean {
    return (
      this.pressed !== null &&
      "puzzleId" in this.pressed &&
      this.pressed.puzzleId === puzzleId
    );
  }

  private isLit(puzzleId: string): boolean {
    if (!this.listed.includes(puzzleId)) return this.isPressed(puzzleId);
    if (this.pressed === null) return true;
    return "shared" in this.pressed
      ? this.pressed.shared.users.includes(puzzleId)
      : this.isPressed(puzzleId);
  }

  /** Whether a pale cell keeps its color: a puzzle pressed dims what it has
   * not. */
  private isSharedLit(shared: MapShared): boolean {
    return (
      this.pressed === null ||
      ("shared" in this.pressed
        ? this.pressed.shared === shared
        : shared.users.includes(this.pressed.puzzleId))
    );
  }

  /** The outlines drawn over the map: a pale cell pressed, or what a puzzle
   * pressed has. */
  private get outlined(): readonly { readonly path: string; readonly part: string }[] {
    if (this.pressed === null) return [];
    if ("shared" in this.pressed)
      return [{ path: this.pressed.shared.path, part: "pressed" }];
    return sharedOf(this.pressed.puzzleId).map(({ path }) => ({ path, part: "has" }));
  }

  /** The Play button the cell of a puzzle pressed turns into, its picture kept.
   * It is drawn over the countries' borders, and the link under it is what is
   * pressed. */
  private renderPlay(puzzleId: string) {
    const at = countryOf(puzzleId)?.cards.find(({ id }) => id === puzzleId);
    if (at === undefined) return nothing;
    const word = playWord(puzzleId);
    const { x, top, picture, texts } = fitted(at, {
      pictures: PICTURES,
      texts: [
        { text: word, lead: TRIANGLE },
        { text: nameOfCard(puzzleId), by: 0.8 },
      ],
      largest: 24,
      smallest: 20,
    });
    const [[play], name] = texts;
    const { y, size } = play;
    const from = x - ((widthOf(word) + TRIANGLE) * size) / 2;
    return svg`<g class="play" aria-hidden="true">
      <path d=${at.path}></path>
      ${this.renderPicture(puzzleId, x, top, picture)}
      <path
        class="triangle"
        d="M${from} ${y - size * 0.72}l${size * 0.66} ${size * 0.37}l${-size * 0.66} ${size * 0.37}z"
      ></path>
      <text class="word" x=${from + TRIANGLE * size} y=${y} style="font-size: ${size}px">
        ${word}
      </text>
      ${linesOf(name)}
    </g>`;
  }

  private renderPicture(puzzleId: string, x: number, top: number, side: number) {
    return svg`<image
      href=${puzzleIconUrl(puzzleId, 128)} x=${x - side / 2} y=${top}
      width=${side} height=${side}
    ></image>`;
  }

  protected override render() {
    const { width, height, countries } = catalogMap;
    const whole = this.narrow && this.shown === null;
    const closeUp = this.narrow ? this.shown : null;
    const play =
      !whole && this.pressed !== null && "puzzleId" in this.pressed
        ? this.pressed.puzzleId
        : null;
    return html`
      <div part=${closeUp ? "bar close-up" : "bar"} @keydown=${this.onKeydown}>
        ${
          closeUp &&
          html`<button part="back" type="button" @click=${() => window.history.back()}>
            Whole map
          </button>`
        }
        ${
          play === null
            ? nothing
            : html`<a
            part="open" href=${this.hrefOf(play)}
            aria-label="${playWord(play)} ${nameOfCard(play)}"
          >${playWord(play)}${closeUp ? "" : ` ${nameOfCard(play)}`}</a>`
        }
        <div part="caption" aria-live="polite">${this.renderCaption()}</div>
        ${
          whole || this.pressed === null
            ? nothing
            : html`<button
            part="let-go" type="button" aria-label="Show all puzzles"
            @click=${() => this.pressFromLine(null)}
          >${closeUp ? "✕" : "Show all"}</button>`
        }
      </div>
      <div part="scroller" @keydown=${this.onKeydown} @click=${this.onPressed}>
        <div part="top"></div>
        <svg
            viewBox="0 0 ${width} ${height}" role="group" aria-label="Map of the puzzles"
            style=${closeUp ? `width: ${this.closeUpWidth(closeUp)}px` : ""}
        >
          ${countries.map((c) => (whole ? this.renderWhole(c) : this.renderCountry(c)))}
          ${countries.map((c) => svg`<path class="border" d=${c.path}></path>`)}
          ${
            whole
              ? nothing
              : this.outlined.map(
                  ({ path, part }) => svg`<path class=${part} d=${path}></path>`,
                )
          }
          ${play === null ? nothing : this.renderPlay(play)}
        </svg>
      </div>
    `;
  }

  private renderCaption() {
    if (this.narrow && this.shown === null)
      return "Press a kind of puzzle to see its puzzles.";
    // Two lines of a phone, so that the map keeps its place when one is pressed.
    if (this.pressed === null && this.narrow)
      return "Press a puzzle to see what it shares, and again to play it.";
    if (this.pressed === null)
      return "Press a puzzle to see what it shares with others, and again to play it. Press a pale cell to see which puzzles share it.";
    if ("shared" in this.pressed) {
      const { label, users } = this.pressed.shared;
      return html`<strong>${label}:</strong>
        ${users
          .map((puzzleId) => ({ name: nameOfCard(puzzleId), puzzleId }))
          .sort((a, b) => a.name.localeCompare(b.name))
          .map(({ name, puzzleId }) => this.renderStep(name, { puzzleId }))}`;
    }
    const { puzzleId } = this.pressed;
    const has = sharedOf(puzzleId);
    return html`<span part="said">
        ${nameOfCard(puzzleId)} chosen. Press again to ${playWord(puzzleId).toLowerCase()}.
      </span>
      ${has.length === 0 ? "Nothing here is quite like it." : html`<span part="shares">Shares:</span>`}
      ${has.map((shared) => this.renderStep(shared.label, { shared }))}`;
  }

  /** A name above the map, which presses what it names. */
  private renderStep(name: string, to: Pressed) {
    return html`<button part="step" type="button" @click=${() => this.pressFromLine(to)}>
      ${name}
    </button>`;
  }

  private readonly hrefOf = (puzzleId: string): string =>
    puzzlePageUrl({ puzzleId: openedFrom(puzzleId) }).toString();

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
    const { texts } = fitted(title, {
      pictures: [],
      texts: [{ text: familyLabel(family) }],
      largest: 30,
      smallest: 22,
    });
    return svg`<g class="title">
      <path d=${title.path}></path>
      ${texts.map(linesOf)}
    </g>`;
  }

  private renderShared(shared: MapShared) {
    const pressed =
      this.pressed !== null &&
      "shared" in this.pressed &&
      this.pressed.shared === shared;
    const press = () => this.press(pressed ? null : { shared });
    const { texts } = fitted(shared, {
      pictures: [],
      texts: [{ text: shared.label }],
      largest: 19,
      smallest: 15,
    });
    return svg`<g
        class="cell shared ${this.isSharedLit(shared) ? "" : "dimmed"}" role="button" tabindex="0" aria-label=${shared.label}
        aria-pressed=${String(pressed)}
        @click=${press} @keydown=${pressing(press)}
      >
      <path d=${shared.path}></path>
      ${texts.map(linesOf)}
    </g>`;
  }

  private renderCard(puzzleId: string, at: MapSpot) {
    const card = cardData(puzzleId);
    if (card === null) return nothing;
    const { x, top, picture, texts } = fitted(at, {
      pictures: PICTURES,
      texts: [{ text: card.name }],
      largest: 22,
      smallest: 18,
    });
    const pressed = this.isPressed(puzzleId);
    // Its first press chooses it, and the next goes where the link does.
    const press = (event: MouseEvent) => {
      if (pressed || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      this.press({ puzzleId });
    };
    return svg`<a
        @click=${press}
        class="cell card ${this.isLit(puzzleId) ? "" : "dimmed"}"
        data-puzzle=${puzzleId}
        aria-current=${pressed ? "true" : nothing}
        aria-label=${pressed ? `${playWord(puzzleId)} ${card.name}` : nothing}
        href=${this.hrefOf(puzzleId)}
      >
      <title>${card.objective}</title>
      <path d=${at.path}></path>
      ${this.renderPicture(puzzleId, x, top, picture)}
      ${texts.map(linesOf)}
      ${this.renderMarks(puzzleId, x + picture / 2, top, picture)}
    </a>`;
  }

  /** What the list marks a row with: a game in progress, and a favorite. */
  private renderMarks(puzzleId: string, x: number, y: number, side: number) {
    return [
      isCardInProgress(puzzleId)
        ? svg`<path class="in-progress" d="M${x - 8} ${y - 9}l18 10l-18 10z"><title>Game in progress</title></path>`
        : nothing,
      isFavoriteCard(puzzleId)
        ? svg`<path class="favorite" d="M${x + 1} ${y + side + 3}c-18 -12 -11 -23 -5 -23c3 0 5 3 5 4c0 -1 2 -4 5 -4c6 0 13 11 -5 23z"><title>Favorite</title></path>`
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
      min-height: 5.5rem;
    }

    /* Stays in reach under the page's own header, since it holds the way out. */
    [part~="close-up"] {
      position: sticky;
      top: var(--app-header-height, 0);
      z-index: 1;
      padding-block: var(--wa-space-2xs);
      background: var(--app-color-ground);
      min-height: 3.5rem;
    }

    /* One row, moved sideways, so that however much is shared the map keeps its
     * room and its place. */
    [part~="close-up"] [part="caption"]:has([part="step"]) {
      display: flex;
      align-items: center;
      gap: var(--wa-space-2xs);
      min-width: 0;
      overflow-x: auto;
      /* A name cut short at the end shows there are more, and a bar would lie
       * over them. */
      scrollbar-width: none;
      white-space: nowrap;

      /* The names need the room more. */
      [part="shares"] {
        display: none;
      }

      [part="step"] {
        flex: none;
        min-height: 2.75rem;
        margin: 0;
      }
    }

    [part="caption"] {
      margin: 0;
      color: var(--app-color-text-quiet);
      font-size: var(--app-font-size-support);
    }

    [part="step"] {
      margin: 0 var(--wa-space-2xs) var(--wa-space-2xs) 0;
      min-height: 2rem;
      padding-inline: 0.7em;
      border: 1px solid var(--app-color-text-quiet);
      border-radius: var(--wa-border-radius-pill);
      background: none;
      color: var(--app-color-text);
      font: inherit;
      cursor: pointer;
    }

    [part="open"] {
      flex: none;
      display: inline-flex;
      align-items: center;
      min-height: 2.75rem;
      padding-inline: var(--wa-space-m);
      border-radius: var(--wa-border-radius-m);
      background: var(--app-color-link);
      color: var(--app-color-ground);
      font-weight: var(--wa-font-weight-bold);
      text-decoration: none;
    }

    /* Said to a screen reader alone. */
    [part="said"] {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }

    [part="let-go"] {
      margin-inline-start: auto;
    }

    [part="back"],
    [part="let-go"] {
      flex: none;
      min-width: 2.75rem;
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
      font-weight: var(--wa-font-weight-bold);
    }

    .shared {
      path {
        fill: color-mix(in oklab, var(--family) 38%, var(--app-color-ground));
      }
    }

    image {
      clip-path: inset(0 round 8px);
    }

    .card {
      text {
        font-weight: var(--wa-font-weight-semibold);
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

    /* Drawn last, or the neighbors drawn after them would cover their edges. */
    .pressed,
    .has {
      fill: none;
      stroke: var(--app-color-link);
      pointer-events: none;
    }

    .pressed {
      stroke-width: 7;
    }

    .has {
      stroke-width: 3;
    }

    .play {
      pointer-events: none;
      animation: play-in var(--wa-transition-fast) ease-out;
      @media (prefers-reduced-motion: reduce) {
        animation: none;
      }
      path {
        fill: var(--app-color-link);
        stroke: var(--app-color-link);
      }
      .triangle {
        fill: var(--app-color-ground);
        stroke: none;
      }
      text {
        fill: var(--app-color-ground);
      }
      .word {
        font-weight: var(--wa-font-weight-bold);
        text-anchor: start;
      }
    }

    @keyframes play-in {
      from {
        opacity: 0;
      }
    }

    /* The link is under its Play button, which shows the focus for it. */
    svg:has(.card[aria-current]:focus-visible) .play > path:first-of-type {
      stroke: var(--app-color-text);
      stroke-width: 6;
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
