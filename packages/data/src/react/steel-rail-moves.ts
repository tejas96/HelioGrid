import {
  type RailSpacing,
  type SteelMarketFacts,
  type SteelStepEvent,
  steelRailSpacingSet,
} from '@heliogrid/domain';
import type { PanelsCommit } from './panels-commit';
import type { SteelRailMoves, SteelRailsView } from './steel-rails-view';

export function steelRailMoves(context: {
  readonly dispatch: (event: SteelStepEvent) => void;
  readonly commit: PanelsCommit;
  readonly rails: () => SteelRailsView | null;
  readonly facts: SteelMarketFacts;
}): SteelRailMoves {
  const { dispatch, commit, rails, facts } = context;
  const set = (change: RailSpacing) => {
    const now = rails();
    if (now !== null) commit((at) => steelRailSpacingSet(at, now.frame, change, facts.rules));
  };
  return {
    openRails: (pick) => dispatch({ type: 'open_rails', pick, from: null }),
    railMiddle: (metres) => set({ everyM: metres }),
    railEdges: (metres) => set({ edgeM: metres }),
    railSame: () => set({ edgeM: null }),
  };
}
