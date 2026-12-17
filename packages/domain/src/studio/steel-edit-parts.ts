import type { StudioDocument } from './document';
import { rowHeldOn } from './panel-row-edit';
import type { PanelHold } from './panels';
import { panelsOf } from './panels-edit';
import {
  type LegEnd,
  type PartId,
  rafterLongOf,
  type SteelBolt,
  type SteelFoot,
  type SteelHand,
  type SteelJoint,
  type SteelOnLine,
  type SteelSize,
} from './steel';
import { steelRelaid, toMm } from './steel-edit';
import { handWithLines, idsFrom } from './steel-edit-lines';
import { handWithPurlins } from './steel-edit-purlins';
import { frameOfRow, type LineAt, steelFramesChanged, steelHandsChanged } from './steel-edit-rows';

/**
 * A part of a row's steel changed by hand (`T-M05-005`): a joint's
 * bolt, a leg's foot, a purlin's place, where a long bar joins, a beam over a thing. The first change
 * of a part on a line writes all the row's lines down, each with an id it keeps; *This row* names no
 * line; *All rows* changes every frame and leaves each row's own change as it is. One Undo step each.
 */

/** Where a change of a part goes: the part tapped, these rows, or every frame. */
export type PartTo = { readonly at: LineAt } | { readonly rows: readonly string[] } | 'all';

/** A place on a line as a hand names it. */
const placeOf = (id: PartId, end: LegEnd | null, mid: number): SteelOnLine => ({
  line: id,
  ...(end === null ? {} : { end }),
  ...(end === 'middle' ? { mid } : {}),
});

const samePlace = (on: SteelOnLine, place: SteelOnLine): boolean =>
  on.line === place.line && on.end === place.end && (on.mid ?? 0) === (place.mid ?? 0);

/**
 * The design with the hand of a part's row changed at its place: the same design where there is no such
 * line (no lines, a line past them); `null` past the row's lines or ids.
 */
function atPlace(
  document: StudioDocument,
  at: LineAt,
  change: (hand: SteelHand, place: SteelOnLine) => SteelHand,
): StudioDocument | null {
  let refused = false;
  const next = steelHandsChanged(document, [at.row], (hand) => {
    const written = handWithLines(hand, hand.was, at.lines);
    if (written === null) {
      refused = at.lines.length > 0;
      return null;
    }
    const id = written.lines?.[at.line]?.id;
    if (id === undefined) return null;
    return change(written, placeOf(id, at.end, at.mid));
  });
  return refused ? null : next;
}

const sameBolt = (a: SteelBolt, b: SteelBolt) =>
  a.d === b.d &&
  a.long === b.long &&
  rafterLongOf(a) === rafterLongOf(b) &&
  a.n === b.n &&
  a.finish === b.finish &&
  a.torqueNm === b.torqueNm;

/**
 * A joint's bolt: at this joint, the joints of its kind in these rows (a joint of its
 * own there gives way), or every frame's.
 */
export function steelBoltSet(
  document: StudioDocument,
  to: PartTo,
  joint: SteelJoint,
  bolt: SteelBolt,
): StudioDocument | null {
  if (to === 'all')
    return steelFramesChanged(document, (frame) =>
      sameBolt(frame.bolts[joint], bolt)
        ? frame
        : { ...frame, bolts: { ...frame.bolts, [joint]: bolt } },
    );
  if ('rows' in to)
    return steelHandsChanged(document, to.rows, (hand) => {
      const others = (hand.bolts ?? []).filter((one) => one.joint !== joint);
      return { ...hand, bolts: [...others, { joint, bolt }] };
    });
  return atPlace(document, to.at, (hand, place) => {
    const others = (hand.bolts ?? []).filter(
      (one) => one.joint !== joint || !samePlace(one, place),
    );
    return { ...hand, bolts: [...others, { joint, ...place, bolt }] };
  });
}

/** The feet a hold stands on: blocks and bolts trade places, any other hold keeps its own. */
const SWAPPED: readonly PanelHold[] = ['blocks', 'bolted'];

