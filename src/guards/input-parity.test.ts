/**
 * **Every input a game accepts must be reachable in every mode** — the
 * collection-wide input-parity bar (owner directive, 2026-08-03), swept through
 * the real registry and a real `Midend` so a game is covered the day it is
 * registered.
 *
 * A finger reaches a game as the mouse's own two buttons, with nothing marking
 * it as a finger's, so a touch gesture and a mouse gesture are the same input
 * by construction; `view-interactive.test.ts` holds the frontend to that. What
 * the frontend's touch handling can still break is guarded here:
 *
 *  0. **The instrument itself.** A game that answers *every* button makes the
 *     guards below unanswerable about itself while passing them. That one runs
 *     first, and it is the reason the rest can be believed.
 *  1. **The long press.** `detectSecondaryButton` promotes a finger that stays
 *     within 8 px for 350 ms to `RIGHT_BUTTON` — and "press, pause to aim, then
 *     drag" *is* a press that stays put. A game with no secondary meaning
 *     therefore drops the whole gesture, only on touch, and only for the player
 *     who stopped to think. `Game.ignoresSecondaryButton` turns the promotion
 *     off, and this asserts the **biconditional**, so the flag can neither be
 *     forgotten by a new game nor left behind by a game that grows a secondary
 *     meaning.
 *  2. **The keyboard exists at all**, and every key the on-screen panel offers
 *     reaches the game. The second is the reverse direction, and it is the one
 *     that separates "the wiring is connected" from "the input is reachable".
 *
 * ON THE INSTRUMENT (docs/method.md § "Check the instrument before the
 * finding"). A behavioral probe over generic geometry can
 * only ever observe *"the board did not change"*, and there are many innocent
 * reasons for that:
 *
 *  - Rectangles' right-drag is an **eraser**, so on a fresh board it correctly
 *    does nothing — and its erase covers a rectangle's *interior*, so a
 *    one-tile drag correctly does nothing even on a written board;
 *  - a "Clear" key on an already-empty cell is a legitimate no-op;
 *  - Seismic caps entry at the cell's region size, so 6..9 do nothing on a
 *    board whose regions are all smaller.
 *
 * Each of those reads as a dead binding. So the questions asked below are
 * ones a game's semantics cannot make innocent, and every probe that needs
 * something to act on is primed first.
 *
 * What is banned is convicting a game **because** the board did not change —
 * the negation is what is unsound. A change is a perfectly sound *sufficient*
 * sign that an input means something, which is how the secondary-button guard
 * asks a far sharper question than "was it consumed" without re-opening the
 * rejected one: a game is reported meaningless only when it is invisible under
 * every observation. See `secondaryAction` in `testing/input-probe.ts`.
 *
 * The probes themselves live in
 * [`testing/input-probe.ts`](./testing/input-probe.ts) so this file and
 * `puzzle/main/shortcuts.test.ts` ask them identically; two copies drift.
 *
 * The sweeps are also frontend-faithful, which is load-bearing rather than
 * decorative: `view-interactive.ts` installs `pointerTracking` only `if
 * (consumed)`, so a press that returns `null` never receives the drag. A sweep
 * that sent the drag regardless would score Galaxies' shipped left-drag bug —
 * press consumed nothing, every drag frame silently dropped — as healthy.
 *
 * See docs/input.md § "The input-parity bar".
 */

import { describe, expect, it } from "vitest";
import { CLEAR_BUTTON } from "../engine/input/key-labels.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  CURSOR_UP,
  cursorDelta,
  DELETE,
  isCancelKey,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  LEFT_RELEASE,
  MOD_MASK,
} from "../engine/input/pointer.ts";
import { seeded } from "../engine/testing/dealt.ts";
import {
  REGISTERED_GAMES,
  REGISTERED_IDS,
  workingRowGames,
} from "../engine/testing/enrollment.ts";
import {
  type AnyGame,
  probeBoard as board,
  fingerprint,
  probePoints,
  secondaryAction,
  UNACTIONABLE,
  unactionableClaims,
} from "../engine/testing/input-probe.ts";
import { inSweep } from "../engine/testing/slow.ts";
import { ofThisShare } from "../engine/testing/sweep-share.ts";

