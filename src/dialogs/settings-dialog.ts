import type { WaSelectEvent } from "@awesome.me/webawesome";
import { consume } from "@lit/context";
import { SignalWatcher } from "@lit-labs/signals";
import { css, html, nothing } from "lit";
import { customElement, query, state } from "lit/decorators.js";
import { clamp } from "../engine/board/clamp.ts";
import type { PuzzleConfigChangeEvent } from "../puzzle/components/config.ts";
import { puzzleContext } from "../puzzle/main/contexts.ts";
import {
  type ShapeLayout,
  type WindowShape,
  windowShape,
} from "../puzzle/main/layout.ts";
import type { Puzzle } from "../puzzle/main/puzzle.ts";
import { formatBytes, isRunningAsApp, pwaManager } from "../services/pwa.ts";
import { savedGames } from "../store/saved-games.ts";
import { settings } from "../store/settings.ts";
import { APP_VERSION } from "../utils/app-version.ts";
import { audioClick } from "../utils/audio.ts";
import { autoBind } from "../utils/autobind.ts";
import { cssNative, cssWATweaks } from "../utils/css.ts";
import { downloadBlob, pickFile } from "../utils/file-io.ts";
import { windowSize } from "../utils/window-size.ts";
import { showAlert } from "./alert-dialog.ts";
import { AppDialog } from "./app-dialog.ts";

// Register components
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/checkbox/checkbox.js";
import "@awesome.me/webawesome/dist/components/details/details.js";
import "@awesome.me/webawesome/dist/components/dialog/dialog.js";
import "@awesome.me/webawesome/dist/components/divider/divider.js";
import "@awesome.me/webawesome/dist/components/dropdown/dropdown.js";
import "@awesome.me/webawesome/dist/components/dropdown-item/dropdown-item.js";
import "@awesome.me/webawesome/dist/components/icon/icon.js";
import "@awesome.me/webawesome/dist/components/progress-ring/progress-ring.js";
import "@awesome.me/webawesome/dist/components/radio/radio.js";
import "@awesome.me/webawesome/dist/components/radio-group/radio-group.js";
import "@awesome.me/webawesome/dist/components/slider/slider.js";
import "@awesome.me/webawesome/dist/components/spinner/spinner.js";

const SHAPE_HEADING: Readonly<Record<WindowShape, string>> = {
  tall: "For a tall window, like this one",
  wide: "For a wide window, like this one",
  short: "For a wide, short window, like this one",
};

const OTHER_SHAPES: Readonly<Record<WindowShape, string>> = {
  tall: "Wide windows and wide, short windows",
  wide: "Tall windows and wide, short windows",
  short: "Tall windows and wide windows",
};

const MAX_SCALE_MIN = 0.25;
const MAX_SCALE_MAX = 2.75; // stand-in for "infinity" in maxScale slider
const MAX_SCALE_STEP = 0.25;

@customElement("settings-dialog")
export class SettingsDialog extends SignalWatcher(AppDialog) {
  @consume({ context: puzzleContext, subscribe: true })
  @state()
  private puzzle?: Puzzle;

  @query("wa-details#advanced", true)
  private advancedPanel?: HTMLElementTagNameMap["wa-details"];

  // The element outlives each opening, and a check from an earlier one says
  // nothing about now: only a check since this opening may say "up to date".
  @state()
  private openedAt = 0;

  /** The download log's text while it is shown, else null. */
  @state()
  private downloadLog: string | null = null;

  /** The copy button's word: what the last press did. */
  @state()
  private downloadLogCopy: "Copy" | "Copied" | "Couldn’t copy: select the text" =
    "Copy";

  private downloadLogTimer: ReturnType<typeof setInterval> | null = null;

  protected override render() {
    return html`
      <wa-dialog label="Preferences" light-dismiss>
        ${this.renderPuzzleSection()}
        ${this.renderAppearanceSection()}
        ${this.renderLayoutSection()}
        ${this.renderMouseButtonsSection()}
        ${this.renderDataSection()}
        ${this.renderAdvancedSection()}
      </wa-dialog>
    `;
  }

