/**
 * Web Awesome's dialogs and drawers, known by the events they dispatch.
 *
 * Not the native `<dialog>`s: each of those says for itself which keys reach
 * the page under it, and a chord pressed over the Menu is a command chosen
 * from it.
 */

export type Surface = HTMLElement & { open: boolean };

const SURFACES = new Set(["WA-DIALOG", "WA-DRAWER"]);

/** The dialog or drawer that dispatched `event`, or `null`. The events bubble
 * out of shadow roots, so the target is the first of the path. */
export function surfaceOf(event: Event): Surface | null {
  const [origin] = event.composedPath();
  return origin instanceof HTMLElement &&
    SURFACES.has(origin.tagName) &&
    "open" in origin
    ? (origin as Surface)
    : null;
}

const shown = new Set<Surface>();

/** The `wa-show` listener that {@link dialogIsOpen} answers from. */
export function noteDialogShown(event: Event): void {
  const surface = surfaceOf(event);
  if (surface) shown.add(surface);
}

/** Whether a dialog or drawer is over the page. Each is asked, rather than
 * struck off as it hides: one removed while open dispatches nothing. */
export function dialogIsOpen(): boolean {
  for (const surface of shown)
    if (!surface.isConnected || !surface.open) shown.delete(surface);
  return shown.size > 0;
}
