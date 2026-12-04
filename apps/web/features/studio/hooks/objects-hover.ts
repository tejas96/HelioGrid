'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import type { PointerEvent, RefObject } from 'react';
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
