import type { StudioDocument } from './document';
import type { PanelRow } from './panels';
import { panelsOf } from './panels-edit';
import {
  type LegEnd,
  type PartId,
  partIdOf,
  STEEL_LINES_MAX,
  type SteelHand,
  type SteelLine,
  type SteelRow,
} from './steel';

/**
 * How a hand change of a row's legs reaches the design (`T-M05-005`, §5): the first change of a leg
 * writes ALL lines of its row down, each with an id that never changes, and names the line it changes
 * by that id ever after. The acts on legs and their sections stand on this.
 */

/**
 * A table's lines as the maker laid them: the panel row that leads it, each line in metres along the
 * row from its first panel edge, and the id a hand gave each (`null` while none did).
 */
export interface SteelRowLines {
  readonly row: string;
  readonly lines: readonly number[];
  readonly ids: readonly (PartId | null)[];
}

/** A leg of a line: which end of it, and a middle one by its number from the front. */
export interface LegAt {
  readonly line: number;
  readonly end: LegEnd;
  readonly mid: number;
}

/** Two lines never stand nearer than this: their blocks would be one. */
export const LINE_GAP_LEAST_M = 0.1;
const MM = 1_000;
export const toMm = (metres: number): number => Math.round(metres * MM) / MM;
const LETTERS = 26;
const A = 'a'.charCodeAt(0);

/** The number an id was given as, from 0: the inverse of `partIdOf`. */
function partNumberOf(id: PartId): number {
  const [first, second] = [id.charCodeAt(0) - A, id.charCodeAt(1) - A];
  return id.length === 1 ? first : LETTERS + first * LETTERS + second;
}

/** The ids a row gives out next, from the one after its last. */
export function idsFrom(hand: SteelHand | undefined): () => PartId | null {
  let next = hand?.last === undefined ? 0 : partNumberOf(hand.last) + 1;
  return () => partIdOf(next++);
}

/** The row as it stands, for a hand made on it. */
const wasOf = (row: PanelRow | undefined): SteelHand['was'] | undefined =>
  row && { across: row.across, way: row.way, up: row.up };

export type Written = SteelHand & { readonly lines: readonly SteelLine[] };

/**
 * The hand with every line of the row written down: as the maker laid them, each with an id of its
 * own; one a hand wrote before stays as it is. `null` where the row gives out no more ids.
 */
function written(hand: SteelHand | undefined, was: SteelHand['was'], laid: SteelRowLines) {
  if (hand?.lines !== undefined) return hand as Written;
  if (laid.lines.length === 0 || laid.lines.length > STEEL_LINES_MAX) return null;
  const give = idsFrom(hand);
  const lines: SteelLine[] = [];
  for (const at of laid.lines) {
    const id = give();
    if (id === null) return null;
    lines.push({ id, at: toMm(at) });
  }
  const last = lines.at(-1)?.id;
  return { ...hand, was, lines, ...(last !== undefined && { last }) } satisfies Written;
}

const withHand = (row: SteelRow, hand: SteelHand): SteelRow => ({ ...row, hand });

/** The design with one steel row's hand changed; the same where the change gives `null`. */
export function rowHandChanged(
  document: StudioDocument,
  id: string,
  change: (hand: SteelHand | undefined, was: SteelHand['was']) => SteelHand | null,
): StudioDocument {
  const steel = document.steel;
  const own = steel?.rows.find((one) => one.row === id);
  const was = own?.hand?.was ?? wasOf(panelsOf(document).rows.find((one) => one.id === id));
  if (steel === undefined || own === undefined || was === undefined) return document;
  const next = change(own.hand, was);
  if (next === null) return document;
  const rows = steel.rows.map((one) => (one === own ? withHand(one, next) : one));
  return { ...document, steel: { ...steel, rows } };
}

/** The design with a table's lines changed: every line written down first. */
export function linesChanged(
  document: StudioDocument,
  laid: SteelRowLines,
  change: (hand: Written) => SteelHand | null,
): StudioDocument {
  return rowHandChanged(document, laid.row, (hand, was) => {
    const all = written(hand, was, laid);
    return all === null ? null : change(all);
  });
}

/** The line a place of the maker's lines names, in a hand that wrote them all. */
export const lineIn = (
  hand: Written,
  laid: SteelRowLines,
  index: number,
): SteelLine | undefined => {
  const id = laid.ids[index];
  return id === null || id === undefined ? hand.lines[index] : hand.lines.find((l) => l.id === id);
};

export const linesSorted = (lines: readonly SteelLine[]): SteelLine[] =>
  [...lines].sort((a, b) => a.at - b.at);
