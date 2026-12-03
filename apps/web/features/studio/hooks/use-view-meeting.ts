'use client';
import type { StudioView, ViewLoad, ViewMeeting } from '@heliogrid/domain';
// biome-ignore lint/plugin: the web's three.js camera alone carries out its own poses; the phone opens the studio in its web view
import { viewMeeting } from '@heliogrid/domain';
import type CameraControlsImpl from 'camera-controls';
import { type RefObject, useEffect, useRef } from 'react';

/**
 * How the camera meets a view (A6 c): the first view is set at once, a view picked is flown to, and
 * the bars first measured or the picture first in fit it once more — only while the person has
 * not moved it since (`viewMeeting`). `touched` is told of each of the person's own moves: a
 * drag or a pinch (the library's), the wheel, a zoom button, an arrow key. `posed` is `null`
 * before the first view.
 */
export function useViewMeeting(
  controls: RefObject<CameraControlsImpl | null>,
  now: ViewLoad<StudioView>,
  meet: (rig: CameraControlsImpl, meeting: Exclude<ViewMeeting, 'keep'>) => void,
) {
  const personMoved = useRef(false);
  const touched = useRef(() => {
    personMoved.current = true;
  }).current;
  useEffect(() => {
    const rig = controls.current;
    if (rig === null) return;
    // The library's own drags and pinches; the studio's wheel and buttons say so themselves.
    rig.addEventListener('controlstart', touched);
    return () => rig.removeEventListener('controlstart', touched);
  }, [controls, touched]);

  const posed = useRef<ViewLoad<StudioView> | null>(null);
  const { view, measured, pictured } = now;
  useEffect(() => {
    const rig = controls.current;
    if (rig === null) return;
    const was = posed.current;
    const meeting = viewMeeting(was, { view, measured, pictured }, personMoved.current);
    // What has arrived stays arrived for the view, so each fits it once at most.
    posed.current =
      was === null || was.view !== view
        ? { view, measured, pictured }
        : { view, measured: was.measured || measured, pictured: was.pictured || pictured };
    if (meeting === 'keep') return;
    personMoved.current = false;
    meet(rig, meeting);
  });
  return { posed, touched };
}
