import type { StructureFoot, StudioDocument } from '@heliogrid/domain';
import { flat3, pointOf, type V3 } from '@heliogrid/domain/studio-kernel';
import { partTargetOf } from './steel-acts-of';
import type { RodFoot } from './steel-drawn';
import type { RowsSource } from './steel-rows-of';
import type { SteelPartPull } from './steel-rows-view';

/**
 * What a drag of the picked purlin, join or lightning rod reads (`T-M05-005`, §13): the same ways and
 * the same edits the arrows and the pill use — a purlin up its panel, a join along the row, a rod over
 * the roof — so a drag and an arrow write one thing.
 */

/** A rod goes this far either way at most in one drag: a drag that runs off the roof is put back. */
const ROD_REACH_M = 30;

/** The drag of the picked purlin or join; `null` for another part. */
function barPullOf(source: RowsSource, foot: StructureFoot | null): SteelPartPull | null {
  if (foot?.kind !== 'part' || source.made === null) return null;
  const target = partTargetOf(source, foot.pick);
  if (target?.kind === 'purlin') {
    const first = target.bars[0];
    if (first === undefined) return null;
    const a = pointOf(source.made.bars.from, first);
    const b = pointOf(source.made.bars.to, first);
    const at: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    return {
      ...{ kind: 'purlin', bars: target.bars, spots: [], at, top: null, ways: [target.up] },
      ...{ min: -target.onM, max: target.upM - target.onM },
    };
  }
  if (target?.kind === 'join') {
    const x = target.joins[target.index] ?? 0;
    const at = pointOf(source.made.spots.at, target.spot);
    return {
      ...{ kind: 'join', bars: [], spots: [target.spot], at, top: null },
      ...{ ways: [flat3(target.way)], min: target.run.from - x, max: target.run.to - x },
    };
  }
  return null;
}

/** The drag of the rod open at the foot: along its nearest row's way or across it, on its roof's floor. */
function rodPullOf(
  document: StudioDocument | null,
  foot: StructureFoot | null,
  rods: readonly RodFoot[],
): SteelPartPull | null {
  if (foot?.kind !== 'rod' || document === null) return null;
  const rod = rods.find((one) => one.id === foot.id);
  if (rod === undefined) return null;
  const far = (row: { readonly at: { readonly east: number; readonly north: number } }) =>
    Math.hypot(row.at.east - rod.foot[0], row.at.north - rod.foot[1]);
  const near = (document.panels?.rows ?? [])
    .filter((row) => row.on === rod.on)
    .sort((a, b) => far(a) - far(b))[0];
  // A row's low edge looks `turnDeg` clockwise from north: across it is that way, along it square to it.
  const r = ((near?.turnDeg ?? 0) * Math.PI) / 180;
  const along: V3 = [Math.cos(r), -Math.sin(r), 0];
  const across: V3 = [Math.sin(r), Math.cos(r), 0];
  const top: V3 = [rod.foot[0], rod.foot[1], rod.foot[2] + rod.heightM];
  return {
    ...{ kind: 'rod', bars: [], spots: [], at: rod.foot, top, ways: [along, across] },
    ...{ min: -ROD_REACH_M, max: ROD_REACH_M },
  };
}

/** What a drag of the picked part reads: a purlin, a join, or the rod open at the foot. */
export function steelPartPullOf(
  source: RowsSource,
  foot: StructureFoot | null,
  rods: readonly RodFoot[],
): SteelPartPull | null {
  return barPullOf(source, foot) ?? rodPullOf(source.document, foot, rods);
}
