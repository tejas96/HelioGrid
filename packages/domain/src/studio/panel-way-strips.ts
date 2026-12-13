import type { RoofWay, WalkedStrip } from './panel-layout';
import type { OfferWork } from './panel-offers';
import { filledCells, panelCorners, panelSizeOf, rowLayOf } from './panel-rows';
import { panelWayOf, walkedBeside } from './panel-way';
import type { WayGrid } from './panel-way-grid';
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

/** The way on every flat roof that has rows a person walks beside. */
export function panelWaysOf(
  work: OfferWork,
  rows: readonly PanelRow[],
  kinds: readonly PanelKind[],
): readonly RoofWay[] {
  const { document, panel } = work.input;
  const wayM = document.panels?.safety.wayM?.metres ?? panel.wayM;
  return work.roofs.flatMap((rooms): RoofWay[] => {
    if (rooms.rooms.every((room) => room.side !== null)) return [];
    const on = rows.filter(
      (row) => row.on === rooms.on && walkedBeside(row.hold, row.low.metres, panel),
    );
    const cells = on.flatMap((row) => {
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
    const ask = { ...work.input, roof: rooms.roof, panels: cells.map(({ quad }) => quad), wayM };
    const way = panelWayOf(ask, 0);
    return [
      {
        on: rooms.on,
        noWayUp: way.noWayUp,
        strips: stripsOf(way.walked.grid, way.walked.seen),
        shut: way.shut.flatMap((i) => {
          const at = cells[i];
          return at === undefined ? [] : [{ row: at.row, cell: at.cell }];
        }),
        shutThings: way.shutThings,
      },
    ];
  });
}
