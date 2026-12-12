'use client';
import {
  between,
  MEASURE_CLOSE_MIN,
  MEASURE_START,
  type MeasurePoint,
  type MeasureSnap,
  measureAfter,
  measureFiguresOf,
  measureHintOf,
  measureSnapOf,
  objectFootAt,
  objectSpotAt,
  type Roof,
  type RoofScene,
  type SightAt,
  type SiteLineUp,
  type StudioView,
  snapReachM,
  snapTargetsOf,
} from '@heliogrid/domain';
import { type SiteGrids, scanPointAt } from '@heliogrid/domain/studio-kernel';
import { useEffect, useMemo, useReducer, useState } from 'react';
import type { LidarScan } from './lidar-view';
import type { MeasureDrawn, MeasureMoves, MeasureScreen } from './measure-view';
import type { PointerScale } from './roof-step-view';
import { useStableMoves } from './stable-moves';

/**
 * Measure (owner 2026-12-11, board B): the studio's one Measure, in every step and view. A tap
 * lands on a drawn roof's top or the ground — in LiDAR on the scan itself, a neighbour's wall or a
 * tree — pulled onto a roof's corner or edge when one is near. It only looks: nothing is saved.
 */
export interface MeasureInput {
  readonly view: StudioView;
  /** LiDAR is on, and how far its scan has come: in 3D, a tap off the drawn roofs lands on it. */
  readonly lidarOn: boolean;
  readonly scan: LidarScan;
  readonly grids: SiteGrids | null;
  readonly lineUp: SiteLineUp;
  /** The roofs as drawn now (in LiDAR on their straight-down places), and their scene. */
  readonly shown: { readonly roofs: readonly Roof[] } | null;
  readonly scene: RoofScene;
  /** The step in hand: a new step starts with no Measure. */
  readonly step: string;
  /** Measure turning on: every other job and panel closes for it. */
  readonly closeOthers: () => void;
}

const NO_ROOFS: readonly Roof[] = [];

/** A point laid on the plan, as the top view draws it. */
const onPlan = (p: MeasurePoint): MeasurePoint => (p.upM === 0 ? p : { ...p, upM: 0 });

