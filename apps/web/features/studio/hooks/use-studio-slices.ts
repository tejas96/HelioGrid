'use client';
import { type StudioScreen, useSteadyStudio } from '@heliogrid/data/react';
import { type RefObject, useCallback, useMemo } from 'react';
import type { SceneFit } from '../components/camera-poses';
import type { StudioDrive } from '../components/StudioCameraRig';
import type { ToolsStudio } from '../components/StudioToolRail';

/**
 * The studio cut into the slices its parts show (`.claude/rules/ui-adherence.md` *Where state
 * lives*): each the same object while nothing in it changed, so a part kept from rendering by its
 * props renders only when what it shows moves. Each slice lists every field it reads, and the
 * dependency check holds the list whole.
 */
export function useStudioSlices(
  studio: StudioScreen,
  phoneFoot: boolean,
  drive: RefObject<StudioDrive | null>,
) {
  const { focus, moves, bar, lidar, sunBar, magnet, pencil, panel, viewOpen } = studio;
  // Yes-or-no facts, not the objects they are read from: a hover moves the bar, a slide the sun.
  const roofPicked = bar?.kind === 'roofs' && bar.picked !== null;
  const sunOpen = sunBar.view !== null;
  const parts = useMemo(() => focus(phoneFoot), [focus, phoneFoot]);
  const tools = useMemo<ToolsStudio>(
    () => ({ moves, lidar, magnet, pencil, panel, viewOpen, roofPicked, sunOpen }),
    [moves, lidar, magnet, pencil, panel, viewOpen, roofPicked, sunOpen],
  );
  const zoomIn = useCallback(() => drive.current?.zoomIn(), [drive]);
  const zoomOut = useCallback(() => drive.current?.zoomOut(), [drive]);
  // What a height in hand does not move: the head, the bar and LiDAR's parts take only this.
  const steady = useSteadyStudio(studio);
  return { parts, tools, steady, noWall: noWallOf(studio), zoomIn, zoomOut };
}

/** Why the picked roof has no parapet where another roof takes its side; `null` with none picked. */
function noWallOf(studio: StudioScreen) {
  const { bar } = studio;
  const picked = bar?.kind === 'roofs' ? bar.picked : null;
  return picked === null ? null : (studio.topMarks[picked]?.noWall ?? null);
}

/**
 * What the camera frames: a landed picture's own box while its landing is the newest frame, else
 * the roofs, looked at the open roof's top — the same object while the frame stays.
 */
export function useSceneFit(studio: StudioScreen, frameOn: object | null): SceneFit | null {
  const { landed } = studio.own;
  const { fit, fitUpM } = studio;
  const landing = frameOn === landed && landed !== null;
  return useMemo(() => {
    if (landing) return landed?.box ?? null;
    return fit === null ? null : { ...fit, upM: fitUpM };
  }, [landing, landed, fit, fitUpM]);
}
