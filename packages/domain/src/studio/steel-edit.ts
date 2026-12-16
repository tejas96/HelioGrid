import type { StudioDocument } from './document';
import {
  STEEL_END_M,
  STEEL_FRAMES_MAX,
  STEEL_ROWS_MAX,
  STEEL_SPAN_M,
  type SteelHand,
  type SteelRange,
  type SteelRow,
  type StudioSteel,
} from './steel';
import type { SteelRowNumber } from './steel-foot';

/**
 * The Structure step's acts on the design (`T-M05-005`): each a whole new document, one Undo step
 * through the studio's one commit. × on the first card is no act: nothing is saved.
 */

/** The steel a yes chose (`steelOfferedOf`), for every row it covers. */
export const steelUsed = (document: StudioDocument, steel: StudioSteel): StudioDocument => ({
  ...document,
  steel,
});

/** No steel: the key goes, and the design reads as one that never had any. */
export function steelRemoved(document: StudioDocument): StudioDocument {
  if (document.steel === undefined) return document;
  const { steel: _gone, ...rest } = document;
  return rest;
}

/** How many rows of the design have steel. */
export const steelRowCount = (document: StudioDocument | null): number =>
  document?.steel?.rows.length ?? 0;

/** The counts no one change sees: past either a reader refuses the save, so the change is refused first. */
export function steelReadable({ steel }: StudioDocument): boolean {
  if (steel === undefined) return true;
  return steel.rows.length <= STEEL_ROWS_MAX && steel.frames.length <= STEEL_FRAMES_MAX;
}

/** What a row's number lets a person type: what a reader takes. */
export const STEEL_ROW_NUMBER_RANGE: Readonly<Record<SteelRowNumber, SteelRange>> = {
  span: STEEL_SPAN_M,
  end: STEEL_END_M,
};
const MM = 1_000;

/** A hand that names nothing of its own but the row it was made on: the row reads as one nobody changed. */
export const handEmpty = (hand: SteelHand): boolean =>
  Object.keys(hand).every((key) => key === 'was');

/** The row with another hand; `undefined`: none, the row reads as one nobody changed. */
export const withHand = (row: SteelRow, hand: SteelHand | undefined): SteelRow => {
  const { hand: _old, ...rest } = row;
  return hand === undefined ? rest : { ...rest, hand };
};

/** A row's number as its hand holds it: `spanM` or `endM`. */
export function rowNumberOf(hand: SteelHand | undefined, number: SteelRowNumber) {
  return number === 'span' ? hand?.spanM : hand?.endM;
}

/** The hand once a row's number goes back to its frame: `null` where it named none; `undefined`, no hand left. */
function handCleared(
  hand: SteelHand | undefined,
  number: SteelRowNumber,
): SteelHand | undefined | null {
  if (hand === undefined || rowNumberOf(hand, number) === undefined) return null;
  const { spanM, endM, ...rest } = hand;
  const kept =
    number === 'span' ? { ...rest, ...(endM && { endM }) } : { ...rest, ...(spanM && { spanM }) };
  return handEmpty(kept) ? undefined : kept;
}

/** The hand with a row's number set by a person, to the mm inside its range; `null` where nothing changes. */
function handSet(
  document: StudioDocument,
  own: SteelRow,
  number: SteelRowNumber,
  metres: number,
): SteelHand | null {
  const { hand } = own;
  const panels = document.panels?.rows.find((one) => one.id === own.row);
  const was = hand?.was ?? (panels && { across: panels.across, way: panels.way, up: panels.up });
  if (was === undefined) return null;
  const range = STEEL_ROW_NUMBER_RANGE[number];
  const kept = Math.round(Math.min(range.max, Math.max(range.min, metres)) * MM) / MM;
  const set = { metres: kept, setBy: 'person' as const };
  const now = rowNumberOf(hand, number);
  if (now?.metres === set.metres && now.setBy === 'person') return null;
  return number === 'span' ? { ...hand, was, spanM: set } : { ...hand, was, endM: set };
}

/**
 * A row's own number (§9, `M24`): its legs apart at most, or how far its bars pass the last leg, set by
 * a person; `null` gives it back to its frame. A row no hand changed takes its hand here, with the row
 * as it stands; a hand left with nothing of its own goes. The same document where nothing changes.
 */
export function steelRowNumberSet(
  document: StudioDocument,
  row: string,
  number: SteelRowNumber,
  metres: number | null,
): StudioDocument {
  const steel = document.steel;
  const own = steel?.rows.find((one) => one.row === row);
  if (steel === undefined || own === undefined) return document;
  const next =
    metres === null ? handCleared(own.hand, number) : handSet(document, own, number, metres);
  if (next === null) return document;
  return {
    ...document,
    steel: { ...steel, rows: steel.rows.map((one) => (one === own ? withHand(one, next) : one)) },
  };
}
