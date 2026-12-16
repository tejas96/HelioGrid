import type { StudioDocument } from './document';
import type { PanelRow } from './panels';
import { panelsOf } from './panels-edit';
import {
  type BraceWay,
  type LegEnd,
  laidOf,
  STEEL_END_M,
  STEEL_SPAN_M,
  type SteelFrame,
  type SteelHand,
  type SteelRow,
} from './steel';
import { handWithLines } from './steel-answers';
import { handEmpty, steelRowNumberSet, withHand } from './steel-edit';
import type { SteelRowNumber } from './steel-foot';

/**
 * A row's steel changed by hand (`T-M05-005`, §5, `M09`, `M10`, `M14`, `E11`, `E12`): its spacing and
 * ends, its braces and its wind shield, for one row, for rows picked, or for every row.
 * Every row's change is its own `hand`; *All rows* changes the frame, so an untouched row stays
 * untouched and a row with a change of its own keeps it. Each act is a whole new document, one Undo
 * step through the step's one commit; the same document where nothing changes.
 */

/** Where a change of a row goes: these rows' own hands (by panel row id), or every frame. */
export type RowsTo = readonly string[] | 'all';

/** A part on a leg line, as the maker made the row: its leg lines (metres), which one, its end. */
export interface LineAt {
  readonly row: string;
  /** The maker's leg lines of the row, metres along it: written down as they stand on a first change. */
  readonly lines: readonly number[];
  readonly line: number;
  readonly end: LegEnd | null;
  readonly mid: number;
}

const MM = 1_000;
const byPerson = (metres: number) => ({ metres, setBy: 'person' as const });
const inside = (range: { min: number; max: number }, value: number) =>
  Math.round(Math.min(range.max, Math.max(range.min, value)) * MM) / MM;

/** The row as it stands: what a new hand keeps of it. */
const wasOf = (row: PanelRow): SteelHand['was'] => ({
  across: row.across,
  way: row.way,
  up: row.up,
});

/**
 * The design with each named row's hand as `change` makes it, from the hand it has (or a new one on the
 * row as it stands); `null` leaves a row as it is, and a hand left with nothing of its own goes.
 */
export function steelHandsChanged(
  document: StudioDocument,
  rows: readonly string[],
  change: (hand: SteelHand, row: PanelRow) => SteelHand | null,
): StudioDocument {
  const steel = document.steel;
  if (steel === undefined) return document;
  const panels = new Map(panelsOf(document).rows.map((row) => [row.id, row]));
  const wanted = new Set(rows);
  let changed = false;
  const next = steel.rows.map((own) => {
    const row = panels.get(own.row);
    if (!wanted.has(own.row) || row === undefined) return own;
    const made = change(own.hand ?? { was: wasOf(row) }, row);
    if (made === null || made === own.hand) return own;
    changed = true;
    return withHand(own, handEmpty(made) ? undefined : made);
  });
  return changed ? { ...document, steel: { ...steel, rows: next } } : document;
}

/** The design with every frame as `change` makes it; the same document where none changes. */
export function steelFramesChanged(
  document: StudioDocument,
  change: (frame: SteelFrame) => SteelFrame,
): StudioDocument {
  const steel = document.steel;
  if (steel === undefined) return document;
  const frames = steel.frames.map(change);
  return frames.every((frame, i) => frame === steel.frames[i])
    ? document
    : { ...document, steel: { ...steel, frames } };
}

/** The rows of a design's steel, each with its panel sum taken again: a row whose hold the step wrote. */
export function steelLaidAgain(document: StudioDocument, rows: readonly string[]): StudioDocument {
  const steel = document.steel;
  if (steel === undefined) return document;
  const panels = panelsOf(document);
  const byId = new Map(panels.rows.map((row) => [row.id, row]));
  const kinds = new Map(panels.kinds.map((kind) => [kind.id, kind.spec]));
  const wanted = new Set(rows);
  const next = steel.rows.map((own): SteelRow => {
    const row = byId.get(own.row);
    if (!wanted.has(own.row) || row === undefined) return own;
    const laid = laidOf(row, kinds.get(row.kind));
    return laid === own.laid ? own : { ...own, laid };
  });
  return { ...document, steel: { ...steel, rows: next } };
}

/** Each row's frame, by the panel row's id. */
export function frameOfRow(document: StudioDocument): (row: string) => SteelFrame | undefined {
  const frames = new Map((document.steel?.frames ?? []).map((frame) => [frame.id, frame]));
  const frameOf = new Map((document.steel?.rows ?? []).map((own) => [own.row, own.frame]));
  return (row) => {
    const id = frameOf.get(row);
    return id === undefined ? undefined : frames.get(id);
  };
}

/**
 * A row's spacing or its ends (`M09`, `E12`): for these rows, their own hand (`steelRowNumberSet`);
 * for all, every frame's — back to `start` of a frame where `null`, and a frame's typed ends taken
 * back to its share. A row with its legs written down keeps them: *Space them again* first.
 */