export function useStudioMeasure(input: MeasureInput): {
  readonly screen: MeasureScreen;
  readonly drawn: MeasureDrawn;
} {
  const [state, dispatch] = useReducer(measureAfter, MEASURE_START);
  const [hover, setHover] = useState<{ at: MeasurePoint; snap: MeasureSnap } | null>(null);
  const roofs = input.shown?.roofs ?? NO_ROOFS;
  const targets = useMemo(() => snapTargetsOf(roofs), [roofs]);
  const onScan = input.lidarOn && input.scan === 'in' && input.view !== 'top';
  // A point taken in one view stands elsewhere in another (LiDAR's straight-down places), and a new
  // step is a new job: what is down goes, Measure stays on.
  const place = `${input.view}:${onScan}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the view and the scan are what clear it
  useEffect(() => {
    dispatch({ type: 'clear' });
    setHover(null);
  }, [place]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the step is what stops it
  useEffect(() => {
    dispatch({ type: 'stop' });
    setHover(null);
  }, [input.step]);

  /** The point a sight lands on, pulled onto a roof's corner or edge within a finger's reach. */
  const pointAt = (sight: SightAt, scale: PointerScale) => {
    const spot = objectSpotAt(input.scene, sight);
    // The top view draws no scan: a tap there lands on the roofs and the plan.
    const scan =
      onScan && input.grids !== null && (spot === null || spot.roof === null)
        ? scanPointAt(input.grids, sight, input.lineUp)
        : null;
    if (scan !== null) return { at: scan, snap: null, roof: null };
    if (spot === null) return null;
    const reach = snapReachM(scale.metresPerPixel, scale.touch);
    const pulled = measureSnapOf(spot.at, targets, reach);
    const upM =
      pulled.snap !== null && spot.roof !== null
        ? objectFootAt(input.scene, spot.roof, pulled.at)
        : spot.upM;
    return { at: { ...pulled.at, upM }, snap: pulled.snap, roof: spot.roof };
  };
  /** The point under a sight within a finger's reach, by its place in the path; `null` with none. */
  const pointNear = (sight: SightAt, scale: PointerScale): number | null => {
    const near = pointAt(sight, scale);
    if (near === null) return null;
    const reach = snapReachM(scale.metresPerPixel, scale.touch);
    let best: number | null = null;
    let bestM = reach;
    // In 3D a point above another is apart from it: a roof's corner and the ground under it.
    const flat = input.view === 'top';
    state.points.forEach((p, i) => {
      const off = Math.hypot(between(p, near.at), flat ? 0 : p.upM - near.at.upM);
      if (off <= bestM) {
        bestM = off;
        best = i;
      }
    });
    return best;
  };

  const moves: MeasureMoves = useStableMoves({
    toggle: () => {
      if (state.on) {
        dispatch({ type: 'stop' });
        setHover(null);
        return;
      }
      input.closeOthers();
      dispatch({ type: 'start' });
    },
    stop: () => {
      dispatch({ type: 'stop' });
      setHover(null);
    },
    tapAt: (sight, scale) => {
      const now = state;
      if (!now.on) return false;
      if (now.closed) return true;
      // A tap on a point: the first closes the shape; another adds nothing on top of it.
      const near = pointNear(sight, scale);
      if (near === 0 && now.points.length >= MEASURE_CLOSE_MIN) {
        dispatch({ type: 'close' });
        setHover(null);
      }
      if (near !== null) return true;
      const landed = pointAt(sight, scale);
      if (landed !== null) dispatch({ type: 'add', at: landed.at });
      return true;
    },
    hoverAt: (sight, scale) => {
      const now = state;
      if (!now.on || now.closed || sight === null || scale.touch) {
        setHover(null);
        return;
      }
      const landed = pointAt(sight, scale);
      setHover(landed === null ? null : { at: landed.at, snap: landed.snap });
    },
    grab: (sight, scale) => {
      if (!state.on) return false;
      const index = pointNear(sight, scale);
      if (index === null) return false;
      dispatch({ type: 'hold', index });
      setHover(null);
      return true;
    },
    dragTo: (sight, scale) => {
      if (state.held === null) return;
      const landed = pointAt(sight, scale);
      if (landed !== null) dispatch({ type: 'move', at: landed.at });
    },
    drop: () => dispatch({ type: 'hold', index: null }),
    undo: () => dispatch({ type: 'undo' }),
    clear: () => {
      dispatch({ type: 'clear' });
      setHover(null);
    },
  });

  // The top view lies flat: every point on the plan, and the figures read it.
  const flat = input.view === 'top';
  const seen = useMemo(
    () => (flat ? { ...state, points: state.points.map(onPlan) } : state),
    [flat, state],
  );
  const figures = useMemo(() => measureFiguresOf(seen), [seen]);
  const aim = useMemo(
    () => (hover === null ? null : flat ? onPlan(hover.at) : hover.at),
    [hover, flat],
  );
  const liveM = useMemo(
    () =>
      aim === null || seen.closed || seen.points.length === 0
        ? null
        : measureFiguresOf({ ...seen, points: [...seen.points, aim] }).lengthM,
    [aim, seen],
  );
  const count = state.points.length;
  const hint = measureHintOf(state);
  const screen = useMemo(
    () => ({ on: state.on, count, closed: state.closed, hint, moves }),
    [state.on, count, state.closed, hint, moves],
  );
  const drawn = useMemo(
    () => ({
      points: seen.points,
      figures,
      closed: seen.closed,
      closable: !seen.closed && seen.points.length >= MEASURE_CLOSE_MIN,
      hover: aim,
      liveM,
      snap: hover?.snap ?? null,
      held: seen.held,
    }),
    [seen, figures, aim, liveM, hover?.snap],
  );
  return { screen, drawn };
}
