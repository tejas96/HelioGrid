'use client';
import type { SiteDataWire } from '@heliogrid/contracts';
import {
  documentOn,
  type GroundPoint,
  type History,
  historyWithTruePlaces,
  type LidarEvent,
  type LidarView,
  MESSAGE_DWELL_MS,
  onlySiteHeightsBetween,
  type Read,
  type RoofFacts,
  type RoofSunlight,
  type SightAt,
  type SiteLineUp,
  type SiteReads,
  type StudioDocument,
  type TruePlaceMove,
  truePlaceStepsOf,
} from '@heliogrid/domain';
import {
  type BuildingScanFit,
  buildingsOf,
  type DrawnBuilding,
  roofsMoved,
  sureShiftOf,
} from '@heliogrid/domain/studio-kernel';
import { useEffect, useMemo, useRef, useState } from 'react';
import { lidarMovesOf } from './lidar-moves';
import { lidarPicksOf } from './lidar-picks';
import { lidarScreenOf } from './lidar-screen-of';
import type { LidarScreen } from './lidar-view';
import type { HeightLayer } from './site-layer';
import { useStableMoves } from './stable-moves';
import { useLidarScan } from './use-lidar-scan';

/**
 * LiDAR in the studio's 3D view (`T-M05-002`, LiDAR made simple): the view's state
 * (`lidarViewAfter`), the scan, and a roof's building moved — each one change of the design's
 * history. A tap on a roof opens the studio's own roof sheet, so its height row is the studio's.
 * While a building is dragged, `preview` is the design with it where the drag holds it, for the
 * model to show; the history takes the move once the drag ends.
 */

