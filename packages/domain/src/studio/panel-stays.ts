import type { GroundPoint } from './ground';
import type { RowDraft } from './panel-layout';
import type { RoomBlock } from './panel-room-blocks';
import { panelSizeOf, type RowLay, rowLayOf } from './panel-rows';
import type { PanelKind, PanelRow } from './panels';

/** The rows a new layout goes round (`T-M05-004`): those a person changed or locked. */

/** The ground the rows that stay take, with a way round each. */
export function roundRows(
  rows: readonly PanelRow[],
  kinds: readonly PanelKind[],
  wayM: number,
): readonly RoomBlock[] {
  return rows.flatMap((row): RoomBlock[] => {
    const spec = kinds.find((each) => each.id === row.kind)?.spec;
    const size = spec === undefined ? null : panelSizeOf(spec, row.way);
    if (size === null) return [];
    const lay = rowLayOf(row, size);
    // On a sloped side rows touch; on a flat roof a person walks between them.
    const corners = rowRing(row, lay, row.hold === 'flat_on' ? row.gap.metres : wayM);
    return [{ why: 'free', ring: corners, id: row.id }];
  });
}

/** A row's table from above, a way wider in front of it and behind it. */
function rowRing(row: RowDraft, lay: RowLay, wayM: number): readonly GroundPoint[] {
  const side = lay.sides[0];
  const along = side?.along ?? { east: 1, north: 0, up: 0 };
  const back = { east: along.north, north: -along.east };
  const w = lay.wideM / 2 + BESIDE_M;
  const d = lay.deepM / 2 + wayM;
  return (
    [
      [-w, -d],
      [w, -d],
      [w, d],
      [-w, d],
    ] as const
  ).map(([a, b]) => ({
    east: row.at.east + along.east * a + back.east * b,
    north: row.at.north + along.north * a + back.north * b,
  }));
}
/** A new row ends this far beside one that stays, in metres. */
const BESIDE_M = 0.03;