  private renderPuzzleSection() {
    if (!this.puzzle) {
      // Preferences from index page: skip puzzle specific section.
      return nothing;
    }

    const puzzleName = this.puzzle.displayName;

    // Use autosubmit on the puzzle-preferences-form to apply changes immediately.
    // (settings-dialog does not use OK/Cancel flow.)
    return html`
      <wa-details open id="puzzle" name="panel">
        <div slot="summary">${puzzleName} preferences</div>
        <puzzle-preferences-form 
            autosubmit
            @puzzle-preferences-change=${this.handlePuzzlePreferencesChange}
          ></puzzle-preferences-form>
      </wa-details>
    `;
  }

  private renderAppearanceSection() {
    return html`
      <wa-details id="appearance" name="panel" summary="Appearance">
        <wa-radio-group
            orientation="horizontal"
            label="Color scheme"
            .value=${autoBind(settings, "colorScheme")}
        >
          <wa-radio value="light" appearance="button">Light</wa-radio>
          <wa-radio value="dark" appearance="button">Dark</wa-radio>
          <wa-radio value="system" appearance="button">System</wa-radio>
        </wa-radio-group>
        <wa-checkbox
            ?checked=${autoBind(settings, "showEndNotification")}
            hint="Victory message with “New game” button"
          >Show popup when solved</wa-checkbox>
        <wa-checkbox
            ?checked=${autoBind(settings, "showPuzzleKeyboard")}
            hint="On-screen buttons for puzzles that need keyboard input"
          >Show virtual keyboard</wa-checkbox>
        <wa-checkbox
            ?checked=${autoBind(settings, "oneKeyShortcuts")}
            hint="U undo, R redo, N new game, H next hint, + and - zoom, 0 fit the board — only in puzzles that don’t use that key"
          >Single-key shortcuts</wa-checkbox>
        <wa-slider
            label="Maximum puzzle scale"
            hint="How far to stretch smaller puzzles to fill the screen"
            .value=${clamp(settings.maxScale, MAX_SCALE_MIN, MAX_SCALE_MAX)}
            min=${MAX_SCALE_MIN}
            max=${MAX_SCALE_MAX}
            step=${MAX_SCALE_STEP}
            with-markers
            with-tooltip
            .valueFormatter=${(value: number) => (value >= MAX_SCALE_MAX ? "As large as fits" : `${Math.round(value * 100)}%`)}
            @change=${(event: Event) => {
              // (Special case for non-standard handling; no data-setting attr.)
              const value = Number.parseFloat((event.target as HTMLInputElement).value);
              settings.maxScale =
                value >= MAX_SCALE_MAX ? Number.POSITIVE_INFINITY : value;
            }}
        >
          <span slot="reference">${Math.round(MAX_SCALE_MIN * 100)}%</span>
          <span slot="reference" class="scale-1x">100%</span>
          <span slot="reference" class="scale-2x">200%</span>
          <span slot="reference">Max</span>
        </wa-slider>
      </wa-details>
    `;
  }

