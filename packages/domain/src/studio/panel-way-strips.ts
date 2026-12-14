import type { RoofWay, WalkedStrip } from './panel-layout';
import { type OfferWork, wayNow } from './panel-offers';
import type { Quad } from './panel-quads';
import { filledCells, panelCorners, panelSizeOf, rowLayOf } from './panel-rows';
import { panelWayOf, walkedBeside } from './panel-way';
import type { WayGrid } from './panel-way-grid';
import { rowsApart } from './panel-work-apart';
import type { PanelKind, PanelRow } from './panels';

/**
 * The way on each flat roof as it stands (`T-M05-004`, C12, S5): the floor a person gets to from where
 * people come up, as a few rectangles to draw, and the panels nobody can reach. Nothing is taken out.
 */

/** A run of squares along one line of the floor. */
interface Run {
  readonly from: number;
  readonly c0: number;
  readonly c1: number;
}

/** The runs of walked squares on one line. */
function runsOn(
  seen: Uint8Array,
  cols: number,
  line: number,
): readonly (readonly [number, number])[] {
  const runs: [number, number][] = [];
  for (let c = 0; c < cols; c++) {
    if (seen[line * cols + c] !== 1) continue;
    const last = runs.at(-1);
    if (last !== undefined && last[1] === c - 1) last[1] = c;
    else runs.push([c, c]);
  }
  return runs;
}

/** The squares a person gets to, gathered into rectangles: along each line, then line on line. */
function stripsOf(grid: WayGrid, seen: Uint8Array): readonly WalkedStrip[] {
  const { cols, rows, stepM, west, south } = grid;
  const half = stepM / 2;
  const strips: WalkedStrip[] = [];
  let open = new Map<string, Run>();
  for (let line = 0; line <= rows; line++) {
    const next = new Map<string, Run>();
    for (const [c0, c1] of line < rows ? runsOn(seen, cols, line) : []) {
      const key = `${c0}:${c1}`;
      next.set(key, open.get(key) ?? { from: line, c0, c1 });
    }
    for (const [key, run] of open) {
      if (next.has(key)) continue;
      strips.push({
        west: west + run.c0 * stepM - half,
        east: west + run.c1 * stepM + half,
        south: south + run.from * stepM - half,
        north: south + (line - 1) * stepM + half,
      });
    }
    open = next;
  }
  return strips;
}

/** The panels of some rows a person walks beside, each from above. */
function cellsWalked(
  rows: readonly PanelRow[],
  kinds: readonly PanelKind[],
): readonly { readonly row: string; readonly cell: number; readonly quad: Quad }[] {
  return rows.flatMap((row) => {
    const spec = kinds.find((kind) => kind.id === row.kind)?.spec;
    const size = spec === undefined ? null : panelSizeOf(spec, row.way);
    if (size === null) return [];
    const lay = rowLayOf(row, size);
    return filledCells(row).map((cell) => ({
      row: row.id,
      cell,
      quad: panelCorners(row, lay, cell),
    }));
  });
}

/** The way is opened by taking out this many times at most, as a new layout's is. */
const TRIES = 20;

/** The way on every flat roof that has rows a person walks beside. */
export function panelWaysOf(
  work: OfferWork,
  rows: readonly PanelRow[],
  kinds: readonly PanelKind[],
): readonly RoofWay[] {
  const { panel } = work.input;
  const wayM = wayNow(work.input);
  return work.roofs.flatMap((rooms): RoofWay[] => {
    if (rooms.rooms.every((room) => room.side !== null)) return [];
    const on = rows.filter(
      (row) => row.on === rooms.on && walkedBeside(row.hold, row.low.metres, panel),
    );
    const cells = cellsWalked(on, kinds);
    const locked = new Set(on.filter((row) => row.locked === true).map(({ id }) => id));
    const wayWith = (panels: typeof cells, tries: number) =>
      panelWayOf(
        {
          ...{ ...work.input, roof: rooms.roof, wayM },
          panels: panels.map(({ quad }) => quad),
          stays: new Set(panels.flatMap(({ row }, i) => (locked.has(row) ? [i] : []))),
        },
        tries,
      );
    const way = wayWith(cells, 0);
    const shutNow = way.shut.length + way.shutThings.length;
    const opens = (moved: readonly PanelRow[]) => {
      const then = wayWith(cellsWalked(moved, kinds), 0);
      return then.shut.length + then.shutThings.length === 0;
    };
    const named = (places: readonly number[]) =>
      places.flatMap((i) => {
        const at = cells[i];
        return at === undefined ? [] : [{ row: at.row, cell: at.cell }];
      });
    return [
      {
        on: rooms.on,
        noWayUp: way.noWayUp,
        strips: stripsOf(way.walked.grid, way.walked.seen),
        shut: named(way.shut),
        shutThings: way.shutThings,
        apart: shutNow === 0 ? null : rowsApart(work, { rows, on, kinds }, opens),
        takes: shutNow === 0 ? [] : named(wayWith(cells, TRIES).taken),
      },
    ];
  });
}
