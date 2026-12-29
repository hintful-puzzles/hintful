/**
 * The rules of a board of lamps (`play.lamps`): switches that are each up or
 * down, and lamps each wired to one side of a few of them, lit by any one wire
 * that is live. Two lamps that want one switch opposite ways make a third,
 * true whichever way it goes: the note the player pencils in. In the terms of
 * the field, a lamp is a clause and a note a resolvent. Two lamps with nothing but
 * the same two switches, wanted opposite ways, tie them: one is read as the other.
 */

/** One side of a switch: twice the switch's number, and one more for down. */
export type Wire = number;
/** A lamp's wires, in order. */
export type Lamp = readonly Wire[];

/** The two values of a switch, 0 being one not set. */
export const UP = 1;
export const DOWN = 2;

export const switchOf = (s: Wire): number => s >> 1;
export const wayOf = (s: Wire): number => (s & 1) + 1;
export const wireOf = (x: number, way: number): Wire => 2 * x + way - 1;
export const otherSide = (s: Wire): Wire => s ^ 1;

/** Each switch's value, 0 where it is not set. */
type Values = ArrayLike<number>;

export const isLive = (values: Values, s: Wire): boolean =>
  values[switchOf(s)] === wayOf(s);
export const isDead = (values: Values, s: Wire): boolean =>
  isLive(values, otherSide(s));
export const isLit = (values: Values, lamp: Lamp): boolean =>
  lamp.some((s) => isLive(values, s));
/** Whether every wire of `lamp` is dead, so that it cannot light as it is. */
export const isOut = (values: Values, lamp: Lamp): boolean =>
  lamp.every((s) => isDead(values, s));

/** Whether some lamp not lit has wire `s`, its switch not set, and none has its
 * other side. Setting the switch that way then puts no lamp out, so on a board
 * of one answer it must go so. */
export function onlyWanted(values: Values, lamps: readonly Lamp[], s: Wire): boolean {
  if (values[switchOf(s)] !== 0) return false;
  const unlit = lamps.filter((lamp) => !isLit(values, lamp));
  return (
    unlit.some((lamp) => lamp.includes(s)) &&
    !unlit.some((lamp) => lamp.includes(otherSide(s)))
  );
}

/** Whether whatever lights `a` lights `b`. */
const within = (a: Lamp, b: Lamp): boolean => a.every((s) => b.includes(s));

/** Whether `lamp` has both sides of a switch, as one can once two switches are
 * tied: it lights whatever is set. */
const isAlways = (lamp: Lamp): boolean => lamp.some((s) => lamp.includes(otherSide(s)));

/** The lamp that `a` and `b` make, or `null` where they want no switch opposite
 * ways, or more than one: no lamp then follows from the two. */
export function joined(a: Lamp, b: Lamp): Lamp | null {
  if (isAlways(a) || isAlways(b)) return null;
  const clash = a.filter((s) => b.includes(otherSide(s)));
  if (clash.length !== 1) return null;
  const x = switchOf(clash[0]);
  return [...new Set([...a, ...b])]
    .filter((s) => switchOf(s) !== x)
    .sort((s, t) => s - t);
}

/** The switches that `a` and `b` want opposite ways. */
const clashes = (a: Lamp, b: Lamp): number =>
  a.filter((s) => b.includes(otherSide(s))).length;

/** Two switches that can only go together: `gone` is live exactly where `kept` is,
 * and its switch is read as the other's from then on. */
export interface Tie {
  readonly kept: Wire;
  readonly gone: Wire;
}

/** How `a` and `b` tie two switches, or `null` where they do not: they are the
 * only wires of both, and wanted opposite ways, so just one of each lamp's wires
 * is live. */
export function tieOf(a: Lamp, b: Lamp): Tie | null {
  if (a.length !== 2 || b.length !== 2 || clashes(a, b) !== 2) return null;
  return { kept: otherSide(a[0]), gone: a[1] };
}

/** `lamp` with the wires to a tied switch moved to the one it goes with. */
export function tied(lamp: Lamp, { kept, gone }: Tie): Lamp {
  const moved = lamp.map((s) =>
    s === gone ? kept : s === otherSide(gone) ? otherSide(kept) : s,
  );
  return [...new Set(moved)].sort((s, t) => s - t);
}

/** The wire that `s` is read as after `ties`. */
export const rootOf = (ties: readonly Tie[], s: Wire): Wire =>
  ties.reduce((at, tie) => tied([at], tie)[0], s);

/** Every wire of `switches` switches that is live just where `s` is, itself among
 * them. */
export function groupOf(ties: readonly Tie[], switches: number, s: Wire): Wire[] {
  const root = rootOf(ties, s);
  return Array.from({ length: 2 * switches }, (_, t) => t).filter(
    (t) => rootOf(ties, t) === root,
  );
}

/** Whether neither switch of `lamp` is set, as two are when they are tied. */
export const isOpen = (values: Values, lamp: Lamp): boolean =>
  lamp.every((s) => values[switchOf(s)] === 0);

/** Whether lamps `i` and `j` make something, a note or a tie. */
export const combines = (
  lamps: readonly Lamp[],
  values: Values,
  i: number,
  j: number,
): boolean =>
  noteOf(lamps, i, j) !== null ||
  (isOpen(values, lamps[i]) && tieOf(lamps[i], lamps[j]) !== null);

/** Why lamps `i` and `j` make nothing, in words. */
export function noNote(lamps: readonly Lamp[], i: number, j: number): string {
  const over = clashes(lamps[i], lamps[j]);
  if (over === 0) return "No switch sets those two apart";
  if (tieOf(lamps[i], lamps[j]) !== null)
    return "Those two can merge once neither switch is set";
  if (over > 1) return "Those two disagree on more than one switch";
  return "The outlined lamp already says that";
}

/** The lamp that lamps `i` and `j` make, or `null` where they make none, or one
 * that says no more than a lamp on the board. */
export function noteOf(lamps: readonly Lamp[], i: number, j: number): Lamp | null {
  const lamp = joined(lamps[i], lamps[j]);
  return lamp === null || lamps.some((l) => within(l, lamp)) ? null : lamp;
}

/**
 * The lamps the board shows, by number, from the top. One that a shorter lamp
 * covers is left out: it lights whenever that one does. So is one that lights
 * whatever is set. The shorter lamp takes
 * its place, so that a lamp reads as cut short where it was.
 */
export function shownLamps(lamps: readonly Lamp[]): readonly number[] {
  let shown: number[] = [];
  for (const [i, lamp] of lamps.entries()) {
    if (isAlways(lamp)) continue;
    if (shown.some((j) => within(lamps[j], lamp))) continue;
    const covered = shown.filter((j) => within(lamp, lamps[j]));
    if (covered.length === 0) shown.push(i);
    else
      shown = shown.flatMap((j) =>
        j === covered[0] ? [i] : covered.includes(j) ? [] : [j],
      );
  }
  return shown;
}

/** The lamp shown that already says what lamps `i` and `j` make, or -1 where they
 * make none or a new one. */
export function saidBy(lamps: readonly Lamp[], i: number, j: number): number {
  const lamp = joined(lamps[i], lamps[j]);
  if (lamp === null) return -1;
  return shownLamps(lamps).find((k) => within(lamps[k], lamp)) ?? -1;
}
