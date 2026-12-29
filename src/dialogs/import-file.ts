import { css, html, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";
import { isPuzzle } from "../puzzle/main/catalog.ts";
import type { Puzzle } from "../puzzle/main/puzzle.ts";
import { puzzlePageUrl } from "../routing.ts";
import { type Brought, bringIn, knownHere, replacedBy } from "../store/everything.ts";
import { type KeptAs, readGameFile } from "../store/game-file.ts";
import { savedGames } from "../store/saved-games.ts";
import { cssWATweaks } from "../utils/css.ts";
import { pickFile } from "../utils/file-io.ts";
import { showAlert } from "./alert-dialog.ts";
import { AppDialog } from "./app-dialog.ts";

// Register components
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/dialog/dialog.js";

/** The preferences were exported as `.json` before they shared this format. */
const ACCEPT = ".sav,.txt,.json";

export function showImportError(message: string): Promise<void> {
  return showAlert({ label: "Unable to import", message, type: "error" });
}

/**
 * Import a file the player picks: a game opens, on its own puzzle's page if
 * `open` is another's, and a file of everything goes on the device once the
 * player has read what it replaces. True if this page's data has changed.
 */
export async function importFile(open: Puzzle | null): Promise<boolean> {
  const file = await pickFile(ACCEPT);
  if (!file) return false;
  const read = readGameFile(new Uint8Array(await file.arrayBuffer()));
  if ("error" in read) {
    await showImportError(`${file.name}: ${read.error}`);
    return false;
  }
  if (read.kind === "everything") return importEverything(read, open);

  const { game } = read;
  if (game.puzzleId === open?.puzzleId) {
    const error = await open.loadGame(game.save, game.checkpoints);
    if (error !== null) await showImportError(`${file.name}: ${error}`);
    return error === null;
  }
  if (!isPuzzle(game.puzzleId)) {
    await showImportError(
      `${file.name}: This version of the app does not have that game’s puzzle.`,
    );
    return false;
  }
  await savedGames.hand(game);
  window.location.assign(puzzlePageUrl({ puzzleId: game.puzzleId }));
  return false;
}

async function importEverything(
  brought: Brought,
  open: Puzzle | null,
): Promise<boolean> {
  const { known, leftOut } = knownHere(brought);
  const dialog = Object.assign(document.createElement("import-dialog"), {
    holds: contentsOf(known),
    leftOut,
    replaced: await replacedBy(known),
  });
  document.body.append(dialog);
  const agreed = await dialog.ask();
  dialog.remove();
  if (!agreed) return false;
  const error = await bringIn(known, open);
  if (error !== null) {
    await showImportError(`The game in progress here did not open. ${error}`);
    return true;
  }
  await showAlert({
    label: "Imported",
    message: "What the file holds is on this device now.",
    type: "success",
  });
  return true;
}

const COUNTED: Readonly<Record<KeptAs, readonly [one: string, more: string]>> = {
  saved: ["saved game", "saved games"],
  "in progress": ["game in progress", "games in progress"],
  "last save": ["last save", "last saves"],
};

function contentsOf({ games }: Brought): string {
  const counts = Object.entries(COUNTED).flatMap(([kept, [one, more]]) => {
    const count = games.filter((game) => game.kept === kept).length;
    return count > 0 ? [`${count} ${count === 1 ? one : more}`] : [];
  });
  return new Intl.ListFormat("en").format([...counts, "preferences"]);
}

@customElement("import-dialog")
class ImportDialog extends AppDialog {
  @property({ attribute: false })
  holds = "";

  /** How many of the file's games are of puzzles this build does not have. */
  @property({ attribute: false })
  leftOut = 0;

  @property({ attribute: false })
  replaced: readonly string[] = [];

  private agreed = false;

  /** Open, and wait for the player. Whether they said to import. */
  async ask(): Promise<boolean> {
    const closed = new Promise((resolve) =>
      this.addEventListener("wa-after-hide", resolve, { once: true }),
    );
    await this.show();
    await closed;
    return this.agreed;
  }

  protected override render() {
    return html`
      <wa-dialog label="Import this file?" light-dismiss>
        <p>It holds ${this.holds}.</p>
        ${
          this.leftOut > 0
            ? html`<p>Games of puzzles this version of the app does not have are
              left out: ${this.leftOut}.</p>`
            : nothing
        }
        <p>It will replace these on this device:</p>
        <ul tabindex="0" aria-label="What is replaced">
          ${this.replaced.map((item) => html`<li>${item}</li>`)}
        </ul>
        <p>Everything else you have here stays.</p>
        <wa-button slot="footer" @click=${this.hide}>Cancel</wa-button>
        <wa-button slot="footer" variant="brand" @click=${this.handleImport}>
          Import
        </wa-button>
      </wa-dialog>
    `;
  }

  private handleImport() {
    this.agreed = true;
    this.hide();
  }

  static override styles = [
    cssWATweaks,
    css`
      :host {
        display: contents;
      }

      wa-dialog {
        --width: min(28rem, calc(100% - 2 * var(--wa-space-l)));
      }

      p {
        margin-block: 0 var(--wa-space-m);
      }
      p:last-of-type {
        margin-block-end: 0;
      }

      ul {
        margin-block: 0 var(--wa-space-m);
        padding-inline-start: 1.5em;
        max-block-size: 12em;
        overflow-y: auto;
        overflow-wrap: anywhere;
      }

      wa-dialog::part(footer) {
        gap: var(--wa-space-m);
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "import-dialog": ImportDialog;
  }
}
