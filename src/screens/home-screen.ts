/**
 * The front page: an intro, then the whole catalog, as a map or as a dense list
 * of `catalog-card` rows, narrowed by a search box, an `All / Favorites /
 * In progress` filter and, for the list, a row of family chips, which the map's
 * countries say already. Which of the two is kept as the player's, and so is
 * the order of the list: an order hides no game.
 * What a search finds is a list in either.
 *
 * **One content axis.** The intro and the list share one column and one left
 * edge; the intro keeps a reading measure by *capping* its width, never by
 * centering itself in a wider one, which leaves a visible jag down the page.
 *
 * The search and filter state is deliberately **not** persisted: it is a way of
 * looking at this page right now, not a preference, and a player who returns to
 * a filtered catalog they do not remember setting has lost the other 50 games.
 */

import draftPuzzles from "virtual:draft-puzzles";
import { SignalWatcher } from "@lit-labs/signals";
import { css, html, unsafeCSS } from "lit";
import { customElement, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import type { FavoriteChangeEvent } from "../components/catalog-card.ts";
import rawHomeScreenCSS from "../css/home-screen.css?inline";
import { APP_NAME, APP_TAGLINE } from "../project-identity.ts";
import {
  cardData,
  cardIds,
  familyLabel,
  type PuzzleFamily,
} from "../puzzle/main/catalog.ts";
import { familiesOffered, searchResults } from "../puzzle/main/catalog-search.ts";
import { puzzlePageUrl } from "../routing.ts";
import {
  cardsBy,
  isCardInProgress,
  isFavoriteCard,
  openedFrom,
  setFavoriteCard,
} from "../store/cards.ts";
import type { CatalogOrder, CatalogView } from "../store/db.ts";
import { settings } from "../store/settings.ts";
import { cssNative, cssWATweaks } from "../utils/css.ts";
import { ScrollAnimationController } from "../utils/scroll-animation-controller.ts";
import { Screen } from "./screen.ts";

// Register components
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/divider/divider.js";
import "@awesome.me/webawesome/dist/components/dropdown/dropdown.js";
import "@awesome.me/webawesome/dist/components/dropdown-item/dropdown-item.js";
import "@awesome.me/webawesome/dist/components/icon/icon.js";
import "../components/catalog-card.ts";
import "../components/catalog-map.ts";
import "../components/command-link";
import "../components/dynamic-content.ts";
import "../components/puzzle-switcher.ts";

/** Which slice of the catalog the list is showing. */
type CatalogFilter = "all" | "favorites" | "in-progress";

const FILTERS: { id: CatalogFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "favorites", label: "Favorites" },
  { id: "in-progress", label: "In progress" },
];

const VIEWS: { id: CatalogView; label: string }[] = [
  { id: "map", label: "Map" },
  { id: "list", label: "List" },
];

const ORDERS: { id: CatalogOrder; label: string }[] = [
  { id: "name", label: "Name" },
  { id: "newest", label: "Newest first" },
  { id: "played", label: "Recently played" },
];

@customElement("home-screen")
export class HomeScreen extends SignalWatcher(Screen) {
  constructor() {
    super();
    // Fallback for shrinking sticky header using animation-timeline: scroll()
    new ScrollAnimationController(this, {
      scrollContainer: document.documentElement,
      animationElement: (): Element => this.shadowRoot?.querySelector("header") ?? this,
    });
  }

  /** Whether the view the player keeps is known yet: neither is drawn before,
   * or the other would flash at a player who chose this one. */
  @state()
  private viewKnown = false;

  @state()
  private search = "";

  @state()
  private filter: CatalogFilter = "all";

  /** The list's family chip that is pressed, if any. Independent of `filter`, so
   * "my favorites among the shading puzzles" is two taps. */
  @state()
  private family: PuzzleFamily | null = null;

