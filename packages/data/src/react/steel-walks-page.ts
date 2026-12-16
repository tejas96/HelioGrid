import type {
  GroundPoint,
  RoofScene,
  SightAt,
  SteelMarketFacts,
  SteelStepEvent,
  SteelWalk,
  StudioDocument,
  WalkDraft,
  WalkSite,
} from '@heliogrid/domain';
import { pointInside, walkNearestOn } from '@heliogrid/domain';
import type { PanelsCommit } from './panels-commit';
import { floorUpAt } from './steel-walks-site-of';
import type { WalksLine, WalksSheet } from './steel-walks-view';

/**
 * What the walkways keep on the page (`T-M05-005`): the sheet open, the ticks, a walkway being drawn,
 * the point in hand; and what their acts read of the studio. Nothing here is saved.
 */

/** A tap this near a walkway's edge picks it. */
export const PICK_M = 0.3;

export interface WalksPage {
  readonly sheet: WalksSheet | null;
  readonly unticked: ReadonlySet<string>;
  readonly raised: { readonly rails: boolean; readonly up: 'stairs' | 'ladder' | null };
  readonly draft: { readonly on: string; readonly points: readonly GroundPoint[] } | null;
  readonly all: boolean;
  readonly at: number | null;
  readonly pulling: { readonly index: number; readonly to: GroundPoint } | null;
  readonly splitting: boolean;
  readonly declined: boolean;
  /** The lines × put away, each by its walkway and side: the next one still shows. */
  readonly hidden: ReadonlySet<string>;
}

export const WALKS_PAGE_START: WalksPage = {
  sheet: null,
  unticked: new Set(),
  raised: { rails: true, up: null },
  draft: null,
  all: false,
  at: null,
  pulling: null,
  splitting: false,
  declined: false,
  hidden: new Set(),
};

export interface WalksMovesContext {
  readonly page: WalksPage;
  readonly set: (change: (page: WalksPage) => WalksPage) => void;
  /** The point in hand as the last pointer move left it: a let-go reads it, never a render behind. */
  readonly pulled: { current: WalksPage['pulling'] };
  readonly dispatch: (event: SteelStepEvent) => void;
  readonly commit: PanelsCommit;
  readonly document: StudioDocument | null;
  readonly scene: RoofScene;
  readonly facts: SteelMarketFacts;
  readonly site: WalkSite | null;
  /** The paths offered now, ticked or not. */
  readonly offered: readonly { readonly key: string; readonly draft: WalkDraft }[];
  /** A drawn walkway's first draft, from its points. */
  readonly drawnDraft: (on: string, points: readonly GroundPoint[]) => WalkDraft | null;
  /** Where a tap on a roof lands, snapped to the gaps and to the way its sheets run. */
  readonly snapped: (on: string, at: GroundPoint, before: GroundPoint | null) => GroundPoint;
  /** The walkways' foot is open (More, *Walkways*), not only the first offer. */
  readonly footOpen: boolean;
  readonly line: WalksLine | null;
  readonly editable: boolean;
}

/** Which roof a tap lands on, and where: the highest roof whose outline holds it. */
export function roofTapped(
  document: StudioDocument,
  scene: RoofScene,
  sight: SightAt,
): { readonly on: string; readonly at: GroundPoint } | null {
  const order = document.roofs
    .map((roof, index) => ({ roof, index, top: scene.levels[index]?.topM ?? 0 }))
    .sort((a, b) => b.top - a.top);
  for (const { roof, index, top } of order) {
    const rough = sight(top);
    if (rough === null) continue;
    const at = sight(floorUpAt(scene, index, rough)) ?? rough;
    if (pointInside(at, roof.corners)) return { on: roof.id, at };
  }
  return null;
}

/** The walkway a point lies on, if any. */
export const walkAt = (
  walks: readonly SteelWalk[],
  on: string,
  at: GroundPoint,
): SteelWalk | undefined =>
  walks.find(
    (walk) => walk.on === on && walkNearestOn(walk.line, at).off <= walk.widthM.metres / 2 + PICK_M,
  );
