import {
  type PanelFault,
  type PanelsStepEvent,
  panelsTakenOut,
  rowsRaised,
  type StudioDocument,
} from '@heliogrid/domain';
import { aKey } from '../client/creation-key';
import type { PanelsMoves } from './panels-screen-view';
import type { CutAsks, CutNow } from './use-panel-cut';

/** The ways out for panels that no longer fit (`T-M05-004`, S28): each is one change, one Undo step. */
export function cutMoves(context: {
  readonly dispatch: (event: PanelsStepEvent) => void;
  readonly commit: (make: (now: StudioDocument) => StudioDocument | null) => boolean;
  readonly faults: readonly PanelFault[];
  readonly asks: CutAsks;
  readonly now: CutNow | null;
}): Pick<PanelsMoves, 'openCut' | 'takeOut' | 'placeElsewhere' | 'raiseRows'> {
  const { dispatch, commit, faults, asks, now } = context;
  const done = (made: boolean) => {
    if (made) dispatch({ type: 'reset' });
  };
  return {
    openCut: () => dispatch({ type: 'open_cut' }),
    takeOut: () => done(commit((at) => panelsTakenOut(at, faults, asks.groundUnder, aKey))),
    placeElsewhere: () => {
      const kind = asks.wanted?.kind.id;
      if (now === null || kind === undefined || now.elsewhere.length === 0) return;
      const more = now.elsewhere.map((row) => ({ ...row, id: aKey(), kind }));
      done(commit((at) => panelsTakenOut(at, faults, asks.groundUnder, aKey, more)));
    },
    raiseRows: () => {
      const { cut, raiseTo } = asks;
      if (cut === null || raiseTo === null) return;
      done(commit((at) => rowsRaised(at, cut.rows, raiseTo)));
    },
  };
}
