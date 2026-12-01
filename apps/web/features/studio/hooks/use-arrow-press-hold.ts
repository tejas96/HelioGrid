import type CameraControlsImpl from 'camera-controls';
import { type RefObject, useEffect, useInsertionEffect, useRef } from 'react';

/** A press that lands on one of these is the arrow's, never the camera's. */
const ARROW_SELECTOR = '[data-arrow="true"]';

/**
 * A press on a height arrow holds the camera at once, before its controls see it: on a touch
 * screen they take the finger before the page's state says the arrow is held. Let go, the page's
 * own hold decides again. The web's half: the document's pointer, read as it goes down.
 */
export function useArrowPressHold(
  map: HTMLCanvasElement,
  arrowHeld: boolean,
  holds: { readonly arrow: boolean },
  holdFor: (part: 'arrow', holding: boolean) => void,
) {
  // What the listeners read when a press comes: the arrow held now and the hold to call.
  const now = useRef({ held: arrowHeld, hold: holdFor });
  useInsertionEffect(() => {
    now.current = { held: arrowHeld, hold: holdFor };
  });
  useEffect(() => {
    const page = map.ownerDocument;
    const press = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest(ARROW_SELECTOR) !== null)
        now.current.hold('arrow', true);
    };
    const release = () => {
      const { held, hold } = now.current;
      if (holds.arrow && !held) hold('arrow', false);
    };
    page.addEventListener('pointerdown', press, true);
    page.addEventListener('pointerup', release, true);
    page.addEventListener('pointercancel', release, true);
    return () => {
      page.removeEventListener('pointerdown', press, true);
      page.removeEventListener('pointerup', release, true);
      page.removeEventListener('pointercancel', release, true);
    };
  }, [map, holds]);
}

/**
 * The camera holds still while a finger aims a corner, and while an arrow on the model is held:
 * returns how a part says it holds or lets go.
 */
export function useCameraHolds(
  controls: RefObject<CameraControlsImpl | null>,
  map: HTMLCanvasElement,
  arrowHeld: boolean,
) {
  const holds = useRef({ aim: false, arrow: false }).current;
  const holdFor = (part: 'aim' | 'arrow', holding: boolean) => {
    holds[part] = holding;
    const rig = controls.current;
    if (rig !== null) rig.enabled = !(holds.aim || holds.arrow);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: the arrow's hold is what moves it
  useEffect(() => holdFor('arrow', arrowHeld), [arrowHeld]);
  useArrowPressHold(map, arrowHeld, holds, holdFor);
  return holdFor;
}