  /**
   * Where the puzzle screen's panels dock. The per-shape choices shown are the
   * ones for the window as it is now: a choice is judged by watching the board
   * rearrange behind this dialog, and only the current shape can show that.
   */
  private renderLayoutSection() {
    const { width, height, rem } = windowSize.get();
    const shape = windowShape(width, height, rem);
    const layout = settings.layoutFor(shape);
    const choose = (key: keyof ShapeLayout) => (event: Event) => {
      const { value } = event.target as HTMLInputElement;
      settings.setLayoutFor(shape, { [key]: value });
    };
    return html`
      <wa-details id="layout" name="panel" summary="Layout">
        <wa-radio-group
            orientation="horizontal"
            label="Game controls on the"
            hint="On every screen. The Menu opens on the other side."
            .value=${autoBind(settings, "layoutControlsSide")}
        >
          <wa-radio value="left" appearance="button">Left</wa-radio>
          <wa-radio value="right" appearance="button">Right</wa-radio>
        </wa-radio-group>
        <wa-divider></wa-divider>
        <div class="hint">${SHAPE_HEADING[shape]}</div>
        <wa-radio-group
            orientation="horizontal"
            label="Bar"
            .value=${layout.bar}
            @change=${choose("bar")}
        >
          <wa-radio value="bottom" appearance="button">Bottom</wa-radio>
          <wa-radio value="side" appearance="button">Side</wa-radio>
        </wa-radio-group>
        <wa-radio-group
            orientation="horizontal"
            label="Game controls"
            .value=${layout.controls}
            @change=${choose("controls")}
        >
          <wa-radio value="under" appearance="button">Under the board</wa-radio>
          <wa-radio value="side" appearance="button">Side</wa-radio>
        </wa-radio-group>
        <wa-checkbox
            ?checked=${layout.keepMenuOpen}
            hint="Where there is not, the Menu button opens it over the board"
            @change=${(event: Event) => {
              const { checked } = event.target as HTMLInputElement;
              settings.setLayoutFor(shape, { keepMenuOpen: checked });
            }}
          >Keep the Menu open when there is room</wa-checkbox>
        <div>
          <wa-button @click=${() => settings.resetLayoutFor(shape)}>
            Reset this shape to its default
          </wa-button>
          <div class="hint">
            ${OTHER_SHAPES[shape]} each keep their own choices.
          </div>
        </div>
      </wa-details>
    `;
  }

  private renderMouseButtonsSection() {
    // The wa-sliders use .value prop rather than value attr binding
    // to work around a bug where changes to the value attr aren't rendered.
    // https://github.com/shoelace-style/webawesome/issues/1273
    return html`
      <wa-details id="mouse" name="panel" summary="Mouse buttons">
        <div class="hint">
          Options for emulating the right mouse button on touch devices
        </div>
        <wa-checkbox
            hint="Swaps left and right mouse buttons (allows tap for right click)"
            ?checked=${autoBind(settings, "showMouseButtonToggle")}
          >Show <wa-icon name="mouse-left-button" label="left button"></wa-icon>
            ⁄ <wa-icon name="mouse-right-button" label="right button"></wa-icon>
            toggle</wa-checkbox>
        <wa-checkbox 
            hint="For right drag, long hold then move finger"
            ?checked=${autoBind(settings, "rightButtonLongPress")}
          >Long press for right click</wa-checkbox>
        <wa-checkbox 
            hint="For right drag, lift second finger then move first finger"
            ?checked=${autoBind(settings, "rightButtonTwoFingerTap")}
          >Two finger tap for right click</wa-checkbox>
        <wa-slider
            label="Audio feedback volume"
            .value=${autoBind(settings, "rightButtonAudioVolume")}
            min="0"
            max="100"
            step="5"
            hint="Click sound on long press or two finger tap"
            with-tooltip
            .valueFormatter=${(value: number) => (value > 0 ? value : "Off")}
            @click=${async (event: Event) => {
              // Audition click sound
              const slider: HTMLInputElement = event.target as HTMLInputElement;
              const volume = Number.parseInt(slider.value, 10);
              if (volume > 0) {
                await audioClick({ volume });
              }
            }}
        >
          <span slot="reference">Off</span>
          <span slot="reference">Max</span>
        </wa-slider>
        <wa-slider
            label="Detection time"
            .value=${autoBind(settings, "rightButtonHoldTime")}
            min="100"
            max="1000"
            step="25"
            hint="Long press length/​maximum delay for two finger tap"
            with-tooltip
            .valueFormatter=${(value: number) => `${value} ms`}
        >
          <span slot="reference">100 ms</span>
          <span slot="reference">1 s</span>
        </wa-slider>
      </wa-details>
    `;
  }