/** These rows held as their feet say, each row's sum taken again in the same change. */
function rowsHeld(document: StudioDocument, rows: readonly string[], hold: PanelHold | null) {
  if (hold === null || !SWAPPED.includes(hold)) return document;
  const panels = panelsOf(document);
  const wanted = new Set(rows);
  const next = panels.rows.map((row) =>
    wanted.has(row.id) && SWAPPED.includes(row.hold) ? rowHeldOn(row, hold) : row,
  );
  if (next.every((row, i) => row === panels.rows[i])) return document;
  return steelRelaid({ ...document, panels: { ...panels, rows: next } }, rows);
}

/** The feet that stand on a slab's floor: what *All rows* changes. */
export const STEEL_SLAB_FEET = ['block', 'tied', 'bolt'] as const;
const SLAB_FEET: readonly string[] = STEEL_SLAB_FEET;

/**
 * What a leg stands on: this foot alone (its row keeps its hold); these rows, which the
 * hold follows (`rowHeldOn`); or every frame on a slab, and every row on them.
 */
export function steelFootSet(
  document: StudioDocument,
  to: PartTo,
  foot: SteelFoot,
  hold: PanelHold | null,
): StudioDocument | null {
  if (to === 'all') {
    const framed = steelFramesChanged(document, (frame) =>
      SLAB_FEET.includes(frame.foot.kind) ? { ...frame, foot } : frame,
    );
    const frameOf = frameOfRow(framed);
    const rows = (framed.steel?.rows ?? []).flatMap((own) => {
      const kind = frameOf(own.row)?.foot.kind;
      return kind !== undefined && SLAB_FEET.includes(kind) ? [own.row] : [];
    });
    return rowsHeld(framed, rows, hold);
  }
  if ('rows' in to) {
    // The row's feet, every one: a foot of its own there gives way.
    const footed = steelHandsChanged(document, to.rows, (hand) => ({ ...hand, feet: [{ foot }] }));
    return rowsHeld(footed, to.rows, hold);
  }
  return atPlace(document, to.at, (hand, place) => {
    const others = (hand.feet ?? []).filter((one) => !samePlace(one, place));
    return { ...hand, feet: [...others, { ...place, foot }] };
  });
}

/** A row's purlins, metres up from its low edge, as they stand: a hand's, else the frame's (`purlinPlacesOf`). */
export interface PurlinsAt {
  readonly row: string;
  readonly places: readonly number[];
}

/** The design with a row's purlins as `change` leaves them, written down first; `null` past the ids. */
function purlinsChanged(
  document: StudioDocument,
  at: PurlinsAt,
  change: (
    purlins: readonly { readonly id: PartId; readonly at: number }[],
    hand: SteelHand,
  ) => SteelHand | 'full' | null,
): StudioDocument | null {
  let refused = false;
  const next = steelHandsChanged(document, [at.row], (hand) => {
    const written = handWithPurlins(hand, at.places);
    if (written === null) {
      refused = true;
      return null;
    }
    const sorted = [...(written.purlins ?? [])].sort((p, q) => p.at - q.at);
    const changed = change(sorted, written);
    // Past the ids a row holds: refused, so the person hears the design is full.
    if (changed === 'full') refused = true;
    return changed === 'full' ? null : changed;
  });
  return refused ? null : next;
}

/** A purlin pulled up or down the panels, to `toM` from the low edge. */
export const steelPurlinMoved = (
  document: StudioDocument,
  at: PurlinsAt,
  index: number,
  toM: number,
) =>
  purlinsChanged(document, at, (purlins, hand) => {
    const one = purlins[index];
    if (one === undefined || one.at === toMm(toM)) return null;
    return {
      ...hand,
      purlins: purlins.map((each) => (each === one ? { ...each, at: toMm(toM) } : each)),
    };
  });

/** *Add one*: a purlin halfway to the next one up, or as far past the top one as the one below it. */
export const steelPurlinAdded = (document: StudioDocument, at: PurlinsAt, index: number) =>
  purlinsChanged(document, at, (purlins, hand) => {
    const one = purlins[index];
    if (one === undefined) return null;
    const id = idsFrom(hand)();
    if (id === null) return 'full';
    const up = purlins[index + 1];
    const down = purlins[index - 1];
    const place = up !== undefined ? (one.at + up.at) / 2 : one.at + (one.at - (down?.at ?? 0)) / 2;
    return { ...hand, last: id, purlins: [...purlins, { id, at: toMm(place) }] };
  });

