import type { StudioDocument } from './document';
import { holdsFor } from './panel-holds';
import { roofMountingOf } from './panel-room';
import { type RoofFacts, roofSloped } from './roof-levels';
import { roofSceneOf } from './roof-scene-build';
import { roofsWorked } from './roof-worked';
import type { StudioSteel } from './steel';
import { type SteelCutPlan, steelCutsOf } from './steel-cuts';
import { type SteelFault, steelFaultsOf } from './steel-faults';
import { type SteelFootLoad, type SteelTableLoad, steelFeetOf } from './steel-feet';
import { type SteelList, steelListOf } from './steel-list';
import type { SteelMade } from './steel-maker';
import { steelMadeOf } from './steel-maker-all';
import { steelAsksOf } from './steel-maker-asks';
import { SPAN_SLACK_M } from './steel-maker-lines';
import { steelSiteOf } from './steel-maker-site';

/**
 * One ask of the steel, as the studio's worker lane answers it (`T-M05-005`, §4): the steel of the
 * design's rows — or of the rows in sight first, then all — the weight on each foot and the checker's
 * marks; for all rows, the cut plan and the parts list too. Steel is worked out, never stored.
 */

export interface SteelAsk {
  readonly document: StudioDocument;
  readonly facts: RoofFacts;
  /** The site's latitude: which way a slope that faces nowhere yet looks. */
  readonly latitude: number;
  /** The steel to make: the design's own, or a frame on offer before its yes. */
  readonly steel: StudioSteel;
  /** Only these rows, in this order: the rows in sight. Absent: every row, with the list. */
  readonly rows?: readonly string[];
  /** The free height the market asks under a walk-under frame (India 2.44 m); `null`: none. */
  readonly walkUnderFreeM: number | null;
  /** The longest piece a person can carry up, where a person said. */
  readonly carryM?: number;
}

export interface SteelAnswer {
  readonly made: SteelMade;
  readonly feet: readonly SteelFootLoad[];
  readonly tables: readonly SteelTableLoad[];
  readonly faults: readonly SteelFault[];
  /** For every row only: the parts of some rows are not what to buy. */
  readonly cuts: readonly SteelCutPlan[] | null;
  readonly list: SteelList | null;
}

/** The steel of one ask. */
export function steelAnswerOf(ask: SteelAsk): SteelAnswer {
  const { document, facts, steel } = ask;
  const scene = roofSceneOf(document, facts, roofsWorked(document, facts, ask.latitude));
  const site = steelSiteOf(document, facts, steel, ask.carryM);
  const asks = steelAsksOf(document, scene, steel, ask.rows);
  const made = steelMadeOf(site, asks);
  const { feet, tables } = steelFeetOf(made, asks);
  const holdsOf = (roof: number) => {
    const own = document.roofs[roof];
    return own === undefined ? [] : holdsFor(roofMountingOf(own), roofSloped(own, facts));
  };
  const faults = steelFaultsOf({
    made,
    site,
    asks,
    spanSlackM: SPAN_SLACK_M,
    walkUnderFreeM: ask.walkUnderFreeM,
    holdsOf,
  });
  const cuts = ask.rows === undefined ? steelCutsOf(made, steel.frames) : null;
  const list = cuts === null ? null : steelListOf(made, steel.frames, cuts, asks);
  return { made, feet, tables, faults, cuts, list };
}