/**
 * Games with no keyboard at all, each with the reason — and the reason must
 * also be in that game's spec, not only here. The list is the point: it makes
 * "this game has no keyboard" a decision somebody made rather than a condition
 * nobody noticed.
 */
const NO_KEYBOARD: Record<string, string> = {
  // Empty, and meant to stay so: every game in the collection has a keyboard.
  // A game whose input is not per-cell needs an interaction designed rather
  // than a binding added (Loopy's cursor is a dot, and an arrow picks one of
  // its edges). A game added here must record its reason in its own spec too.
};

/**
 * Panel keys known to be inert, each an entry that is a **finding under
 * management** rather than an exemption — adding one without an owning change
 * is the thing this list exists to prevent.
 */
const INERT_PANEL_KEYS: Record<string, string[]> = {
  // Empty, and meant to stay so. A keypad is bounded by what the *generator*
  // can deal, not by what the *format* allows (Seismic's runs to the largest
  // area its deal draws, `fill/numbers/numbers.ts`), or it offers digits no board can
  // hold.
};

/**
 * Games that answer a button they cannot possibly have acted on, each with the
 * reason. Empty, and meant to stay so: the shape that fills it is an
 * `interpretMove` that gates its pointer arm on the *coordinates* alone, so a
 * key sent to the keyboard origin falls through to a tail's `UI_UPDATE`.
 */
const CLAIMS_UNACTIONABLE: Record<string, string> = {};

/**
 * Games that offer a keypad although the player types no notes, each with the
 * reason. Typed notes are derived as needing one (`Game.atHand`: a board with
 * notes and a mode to write them in), and so are a working row ({@link TYPED_ROW}) and
 * targets that take values (`TargetVerbs.values`);
 * these are the games whose need cannot be read off the game, so it is
 * written down — and asserted exact, so a game here that loses its keypad
 * fails, and a game that gains one must say why.
 */
const KEYPAD_WITHOUT_PENCIL: Record<string, string> = {
  ascent:
    "A tap places the number after or before a highlighted one, beside it; any " +
    "other number, in any empty square, is typed, and the hint places numbers no " +
    "chain of taps reaches, so on touch the keypad is the only way to write one.",
  filling:
    "A number is placed only by typing it into a selected square; no pointer " +
    "gesture writes one, so on touch the keypad is the only way to fill a square.",
  fourfold:
    "Its keys are the four shapes, which the player must see to play: one is " +
    "dragged onto the board to be laid there, or picked and laid by a tap, and " +
    "no press on the board says which of four is meant.",
  net:
    "Moving the square the network is lit from and jumbling the unlocked squares " +
    "are keys on the keyboard (Ctrl+arrow, J); the Source and Jumble keys are the " +
    "pointer's only way to either.",
  pentominoes:
    "Its keys are the twelve shapes, which the player must see to play: one is " +
    "dragged onto the board to be laid there, or picked to pencil its letter on " +
    "squares, and no press on the board says which of twelve is meant.",
};

/** The games whose guess is composed in a working row: a value is entered
 * only by pressing its key, a tap choosing the slot it goes into and never
 * the value, so on touch the keypad is the only way to write one. */
const TYPED_ROW = new Set(workingRowGames());

/** The games this share of the sweep walks, and whether a game is one of them
 * and in the run's scope. */
const GAMES = ofThisShare(REGISTERED_GAMES);
const walked = (id: string): boolean =>
  inSweep(id) && GAMES.some(([walks]) => walks === id);

