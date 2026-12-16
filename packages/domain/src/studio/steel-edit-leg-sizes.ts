import type { StudioDocument } from './document';
import { panelsOf } from './panels-edit';
import {
  laidOf,
  STEEL_KG_M,
  STEEL_LIP_MM,
  STEEL_SIDE_MM,
  STEEL_THICK_MM,
  type SteelOnLine,
  type SteelRow,
  type SteelSize,
  type StudioSteel,
} from './steel';
import {
  type LegAt,
  lineIn,
  linesChanged,
  rowHandChanged,
  type SteelRowLines,
} from './steel-edit-lines';

/**
 * Another section for a row's legs (`T-M05-005`, `M08`, §5): one leg, its row, or every row on its
 * frame — the frame changes then, never each row's hand, so a row nobody changed stays so; a size a
 * person typed; and a row whose panels the step changed itself put in step again (`M19`).
 */

/** The leg shapes a person picks from, in the one order every screen shows them (`M08`). */
export const LEG_SHAPES = ['c', 'strut', 'square', 'box', 'pipe', 'angle', 'u', 'z'] as const;
export type LegShape = (typeof LEG_SHAPES)[number];

/** One leg's own section (*This leg*, `M08`): it names its line and end, so the lines are written. */
export function steelLegSizedHere(
  document: StudioDocument,
  laid: SteelRowLines,
  leg: LegAt,
  size: SteelSize,
): StudioDocument {
  return linesChanged(document, laid, (hand) => {
    const line = lineIn(hand, laid, leg.line);
    if (line === undefined) return null;
    const place = {
      line: line.id,
      end: leg.end,
      ...(leg.end === 'middle' && { mid: leg.mid }),
    };
    const same = (one: SteelOnLine & { readonly part: string }) =>
      one.part === 'leg' &&
      one.line === place.line &&
      one.end === place.end &&
      (leg.end !== 'middle' || one.mid === leg.mid);
    const sizes = [
      ...(hand.sizes ?? []).filter((one) => !same(one)),
      { ...place, part: 'leg' as const, size },
    ];
    return { ...hand, sizes };
  });
}

/** Every leg of one row (*This row*): one section for the row, so a leg's own gives way to it. */
export function steelLegSizedRow(
  document: StudioDocument,
  row: string,
  size: SteelSize,
): StudioDocument {
  return rowHandChanged(document, row, (hand, was) => {
    const others = (hand?.sizes ?? []).filter((one) => one.part !== 'leg');
    return { ...hand, was, sizes: [...others, { part: 'leg', size }] };
  });
}

/** Whether a row's hand gave its legs a section of their own. */
const ownLegs = (row: SteelRow): boolean =>
  row.hand?.sizes?.some((one) => one.part === 'leg') === true;

/** The rows on a row's frame, and how many of them keep legs of their own (*1 keeps yours*). */
export function legRowsOf(steel: StudioSteel | undefined, row: string) {
  const frame = steel?.rows.find((one) => one.row === row)?.frame;
  const on = steel?.rows.filter((one) => one.frame === frame) ?? [];
  return { rows: on.length, keep: on.filter(ownLegs).length };
}

/**
 * The legs of every row on a row's frame (*All 11 rows*): the frame changes, never each row's hand, so
 * a row nobody changed stays so, and one with legs of its own keeps them.
 */
export function steelLegSizedAll(
  document: StudioDocument,
  row: string,
  size: SteelSize,
): StudioDocument {
  const steel = document.steel;
  const frame = steel?.rows.find((one) => one.row === row)?.frame;
  if (steel === undefined || frame === undefined) return document;
  const frames = steel.frames.map((one) =>
    one.id === frame ? { ...one, parts: { ...one.parts, leg: size } } : one,
  );
  return { ...document, steel: { ...steel, frames } };
}

/** A section a person typed (*Your own size*): four numbers and its weight a metre; `null` outside a reader's ranges. */
export function ownLegSizeOf(
  typed: {
    readonly shape: LegShape;
    readonly h: number;
    readonly b: number;
    readonly t: number;
    readonly lip: number | null;
    readonly kgM: number;
  },
  like: Pick<SteelSize, 'mat' | 'grade'>,
): SteelSize | null {
  const inside = (value: number, range: { readonly min: number; readonly max: number }) =>
    Number.isFinite(value) && value >= range.min && value <= range.max;
  const { shape, h, b, t, lip, kgM } = typed;
  if (!inside(h, STEEL_SIDE_MM) || !inside(b, STEEL_SIDE_MM) || !inside(t, STEEL_THICK_MM))
    return null;
  if (!inside(kgM, STEEL_KG_M) || (lip !== null && !inside(lip, STEEL_LIP_MM))) return null;
  return {
    shape,
    h,
    b,
    t,
    ...(lip === null ? {} : { lip }),
    kgM,
    mat: like.mat,
    grade: like.grade,
    setBy: 'person',
  };
}

/**
 * Each steel row of these panel rows in step with its panels again (`laid`), after the Structure step
 * changed the panels itself — their height (`M19`) — in the same change, so none reads as changed while
 * the steel was away.
 */
export function steelRelaid(document: StudioDocument, rows: ReadonlySet<string>): StudioDocument {
  const steel = document.steel;
  if (steel === undefined || rows.size === 0) return document;
  const panels = panelsOf(document);
  const byId = new Map(panels.rows.map((row) => [row.id, row]));
  const specOf = new Map(panels.kinds.map((kind) => [kind.id, kind.spec]));
  const next = steel.rows.map((own) => {
    const row = byId.get(own.row);
    if (row === undefined || !rows.has(own.row)) return own;
    const laid = laidOf(row, specOf.get(row.kind));
    return laid === own.laid ? own : { ...own, laid };
  });
  return { ...document, steel: { ...steel, rows: next } };
}
