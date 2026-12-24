# The puzzle layer

The main thread's runtime is `main/`, what runs in the web worker is
`worker/`, and the Lit components are `components/`. A module both sides need
sits beside them and imports neither. `tsconfig.worker.json` types the worker
without the DOM, so reaching for `document` there is a type error.

## The runtime

- **`main/puzzle.ts`** — the `Puzzle` class, the primary interface to the puzzle
  engine from the UI. Runs in the main thread; proxies puzzle methods to the
  engine running in the worker (using Comlink); exposes puzzle state as reactive
  properties (using `@lit-labs/signals`); provides methods for calling useful
  midend functions.
- **`worker/worker.ts`** — runs in a web worker. Constructs the TypeScript engine
  (`src/engine/`) for the requested puzzle and exposes it over Comlink as a
  `PuzzleEngineSurface`.
- **`worker/worker-adapter.ts`** — the Comlink-side adapter between that surface and
  the engine.
- **`main/spawn-worker.ts`** — starts an instance of that worker, with its error
  reporting wired to the page's.
- **`main/deal-ahead.ts`** — deals the board after this one in a second,
  short-lived instance of the worker and keeps it in `src/store/kept-boards.ts`,
  so New game plays a board that is already found. A type whose deal was slow
  keeps several. A New game with none kept waits on a deal there too, which
  is what lets the board in play be played meanwhile and the player stop the
  search (`Puzzle.stopDeal`). **A board you see after New
  game may have been dealt minutes or visits earlier**, by this build; on the
  dev server, since the page loaded.
- **`worker/drawing.ts`** — the `Drawing` class implementing the puzzle drawing API,
  running in the worker.
- **`main/catalog.ts`** — the game catalog, which `npm run describe` writes
  from each description's `catalog:` (`src/generated/catalog.ts`, whose shape
  is `src/engine/contract/catalog.ts`), asked through the lookups of
  `catalog-lookups.ts`, which the Vite config asks too. No other module reads
  the generated one, so a list that changed while the app ran would change this
  module alone. Ask for `cardIds` where a player chooses a puzzle, and
  `puzzleIds` where a page or a game's code is meant.
- **`main/contexts.ts`** — the `@lit/context` token for the `Puzzle` object. It lives
  outside `components/` because dialogs and panels outside
  this directory consume it too.
- **`main/command-list.ts`** — every command the Bar and the Menu offer, as one
  ordered list that is cut once: the Bar shows its leading entries and the Menu
  the rest. Add a command here, never to a panel.
- **`main/layout.ts`** — where the puzzle screen's panels dock: the window shapes,
  each shape's default, and the grid a set of choices produces.
- **`main/canvas-sizing.ts`, `main/icon-capture.ts`,
  `main/quick-save-actions.ts`, `worker/engine-surface.ts`** — supporting runtime pieces.

## `src/puzzle/components/` — the puzzle-specific Lit components

Filenames do not repeat the directory; **custom element names are unchanged**,
because they are the app's DOM vocabulary (`templates/*.html.hbs`, every
component's templates, the Playwright checks).

| file | element | role |
| --- | --- | --- |
| `context.ts` | `<puzzle-context>` | required wrapper for any other puzzle component — provides the `.puzzle` it is given to descendants |
| `view.ts` | `<puzzle-view>` | displays the puzzle and status bar; provides the on-screen canvas for the drawing API. Handles no input |
| `view-interactive.ts` | `<puzzle-view-interactive>` | subclass of `<puzzle-view>` adding mouse, touch and keyboard handling |
| `type-menu.ts` | `<puzzle-type-menu>` | the "Type" menu described in section 2.3 of the puzzles documentation |
| `bar.ts` | `<puzzle-bar>` | the Bar: the commands every game has, as many of the command list's leading entries as fit, the `Menu` button, and the left/right button toggle |
| `menu.ts` | `<puzzle-menu>` | the Menu: every entry of the command list the Bar does not show. The only panel that scrolls |
| `game-controls.ts` | `<puzzle-game-controls>` | the Game controls: what the game in play brings (keys, note toggle, mark-all, Reference). Absent for a game that brings none |
| `keys.ts` | `<puzzle-keys>` | the virtual keys it is given, drawn as buttons that send each key's code |
| `history.ts` | `<puzzle-history>` | the move counter, which opens the timeline and its checkpoints |
| `timer.ts` | `<puzzle-timer>` | the solve timer, absent while it is off |
| `config.ts` | `<puzzle-custom-params-*>`, `<puzzle-preferences-*>` | extensible dialogs for custom game types and preferences |
| `end-notification.ts` | `<puzzle-end-notification>` | the completion notification |

**Why the engine runs in a worker.** A generator can search for seconds or
minutes on a large or hard type. Off the main thread, the board in play stays
playable while the next one is dealt (`deal-ahead.ts`), and the player can
stop a deal that is taking too long. Keep the worker for that reason.
