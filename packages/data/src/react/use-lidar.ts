'use client';
import type { SiteDataWire } from '@heliogrid/contracts';
import {
  type GroundPoint,
  type History,
  type LidarEvent,
  type LidarView,
  onlySiteHeightsBetween,
  type Read,
  type RoofFacts,
  type RoofSunlight,
  roofHeightSet,
  type SightAt,
  type SiteLineUp,
  type SiteReads,
  type StudioDocument,
} from '@heliogrid/domain';
import { buildingsOf, roofsMoved } from '@heliogrid/domain/studio-kernel';
import { useEffect, useMemo, useRef, useState } from 'react';
import { lidarMovesOf } from './lidar-moves';
import { lidarPicksOf } from './lidar-picks';
import { lidarScreenOf } from './lidar-screen-of';
import type { LidarScreen } from './lidar-view';
import type { HeightLayer } from './site-layer';
import { useStableMoves } from './stable-moves';
import { useLidarScan } from './use-lidar-scan';

/**
 * LiDAR in the studio's 3D view (`T-M05-002g`): the view's state (`lidarViewAfter`), the scan, and
 * Move — the roofs moved, matched to the scan or put back as drawn, each one change of the design's
 * history. While picked roofs are dragged, `preview` is the design with them where the drag holds
 * them, for the model to show; the history takes the move once the drag ends.
 */

/** A roof's sunlight as one share: the mean of its cells; `null` with none. */

interface LidarInput {
  readonly designId: string;
  readonly view: LidarView;
  readonly dispatch: (event: LidarEvent) => void;
  readonly history: History<StudioDocument> | null;
  readonly latest: { current: History<StudioDocument> | null };
  readonly change: (next: History<StudioDocument>) => void;
  readonly editable: boolean;
  readonly facts: RoofFacts;
  readonly site: {
    readonly read: Read<SiteDataWire>;
    readonly reads: SiteReads | null;
    readonly lineUp: SiteLineUp;
    readonly sunlight: Readonly<Record<string, RoofSunlight>> | null;
    readonly layers: readonly HeightLayer[];
    readonly dragMap: (to: GroundPoint) => void;
    readonly liftMap: (lift: number) => void;
    /** The map's drag in hand, shared with the 2D photo's (`useSiteHeights`). */
    readonly preview: SiteLineUp | null;
    readonly previewLineUp: (lineUp: SiteLineUp | null) => void;
    /** Google's straight-down picture shows in the top view. */
    readonly straightDown: boolean;
    readonly showStraightDown: (on: boolean) => void;
  };
  /** Each roof's own height, as it stands now. */
  readonly heights: readonly { readonly metres: number }[];
  readonly undo: () => void;
  /** The camera is in the top view: LiDAR, which is 3D only, turns the view to 3D first. */
  readonly topView: boolean;
  readonly see: (view: '3d') => void;
  /** LiDAR turning on: what is open over the studio (Roofs, a roof's sheet) closes first. */
  readonly closeOpen: () => boolean;
  /** The roof a line of sight meets on the model, read when the tap comes. */
  readonly hitAt: (at: SightAt, beside: SightAt) => number | null;
  /** The studio's magnet is on, as its switch and Alt have it now. */
  readonly magnet: () => boolean;
}

