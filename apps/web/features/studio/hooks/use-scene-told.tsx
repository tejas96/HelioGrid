'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { ZoomEnds } from '@heliogrid/domain';
import { type RefObject, useCallback, useMemo, useRef } from 'react';
import type { StudioCompassHandle } from '../components/StudioCompass';
import type { StudioZoomPillHandle } from '../components/StudioZoomPill';
import { useFocusKept } from './use-focus-kept';

/**
 * What the canvas hands the scene that the scene only calls or shows: the same each render, so the
 * scene's parts are not drawn again for a new handler. Each turn the scene tells is noted for
 * LiDAR's arrows and turns the compass; a zoom limit reached or left greys the zoom pill's button;
 * the map takes the focus back from the bar.
 */
export function useSceneTold(
  noteTurn: (turn: number) => void,
  noSceneWords: TranslatedText,
  /** The map, which takes the focus back when the bar lets it go. */
  map: RefObject<HTMLDivElement | null>,
) {
  /** The compass and the zoom pill, which the camera moves by writing to them, never a render. */
  const compass = useRef<StudioCompassHandle>(null);
  const zoomPill = useRef<StudioZoomPillHandle>(null);
  const onTurn = useCallback(
    (turn: number) => {
      noteTurn(turn);
      compass.current?.turn(turn);
    },
    [noteTurn],
  );
  const onZoomEnds = useCallback((ends: ZoomEnds) => zoomPill.current?.ends(ends), []);
  const noScene = useMemo(
    () => <p className="hg-studio-no-scene">{noSceneWords}</p>,
    [noSceneWords],
  );
  const toMap = useCallback(() => map.current?.focus(), [map]);
  useFocusKept(map, toMap);
  return { compass, zoomPill, onTurn, onZoomEnds, noScene, toMap };
}
