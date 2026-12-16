import {
  type GroundPoint,
  type WalkId,
  walkChanged,
  walkCornerAdded,
  walkNearestOn,
  walkPointMoved,
  walkRemoved,
  walkSplit,
} from '@heliogrid/domain';
import { edgeChanged, endChanged, lifelineSet } from './steel-walks-changes';
import type { WalksMovesContext } from './steel-walks-page';
import type { WalksMoves, WalksSheet } from './steel-walks-view';

/**
 * A walkway's path by hand, and the line at the top (`T-M05-005`, §7.6, `K06`, `K07`): a point pressed,
 * pulled and let go (one Undo), or put back; a corner added; a split with its piece; the walkway taken
 * away with its lifeline; *Add a rail* and × on the line.
 */
export function walkShapeMovesOf(
  c: WalksMovesContext,
  sheetWalk: WalkId | null,
  toSheet: (sheet: WalksSheet | null) => void,
): Pick<
  WalksMoves,
  | 'press'
  | 'pull'
  | 'letGo'
  | 'putBack'
  | 'pointTo'
  | 'cornerAdd'
  | 'split'
  | 'piece'
  | 'remove'
  | 'addRail'
  | 'hideLine'
> {
  const walks = c.document?.steel?.walks ?? [];
  return {
    press: (index) => c.set((page) => ({ ...page, at: index, splitting: false })),
    pull: (index, to) => c.set((page) => ({ ...page, at: index, pulling: { index, to } })),
    letGo: () => {
      const pulling = c.page.pulling;
      c.set((page) => ({ ...page, pulling: null }));
      if (pulling === null || sheetWalk === null) return;
      c.commit((now) => walkPointMoved(now, sheetWalk, pulling.index, pulling.to));
    },
    putBack: () => c.set((page) => ({ ...page, pulling: null })),
    pointTo: (index, to) => {
      if (sheetWalk !== null) c.commit((now) => walkPointMoved(now, sheetWalk, index, to));
    },
    cornerAdd: () => {
      if (sheetWalk === null) return;
      const walk = walks.find((one) => one.id === sheetWalk);
      if (walk === undefined) return;
      const after = Math.min(Math.max(0, c.page.at ?? 0), walk.line.length - 2);
      c.commit((now) => walkCornerAdded(now, sheetWalk, after));
    },
    split: () => c.set((page) => ({ ...page, splitting: true })),
    piece: (piece) => {
      if (sheetWalk === null) return;
      const walk = walks.find((one) => one.id === sheetWalk);
      if (walk === undefined) return;
      const at = c.page.at;
      const inner = at !== null && at > 0 && at < walk.line.length - 1;
      const middle = (() => {
        const a = walk.line[0] as GroundPoint;
        const b = walk.line[walk.line.length - 1] as GroundPoint;
        return { east: (a.east + b.east) / 2, north: (a.north + b.north) / 2 };
      })();
      const point = inner ? (walk.line[at] as GroundPoint) : walkNearestOn(walk.line, middle).at;
      c.commit((now) => walkSplit(now, sheetWalk, point, piece)?.document ?? null);
      c.set((page) => ({ ...page, splitting: false }));
    },
    remove: () => {
      if (sheetWalk === null) return;
      const done = c.commit((now) => {
        const freed = lifelineSet(now, sheetWalk, false) ?? now;
        return walkRemoved(freed, sheetWalk);
      });
      if (done) toSheet({ kind: 'offers' });
    },
    addRail: () => {
      const line = c.line;
      if (line?.kind !== 'no_rail') return;
      const { side, walk } = line;
      c.commit((now) =>
        walkChanged(now, walk, (one) =>
          side === 'left' || side === 'right'
            ? edgeChanged(one, side, 'rail')
            : endChanged(one, side, true),
        ),
      );
    },
    hideLine: () => {
      const line = c.line;
      if (line === null || line.kind === 'legs') return;
      const key = line.kind === 'no_rail' ? `${line.walk}:${line.side}` : `${line.walk}:rule`;
      c.set((page) => ({ ...page, hidden: key }));
    },
  };
}