describe("a game does not claim a button it did not act on", () => {
  /**
   * **The guard on the instrument the three guards below run on.** They ask
   * their questions by `interpretMove`'s return value — see "ON THE INSTRUMENT"
   * above — and a game that answers *everything* makes every one of those
   * questions unanswerable about itself while passing all of them.
   *
   * It is not only the tests that read that value. `view-interactive.ts` raises
   * `puzzle-key-unhandled` exactly when the game declines a key, and that is
   * what lets a bare letter be an app shortcut without a per-game roster
   * (`src/puzzle/main/shortcuts.ts`). A game claiming every code takes `u`, `r`, `n`
   * and `h` away from its own players.
   */
  it("the probe codes really are unactionable", () => {
    // Checking the instrument before the finding: every reason these codes are
    // safe is derived from the vocabulary, so a code that stops being safe
    // (a new modifier bit, a new cursor button) fails here rather than
    // silently convicting whichever game reads it.
    for (const code of UNACTIONABLE) {
      expect(code & MOD_MASK, `0x${code.toString(16)} carries modifier bits`).toBe(0);
      expect(isMouseDown(code) || isMouseDrag(code) || isMouseRelease(code)).toBe(
        false,
      );
      expect(cursorDelta(code)).toBe(null);
      expect(code === CURSOR_SELECT || code === CURSOR_SELECT2).toBe(false);
      expect(isCancelKey(code)).toBe(false);
      // Not a character a keyboard or the on-screen panel can produce.
      expect(code > 0x7e).toBe(true);
    }
    // And not a code any game's own keypad offers.
    for (const [id, game] of REGISTERED_GAMES) {
      for (const k of game.input?.requestKeys?.(game.defaultParams()) ?? [])
        expect(UNACTIONABLE, `${id}'s keypad offers a probe code`).not.toContain(
          k.button,
        );
    }
  });

  const claimants: string[] = [];
  let sweptGames = 0;

  for (const [id, game] of GAMES) {
    it(`${id}: declines a code it cannot act on`, () => {
      const { claims: claimed, boardChanged } = unactionableClaims(game, id);

      if (claimed.length) claimants.push(id);
      // A biconditional, so the ledger cannot rot in either direction: a game
      // that acquires the defect is caught, and a game that is fixed forces its
      // entry to be deleted rather than left behind as a standing excuse.
      expect(
        claimed.length > 0,
        claimed.length
          ? `${id} answered a button code nothing could act on (${claimed[0]}, ` +
              `${claimed.length} in all). It blinds every guard below, which asks ` +
              "its question by this same return value, and it takes the bare-letter " +
              "app shortcuts away from this game's players (`puzzle/main/shortcuts.ts`). " +
              "Decline the button instead of falling through to a repaint."
          : `${id} is on CLAIMS_UNACTIONABLE but no longer claims anything — ` +
              "delete its entry.",
      ).toBe(id in CLAIMS_UNACTIONABLE);

      // A code nothing acts on cannot have moved the board either. This is the
      // one direction "did the board change" is safe to ask in: there is no
      // innocent reason
      // for a code with no meaning to write to the grid.
      expect(boardChanged, `${id} changed the board for a meaningless code`).toBe(
        false,
      );
      sweptGames++;
    });
  }

  it("swept every registered game, over codes that exist", () => {
    expect(sweptGames).toBe(REGISTERED_IDS.filter(walked).length);
    expect(UNACTIONABLE.length).toBeGreaterThan(1);
    expect(claimants.sort()).toEqual(
      Object.keys(CLAIMS_UNACTIONABLE).filter(walked).sort(),
    );
  });
});

describe("a long press cannot silently swallow a gesture", () => {
  /**
   * The trap `docs/input.md` § "A touch hold arrives as the right button"
   * describes, stated so it cannot be innocent. `Game.ignoresSecondaryButton`
   * declares that the secondary button has no action of its own in this game:
   * the view then promotes no press, the bar offers no "Right click" toggle,
   * and the midend hands the game a right button as the left. A wrong answer
   * either way costs something real, so the two are asserted **equal** rather
   * than merely compatible.
   *
   * **The question is "did anything observable happen that the primary
   * gesture would not have done", not "was it consumed".** Consumption is
   * satisfied by a bare repaint, and a right button folded onto the left by
   * the game's own hand is consumed and acts, with nothing of its own.
   *
   * A declaring game is also held to doing nothing at all with the button it
   * is never handed, so a fold or a branch left in it fails here rather than
   * lying dead.
   */
  const declared: string[] = [];
  const observed: string[] = [];

  for (const [id, game] of GAMES) {
    it(`${id}: declares ignoresSecondaryButton iff it has no secondary action`, () => {
      const { kind, evidence } = secondaryAction(game, id);
      const declares = game.input?.ignoresSecondaryButton ?? false;
      if (kind !== "own") observed.push(id);
      if (declares) declared.push(id);

      const wrong =
        kind === "own"
          ? declares &&
            `${id} has a secondary action of its own (${evidence}), so it must ` +
              "NOT set ignoresSecondaryButton, which would turn off a long " +
              "press the game handles and hand it the primary button in its place"
          : declares
            ? kind === "primary" &&
              `${id} declares ignoresSecondaryButton, so the midend never ` +
                `hands it the right button, yet it acts on one (${evidence}): ` +
                "take the branch or fold out of the game"
            : `${id} has no secondary action of its own ` +
              `(${evidence ?? "the right button does nothing"}), so it MUST ` +
              "set ignoresSecondaryButton. Otherwise a touch press held to aim " +
              "waits out the long-press detection, and the bar offers a toggle " +
              "that changes nothing.";
      expect(wrong || null).toBeNull();
    });
  }

  it("found the games it claims to have found", () => {
    expect(declared).toEqual(observed);
  });
});

