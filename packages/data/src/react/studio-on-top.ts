import { lidarHoldsStrip, type RoofStepState, type StudioView } from '@heliogrid/domain';
import type { LidarScreen } from './lidar-view';
import type { LineUpScreen } from './line-up-view';
import type { OwnPictureView } from './own-picture-screen-view';
import type { RoofsPanelView } from './roofs-panel-view';
import type { SunBarState } from './use-sun-bar';

/**
 * What can be open over the studio, top first: the one order the way back (the phone's back, Esc)
 * closes in and the foot is held in (`T-M05-002`). Match a corner, then the line-up sheet; the
 * material picker, Roofs; the pictures and the View panel; a Your picture card or a
 * file being read; a roof's sheet; the strip's calendar, the sun chart,
 * then the time strip; LiDAR; placing the stairs; the job in hand; a picked corner; a picked roof.
 */
export const STUDIO_ON_TOP = [
  'match',
  'lineup',
  'picker',
  'roofs',
  'pictures',
  'view',
  'own',
  'sheet',
  'card',
  'calendar',
  'chart',
  'sun',
  'lidar',
  'stairs',
  'job',
  'corner',
  'roof',
] as const;
export type StudioOnTop = (typeof STUDIO_ON_TOP)[number];

/** What is open now, as the list reads it. */
export interface StudioOpenFacts {
  /** The line-up sheet, and Match a corner on it (the top view only). */
  readonly lineUp: 'closed' | 'sheet' | 'match';
  /** LiDAR. */
  readonly lidar: 'off' | 'on';
  /** LiDAR's card, open: at a phone's foot (it holds the foot), or at the top's end. */
  readonly card: 'none' | 'side' | 'foot';
  readonly panel: 'none' | 'roofs' | 'picker';
  readonly picturesOpen: boolean;
  readonly viewOpen: boolean;
  /** A roof's sheet. */
  readonly sheetOpen: boolean;
  /** The time strip, and its chart above it. */
  readonly sun: 'closed' | 'bar' | 'chart';
  /** LiDAR holds the strip open (`lidarHoldsStrip`): it goes with LiDAR, never alone. */
  readonly sunHeld: boolean;
  /** The calendar is open over the strip, for a date of the person's own. */
  readonly sunCalendar: boolean;
  readonly stairsPlacing: boolean;
  /** A Your picture card (North, the plan's, its unit), or a file being read. */
  readonly ownPicture: 'none' | 'card' | 'reading';
  readonly step: RoofStepState;
}

/** The studio's state the list reads: the screen's own, or its hook's while it is being made. */
export interface StudioOpenParts {
  readonly view: StudioView;
  readonly lineUp: Pick<LineUpScreen, 'sheet'>;
  readonly lidar: Pick<LidarScreen, 'view'>;
  readonly panel: RoofsPanelView['panel'];
  readonly picturesOpen: boolean;
  readonly viewOpen: boolean;
  readonly sheetOpen: boolean;
  readonly sunBar: SunBarState;
  readonly stairsPlacing: boolean;
  readonly own: Pick<OwnPictureView, 'cardOpen' | 'job'>;
  readonly roofStep: RoofStepState;
}

/** LiDAR's card as open: none, at a phone's foot, or at the top's end. */
function cardOf(lidarOn: boolean, view: LidarScreen['view']): StudioOpenFacts['card'] {
  if (!lidarOn || !view.card) return 'none';
  return view.cardAtFoot ? 'foot' : 'side';
}

/**
 * What is open, from the studio's state. The line-up sheet lives in the top view; LiDAR in 3D,
 * where a roof's sheet is the studio's own.
 */
export function studioOpenOf(parts: StudioOpenParts): StudioOpenFacts {
  const top = parts.view === 'top';
  const { sheet } = parts.lineUp;
  const { view } = parts.lidar;
  const lidarOn = view.on && !top;
  return {
    lineUp: !top || !sheet.open ? 'closed' : sheet.match === null ? 'sheet' : 'match',
    lidar: lidarOn ? 'on' : 'off',
    card: cardOf(lidarOn, view),
    panel: parts.panel.open,
    picturesOpen: parts.picturesOpen,
    viewOpen: parts.viewOpen,
    sheetOpen: parts.sheetOpen,
    sun: parts.sunBar.view === null ? 'closed' : parts.sunBar.chart ? 'chart' : 'bar',
    sunHeld: lidarOn && lidarHoldsStrip(view),
    sunCalendar: parts.sunBar.calendar,
    stairsPlacing: parts.stairsPlacing,
    ownPicture: parts.own.job.kind === 'reading' ? 'reading' : parts.own.cardOpen ? 'card' : 'none',
    step: parts.roofStep,
  };
}

/** Everything open now, top first; empty with nothing open. */
export function studioOnTop(facts: StudioOpenFacts): readonly StudioOnTop[] {
  const { step } = facts;
  const open: Readonly<Record<StudioOnTop, boolean>> = {
    match: facts.lineUp === 'match',
    lineup: facts.lineUp !== 'closed',
    picker: facts.panel === 'picker',
    roofs: facts.panel === 'roofs',
    pictures: facts.picturesOpen,
    view: facts.viewOpen,
    own: facts.ownPicture !== 'none',
    sheet: facts.sheetOpen,
    card: facts.card !== 'none',
    calendar: facts.sunCalendar && facts.sun !== 'closed',
    chart: facts.sun === 'chart',
    sun: facts.sun !== 'closed',
    lidar: facts.lidar !== 'off',
    stairs: facts.stairsPlacing,
    job: step.kind !== 'idle',
    corner: step.kind === 'idle' && step.picked !== null,
    roof: step.kind === 'idle' && step.roof !== null,
  };
  return STUDIO_ON_TOP.filter((part) => open[part]);
}

/** The parts that hold the foot, where the camera's room ends. */
export type FootHolder = 'lineup' | 'picker' | 'roofs' | 'sheet' | 'card' | 'sun' | 'lidar' | 'bar';

const HOLDS_FOOT: ReadonlySet<StudioOnTop> = new Set([
  'lineup',
  'picker',
  'roofs',
  'sheet',
  'card',
  'sun',
]);

/**
 * Which part holds the foot: the highest open part that holds one, in the list's order; else
 * LiDAR's foot, else the bar.
 */
export function footHolderOf(facts: StudioOpenFacts): FootHolder {
  // Match a corner gives the sheet's foot to the bar's note; the LiDAR card holds it on a phone alone.
  const open = studioOnTop(facts).filter(
    (part) =>
      (part !== 'lineup' || facts.lineUp === 'sheet') && (part !== 'card' || facts.card === 'foot'),
  );
  const holder = open.find((part) => HOLDS_FOOT.has(part));
  if (holder !== undefined) return holder as FootHolder;
  return facts.lidar === 'off' ? 'bar' : 'lidar';
}
