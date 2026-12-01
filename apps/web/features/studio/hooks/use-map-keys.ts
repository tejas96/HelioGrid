'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import type { KeyboardEvent, RefObject } from 'react';
import type { StudioDrive } from '../components/StudioCameraRig';

/** Each arrow key's move, east and north. */
const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/**
 * The map's keys while it has the focus, as a map's: the arrows move it, and plus and minus zoom.
 * In LiDAR, with a roof's sheet open for a person who may edit, the arrows move its building
 * 10 cm the way they point on the screen, as the sheet's own arrows do. A key held with Ctrl, Cmd
 * or Alt is the browser's, never the map's.
 */
export function useMapKeys(
  drive: RefObject<StudioDrive | null>,
  lidar: StudioScreen['lidar'],
  turnOf: () => number,
) {
  return (event: KeyboardEvent<HTMLElement>) => {
    const controls = drive.current;
    if (controls === null || event.ctrlKey || event.metaKey || event.altKey) return;
    const arrow = ARROWS[event.key];
    if (arrow !== undefined) {
      if (!lidar.moves.arrow(arrow[0], arrow[1], turnOf())) controls.nudge(arrow[0], arrow[1]);
    } else if (event.key === '+' || event.key === '=') controls.zoomIn();
    else if (event.key === '-' || event.key === '_') controls.zoomOut();
    else return;
    event.preventDefault();
  };
}
