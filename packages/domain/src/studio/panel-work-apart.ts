import { savedPoint } from './ground';
import { panelFaultsOf } from './panel-faults';
import { alongOf, backOf, fillFrame } from './panel-fill-ground';
import { type OfferWork, wayNow } from './panel-offers';
import { panelSizeOf, rowLayOf } from './panel-rows';
import type { PanelKind, PanelRow } from './panels';
import { panelsOf } from './panels-edit';

/**
 * *Move the rows apart* (`T-M05-004`, S5): rows that stand too close for a person go back to the least
 * way, each along its own tilt and no further than it must.
 */

interface Standing {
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
const MOVED_M = 0.005;
/** The row that stays is tried this many times, the middle ones first. */
const TRIES = 8;

const sameLine = (a: number, b: number): boolean => {
  const apart = Math.abs(a - b) % HALF_TURN;
  return Math.min(apart, HALF_TURN - apart) <= SAME_LINE_DEG;
};

/** How far each row moves back where the `stays`-th one stays: those behind it back, those before it on. */
function movesFrom(rows: readonly Standing[], stays: number, wayM: number): readonly number[] {
  const at = rows.map(({ front }) => front);
  const passes = (a: Standing, b: Standing) =>
    Math.min(a.to, b.to) - Math.max(a.from, b.from) > PASS_M;
  for (let i = stays + 1; i < rows.length; i++) {
    const row = rows[i] as Standing;
    for (let j = 0; j < i; j++) {
      const before = rows[j] as Standing;
      if (!passes(row, before)) continue;
      at[i] = Math.max(at[i] as number, (at[j] as number) + before.deepM + wayM);
    }
  }
  for (let i = stays - 1; i >= 0; i--) {
    const row = rows[i] as Standing;
    for (let j = i + 1; j < rows.length; j++) {
      const behind = rows[j] as Standing;
      if (!passes(row, behind)) continue;
      at[i] = Math.min(at[i] as number, (at[j] as number) - row.deepM - wayM);
    }
  }
  return at.map((front, i) => front - (rows[i] as Standing).front);
}

/** The middle ones first: the row that stays is the one the others part round. */
const staysFirst = (count: number): readonly number[] =>
  Array.from({ length: count }, (_, i) => i)
    .sort((a, b) => Math.abs(a - (count - 1) / 2) - Math.abs(b - (count - 1) / 2))
    .slice(0, TRIES);

/**
 * The rows of one roof moved apart until `opens` says a person reaches everything: none past the roof's
 * edge or over a thing, none a person locked; `null` where there is no room for it.
 */
export function rowsApart(
  work: OfferWork,
  {
    rows,
    on,
    kinds,
  }: {
    /** Every row of the design, and those of the one roof. */
    readonly rows: readonly PanelRow[];
    readonly on: readonly PanelRow[];
    readonly kinds: readonly PanelKind[];
  },
  opens: (moved: readonly PanelRow[]) => boolean,
): readonly PanelRow[] | null {
  const turnDeg = on[0]?.turnDeg;
  if (turnDeg === undefined || !on.every((row) => sameLine(row.turnDeg, turnDeg))) return null;
  const frame = fillFrame(turnDeg);
  const standing = on
    .flatMap((row): Standing[] => {
      const spec = kinds.find((kind) => kind.id === row.kind)?.spec;
      const size = spec === undefined ? null : panelSizeOf(spec, row.way);
      if (size === null) return [];
      const { wideM, deepM } = rowLayOf(row, size);
      const [u, v] = [alongOf(frame, row.at), backOf(frame, row.at)];
      return [{ row, from: u - wideM / 2, to: u + wideM / 2, front: v - deepM / 2, deepM }];
    })
    .sort((a, b) => a.front - b.front);
  const wayM = wayNow(work.input);
  const { document, facts, panel, scene } = work.input;
  const others = rows.filter((row) => !on.includes(row));
  for (const stays of staysFirst(standing.length)) {
    const by = movesFrom(standing, stays, wayM);
    if (standing.some(({ row }, i) => row.locked === true && Math.abs(by[i] ?? 0) > MOVED_M))
      continue;
    const moved = standing.map(({ row }, i): PanelRow => {
      const back = by[i] as number;
      if (Math.abs(back) <= MOVED_M) return row;
      const at = {
        east: row.at.east + frame.back.east * back,
        north: row.at.north + frame.back.north * back,
      };
      return { ...row, at: savedPoint(at), setBy: 'person' };
    });
    const next = { ...document, panels: { ...panelsOf(document), rows: [...others, ...moved] } };
    const ids = new Set(moved.map(({ id }) => id));
    const faults = panelFaultsOf({ document: next, facts, panel, scene }, ids);
    if (faults.length === 0 && opens(moved)) return moved;
  }
  return null;
}
