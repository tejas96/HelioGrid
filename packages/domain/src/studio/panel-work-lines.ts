import { savedPoint } from './ground';
import { alongOf, backOf, type FillFrame } from './panel-fill-ground';
import { panelSizeOf, rowLayOf } from './panel-rows';
import type { PanelKind, PanelRow } from './panels';

/** Rows of one roof one behind the other (`T-M05-004`): how far each stands from the next, and moved to a gap. */

export interface RowInLine {
  readonly row: PanelRow;
  /** Its ends along the rows, and its front and back edges. */
  readonly from: number;
  readonly to: number;
  readonly front: number;
  readonly deepM: number;
}

const HALF_TURN = 180;
/** Rows within this of one line run side by side. */
const SAME_LINE_DEG = 2;
/** Rows that pass each other by less than this do not stand one behind the other, in metres. */
const PASS_M = 0.1;
/** A move shorter than this is none, in metres. */
export const MOVED_M = 0.005;
export const sameLine = (a: number, b: number): boolean => {
  const apart = Math.abs(a - b) % HALF_TURN;
  return Math.min(apart, HALF_TURN - apart) <= SAME_LINE_DEG;
};

/**
 * How far each row moves back where the `stays`-th one stays: those behind it back, those before it on,
 * until each stands at least `gapM` from the one before it — or exactly that.
 */
export function movesFrom(
  rows: readonly RowInLine[],
  stays: number,
  gapM: number,
  exact: boolean,
): readonly number[] {
  const at = rows.map(({ front }) => front);
  const passes = (a: RowInLine, b: RowInLine) =>
    Math.min(a.to, b.to) - Math.max(a.from, b.from) > PASS_M;
  const reach = (i: number, others: readonly number[], placeOf: (j: number) => number) => {
    const row = rows[i] as RowInLine;
    return others.filter((j) => passes(row, rows[j] as RowInLine)).map(placeOf);
  };
  for (let i = stays + 1; i < rows.length; i++) {
    const before = Array.from({ length: i }, (_, j) => j);
    const places = reach(i, before, (j) => (at[j] as number) + (rows[j] as RowInLine).deepM + gapM);
    if (places.length === 0) continue;
    at[i] = Math.max(...places, ...(exact ? [] : [at[i] as number]));
  }
  for (let i = stays - 1; i >= 0; i--) {
    const behind = Array.from({ length: rows.length - i - 1 }, (_, j) => i + 1 + j);
    const { deepM } = rows[i] as RowInLine;
    const places = reach(i, behind, (j) => (at[j] as number) - deepM - gapM);
    if (places.length === 0) continue;
    at[i] = Math.min(...places, ...(exact ? [] : [at[i] as number]));
  }
  return at.map((front, i) => front - (rows[i] as RowInLine).front);
}

/** The rows on their own axes, the front one first; one whose panel has no size is left out. */
export const rowsInLine = (
  rows: readonly PanelRow[],
  kinds: readonly PanelKind[],
  frame: FillFrame,
): readonly RowInLine[] =>
  rows
    .flatMap((row): RowInLine[] => {
      const spec = kinds.find((kind) => kind.id === row.kind)?.spec;
      const size = spec === undefined ? null : panelSizeOf(spec, row.way);
      if (size === null) return [];
      const { wideM, deepM } = rowLayOf(row, size);
      const [u, v] = [alongOf(frame, row.at), backOf(frame, row.at)];
      return [{ row, from: u - wideM / 2, to: u + wideM / 2, front: v - deepM / 2, deepM }];
    })
    .sort((a, b) => a.front - b.front);

/** The rows each moved back by its own step: a person's, where it moved. */
export const rowsShifted = (
  rows: readonly RowInLine[],
  by: readonly number[],
  { back }: FillFrame,
): readonly PanelRow[] =>
  rows.map(({ row }, i) => {
    const step = by[i] as number;
    if (Math.abs(step) <= MOVED_M) return row;
    const at = { east: row.at.east + back.east * step, north: row.at.north + back.north * step };
    return { ...row, at: savedPoint(at), setBy: 'person' };
  });
