import { objectSizeHandles, type StudioScreen } from '@heliogrid/data/react';
import type { GroundPoint, HandleCorner, ThingFrame } from '@heliogrid/domain';
import type { PointerEvent } from 'react';
import type { StudioDrive } from '../components/camera-drive';
import { onThing, onTurnHandle, turnHandleOf } from '../components/objects-turn-handle';
import { pointerScaleAt } from '../snap-reach';

/**
 * The picked thing's handles in the top view, as a press finds them (`useObjectsDrag`): the turn
 * knob, and the size handles at its corners (`objectSizeHandles`).
 */

/**
 * A press on the picked thing's turn handle, in the top view, by a person who may change the
 * design: the thing's middle it turns round; `null` for any other press.
 */
export function turnPressed(
  studio: Pick<StudioScreen, 'objectsDrawn' | 'editing'>,
  drive: StudioDrive | null,
  event: PointerEvent<HTMLDivElement>,
): { readonly middle: GroundPoint } | null {
  if (drive === null || !drive.flat || studio.editing.kind !== 'editor') return null;
  const { clientX: x, clientY: y } = event;
  const touch = event.pointerType !== 'mouse';
  const at = drive.groundAt(x, y, 0);
  const scale = pointerScaleAt(drive, x, y, touch);
  if (at === null || scale === undefined) return null;
  const turn = turnHandleOf(studio.objectsDrawn.shown, scale.metresPerPixel);
  if (turn === null) return null;
  // A press on the thing itself moves it, however far out the handle's reach goes when zoomed out.
  if (onThing(turn, at)) return null;
  return onTurnHandle(turn.handle, at, scale.metresPerPixel, touch) ? turn : null;
}

/** Inside the thing, a press within its smaller side over this many from a corner takes the handle. */
const CORNER_PARTS = 3;

/** A size handle held: the thing as it stood when pressed, and which corner (`null`: the rim). */
export interface SizePress {
  readonly frame: ThingFrame;
  readonly corner: HandleCorner | null;
}

/**
 * A press on one of the picked thing's size handles, in the top view, by a person who may change
 * the design (`sizeHandlesOf`): the thing as it stood, and the handle's corner; `null` for any
 * other press. A press reaches a handle as far as it reaches the turn knob.
 */
export function sizePressed(
  studio: Pick<StudioScreen, 'objects' | 'objectsDrawn' | 'editing'>,
  drive: StudioDrive | null,
  event: PointerEvent<HTMLDivElement>,
): SizePress | null {
  if (drive === null || !drive.flat || studio.editing.kind !== 'editor') return null;
  if (studio.objects.picked?.found !== false) return null;
  const { clientX: x, clientY: y } = event;
  const touch = event.pointerType !== 'mouse';
  const at = drive.groundAt(x, y, 0);
  const scale = pointerScaleAt(drive, x, y, touch);
  const sizes = objectSizeHandles(studio.objectsDrawn.shown);
  if (at === null || scale === undefined || sizes === null) return null;
  const { frame } = sizes;
  // On the thing itself a press is the thing's (a drag), save right at a corner: a small thing a
  // handle's reach would cover whole stays a thing to drag.
  const inside = onThing(
    {
      handle: frame.at,
      middle: frame.at,
      half: { width: frame.width / 2, depth: frame.depth / 2 },
      turnDeg: frame.turnDeg,
    },
    at,
  );
  const corner = Math.min(frame.width, frame.depth) / CORNER_PARTS;
  const handle = sizes.handles.find(
    (each) =>
      onTurnHandle(each.at, at, scale.metresPerPixel, touch) &&
      (!inside || Math.hypot(at.east - each.at.east, at.north - each.at.north) <= corner),
  );
  return handle === undefined ? null : { frame, corner: handle.corner };
}
