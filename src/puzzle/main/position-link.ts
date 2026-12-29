/**
 * What is played on a board, as a link carries it: `at` in the query, beside
 * the board's own `id`. It is the engine's position (`Played`) as JSON,
 * deflated, in base64 a URL may hold.
 *
 * **A link lives as long as a message does**, so what is written here is read
 * for good: a new spelling is another shape of layer, beside these two.
 */
import { isPlayed, type Played } from "../../engine/contract/played.ts";

/** A layer in one character a place, 0 where the board is as dealt and else
 * one more than the value's place in the list. A repeated mark deflates to
 * nothing so, where a list of places and values never repeats. */
type Packed = readonly [readonly number[], string];

/** Clear of the control characters and of `"`, which JSON writes in two. */
const FIRST = 35;
/** Few enough values that no character is half of a pair. */
const MOST_VALUES = 1000;

/** `layer` packed, or as it is where it is no list of rising places with their
 * values, or is shorter so. */
function pack(layer: readonly number[]): readonly number[] | Packed {
  const places = layer.filter((_, i) => i % 2 === 0);
  const rising = places.every(
    (at, i) => Number.isInteger(at) && at > (i === 0 ? -1 : places[i - 1]),
  );
  const values = [...new Set(layer.filter((_, i) => i % 2 === 1))];
  const length = (places.at(-1) ?? 0) + 1;
  const plain = JSON.stringify(layer).length;
  if (layer.length % 2 !== 0 || !rising || values.length > MOST_VALUES) return layer;
  if (length > plain) return layer;
  const codes = new Array<number>(length).fill(FIRST);
  places.forEach((at, i) => {
    codes[at] = FIRST + 1 + values.indexOf(layer[2 * i + 1]);
  });
  return [values, codes.map((c) => String.fromCharCode(c)).join("")];
}

function unpack(layer: unknown): unknown {
  if (!Array.isArray(layer) || !Array.isArray(layer[0])) return layer;
  const [values, codes] = layer as unknown as Packed;
  return Array.from(codes).flatMap((c, at) => {
    const value = c.charCodeAt(0) - FIRST;
    return value === 0 ? [] : [at, values[value - 1]];
  });
}

const eachLayer = (layers: object, f: (layer: never) => unknown) =>
  Object.fromEntries(
    Object.entries(layers).map(([name, layer]) => [name, f(layer as never)]),
  );

async function through(
  bytes: Uint8Array<ArrayBuffer>,
  by: CompressionStream | DecompressionStream,
): Promise<Uint8Array<ArrayBuffer>> {
  const out = new Blob([bytes]).stream().pipeThrough(by);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function writePosition(played: Played): Promise<string> {
  const json = JSON.stringify(eachLayer(played, pack));
  const bytes = await through(
    new TextEncoder().encode(json),
    new CompressionStream("deflate-raw"),
  );
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** The position `text` says, or `null` where it says none: a link cut short or
 * mistyped, or one a later build wrote. */
export async function readPosition(text: string): Promise<Played | null> {
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = await through(bytes, new DecompressionStream("deflate-raw"));
    const layers: unknown = JSON.parse(new TextDecoder().decode(json));
    if (typeof layers !== "object" || layers === null) return null;
    const played = eachLayer(layers, unpack);
    return isPlayed(played) ? played : null;
  } catch {
    return null;
  }
}
