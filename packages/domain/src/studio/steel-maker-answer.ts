import type { EdgeStripRule } from '../format/steel-facts';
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
 * One ask of the steel, as the studio's worker lane answers it (`T-M05-005`): the steel of the
 * design's rows — every row, or only the rows in sight — the weight on each foot and the checker's
 * marks; for every row, the cut plan and the parts list too. Steel is worked out, never stored.
 */

export interface SteelAsk {
  /** The design: the maker never reads its stored steel, only `steel` beside it. */
  readonly document: Omit<StudioDocument, 'steel'>;
  readonly facts: RoofFacts;
  /** The site's latitude: which way a slope that faces nowhere yet looks. */
  readonly latitude: number;
  /** The steel to make: the design's own, or a frame on offer before its yes. */
  readonly steel: StudioSteel;
  /** Only these rows, in this order: the rows in sight. Absent: every row, with the list. */
  readonly rows?: readonly string[];
  /** The free height the market asks under a walk-under frame (its pack's `walkUnderFreeM`); `null`: none. */
  readonly walkUnderFreeM: number | null;
  /** The longest piece a person can carry up, where a person said. */
  readonly carryM?: number;
  /** The market's strip along a roof's edges where the wind pulls hardest (`edgeStrip` of its pack). */
  readonly edgeStrip?: EdgeStripRule | null;
}

interface SteelAnswered {
  readonly made: SteelMade;
  readonly feet: readonly SteelFootLoad[];
  readonly tables: readonly SteelTableLoad[];
  readonly faults: readonly SteelFault[];
}

/**
 * The steel of the rows asked. Only an ask of every row has the cut plan and the parts list: the parts
 * of some rows are not what to buy.
 */
export type SteelAnswer =
  | (SteelAnswered & { readonly scope: 'sight'; readonly cuts: null; readonly list: null })
  | (SteelAnswered & {
      readonly scope: 'all';
      readonly cuts: readonly SteelCutPlan[];
      readonly list: SteelList;
    });

/** The steel of one ask. */
export function steelAnswerOf(ask: SteelAsk): SteelAnswer {
  const { document, facts, steel } = ask;
  const scene = roofSceneOf(document, facts, roofsWorked(document, facts, ask.latitude));
  const site = {
    ...steelSiteOf(document, facts, steel, ask.carryM),
    freeM: ask.walkUnderFreeM,
    edgeStrip: ask.edgeStrip ?? null,
  };
  const asks = steelAsksOf(document, scene, steel, ask.rows);
  const made = steelMadeOf(site, asks);
  const { feet, tables } = steelFeetOf(made, asks);
  const holdsOf = (roof: number) => {
    const own = document.roofs[roof];
    const material = site.roofs[roof]?.material ?? 'other';
    return own === undefined ? [] : holdsFor(roofMountingOf(own), roofSloped(own, facts), material);
  };
  const faults = steelFaultsOf({
    made,
    site,
    asks,
    spanSlackM: SPAN_SLACK_M,
    walkUnderFreeM: ask.walkUnderFreeM,
    holdsOf,
  });
  if (ask.rows !== undefined)
    return { scope: 'sight', made, feet, tables, faults, cuts: null, list: null };
  const cuts = steelCutsOf(made, steel.frames);
  const list = steelListOf(made, steel.frames, cuts, asks);
  return { scope: 'all', made, feet, tables, faults, cuts, list };
}
