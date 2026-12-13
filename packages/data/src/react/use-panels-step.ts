'use client';
import type { DesignSubjectWire } from '@heliogrid/contracts';
import {
  can,
  type History,
  holdsOutright,
  PANELS_STEP_START,
  type PanelKind,
  type PanelMarketFacts,
  type PanelRow,
  type PanelsStepState,
  panelsStepAfter,
  type RoofFacts,
  type RoofScene,
  roofArea,
  type StudioDocument,
} from '@heliogrid/domain';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { type PanelOffered, panelFilledIn, panelOfDesign, panelSized } from './panel-kind-of';
import { cardMoves } from './panels-card-moves';
import { pickerMoves } from './panels-picker-moves';
import { placeMoves } from './panels-place-moves';
import type { PanelsMoves, PanelsScreen } from './panels-screen-view';
import { emptyRoofOf, standingOf, totalOf, wayUpOf } from './panels-total';
import { useStableMoves } from './stable-moves';
import { useCardAsks } from './use-card-asks';
import { type CardNow, cardOf, cardStartOf } from './use-panel-card';
import { usePanelCatalog } from './use-panel-catalog';
import type { PanelGround } from './use-panel-design';
import { usePanelLayouts } from './use-panel-layouts';
import { pickerViewOf, usePickerShelf } from './use-panel-picker';
import { usePanelSuns } from './use-panel-suns';
import { usePanelWays } from './use-panel-ways';
import { useSession } from './use-session';
import type { SunYieldRead } from './use-sun-yield';

export interface PanelsInput {
  readonly document: StudioDocument | null;
  readonly latest: { readonly current: History<StudioDocument> | null };
  /** One change of the design; `false` where it was refused (a reader, or the save's size). */
  readonly change: (next: History<StudioDocument>) => boolean;
  /** The Panels step is in hand. */
  readonly here: boolean;
  readonly editable: boolean;
  /** What the host knows of the customer's need; `null` until the design is read. */
  readonly subject: DesignSubjectWire | null;
  readonly loadKw: number | null;
  readonly facts: PanelMarketFacts;
  readonly roofFacts: RoofFacts;
  readonly scene: RoofScene;
  /** The design as the panel maths reads it; `null` while what it stands on is still read. */
  readonly ground: PanelGround | null;
  readonly sun: SunYieldRead;
  /** The site lies south of the equator. */
  readonly southern: boolean;
}

