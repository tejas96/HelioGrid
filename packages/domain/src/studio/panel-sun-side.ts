import type { GroundPoint } from './ground';
import { alongOf, backOf, fillFrame, groundAt } from './panel-fill-ground';
import type { PanelLie } from './panel-layout';
import { turnOn } from './panel-offers-ask';
import type { PanelRoom } from './panel-room';
import type { RoomBlock } from './panel-room-blocks';
import type { WinterGap } from './panel-winter-gap';

/**
 * The sun side of a thing that needs the sun itself, a water heater (`T-M05-004`): no row offered stands
 * where its shade would reach the thing at midwinter.
 */

const QUARTER_DEG = 90;

/**
 * The ground before a thing that needs the sun, for a row whose high edge stands `riseM` over the roof:
 * from its middle to the winter gap past its front, and as far to each side as the shade swings from
 * morning to afternoon. `turnDeg`: the way to the sun that the roof's rows run square to.
 */
function sunSideOf(
  ring: readonly GroundPoint[],
  riseM: number,
  turnDeg: number,
  gap: WinterGap,
): readonly GroundPoint[] {
  const frame = fillFrame(turnDeg);
  const us = ring.map((at) => alongOf(frame, at));
  const vs = ring.map((at) => backOf(frame, at));
  const [from, to, front] = [Math.min(...us), Math.max(...us), Math.min(...vs)];
  const middle = (front + Math.max(...vs)) / 2;
  const far = front - gap(riseM, turnDeg);
  return [
    groundAt(frame, from, middle),
    groundAt(frame, to, middle),
    groundAt(frame, to + gap(riseM, turnDeg + QUARTER_DEG), far),
    groundAt(frame, from - gap(riseM, turnDeg - QUARTER_DEG), far),
  ];
}

/** What the sun side is read from. */
interface SunWork {
  readonly input: Parameters<typeof turnOn>[0];
  readonly winterGap: WinterGap;
}

/**
 * The ground a flat roof's rows keep off by their high edge, so they shade nothing that needs the sun, each
 * with its gap. Rows that look east or west keep it square to the house.
 */
export function sunSidesOn(
  { input, winterGap }: SunWork,
  room: PanelRoom,
  lie: PanelLie,
  flatOn: boolean,
): (highM: number) => readonly (RoomBlock & { readonly gapM: number })[] {
  const things = room.side === null ? room.blocks.filter(({ sunRing }) => sunRing) : [];
  if (things.length === 0) return () => [];
  const turnDeg = turnOn(input, room, lie === 'east_west' ? 'house' : lie, flatOn);
  return (highM) =>
    things.map(({ sunRing = [], ...thing }) => ({
      ...thing,
      ring: sunSideOf(sunRing, highM, turnDeg, winterGap),
      gapM: winterGap(highM, turnDeg),
    }));
}
