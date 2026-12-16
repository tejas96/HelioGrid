import {
  type EdgeStripRule,
  OWN_SIZES_SOURCE,
  roofNameOf,
  STEEL_RAIL_EVERY_M,
  type StructureFoot,
  type StudioDocument,
} from '@heliogrid/domain';
import { barKindOf, type SteelMade } from '@heliogrid/domain/studio-kernel';
import { steelRowAt } from './steel-number-of';
import type { SteelRailsView } from './steel-rails-view';
import type { SteelLengthView } from './steel-sizes-view';

/** The slider's own stretch for a support spacing, widened to hold the spacing now. */
const SLIDE = { min: 0.4, max: 2 } as const;

/** A support spacing as the sheet's slider holds it. */
function lengthOf(metres: number, hand: boolean): SteelLengthView {
  const { min, max } = STEEL_RAIL_EVERY_M;
  return {
    metres,
    hand,
    min,
    max,
    slideMin: Math.max(min, Math.min(SLIDE.min, metres)),
    slideMax: Math.min(max, Math.max(SLIDE.max, metres)),
  };
}

/** The supports sheet of the picked rail; `null` while it is not open or the rail is no more. */
export function steelRailsOf(
  document: StudioDocument | null,
  made: SteelMade | null,
  foot: StructureFoot | null,
  rule: EdgeStripRule | null,
): SteelRailsView | null {
  if (foot?.kind !== 'rails' || barKindOf(foot.pick.kind) !== 'rail') return null;
  const table = foot.pick.row;
  const at = steelRowAt(document, made, table);
  const rail = at?.frame.rail ?? null;
  if (document === null || at === null || rail === null) return null;
  const row = document.panels?.rows.find((one) => one.id === at.own.row);
  const index = document.roofs.findIndex((roof) => roof.id === row?.on);
  const source = at.frame.limits.source;
  return {
    frame: at.frame.id,
    roof: index < 0 ? null : roofNameOf(document, index),
    row: table + 1,
    middle: lengthOf(rail.everyM.metres, rail.everyM.setBy === 'person'),
    edges:
      rail.edgeM === null
        ? lengthOf(rail.everyM.metres, false)
        : lengthOf(rail.edgeM.metres, rail.edgeM.setBy === 'person'),
    same: rail.edgeM === null,
    strip: rule === null ? null : { source: rule.source },
    source: source === OWN_SIZES_SOURCE ? null : source,
  };
}