  private renderDataSection() {
    return html`
      <wa-details id="data" name="panel" summary="Data" @wa-select=${this.handleDataCommand}>
        <div class="hint">
          Saved games, preferences and other puzzle data are kept in
          ${isRunningAsApp ? "this app’s" : "your browser’s"} local storage
        </div>
        <div>
          <wa-dropdown>
            <wa-button slot="trigger" with-caret>Backups</wa-button>
            <wa-dropdown-item value="settings-backup">Export preferences file&hellip;</wa-dropdown-item>
            <wa-dropdown-item value="settings-restore">Import preferences file&hellip;</wa-dropdown-item>
          </wa-dropdown>
          <div class="hint">
            Copy your settings to another device 
            (or preserve them when deleting and reinstalling the app) 
          </div>
        </div>
        <div>
          <wa-dropdown>
            <wa-button 
                slot="trigger" 
                appearance="filled-outlined" 
                variant="danger" 
                with-caret
            >Clear data&hellip;</wa-button>
            <wa-dropdown-item value="clear-settings">Reset preferences and favorites</wa-dropdown-item>
            <wa-dropdown-item value="clear-games-autosave">Delete games in progress</wa-dropdown-item>
            <wa-dropdown-item value="clear-games-user">Delete saved games</wa-dropdown-item>
            <wa-dropdown-item value="clear-all" variant="danger">
              Clear <strong>ALL</strong> saved data</wa-dropdown-item>
          </wa-dropdown>
          <div class="hint">
            Delete some or all stored data <em>(permanently!)</em>
          </div>
        </div>
      </wa-details>
    `;
  }

  private renderAdvancedSection() {
    return html`
      <wa-details
          id="advanced"
          name="panel"
          summary="Advanced"
          @wa-show=${this.handleAdvancedShow}
      >
        <wa-checkbox 
            ?checked=${pwaManager.allowOfflineUse}
            @change=${this.handleAllowOfflineChange}
        >
          Allow offline use
          <div slot="hint">
            ${
              isRunningAsApp
                ? "(Keep this checked when installed as an app)"
                : html`
                  Downloads everything needed to run offline into your browser<br>
                  (it’s better to <a href="/help/install">install as an app</a> if possible)`
            }
          </div>
        </wa-checkbox>
        <wa-checkbox
          hint="Only applies when offline use is enabled"
          ?checked=${pwaManager.autoUpdate}
          ?disabled=${!pwaManager.allowOfflineUse}
          @change=${this.handleAutoUpdateChange}
        >
          Auto-update offline content (recommended)
        </wa-checkbox>
        <div class="offline-status" role="status" aria-atomic="true">
          Offline content: ${this.renderOfflineStatus()}
        </div>
        <!-- The new build is named in the status line above while one downloads. -->
        <div class="app-version">
          Version <span translate="no">${APP_VERSION}</span>
        </div>
        ${this.renderDownloadLog()}
      </wa-details>
    `;
  }

  /**
   * What the latest offline downloads did, for a player to copy into a
   * report when one will not finish. Read again each second while shown, so
   * a download that has stopped moving shows how long it has waited.
   */
  private renderDownloadLog() {
    const shown = this.downloadLog !== null;
    return html`
      <div class="download-log">
        <button aria-expanded=${shown} @click=${this.handleToggleDownloadLog}>
          ${shown ? "hide download log" : "show download log"}
        </button>
        ${
          shown
            ? html`
              <pre class="download-log-text" tabindex="0">${this.downloadLog}</pre>
              <wa-button size="small" @click=${this.handleCopyDownloadLog}>
                ${this.downloadLogCopy}
              </wa-button>`
            : nothing
        }
      </div>
    `;
  }

  private async refreshDownloadLog() {
    if (!this.open || this.downloadLog === null) {
      this.stopDownloadLog();
      return;
    }
    this.downloadLog = await pwaManager.readDownloadLog();
  }

  private stopDownloadLog() {
    if (this.downloadLogTimer !== null) clearInterval(this.downloadLogTimer);
    this.downloadLogTimer = null;
  }

