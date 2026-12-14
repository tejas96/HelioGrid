import type { Coordinate } from '../format/areas';
import type { PanelMarketFacts } from '../format/panel-facts';
import type { StudioDocument } from './document';
import { rowCheckOf } from './panel-faults';
import { panelSizeOf, type RowGround, type RowLay, rowLayOf } from './panel-rows';
import { rowSurfaceOf } from './panel-stand';
import { winterGapOf } from './panel-winter-gap';
import { type HandRound, handRoundOf } from './panel-work-hand';
import type { PanelRow } from './panels';
import { panelsOf } from './panels-edit';
import type { RoofFacts } from './roof-levels';
import type { RoofScene } from './roof-scene';
import { roofSceneOf } from './roof-scene-build';
import { roofsWorked } from './roof-worked';
import type { RowStop } from './row-hand';

/** The design as a row is taken in hand on it. */
export interface HandDesign {
  readonly document: StudioDocument;
  readonly facts: RoofFacts;
  readonly panel: PanelMarketFacts;
  readonly place: Coordinate;
  readonly year: number;
}

/**
 * A row ready to be changed by hand (`T-M05-004`, S23 to S27): the roofs, the things and the other
 * rows are read once, so each move after costs that row alone.
 */
export interface HandReady {
  readonly design: HandDesign;
  readonly row: PanelRow;
  readonly lay: RowLay;
  readonly round: HandRound;
  readonly ground: RowGround;
  readonly scene: RoofScene;
  /** It lies flat on a sloped side: it has no turn of its own there. */
  readonly sloped: boolean;
  /** The least way between it and the row behind it, with no winter shade from the one in front. */
  readonly gapM: number;
  /** Why the row does not fit as it is asked about; `null` where it does. */
  readonly stops: (row: PanelRow) => RowStop | null;
}

/** A side that slopes less than this is as good as level. */
const LEVEL_DEG = 1;

export function handReadyOf(design: HandDesign, id: string): HandReady | null {
  const { document, facts, panel, place } = design;
  const { rows, kinds, safety } = panelsOf(document);
  const row = rows.find((each) => each.id === id);
  const spec = kinds.find((kind) => kind.id === row?.kind)?.spec;
  const size = row === undefined || spec === undefined ? null : panelSizeOf(spec, row.way);
  if (row === undefined || size === null) return null;
  const scene = roofSceneOf(document, facts, roofsWorked(document, facts, place.latitude));
  const groundUnder = (each: PanelRow) => {
    const roof = document.roofs.findIndex((one) => one.id === each.on);
    return rowSurfaceOf(scene, roof, each.at).ground;
  };
  const wayM = safety.wayM?.metres ?? panel.wayM;
  const round = handRoundOf({ document, facts, groundUnder, wayM }, row);
  if (round === null) return null;
  const check = rowCheckOf({ document, facts, panel, scene }, id);
  // A row that does not fit already may still be moved, so long as it fits no worse.
  const before = check(row).length;
  const ground = groundUnder(row);
  const lay = rowLayOf(row, size, ground);
  const winter = winterGapOf(place, panel, design.year)(lay.riseM, row.turnDeg);
  return {
    ...{ design, row, lay, round, ground, scene },
    sloped: ground.slopeDeg > LEVEL_DEG && row.hold === 'flat_on',
    gapM:
      row.hold === 'flat_on' && ground.slopeDeg > LEVEL_DEG
        ? row.gap.metres
        : Math.max(wayM, winter),
    stops: (each) => {
      const faults = check(each);
      const [first] = faults;
      if (first === undefined || faults.length <= before) return null;
      return { why: first.why, with: first.with ?? null };
    },
  };
}
