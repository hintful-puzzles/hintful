/**
 * `value` held to `[min, max]`. When `min > max` the range is empty and `min`
 * wins: a board smaller than its canvas scrolls to 0, not to a negative
 * offset (`viewAt`, `src/puzzle/main/board-view.ts`).
 */
export const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(value, max));