  private async handleToggleDownloadLog() {
    if (this.downloadLog !== null) {
      this.downloadLog = null;
      this.stopDownloadLog();
      return;
    }
    this.downloadLogCopy = "Copy";
    this.downloadLog = await pwaManager.readDownloadLog();
    this.stopDownloadLog();
    this.downloadLogTimer = setInterval(() => void this.refreshDownloadLog(), 1000);
  }

  private async handleCopyDownloadLog() {
    if (this.downloadLog === null) return;
    // A browser may refuse the clipboard; the text stays there to select.
    this.downloadLogCopy = await navigator.clipboard.writeText(this.downloadLog).then(
      () => "Copied",
      () => "Couldn’t copy: select the text",
    );
  }

  /** ", 1.9 MB" after a status, or nothing when the size is not known. */
  private sizeSuffix(bytes: number | null) {
    return bytes === null ? "" : `, ${formatBytes(bytes)}`;
  }

  private renderDownloadProgress() {
    const pending = pwaManager.pendingVersion;
    const statusLabel =
      pwaManager.status === "downloading"
        ? "downloading"
        : pending === null
          ? "downloading update"
          : html`downloading update to <span translate="no">${pending}</span>`;
    const progress = pwaManager.downloadProgress;
    const bytes = pwaManager.downloadBytes;
    // Before the worker reports what it will fetch, a first install is the
    // whole download.
    const total =
      bytes?.total ??
      (pwaManager.status === "downloading" ? pwaManager.fullDownloadBytes : null);
    const spinner =
      progress === null
        ? html`<wa-spinner></wa-spinner>`
        : html`<wa-progress-ring value=${progress}></wa-progress-ring>`;
    const progressLabel = progress === null ? nothing : ` ${progress}%`;
    const sizeLabel = total === null ? nothing : ` of ${formatBytes(total)}`;
    return html`${spinner} ${statusLabel}${progressLabel}${sizeLabel}&hellip;`;
  }

  private renderOfflineStatus() {
    switch (pwaManager.status) {
      case "uninitialized":
        return html`<wa-spinner></wa-spinner> initializing&hellip;`;
      case "registering":
        return html`<wa-spinner></wa-spinner> registering&hellip;`;
      case "unregistered": {
        const size = pwaManager.fullDownloadBytes;
        return size === null
          ? "not downloaded"
          : `not downloaded (about ${formatBytes(size)})`;
      }
      case "registered":
        return html`
          ${(pwaManager.lastChecked ?? -1) >= this.openedAt ? "up to date" : "not checked yet"}${this.sizeSuffix(pwaManager.fullDownloadBytes)}
          (<button @click=${this.handleCheckForUpdate}>check for updates</button>)
        `;
      case "checking-for-updates":
        return html`<wa-spinner></wa-spinner> checking for updates&hellip;`;
      case "check-failed":
        return html`
          couldn’t check for updates
          (<button @click=${this.handleCheckForUpdate}>try again</button>)
        `;
      case "update-failed":
        return html`
          couldn’t download the update
          (<button @click=${this.handleCheckForUpdate}>try again</button>)
        `;
      case "downloading":
      case "update-downloading":
        return this.renderDownloadProgress();
      case "download-ready":
        return html`
          downloaded${this.sizeSuffix(pwaManager.downloadedBytes ?? pwaManager.fullDownloadBytes)}
          (<button @click=${this.handleReloadApp}>reload</button> to activate)
        `;
      case "update-ready":
        return html`
          update${pwaManager.pendingVersion === null ? "" : html` <span translate="no">${pwaManager.pendingVersion}</span>`}
          downloaded${this.sizeSuffix(pwaManager.downloadedBytes)}
          (<button @click=${this.handleInstallUpdate}>install now</button>)
        `;
      case "installing":
        return html`<wa-spinner></wa-spinner> installing&hellip;`;
      case "reloading":
        return html`<wa-spinner></wa-spinner> reloading&hellip;`;
      case "deleting":
        return html`<wa-spinner></wa-spinner> removing&hellip;`;
      case "deleted":
        return html`
          removed
          (<button @click=${this.handleReloadApp}>reload</button> to finish)
        `;
      case "error":
        return html`
          installation error
          (<button @click=${this.handleReloadApp}>reload app</button>)
        `;
      default:
        return `unknown (${pwaManager.status})`;
    }
  }