export function steelNumberSet(
  document: StudioDocument,
  to: RowsTo,
  number: SteelRowNumber,
  metres: number | null,
  start: (frame: SteelFrame) => number,
): StudioDocument {
  if (to !== 'all')
    return to.reduce((now, row) => steelRowNumberSet(now, row, number, metres), document);
  return steelFramesChanged(document, (frame) =>
    number === 'span' ? frameSpanSet(frame, metres, start(frame)) : frameEndSet(frame, metres),
  );
}

/** A frame's spacing set by a person, or back to its start (`null`). */
function frameSpanSet(frame: SteelFrame, metres: number | null, start: number): SteelFrame {
  const spanM =
    metres === null
      ? { metres: start, setBy: 'system' as const }
      : byPerson(inside(STEEL_SPAN_M, metres));
  const same = frame.spanM.metres === spanM.metres && frame.spanM.setBy === spanM.setBy;
  return same ? frame : { ...frame, spanM };
}

/** A frame's ends typed by a person, or back to its share (`null`). */
function frameEndSet(frame: SteelFrame, metres: number | null): SteelFrame {
  if (metres === null) {
    if (frame.endM === undefined) return frame;
    const { endM: _gone, ...rest } = frame;
    return rest;
  }
  const endM = byPerson(inside(STEEL_END_M, metres));
  return frame.endM?.metres === endM.metres ? frame : { ...frame, endM };
}

/**
 * *Space them again* (§5, §14 row 72): the rows' written leg lines go, so the maker spaces them by the
 * spacing; what named a gone line is left to `steelTidied`.
 */
export const steelSpacedAgain = (document: StudioDocument, rows: readonly string[]) =>
  steelHandsChanged(document, rows, (hand) => {
    if (hand.lines === undefined) return null;
    const { lines: _gone, ...rest } = hand;
    return rest;
  });

/** Of the rows, those whose leg lines are written down: a new spacing asks them first. */
export const rowsWithLines = (document: StudioDocument, rows: RowsTo): readonly string[] =>
  (document.steel?.rows ?? []).flatMap((own) =>
    own.hand?.lines !== undefined && (rows === 'all' || rows.includes(own.row)) ? [own.row] : [],
  );

/** Braces of these rows (`M09`, `M14`): none, in every bay, or back to the rule (`null`). */
export const steelBracesSet = (
  document: StudioDocument,
  rows: readonly string[],
  braces: 'none' | 'every' | null,
) =>
  steelHandsChanged(document, rows, (hand) => {
    if (hand.braces === braces || (braces === null && hand.braces === undefined)) return null;
    const { braces: _old, ...rest } = hand;
    return braces === null ? rest : { ...rest, braces };
  });

/**
 * One brace on or off (`M14`): along the bay that starts at a line, or front to back on it. The row's
 * lines are written down first; a row with no brace or every brace names each line's then.
 */
export function steelBraceSet(
  document: StudioDocument,
  at: LineAt,
  way: BraceWay,
  on: boolean,
): StudioDocument | null {
  let refused = false;
  const next = steelHandsChanged(document, [at.row], (hand) => {
    const written = handWithLines(hand, hand.was, at.lines);
    const ids = written?.lines?.map((line) => line.id) ?? [];
    const id = ids[at.line];
    if (written === null || id === undefined) {
      refused = true;
      return null;
    }
    const all = written.braces;
    const listed =
      all === 'none' || all === 'every'
        ? ids.flatMap((line) =>
            (['along', 'across'] as const).map((each) => ({
              at: line,
              way: each,
              on: all === 'every',
            })),
          )
        : (all ?? []);
    const others = listed.filter((brace) => brace.at !== id || brace.way !== way);
    return { ...written, braces: [...others, { at: id, way, on }] };
  });
  return refused ? null : next;
}

/** The wind shield (`M09`, MNRE 3.7): every frame's, or these rows' own word. */
export function steelShieldSet(document: StudioDocument, to: RowsTo, on: boolean): StudioDocument {
  if (to === 'all')
    return steelFramesChanged(document, (frame) =>
      frame.shield === on ? frame : { ...frame, shield: on },
    );
  const frameOf = frameOfRow(document);
  return steelHandsChanged(document, to, (hand, row) => {
    const frame = frameOf(row.id);
    const { shield: _old, ...rest } = hand;
    return frame?.shield === on
      ? hand.shield === undefined
        ? null
        : rest
      : { ...rest, shield: on };
  });
}

/**
 * *All automatic* (`E11`, §14 row 73): every row's hand goes, so the maker works out each row again;
 * the frames, floors and walkways stay. The design asks first how many rows it takes back.
 */
export function steelHandsTakenBack(document: StudioDocument): StudioDocument {
  const steel = document.steel;
  if (steel === undefined || steel.rows.every((own) => own.hand === undefined)) return document;
  return {
    ...document,
    steel: { ...steel, rows: steel.rows.map((own) => withHand(own, undefined)) },
  };
}
