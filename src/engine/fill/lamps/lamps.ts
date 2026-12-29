/**
 * The rules of a board of lamps (`play.lamps`): switches that are each up or
 * down, and lamps each wired to one side of a few of them, lit by any one wire
 * that is live. Two lamps that want one switch opposite ways make a third,
 * true whichever way it goes: the note the player pencils in. In the terms of
 * the field, a lamp is a clause and a note a resolvent.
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

/** The lamp that `a` and `b` make, or `null` where they want no switch opposite
 * ways, or more than one: nothing then follows from the two. */
export function joined(a: Lamp, b: Lamp): Lamp | null {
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

/** Why lamps `i` and `j` make no note, in words. */
export function noNote(lamps: readonly Lamp[], i: number, j: number): string {
  const over = clashes(lamps[i], lamps[j]);
  if (over === 0) return "No switch sets those two apart";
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
 * covers is left out: it lights whenever that one does. The shorter lamp takes
 * its place, so that a lamp reads as cut short where it was.
 */
export function shownLamps(lamps: readonly Lamp[]): readonly number[] {
  let shown: number[] = [];
  for (const [i, lamp] of lamps.entries()) {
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