  private async handleCheckForUpdate() {
    await pwaManager.checkForUpdate();
  }

  private async handleAdvancedShow(event: Event) {
    // The offline status is only seen here, so check as it comes into view
    // rather than show a claim nothing has verified.
    if (event.target === event.currentTarget) {
      void pwaManager.loadFullDownloadSize();
      await pwaManager.checkForUpdate();
    }
  }

  private handleInstallUpdate() {
    pwaManager.installUpdate();
  }

  private handleReloadApp() {
    pwaManager.reloadApp();
  }

  private handleAllowOfflineChange(event: UIEvent) {
    pwaManager.allowOfflineUse = (event.target as HTMLInputElement).checked;
  }

  private handleAutoUpdateChange(event: UIEvent) {
    pwaManager.autoUpdate = (event.target as HTMLInputElement).checked;
  }

  private async handleDataCommand(event: WaSelectEvent) {
    const item = event.detail.item as HTMLElementTagNameMap["wa-dropdown-item"];
    const command = item.value;
    // TODO: show status inline in dialog
    switch (command) {
      case "clear-settings":
        await this.resetSettings();
        break;
      case "clear-games-autosave":
        await savedGames.removeAllAutoSavedGames();
        break;
      case "clear-games-user":
        // Quick-saves are user-initiated checkpoints, so clearing the
        // user's saved games clears them too. (clear-all already wipes
        // the whole table.)
        await Promise.all([
          savedGames.removeAllSavedGames(),
          savedGames.removeAllQuickSaves(),
        ]);
        break;
      case "clear-all":
        await Promise.all([
          settings.clearAllSettings().then(() => pwaManager.reinitialize()),
          savedGames.removeAll(),
        ]);
        break;
      case "settings-backup":
        await this.settingsBackup();
        break;
      case "settings-restore":
        await this.settingsRestore();
        break;
      default:
        if (!import.meta.env.PROD) {
          throw new Error(`Unknown command: ${command}`);
        }
        console.error(`Unknown settings-dialog data command: ${command}`);
        break;
    }
  }

  private async resetSettings() {
    // Ugh: need to preserve service worker status
    // (since user probably doesn't want to disable
    // offline as part of clearing settings)
    const wasAvailableOffline = settings.allowOfflineUse;
    await settings.clearAllSettings();
    await this.reload();
    if (wasAvailableOffline !== null) {
      pwaManager.allowOfflineUse = wasAvailableOffline;
    }
  }

  private async settingsBackup() {
    const backup = await settings.serialize();
    const blob = new Blob([JSON.stringify(backup)], { type: "application/json" });
    downloadBlob(blob, `puzzle-settings-${new Date().toISOString().slice(0, 10)}.json`);
  }

  private async settingsRestore() {
    const file = await pickFile(".json");
    if (!file) return;
    // TODO: show status inline in dialog
    try {
      const backup = JSON.parse(await file.text());
      await settings.deserialize(backup);
      await this.reload();
      void showAlert({
        label: "Success",
        message: "Preferences were imported",
        type: "success",
      });
    } catch (error) {
      void showAlert({
        label: "Unable to import preferences",
        message: String(error),
        type: "error",
      });
    }
  }

  private async handlePuzzlePreferencesChange(event: PuzzleConfigChangeEvent) {
    if (this.puzzle) {
      // Persist only the changed preferences to the DB
      await settings.setPuzzlePreferences(this.puzzle.puzzleId, event.detail.changes);
    }
  }

