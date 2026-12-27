// @vitest-environment happy-dom
//
// Tier-3 component tests for `PuzzleScreen` (see the `testing` spec): the
// Check-&-Save command path — the seam whose symptom path
// (save-when-it-should-not) the wall-mistake bug traveled — the reference-panel
// toggle and focus return. Driven in-process
// under happy-dom with a fake `Puzzle` and mocked dialog/persistence; no worker,
// no canvas, no full render (we invoke the command handlers directly rather than
// mount Web Awesome). Visual/label rendering stays a Playwright smoke-check.
// NO `vi.mock` HERE, ON PURPOSE. Under `isolate: false` a worker keeps its
// module graph from file to file, and a `vi.mock` reaches only the modules
// evaluated after it. `help-command-links.test.ts` and
// `puzzle-command-homes.test.ts` import this screen unmocked, so whenever either
// ran first in the worker, `puzzle-screen.ts` and `quick-save-actions.ts` were
// already bound to the real dialogs: eight tests failed, and one waited for a
// player to dismiss a real modal. A spy on the real module's export is read at
// call time by every importer however early it loaded, and `restoreAllMocks`
// hands the real function back to the next file in the worker.
// `lint/no-module-mocks.grit` keeps `vi.mock` out of the suite.
import { render, type TemplateResult } from "lit";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from "vitest";
import * as alertDialog from "../dialogs/alert-dialog.ts";
import * as toast from "../dialogs/toast.ts";
import { savedGames } from "../store/saved-games.ts";

let showAlert: MockInstance<typeof alertDialog.showAlert>;
let showToast: MockInstance<typeof toast.showToast>;
let announce: MockInstance<typeof toast.announce>;
let quickSave: MockInstance<typeof savedGames.quickSave>;

beforeEach(() => {
  showAlert = vi.spyOn(alertDialog, "showAlert").mockResolvedValue(undefined);
  showToast = vi.spyOn(toast, "showToast").mockReturnValue(undefined);
  announce = vi.spyOn(toast, "announce").mockReturnValue(undefined);
  quickSave = vi.spyOn(savedGames, "quickSave").mockResolvedValue(undefined);
  vi.spyOn(savedGames, "quickLoad").mockResolvedValue({ found: true });
  vi.spyOn(savedGames, "hasQuickSave").mockReturnValue(true);
});
afterEach(() => {
  vi.restoreAllMocks();
});

import type { CheckVerdict } from "../engine/contract/types.ts";
import { type CommandPuzzle, commandList } from "../puzzle/main/command-list.ts";
import { CHECK_OUT_OF_REACH, justSaved } from "../puzzle/main/quick-save-actions.ts";
import { noteDialogShown } from "../utils/open-dialogs.ts";
import { PuzzleScreen } from "./puzzle-screen.ts";

const SOUND: CheckVerdict = { kind: "sound", mistakesChecked: true };
const mistakes = (count: number): CheckVerdict => ({ kind: "mistakes", count });

interface CommandHost {
  commandMap: Record<string, (...args: unknown[]) => unknown>;
  handleBubbledKeyDown: (event: KeyboardEvent) => Promise<void> | void;
  handleCommand: (command: string) => boolean;
  handleChromeClick: (event: MouseEvent) => void;
}

/** Build a screen with a fake puzzle injected, without scheduling a Lit
 * render (shadow the reactive accessors with own properties so no update
 * is requested — there is no render root in this detached element). */
