import type { RoofOfferSide } from './panel-layout';
import { quadMiddle } from './panel-quads';
import type { PanelRoom } from './panel-room';

/**
 * The sides of a sloped roof as its card shows them (`T-M05-004`, S12): each with what its own
 * direction and slope make of the best plane's year, and whether it starts on. Direction alone decides
 * that; shade has its own limit and is never mixed in.
 */

/** A point inside a side: how a design names one that a person turned off. */
export function sidePoint(room: PanelRoom): { readonly east: number; readonly north: number } {
  const widest = [...room.usable].sort((a, b) => b.length - a.length)[0] ?? [];
  return quadMiddle(widest);
}

/** A side of a roof with the panels that fit on it. */
export interface SideLaid {
  readonly room: PanelRoom;
  readonly fits: number;
}

/** Each side of one roof; `off`: the sides a person turned off, or `null` to start by the sun. */
export function sidesOf(
  laid: readonly SideLaid[],
  shareOf: (tiltDeg: number, facingDeg: number) => number,
  limitPercent: number,
  off: ((room: PanelRoom) => boolean) | null,
): readonly RoofOfferSide[] {
  const shares = laid.map(({ room }) => shareOf(room.ground.slopeDeg, room.ground.downDeg));
  // The best side is the best that can hold a panel: one too narrow for any is no measure.
  const best = Math.max(0, ...shares.filter((_, i) => (laid[i]?.fits ?? 0) > 0));
  return laid.map(({ room, fits }, i): RoofOfferSide => {
    const share = shares[i] as number;
    return {
      side: room.side ?? 0,
      at: sidePoint(room),
      slopeDeg: room.ground.slopeDeg,
      facingDeg: room.ground.downDeg,
      share,
      fits,
      off: off === null ? share < (best * limitPercent) / 100 - 1e-9 : off(room),
    };
  });
}
