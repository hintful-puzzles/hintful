/** What a board on a tiling (`deal.tiling`) keeps: the player's corner and
 * pair notes, where it has them (`play.noted`, `notes.ts`), and their marks on
 * its faces (`play.faces`). */

import { changesOf, withChanges } from "../../contract/played.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { edited, indexOf } from "../edit-writes.ts";
import { hasModeKey } from "../mode-keys.ts";
import { spaceOf } from "../space.ts";
import type { BoardState, MarkRecord } from "../state.ts";
import { askedFaceOf, askedFacePoint } from "../tessellation.ts";
import {
  ALIKE,
  CORNER_NOTES,
  givenFace,
  OPPOSED,
  pairEnds,
  type TilingNotes,
  tilingNoteSlot,
  UNPAIRED,
} from "./notes.ts";

export interface TilingEdit {
  /** Angle, mask, ...: the counts a corner note leaves open, 0 to clear it
   * (`play.noted`, `notes.ts`). */
  readonly corner?: readonly number[];
  /** Pair, relation, ...: the relation noted of a pair of edges, by
   * `pairKey`, 0 to clear it. */
  readonly pair?: readonly number[];
  /** Face, value, ...: the mark on a face (`play.faces`), 0 to clear it. */
  readonly face?: readonly number[];
}

/** The pair notes with the edit's written in, unpaired ones dropped. */
function editedPairs(
  was: ReadonlyMap<number, number> | null,
  related: readonly number[],
  n: number,
): ReadonlyMap<number, number> | null {
  const pairs = was === null ? null : new Map(was);
  for (let i = 0; i < related.length; i += 2) {
    if (pairs === null) throw new Error("edit: the board keeps no pair notes");
    const key = indexOf(related[i], n * n);
    const [a, b] = pairEnds(n, key);
    const relation = related[i + 1];
    if (a >= b || ![UNPAIRED, ALIKE, OPPOSED].includes(relation))
      throw new Error(`edit: no pair note ${key} ${relation}`);
    if (relation === UNPAIRED) pairs.delete(key);
    else pairs.set(key, relation);
  }
  return pairs;
}

/** The marks on the faces with the edit's written in, on a board that keeps
 * any. A face the board gives a mark takes none. */
function editedFaces(
  module: FillModule,
  was: TilingNotes["faces"],
  face: readonly number[],
  board: FillBoard,
): { readonly faces?: Uint8Array } {
  if (was === undefined) {
    if (face.length > 0) throw new Error("edit: the board marks no faces");
    return {};
  }
  for (let i = 0; i < face.length; i += 2)
    if (givenFace(module, board, face[i]) !== 0)
      throw new Error(`edit: face ${face[i]} has its mark given`);
  const faces = edited(was, face, "marks no faces", (v) => {
    if (v < 0 || v > 2) throw new Error(`edit: no face mark ${v}`);
  });
  return { faces };
}

/** What the answer gives each element of the tiling's narrowing mark. */
function noteReader(module: FillModule, board: FillBoard, answer: Int16Array) {
  const sp = spaceOf(module, board);
  const { notedOf } = module;
  if (notedOf === undefined) throw new Error("fill tiling: no notedOf");
  return (a: number): number => notedOf(answer, sp, board.dealt, a);
}

/** Each corner note whose angle holds another count of the answer's lines. */
const corner: MarkRecord<"corner"> = {
  kind: "corner",
  judge(module, board, answer) {
    const { corners } = tilingNoteSlot.of(board);
    if (corners === null) return [];
    const holds = noteReader(module, board, answer);
    return [...corners.keys()].filter(
      (a) => corners[a] !== 0 && ((corners[a] >> holds(a)) & 1) === 0,
    );
  },
  clear: (_module, _board, at) => ({ corner: [at, 0] }),
};

/** Each pair note the answer's two edges break. */
const pair: MarkRecord<"pair"> = {
  kind: "pair",
  judge(_module, board, answer) {
    const out: number[] = [];
    tilingNoteSlot.of(board).pairs?.forEach((relation, key) => {
      const [a, b] = pairEnds(board.values.length, key);
      if ((answer[a] === answer[b] ? ALIKE : OPPOSED) !== relation) out.push(key);
    });
    return out;
  },
  clear: (_module, _board, at) => ({ pair: [at, UNPAIRED] }),
};

