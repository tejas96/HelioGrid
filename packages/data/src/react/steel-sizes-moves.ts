import {
  type SteelPick,
  type SteelStepEvent,
  type SteelStepState,
  type StudioDocument,
  steelRowNumberSet,
} from '@heliogrid/domain';
import type { SteelMade } from '@heliogrid/domain/studio-kernel';
import type { PanelsCommit } from './panels-commit';
import { steelPickEvent } from './steel-joints-of';
import { rowNumberFree } from './steel-number-of';
import type { SteelSizesMoves } from './steel-sizes-view';

/**
 * Made each render and kept stable by the caller (`useStableMoves`), so each reads the newest state.
 * A number writes the row's own `hand` through the step's one commit.
 */
export function steelSizesMoves(context: {
  readonly state: SteelStepState;
  readonly dispatch: (event: SteelStepEvent) => void;
  readonly commit: PanelsCommit;
  readonly editable: boolean;
  /** The design now, and the steel its marks were read off. */
  readonly document: () => StudioDocument | null;
  readonly made: SteelMade | null;
}): SteelSizesMoves {
  const { dispatch, state, made } = context;
  const pickPart = (pick: SteelPick | null) => {
    if (pick !== null) dispatch(steelPickEvent(pick));
    else if (state.foot?.kind === 'part') dispatch({ type: 'close' });
  };
  return {
    pickPart,
    openSize: (opens) => {
      if (opens === null) return;
      if ('pick' in opens) {
        pickPart(opens.pick);
        return;
      }
      if (context.editable && rowNumberFree(context.document(), made, opens.row))
        dispatch({ type: 'open_number', row: opens.row, number: opens.number });
    },
    setNumber: (metres) => {
      const foot = state.foot;
      const row = foot?.kind === 'number' ? made?.rows[foot.row]?.rows[0] : undefined;
      if (foot?.kind !== 'number' || row === undefined || !context.editable) return;
      context.commit((now) => steelRowNumberSet(now, row, foot.number, metres));
    },
  };
}
