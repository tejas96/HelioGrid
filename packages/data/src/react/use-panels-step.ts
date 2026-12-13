'use client';
import type { DesignSubjectWire } from '@heliogrid/contracts';
import {
  can,
  holdsOutright,
  kwOfPanels,
  kwpShown,
  NO_PANEL_FILTER,
  PANELS_STEP_START,
  type PanelKind,
  type PanelRow,
  panelsIn,
  panelsStepAfter,
  roofArea,
  type StudioDocument,
} from '@heliogrid/domain';
import { useMemo, useReducer, useState } from 'react';
import { type PanelOffered, panelOfDesign, panelSized } from './panel-kind-of';
import { roofAsksOf } from './panels-asks';
import type { PanelsMoves, PanelsScreen, PanelsTotal } from './panels-screen-view';
import { useStableMoves } from './stable-moves';
import { usePanelCatalog } from './use-panel-catalog';
import type { PanelGround } from './use-panel-design';
import { usePanelLayouts } from './use-panel-layouts';
import { pickerViewOf, usePickerShelf } from './use-panel-picker';
import { useSession } from './use-session';

export interface PanelsInput {
  readonly document: StudioDocument | null;
  /** The Panels step is in hand. */
  readonly here: boolean;
  readonly editable: boolean;
  /** What the host knows of the customer's need; `null` until the design is read. */
  readonly subject: DesignSubjectWire | null;
  /** The marks net metering asks of a panel in this market. */
  readonly marksAsked: readonly string[];
  /** The design as the panel maths reads it; `null` while what it stands on is still read. */
  readonly ground: PanelGround | null;
}

const NO_ROWS: readonly PanelRow[] = [];
const NO_KINDS: readonly PanelKind[] = [];
const NO_MARKS: readonly string[] = [];

/** The first panel that can be bought and laid now, in the order the catalog gives them. */
const startPanelOf = (panels: readonly PanelOffered[]): PanelOffered | null =>
  panels.find((panel) => panel.stock === null && panelSized(panel)) ?? panels[0] ?? null;

/** Past this much roof, in square metres, laying it for each panel on the shelf takes seconds. */
const BIG_SITE_M2 = 4_000;
const bigSite = (document: StudioDocument): boolean =>
  document.roofs.reduce((sum, roof) => sum + roofArea(roof.corners), 0) > BIG_SITE_M2;

/** The design's panels in one line. */
function totalOf(
  rows: readonly PanelRow[],
  kinds: readonly PanelKind[],
  panel: PanelOffered | null,
): PanelsTotal {
  const watts = new Map(kinds.map((kind) => [kind.id, kind.spec.watt ?? 0]));
  let count = 0;
  let kw = 0;
  for (const row of rows) {
    const panels = panelsIn(row);
    count += panels;
    kw += kwOfPanels(panels, watts.get(row.kind) ?? 0);
  }
  return { count, kwp: kwpShown(kw), panel };
}

/** The Panels step: its view and its acts (`T-M05-004`). Each change is one Undo step. */
export function usePanelsStep(input: PanelsInput): PanelsScreen {
  const { document, here, editable, subject, marksAsked, ground } = input;
  const [state, dispatch] = useReducer(panelsStepAfter, PANELS_STEP_START);
  const rows = document?.panels?.rows ?? NO_ROWS;
  const kinds = document?.panels?.kinds ?? NO_KINDS;
  const marksFirst = subject?.marksFirst ?? NO_MARKS;
  const filter = state.foot?.kind === 'picker' ? state.foot.picker.filter : null;
  const catalog = usePanelCatalog({ open: here, filter, marksFirst });
  // The panel the step lays with: the one picked here, else the design's own, else the catalog's first.
  const [chosen, setChosen] = useState<PanelOffered | null>(null);
  const [main] = kinds;
  const started = catalog.start.kind === 'ready' ? catalog.start.value : null;
  const own = useMemo(
    () =>
      chosen ??
      (main === undefined ? null : panelOfDesign(main)) ??
      (started === null ? null : startPanelOf(started)),
    [chosen, main, started],
  );
  const asks = useMemo(() => (document === null ? [] : roofAsksOf(document)), [document]);
  const big = useMemo(() => document !== null && bigSite(document), [document]);
  const picking = { state, catalog, own, asks, big, marksFirst, marksAsked };
  const shelf = usePickerShelf(picking);
  const layouts = usePanelLayouts(here ? ground : null, shelf.wanted);
  const pickerView = pickerViewOf(picking, shelf, layouts.of);
  const total = useMemo(() => totalOf(rows, kinds, own), [rows, kinds, own]);

  const close = () => dispatch({ type: 'close' });
  /** Back inside the picker: a panel's numbers, then the phone's search, then the picker itself. */
  const back = (): boolean => {
    if (!here || state.foot === null) return false;
    const { picker: open } = state.foot;
    if (open.page !== 'shelf') dispatch({ type: 'picker_page', page: 'shelf' });
    else if (open.searching) dispatch({ type: 'search', open: false });
    else close();
    return true;
  };
  const moves: PanelsMoves = useStableMoves<PanelsMoves>({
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
      const key = pickerView?.picked?.key;
      if (key !== undefined) dispatch({ type: 'fill_fact', key, fact, value });
    },
    usePanel: () => {
      const picked = pickerView?.picked ?? null;
      if (picked === null || !picked.sized) return;
      setChosen(picked);
      close();
    },
    panelAdded: (key) => dispatch({ type: 'pick_panel', key }),
    retry: () => {
      if (catalog.read.kind === 'failed') catalog.read.retry();
      if (catalog.start.kind === 'failed') catalog.start.retry();
      layouts.retry();
    },
    close,
    back,
    leave: () => dispatch({ type: 'reset' }),
  });
  const roles = useSession().user?.tenant?.roles;
  const rights = useMemo(() => {
    const held = roles ?? [];
    return {
      adds:
        editable &&
        (can(held, 'onboarding.add_own_catalog_items') ||
          holdsOutright(held, 'onboarding.manage_catalog')),
      prices: holdsOutright(held, 'onboarding.manage_catalog'),
    };
  }, [roles, editable]);
  const footOpen = here && state.foot !== null;
  return { here, footOpen, picker: pickerView, total, rights, moves };
}
