/**
 * The note a tab keeps that an update is reloading it: the host's not-found
 * page (`public/404.html`) reads it, since a puzzle renamed or removed while
 * its page was open has no page after the update, and the reload would
 * otherwise strand the player there. The page honors a note half a minute
 * old at most, and spells the key out for itself, being no module.
 */

/** The session-storage key the note is kept under. */
export const UPDATE_RELOAD_KEY = "hintful:update-reload";

/** Notes in `storage`, at `now`, that an update is reloading the tab. */
export function markUpdateReload(storage: Storage, now: number): void {
  storage.setItem(UPDATE_RELOAD_KEY, String(now));
}
