import type { StudioDocument } from './document';
import type { PanelRow } from './panels';
import { panelsOf } from './panels-edit';
import {
  laidOf,
  STEEL_LAID_LENGTH,
  STEEL_ROWS_MAX,
  type SteelFrameId,
  type SteelRow,
  type StudioSteel,
} from './steel';

/**
 * What changed under the steel while the Structure step was away (`T-M05-005`). Each row
 * keeps `laid`, a short sum of its panels and where they stand: a row whose panels give another sum
 * changed, or was moved, while a person worked in another step or on another phone. The step names
 * every such row once, in one note; *Show* or × writes the new sums in one save, so the note never
 * comes again, on any device. The amber dot in the step list counts the same rows.
 */

/**
 * The sum of a row given steel by a change made outside the Structure step: no row's panels give it, so
 * the step names that row once as new, then writes its true sum.
 */
export const STEEL_LAID_NEW = '0'.repeat(STEEL_LAID_LENGTH);

/** What the step names when it opens: each list by panel row id, in the design's order. */
export interface SteelAway {
  /**
   * Rows nobody changed by hand whose steel the maker worked out again, and rows new since the yes:
   * their steel is new.
   */
  readonly fresh: readonly string[];
  /**
   * Rows a hand changed whose panels moved or changed with nothing asked — no line the hand placed was
   * lost, else the change asked first: what the hand made stands, and its legs are worth a look.
   */
  readonly kept: readonly string[];
  /** Rows a hand changed whose panels are gone, by the panel row they stood under. */
  readonly gone: readonly string[];
}

export const NO_STEEL_AWAY: SteelAway = { fresh: [], kept: [], gone: [] };

/** What the note names, by each row's number among the design's rows, from 1; rows gone are counted. */
export interface SteelAwayNumbers {
  readonly fresh: readonly number[];
  readonly kept: readonly number[];
  readonly gone: number;
}

/** The rows the note names by their numbers, as a person knows them. */
export function steelAwayNumbered(document: StudioDocument, away: SteelAway): SteelAwayNumbers {
  const order = new Map(panelsOf(document).rows.map((row, at) => [row.id, at + 1]));
  const numbers = (ids: readonly string[]) => ids.map((id) => order.get(id) ?? 0);
  return { fresh: numbers(away.fresh), kept: numbers(away.kept), gone: away.gone.length };
}

/** How many rows the note names: the amber dot's number. */
export const steelAwayCount = ({ fresh, kept, gone }: SteelAway): number =>
  fresh.length + kept.length + gone.length;

/** The key rows share a frame by on one roof: the roof and how the row is held. */
const placeKey = (row: Pick<PanelRow, 'on' | 'hold'>) => `${row.on}|${row.hold}`;

/**
 * The frame a row with no steel takes on each roof and hold: the one most rows there stand on. A roof
 * or a hold with no steel on it gives none: its rows are left as they are (an asbestos roof, a hold no
 * maker of this build makes).
 */
function framesByPlace(steel: StudioSteel, rows: readonly PanelRow[]) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const counts = new Map<string, Map<SteelFrameId, number>>();
  for (const own of steel.rows) {
    const row = byId.get(own.row);
    if (row === undefined) continue;
    const key = placeKey(row);
    const frames = counts.get(key) ?? new Map<SteelFrameId, number>();
    frames.set(own.frame, (frames.get(own.frame) ?? 0) + 1);
    counts.set(key, frames);
  }
  const most = new Map<string, SteelFrameId>();
  for (const [key, frames] of counts) {
    const [first] = [...frames.entries()].sort((a, b) => b[1] - a[1]);
    if (first !== undefined) most.set(key, first[0]);
  }
  return (row: PanelRow): SteelFrameId | null => most.get(placeKey(row)) ?? null;
}

/** The design's steel; `null` while it has no rows (none chosen, or only answers kept). */
const steelOf = (document: StudioDocument): StudioSteel | null =>
  document.steel === undefined || document.steel.rows.length === 0 ? null : document.steel;

