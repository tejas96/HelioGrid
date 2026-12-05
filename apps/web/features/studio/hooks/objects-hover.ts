'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import { type PointerEvent, type RefObject, useEffect, useRef } from 'react';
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

/** A press that moves less than this, in CSS pixels, is a tap; more drags the thing held. */
const DRAG_PX = 6;

/**
 * A press on the picked thing drags it (`T-M05-003`, frame 10), by mouse or by finger, in 3D or
 * from above: the camera holds still while it is held, and one release keeps it, one Undo step. A
 * press that never moves is a tap. Each part returns `true` when the press was the drag's.
 */
export function useObjectsDrag(
  studio: Pick<StudioScreen, 'objects'>,
  drive: RefObject<StudioDrive | null>,
) {
  const held = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const { moves, here } = studio.objects;
  const sightOf = (x: number, y: number) => (heightM: number) =>
    drive.current?.groundAt(x, y, heightM) ?? null;
  const letGo = () => {
    held.current = null;
    drive.current?.hold(false);
  };
  return {
    down: (event: PointerEvent<HTMLDivElement>): boolean => {
      if (!here || !event.nativeEvent.isTrusted || event.button !== 0 || !event.isPrimary) {
        return false;
      }
      if (!moves.grab(sightOf(event.clientX, event.clientY))) return false;
      // Before the camera hears the press: it holds still, and the holder keeps the pointer.
      drive.current?.hold(true);
      event.currentTarget.setPointerCapture(event.pointerId);
      held.current = { x: event.clientX, y: event.clientY, moved: false };
      return true;
    },
    move: (event: PointerEvent<HTMLDivElement>): boolean => {
      const press = held.current;
      if (press === null) return false;
      if (!press.moved && Math.hypot(event.clientX - press.x, event.clientY - press.y) > DRAG_PX) {
        press.moved = true;
      }
      if (press.moved) moves.dragTo(sightOf(event.clientX, event.clientY));
      return true;
    },
    /** `true` when a drag ended here; a press that never moved goes on as a tap. */
    up: (): boolean => {
      const press = held.current;
      if (press === null) return false;
      letGo();
      if (press.moved) moves.drop();
      else moves.dropCancel();
      return press.moved;
    },
    cancel: () => {
      if (held.current === null) return;
      letGo();
      moves.dropCancel();
    },
  };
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
