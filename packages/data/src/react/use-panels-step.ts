'use client';
import type { DesignSubjectWire } from '@heliogrid/contracts';
import {
  type Coordinate,
  footGivesWay,
  type History,
  PANELS_STEP_START,
  type PanelFault,
  type PanelKind,
  type PanelMarketFacts,
  type PanelRow,
  type PanelsStepState,
  panelsStepAfter,
  type RoofFacts,
  type RoofScene,
  type StudioDocument,
} from '@heliogrid/domain';
import { useEffect, useMemo, useReducer, useState } from 'react';
import type { PanelRowShown } from './panel-row-shown';
import { cardMoves } from './panels-card-moves';
import { panelsCommitOf } from './panels-commit';
import { cutMoves } from './panels-cut-moves';
import { footMoves } from './panels-foot-moves';
import type { PanelsOnOffer } from './panels-on-offer';
import { pickerMoves } from './panels-picker-moves';
import { placeMoves } from './panels-place-moves';
import type { ChangeAt, PanelsMoves, PanelsScreen } from './panels-screen-view';
import { retried, tappedOn } from './panels-tap';
import { emptyRoofOf, standingOf, totalOf } from './panels-total';
import type { RowMoves } from './row-hand-view';
import { useSameData, useSameFields } from './same-data';
import { useStableMoves } from './stable-moves';
import { useCardAsks } from './use-card-asks';
import { cardAtEnd, useCardStart } from './use-card-start';
import { useMoreRoom } from './use-more-room';
import { bigSite, catalogState, useOwnPanel } from './use-own-panel';
import { type CardNow, cardOf } from './use-panel-card';
import { usePanelCatalog } from './use-panel-catalog';
import { type CutNow, cutNowOf, useCutAsks } from './use-panel-cut';
import type { PanelGround } from './use-panel-design';
import { usePanelLayouts } from './use-panel-layouts';
import { pickerViewOf, usePickerShelf } from './use-panel-picker';
import { usePanelRights } from './use-panel-rights';
import { usePanelSuns } from './use-panel-suns';
import { useCutSeen, usePanelsOpening } from './use-panels-opening';
import {
  type PanelsPlace,
  placeGroundMoves,
  usePanelsAround,
  usePlaceAsked,
  useWhyWants,
} from './use-panels-place';
import { useHandDesign, useRowHand } from './use-row-hand';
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
  /** The design and its rows as the screen draws them, and whether from above. */
  readonly shown: StudioDocument | null;
  readonly stands: readonly PanelRowShown[];
  readonly flat: boolean;
  readonly pin: Coordinate | null;
  /** The design as the panel maths reads it; `null` while what it stands on is still read. */
  readonly ground: PanelGround | null;
  readonly sun: SunYieldRead;
  /** The site lies south of the equator. */
  readonly southern: boolean;
  /** The placed panels that no longer fit (`usePanelCheck`). */
  readonly faults: readonly PanelFault[];
  /** Another step opened from here, or this one again (`use-later-steps.ts`). */
  readonly leadsBack: boolean;
  readonly changeAt: (at: ChangeAt) => void;
  readonly comeBack: () => void;
}

