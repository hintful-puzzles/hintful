import { SignalWatcher } from "@lit-labs/signals";
import { html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { styleMap } from "lit/directives/style-map.js";
import { currentColorScheme } from "../color-scheme.ts";
import { showAlert } from "../dialogs/alert-dialog.ts";
import { showToast } from "../dialogs/toast.ts";
import { assertNever } from "../engine/contract/assert-never.ts";
import { MARK_ALL_BUTTON, PENCIL_MODE_BUTTON } from "../engine/input/pointer.ts";
import type { PuzzleBarFitEvent, SwapButtonsEvent } from "../puzzle/components/bar.ts";
import type { KeyDrag } from "../puzzle/components/key-drag.ts";
import type { PuzzleKeyUnhandledEvent } from "../puzzle/components/view-interactive.ts";
import { cardData, type PuzzleData, titleOf } from "../puzzle/main/catalog.ts";
import type { PuzzleCommandId } from "../puzzle/main/command-list.ts";
import { MIN_BAR_LENGTH } from "../puzzle/main/command-list.ts";
import { dealNewGame } from "../puzzle/main/deal-actions.ts";
import { GameSession, type SessionReport } from "../puzzle/main/game-session.ts";
import { HINT_FLASH_MS } from "../puzzle/main/hint-presentation.ts";
import {
  gridLayout,
  gridTemplateAreas,
  menuFits,
  type WindowShape,
  windowShape,
} from "../puzzle/main/layout.ts";
import type { Puzzle } from "../puzzle/main/puzzle.ts";
import {
  CHECK_FOUND,
  checkAndSave,
  mistakesFound,
  quickLoadPuzzle,
} from "../puzzle/main/quick-save-actions.ts";
import { bareCommand, chordCommand } from "../puzzle/main/shortcuts.ts";
import { nearestMarked } from "../puzzle/mark-flash.ts";
import type { HintReferenceMarks } from "../puzzle/worker/engine-surface.ts";
import { helpUrl, homePageUrl } from "../routing.ts";
import { readGameFile, writeGameFile } from "../store/game-file.ts";
import { savedGames } from "../store/saved-games.ts";
import { settings } from "../store/settings.ts";
import { closeOnBackdropClick } from "../utils/dialog.ts";
import { preventDoubleTapZoomOnButtons } from "../utils/events.ts";
import { downloadBlob, pickFile } from "../utils/file-io.ts";
import { dialogIsOpen, noteDialogShown } from "../utils/open-dialogs.ts";
import { windowSize } from "../utils/window-size.ts";
import { renderHintSpans } from "./hint-spans.ts";
import { LONGEST_HINT, LONGEST_JOURNEY } from "./longest-hint.ts";
import { puzzleScreenStyles } from "./puzzle-screen-styles.ts";
import { type CommandHandler, Screen } from "./screen.ts";

// Register components
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/divider/divider.js";
import "@awesome.me/webawesome/dist/components/dropdown/dropdown.js";
import "@awesome.me/webawesome/dist/components/dropdown-item/dropdown-item.js";
import "@awesome.me/webawesome/dist/components/icon/icon.js";
import "@awesome.me/webawesome/dist/components/skeleton/skeleton.js";
import "../components/dynamic-content.ts";
import "../components/reference-panel.ts";
import "../puzzle/components/bar.ts";
import "../puzzle/components/context.ts";
import "../puzzle/components/game-controls.ts";
import "../puzzle/components/menu.ts";
import "../puzzle/components/type-menu.ts";
import "../puzzle/components/timer.ts";
import "../components/puzzle-switcher.ts";
import "../puzzle/components/view-interactive.ts";
import "../puzzle/components/end-notification.ts";

/** How many times larger one press of Zoom in draws the board. */
const ZOOM_STEP = 1.5;

@customElement("puzzle-screen")
export class PuzzleScreen extends SignalWatcher(Screen) {
  /** The puzzle type, e.g. "blackbox" */
  @property({ type: String, attribute: "puzzleid" })
  puzzleId = "";

  /** A game ID or random seed, including encoded params */
  @property({ type: String, attribute: "gameid" })
  gameId?: string;

  /** What is played on that game, as a link says it */
  @property({ type: String, attribute: "position" })
  position?: string;

  /** Encoded params (ignored when puzzle-gameid provided) */
  @property({ type: String, attribute: "params" })
  params?: string;

  /** Encoded params chosen on the page of another ruleset of this puzzle */
  @property({ type: String, attribute: "chosenparams" })
  chosenParams?: string;

  /** Dev-only icon-capture mode (set by `?screenshot`; see
   * `src/puzzle/main/icon-capture.ts`). Honored only in dev builds. */
  @property({ type: Boolean })
  screenshot = false;

  @state()
  private puzzleData?: PuzzleData;

  @state()
  swapMouseButtons = false; // MouseButtonToggle current value

  /** Whether the (non-blocking) reference panel is docked open. Only meaningful
   * for a game whose `referenceTitle` is not null (the toggle button only shows then). */
  @state()
  private referenceOpen = false;

  /** How many of the command list's leading entries the Bar has room for. The
   * Bar measures it and the Menu starts where it stops, so the two are given
   * the same number in the same render. */
  @state()
  private barLength = MIN_BAR_LENGTH;

  /** Whether the solved example covers the board. */
  @state()
  private exampleOpen = false;

  /** What the player last did with the Menu in this layout: opened it, closed
   * it, or nothing yet (`null`), which leaves it open exactly when it docks. */
  @state()
  private menuChoice: boolean | null = null;

  /** The window's shape, for the styles that follow it. */
  @property({ type: String, reflect: true })
  shape: WindowShape = "wide";

  /** The shape and docking the Menu's state was last chosen in. */
  private menuChoiceFor = "";

  /** This visit to the puzzle, made at the first update. */
  private session: GameSession | null = null;

  get puzzle(): Puzzle | null {
    return this.session?.puzzle ?? null;
  }

  override connectedCallback() {
    super.connectedCallback();
    document.addEventListener("click", preventDoubleTapZoomOnButtons);
    document.addEventListener("wa-show", noteDialogShown);
    window.addEventListener("keydown", this.handleBubbledKeyDown);
    // Back in the document after leaving it, the session is made again.
    if (this.hasUpdated) this.requestUpdate();
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener("click", preventDoubleTapZoomOnButtons);
    document.removeEventListener("wa-show", noteDialogShown);
    window.removeEventListener("keydown", this.handleBubbledKeyDown);
    void this.session?.dispose();
    this.session = null;
  }

  protected override willUpdate(changedProperties: Map<string, unknown>) {
    if (changedProperties.has("puzzleId") && this.puzzleId) {
      const data = cardData(this.puzzleId);
      if (!data) {
        throw new Error(`Unknown puzzleId ${this.puzzleId}`);
      }
      this.puzzleData = data;
      this.referenceOpen = false; // a new puzzle type may have no reference
      // A swap is for the game it was made in: a tap must not open the next
      // one doing its second action.
      this.swapMouseButtons = false;
      this.defaultHelpLabel = `${this.puzzleData.name} Help`;
    }
    if (this.puzzleId && (!this.session || changedProperties.has("puzzleId"))) {
      void this.openSession();
    }
    // Crossing into another window shape, or losing the room to dock, switches
    // at once to that layout's own Menu state. What was chosen is in the
    // settings and stays there.
    const { shape, menuDocks } = this.layout;
    this.shape = shape;
    const menuChoiceFor = `${shape} ${menuDocks ? "docked" : "over"}`;
    if (menuChoiceFor !== this.menuChoiceFor) {
      this.menuChoiceFor = menuChoiceFor;
      this.menuChoice = null;
    }
  }

  /** The flashing reference and the marks it was measured in, read where the
   * words render; the leader drawn for it, so one is drawn once. */
  private leaderFor: { ref: number; marks: HintReferenceMarks | null } | null = null;
  private leaderDrawn: { ref: number; marks: HintReferenceMarks | null } | null = null;
  private leader?: SVGSVGElement;

  /**
   * A line from the pressed pill to the nearest edge of its marks on the
   * board, in the pill's color, fading with the flash: while it is pressed
   * only, since a standing line across the board reads as a wire or an edge
   * in the games made of lines.
   */
  private drawLeader(): void {
    const at = this.leaderFor;
    const drawn = this.leaderDrawn;
    if (at?.ref === drawn?.ref && at?.marks === drawn?.marks) return;
    this.leaderDrawn = at;
    this.leader?.remove();
    this.leader = undefined;
    const marks = at?.marks;
    const ref = at && marks?.refs[at.ref];
    if (!marks || !ref?.box) return;
    const root = this.shadowRoot;
    const pill = root?.querySelector<HTMLElement>(
      `.hint[role=status] .hint-ref[data-ref="${at.ref}"]`,
    );
    const board = root
      ?.querySelector("puzzle-view-interactive")
      ?.shadowRoot?.querySelector("canvas:not(.hint-flash):not(.hint-colors)");
    if (!pill || !board) return;
    const b = board.getBoundingClientRect();
    const scale = b.width / marks.width;
    const p = pill.getBoundingClientRect();
    const from = { x: p.left + p.width / 2, y: p.top };
    // The nearest pixel the marks hold, not the nearest edge of the box round
    // them: marks spread over the board leave their box mostly bare.
    const near = nearestMarked(
      ref.alpha,
      marks.width,
      (from.x - b.left) / scale,
      (from.y - b.top) / scale,
    );
    if (!near) return;
    const to = { x: b.left + near.x * scale, y: b.top + near.y * scale };
    const color =
      this.puzzle?.hintReferenceColorsIn(currentColorScheme.get())[at.ref] ??
      "var(--app-color-hint-ink)";
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.classList.add("hint-leader");
    svg.setAttribute("aria-hidden", "true");
    const line = document.createElementNS(ns, "line");
    for (const [k, v] of Object.entries({ x1: from.x, y1: from.y, x2: to.x, y2: to.y }))
      line.setAttribute(k, String(v));
    const dot = document.createElementNS(ns, "circle");
    for (const [k, v] of Object.entries({ cx: to.x, cy: to.y, r: 3.5 }))
      dot.setAttribute(k, String(v));
    svg.style.setProperty("--ref-color", color);
    svg.append(line, dot);
    root?.append(svg);
    this.leader = svg;
    svg.animate([{ opacity: 1 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], {
      duration: HINT_FLASH_MS,
      easing: "ease-in",
      fill: "forwards",
    });
  }

  protected override updated(changedProperties: PropertyValues) {
    super.updated(changedProperties);
    void this.session?.holdTimer(this.exampleOpen);
    this.drawLeader();
    // A modal dialog is opened by a call, not by an attribute.
    const over = this.menuOver;
    if (over && this.menuOpen) this.keepClearOfBar(over);
    if (over && this.menuOpen !== over.open) {
      if (this.menuOpen) over.showModal();
      else over.close();
    }
  }

  /**
   * The Menu over the board stops at the Bar, and its backdrop is clear over
   * it: the `Menu` button that opened it stays in view where it was, and a tap
   * there closes it, as a tap anywhere outside the Menu does.
   */
  private keepClearOfBar(over: HTMLDialogElement) {
    const bar = this.shadowRoot?.querySelector("puzzle-bar");
    if (!bar) return;
    const screen = this.getBoundingClientRect();
    const rect = bar.getBoundingClientRect();
    const beside = bar.along === "side";
    const atLeft = rect.left - screen.left < screen.right - rect.right;
    const clear = {
      bottom: beside ? 0 : screen.bottom - rect.top,
      left: beside && atLeft ? rect.right - screen.left : 0,
      right: beside && !atLeft ? screen.right - rect.left : 0,
    };
    for (const [edge, px] of Object.entries(clear)) {
      over.style.setProperty(`--bar-clear-${edge}`, `${px}px`);
    }
  }

  override render() {
    if (!this.puzzleData) {
      throw new Error("PuzzleScreen.render without puzzleData");
    }

    if (this.screenshot && import.meta.env.DEV) {
      return this.renderCaptureMode();
    }

    return html`
      <puzzle-context .puzzle=${this.puzzle}>
        ${this.renderPanels()}

        <puzzle-switcher current=${this.puzzleId}></puzzle-switcher>
        ${settings.showEndNotification ? this.renderEndNotification() : nothing}
        <dynamic-content></dynamic-content>
      </puzzle-context>
    `;
  }

  /**
   * The layout in force: the window's shape, the player's choices for that
   * shape over its default, and whether the Menu can dock.
   *
   * A Menu that cannot dock without squeezing the board opens over it instead.
   * The stored choice is read here and never written, so it is in force again
   * when the window has the room.
   */
  private get layout() {
    const { width, height, rem } = windowSize.get();
    const shape = windowShape(width, height, rem);
    const choice = settings.layoutFor(shape);
    return {
      shape,
      choice,
      controlsSide: settings.layoutControlsSide,
      menuDocks: choice.keepMenuOpen && menuFits(width, height, rem, choice),
    };
  }

  /** Whether the Menu is showing: what the player last did with it in this
   * layout, or open exactly when it docks. */
  private get menuOpen(): boolean {
    return this.menuChoice ?? this.layout.menuDocks;
  }

  /**
   * The three panels and the board, as one grid whose areas the layout
   * chooses (`puzzle/main/layout.ts`). Each panel names its area and nothing else,
   * so where a panel docks is a property of the template and never of the
   * panel.
   */
  private renderPanels(): TemplateResult {
    const { shape, choice, controlsSide, menuDocks } = this.layout;
    const menuOpen = this.menuOpen;
    const grid = gridLayout({
      shape,
      controlsSide,
      bar: choice.bar,
      controls: choice.controls,
      menuDocked: menuDocks && menuOpen,
      reference: this.referenceOpen,
    });
    const gridStyle = styleMap({
      gridTemplateAreas: gridTemplateAreas(grid.areas),
      gridTemplateColumns: grid.columns.join(" "),
      gridTemplateRows: grid.rows.join(" "),
    });
    return html`
      <main class="controls-${controlsSide}" style=${gridStyle}>
        ${this.renderTopBar()}

        <div class="board-area">
          <puzzle-view-interactive
              role="figure"
              aria-label="interactive puzzle displayed as an image"
              ?longPress=${settings.rightButtonLongPress}
              ?swapMouseButtons=${this.swapMouseButtons}
              ?twoFingerTap=${settings.rightButtonTwoFingerTap}
              secondaryButtonAudioVolume=${settings.rightButtonAudioVolume}
              secondaryButtonHoldTime=${settings.rightButtonHoldTime}
              secondaryButtonDragThreshold=${settings.rightButtonDragThreshold}
              max-scale=${settings.maxScale}
              @puzzle-key-unhandled=${this.handleUnhandledPuzzleKey}
          >
            <wa-skeleton slot="loading" effect="sheen"></wa-skeleton>
          </puzzle-view-interactive>
        </div>

        ${this.renderWords()}

        <puzzle-game-controls
            along=${choice.controls}
            ?reference-open=${this.referenceOpen}
            @click=${this.handleChromeClick}
            @puzzle-key-drag=${this.handleKeyDrag}
        ></puzzle-game-controls>

        <puzzle-bar
            along=${choice.bar}
            length=${this.barLength}
            ?menu-first=${choice.bar === "bottom" && controlsSide === "right"}
            ?menu-open=${menuOpen}
            ?menu-over=${menuOpen && !menuDocks}
            ?swap-buttons=${this.swapMouseButtons}
            @puzzle-swap-buttons=${this.handleSwapButtons}
            @puzzle-bar-fit=${this.handleBarFit}
            @puzzle-menu-toggle=${this.toggleMenu}
            @click=${this.handleChromeClick}
        ></puzzle-bar>

        ${
          menuDocks && menuOpen
            ? html`<aside
                  class="menu-dock"
                  aria-label="Menu"
                  @click=${this.handleChromeClick}
                  @puzzle-menu-close=${this.toggleMenu}
              >${this.renderMenu()}</aside>`
            : nothing
        }
        ${
          this.referenceOpen
            ? html`<reference-panel
                @reference-close=${this.handleReferenceClose}
              ></reference-panel>`
            : nothing
        }
      </main>

      ${
        menuDocks
          ? nothing
          : html`<dialog
                class="menu-over ${shape === "tall" ? "sheet" : `drawer-${controlsSide === "right" ? "left" : "right"}`}"
                aria-label="Menu"
                @click=${this.handleMenuOverClick}
                @close=${this.handleMenuOverClosed}
                @keydown=${this.handleMenuOverKeyDown}
                @wa-select=${this.handleMenuOverSelect}
                @puzzle-menu-close=${this.toggleMenu}
            >${this.renderMenu()}</dialog>`
      }
    `;
  }

  /** A key dragged off the Game controls goes to the board, which answers in
   * the event. */
  private handleKeyDrag = (event: CustomEvent<KeyDrag>) => {
    this.shadowRoot?.querySelector("puzzle-view-interactive")?.dragKey(event.detail);
  };

  /** The Menu's content, the same whether it is docked or over the board. */
  private renderMenu(): TemplateResult {
    return html`
      <puzzle-menu
          bar-length=${this.barLength}
          gameName=${this.puzzleData?.name ?? ""}
          helpHref=${helpUrl(this.puzzleId).href}
      ></puzzle-menu>
    `;
  }

  /**
   * The readout row: back, the game's name, its parameter chips, then the
   * solve timer when the player has it on. **Readouts, not commands**, in one
   * row at 320px: the commands are in the three panels, so nothing here
   * competes for the width.
   *
   * **The move counter is not here.** It is the timeline control, and the
   * Menu's Board group carries it. It was the widest item in the row, and with
   * the timer on it squeezed the game's name to two letters.
   */
  private renderTopBar(): TemplateResult {
    return html`
      <header class="top-bar">
        <a class="top-back" href=${homePageUrl().href} aria-label="All puzzles">
          <wa-icon name="back-to-catalog"></wa-icon>
          <span class="top-back-label">All puzzles</span>
        </a>
        <h1 class="top-name">
          <button
              class="top-name-button"
              type="button"
              aria-haspopup="dialog"
              title="Switch puzzle"
              @click=${this.openPuzzleSwitcher}
          >
            <span class="top-name-text">${this.puzzleData?.name ?? ""}</span>
            <wa-icon library="system" name="chevron-down" aria-hidden="true"></wa-icon>
          </button>
        </h1>
        <puzzle-type-menu
            class="top-chips"
            presentation="chips"
            placement="bottom"
        ></puzzle-type-menu>
        <puzzle-timer></puzzle-timer>
      </header>
    `;
  }

  /**
   * What the app has to say about the board, under it at every size: the
   * game's status line, the hint's explanation, and a deal still being looked
   * for.
   *
   * **None of it is in a panel**, so showing or clearing a hint moves no
   * control: the board gives up the height. It sits above a bottom Bar, where
   * a thumb resting on the controls cannot cover the sentence that explains
   * the move.
   */
  private renderWords(): TemplateResult {
    const puzzle = this.puzzle;
    // Read with the scheme, so a scheme changed under a hint re-words it.
    const scheme = currentColorScheme.get();
    const spans = puzzle?.activeHintSpansIn(scheme) ?? [];
    // A check's own words outrank a hint's: they answer the press just made.
    const message = puzzle?.checkMessage ?? null;
    const explanation = message
      ? [{ text: message.text, ref: null }]
      : spans.length
        ? spans
        : puzzle?.helpMessage
          ? [{ text: puzzle.helpMessage, ref: null }]
          : null;
    const refusal = message?.refusal === true;
    const lead =
      message !== null || (spans.length > 0 && puzzle?.checkVerdict)
        ? "Check"
        : (puzzle?.hintJourney ?? "");
    const flashing = puzzle?.hintFlashing ?? null;
    const colors = puzzle?.hintReferenceColorsIn(scheme) ?? [];
    // Read here, so the leader is drawn again when the marks are measured, and
    // taken away while a move carries them off.
    this.leaderFor =
      flashing === null || puzzle?.hintMovedMarks.includes(flashing)
        ? null
        : { ref: flashing, marks: puzzle?.hintMarks ?? null };
    const wantsStatus = puzzle?.wantsStatusbar ?? false;
    const status = wantsStatus ? puzzle?.statusbarText : null;
    return html`
      <div class="words">
        ${
          // A status line is part of the board, not a command: Flood's move
          // limit, Mines' remaining count. Absent for a game that has none.
          // A game that has one keeps its room while it says nothing, as the
          // hint's is kept: Rectangles' says a rectangle's size only while
          // one is dragged, and its line coming in shrank the board under
          // the pointer mid-drag, a square off by the drag's end.
          wantsStatus
            ? html`<div class="status" role="status">${status || " "}</div>`
            : nothing
        }
        ${
          // Apart from the hint: the board in play takes moves and hints while
          // a deal is looked for, and the way out stays in reach through them.
          // Above the hint, which stands on the panel under it.
          puzzle?.dealMessage
            ? html`<div class="deal" @click=${this.handleChromeClick}>
                <span>
                  <span role="status">${puzzle.dealMessage}</span>
                  <!-- Outside the live region, which would read out every second of it. -->
                  <span class="deal-wait">${puzzle.dealWait}</span>
                </span>
                ${
                  puzzle.canStopDeal
                    ? html`<button type="button" data-command=${"stop-deal" satisfies PuzzleCommandId}>Stop</button>`
                    : nothing
                }
              </div>`
            : nothing
        }
        ${
          // In a game with a hint, the hint's room is kept whether or not a
          // hint is showing, so showing one does not shrink the board.
          explanation || puzzle?.canHint
            ? html`<div class="hint-room">${
                puzzle?.canHint
                  ? html`<div class="hint hint-sizer" aria-hidden="true" inert>
                      <span class="hint-journey">${LONGEST_JOURNEY}</span>
                      <span>${renderHintSpans(puzzle, LONGEST_HINT, null, [])}</span>
                    </div>`
                  : nothing
              }${
                explanation
                  ? html`<div
                        class="hint ${refusal ? "refusal" : ""}"
                        role=${refusal ? "alert" : "status"}
                        @click=${this.handleChromeClick}
                    >
                      ${lead ? html`<span class="hint-journey">${lead}</span>` : nothing}
                      <span>${renderHintSpans(puzzle, explanation, flashing, colors)}</span>
                    </div>`
                  : nothing
              }</div>`
            : nothing
        }
      </div>
    `;
  }

  /**
   * Minimal dev-only layout for `?screenshot` icon capture: just the
   * canvas plus a capture bar (re-roll the board, then capture both
   * committed icon PNGs). Keeps `puzzle-context` so the puzzle still
   * loads and renders. See `src/puzzle/main/icon-capture.ts`.
   */
  private renderCaptureMode(): TemplateResult {
    return html`
      <puzzle-context .puzzle=${this.puzzle}>
        <main class="capture-mode">
          <header class="capture-bar">
            <span class="capture-title">Icon capture · ${
              this.puzzleData?.name ?? this.puzzleId
            }</span>
            <wa-button
                size="small" appearance="filled" variant="neutral"
                data-command=${"new-game" satisfies PuzzleCommandId}
            >
              <wa-icon slot="start" name="new-game"></wa-icon>
              New game
            </wa-button>
            <wa-button
                size="small" appearance="filled" variant="brand"
                data-command=${"capture-icons" satisfies PuzzleCommandId}
                ?disabled=${!this.session?.loaded}
            >
              <wa-icon slot="start" name="copy-image"></wa-icon>
              Capture icons
            </wa-button>
          </header>

          <puzzle-view-interactive
              role="figure"
              aria-label="interactive puzzle displayed as an image"
              max-scale=${settings.maxScale}
          >
            <wa-skeleton slot="loading" effect="sheen"></wa-skeleton>
          </puzzle-view-interactive>
        </main>

        <dynamic-content></dynamic-content>
      </puzzle-context>
    `;
  }

  private renderEndNotification() {
    const otherPuzzlesUrl = homePageUrl().href;
    return html`
      <puzzle-end-notification>
        <wa-button
            slot="extra-actions-solved"
            data-command=${"share" satisfies PuzzleCommandId}
        >
          <wa-icon slot="start" name="share"></wa-icon>
          Share
        </wa-button>
        <wa-button
            slot="extra-actions-solved"
            data-command=${"change-type" satisfies PuzzleCommandId}
        >
          <wa-icon slot="start" name="puzzle-type"></wa-icon>
          Change type
        </wa-button>
        <wa-button
            slot="extra-actions-solved"
            href=${otherPuzzlesUrl}
        >
          <wa-icon slot="start" name="back-to-catalog"></wa-icon>
          Other puzzles
        </wa-button>
      </puzzle-end-notification>
    `;
  }

  private handleSwapButtons = (event: SwapButtonsEvent) => {
    this.swapMouseButtons = event.detail.swap;
  };

  private handleBarFit = (event: PuzzleBarFitEvent) => {
    this.barLength = event.detail.length;
  };

  //
  // Commands
  //

  private get boardView() {
    return this.shadowRoot?.querySelector("puzzle-view-interactive");
  }

  protected override registerCommandHandlers() {
    super.registerCommandHandlers();
    Object.assign(this.commandMap, {
      "capture-icons": this.handleCaptureIcons,
      "change-type": this.showTypeMenu,
      "check-and-save": this.handleCheckAndSave,
      "check-only": this.handleCheckOnly,
      "quick-load": this.handleQuickLoad,
      undo: () => this.puzzle?.undo(),
      redo: () => this.puzzle?.redo(),
      "mark-all": this.handleMarkAll,
      "toggle-pencil-mode": this.handleTogglePencilMode,
      "toggle-auto-hint": this.handleAutoHintToggle,
      "switch-puzzle": this.openPuzzleSwitcher,
      "copy-image": () => this.puzzle?.copyImage(currentColorScheme.get()),
      "enter-gameid": this.showEnterGameIDDialog,
      "load-game": this.showLoadGameDialog,
      "new-game": () => this.puzzle && dealNewGame(this.puzzle),
      "solved-example": () => this.showExample(),
      "stop-deal": () => this.puzzle?.stopDeal(),
      redraw: () => this.boardView?.redraw(),
      "zoom-in": () => this.boardView?.zoomView(ZOOM_STEP),
      "zoom-out": () => this.boardView?.zoomView(1 / ZOOM_STEP),
      "fit-board": () => this.boardView?.fitView(),
      "restart-game": () => this.puzzle?.restartGame(),
      "save-game": this.showSaveGameDialog,
      "toggle-reference": this.toggleReference,
      share: this.showShareDialog,
      solve: () => this.puzzle?.solve(),
      hint: () => this.puzzle?.hint(),
    } satisfies Record<PuzzleCommandId, CommandHandler>);
  }

  /**
   * Give the keyboard back to the board.
   *
   * Every control here is a one-shot action on the puzzle, and the board is
   * what the player wants to be typing at once it has run. Nothing else does
   * it: the game menu focuses its own trigger as it closes, a clicked button
   * keeps focus on itself, and `handleBubbledKeyDown`'s redirect only steps in
   * when *nothing at all* is focused — so without this a single click leaves
   * the board deaf in every keyboard-playable game.
   *
   * Always deferred a microtask, because both `wa-dropdown` (as it closes) and
   * a clicked button focus themselves out from under us otherwise.
   */
  private focusBoard() {
    queueMicrotask(() => {
      this.shadowRoot
        ?.querySelector("puzzle-view-interactive")
        ?.focus({ preventScroll: true });
    });
  }

  /**
   * Commands — the game menu, and every `data-command` control.
   *
   * Commands that open a dialog need no exception: the dialog takes focus for
   * itself when it opens, and because we moved focus first it hands it back to
   * the *board* when it closes, rather than to whichever button opened it.
   */
  protected override handleCommand(command: string): boolean {
    const handled = super.handleCommand(command);
    if (handled) {
      // A command chosen from a Menu that is over the board has been chosen:
      // a menu that stays open over the result of its own command is covering
      // the thing the player asked to see. A docked Menu covers nothing.
      this.closeMenuOver();
      this.focusBoard();
    }
    return handled;
  }

  /**
   * A click anywhere in the chrome hands the keyboard back to the board.
   *
   * Two things must NOT hand focus over. A click that *opens* a menu, because
   * the open menu needs the focus for its own arrow-key navigation — hence the
   * `slot="trigger"` test. And a keyboard activation (tab to the control, press
   * Enter), which arrives as a click with `detail === 0`: that user is moving
   * through the tab order deliberately and would not thank us for throwing them
   * out of it. Only a real pointer click hands the keyboard back.
   *
   * This is separate from `handleCommand`'s own `focusBoard` because a control
   * may be a `data-command` *and* a menu trigger; the composed-path test is
   * what tells them apart, and only a real event carries a path.
   */
  private handleChromeClick = (event: MouseEvent) => {
    if (event.detail === 0) return;
    const opensAMenu = event
      .composedPath()
      .some((el) => el instanceof HTMLElement && el.getAttribute("slot") === "trigger");
    if (!opensAMenu) this.focusBoard();
  };

  /** Toggle the non-blocking reference panel (the Game controls' reference
   * button routes here via `data-command="toggle-reference"`).
   * Closing deliberately KEEPS any board spotlight: on a small screen the common
   * flow is mark a domino, close the (large) panel to see the board, then place
   * it. Escape (or re-clicking the chip) clears the spotlight. */
  private toggleReference() {
    this.referenceOpen = !this.referenceOpen;
  }

  private handleReferenceClose = () => {
    this.referenceOpen = false;
  };

  private async showShareDialog(panel?: string) {
    await import("../dialogs/share-dialog.ts");
    const dialog = this.screenDialog("share-dialog");
    await dialog?.show();
    if (panel) await dialog?.showPanel(panel);
  }

  private async showLoadGameDialog() {
    await import("../dialogs/saved-game-dialogs.ts");
    const dialog = this.screenDialog("load-game-dialog", (made) => {
      made.addEventListener("load-game-import", this.handleImportGame);
      made.addEventListener("load-game-load", this.handleLoadGame);
    });
    if (dialog && !dialog.open) {
      dialog.puzzleId = this.puzzleId;
      dialog.gameInProgress = this.puzzle?.played ?? false;
      await dialog.show();
    }
  }

  private async showSaveGameDialog() {
    await import("../dialogs/saved-game-dialogs.ts");
    const dialog = this.screenDialog("save-game-dialog", (made) => {
      made.addEventListener("save-game-export", this.handleExportGame);
      made.addEventListener("save-game-save", this.handleSaveGame);
    });
    if (dialog && !dialog.open) {
      dialog.puzzleId = this.puzzleId;
      dialog.filename =
        this.session?.savedFilename ??
        (await savedGames.makeUntitledFilename(this.puzzleId));
      await dialog.show();
    }
  }

  private async showEnterGameIDDialog() {
    await import("../dialogs/enter-gameid-dialog.ts");
    await this.screenDialog("enter-gameid-dialog")?.show();
  }

  private handleLoadGame = async (event: HTMLElementEventMap["load-game-load"]) => {
    // (a dialog's event listener: must be a self-bound function)
    const dialog = event.target as HTMLElementTagNameMap["load-game-dialog"];
    const { filename } = event.detail;
    const session = this.session;
    if (session?.puzzle && filename) {
      event.preventDefault(); // we'll close the dialog if successful
      const error = await session.loadSavedGame(filename);
      if (error !== null) {
        // TODO: display error in dialog (like enter-gameid-dialog does)
        await showAlert({
          label: "Unable to load game",
          message: error,
          type: "error",
        });
      } else {
        dialog.open = false;
      }
    }
  };

  private handleSaveGame = async (event: HTMLElementEventMap["save-game-save"]) => {
    // (a dialog's event listener: must be a self-bound function)
    const dialog = event.target as HTMLElementTagNameMap["save-game-dialog"];
    const { filename } = event.detail;
    const session = this.session;
    if (session?.puzzle && filename) {
      event.preventDefault(); // we'll close the dialog if successful
      await session.saveGameAs(filename);
      dialog.open = false;
    }
  };

  private handleImportGame = async (
    _event: HTMLElementEventMap["load-game-import"],
  ) => {
    // (a dialog's event listener: must be a self-bound function)
    const puzzle = this.puzzle;
    if (!puzzle) return;
    const file = await pickFile(".sav,.txt");
    if (!file) return;
    const read = readGameFile(new Uint8Array(await file.arrayBuffer()));
    let errorMessage: string | null;
    if ("error" in read) {
      errorMessage = read.error;
    } else {
      const [{ save, checkpoints }] = read.games;
      errorMessage = await puzzle.loadGame(save, checkpoints);
    }
    if (errorMessage) {
      await showAlert({
        label: "Unable to import game",
        message: `${file.name}: ${errorMessage}`,
        type: "error",
      });
    }
  };

  private handleExportGame = async (event: HTMLElementEventMap["save-game-export"]) => {
    // (a dialog's event listener: must be a self-bound function)
    const puzzle = this.puzzle;
    if (puzzle) {
      const data = writeGameFile([
        {
          puzzleId: puzzle.puzzleId,
          save: await puzzle.saveGame(),
          checkpoints: [...puzzle.checkpoints],
        },
      ]);
      const blob = new Blob([data], { type: "application/octet-stream" });
      const dateStr = new Date().toLocaleString();
      const filename = event.detail.filename || `${puzzle.displayName} ${dateStr}`;
      downloadBlob(blob, `${filename}.sav`);
    }
  };

  private async handleCaptureIcons() {
    // Dev-only: produce the two committed icon PNGs from the live board.
    // A prototype method, not an arrow field, so it exists when the base-class
    // constructor calls registerCommandHandlers.
    const puzzle = this.puzzle;
    if (!puzzle) return;
    const { captureIcons } = await import("../puzzle/main/icon-capture.ts");
    await captureIcons(puzzle, this.puzzleId, currentColorScheme.get());
  }

  /**
   * Combined Check-&-Save (shared with the toolbar button and Cmd/Ctrl+S
   * — logic in `quick-save-actions.ts`). A prototype method, not an arrow
   * field, so it exists when the base-class constructor calls
   * `registerCommandHandlers`.
   */
  private async handleCheckAndSave() {
    if (this.puzzle) await checkAndSave(this.puzzle);
  }

  /** Restore the quick-save slot for the current puzzle — `Back to last save`. */
  private async handleQuickLoad() {
    if (this.puzzle) await quickLoadPuzzle(this.puzzle);
  }

  /**
   * `Check without saving` — the quiet sibling of Check & save: the same check
   * (`Puzzle.check`), without the save.
   *
   * The combined command is deliberate and is what most players want: it
   * verifies first and refuses to save over a mistake, so a saved checkpoint is
   * a known-good one. What it cannot serve is a narrow case created by the
   * store: **the quick-save slot is one per puzzle**, so checking overwrites
   * it. A player who saved deliberately before a speculative branch, and then
   * checks while the board is still consistent, silently loses the position
   * they were keeping. That player wants this.
   *
   * The engine has already highlighted what it found by the time this
   * resolves, and the report is under the board where Check & save's is: a
   * wrong board in the warning color, and a judged last move in its verdict.
   */
  private async handleCheckOnly() {
    const puzzle = this.puzzle;
    if (!puzzle?.canCheck) return;
    const verdict = await puzzle.check();
    switch (verdict.kind) {
      case "mistakes": {
        const n = verdict.count;
        puzzle.showCheckMessage(
          `${mistakesFound(n)}. The problem ${n === 1 ? "cell is" : "cells are"} ` +
            "highlighted. Your last save is untouched.",
          true,
        );
        return;
      }
      case "dead-end":
        puzzle.showCheckMessage(`Dead end: ${verdict.reason}`, true);
        return;
      case "solvable":
      case "unsettled":
        if (!verdict.judged) puzzle.showCheckMessage(CHECK_FOUND[verdict.kind], false);
        return;
      default:
        assertNever(verdict, "check without saving");
    }
  }

  /** Send the Mark-all press: fill every cell that has no pencil marks yet,
   * else clear the candidates already ruled out by a placed value. Its own
   * code and not the letter M, which is a value on some boards. */
  private async handleMarkAll() {
    await this.puzzle?.processKey(MARK_ALL_BUTTON);
  }

  /** The bare P shortcut: send the Marks key's code, which toggles pencil mode in
   * every game that has one. Reached only once the game has declined `p`, so a
   * game typing that letter keeps it. */
  private async handleTogglePencilMode() {
    await this.puzzle?.processKey(PENCIL_MODE_BUTTON);
  }

  /** `Auto-solve for me`, and `Stop auto-solving` while it runs. */
  private handleAutoHintToggle() {
    const puzzle = this.puzzle;
    if (!puzzle) return;
    if (puzzle.autoHintActive) {
      puzzle.stopAutoHint();
    } else {
      puzzle.startAutoHint();
    }
  }

  /** The quick-switch, shared with the home screen: `Ctrl/Cmd+K`, and the
   * `Switch puzzle…` row in the Menu, so touch can switch puzzles too. */
  private openPuzzleSwitcher() {
    this.shadowRoot?.querySelector("puzzle-switcher")?.open();
  }

  /** The Menu over the board, where it does not dock: a sheet in a tall
   * window, a drawer on the Menu's side in a wide one. */
  private get menuOver(): HTMLDialogElement | null {
    return this.shadowRoot?.querySelector<HTMLDialogElement>(".menu-over") ?? null;
  }

  /**
   * The Bar's `Menu` button, and the Menu's own close button. The choice is
   * for this layout and this visit: it is dropped when the layout changes, and
   * `Keep the Menu open` in Preferences is what says how it starts.
   */
  private toggleMenu = () => {
    this.menuChoice = !this.menuOpen;
  };

  private closeMenuOver() {
    if (!this.layout.menuDocks) this.menuChoice = false;
  }

  /** The dialog closed itself (Escape): keep the state in step with it. */
  private handleMenuOverClosed = () => {
    this.menuChoice = false;
  };

  /** Escape closes the Menu and goes no further: the board must not also see
   * it and drop a reference spotlight the player never asked to lose. */
  private handleMenuOverKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") event.stopPropagation();
  };

  /**
   * A choice made in a menu inside the Menu, a checkpoint picked from the
   * timeline, closes a Menu that is over the board, as a command chosen from
   * it does. The trigger that opened that menu must *not* close it, which is
   * why the timeline is a menu here and not a command: closing the Menu takes
   * the timeline with it.
   */
  private handleMenuOverSelect = () => {
    this.closeMenuOver();
    this.focusBoard();
  };

  /** A tap does both jobs: outside the Menu it dismisses, inside it hands the
   * keyboard back like any other chrome click. */
  private handleMenuOverClick = (event: MouseEvent) => {
    closeOnBackdropClick(event);
    this.handleChromeClick(event);
  };

  private async showTypeMenu() {
    // (from the button in the puzzle-end-notification)
    await this.shadowRoot?.querySelector("puzzle-end-notification")?.hide();
    this.shadowRoot?.querySelector("puzzle-type-menu")?.show();
  }

  /** Open this visit's session, and the rules over its first board where the
   * puzzle has not been met. */
  private async openSession(): Promise<void> {
    void this.session?.dispose();
    const session = new GameSession(
      {
        puzzleId: this.puzzleId,
        gameId: this.gameId,
        position: this.position,
        params: this.params,
        chosenParams: this.chosenParams,
      },
      this.showSessionReport,
    );
    this.session = session;
    const { puzzleId } = this;
    // Fetched alongside the deal, which can be the slower of the two.
    const firstOpenRules = settings.loaded.then(async () =>
      (await settings.isIntroduced(puzzleId))
        ? null
        : (await import("../components/first-open-card.ts")).fetchRules(puzzleId),
    );
    await session.start();
    const rules = await firstOpenRules;
    const { puzzle } = session;
    if (rules && puzzle && this.session === session) {
      await this.updateComplete;
      await this.showFirstOpenCard(puzzleId, titleOf(puzzleId), rules);
    }
  }

  private showSessionReport = (report: SessionReport) => {
    switch (report.kind) {
      case "type-not-restored":
        // It names no board of its own: a saved game restored after it may
        // bring its own type.
        showToast({
          label: "Your last board type could not be restored",
          message: "It may be from an older version of the app.",
          type: "warning",
          duration: 6000,
        });
        return;
      case "bad-url-type":
        void showAlert({
          label: "Ignoring invalid type in URL",
          message: report.error,
          detail: `type=${report.params}`,
          type: "warning",
        });
        return;
      case "bad-url-id":
        void showAlert({
          label: "Ignoring invalid id in URL",
          message: report.error,
          detail: `id=${report.gameId}`,
          type: "warning",
        });
        return;
      case "position-not-read":
        void showAlert({
          label: "Opened without its marks",
          message:
            "The marks in this link can’t be read, so the board is as it was dealt. " +
            "The link may be cut short, or from a newer version of the app.",
          type: "warning",
        });
        return;
      default:
        assertNever(report, "session report");
    }
  };

  /** The game's rules over its board, on its first open. Recorded as it is
   * shown, so a card closed by quitting the app does not come back. */
  private async showFirstOpenCard(
    puzzleId: string,
    name: string,
    rules: DocumentFragment,
  ) {
    await settings.setIntroduced(puzzleId);
    // The card hands focus back to whatever had it as it opened.
    this.focusBoard();
    await new Promise<void>(queueMicrotask);
    const card = await this.dynamicContent?.addItem({
      tagName: "first-open-card",
      render: () => html`
        <first-open-card @examine-example=${this.showExample}></first-open-card>
      `,
    });
    await card?.show(puzzleId, name, rules);
  }

  /** A solved example at the size of the player's board, which waits under it
   * untouched. The card closes only once the example covers it: the one
   * history entry that Back pops is dropped when no dialog is open. */
  private showExample = async () => {
    const { puzzle } = this;
    if (!puzzle || this.exampleOpen) return;
    this.exampleOpen = true;
    try {
      await import("../components/example-view.ts");
      const example = await this.dynamicContent?.addItem({
        tagName: "example-view",
        render: () => html`
          <example-view @example-closed=${this.handleExampleClosed}></example-view>
        `,
      });
      await example?.show(
        puzzle.puzzleId,
        titleOf(puzzle.puzzleId),
        puzzle.currentParams,
      );
    } catch (error) {
      this.exampleOpen = false;
      throw error;
    }
    this.dynamicContent?.querySelector("first-open-card")?.close();
  };

  private handleExampleClosed = () => {
    this.exampleOpen = false;
    this.focusBoard();
  };

  /**
   * The always-on chords, from `shortcuts.ts` — the same table the Bar and the
   * Menu read to label a control, so a shown key is a bound key by construction.
   *
   * `preventDefault` on a match, which is what suppresses the browser's own
   * `Ctrl/Cmd+S` save dialog; the modifier means these can never collide with a
   * game's letter input, because the board declines a key with Ctrl held
   * (`wantsKeyEvent`).
   */
  private handleBubbledKeyDown = async (event: KeyboardEvent) => {
    // The keys are the open dialog's: an undo in its text field is the field's,
    // and the board under it is not to be played unseen.
    if (dialogIsOpen()) return;
    const chord = chordCommand(event);
    if (chord) {
      event.preventDefault();
      this.handleCommand(chord);
      return;
    }
    // Escape clears a reference spotlight — the quick dismiss for a highlight
    // that (deliberately) persists after the panel is closed. When the panel is
    // open, route through it so the chip deselects too; when closed, clear the
    // board spotlight directly. Doesn't preventDefault/stop, so it still
    // composes with any other Escape handling (e.g. closing a dialog).
    if (event.key === "Escape") {
      const panel = this.shadowRoot?.querySelector("reference-panel");
      if (panel) panel.clearSelection();
      else if (this.puzzle?.referenceTitle != null)
        void this.puzzle.selectReference(null);
    }
    // If a key event arrives at the document when nothing else is focused,
    // focus the puzzle and redirect the event to it.
    if (event.key === "Tab") {
      // Don't redirect keyboard navigation
      return;
    }
    const activeElement = document.activeElement;
    if (activeElement === document.body || activeElement === document.documentElement) {
      // Only redirect keys that are potentially handled by the puzzle.
      // (Don't focus the puzzle on Shift or Alt or NextTrack or FnLock.)
      const puzzleView = this.shadowRoot?.querySelector("puzzle-view-interactive");
      if (puzzleView?.wantsKeyEvent(event)) {
        puzzleView.focus();
        await puzzleView.handleKeyEvent(event);
      }
    }
  };

  /**
   * A bare letter the game turned down.
   *
   * This is where `u` / `r` / `n` / `h` become Undo / Redo / New game / Next
   * hint — **after** the game has had the key and declined it, which is what
   * makes the suppression a derivation rather than a roster. Undead keeps its
   * `z`/`v`/`g`, Salad keeps its letters, and neither had to say so anywhere.
   *
   * Behind `settings.oneKeyShortcuts` (default on), the same preference
   * upstream's `midend.c` carries — but where upstream must intercept the key
   * *before* the game runs, and therefore takes the letter away from every game
   * whenever the preference is on, this only ever spends a keypress nothing
   * else wanted.
   */
  private handleUnhandledPuzzleKey = (event: PuzzleKeyUnhandledEvent) => {
    if (!settings.oneKeyShortcuts) return;
    const command = bareCommand(event.detail);
    if (command) this.handleCommand(command);
  };

  //
  // Styles
  //

  static override styles = puzzleScreenStyles;
}

declare global {
  interface HTMLElementTagNameMap {
    "puzzle-screen": PuzzleScreen;
  }
}
