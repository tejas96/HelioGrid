import {
  type SteelStepEvent,
  type SteelStepState,
  steelHandsTakenBack,
  steelRemoved,
} from '@heliogrid/domain';
import type { PanelsCommit } from './panels-commit';
import type { SteelRowsMoves } from './steel-rows-moves-view';

/**
 * All steel, row by row, and many rows at once (`T-M05-005`, `E11`, `E12`, §14 row 73): a tap lights a
 * row, ticks pick rows, *Change them* opens the row's sheet for every picked row — one change goes to
 * each as its own hand, one Undo — and *All automatic* takes every hand back after its question.
 */
export function steelManyMoves(context: {
  readonly state: SteelStepState;
  readonly dispatch: (event: SteelStepEvent) => void;
  readonly commit: PanelsCommit;
  readonly editable: boolean;
  readonly light: (table: number | null) => void;
}): Pick<
  SteelRowsMoves,
  'openRows' | 'lightRow' | 'pickRows' | 'changeThem' | 'allAutomatic' | 'keepOwn' | 'noSteel'
> {
  const { state, dispatch } = context;
  return {
    openRows: () => {
      context.light(null);
      dispatch({ type: 'open_rows' });
    },
    lightRow: (table) => context.light(table),
    pickRows: (tables) =>
      dispatch({ type: 'pick_rows', rows: tables === null ? null : [...new Set(tables)] }),
    changeThem: () => {
      const [first] = state.picked ?? [];
      if (first !== undefined && context.editable)
        dispatch({ type: 'open_row', row: first, from: 'rows' });
    },
    allAutomatic: () => {
      if (context.editable) context.commit(steelHandsTakenBack);
    },
    keepOwn: (keep) => dispatch({ type: 'keep_own', keep }),
    // One Undo brings the steel back (§14 row 127).
    noSteel: () => {
      if (context.editable) context.commit(steelRemoved);
    },
  };
}