function makeScreen(opts: { canCheck: boolean; verdict?: CheckVerdict }) {
  const verdict = opts.verdict ?? SOUND;
  const check = vi.fn(async () => verdict);
  const selectReference = vi.fn(async () => undefined);
  const solve = vi.fn(async () => undefined);
  const showCheckMessage = vi.fn((_text: string, _refusal: boolean) => undefined);
  const fakePuzzle = {
    puzzleId: "galaxies",
    canCheck: opts.canCheck,
    check,
    selectReference,
    solve,
    showCheckMessage,
  };
  const screen = new PuzzleScreen();
  Object.defineProperty(screen, "puzzle", {
    configurable: true,
    get: () => fakePuzzle,
  });
  Object.defineProperty(screen, "puzzleId", {
    configurable: true,
    writable: true,
    value: "galaxies",
  });
  return {
    screen,
    host: screen as unknown as CommandHost,
    check,
    selectReference,
    solve,
    showCheckMessage,
  };
}

/** Stand a fake board in the screen's shadow root, so we can watch whether a
 * command hands focus back to it. */
function stubBoard(screen: PuzzleScreen) {
  const focus = vi.fn();
  Object.defineProperty(screen, "shadowRoot", {
    configurable: true,
    get: () => ({
      querySelector: (selector: string) =>
        selector === "puzzle-view-interactive" ? { focus } : null,
    }),
  });
  return focus;
}

