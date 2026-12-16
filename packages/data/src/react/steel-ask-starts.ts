import { roofFrameOf, type SteelMarketFacts, steelFrameIdOf } from '@heliogrid/domain';
import type { SteelAskStarts } from './steel-roofs-view';

/**
 * Where the card's questions start (`T-M05-005`): the market's facts, the rail-less bracket's own, and
 * our start values where neither names one.
 */

/** A rib and a rib's crown a question starts at where the pack names none: S-5!'s brochure. */
const RIB_START_M = 0.25;
const RIB_WIDE_START_MM = 50;
/** Slab, tile and screed, coba and the beams below, where nothing is said (ours, confirm). */
const SLAB_START_MM = 150;
const TILE_START_MM = 50;
const COBA_START_MM = 125;
const SLAB_BEAMS_M = 3;
/** A stone slab's beams stand 30 to 80 cm apart (IS 2792). */
const STONE_BEAMS_M = 0.6;

/** The values the card's questions start at, from the market's facts and the rail-less bracket's own. */
export function steelAskStartsOf(facts: SteelMarketFacts): SteelAskStarts {
  // A frame made only to read the bracket's own start values.
  const id = steelFrameIdOf(1);
  const railless = id === null ? undefined : roofFrameOf('railless', facts, id)?.railless;
  return {
    purlinsM: facts.sheetPurlinsM,
    raftersM: facts.rules.hookM,
    ribM: RIB_START_M,
    ribWideMm: RIB_WIDE_START_MM,
    ribMostMm: railless?.ribMostMm.value ?? RIB_WIDE_START_MM,
    sheetMm: facts.sheetRail.sheetLeastMm,
    sheetLeastMm: railless?.sheetLeastMm.value ?? facts.sheetRail.sheetLeastMm,
    slabMm: SLAB_START_MM,
    tileMm: TILE_START_MM,
    cobaMm: COBA_START_MM,
    beamsM: SLAB_BEAMS_M,
    stoneBeamsM: STONE_BEAMS_M,
  };
}
