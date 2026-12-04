import {
  type GroundBox,
  type GroundPoint,
  roadDrawnAt,
  roadSightAsked,
  roadSightBox,
  type StudioView,
} from '@heliogrid/domain';
import { useMemo } from 'react';
import type { RoadScreen } from './road-screen-view';

/**
 * The road view's ask for one frame of the house with the street photo's camera (board frame 20):
 * `ask` is a new object for each opening in 3D and each photo walked to, never for a redraw; `box`
 * is the ground to frame now, so an Undo or a line-up that moves the roofs moves it too.
 */
export interface RoadSight {
  readonly ask: object;
  readonly box: GroundBox;
}

/** The road view's frame ask (`roadSightAsked`); `null` where it asks none. */
export function useRoadSight(
  road: Pick<RoadScreen, 'view' | 'photo' | 'edges' | 'drawnShift'>,
  view: StudioView,
): RoadSight | null {
  const { photo, edges, drawnShift } = road;
  const asked = roadSightAsked(view, road.view.open) ? photo : null;
  const id = asked?.id ?? null;
  const ask = useMemo(() => (id === null ? null : {}), [id]);
  const box = useMemo(
    () =>
      asked === null
        ? null
        : roadSightBox(
            edges.map((edge) => edge.ring),
            asked,
            drawnShift,
          ),
    [asked, edges, drawnShift],
  );
  return useMemo(() => (ask === null || box === null ? null : { ask, box }), [ask, box]);
}

/** Where the design draws the street photo's camera; `null` with no photo (`roadDrawnAt`). */
export function roadCameraOnDesign(
  road: Pick<RoadScreen, 'photo' | 'drawnShift'>,
): GroundPoint | null {
  return road.photo === null ? null : roadDrawnAt(road.photo, road.drawnShift);
}