/** What the scene draws of the step, beside the design's own rows. */
export interface PanelsOnOffer {
  readonly card: CardNow | null;
  readonly kind: PanelKind | null;
  /** The roofs the card lays: their own rows step aside for the ones on offer. */
  readonly roofs: ReadonlySet<string>;
  readonly ways: ReturnType<typeof usePanelWays>;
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

/** The panel the step lays with: the one picked here, else the design's own, else the catalog's first. */
function useOwnPanel(
  document: StudioDocument | null,
  catalog: ReturnType<typeof usePanelCatalog>,
  filled: PanelsStepState['filled'],
) {
  const [chosen, setChosen] = useState<PanelOffered | null>(null);
  const main = document?.panels?.kinds[0];
  const started = catalog.start.kind === 'ready' ? catalog.start.value : null;
  const own = useMemo(
    () =>
      chosen ??
      (main === undefined ? null : panelOfDesign(main)) ??
      (started === null ? null : startPanelOf(started)),
    [chosen, main, started],
  );
  return {
    own: useMemo(() => (own === null ? null : panelFilledIn(own, filled[own.key])), [own, filled]),
    setChosen,
  };
}

/** The Panels step: its view and its acts (`T-M05-004`). Each change is one Undo step. */
export function usePanelsStep(input: PanelsInput): {
  readonly screen: PanelsScreen;
  readonly offer: PanelsOnOffer;
} {
  const { document, latest, here, editable, subject, ground, scene, sun, facts } = input;
  const [state, dispatch] = useReducer(panelsStepAfter, PANELS_STEP_START);
  const [, setFull] = useState(false);
  const rows = document?.panels?.rows ?? NO_ROWS;
  const kinds = document?.panels?.kinds ?? NO_KINDS;
  const marksFirst = subject?.marksFirst ?? NO_MARKS;
  const filter = state.foot?.kind === 'picker' ? state.foot.picker.filter : null;
  const catalog = usePanelCatalog({ open: here, filter, marksFirst });
  const { own, setChosen } = useOwnPanel(document, catalog, state.filled);

  const suns = usePanelSuns(here ? ground : null, rows, kinds);
  const standing = useMemo(
    () =>
      standingOf({
        rows: rows.filter((row) => state.card.on !== null && row.on !== state.card.on),
        ...{ kinds, suns, sun },
      }),
    [rows, kinds, suns, sun, state.card.on],
  );
  const cardInput = {
    standing,
    ...{ state, document, scene, facts, subject, catalog, marksFirst, sun },
    ...{ roofFacts: input.roofFacts, loadKw: input.loadKw, panel: own, southern: input.southern },
  };
  const asks = useCardAsks(cardInput);
  const big = useMemo(() => document !== null && bigSite(document), [document]);
  const picking = {
    ...{ state, catalog, own, asks: asks.asks, big, marksFirst },
    marksAsked: facts.netMetering.marks,
  };
  const shelf = usePickerShelf(picking);
  const wanted = useMemo(
    () => [...asks.lies.map((one) => one.wanted), ...shelf.wanted],
    [asks.lies, shelf.wanted],
  );
  const layouts = usePanelLayouts(here ? ground : null, wanted);
  // Worked out again for a new answer, a new choice or a new need, never for a map that moves.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the layouts' version stands for their answers
  const card = useMemo(
    () => cardOf(cardInput, asks, layouts.of),
    [state, document, scene, subject, catalog.marks, sun, own, asks, standing, layouts.version],
  );

  // The number the need comes to is held once the first layout says it: a slower answer of the energy
  // source never moves the panels of an open card.
  const start =
    asks.open && state.card.want === null ? cardStartOf(cardInput, asks, layouts.of) : null;
  const startKey = start === null ? null : JSON.stringify(start);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key is the whole of the start
  useEffect(() => {
    if (start !== null) dispatch({ type: 'want', want: start });
  }, [startKey]);

  // The step opens with a finished offer where the design has no panel yet.
  const opened = useRef(false);
  const empty = document !== null && rows.length === 0;
  useEffect(() => {
    const first = here && !opened.current;
    opened.current = here;
    if (first && editable && empty) dispatch({ type: 'open_card', on: null });
  }, [here, editable, empty]);

  const total = useMemo(
    () => totalOf({ rows, kinds, own, suns, sun, empty: emptyRoofOf(document, input.roofFacts) }),
    [rows, kinds, own, suns, sun, document, input.roofFacts],
  );
  const showsWay = state.foot?.kind === 'way_up';
  const offered = useMemo(
    () => (card === null ? rows : card.rows.map((row, i): PanelRow => ({ ...row, id: `${i}` }))),
    [card, rows],
  );
  const offeredKinds = useMemo(
    () => (asks.kind === null ? kinds : [asks.kind]),
    [asks.kind, kinds],
  );
  const ways = usePanelWays(ground, offered, offeredKinds, showsWay);

  const pickerView = pickerViewOf(picking, shelf, layouts.of);
  const place = placeMoves({
    ...{ state, dispatch, latest, change: input.change, asks, card, panel: own, scene, setFull },
  });
  const close = () => dispatch({ type: 'close' });
  /** Back inside the part on top: a panel's numbers, the phone's search, the card's lines; then it closes. */
  const back = (): boolean => {
    if (!here || state.foot === null) return false;
    const { foot } = state;
    if (foot.kind === 'picker' && foot.picker.page !== 'shelf') {
      dispatch({ type: 'picker_page', page: 'shelf' });
    } else if (foot.kind === 'picker' && foot.picker.searching) {
      dispatch({ type: 'search', open: false });
    } else if (foot.kind === 'card' && state.card.page === 'lines') {
      dispatch({ type: 'lines', open: false });
    } else close();
    return true;
  };
  const moves: PanelsMoves = useStableMoves<PanelsMoves>({
    ...cardMoves({ dispatch, asks, card }),
    ...pickerMoves({ state, dispatch, catalog, own, picker: pickerView, setChosen }),
    place: place.place,
    leaveEmpty: place.leaveEmpty,
    tapAt: (sight) => {
      if (!here) return false;
      if (showsWay && editable) place.wayUpAt(sight);
      return true;
    },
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
    const prices = holdsOutright(held, 'onboarding.manage_catalog');
    return {
      adds: editable && (prices || can(held, 'onboarding.add_own_catalog_items')),
      prices,
    };
  }, [roles, editable]);
  const footOpen = here && state.foot !== null;
  const wayUp = useMemo(
    () => (showsWay ? wayUpOf(document, offered, ways) : null),
    [showsWay, document, offered, ways],
  );
  const screen: PanelsScreen = {
    ...{ here, footOpen, total, rights, moves, wayUp, picker: pickerView },
    card: state.foot?.kind === 'card' ? (card?.view ?? null) : null,
    catalog: catalogState(catalog),
  };
  const roofs = useMemo(() => new Set(asks.asks.map((ask) => ask.on)), [asks]);
  const offer = useMemo(
    () => ({ card, kind: asks.kind, roofs, ways }),
    [card, asks.kind, roofs, ways],
  );
  return { screen, offer };
}

function catalogState({
  start,
  whole,
}: ReturnType<typeof usePanelCatalog>): PanelsScreen['catalog'] {
  if (start.kind !== 'ready') return start.kind === 'failed' ? 'failed' : 'coming';
  return whole === 0 ? 'empty' : 'stocked';
}
