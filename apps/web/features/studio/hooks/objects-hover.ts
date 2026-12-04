'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import { type PointerEvent, type RefObject, useEffect } from 'react';
import type { StudioDrive } from '../components/camera-drive';

interface Press {
  readonly onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  readonly onPointerLeave: (event: PointerEvent<HTMLDivElement>) => void;
}

/**
 * While a kind waits to be placed (`T-M05-003`, frame 7), the pointer over the model carries its
 * glass copy, standing on what is under it; off the model the copy goes.
 */
export function withObjectsHover<P extends Press>(
  studio: Pick<StudioScreen, 'objects'>,
  drive: RefObject<StudioDrive | null>,
  press: P,
): P {
  if (studio.objects.state.job?.kind !== 'placing') return press;
  const { moves } = studio.objects;
  return {
    ...press,
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      press.onPointerMove(event);
      const { clientX, clientY } = event;
      moves.hoverAt((heightM) => drive.current?.groundAt(clientX, clientY, heightM) ?? null);
    },
    onPointerLeave: (event: PointerEvent<HTMLDivElement>) => {
      press.onPointerLeave(event);
      moves.hoverAt(null);
    },
  };
}

/**
 * The Objects step takes every tap on the model while it is in hand (`T-M05-003`): it places,
 * picks or lets go, and the roof's own taps never come. `false` in the Roof step.
 */
export function objectsTookTap(
  studio: Pick<StudioScreen, 'objects'>,
  drive: RefObject<StudioDrive | null>,
  x: number,
  y: number,
): boolean {
  return studio.objects.moves.tapAt((heightM) => drive.current?.groundAt(x, y, heightM) ?? null);
}

/** Whether a key comes from a field, where it is the field's. */
const inField = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/** What a key does in the Objects step, or `null`. */
function keyAct(
  key: string,
  { job, picked, editable }: { job: boolean; picked: boolean; editable: boolean },
): 'stop' | 'let_go' | 'remove' | null {
  if (key === 'Escape') return job ? 'stop' : picked ? 'let_go' : null;
  const removes = key === 'Delete' || key === 'Backspace';
  return removes && editable && picked && !job ? 'remove' : null;
}

/**
 * The Objects step's keys on a desktop (`T-M05-003`, chunk 6): Esc stops the job in hand, else lets
 * go of the picked thing (a panel closes on its own Esc first); Delete or Backspace removes it.
 */
export function useObjectsKeys(objects: StudioScreen['objects'], editable: boolean): void {
  const { here, moves, state } = objects;
  const job = state.job !== null;
  const picked = state.picked !== null;
  const panel = state.panel !== null;
  useEffect(() => {
    if (!here) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || inField(event.target) || panel) return;
      const act = keyAct(event.key, { job, picked, editable });
      if (act === null) return;
      event.preventDefault();
      if (act === 'stop') moves.stop();
      else if (act === 'let_go') moves.pick(null);
      else moves.remove();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [here, moves, job, picked, panel, editable]);
}
