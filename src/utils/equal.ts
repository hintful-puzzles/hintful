/**
 * Return true if sets have same items
 */
export const equalSet = <T>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean => {
  // Not `a.isSubsetOf(b)`: it is Baseline 2024, past the Baseline 2023 target.
  if (a.size !== b.size) {
    return false;
  }
  for (const item of a) {
    if (!b.has(item)) {
      return false;
    }
  }
  return true;
};
