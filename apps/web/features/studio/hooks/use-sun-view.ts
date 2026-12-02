'use client';
import type CameraControlsImpl from 'camera-controls';
import { type RefObject, useEffect, useRef } from 'react';
import { type RigView, rigView, type SunViews, viewAsSunCloses } from '../components/camera-moves';

/**
 * The camera as the time strip opens and closes (`T-M05-002`): opening flies it to the sun's view
 * (`open`); closing gives the person the view they had before — or, where they moved the sun's
 * view, that one — through `close`, which is handed `null` where no view was kept and the view is
 * posed afresh.
 */
export function useSunView(
  controls: RefObject<CameraControlsImpl | null>,
  /** Nothing moves before the first view is posed. */
  posed: RefObject<object | null>,
  sunShown: boolean,
  open: () => void,
  close: (to: RigView | null) => void,
): void {
  const was = useRef(false);
  const views = useRef<SunViews | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the sun's view opening or closing is what moves it
  useEffect(() => {
    const shown = was.current;
    was.current = sunShown;
    const rig = controls.current;
    if (posed.current === null || shown === sunShown || rig === null) return;
    if (sunShown) {
      const before = rigView(rig);
      open();
      views.current = { before, sun: rigView(rig) };
      return;
    }
    const kept = views.current;
    views.current = null;
    close(kept === null ? null : viewAsSunCloses(rig, kept));
  }, [sunShown]);
}
