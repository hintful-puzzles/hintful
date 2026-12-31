/**
 * What `table` holds under `name`, a word read from elsewhere that may be none
 * of its keys; `null` where it is none.
 *
 * Only the table's own keys count: `toString` names no painter.
 */
export const entryOf = <V>(
  table: Readonly<Record<string, V>>,
  name: string,
): V | null => (Object.hasOwn(table, name) ? table[name] : null);