describe("keyboard reachability is a recorded decision for every game", () => {
  const without: string[] = [];

  for (const [id, game] of GAMES) {
    it(`${id}: responds to a cursor key, or is on the exemption list`, () => {
      const { m, reset } = board(game, id);
      reset();
      // Keyboard events reach the engine at (0, 0) — `worker-adapter.ts`'s
      // `processKey` — so the probe uses the frontend's own coordinates.
      const responds = [CURSOR_RIGHT, CURSOR_DOWN, CURSOR_LEFT, CURSOR_UP].some((b) =>
        m.processInput(0, 0, b),
      );
      if (!responds) without.push(id);

      // Coverage is derived through the real `Midend`, never by grepping a
      // game's `index.ts` for `CURSOR_UP`: Palisade and Separate have no direct
      // `CURSOR_*` reference and full cursor handling, via `border-grid.ts`.
      // A check that reads one file convicts games that are fine, which is
      // how a guard gets turned off rather than fixed.
      expect(
        responds || id in NO_KEYBOARD,
        `${id} handles no cursor key and is not on the exemption list. Either ` +
          "give it a keyboard, or add it to NO_KEYBOARD with the reason — and " +
          "put that reason in the game's spec, not only here.",
      ).toBe(true);
    });
  }

  it("the exemption list names only games that really have no keyboard", () => {
    expect(Object.keys(NO_KEYBOARD).filter(walked).sort()).toEqual(without.sort());
    for (const reason of Object.values(NO_KEYBOARD))
      expect(reason.length).toBeGreaterThan(80);
  });
});