interface LidarInput {
  readonly designId: string;
  readonly view: LidarView;
  readonly dispatch: (event: LidarEvent) => void;
  readonly history: History<StudioDocument> | null;
  readonly latest: { current: History<StudioDocument> | null };
  readonly change: (next: History<StudioDocument>) => void;
  /** A system value written in (`historyWithTruePlaces`): not a person's edit, not an Undo step. */
  readonly system: (next: History<StudioDocument>) => void;
  readonly editable: boolean;
  readonly facts: RoofFacts;
  readonly site: {
    readonly read: Read<SiteDataWire>;
    readonly reads: SiteReads | null;
    readonly lineUp: SiteLineUp;
    readonly sunlight: Readonly<Record<string, RoofSunlight>> | null;
    readonly layers: readonly HeightLayer[];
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
  /** The studio's roof sheet open; `null` with none. */
  readonly sheet: { readonly roof: number } | null;
  /** The studio's own roof sheet opens on roof `index`. */
  readonly openRoof: (index: number) => void;
  readonly undo: () => void;
  /** The camera is in the top view: LiDAR, which is 3D only, turns the view to 3D first. */
  readonly topView: boolean;
  /** The design as the studio shows it, held values in: LiDAR draws it at its straight-down places. */
  readonly held: StudioDocument | null;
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
  /**
   * The design as the model draws it: with LiDAR on, every roof at its straight-down place, the
   * true one, whichever picture shows (M3), where a drag holds it while it is dragged.
   */
  readonly shown: StudioDocument | null;
  /** Esc or the phone's back while LiDAR is on: `false` with LiDAR off. */
  readonly back: () => boolean;
} {
  const { view, history, editable, facts, site, heights } = input;
  // The design as it is (the scan's fits read their own straight-down places), and as LiDAR draws
  // it: each roof at its straight-down place, where the scan lies.
  const present = history?.present ?? null;
  const document = useMemo(() => (present === null ? null : onStraightDown(present)), [present]);
  const buildings = useMemo(() => (document === null ? [] : buildingsOf(document)), [document]);
  const { scan, photo, fits, mesh, retry } = useLidarScan({
    designId: input.designId,
    on: view.on,
    read: site.read,
    document: present,
    buildings,
    lineUp: site.lineUp,
    layers: site.layers,
  });

  const [holding, setHolding] = useState(false);
  const [drag, setDrag] = useState<GroundPoint | null>(null);
  const [onScan, setOnScan] = useState(false);
  const [moved, setMovedM] = useState<{ metres: number; on: StudioDocument } | null>(null);
  // Any other change ends the "Moved" note: its Undo would take back that change instead. The map
  // reading the moved roofs' heights where they now stand is not one.
  const movedM =
    moved !== null && present !== null && onlySiteHeightsBetween(moved.on, present)
      ? moved.metres
      : null;
  const { preview: mapDrag, previewLineUp: setMapDrag } = site;
  const dragBase = useRef<History<StudioDocument> | null>(null);
  // Another roof's sheet, or the sheet closed, ends the last move's note.
  const sheetRoof = input.sheet?.roof ?? null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new sheet is what clears it
  useEffect(() => {
    setMovedM(null);
  }, [sheetRoof]);

  const placed = useSystemPlaces({ ...input, buildings, fits });

  const picks = useMemo(
    () =>
      lidarPicksOf({
        ...{ document, sheetRoof: view.on ? sheetRoof : null, editable, buildings, fits, facts },
        heightOf: (index: number) => heights[index]?.metres ?? 0,
      }),
    [document, view.on, sheetRoof, editable, buildings, fits, facts, heights],
  );
  const base = dragBase.current;
  const roots = picks.one?.roofs ?? picks.picked;

  const moves = lidarMovesOf({
    ...input,
    ...picks,
    buildings,
    setHolding,
    setDrag,
    setOnScan,
    dragBase,
    setMovedM,
    setMapDrag,
  });
  const preview = useMemo(() => previewOf({ base, roots, drag }), [base, roots, drag]);
  const { held } = input;
  const down = useMemo(
    () => (view.on && held !== null ? onStraightDown(held) : held),
    [view.on, held],
  );
  const { lineUp: siteLineUp, sunlight } = site;
  const shown = useMemo(
    () =>
      lidarScreenOf({
        ...{ view, scan, mesh, photo, editable, document, buildings, picks, siteLineUp },
        ...{ sunlight, drag, holding, onScan, movedM, mapDrag, placed },
      }),
    [
      view,
      scan,
      mesh,
      photo,
      editable,
      document,
      buildings,
      picks,
      siteLineUp,
      sunlight,
      drag,
      holding,
      onScan,
      movedM,
      mapDrag,
      placed,
    ],
  );
  const screenMoves = useStableMoves<LidarScreen['moves']>({
    ...moves,
    retryScan: retry,
    // From the top view LiDAR opens on the 3D of the roofs; off, a roof's sheet closes with it.
    toggle: (cardAtFoot: boolean) => {
      // A sheet whose height in hand is refused stays open, and LiDAR waits for it.
      if (!input.closeOpen()) return;
      if (!view.on && input.topView) input.see('3d');
      moves.toggle(cardAtFoot);
    },
    off: () => {
      if (!input.closeOpen()) return;
      moves.off();
    },
  });
  const screen = useMemo(() => ({ ...shown, moves: screenMoves }), [shown, screenMoves]);
  return {
    shown: preview ?? down,
    back: () => {
      if (!view.on || input.topView) return false;
      input.dispatch({ kind: 'back' });
      return true;
    },
    screen,
  };
}

/** The design as LiDAR shows it while a drag holds the building; `null` when nothing is held. */
function previewOf(held: {
  readonly base: History<StudioDocument> | null;
  readonly roots: Parameters<typeof roofsMoved>[1];
  readonly drag: GroundPoint | null;
}): StudioDocument | null {
  const { base, drag } = held;
  return drag !== null && base !== null
    ? roofsMoved(base.present, held.roots, drag).document
    : null;
}

/** Each building's sure move onto the scan, by its roofs' ids (`sureShiftOf`); none for the rest. */
function sureMovesOf(
  document: StudioDocument,
  buildings: readonly DrawnBuilding[],
  fits: readonly BuildingScanFit[],
): TruePlaceMove[] {
  const idOf = (index: number) => document.roofs[index]?.id ?? '';
  return buildings.flatMap((building, i) => {
    const fit = fits[i];
    const by = fit === undefined ? null : sureShiftOf(fit, building.roofs.map(idOf));
    return by === null ? [] : [{ roofs: building.members.map(idOf), by }];
  });
}

/**
 * The system's place (`T-M05-002`, B2): when the fits come, each roof whose straight-down place is
 * the system's goes onto the scan on a sure fit, as a system value. Said once per opening, for an
 * editor, with how many roofs on the ground it placed; the note goes after a while.
 */
function useSystemPlaces(input: {
  readonly view: LidarView;
  readonly latest: { current: History<StudioDocument> | null };
  readonly system: (next: History<StudioDocument>) => void;
  readonly editable: boolean;
  readonly buildings: readonly DrawnBuilding[];
  readonly fits: readonly BuildingScanFit[] | null;
}): number | null {
  const { view, fits, buildings } = input;
  const [placed, setPlaced] = useState<number | null>(null);
  const said = useRef(false);
  useEffect(() => {
    if (view.on) return;
    said.current = false;
    setPlaced(null);
  }, [view.on]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: new fits are what place the roofs
  useEffect(() => {
    const now = input.latest.current;
    if (!view.on || fits === null || now === null) return;
    const moves = sureMovesOf(now.present, buildings, fits);
    const next = historyWithTruePlaces(now, moves);
    if (next === now) return;
    const steps = truePlaceStepsOf(now.present, moves);
    const count = buildings
      .flatMap((building) => building.roofs)
      .filter((index) => steps.has(now.present.roofs[index]?.id ?? '')).length;
    input.system(next);
    if (said.current || !input.editable || count === 0) return;
    said.current = true;
    setPlaced(count);
  }, [view.on, fits]);
  useEffect(() => {
    if (placed === null) return;
    const timer = setTimeout(() => setPlaced(null), MESSAGE_DWELL_MS);
    return () => clearTimeout(timer);
  }, [placed]);
  return placed;
}

/**
 * The design as LiDAR draws it: every roof at its straight-down place, the true one, and read as
 * the straight-down picture shown, so nothing reads a shift onto it twice. It is drawn, never kept.
 */
function onStraightDown(document: StudioDocument): StudioDocument {
  const { shiftBy: _shifts, ...rest } = documentOn(document, 'straight_down');
  return { ...rest, linesOf: 'straight_down' };
}