  protected override render() {
    // Deliberately skip <slot name="header"> and <slot="footer">
    // to substitute our interactive versions for the static ones in index.html.
    return html`
      <header part="header">
        <div part="header-inner">${
          this.size === "large" ? this.renderWideHeader() : this.renderCompactHeader()
        }</div>
      </header>

      <div part="page" @favorite-change=${this.handleFavoriteChange}>
        ${this.renderIntro()}
        ${this.renderCatalog()}
      </div>

      <footer slot="footer">
        <div>Credits, privacy info, copyright notices and licenses are in the
          <command-link command="about" hide-icon>about box</command-link>.</div>
        <div><small>In some countries, names of similar/related puzzles may be
          trademarks belonging to others. Use here does not imply affiliation
          or endorsement by their owners.</small></div>
      </footer>

      <puzzle-switcher></puzzle-switcher>
      <dynamic-content></dynamic-content>
    `;
  }

  private renderWideHeader() {
    // When we have space, render separate title, options menu, and help button
    return html`
      <img class="logo" src="/favicon.svg" alt="" role="presentation">
      <div class="title">
        <h1 translate="no">${APP_NAME}</h1>
      </div>
      <div class="subtitle">${APP_TAGLINE}</div>

      <div class="controls">
        <wa-button data-command="settings" appearance="plain" variant="brand">
          <wa-icon name="settings" slot="start"></wa-icon>
          Preferences
        </wa-button>
        <wa-button href="help/" appearance="plain" variant="brand">
          <wa-icon name="help" slot="start"></wa-icon>
          Help
        </wa-button>
      </div>
    `;
  }

  private renderCompactHeader() {
    return html`
      <img class="logo" src="/favicon.svg" alt="" role="presentation">
      <div class="title">
        <h1 translate="no">${APP_NAME}</h1>
      </div>
      <div class="subtitle">${APP_TAGLINE}</div>

      <div class="controls">
        <wa-button data-command="settings" appearance="plain" variant="brand">${
          this.size === "small"
            ? html`<wa-icon name="settings" label="Preferences"></wa-icon>`
            : html`
                <wa-icon name="settings" slot="start"></wa-icon>
                Preferences
              `
        }</wa-button>
        <wa-button href="help/" appearance="plain" variant="brand">${
          this.size === "small"
            ? html`<wa-icon name="help" label="Help"></wa-icon>`
            : html`
                <wa-icon name="help" slot="start"></wa-icon>
                Help
              `
        }</wa-button>
      </div>
    `;
  }

  /*
   * There is no Options menu: Preferences is a button beside Help, and About is
   * reached from the footer's prose, which names what is inside it. A dropdown
   * over two items stands between the player and two taps.
   */

  private renderIntro() {
    return html`
      <div part="intro">
        <slot name="intro"></slot>
      </div>
    `;
  }

  /*
   * There is no separate "Continue" block, deliberately. Lifting the games with
   * an auto-save to the top duplicates rows that are already in the list below,
   * and moves a game out of alphabetical order on the one page whose job is to
   * let you find a game by name.
   *
   * A game in progress is marked **in place** instead, by the blue triangle on
   * its row, exactly as a favorite is marked by its filled heart (owner,
   * 2026-09-07); the `In progress` filter turns that mark into a list.
   */

  /** Every puzzle this player can see, which is all of them: nothing in the
   * catalog is held back. The search and the filters narrow *this*. */
  private get visibleIds(): readonly string[] {
    return cardIds;
  }

  /** The family that narrows what is shown. Beside the map there is no chip to
   * release it by, in a search from it either. */
  private get narrowedTo(): PuzzleFamily | null {
    return settings.catalogView === "map" ? null : this.family;
  }

  /** Whether the list is in the player's order. A search ranks what it finds
   * by how well it matches, and the map has places and no order. */
  private get ordered(): boolean {
    return settings.catalogView === "list" && !this.search.trim();
  }