describe("every on-screen key a game offers reaches that game", () => {
  /**
   * The reverse direction, and the one the emittable-key scan cannot see: that
   * scan asks whether a code a game tests can be *sent*, and this asks whether
   * a code the frontend sends is *received*. On touch the key panel is the only
   * character-entry route there is, so a panel key that reaches nothing is an
   * input a touch player simply cannot make.
   *
   * It is also the reason `emittable-keys.test.ts` cannot read `puzzleKeyMap`
   * alone: `clearKey`'s button is 8, which that map never sends. The panel is a
   * second emitter.
   */
  let panelGames = 0;
  const offersKeypad = (game: AnyGame) =>
    (game.input?.requestKeys?.(game.defaultParams()) ?? []).length > 0;
  const offered = REGISTERED_GAMES.filter(([, game]) => offersKeypad(game)).map(
    ([id]) => id,
  );

  /*
   * A game that *loses* its keypad has every on-screen key made unreachable at
   * once, which is the largest version of the defect this block exists to
   * catch — and the key-by-key case below cannot see it, because that game no
   * longer has a case. So every game carries a case of its own asking whether
   * it should have a keypad, from what its board is, rather than a floor under
   * the population that stays green while one game drops out.
   */
  for (const [id, game] of GAMES) {
    it(`${id}: offers a keypad exactly when its entry needs one`, () => {
      const params = game.defaultParams();
      const state = seeded(game, params, `keypad-${id}`).state;
      const { notes, notesMode } = game.atHand(state, game.newUi(state));
      const needs =
        (notes !== null && notesMode !== null) ||
        TYPED_ROW.has(id) ||
        game.targetVerbs?.values !== undefined ||
        id in KEYPAD_WITHOUT_PENCIL;
      expect(
        offersKeypad(game),
        needs
          ? `${id} offers no keypad, but ${
              id in KEYPAD_WITHOUT_PENCIL
                ? "KEYPAD_WITHOUT_PENCIL says its entry is typed"
                : TYPED_ROW.has(id)
                  ? "its guess is a working row (engine/fill/probe/working-row.ts), typed a value at a time"
                  : game.targetVerbs?.values !== undefined
                    ? "a selected target takes its value from a key (TargetVerbs.values)"
                    : "its notes are written by typing a symbol"
            } — and on touch the keypad is the only way to type.`
          : `${id} offers a keypad, and types no notes. Add it to ` +
              "KEYPAD_WITHOUT_PENCIL with the reason touch play needs one.",
      ).toBe(needs);
    });
  }

  it("the keypad ledger names only registered games, each with its reason", () => {
    for (const [id, why] of Object.entries(KEYPAD_WITHOUT_PENCIL)) {
      expect(REGISTERED_IDS, `${id} is ledgered but not registered`).toContain(id);
      expect(TYPED_ROW.has(id), `${id} has a working row: remove its line`).toBe(false);
      expect(why.length, `${id}'s entry states no reason`).toBeGreaterThan(80);
    }
  });

  for (const [id, game] of GAMES) {
    if (!game.input?.requestKeys) continue;

    it(`${id}: no on-screen key is inert`, () => {
      const { params, size, m, reset } = board(game, id);
      const panel = game.input?.requestKeys?.(params) ?? [];
      expect(panel.length).toBeGreaterThan(0);
      panelGames++;

      const pts = probePoints(size);
      const dead: string[] = [];
      /**
       * How loaded the board is before the key is tried: not at all, with one
       * press of the panel's first key, and with a *run* of them.
       *
       * The first two cover a "Clear" on an empty cell, which is a legitimate
       * no-op — scoring that as dead convicted Abcd and Crossing wrongly. The
       * run covers a key whose precondition is more than one prior press:
       * Guess's Submit needs a *whole row* composed before there is anything to
       * send, and with a single prime it read as a key its own game refuses.
       * The count is a bound on "a row's worth", generous because a prime that
       * is too long only ever costs time.
       */
      const primes = [0, 1, 12];
      // `button` after `prime` presses of the panel's first key.
      const primed = (prime: number, button: number): boolean => {
        for (let n = 0; n < prime; n++) m.processInput(0, 0, panel[0].button);
        return Boolean(m.processInput(0, 0, button));
      };
      const atCursor = (i: number, j: number, button: number): boolean =>
        primes.some((prime) => {
          reset();
          for (let n = 0; n <= i; n++) m.processInput(0, 0, CURSOR_RIGHT);
          for (let n = 0; n < j; n++) m.processInput(0, 0, CURSOR_DOWN);
          return primed(prime, button);
        });
      const atPoint = (p: (typeof pts)[number], button: number): boolean =>
        primes.some((prime) => {
          reset();
          m.processInput(p.x, p.y, LEFT_BUTTON);
          m.processInput(p.x, p.y, LEFT_RELEASE);
          return primed(prime, button);
        });
      const reaches = (button: number): boolean => {
        // Walk the keyboard cursor, and separately select a cell with the
        // pointer, since a panel key acts on whichever the game tracks.
        for (let j = 0; j < 8; j++)
          for (let i = 0; i < 8; i++) if (atCursor(i, j, button)) return true;
        return pts.some((p) => atPoint(p, button));
      };
      for (const k of panel)
        if (!reaches(k.button)) dead.push(`${k.label} (button ${k.button})`);

      expect(
        dead,
        `${id} offers on-screen keys its own interpretMove never accepts. On ` +
          "touch the panel is the only way to type, so these are inputs a " +
          "touch player cannot make.",
      ).toEqual(INERT_PANEL_KEYS[id] ?? []);

      // The panel's Clear sends `CLEAR_BUTTON` and the keyboard's Backspace
      // sends `DELETE`, so a game can honor one and not the other while its
      // help page promises Backspace.
      if (panel.some((k) => k.button === CLEAR_BUTTON))
        expect(
          reaches(DELETE),
          `${id}'s panel Clear works but Backspace from a keyboard does not; ` +
            "test for `isEraseKey`, not for the panel's code alone.",
        ).toBe(true);
    });
  }

  it("swept every panel in the sweep", () => {
    expect(panelGames).toBe(offered.filter(walked).length);
  });
});

