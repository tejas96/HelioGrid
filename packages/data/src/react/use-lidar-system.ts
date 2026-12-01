import type { SiteDataWire } from '@heliogrid/contracts';
import {
  type History,
  historyWithTruePlaces,
  type LidarView,
  MESSAGE_DWELL_MS,
  type Read,
  type SiteLineUp,
  type StudioDocument,
  type TruePlaceMove,
  truePlaceStepsOf,
} from '@heliogrid/domain';
import {
  type BuildingScanFit,
  type DrawnBuilding,
  roofGroundsOf,
  siteGridsOf,
  sureShiftOf,
} from '@heliogrid/domain/studio-kernel';
import { useEffect, useMemo, useRef, useState } from 'react';

/**
 * What LiDAR does by itself (`T-M05-002`, B2, R3, G1): the system's place on the scan, said once
 * per opening, the time bar held open while LiDAR is on, and each roof on its building's ground.
 */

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
export function useSystemPlaces(input: {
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

/** The time bar is always open in LiDAR (R3): opened with it, and closed with it when it opened it. */
export function useTimeBarHeld(
  on: boolean,
  sun: { readonly open: boolean; readonly openSun: () => void; readonly closeSun: () => void },
) {
  const opened = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: LiDAR and the bar's state decide it
  useEffect(() => {
    if (on && !sun.open) {
      opened.current = true;
      sun.openSun();
    }
    if (!on && opened.current) {
      opened.current = false;
      if (sun.open) sun.closeSun();
    }
  }, [on, sun.open]);
}

/**
 * The ground each roof stands on in LiDAR (`T-M05-002`, G1): its building's on the scan, read
 * where the map is lined up, so a roof on raised ground stands on it; `undefined` with LiDAR off.
 */
export function useRoofGrounds(
  on: boolean,
  read: Read<SiteDataWire>,
  drawn: StudioDocument | null,
  lineUp: SiteLineUp,
): readonly number[] | undefined {
  const data = read.kind === 'ready' ? read.value : null;
  const grids = useMemo(
    () => (on && data !== null ? siteGridsOf(data.areas, data.buildings) : null),
    [on, data],
  );
  return useMemo(
    () =>
      grids === null || drawn === null ? undefined : roofGroundsOf(drawn.roofs, grids, lineUp),
    [grids, drawn, lineUp],
  );
}