  /** The puzzles left in by the filter and the search box, and on the list by
   * the family, or `null` until their order is known: drawn before, the rows
   * would jump. */
  private get listedIds(): readonly string[] | null {
    const family = this.narrowedTo;
    const all = this.ordered ? cardsBy(settings.catalogOrder) : this.visibleIds;
    if (all === null) return null;
    const filtered = all.filter((puzzleId) => {
      switch (this.filter) {
        case "favorites":
          if (!isFavoriteCard(puzzleId)) return false;
          break;
        case "in-progress":
          if (!isCardInProgress(puzzleId)) return false;
          break;
        case "all":
          break;
      }
      return family === null || cardData(puzzleId)?.family === family;
    });
    return searchResults(filtered, this.search);
  }

  /** The view on screen. A player who types a name is after the few puzzles it
   * finds, not after where they are. */
  private get view(): CatalogView {
    return this.search.trim() ? "list" : settings.catalogView;
  }

  /** Shows and keeps a view. The map has no search to show, so it ends one. */
  private chooseView(view: CatalogView) {
    settings.catalogView = view;
    if (view === "map") this.search = "";
  }

  private renderViews() {
    return html`
      <div part="filters" role="group" aria-label="View">
        ${VIEWS.map(
          ({ id, label }) => html`
            <button
                part="filter"
                type="button"
                aria-pressed=${String(this.viewKnown && this.view === id)}
                @click=${() => this.chooseView(id)}
            >${label}</button>
          `,
        )}
      </div>
    `;
  }

  private renderOrder() {
    return html`
      <label part="order">
        Sort by
        <select @change=${this.handleOrderChange}>${ORDERS.map(
          ({ id, label }) => html`
            <option value=${id} .selected=${settings.catalogOrder === id}>${label}</option>
          `,
        )}</select>
      </label>
    `;
  }

  private renderCatalog() {
    const listed = this.listedIds;
    const map = settings.catalogView === "map";
    const families = map ? [] : familiesOffered(this.search, this.family);
    return html`
      <section part="section">
        <div part="catalog-controls">
          <label part="search">
            <wa-icon name="search" label="Search puzzles"></wa-icon>
            <input
                type="search"
                placeholder="Search ${this.visibleIds.length} puzzles"
                .value=${this.search}
                @input=${this.handleSearchInput}
            >
          </label>
          <div part="filters" role="group" aria-label="Show">
            ${FILTERS.map(
              ({ id, label }) => html`
                <button
                    part="filter"
                    type="button"
                    aria-pressed=${String(this.filter === id)}
                    @click=${() => {
                      this.filter = id;
                    }}
                >${label}</button>
              `,
            )}
          </div>
          ${this.renderViews()}
          ${this.viewKnown && this.ordered ? this.renderOrder() : null}
          ${
            families.length > 0
              ? html`<div part="families" role="group" aria-label="Family">
                  ${families.map(
                    ({ id, label }) => html`
                      <button
                          part="family"
                          type="button"
                          style="--family: var(--app-family-${id})"
                          aria-pressed=${String(this.family === id)}
                          @click=${() => this.toggleFamily(id)}
                      >${label}</button>
                    `,
                  )}
                </div>`
              : null
          }
        </div>

        ${listed?.length === 0 ? html`<p part="empty">${this.emptyMessage}</p>` : null}
        ${this.viewKnown && listed !== null ? this.renderPuzzles(listed) : null}
      </section>
    `;
  }

  private renderPuzzles(listed: readonly string[]) {
    if (this.view === "map") return html`<catalog-map .listed=${listed}></catalog-map>`;
    return html`<div part="list">
      ${repeat(
        listed,
        (id) => id,
        (id) => this.renderCatalogRow(id),
      )}
    </div>`;
  }

  /** Why the list is empty, in the words of whichever narrowing emptied it —
   * "no results" would leave a player who pressed Favorites by accident with
   * nothing to undo. */
  private get emptyMessage(): string {
    const family = this.narrowedTo;
    const within = family === null ? "" : ` in ${familyLabel(family)}`;
    if (this.search.trim()) {
      return `No puzzle${within} matches “${this.search.trim()}”.`;
    }
    if (family !== null) {
      return this.filter === "favorites"
        ? `No favorites${within} yet.`
        : `No games in progress${within}.`;
    }
    return this.filter === "favorites"
      ? "No favorites yet — tap a heart to add one."
      : "No games in progress. Start one from All.";
  }

