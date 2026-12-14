import {
  type GroundPoint,
  groundWayOf,
  type PanelRow,
  panelToggled,
  type RowHand,
  type RowStop,
  rowEndPulled,
  rowLocked,
  rowMovedTo,
  rowReplaced,
  rowSplit,
  snapReachM,
} from '@heliogrid/domain';
import {
  type HandReady,
  type RowHeld,
  rowAtDistance,
  rowCopyFree,
  rowDistancesOf,
  rowPulling,
  rowQuartered,
  rowRaisedAt,
  rowSlid,
  rowTurning,
} from '@heliogrid/domain/studio-kernel';
import { aKey } from '../client/creation-key';
import { panelHitOf, panelNear, sightMeets } from './panel-hit';
import type { PanelRowShown } from './panel-row-shown';
import type { HeldRow, RowHandInput } from './row-hand-held';
import type { RowGrip, RowMoves, RowSight } from './row-hand-view';
import type { RowNumberMoves } from './row-numbers-view';

interface HandContext {
  readonly input: RowHandInput;
  readonly ready: HandReady | null;
  /** The row as the hand has it now, set in the same event as the state. */
  readonly held: { readonly current: HeldRow | null };
  readonly setHeld: (held: HeldRow | null) => void;
  readonly wanted: { current: GroundPoint | null };
  readonly stands: readonly PanelRowShown[];
  readonly flat: boolean;
}

/** Its ends and itself may be pulled; with − and + on its panels a press is theirs. */
const grips = (mode: RowHand['mode'] | undefined) => mode === 'row' || mode === 'numbers';

const UP: HeldRow['normal'] = [0, 0, 1];
const DEGREES = 180 / Math.PI;
/** An arrow key moves the row this far, and with Shift this far, in metres. */
const NUDGE_M = 0.1;
const NUDGE_FINE_M = 0.01;

const bearing = (from: GroundPoint, to: GroundPoint): number =>
  Math.atan2(to.east - from.east, to.north - from.north) * DEGREES;