const NO_ROWS: readonly PanelRow[] = [];
const NO_KINDS: readonly PanelKind[] = [];
const NO_MARKS: readonly string[] = [];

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
  const { faults } = input;
  const cutInput = {
    ...{ document, scene, faults, facts: input.roofFacts, panel: facts },
    open: here && editable && state.foot?.kind === 'cut',
  };
  const cutAsks = useCutAsks(cutInput);
  const asked = usePlaceAsked(state, document, own);
  const read = useWhyWants(here ? ground : null, asked);
  // The ways to make more room are worked out once the slider is at its end, behind what the card shows.
  const [atEnd, setAtEnd] = useState(false);
  const more = useMoreRoom({
    ...{ asks, document, scene, facts, roofFacts: input.roofFacts },
    open: atEnd && asks.open,
    latitude: input.pin?.latitude ?? 0,
  });
  const wanted = useMemo(
    () =>
      [
        ...[cutAsks.wanted, read.wants.place, read.wants.normal],
        ...[...asks.lies, ...more].map((one) => one.wanted),
        ...shelf.wanted,
      ].filter((one) => one !== null),
    [cutAsks.wanted, read, asks.lies, more, shelf.wanted],
  );
  const layouts = usePanelLayouts(here ? ground : null, wanted);
  // Worked out again for a new answer, a new choice or a new need, never for a map that moves.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the layouts' version stands for their answers
  const card = useMemo(
    () => cardOf(cardInput, asks, more, layouts.of),
    [
      state,
      document,
      scene,
      subject,
      catalog.marks,
      sun,
      own,
      asks,
      more,
      standing,
      layouts.version,
    ],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: as the card above
  const cut = useMemo(
    () => cutNowOf(cutInput, cutAsks, layouts.of),
    [document, faults, cutAsks, cutInput.open, layouts.version],
  );

  useCardStart(cardInput, asks, layouts.of, dispatch);
  const isAtEnd = cardAtEnd(card);
  useEffect(() => setAtEnd(isAtEnd), [isAtEnd]);

  const empty = document !== null && rows.length === 0;
  const asksCut = state.foot?.kind === 'cut';
  usePanelsOpening({ here, editable, empty, isCut: faults.length > 0, asksCut, dispatch });
  const seen = useCutSeen(here, faults.length);

  const total = useMemo(
    () => totalOf({ rows, kinds, own, suns, sun, empty: emptyRoofOf(document, input.roofFacts) }),
    [rows, kinds, own, suns, sun, document, input.roofFacts],
  );
  const around = usePanelsAround({
    ...{ here, editable, state, document, ground, rows, kinds, card, sun, layouts, asked, read },
    cardKind: asks.kind,
  });

  const pickerView = pickerViewOf(picking, shelf, layouts.of);
  const commit = panelsCommitOf({ latest, change: input.change, setFull });
  const place = placeMoves({ state, dispatch, latest, commit, asks, card, panel: own, scene });
  const design = useHandDesign(input.roofFacts, facts, input.pin);
  const rowHand = useRowHand({
    ...{ document, here, editable, dispatch, commit, scene, design, shown: input.shown },
    ...{ hand: state.hand, free: state.foot === null || footGivesWay(state.foot) },
    ...{ stands: input.stands, flat: input.flat },
  });
  const { close, back } = footMoves(state, here, dispatch);
  const rowMoves = useStableMoves<RowMoves>(rowHand.moves);
  const moves: PanelsMoves = useStableMoves<PanelsMoves>({
    ...cardMoves({ dispatch, asks, card, changeAt: input.changeAt }),
    ...pickerMoves({
      state,
      dispatch,
      commit,
      catalog,
      own,
      picker: pickerView,
      setChosen,
      design,
    }),
    ...cutMoves({ dispatch, commit, faults, asks: cutAsks, now: cut }),
    ...placeGroundMoves({
      dispatch,
      commit,
      changeAt: input.changeAt,
      asked,
      now: around.now,
      ways: around.ways,
    }),
    ...{ changeAt: input.changeAt, comeBack: input.comeBack, cutSeen: seen.see },
    place: place.place,
    leaveEmpty: place.leaveEmpty,
    tapAt: (sight, near, scale) =>
      here && tappedOn({ around, editable, place, rowHand }, sight, near, scale),
    retry: () => retried(catalog, layouts),
    close,
    back,
    leave: () => dispatch({ type: 'reset' }),
  });
  const rights = usePanelRights(editable);
  const atFoot = footShown(here, state, card, cut);
  // The same view through a drag: only what the bar says of the row in hand changes it.
  const row = useSameData(rowHand.bar);
  const screen = useSameFields<PanelsScreen>({
    ...{ row, rowMoves },
    ...{ here, total, rights, moves, wayUp: around.wayUp, picker: pickerView },
    ...atFoot,
    ...groundShown(around.now),
    ...{ cutCount: faults.length, leadsBack: input.leadsBack },
    cutNote: seen.note && !input.leadsBack,
    catalog: catalogState(catalog),
  });
  const roofs = useMemo(() => new Set(asks.asks.map((ask) => ask.on)), [asks]);
  const kind = asks.kind ?? cutAsks.wanted?.kind ?? asked?.kind ?? null;
  const { shown: ways, adds } = around;
  const hand = rowHand.drawn;
  const offer = useMemo(
    () => ({ card, kind, roofs, ways, cut, adds, place: read.place, hand }),
    [card, kind, roofs, ways, cut, adds, read.place, hand],
  );
  return { screen, offer };
}

/** The line about the roof at the foot, and how many nobody can reach. */
const groundShown = ({
  why,
  way,
  shutCount,
}: PanelsPlace): Pick<PanelsScreen, 'why' | 'way' | 'shutCount'> => ({
  ...{ way, shutCount },
  why: why?.view ?? null,
});

/** What stands at the foot now: one part, or none. */
function footShown(
  here: boolean,
  { foot }: PanelsStepState,
  card: CardNow | null,
  cut: CutNow | null,
): Pick<PanelsScreen, 'footOpen' | 'card' | 'cut'> {
  return {
    footOpen: here && foot !== null && (foot.kind !== 'cut' || cut !== null),
    card: foot?.kind === 'card' ? (card?.view ?? null) : null,
    cut: cut?.view ?? null,
  };
}
