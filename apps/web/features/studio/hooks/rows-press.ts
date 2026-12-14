'use client';
import { type RowGrip, type StudioScreen, typesText } from '@heliogrid/data/react';
import { type PointerEvent, type RefObject, useEffect, useRef } from 'react';
import type { StudioDrive } from '../components/StudioCameraRig';
import { pointerScaleAt } from '../snap-reach';
import { keyFieldOf } from './key-field';
import { sightsNear, sightThrough } from './map-sights';
import { useObjectsDrag } from './objects-hover';

/** A press that moves less than this, in CSS pixels, is a tap; more drags what it holds. */
const DRAG_PX = 6;

/** The handle a press lies on; `null` on the model itself. */
function gripOf(target: EventTarget | null): RowGrip | null {
  const mark = target instanceof Element ? target.closest<HTMLElement>('[data-row-grip]') : null;
  const grip = mark?.dataset.rowGrip;
  return grip === 'turn' || grip === 'first' || grip === 'last' ? grip : null;
}

/** A mark with an act of its own (a distance, a − or +): a press on it is never the row's. */
const onMark = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('[data-object-mark]') !== null;

/**
 * A press on the row in hand drags it, on its knob turns it, and on an end makes it longer or shorter
 * (`T-M05-004`, S23, S25, S26), by mouse or by finger, in the top view and in 3D: the camera holds
 * still while it is held, and one release keeps it, one Undo step. A press that never moves is a tap.
 * Each part returns `true` when the press was the row's.
 */
function useRowsDrag(studio: Pick<StudioScreen, 'panels'>, drive: RefObject<StudioDrive | null>) {
  const held = useRef<{ x: number; y: number; moved: boolean; pointer: number } | null>(null);
  const { here, row, rowMoves: moves } = studio.panels;
  const letGo = () => {
    held.current = null;
    drive.current?.hold(false);
  };
  return {
    down: (event: PointerEvent<HTMLDivElement>): boolean => {
      if (!here || row === null) return false;
      if (!event.nativeEvent.isTrusted || event.button !== 0 || !event.isPrimary) {
        return false;
      }
      const grip = gripOf(event.target);
      if (grip === null && onMark(event.target)) return false;
      const { clientX: x, clientY: y, pointerId: pointer } = event;
      const near = sightsNear(drive, x, y, event.pointerType !== 'mouse');
      if (!moves.grab(grip ?? 'move', sightThrough(drive, x, y), near)) return false;
      // A finger held still must never pick the page's words, nor open the phone's Copy menu.
      event.preventDefault();
      drive.current?.hold(true);
      event.currentTarget.setPointerCapture(pointer);
      held.current = { x, y, moved: false, pointer };
      return true;
    },
    move: (event: PointerEvent<HTMLDivElement>): boolean => {
      const press = held.current;
      const { clientX: x, clientY: y } = event;
      // A mouse over a row says what a press there does.
      if (press === null && here && event.pointerType === 'mouse' && event.buttons === 0) {
        const over = onMark(event.target) ? null : moves.over(sightThrough(drive, x, y));
        event.currentTarget.dataset.row = over ?? '';
      }
      if (press === null || event.pointerId !== press.pointer) return false;
      if (!press.moved && Math.hypot(x - press.x, y - press.y) > DRAG_PX) press.moved = true;
      if (!press.moved) return true;
      const scale = pointerScaleAt(drive.current, x, y, event.pointerType !== 'mouse');
      moves.dragTo(sightThrough(drive, x, y), scale);
      return true;
    },
    /** `true` when a drag ended here, or the press was on a mark; else it goes on as a tap. */
    up: (event: PointerEvent<HTMLDivElement>): boolean => {
      const press = held.current;
      if (press === null) return here && onMark(event.target);
      if (event.pointerId !== press.pointer) return true;
      letGo();
      moves.drop(press.moved);
      return press.moved;
    },
    cancel: (event?: PointerEvent<HTMLDivElement>) => {
      const press = held.current;
      if (press === null || (event !== undefined && event.pointerId !== press.pointer)) return;
      letGo();
      moves.drop(false);
    },
  };
}

/**
 * While a lifeline or an area is put on the roof (`T-M05-004`, S35), a press draws it from where it goes
 * down to where it is let go; the camera holds still. Each part returns `true` when the press was its.
 */
function useSafetyDrag(
  { panels }: Pick<StudioScreen, 'panels'>,
  drive: RefObject<StudioDrive | null>,
) {
  const held = useRef<number | null>(null);
  const { safetyMoves: moves } = panels;
  const letGo = (keeps: boolean) => {
    held.current = null;
    drive.current?.hold(false);
    moves.drawUp(keeps);
  };
  return {
    down: (event: PointerEvent<HTMLDivElement>): boolean => {
      if (panels.draw === null || event.button !== 0) return false;
      // A second finger is the map's: what the first one draws goes.
      if (held.current !== null) {
        letGo(false);
        return false;
      }
      const { clientX: x, clientY: y, pointerId } = event;
      if (!event.isPrimary || !moves.drawDown(sightThrough(drive, x, y))) return false;
      event.preventDefault();
      drive.current?.hold(true);
      event.currentTarget.setPointerCapture(pointerId);
      held.current = pointerId;
      return true;
    },
    move: (event: PointerEvent<HTMLDivElement>): boolean => {
      if (held.current !== event.pointerId) return false;
      moves.drawTo(sightThrough(drive, event.clientX, event.clientY));
      return true;
    },
    up: (event: PointerEvent<HTMLDivElement>): boolean => {
      if (held.current !== event.pointerId) return false;
      letGo(true);
      return true;
    },
    cancel: (event?: PointerEvent<HTMLDivElement>) => {
      if (held.current !== null && (event === undefined || event.pointerId === held.current)) {
        letGo(false);
      }
    },
  };
}

/** Delete and Backspace take the row in hand away (G18); a key typed in a field is that field's own. */
function useRowKeys({ panels, measure }: Pick<StudioScreen, 'panels' | 'measure'>): void {
  const { here, row, rowMoves: moves } = panels;
  const deletes = here && row !== null && row.mode === 'row' && row.holds === null && !measure.on;
  useEffect(() => {
    if (!deletes) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || typesText(keyFieldOf(event.target))) return;
      if (event.key !== 'Delete' && event.key !== 'Backspace') return;
      event.preventDefault();
      moves.deleteRow();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deletes, moves]);
}

/**
 * What a press on the model drags: the thing picked in the Objects step (`T-M05-003`, frame 10), or
 * the row in hand in the Panels step. Each part returns `true` when the press was one of theirs.
 */
export function useModelDrags(studio: StudioScreen, drive: RefObject<StudioDrive | null>) {
  const thing = useObjectsDrag(studio, drive);
  const row = useRowsDrag(studio, drive);
  const safety = useSafetyDrag(studio, drive);
  useRowKeys(studio);
  return {
    // While Measure runs nothing is taken in hand: Measure only looks.
    down: (event: PointerEvent<HTMLDivElement>) =>
      !studio.measure.on && (safety.down(event) || thing.down(event) || row.down(event)),
    move: (event: PointerEvent<HTMLDivElement>) =>
      safety.move(event) || thing.move(event) || row.move(event),
    up: (event: PointerEvent<HTMLDivElement>) =>
      safety.up(event) || thing.up(event) || row.up(event),
    cancel: (event?: PointerEvent<HTMLDivElement>) => {
      safety.cancel(event);
      thing.cancel(event);
      row.cancel(event);
    },
  };
}
