import type { PanelFaultWhy } from './panels-cut';

/**
 * The row a person has in hand in the Panels step (`T-M05-004`, S23 to S27): which one, what the hand
 * does with it, and why it last stopped. The row itself, as it is dragged, is the hook's.
 */

/** Where a dragged row's distance is read: the sides of the row, as its low edge looks. */
export type RowSideKey = 'left' | 'right' | 'front' | 'back';

/** Why a row went no further: what stands there, by id. */
export interface RowStop {
  /** `no_room`: no free place for what was asked; `fewer`: not all of its panels fit there. */
  readonly why: PanelFaultWhy | 'locked' | 'no_room' | 'fewer';
  readonly with: string | null;
}

export interface RowHand {
  /** The row picked, by id. */
  readonly row: string;
  /** `row`: its bar stands at the foot; `panels`: each of its panels has its − and +. */
  readonly mode: 'row' | 'panels';
  /** It was moved here: its four distances show, and a tap on one types it. */
  readonly measured: boolean;
  /** The side whose distance is typed in its box; `null` with none open. */
  readonly typing: RowSideKey | null;
  readonly stop: RowStop | null;
}

export type RowHandEvent =
  | { readonly type: 'pick_row'; readonly row: string | null }
  | { readonly type: 'row_mode'; readonly mode: RowHand['mode'] }
  /** The row was moved by hand: its distances show. */
  | { readonly type: 'row_moved' }
  | { readonly type: 'row_side'; readonly side: RowSideKey | null }
  /** It went no further; `null`: the reason is seen, or it moves again. */
  | { readonly type: 'row_stop'; readonly stop: RowStop | null };

const FRESH: Omit<RowHand, 'row'> = { mode: 'row', measured: false, typing: null, stop: null };

/** The hand after an event of its own; the same object where nothing changed. */
export function rowHandAfter(hand: RowHand | null, event: RowHandEvent): RowHand | null {
  if (event.type === 'pick_row') {
    if (event.row === null) return null;
    return hand?.row === event.row ? hand : { row: event.row, ...FRESH };
  }
  if (hand === null) return null;
  switch (event.type) {
    case 'row_mode':
      return { ...hand, mode: event.mode, measured: false, typing: null, stop: null };
    case 'row_moved':
      return { ...hand, measured: true, typing: null };
    case 'row_side':
      return { ...hand, typing: event.side };
    case 'row_stop':
      return hand.stop === event.stop ? hand : { ...hand, stop: event.stop };
  }
}

const ROW_EVENTS: ReadonlySet<string> = new Set([
  'pick_row',
  'row_mode',
  'row_moved',
  'row_side',
  'row_stop',
] satisfies RowHandEvent['type'][]);

export const isRowHandEvent = (event: { readonly type: string }): event is RowHandEvent =>
  ROW_EVENTS.has(event.type);
