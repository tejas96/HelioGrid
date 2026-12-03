'use client';
import type { TwoFingerReading, TwoFingers } from '@heliogrid/domain';
// biome-ignore lint/plugin: the web's three.js camera alone reads its own hands; the phone opens the studio in its web view
import { twoFingerReading, twoFingerTilt } from '@heliogrid/domain';
import CameraControlsImpl from 'camera-controls';
import { type RefObject, useEffect } from 'react';

const { ACTION } = CameraControlsImpl;

/** Where Space reaches the map: the page itself, or the map. A focused control keeps its own Space. */
const onMap = (target: EventTarget | null) =>
  target === document.body ||
  (target instanceof Element && target.closest('.hg-studio-scene') !== null);

const fingersOf = (touches: TouchList): TwoFingers | null => {
  const [a, b] = [touches.item(0), touches.item(1)];
  if (touches.length !== 2 || a === null || b === null) return null;
  return { a: { x: a.clientX, y: a.clientY }, b: { x: b.clientX, y: b.clientY } };
};

/**
 * The 3D view's other hands (A3), as on every map: on a desktop, Space held makes a left drag move
 * the map, as the right drag does; on a touch screen, two fingers up or down together tilt it
 * (`twoFingerReading`), while the library keeps the two fingers' pinch, twist and move. The top
 * view keeps its own hands: a drag moves it and nothing tilts.
 */
export function useCameraHands(
  rig: RefObject<CameraControlsImpl | null>,
  map: HTMLCanvasElement,
  top: boolean,
): void {
  useEffect(() => {
    const host = map.closest<HTMLElement>('.hg-studio-scene');
    if (top || host === null) return;
    // Space + drag: the left button moves the map while Space is held.
    let spaced = false;
    const space = (held: boolean) => {
      const controls = rig.current;
      if (controls === null || spaced === held) return;
      spaced = held;
      controls.mouseButtons.left = held ? ACTION.TRUCK : ACTION.ROTATE;
      host.dataset.hand = held ? 'move' : '';
    };
    const keyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || !onMap(event.target)) return;
      // The page does not scroll under the map.
      event.preventDefault();
      space(true);
    };
    const keyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') space(false);
    };
    const letGo = () => space(false);
    // Two fingers: read once past a jitter; a tilt takes the gesture from the library.
    let start: TwoFingers | null = null;
    let reading: TwoFingerReading = 'undecided';
    let lastY = 0;
    let libraryTwo: CameraControlsImpl['touches']['two'] | null = null;
    const middleY = (fingers: TwoFingers) => (fingers.a.y + fingers.b.y) / 2;
    const handBack = () => {
      const controls = rig.current;
      if (controls !== null && libraryTwo !== null) controls.touches.two = libraryTwo;
      libraryTwo = null;
      start = null;
      reading = 'undecided';
    };
    const touchStart = (event: TouchEvent) => {
      handBack();
      start = fingersOf(event.touches);
      if (start !== null) lastY = middleY(start);
    };
    const touchMove = (event: TouchEvent) => {
      const controls = rig.current;
      const now = fingersOf(event.touches);
      if (controls === null || now === null || start === null) return;
      if (reading === 'undecided') {
        reading = twoFingerReading(start, now);
        if (reading !== 'tilt') return;
        libraryTwo = controls.touches.two;
        controls.touches.two = ACTION.NONE;
        lastY = middleY(now);
      }
      if (reading !== 'tilt') return;
      const y = middleY(now);
      void controls.rotate(0, twoFingerTilt(y - lastY, host.clientHeight), false);
      lastY = y;
    };
    const touchEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) handBack();
    };
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('blur', letGo);
    host.addEventListener('touchstart', touchStart, { passive: true });
    host.addEventListener('touchmove', touchMove, { passive: true });
    host.addEventListener('touchend', touchEnd, { passive: true });
    host.addEventListener('touchcancel', touchEnd, { passive: true });
    return () => {
      letGo();
      handBack();
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', letGo);
      host.removeEventListener('touchstart', touchStart);
      host.removeEventListener('touchmove', touchMove);
      host.removeEventListener('touchend', touchEnd);
      host.removeEventListener('touchcancel', touchEnd);
    };
  }, [rig, map, top]);
}
