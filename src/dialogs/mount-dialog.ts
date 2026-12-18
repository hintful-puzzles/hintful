/**
 * The one `tagName` directly under `host`, made and appended if there is none.
 * `created` runs on a new one only, before it is in the document.
 *
 * `host` decides how long it lives, and which contexts reach it.
 */
export function mountDialog<T extends keyof HTMLElementTagNameMap>(
  tagName: T,
  host: Element = document.body,
  created?: (element: HTMLElementTagNameMap[T]) => void,
): HTMLElementTagNameMap[T] {
  const found = host.querySelector(`:scope > ${tagName}`) as
    | HTMLElementTagNameMap[T]
    | null;
  if (found) return found;
  const element = document.createElement(tagName);
  created?.(element);
  host.append(element);
  return element;
}