describe("puzzle-screen: Check-&-Save command", () => {
  it("saves a clean board (0 mistakes) and confirms on the button, not in a popup", async () => {
    vi.useFakeTimers();
    try {
      const { host, check, showCheckMessage } = makeScreen({ canCheck: true });
      expect(justSaved("galaxies")).toBe(false);
      await host.commandMap["check-and-save"].call(host);
      expect(check).toHaveBeenCalledOnce();
      expect(quickSave).toHaveBeenCalledOnce();
      // Owner, 2026-09-25: success is not special. No toast, no modal — the
      // button reads "Saved" for a moment, and then it is Check & save again.
      expect(showToast).not.toHaveBeenCalled();
      expect(showAlert).not.toHaveBeenCalled();
      expect(justSaved("galaxies")).toBe(true);
      expect(justSaved("lightup")).toBe(false);
      // The words under the board say what the check found, every time (owner,
      // 2026-12-27), and are a live region, so nothing is announced beside them.
      expect(showCheckMessage).toHaveBeenCalledWith(
        expect.stringMatching(/^Saved\. No mistakes/),
        false,
      );
      expect(announce).not.toHaveBeenCalled();
      const slot = () =>
        commandList({ puzzleId: "galaxies" } as CommandPuzzle, "").find(
          (entry) => entry.id === "check-and-save",
        );
      const saved = slot();
      vi.runAllTimers();
      expect(justSaved("galaxies")).toBe(false);
      // The Bar sizes the slot for the caption named here, so "Saved" must
      // name the one it replaces or the slots beside it move.
      expect(saved?.label).toBe("Saved");
      expect(saved?.standsInFor).toBe(slot()?.label);
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses to save when mistakes are present, and says so where the hint is", async () => {
    const { host, check, showCheckMessage } = makeScreen({
      canCheck: true,
      verdict: mistakes(3),
    });
    await host.commandMap["check-and-save"].call(host);
    expect(check).toHaveBeenCalledOnce();
    expect(quickSave).not.toHaveBeenCalled();
    // Owner, 2026-11-18: under the board, "red and obvious", no modal.
    expect(showToast).not.toHaveBeenCalled();
    expect(showAlert).not.toHaveBeenCalled();
    expect(showCheckMessage).toHaveBeenCalledOnce();
    const [text, refusal] = showCheckMessage.mock.calls[0] ?? [];
    expect(refusal).toBe(true);
    // The count and pluralization reach the message.
    expect(text).toMatch(/^Not saved: 3 mistakes found\./);
  });

  it("refuses to save a dead end, in the hint's words", async () => {
    const reason = "The outlined peg is cut off. Undo.";
    const { host, showCheckMessage } = makeScreen({
      canCheck: true,
      verdict: { kind: "dead-end", reason },
    });
    await host.commandMap["check-and-save"].call(host);
    expect(quickSave).not.toHaveBeenCalled();
    expect(showAlert).not.toHaveBeenCalled();
    expect(showCheckMessage).toHaveBeenCalledWith(`Not saved: ${reason}`, true);
  });

  it("saves a position the check could not settle, and says so", async () => {
    // Owner, 2026-10-02: past the search's reach establishes nothing, so it
    // saves; but "Saved." alone would hide that the check could not tell.
    const { host, showCheckMessage } = makeScreen({
      canCheck: true,
      verdict: { kind: "out-of-reach" },
    });
    await host.commandMap["check-and-save"].call(host);
    expect(quickSave).toHaveBeenCalledOnce();
    expect(justSaved("galaxies")).toBe(true);
    expect(showAlert).not.toHaveBeenCalled();
    expect(showCheckMessage).toHaveBeenCalledWith(
      `Saved. ${CHECK_OUT_OF_REACH}`,
      false,
    );
    // The words area is a live region; a second announcement would say it twice.
    expect(announce).not.toHaveBeenCalled();
  });

  it("leaves a judged last move's verdict to say the rest", async () => {
    const { host, showCheckMessage } = makeScreen({
      canCheck: true,
      verdict: { kind: "sound", mistakesChecked: true, judged: true },
    });
    await host.commandMap["check-and-save"].call(host);
    expect(quickSave).toHaveBeenCalledOnce();
    expect(showCheckMessage).not.toHaveBeenCalled();
    expect(announce).not.toHaveBeenCalled();
  });

  it("claims no mistakes only where findMistakes ran", async () => {
    const { host, showCheckMessage } = makeScreen({
      canCheck: true,
      verdict: { kind: "sound", mistakesChecked: false },
    });
    await host.commandMap["check-and-save"].call(host);
    expect(quickSave).toHaveBeenCalledOnce();
    expect(showCheckMessage).toHaveBeenCalledWith(
      expect.stringMatching(/^Saved\. Nothing wrong found/),
      false,
    );
  });

  it("says a position can be finished only where a search found that it can", async () => {
    const { host, showCheckMessage } = makeScreen({
      canCheck: true,
      verdict: { kind: "sound", mistakesChecked: false, finishable: true },
    });
    await host.commandMap["check-and-save"].call(host);
    expect(showCheckMessage).toHaveBeenCalledWith(
      "Saved. Nothing wrong: this position can still be finished.",
      false,
    );
  });

  it("on a game that cannot check, Check-&-Save is a plain quick-save", async () => {
    const { host, check } = makeScreen({ canCheck: false, verdict: mistakes(99) });
    await host.commandMap["check-and-save"].call(host);
    expect(check).not.toHaveBeenCalled();
    expect(quickSave).toHaveBeenCalledOnce();
    // No check ran, so the announcement claims none.
    expect(announce).toHaveBeenCalledWith("Saved.");
    expect(showToast).not.toHaveBeenCalled();
  });

  it("leaves a chord to a dialog open over the board, until it goes", async () => {
    const { host } = makeScreen({ canCheck: true });
    const press = async () => {
      const event = new KeyboardEvent("keydown", {
        key: "s",
        ctrlKey: true,
        cancelable: true,
      });
      await host.handleBubbledKeyDown(event);
      return event.defaultPrevented;
    };
    // A stand-in, its tag not upgraded: what is read is its tag and `open`.
    const dialog = Object.assign(document.createElement("wa-drawer"), { open: true });
    document.body.append(dialog);
    document.addEventListener("wa-show", noteDialogShown);
    dialog.dispatchEvent(new Event("wa-show", { bubbles: true, composed: true }));
    document.removeEventListener("wa-show", noteDialogShown);
    expect(await press()).toBe(false);
    expect(quickSave).not.toHaveBeenCalled();
    // Removed while open, it dispatches nothing as it goes.
    dialog.remove();
    expect(await press()).toBe(true);
    expect(quickSave).toHaveBeenCalledOnce();
  });

  it("Cmd/Ctrl+S routes to Check-&-Save and suppresses the browser default", async () => {
    const { host } = makeScreen({ canCheck: true });
    const event = new KeyboardEvent("keydown", {
      key: "s",
      metaKey: true,
      cancelable: true,
    });
    const prevent = vi.spyOn(event, "preventDefault");
    await host.handleBubbledKeyDown(event);
    expect(prevent).toHaveBeenCalled();
    expect(quickSave).toHaveBeenCalledOnce();
  });
});

describe("puzzle-screen: Check without saving", () => {
  /**
   * **The case this command exists for.** The quick-save slot is one per
   * puzzle, so the combined Check & save overwrites it. A player who saved
   * deliberately before a speculative branch and then checks would lose the
   * position they were keeping — and would lose it *silently*, because the
   * check succeeded.
   *
   * "Does not call quickSave" is the assertion that matters, and it is the one
   * that would still pass if the command were wired to the wrong handler. So it
   * is checked alongside the two halves that say the command did its own job:
   * the board was examined, and the result was reported.
   *
   * That an untouched slot is still restorable afterwards is `saved-games`'
   * own guarantee, round-tripped in `saved-games.test.ts` against
   * `fake-indexeddb`; re-asserting it here through this file's mock would be
   * asserting that the mock remembers what it was told.
   */
  it("checks and reports without touching the quick-save slot", async () => {
    const { host, check, showCheckMessage } = makeScreen({
      canCheck: true,
      verdict: mistakes(2),
    });
    await host.commandMap["check-only"].call(host);
    expect(check).toHaveBeenCalledOnce();
    expect(quickSave).not.toHaveBeenCalled();
    const [text, refusal] = showCheckMessage.mock.calls[0] ?? [];
    expect(text).toMatch(/^2 mistakes found\./);
    expect(refusal).toBe(true);
    // The message says the checkpoint survived, because that is the whole
    // reason a player chose this command over the other one.
    expect(text).toContain("untouched");
    expect(showAlert).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });

  it("reports a clean board too, unless the last move's verdict does", async () => {
    const clean = makeScreen({ canCheck: true });
    await clean.host.commandMap["check-only"].call(clean.host);
    expect(quickSave).not.toHaveBeenCalled();
    expect(clean.showCheckMessage).toHaveBeenCalledWith(
      expect.stringMatching(/^No mistakes/),
      false,
    );
    const judged = makeScreen({
      canCheck: true,
      verdict: { kind: "sound", mistakesChecked: true, judged: true },
    });
    await judged.host.commandMap["check-only"].call(judged.host);
    expect(judged.showCheckMessage).not.toHaveBeenCalled();
  });

  it("reports a dead end in the hint's words, and what it could not settle", async () => {
    const reason =
      "The ball can no longer reach the outlined gem. Undo to where it can.";
    const dead = makeScreen({ canCheck: true, verdict: { kind: "dead-end", reason } });
    await dead.host.commandMap["check-only"].call(dead.host);
    expect(dead.showCheckMessage).toHaveBeenCalledWith(`Dead end: ${reason}`, true);
    const far = makeScreen({ canCheck: true, verdict: { kind: "out-of-reach" } });
    await far.host.commandMap["check-only"].call(far.host);
    expect(far.showCheckMessage).toHaveBeenCalledWith(CHECK_OUT_OF_REACH, false);
    expect(quickSave).not.toHaveBeenCalled();
    expect(showAlert).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });

  it("does nothing on a game that cannot check", async () => {
    // The command is gated on `canCheck` in the Menu, so this arm is only ever
    // reached by a shortcut or a stale surface — and it must not report a
    // clean board it never examined.
    const { host, check } = makeScreen({ canCheck: false });
    await host.commandMap["check-only"].call(host);
    expect(check).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });
});

describe("puzzle-screen: the game's name opens the quick-switch", () => {
  it("is a button inside the heading that runs the Menu's Switch puzzle command", () => {
    const screen = new PuzzleScreen();
    const open = vi.fn();
    // Before the template is built: it captures the method by reference.
    Object.defineProperty(screen, "openPuzzleSwitcher", { value: open });
    const bar = document.createElement("div");
    const template = (
      screen as unknown as { renderTopBar: () => TemplateResult }
    ).renderTopBar();
    render(template, bar, { host: screen });
    const button = bar.querySelector<HTMLButtonElement>("h1.top-name button");
    expect(button).not.toBeNull();
    button?.click();
    expect(open).toHaveBeenCalledTimes(1);
  });
});

describe("puzzle-screen: reference panel toggle command", () => {
  it("toggle-reference flips the panel and keeps the spotlight on close", () => {
    const { screen, host, selectReference } = makeScreen({ canCheck: false });
    // Shadow the reactive `referenceOpen` with a plain own property so toggling
    // it doesn't schedule a Lit render on this detached element (the same
    // technique makeScreen uses for `puzzle`/`puzzleId`).
    Object.defineProperty(screen, "referenceOpen", {
      configurable: true,
      writable: true,
      value: false,
    });
    const open = () => (screen as unknown as { referenceOpen: boolean }).referenceOpen;

    host.commandMap["toggle-reference"].call(host);
    expect(open()).toBe(true);
    host.commandMap["toggle-reference"].call(host);
    expect(open()).toBe(false);
    // Closing must NOT clear the board spotlight — the mark→close→place flow
    // relies on it persisting (Escape / re-clicking the chip is the clear path).
    expect(selectReference).not.toHaveBeenCalled();
  });
});

describe("puzzle-screen: focus returns to the board after a command", () => {
  // The bug this pins: a command run from the game menu left focus on the menu's
  // trigger button (wa-dropdown puts it back there as it closes), and a command
  // run from the toolbar left focus on its button — so the next keystroke went
  // to the button, not the puzzle. Enter reopened the menu instead of playing.
  // Worst on Inertia, whose route-following aid *is* "Solve, then press Enter",
  // but it swallowed the cursor keys in every keyboard-playable game.

  it("hands focus to the board once the command has run", async () => {
    const { screen, host, solve } = makeScreen({ canCheck: false });
    const focus = stubBoard(screen);

    expect(host.handleCommand("solve")).toBe(true);
    expect(solve).toHaveBeenCalledOnce();

    // Deferred by a microtask on purpose: wa-dropdown focuses its own trigger
    // the moment our wa-select handler returns, so focusing the board inline
    // would just be overwritten.
    expect(focus).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("leaves focus alone when the command isn't one of ours", async () => {
    const { screen, host } = makeScreen({ canCheck: false });
    const focus = stubBoard(screen);

    // An unhandled command falls through to the browser (an ordinary link, say),
    // and stealing focus from whatever it does would be wrong.
    expect(host.handleCommand("not-a-command")).toBe(false);
    await Promise.resolve();
    expect(focus).not.toHaveBeenCalled();
  });

  it("hands focus to the board after a chrome control is clicked", async () => {
    // A pointer click anywhere in the three panels hands the keyboard
    // back, whether or not the control also went through the command bus — a
    // control may be both a `data-command` and a menu trigger, and only a real
    // event's composed path tells those apart.
    const { screen, host } = makeScreen({ canCheck: false });
    const focus = stubBoard(screen);

    host.handleChromeClick(new MouseEvent("click", { detail: 1 }));
    await Promise.resolve();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("leaves focus alone when a button was activated from the keyboard", async () => {
    // Tab to the button, press Enter: that arrives as a click with detail 0. The
    // player is walking the tab order on purpose; throwing them out of it onto
    // the board would lose their place.
    const { screen, host } = makeScreen({ canCheck: false });
    const focus = stubBoard(screen);

    host.handleChromeClick(new MouseEvent("click", { detail: 0 }));
    await Promise.resolve();
    expect(focus).not.toHaveBeenCalled();
  });
});
