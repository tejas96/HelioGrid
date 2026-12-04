import type { TagRoom } from '@heliogrid/domain';

/**
 * A round side's length sits on its spot's middle (the pencil plan's 4.4), nudged to stand whole
 * inside the room the other tags keep to: across, and down from the top.
 */
export function keepCurveTagsIn(
  layer: HTMLElement,
  room: TagRoom,
  laidAt: (node: HTMLElement) => { x: number; y: number } | undefined,
): void {
  for (const tag of layer.querySelectorAll<HTMLElement>('.hg-roof-at > .hg-roof-curve-len')) {
    const spot = tag.parentElement === null ? undefined : laidAt(tag.parentElement);
    if (spot === undefined) continue;
    const half = tag.offsetWidth / 2;
    const x = Math.min(Math.max(spot.x, room.left + half), room.right - half);
    const down = Math.max(0, room.top + tag.offsetHeight / 2 - spot.y);
    tag.style.setProperty('--hg-tag-nudge', `${x - spot.x}px`);
    tag.style.setProperty('--hg-tag-nudge-y', `${down}px`);
  }
}
