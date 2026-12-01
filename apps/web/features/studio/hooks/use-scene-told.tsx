'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import { type ReactNode, type RefObject, useCallback, useMemo } from 'react';
import type { StudioCompassHandle } from '../components/StudioCompass';
import { useFocusKept } from './use-focus-kept';

/**
 * What the canvas hands the scene that the scene only calls or shows: the same each render, so the
 * scene's parts are not drawn again for a new handler. Each turn the scene tells is noted for
 * LiDAR's arrows and turns the compass; the map takes the focus back from the bar.
 */
export function useSceneTold(
  noteTurn: (turn: number) => void,
  compass: RefObject<StudioCompassHandle | null>,
  noSceneWords: TranslatedText,
  /** The map, which takes the focus back when the bar lets it go. */
  map: RefObject<HTMLDivElement | null>,
): { onTurn: (turn: number) => void; noScene: ReactNode; toMap: () => void } {
  const onTurn = useCallback(
    (turn: number) => {
      noteTurn(turn);
      compass.current?.turn(turn);
    },
    [noteTurn, compass],
  );
  const noScene = useMemo(
    () => <p className="hg-studio-no-scene">{noSceneWords}</p>,
    [noSceneWords],
  );
  const toMap = useCallback(() => map.current?.focus(), [map]);
  useFocusKept(map, toMap);
  return { onTurn, noScene, toMap };
}
