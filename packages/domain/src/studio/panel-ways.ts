import type { RoofWay } from './panel-layout';
import { type OfferWork, wayNow } from './panel-offers';
import type { Quad } from './panel-quads';
import { filledCells, panelCorners, panelSizeOf, rowLayOf } from './panel-rows';
import { panelWayOf, walkedBeside } from './panel-way';
import { floorOf } from './panel-way-outline';
import { rowsApart } from './panel-work-apart';
import type { PanelKind, PanelRow } from './panels';

/**
 * The way on each flat roof as it stands (`T-M05-004`, C12, S5): the floor a person gets to from where
 * people come up, as shapes to draw, and the panels nobody can reach. Nothing is taken out.
 */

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
        floor: floorOf(way.walked.grid, way.walked.seen),
        shut: named(way.shut),
        shutThings: way.shutThings,
        apart: shutNow === 0 ? null : rowsApart(work, { rows, on, kinds }, opens),
        takes: shutNow === 0 ? [] : named(wayWith(cells, TRIES).taken),
      },
    ];
  });
}
