/** The roles a callout may mark in: not a ring, which is what a step
 * decides. */
export type CalloutRole = "outline" | "stripes";

/** What one callout marks: the elements' indices, by role and then by the
 * name its words call them by. */
export type CalloutMarks = Readonly<
  Partial<Record<CalloutRole, Readonly<Record<string, readonly number[]>>>>
>;

/** A callout as its description states it: its words, and the sort of each
 * thing it marks, by role and name. */
export interface StatedCallout {
  readonly says: string;
  readonly sorts: Readonly<
    Partial<Record<CalloutRole, Readonly<Record<string, string>>>>
  >;
}

/** A description's callouts found on one board `w` wide. */
export interface FoundCallouts {
  readonly w: number;
  readonly stated: readonly StatedCallout[];
  /** What each marks, `null` where the board has no instance. */
  readonly found: readonly (CalloutMarks | null)[];
}