/** What the hand does on the model with a row, and the acts of its bar (`T-M05-004`, S23 to S27). */
export function rowHandMoves(context: HandContext): {
  readonly moves: Omit<RowMoves, keyof RowNumberMoves>;
  /** A tap on the model; `false` where it lies on no row and none was in hand. */
  readonly tapped: (sight: RowSight, near: readonly RowSight[]) => boolean;
} {
  const { input, ready, held, setHeld, wanted, stands, flat } = context;
  const { hand, dispatch, commit, editable, here, free } = input;
  const row = ready?.row ?? null;
  const says = (stop: RowStop | null) => dispatch({ type: 'row_stop', stop });
  /** The row as it is now, in its place; `false`: nothing changed. */
  const keep = (next: readonly PanelRow[]): boolean =>
    row !== null && commit((now) => rowReplaced(now, row.id, next));
  /** A change that fits, kept; one that does not, refused with its reason. */
  const keepHeld = (next: RowHeld): void => {
    says(next.stop);
    if (next.row !== row) keep([next.row]);
  };
  /** Nothing is done to a row a person locked, but to free it. */
  const open = (act: (at: HandReady) => void): void => {
    if (ready === null || !editable) return;
    if (ready.row.locked === true) says({ why: 'locked', with: null });
    else act(ready);
  };
  const pointOf = (at: Pick<HeldRow, 'from' | 'normal'>, sight: RowSight): GroundPoint | null =>
    flat ? sight(0) : sightMeets(sight, at.from, at.normal);

  const grab = (grip: RowGrip, sight: RowSight, near: readonly RowSight[]): boolean => {
    if (!here || !editable || !free || ready === null || !grips(hand?.mode)) return false;
    const shown = stands.find(({ id }) => id === ready.row.id);
    if (shown === undefined) return false;
    if (grip === 'move' && panelNear([shown], sight, near, flat) === null) return false;
    const [panel] = shown.model.panels;
    if (panel === undefined) return false;
    const side = shown.model.sides[panel.side];
    const normal: HeldRow['normal'] =
      ready.sloped && side !== undefined
        ? [side.normal.east, side.normal.north, side.normal.up]
        : UP;
    const at = pointOf({ from: panel.at, normal }, sight);
    if (at === null) return false;
    setHeld({
      ...{ grip, row: ready.row, lines: [], stop: null, normal, wanted: ready.row.at },
      from: { ...at, up: panel.at.up },
    });
    return true;
  };

  /** The row as the hand asks for it at a point; `null` for one a person locked. */
  const heldAt = (now: HeldRow, at: GroundPoint, reachM: number): HeldRow => {
    if (ready === null) return now;
    if (ready.row.locked === true) return { ...now, stop: { why: 'locked', with: null } };
    const by = { east: at.east - now.from.east, north: at.north - now.from.north };
    if (now.grip === 'move') {
      const to = { east: ready.row.at.east + by.east, north: ready.row.at.north + by.north };
      return { ...now, ...rowSlid(ready, now.row, to, reachM), wanted: to };
    }
    if (now.grip === 'turn') {
      const shown = stands.find(({ id }) => id === ready.row.id);
      const [panel] = shown?.model.panels ?? [];
      if (shown === undefined || panel === undefined) return now;
      const middle = middleOf(shown);
      const turned = ready.row.turnDeg + bearing(middle, at) - bearing(middle, now.from);
      return { ...now, ...rowTurning(ready, now.row, turned) };
    }
    const { along } = ready.round.axes;
    const pitch = ready.lay.size.alongM + ready.lay.gapM;
    const out =
      ((by.east * along.east + by.north * along.north) / pitch) * (now.grip === 'last' ? 1 : -1);
    return { ...now, ...rowPulling(ready, now.grip, Math.round(out)) };
  };

  const moves: Omit<RowMoves, keyof RowNumberMoves> = {
    pickRow: (id) => dispatch({ type: 'pick_row', row: id }),
    over: (sight) => {
      const hit = here && editable && free ? panelHitOf(stands, sight, flat) : null;
      if (hit === null) return null;
      return hit.row === hand?.row ? 'held' : 'other';
    },
    grab,
    dragTo: (sight, scale) => {
      const now = held.current;
      const at = now === null ? null : pointOf(now, sight);
      const reachM = scale === undefined ? 0 : snapReachM(scale.metresPerPixel, scale.touch);
      if (now !== null && at !== null) setHeld(heldAt(now, at, reachM));
    },
    drop: (keeps) => {
      const now = held.current;
      setHeld(null);
      if (now === null || !keeps) return;
      wanted.current = now.wanted;
      const changed = now.row !== row && keep([now.row]);
      if (changed && now.grip === 'move') dispatch({ type: 'row_moved' });
      says(now.stop);
    },
    nudge: (screenEast, screenNorth, turn, fine) => {
      if (!here || !editable || !free || ready === null || hand?.mode !== 'row') return false;
      open((at) => {
        const by = fine ? NUDGE_FINE_M : NUDGE_M;
        const way = groundWayOf(screenEast, screenNorth, turn);
        const to = {
          east: at.row.at.east + way.east * by,
          north: at.row.at.north + way.north * by,
        };
        const next = rowMovedTo(at.row, to);
        const stop = at.stops(next);
        wanted.current = next.at;
        says(stop);
        if (stop === null && keep([next])) dispatch({ type: 'row_moved' });
      });
      return true;
    },
    setMode: (mode) => dispatch({ type: 'row_mode', mode }),
    toggleSpot: (cell) =>
      open((at) => {
        const next =
          typeof cell === 'number'
            ? panelToggled(at.row, at.lay, cell)
            : rowEndPulled(at.row, at.lay, cell, 1);
        if (next === null) {
          if (keep([])) dispatch({ type: 'pick_row', row: null });
          return;
        }
        const stop = at.stops(next);
        says(stop);
        if (stop === null) keep([next]);
      }),
    quarterTurn: () => open((at) => keepHeld(rowQuartered(at))),
    copyRow: () => {
      if (ready === null || !editable) return;
      const id = aKey();
      const copy = rowCopyFree(ready, id);
      if (copy === null) says({ why: 'no_room', with: null });
      else if (keep([ready.row, copy])) dispatch({ type: 'pick_row', row: id });
    },
    splitRow: () => open((at) => void keep(rowSplit(at.row, at.lay, aKey()))),
    lockRow: (locked) => {
      if (row === null || !editable) return;
      says(null);
      keep([rowLocked(row, locked)]);
    },
    deleteRow: () =>
      open(() => {
        if (keep([])) dispatch({ type: 'pick_row', row: null });
      }),
    otherPanel: () =>
      open((at) => dispatch({ type: 'open_picker', picked: kindKeyOf(at), row: at.row.id })),
    raiseOver: () =>
      open((at) => {
        const thing = hand?.stop?.with ?? null;
        const asked = wanted.current;
        const raised =
          thing === null || asked === null ? null : rowRaisedAt(at, at.row, asked, thing);
        if (raised === null) return;
        says(null);
        keep([raised]);
      }),
    stopSeen: () => says(null),
    openSide: (side) => dispatch({ type: 'row_side', side }),
    setSide: (metres) =>
      open((at) => {
        const side = rowDistancesOf(at.round, at.row.at).find((each) => each.side === hand?.typing);
        dispatch({ type: 'row_side', side: null });
        if (side === undefined) return;
        const next = rowMovedTo(at.row, rowAtDistance(at.row.at, side, metres));
        const stop = at.stops(next);
        wanted.current = next.at;
        says(stop);
        if (stop === null) keep([next]);
      }),
  };
  const tapped = (sight: RowSight, near: readonly RowSight[]): boolean => {
    if (!editable || !free) return true;
    const on = panelHitOf(stands, sight, flat);
    if (on !== null && on.row === hand?.row && hand.mode === 'panels') {
      moves.toggleSpot(on.cell);
      return true;
    }
    const hit = panelNear(stands, sight, near, flat);
    if (hit === null && hand === null) return false;
    dispatch({ type: 'pick_row', row: hit?.row ?? null });
    return true;
  };
  return { moves, tapped };
}

/** The middle of a row's panels as they are drawn. */
function middleOf({ model }: PanelRowShown): GroundPoint {
  const count = model.panels.length;
  const sum = model.panels.reduce(
    (all, { at }) => ({ east: all.east + at.east, north: all.north + at.north }),
    { east: 0, north: 0 },
  );
  return { east: sum.east / count, north: sum.north / count };
}

/** The row's panel as the picker names it: its catalog item, else its own id. */
const kindKeyOf = ({ design, row }: HandReady): string | null => {
  const kind = design.document.panels?.kinds.find(({ id }) => id === row.kind);
  return kind === undefined ? null : (kind.item ?? kind.id);
};