export function useLidar(input: LidarInput): {
  readonly screen: LidarScreen;
  readonly preview: StudioDocument | null;
  /** Esc or the phone's back while LiDAR is on: `false` with LiDAR off. */
  readonly back: () => boolean;
} {
  const { view, history, editable, facts, site, heights } = input;
  const document = history?.present ?? null;
  const buildings = useMemo(() => (document === null ? [] : buildingsOf(document)), [document]);
  const { scan, photo, fits, lastFits, mesh, retry } = useLidarScan({
    designId: input.designId,
    on: view.on,
    read: site.read,
    document,
    buildings,
    lineUp: site.lineUp,
    layers: site.layers,
  });

  const [heightPick, setHeightPick] = useState(0);
  const [holding, setHolding] = useState(false);
  const [drag, setDrag] = useState<GroundPoint | null>(null);
  const [onScan, setOnScan] = useState(false);
  const [moved, setMovedM] = useState<{ metres: number; on: StudioDocument } | null>(null);
  // Any other change ends the "Moved" note: its Undo would take back that change instead. The map
  // reading the moved roofs' heights where they now stand is not one.
  const movedM =
    moved !== null && document !== null && onlySiteHeightsBetween(moved.on, document)
      ? moved.metres
      : null;
  const { preview: mapDrag, previewLineUp: setMapDrag } = site;
  const [heightHeld, setHeightHeld] = useState<number | null>(null);
  const dragBase = useRef<History<StudioDocument> | null>(null);
  // A new pick, or Move closed, ends the last move's message and the slider's choice.
  const pickKey = `${view.move === null}:${(view.move?.picked ?? []).join()}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new pick is what clears them
  useEffect(() => {
    setMovedM(null);
    setHeightPick(0);
    setHeightHeld(null);
  }, [pickKey]);

  const roofs = document?.roofs ?? [];
  const ids = (indices: readonly number[]) =>
    indices.flatMap((i) => (roofs[i] === undefined ? [] : [roofs[i].id]));
  const picks = useMemo(
    () =>
      lidarPicksOf({
        ...{ document, view, buildings, fits, lastFits },
        ...{ facts, heightPick, heightOf: (index: number) => heights[index]?.metres ?? 0 },
      }),
    [document, view, buildings, fits, lastFits, facts, heightPick, heights],
  );
  const { pickedBuildings, heightIndex } = picks;
  const opening = history?.past[0] ?? history?.present ?? null;
  const base = dragBase.current;
  const roots = pickedBuildings.flatMap((b) => b.roofs);

  const moves = lidarMovesOf({
    ...input,
    ...picks,
    buildings,
    heightIndex,
    opening,
    ids,
    setHeightPick,
    setHolding,
    setDrag,
    setOnScan,
    dragBase,
    setMovedM,
    setMapDrag,
    setHeightHeld,
    heightNow: picks.heightRoof?.heightM ?? null,
  });
  const preview = useMemo(
    () => previewOf({ base, roots, drag, present: history?.present, heightIndex, heightHeld }),
    [base, roots, drag, history, heightIndex, heightHeld],
  );
  const { lineUp: siteLineUp, reads, sunlight, straightDown } = site;
  const { topView } = input;
  const shown = useMemo(
    () =>
      lidarScreenOf({
        ...{ view, scan, mesh, photo, editable, document, buildings, heights, picks, opening },
        ...{ topView, straightDown, siteLineUp, reads, sunlight, drag, holding, onScan, movedM },
        mapDrag,
      }),
    [
      ...[view, scan, mesh, photo, editable, document, buildings, heights, picks, opening],
      ...[topView, straightDown, siteLineUp, reads, sunlight, drag, holding, onScan, movedM],
      mapDrag,
      siteLineUp,
      straightDown,
      sunlight,
      topView,
      scan,
      view,
      reads,
      picks,
      photo,
      opening,
      onScan,
      holding,
      movedM,
      heights,
      document,
      mesh,
      editable,
      drag,
      buildings,
    ],
  );
  // LiDAR moves the roofs' true places: Move shows the straight-down picture first, where they are.
  const toTruePlaces = () => {
    const offered = site.read.kind === 'ready' && site.read.value.straightDown !== null;
    if (offered && !site.straightDown && editable) site.showStraightDown(true);
  };
  const screenMoves = useStableMoves<LidarScreen['moves']>({
    ...moves,
    retryScan: retry,
    // Move opening, or a roof tapped to open it, shows the true places first; closing it does not.
    move: () => {
      if (view.move === null) toTruePlaces();
      moves.move();
    },
    tapRoof: (index: number) => {
      if (view.move === null) toTruePlaces();
      moves.tapRoof(index);
    },
    tapAt: (at, beside) => {
      if (view.move === null) toTruePlaces();
      moves.tapAt(at, beside);
    },
    // From the top view LiDAR opens on the 3D of the roofs.
    toggle: () => {
      if (!view.on) {
        // A sheet whose height in hand is refused stays open, and LiDAR waits for it.
        if (!input.closeOpen()) return;
        if (input.topView) input.see('3d');
      }
      moves.toggle();
    },
  });
  const screen = useMemo(() => ({ ...shown, moves: screenMoves }), [shown, screenMoves]);
  return {
    preview,
    back: () => {
      if (!view.on || input.topView) return false;
      input.dispatch({ kind: 'back' });
      return true;
    },
    screen,
  };
}

/**
 * The design as LiDAR shows it while a hand holds something: the picked roofs where a drag holds
 * them, or a roof at the height its slider holds; `null` when nothing is held.
 */
function previewOf(held: {
  readonly base: History<StudioDocument> | null;
  readonly roots: Parameters<typeof roofsMoved>[1];
  readonly drag: GroundPoint | null;
  readonly present: StudioDocument | undefined;
  readonly heightIndex: number | null;
  readonly heightHeld: number | null;
}): StudioDocument | null {
  const { base, drag, present, heightIndex, heightHeld } = held;
  if (drag !== null && base !== null) return roofsMoved(base.present, held.roots, drag).document;
  if (heightHeld === null || heightIndex === null || present === undefined) return null;
  const set = roofHeightSet(present, heightIndex, heightHeld);
  return set.kind === 'done' ? set.document : null;
}