/** A purlin taken out; the bar's joins go with it. The maker names a tier left with one. */
export const steelPurlinDropped = (document: StudioDocument, at: PurlinsAt, index: number) =>
  purlinsChanged(document, at, (purlins, hand) => {
    const one = purlins[index];
    if (one === undefined || purlins.length < 2) return null;
    const joins = hand.joins?.filter((join) => join.purlin !== one.id);
    const { joins: _old, ...rest } = hand;
    return {
      ...rest,
      purlins: purlins.filter((each) => each !== one),
      ...(joins !== undefined && joins.length > 0 && { joins }),
    };
  });

/**
 * Where one long bar joins: the purlin's joins as they stand, one moved or taken out; the
 * purlins are written down first, since a join names its purlin.
 */
export const steelJoinsSet = (
  document: StudioDocument,
  at: PurlinsAt,
  purlin: number,
  joins: readonly number[],
) =>
  purlinsChanged(document, at, (purlins, hand) => {
    const one = purlins[purlin];
    if (one === undefined) return null;
    const others = (hand.joins ?? []).filter((join) => join.purlin !== one.id);
    const own = [...new Set(joins.map(toMm))].map((x) => ({ purlin: one.id, at: x }));
    return { ...hand, joins: [...others, ...own] };
  });

/** A hand's beam, by its two lines and the leg end it carries. */
export type BeamOf = Pick<NonNullable<SteelHand['beams']>[number], 'from' | 'to' | 'end'>;

const sameBeam = (a: BeamOf, b: BeamOf) => a.from === b.from && a.to === b.to && a.end === b.end;

/** The design with a row's beam changed: `null` takes it away; the same document where it is gone. */
function beamChanged(
  document: StudioDocument,
  row: string,
  beam: BeamOf,
  change: (one: NonNullable<SteelHand['beams']>[number], hand: SteelHand) => SteelHand['beams'],
) {
  return steelHandsChanged(document, [row], (hand) => {
    const one = hand.beams?.find((each) => sameBeam(each, beam));
    if (one === undefined) return null;
    const beams = change(one, hand) ?? [];
    const { beams: _old, ...rest } = hand;
    return beams.length === 0 ? rest : { ...rest, beams };
  });
}

/** *Delete* on a beam: the leg it stood for comes back, and the thing under it is marked again. */
export const steelBeamDropped = (document: StudioDocument, row: string, beam: BeamOf) =>
  beamChanged(document, row, beam, (one, hand) => hand.beams?.filter((each) => each !== one));

/** *Shape* on a beam: its section, a person's. */
export const steelBeamSized = (
  document: StudioDocument,
  row: string,
  beam: BeamOf,
  size: SteelSize,
) =>
  beamChanged(document, row, beam, (one, hand) =>
    hand.beams?.map((each) => (each === one ? { ...each, size } : each)),
  );

/** *Shape* on a beam, *This row*: every beam of the row takes the section, a person's. */
export const steelBeamsSized = (document: StudioDocument, row: string, size: SteelSize) =>
  steelHandsChanged(document, [row], (hand) =>
    hand.beams === undefined || hand.beams.length === 0
      ? null
      : { ...hand, beams: hand.beams.map((each) => ({ ...each, size })) },
  );

/** *Move* on a beam: one line along the row each way, as long as both its lines are there. */
export const steelBeamMoved = (document: StudioDocument, row: string, beam: BeamOf, by: 1 | -1) =>
  beamChanged(document, row, beam, (one, hand) => {
    const ids = hand.lines?.map((line) => line.id) ?? [];
    const [from, to] = [ids.indexOf(one.from) + by, ids.indexOf(one.to) + by];
    const [a, b] = [ids[from], ids[to]];
    if (a === undefined || b === undefined || ids.indexOf(one.from) < 0) return hand.beams;
    return hand.beams?.map((each) => (each === one ? { ...each, from: a, to: b } : each));
  });