  async reload() {
    // (Everything except puzzle-preferences-form is reactive)
    // The stored preferences have changed under the open puzzle. Its session
    // applies them too, but the form reads them from the puzzle now.
    if (this.puzzle) {
      await this.puzzle.replacePreferences(
        await settings.getPuzzlePreferences(this.puzzle.puzzleId),
      );
    }
    await this.shadowRoot?.querySelector("puzzle-preferences-form")?.reloadValues();
  }

  protected override async prepare() {
    this.openedAt = Date.now();
    this.downloadLog = null;
    this.stopDownloadLog();
    // An Advanced panel left expanded fires no wa-show, so check here too
    if (this.advancedPanel?.open) {
      void pwaManager.checkForUpdate();
      void pwaManager.loadFullDownloadSize();
    }
    // Make sure puzzle-preferences-form is displaying current values
    await this.reload();
  }

  static override styles = [
    cssWATweaks,
    cssNative, // for links
    css`
      :host {
        display: contents;
      }
  
      wa-dialog::part(body) {
        display: flex;
        flex-direction: column;
        gap: var(--wa-space-l);
        
        /* De-emphasize slider/input labels to match checkbox/radio labels */
        --wa-form-control-label-font-weight: var(--wa-form-control-value-font-weight);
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
      
      wa-details::part(content) {
        display: flex;
        flex-direction: column;
        gap: var(--wa-space-l);
      }
  
      /* Place the maxScale 100% and 200% labels below the appropriate markers */
      .scale-1x, .scale-2x {
        position: absolute;
        transform: translateX(calc(-50% + 0.5ch)); /* visually center */
      }
      .scale-1x {
        inset-inline-start: ${(100 * (1.0 - MAX_SCALE_MIN)) / (MAX_SCALE_MAX - MAX_SCALE_MIN)}%;
      }
      .scale-2x {
        inset-inline-start: ${(100 * (2.0 - MAX_SCALE_MIN)) / (MAX_SCALE_MAX - MAX_SCALE_MIN)}%;
      }
      
      .hint {
        /* match hint in various controls */
        color: var(--wa-form-control-hint-color);
        font-size: var(--wa-font-size-smaller);
        font-weight: var(--wa-form-control-hint-font-weight);
        line-height: var(--wa-form-control-hint-line-height);
      }
        
      wa-button + .hint,
      wa-dropdown + .hint {
        margin-block-start: var(--wa-space-xs);
      }

      wa-progress-ring,
      wa-spinner {
        vertical-align: -2px; /* visual text-middle alignment*/
      }
      wa-progress-ring {
        /* match spinner size and track width */
        --size: calc(1em - 1px);
        --track-width: 2px;
      }
      
      .download-log {
        margin-block-start: var(--wa-space-s);
      }

      .download-log-text {
        max-block-size: 16em;
        overflow: auto;
        margin-block: var(--wa-space-xs);
        padding: var(--wa-space-xs);
        border: var(--wa-border-width-s) solid var(--wa-color-surface-border);
        border-radius: var(--wa-border-radius-s);
        font-family: var(--wa-font-family-code);
        font-size: var(--wa-font-size-smaller);
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }

      .offline-status button,
      .download-log > button {
        /* Format offline-status buttons as links */
        display: inline-block;
        vertical-align: baseline;
        background: inherit;
        font-weight: inherit;
        font-size: inherit;
        padding: 0;
        margin: 0;
        border: none;
        
        color: var(--wa-color-text-link);
        text-decoration: var(--wa-link-decoration-default);
        -webkit-text-decoration: var(--wa-link-decoration-default); /* Safari */
        text-decoration-thickness: 0.09375em;
        text-underline-offset: 0.125em;

        @media (hover: hover)  {
          &:hover {
            color: color-mix(in oklab, var(--wa-color-text-link), var(--wa-color-mix-hover));
            text-decoration: var(--wa-link-decoration-hover);
            -webkit-text-decoration: var(--wa-link-decoration-hover); /* Safari */
          }
        }
      }
      
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "settings-dialog": SettingsDialog;
  }
}