  private renderCatalogRow(puzzleId: string) {
    const card = cardData(puzzleId);
    if (card === null) return null;
    const { name, description, objective } = card;
    const href = puzzlePageUrl({ puzzleId: openedFrom(puzzleId) });
    return html`
      <catalog-card
        puzzleid=${puzzleId}
        href=${href}
        name=${name}
        description=${description}
        objective=${objective}
        ?game-in-progress=${isCardInProgress(puzzleId)}
        ?favorite=${isFavoriteCard(puzzleId)}
        .missing=${draftPuzzles[puzzleId] ?? []}
      ></catalog-card>
    `;
  }

  /** Pressing the pressed chip again lets go of it: there is no "all families"
   * chip to go back to. */
  private toggleFamily(id: PuzzleFamily) {
    const released = this.family === id;
    this.family = released ? null : id;
    // Released beside a search, the chip leaves the page with the focus on it.
    if (released && familiesOffered(this.search, null).length === 0) {
      this.shadowRoot
        ?.querySelector<HTMLInputElement>('[part="search"] input')
        ?.focus();
    }
  }

  private handleOrderChange({ target }: Event) {
    if (!(target instanceof HTMLSelectElement)) return;
    const chosen = ORDERS.find(({ id }) => id === target.value);
    if (chosen) settings.catalogOrder = chosen.id;
  }

  private handleSearchInput(event: Event) {
    this.search = (event.target as HTMLInputElement).value;
  }

  //
  // Command handling
  //

  protected override registerCommandHandlers() {
    super.registerCommandHandlers();
    Object.assign(this.commandMap, {
      "switch-puzzle": this.openPuzzleSwitcher,
    });
  }

  /** The quick-switch, which works from here too: on the home screen it is a
   * faster search than the box, and it is the same one the puzzle screen
   * opens, so a player learns it once. */
  private openPuzzleSwitcher() {
    this.shadowRoot?.querySelector("puzzle-switcher")?.open();
  }

  /** The header's height as it shrinks, for what sticks under it. */
  private readonly headerResized = new ResizeObserver(([{ target }]) => {
    const { height } = target.getBoundingClientRect();
    this.style.setProperty("--app-header-height", `${height}px`);
  });

  protected override firstUpdated() {
    const header = this.shadowRoot?.querySelector("header");
    if (header) this.headerResized.observe(header, { box: "border-box" });
  }

  override connectedCallback() {
    super.connectedCallback();
    window.addEventListener("keydown", this.handleAppKeyDown);
    // Settings that cannot be read leave the default, which is shown then.
    const known = () => {
      this.viewKnown = true;
    };
    void settings.loaded.then(known, known);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener("keydown", this.handleAppKeyDown);
  }

  private handleAppKeyDown = (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      this.openPuzzleSwitcher();
    }
  };

  private handleFavoriteChange(event: FavoriteChangeEvent) {
    const { puzzleId, isFavorite } = event.detail;
    setFavoriteCard(puzzleId, isFavorite);
  }

  //
  // Styles
  //

  static override styles = [
    cssWATweaks,
    cssNative,
    css`${unsafeCSS(rawHomeScreenCSS)}`,
    css`
      :host {
        display: block;
        box-sizing: border-box;
      }

      .title wa-button[slot="trigger"] {
        margin-block: calc(
          (var(--wa-font-size-xl) * var(--wa-line-height-condensed)
           - var(--wa-form-control-height)
          ) / 2
        );
        margin-inline: calc(-1 * (
            var(--wa-form-control-padding-inline) +
            var(--wa-border-width-s))
        );
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "home-screen": HomeScreen;
  }
}
