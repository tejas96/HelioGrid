import type { SteelJoint } from './steel';
import type { PartScope, SteelPick, StructureFoot } from './steel-foot';

/**
 * The Structure step's state for the changes by hand to rows, joints and feet (`T-M05-005`): which sheet stands at the foot and on what scope,
 * the rows ticked in All steel, the slab joints said to be elsewhere, and whether the card's yes keeps
 * the rows changed by hand. `steel-step.ts` hands these events here.
 */

export interface SteelHandState {
  readonly foot: StructureFoot | null;
  /** Rows ticked in All steel, by table; `null`: the list picks one row at a time. */
  readonly picked: readonly number[] | null;
  /** Slab joints a person said a row's split is not for (*The joint is not here*), by key. */
  readonly notHere: readonly string[];
  /** The card's yes keeps each row's own changes; off, it takes them back with the new steel. */
  readonly keepOwn: boolean;
}

export type SteelHandEvent =
  /** A row's sheet: from a tap on the row, or from All steel. */
  | { readonly type: 'open_row'; readonly row: number; readonly from: 'rows' | null }
  /** A joint's bolts; one bolt of it to change, or back to them all with `null`. */
  | { readonly type: 'open_joint'; readonly pick: SteelPick }
  | { readonly type: 'open_bolt'; readonly joint: SteelJoint | null }
  /** What a leg stands on. */
  | { readonly type: 'open_feet'; readonly pick: SteelPick }
  /** All steel, and rows ticked in it; `null` leaves the ticks. */
  | { readonly type: 'open_rows' }
  | { readonly type: 'pick_rows'; readonly rows: readonly number[] | null }
  /** A floor's fall to its drain. */
  | { readonly type: 'open_slope'; readonly roof: string }
  /** More, *Lightning rod*: the rod on its own foot. */
  | { readonly type: 'open_rod'; readonly id: string }
  /** A picked rail's supports. */
  | { readonly type: 'open_rails'; readonly pick: SteelPick }
  /** *Keep the rows I changed* on the card that changes the steel. */
  | { readonly type: 'keep_own'; readonly keep: boolean }
  /** *The joint is not here*: that slab joint's split is offered no more this time. */
  | { readonly type: 'not_here'; readonly key: string };

/**
 * The sheet at the foot on another scope; a row's sheet and a row's height have no part. The same
 * state where nothing changes.
 */
export function withScope<State extends SteelHandState>(state: State, scope: PartScope): State {
  const { foot } = state;
  if (foot === null || !('scope' in foot) || foot.scope === scope) return state;
  if (foot.kind === 'row' || (foot.kind === 'leg' && foot.sheet === 'height'))
    return scope === 'part' ? state : { ...state, foot: { ...foot, scope } };
  return { ...state, foot: { ...foot, scope } };
}

/** A sheet opened at the foot. */
const opened = <State extends SteelHandState>(state: State, foot: StructureFoot): State => ({
  ...state,
  foot,
});

/** The state after one of these events; the same object where nothing changed. */
export function steelHandAfter<State extends SteelHandState>(
  state: State,
  event: SteelHandEvent,
): State {
  switch (event.type) {
    case 'open_row':
      return opened(state, { kind: 'row', row: event.row, scope: 'row', from: event.from });
    case 'open_joint':
      return opened(state, { kind: 'joint', pick: event.pick, scope: 'part', bolt: null });
    case 'open_bolt':
      return state.foot?.kind === 'joint' && state.foot.bolt !== event.joint
        ? opened(state, { ...state.foot, bolt: event.joint })
        : state;
    case 'open_feet':
      return opened(state, { kind: 'feet', pick: event.pick, scope: 'part' });
    case 'open_rows':
      return { ...state, foot: { kind: 'rows' }, picked: null };
    case 'pick_rows':
      return { ...state, picked: event.rows };
    case 'open_slope':
      return opened(state, { kind: 'slope', roof: event.roof });
    case 'open_rod':
      return opened(state, { kind: 'rod', id: event.id });
    case 'open_rails':
      return opened(state, { kind: 'rails', pick: event.pick });
    case 'keep_own':
      return state.keepOwn === event.keep ? state : { ...state, keepOwn: event.keep };
    case 'not_here':
      return state.notHere.includes(event.key)
        ? state
        : { ...state, notHere: [...state.notHere, event.key] };
  }
}
