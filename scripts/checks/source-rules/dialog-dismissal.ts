/**
 * **A dialog you are only reading closes when you click away from it.**
 *
 * Web Awesome's `wa-dialog` and `wa-drawer` are opt-**in** for light dismiss:
 * without `light-dismiss` a click on the backdrop does not close them, it plays
 * a "deny close" pulse. That pulse is the worst possible answer, because it
 * proves the click was received and then declines to act on it — the player
 * concludes the app is broken rather than that the dialog is modal on purpose.
 *
 * The app had it on About, Preferences and Share and not on the help drawer, so
 * the one surface a player opens most often to *read* was the one that refused
 * to close. Nothing could see the inconsistency: each dialog is written in its
 * own file and the attribute's absence looks like every other attribute's
 * absence.
 *
 * So the rule is written down here instead of re-decided per dialog:
 *
 * - **Reading or browsing → light dismiss.** Nothing is lost by closing.
 * - **Entering something, or answering something → not.** A stray click must
 *   not discard a filename half-typed or a decision half-made.
 *
 * The rule keys on the **shape** — any `<wa-dialog` or `<wa-drawer` opening tag
 * anywhere under `src/` — so a new dialog is covered the day it is written, and
 * every one that opts out is listed below with its reason. The ledger is held
 * to being exactly right in both directions.
 *
 * A tag that *binds* the attribute (`?light-dismiss=${…}`) counts as decided,
 * not as opted out: `alert-dialog.ts` lets each caller choose, and the refusal
 * that Check & save raises passes `true`. What the rule is against is the
 * attribute being **absent**, which is indistinguishable from nobody having
 * thought about it.
 */
import ts from "typescript";
import { nodesOf } from "../../../src/engine/testing/syntax.ts";
import { isTest, type Reading, srcFiles, tree } from "./tree.ts";

/**
 * Dialogs that deliberately do not light-dismiss, and why.
 *
 * Keyed by the file that renders them. Every entry is asserted to name a file
 * that really does render an opted-out dialog, so an excuse cannot outlive the
 * thing it excuses.
 */
const MODAL_ON_PURPOSE: Record<string, string> = {
  "src/puzzle/components/config.ts":
    "a form — custom game parameters, half-filled; a stray click must not discard it",
  "src/dialogs/saved-game-dialogs.ts":
    "saving takes a filename, and loading offers a delete; both are edits, not reading",
  "src/dialogs/enter-gameid-dialog.ts":
    "a form — a pasted game ID is easy to lose and hard to retype",
  "src/dialogs/crash-dialog.ts":
    "asks the player to decide about reporting; a click-away is not an answer",
};

/**
 * The markup a file renders: the text of each `html` template, read off the
 * syntax tree. A comment is no node, so a *mention* of a tag cannot vouch for
 * one — `help-viewer.ts` carries the comment "use `<div slot=label>` rather
 * than `<wa-drawer label=...>`", which this rule counted as a second, undecided
 * drawer on its first run.
 */
function markup(file: string): string[] {
  return [...nodesOf(tree(file))].flatMap((n) =>
    ts.isTaggedTemplateExpression(n) && ts.isIdentifier(n.tag) && n.tag.text === "html"
      ? [n.template.getText()]
      : [],
  );
}

interface DialogFile {
  file: string;
  tags: number;
  dismissing: number;
}

/** A file rendering a `wa-dialog` or `wa-drawer`, or `null`. */
function dialogFile(file: string): DialogFile | null {
  // The opening tag, up to its closing `>`, with `>` inside a `${...}`
  // expression tolerated because Lit templates are full of them.
  const tags = markup(file).flatMap((t) => [
    ...t.matchAll(/<wa-(?:dialog|drawer)\b([\s\S]*?)>/g),
  ]);
  if (tags.length === 0) return null;
  // Read over the tag's own attribute list, so a mention of the attribute in
  // a neighboring comment cannot vouch for a tag that lacks it.
  const dismissing = tags.filter((m) => /light-dismiss/.test(m[1])).length;
  return { file, tags: tags.length, dismissing };
}

export function dialogDismissal(): Reading {
  const sources = srcFiles().filter((f) => !isTest(f));
  const files = sources.map(dialogFile).filter((f) => f !== null);
  const known = new Set(files.map((f) => f.file));
  const excused = (f: DialogFile): boolean => Object.hasOwn(MODAL_ON_PURPOSE, f.file);
  const offenders = files
    .filter((f) => f.dismissing < f.tags && !excused(f))
    .map(
      (f) =>
        `${f.file} (${f.tags - f.dismissing} of ${f.tags} tags) refuses a click on its ` +
        "backdrop, which looks like a bug. Add `light-dismiss`, or an entry to " +
        "MODAL_ON_PURPOSE saying what would be lost by closing",
    );
  const missing = Object.keys(MODAL_ON_PURPOSE)
    .filter((f) => !known.has(f))
    .map((f) => `MODAL_ON_PURPOSE names ${f}, which renders no dialog`);
  const stale = files
    .filter((f) => excused(f) && f.dismissing === f.tags)
    .map((f) => `MODAL_ON_PURPOSE excuses ${f.file}, which now light-dismisses`);
  return {
    files: sources.length,
    matches: files.reduce((n, f) => n + f.tags, 0),
    problems: [...offenders, ...missing, ...stale],
  };
}
