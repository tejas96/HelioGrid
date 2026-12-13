import {
  NO_PANEL_FILTER,
  type PanelsStepEvent,
  type PanelsStepState,
  wantKept,
} from '@heliogrid/domain';
import type { PanelOffered } from './panel-kind-of';
import type { PanelPicker, PanelsMoves } from './panels-screen-view';
import type { PanelCatalog } from './use-panel-catalog';

/** What a person does on the panel picker (`T-M05-004`): nothing changes until *Use this panel*. */
export function pickerMoves(context: {
  readonly state: PanelsStepState;
  readonly dispatch: (event: PanelsStepEvent) => void;
  readonly catalog: PanelCatalog;
  /** The panel the step lays with now. */
  readonly own: PanelOffered | null;
  readonly picker: PanelPicker | null;
  readonly setChosen: (panel: PanelOffered) => void;
}): Pick<
  PanelsMoves,
  | 'openPicker'
  | 'pickPanel'
  | 'pickerPage'
  | 'filter'
  | 'toggleFilter'
  | 'clearFilter'
  | 'search'
  | 'morePanels'
  | 'fillFact'
  | 'usePanel'
  | 'panelAdded'
> {
  const { state, dispatch, catalog, own, picker, setChosen } = context;
  return {
    openPicker: () => dispatch({ type: 'open_picker', picked: own?.key ?? null }),
    pickPanel: (key) => dispatch({ type: 'pick_panel', key }),
    pickerPage: (page) => dispatch({ type: 'picker_page', page }),
    filter: (to) => dispatch({ type: 'filter', to }),
    toggleFilter: () => dispatch({ type: 'toggle_filter' }),
    clearFilter: () => dispatch({ type: 'filter', to: NO_PANEL_FILTER }),
    search: (open) => dispatch({ type: 'search', open }),
    morePanels: () => {
      if (catalog.hasMore && !catalog.loadingMore) catalog.more();
    },
    fillFact: (fact, value) => {
      const key = picker?.picked?.key;
      if (key !== undefined) dispatch({ type: 'fill_fact', key, fact, value });
    },
    usePanel: () => {
      const picked = picker?.picked ?? null;
      if (picked === null || !picked.sized) return;
      setChosen(picked);
      // A size typed and a number a person set stay; one worked out from the need is worked out again.
      dispatch({ type: 'want', want: wantKept(state.card.want) });
      dispatch({ type: 'close' });
    },
    panelAdded: (key) => dispatch({ type: 'pick_panel', key }),
  };
}