/** Each face marked with another value than the answer gives it. */
const face: MarkRecord<"face"> = {
  kind: "face",
  judge(module, board, answer) {
    const { faces } = tilingNoteSlot.of(board);
    if (faces === undefined) return [];
    const holds = noteReader(module, board, answer);
    return [...faces.keys()].filter((f) => faces[f] !== 0 && faces[f] !== holds(f));
  },
  clear: (_module, _board, at) => ({ face: [at, 0] }),
};

export const tilingState = {
  name: "tiling",
  claims: (module) => hasModeKey("tiling", module),
  fresh(module, sp) {
    const noted = module.play?.tiling?.noted;
    return {
      corners: noted?.corners === true ? new Uint8Array(sp.angles.length) : null,
      pairs: noted?.pairs === true ? new Map<number, number>() : null,
      ...(module.play?.tiling?.faces === undefined
        ? {}
        : { faces: new Uint8Array(sp.faces.length) }),
    };
  },
  asDealt: ({ corners, pairs, faces }) => ({
    corners: corners === null ? null : new Uint8Array(corners.length),
    pairs: pairs === null ? null : new Map<number, number>(),
    ...(faces === undefined ? {} : { faces: new Uint8Array(faces.length) }),
  }),
  played: {
    write: (dealt, now) => ({
      corners:
        dealt.corners && now.corners ? changesOf(dealt.corners, now.corners) : [],
      pairs: [...(now.pairs ?? [])].flat(),
      faces: dealt.faces && now.faces ? changesOf(dealt.faces, now.faces) : [],
    }),
    read({ corners, pairs, faces }, layer) {
      const related = pairs === null ? [] : layer("pairs");
      return {
        corners: corners === null ? null : withChanges(corners, layer("corners")),
        pairs:
          pairs === null
            ? null
            : new Map(
                Array.from({ length: related.length / 2 }, (_, i) => [
                  related[2 * i],
                  related[2 * i + 1],
                ]),
              ),
        ...(faces === undefined ? {} : { faces: withChanges(faces, layer("faces")) }),
      };
    },
  },
  fields: ["corner", "pair", "face"],
  apply: (module, was, edit: TilingEdit, board) => ({
    corners: edited(was.corners, edit.corner ?? [], "keeps no corner notes", (v) => {
      if (!CORNER_NOTES.includes(v)) throw new Error(`edit: no corner note ${v}`);
    }),
    pairs: editedPairs(was.pairs, edit.pair ?? [], board.values.length),
    ...editedFaces(module, was.faces, edit.face ?? [], board),
  }),
  // The finished loop says what a note would.
  unfill(_module, board) {
    const notes = tilingNoteSlot.of(board);
    const corners = [...(notes.corners ?? [])].flatMap((m, a) =>
      m === 0 ? [] : [a, 0],
    );
    const pairs = [...(notes.pairs?.keys() ?? [])].flatMap((k) => [k, UNPAIRED]);
    const faces = [...(notes.faces ?? [])].flatMap((v, f) => (v === 0 ? [] : [f, 0]));
    return {
      ...(corners.length > 0 ? { corner: corners } : {}),
      ...(pairs.length > 0 ? { pair: pairs } : {}),
      ...(faces.length > 0 ? { face: faces } : {}),
    };
  },
  marks: [corner, pair, face],
  beside: (module) =>
    module.play?.tiling?.faces === undefined
      ? null
      : {
          held: (b) => tilingNoteSlot.of(b).faces ?? [],
          point: (_, f) => askedFacePoint(f),
          index: (_, p) => askedFaceOf(p),
          noun: "cell",
          field: "face",
        },
  // A corner note leaves its angle's mark the counts it names, a face's mark
  // the value it is, and a pair note relates its edges.
  ladder(_module, board) {
    const { corners, pairs, faces } = tilingNoteSlot.of(board);
    return {
      bound(marks) {
        corners?.forEach((mask, a) => {
          if (mask !== 0) marks.edgeCands[a] &= mask;
        });
        faces?.forEach((v, f) => {
          if (v !== 0) marks.edgeCands[f] &= 1 << v;
        });
        pairs?.forEach((relation, key) => {
          marks.relateAt(...pairEnds(board.values.length, key), relation);
        });
      },
    };
  },
} satisfies BoardState<TilingNotes>;