/** The key sequences asked of a game: the arrows, the selects, and the keys
 * it answers, each alone and with a select. */
function keySequences(answered: readonly number[]): number[][] {
  return [
    // All four directions, because in a direct-action game the arrow key
    // *is* the move and the walk below has already driven it as far right
    // and as far down as it goes — Fifteen's gap starts in the top-left
    // corner, where `CURSOR_RIGHT` and `CURSOR_DOWN` correctly do nothing.
    [CURSOR_RIGHT],
    [CURSOR_LEFT],
    [CURSOR_UP],
    [CURSOR_DOWN],
    [CURSOR_SELECT],
    [CURSOR_SELECT2],
    [CURSOR_SELECT, CURSOR_SELECT],
    [CURSOR_SELECT, CURSOR_RIGHT, CURSOR_SELECT],
    [CURSOR_SELECT, CURSOR_DOWN, CURSOR_SELECT],
    [CURSOR_SELECT, CURSOR_RIGHT, CURSOR_RIGHT, CURSOR_SELECT],
    [CURSOR_SELECT, CURSOR_DOWN, CURSOR_DOWN, CURSOR_SELECT],
    ...answered.flatMap((c) => [
      [c],
      [c, CURSOR_SELECT],
      [c, c, CURSOR_SELECT],
      // A move picked in parts: one target, a key, then another target
      // (Target's number, operator, number).
      [CURSOR_SELECT, c, CURSOR_RIGHT, CURSOR_SELECT],
    ]),
  ];
}

/** Whether one of `sequences`, sent with the cursor walked to one of the
 * top left 5×5 squares, changes the board. */
function commits(
  { m, reset }: Pick<ReturnType<typeof board>, "m" | "reset">,
  sequences: readonly number[][],
): boolean {
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 5; i++)
      for (const seq of sequences) {
        reset();
        for (let n = 0; n <= i; n++) m.processInput(0, 0, CURSOR_RIGHT);
        for (let n = 0; n < j; n++) m.processInput(0, 0, CURSOR_DOWN);
        const before = fingerprint(m);
        for (const b of seq) m.processInput(0, 0, b);
        if (fingerprint(m) !== before) return true;
      }
  return false;
}

describe("the keyboard can commit a move, not merely move a cursor", () => {
  /**
   * A cursor that goes everywhere and does nothing is not a keyboard. This
   * asks the whole question of the input-parity bar — is the input
   * *reachable* — by finding one keyboard sequence per game that actually
   * changes the board.
   *
   * Two-step interactions are the reason the probe is not a single keypress:
   * Pegs, Map, Rectangles, Samegame, Signpost, Slide and Untangle all pick
   * something up with a select and put it down with a second one, so asking
   * once scores every one of them deaf.
   */
  for (const [id, game] of GAMES) {
    if (id in NO_KEYBOARD) continue;

    it(`${id}: some keyboard-only sequence changes the board`, () => {
      const { params, m, reset } = board(game, id);
      const panelButtons = (game.input?.requestKeys?.(params) ?? []).map(
        (k) => k.button,
      );
      const chars: number[] = [];
      for (let c = 33; c <= 126; c++) {
        reset();
        m.processInput(0, 0, CURSOR_RIGHT);
        if (m.processInput(0, 0, c)) chars.push(c);
      }

      const sequences = keySequences([...new Set([...chars, ...panelButtons])]);
      expect(
        commits({ m, reset }, sequences),
        `${id}: no keyboard-only sequence changed the board, so a player with ` +
          "no pointer cannot play it.",
      ).toBe(true);
    });
  }
});