/** What changed while the step was away; nothing for a design with no steel chosen yet. */
export function steelAwayOf(document: StudioDocument): SteelAway {
  const steel = steelOf(document);
  if (steel === null) return NO_STEEL_AWAY;
  const { rows, kinds } = panelsOf(document);
  const specOf = new Map(kinds.map((kind) => [kind.id, kind.spec]));
  const own = new Map(steel.rows.map((row) => [row.row, row]));
  const frameFor = framesByPlace(steel, rows);
  const fresh: string[] = [];
  const kept: string[] = [];
  for (const row of rows) {
    const mine = own.get(row.id);
    if (mine === undefined) {
      if (frameFor(row) !== null) fresh.push(row.id);
      continue;
    }
    if (mine.laid === laidOf(row, specOf.get(row.kind))) continue;
    if (mine.hand !== undefined && mine.laid !== STEEL_LAID_NEW) kept.push(row.id);
    else fresh.push(row.id);
  }
  const standing = new Set(rows.map((row) => row.id));
  const gone = steel.rows
    .filter((row) => row.hand !== undefined && !standing.has(row.row))
    .map((row) => row.row);
  return fresh.length + kept.length + gone.length === 0 ? NO_STEEL_AWAY : { fresh, kept, gone };
}

/** New steel rows for panel rows `wanted` keeps that have none: each on its roof and hold's frame. */
function rowsFramed(
  steel: StudioSteel,
  rows: readonly PanelRow[],
  wanted: (row: PanelRow) => boolean,
  laid: (row: PanelRow) => string,
): SteelRow[] {
  const has = new Set(steel.rows.map((row) => row.row));
  const frameFor = framesByPlace(steel, rows);
  const room = Math.max(0, STEEL_ROWS_MAX - steel.rows.length);
  return rows
    .flatMap((row): SteelRow[] => {
      const frame = has.has(row.id) || !wanted(row) ? null : frameFor(row);
      return frame === null ? [] : [{ row: row.id, frame, laid: laid(row) }];
    })
    .slice(0, room);
}

/**
 * The design with what the note named written as seen, in one change: each row's true sum, the steel of
 * gone rows a hand changed dropped, and a row new since the yes on its roof's frame. The same design
 * where there is nothing to write.
 */
export function steelAwaySeen(document: StudioDocument): StudioDocument {
  const steel = steelOf(document);
  if (steel === null) return document;
  const { rows, kinds } = panelsOf(document);
  const specOf = new Map(kinds.map((kind) => [kind.id, kind.spec]));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const sumOf = (row: PanelRow) => laidOf(row, specOf.get(row.kind));
  let changed = false;
  const kept = steel.rows.flatMap((own): SteelRow[] => {
    const row = byId.get(own.row);
    if (row === undefined) {
      changed ||= own.hand !== undefined;
      return own.hand === undefined ? [own] : [];
    }
    const laid = sumOf(row);
    if (own.laid === laid) return [own];
    changed = true;
    return [{ ...own, laid }];
  });
  const added = rowsFramed({ ...steel, rows: kept }, rows, () => true, sumOf);
  if (!changed && added.length === 0) return document;
  return { ...document, steel: { ...steel, rows: [...kept, ...added] } };
}

/**
 * The design after a change with each panel row it added given steel at once, on the frame its roof's
 * rows stand on (a new row after the yes): a sum no panels give, so the Structure step names it
 * once. Rows that were there before the change are left to the step's note. The same design with
 * nothing to add, or no steel chosen.
 */
export function steelFramedNew(before: StudioDocument, after: StudioDocument): StudioDocument {
  const steel = steelOf(after);
  if (steel === null || before.panels === after.panels) return after;
  const was = new Set(panelsOf(before).rows.map((row) => row.id));
  const added = rowsFramed(
    steel,
    panelsOf(after).rows,
    (row) => !was.has(row.id),
    () => STEEL_LAID_NEW,
  );
  return added.length === 0
    ? after
    : { ...after, steel: { ...steel, rows: [...steel.rows, ...added] } };
}
