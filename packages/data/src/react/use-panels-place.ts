'use client';
import {
  areaRemoved,
  type EmptyPlace,
  objectKindOf,
  objectsOf,
  type PanelFault,
  type PanelKind,
  type PanelRow,
  type PanelsStepEvent,
  type PanelsStepState,
  panelsLaidOn,
  panelsTakenOut,
  type RoofWay,
  type RowDraft,
  type RowGround,
  rowsAdded,
  rowsMoved,
  type StudioDocument,
  takenOutCount,
} from '@heliogrid/domain';
import type { RoofAsk } from '@heliogrid/domain/studio-kernel';
import { useMemo } from 'react';
import { aKey } from '../client/creation-key';
import { kwhPerPanelOf } from './panel-card-of';
import { type PanelOffered, panelKindFrom, panelSized } from './panel-kind-of';
import type { WayView } from './panel-place-view';
import { type WhyNow, type WhyWants, whyNowOf, whyWantsOf } from './panel-why-of';
import { choiceOf, roofAsksOf } from './panels-asks';
import type { PanelsCommit } from './panels-commit';
import type { ChangeAt } from './panels-screen-view';
import { wayUpOf } from './panels-total';
import { type PlaceAsked, useEmptyPlace } from './use-empty-place';
import type { CardNow } from './use-panel-card';
import type { PanelGround } from './use-panel-design';
import type { LayoutRead, LayoutWanted, PanelLayouts } from './use-panel-layouts';
import { type PanelWays, usePanelWays } from './use-panel-ways';
import type { SunYieldRead } from './use-sun-yield';

/**
 * One place of a roof, pressed (`T-M05-004`, S5 to S8): why it is empty with the one button that changes
 * it, and the way a person walks to every panel. Each yes is one Undo step.
 */

const NO_ROWS: readonly PanelRow[] = [];
const NO_KINDS: readonly PanelKind[] = [];

/** The ask of one roof as it is laid now; a roof left empty on purpose is read as it starts. */
const askOn = (document: StudioDocument, on: string): RoofAsk =>
  roofAsksOf(document, {}).find((ask) => ask.on === on) ?? { on, hold: null, lie: 'house' };

/** The place pressed, with what it is read against; `null` while nothing is asked. */
export function usePlaceAsked(
  state: PanelsStepState,
  document: StudioDocument | null,
  own: PanelOffered | null,
): PlaceAsked | null {
  const foot = state.foot?.kind === 'why' ? state.foot : null;
  return useMemo(() => {
    if (foot === null || document === null) return null;
    const { rows = NO_ROWS, kinds = NO_KINDS } = document.panels ?? {};
    // The panel that stands on this roof, else the one the step lays with.
    const stands = rows.find((row) => row.on === foot.on)?.kind;
    const held = kinds.find(({ id }) => id === stands);
    const kind =
      held ?? (own === null || !panelSized(own) ? null : panelKindFrom(own, undefined, own.key));
    return kind === null ? null : { foot, rows, kinds, kind, ask: askOn(document, foot.on) };
  }, [foot, document, own]);
}

export interface PanelsPlace {
  readonly place: EmptyPlace | null;
  readonly why: WhyNow | null;
  readonly way: WayView | null;
  /** How many panels and things nobody can reach, as last worked out. */
  readonly shutCount: number;
}

/** The layouts the open reason's button is worked out from. */
export function useWhyWants(ground: PanelGround | null, asked: PlaceAsked | null) {
  const place = useEmptyPlace(ground, asked);
  const wants = useMemo(() => whyWantsOf(place, asked), [place, asked]);
  return useMemo(() => ({ place, wants }), [place, wants]);
}

export function panelsPlaceOf(input: {
  readonly state: PanelsStepState;
  readonly document: StudioDocument | null;
  readonly asked: PlaceAsked | null;
  readonly place: EmptyPlace | null;
  readonly wants: WhyWants;
  readonly layoutOf: (wanted: LayoutWanted) => LayoutRead;
  readonly perPanel: number | null;
  readonly ways: PanelWays;
}): PanelsPlace {
  const { state, document, asked, place, wants, layoutOf, perPanel, ways } = input;
  const why =
    place === null || asked === null || document === null
      ? null
      : whyNowOf({ place, asked, document, wants, layoutOf, perPanel });
  const shutOf = (way: RoofWay) => way.shut.length + way.shutThings.length;
  return {
    ...{ place, why },
    way: state.foot?.kind === 'way' ? wayOf(ways, document) : null,
    shutCount: (ways.last ?? []).reduce((sum, way) => sum + shutOf(way), 0),
  };
}

/** The roofs whose way does not reach everything. */
const shutOn = (ways: readonly RoofWay[]) =>
  ways.filter((way) => way.shut.length + way.shutThings.length > 0);

/** The panels that come out so the rest can be reached, as faults. */
const takesOf = (ways: readonly RoofWay[]): readonly PanelFault[] =>
  shutOn(ways).flatMap((way) =>
    way.takes.map(({ row, cell }) => ({ row, cell, why: 'row' as const })),
  );

/** On a flat roof the rows stand level; a way is walked on no other. */
const LEVEL = (): RowGround => ({ slopeDeg: 0, downDeg: 0 });

function wayOf({ now, last }: PanelWays, document: StudioDocument | null): WayView {
  const ways = last ?? [];
  const shut = shutOn(ways);
  const rows = document?.panels?.rows ?? NO_ROWS;
  const things = new Map(
    (document === null ? [] : objectsOf(document)).map((one) => [one.id, one]),
  );
  const apart = shut.length > 0 && shut.every((way) => way.apart !== null);
  const takes = document === null ? 0 : takenOutCount(document, takesOf(ways), LEVEL);
  return {
    looking: now === null,
    shut: shut.reduce((sum, way) => sum + way.shut.length, 0),
    things: shut.flatMap((way) =>
      way.shutThings.flatMap((id) => {
        const thing = things.get(id);
        return thing === undefined ? [] : [objectKindOf(thing.kind)];
      }),
    ),
    noWayUp: ways.some((way) => way.noWayUp && rows.some((row) => row.on === way.on)),
    opens: apart ? { kind: 'apart' } : takes > 0 ? { kind: 'take', count: takes } : null,
  };
}

/** What a person does with the line at the foot. */
export function placeGroundMoves(context: {
  readonly dispatch: (event: PanelsStepEvent) => void;
  readonly commit: PanelsCommit;
  readonly changeAt: (at: ChangeAt) => void;
  readonly asked: PlaceAsked | null;
  readonly now: PanelsPlace;
  readonly ways: PanelWays;
}) {
  const { dispatch, commit, changeAt, asked, now, ways } = context;
  const done = (made: boolean) => {
    if (made) dispatch({ type: 'close' });
  };
  /** The rows looked at in glass are the design's. */
  const add = (rows: readonly RowDraft[]) => {
    if (asked === null || rows.length === 0) return;
    const { kind } = asked;
    const isNew = !asked.kinds.some(({ id }) => id === kind.id);
    const named = isNew ? { ...kind, id: aKey() } : kind;
    const placed = rows.map(
      (row): PanelRow => ({ ...row, id: aKey(), kind: named.id, setBy: 'person' }),
    );
    done(commit((at) => rowsAdded(at, placed, named)));
  };
  /** The roof laid again whole, its rows closer. */
  const closer = () => {
    const layout = now.why?.instead ?? null;
    if (asked === null || layout === null) return;
    const { kind, foot } = asked;
    const on = foot.on;
    done(
      commit((at) => {
        const before = at.panels?.setups.find((setup) => setup.on === on);
        const rows = layout.rows.map((row): PanelRow => ({ ...row, id: aKey(), kind: kind.id }));
        return panelsLaidOn(at, {
          ...{ kind, rows, roofs: new Set([on]), stays: new Set() },
          setups: [
            {
              ...choiceOf(before, { closer: true }),
              ...{ on, kind: kind.id, hold: rows[0]?.hold ?? 'blocks' },
              want: { count: layout.order.length, setBy: 'person' },
            },
          ],
        });
      }),
    );
  };
  /** The card on this roof, with as many as it holds: the person slides back from there. */
  const openLaying = (on: string, to?: Parameters<typeof choiceOf>[1]) => {
    dispatch({ type: 'open_card', on });
    if (to !== undefined) dispatch({ type: 'choose', roofs: [on], to });
    dispatch({ type: 'want', want: { from: 'roof', count: 0 } });
  };
  const whyAct = () => {
    const { why, place } = now;
    if (why === null || place === null || why.view.act === null) return;
    const { act, reason } = why.view;
    const { on } = place;
    switch (act.kind) {
      case 'change_gap':
      case 'change_type':
        return changeAt({ roof: on });
      case 'measure':
        return changeAt({ roof: on, ...(reason.kind === 'photo' ? { side: reason.side } : {}) });
      case 'move_thing':
      case 'change_thing':
        return 'thing' in reason ? changeAt({ thing: reason.thing }) : undefined;
      case 'turn_on':
        return reason.kind === 'side_off' ? openLaying(on, { sidesOff: reason.others }) : undefined;
      case 'place_more':
        return openLaying(on);
      case 'lift':
      case 'use_shady':
      case 'add_more':
      case 'add_one':
        return add(why.adds);
      case 'closer':
        return closer();
      case 'show_way':
        return dispatch({ type: 'open_way' });
      case 'way_up':
        return dispatch({ type: 'open_way_up' });
      case 'free_area':
        return done(commit((at) => areaRemoved(at, act.area)));
    }
  };
  return {
    whyAct,
    openWay: () => dispatch({ type: 'open_way' }),
    /** Opens the way: the rows move apart, else the fewest panels come out. */
    clearWay: () => {
      const found = ways.now ?? [];
      const { opens } = now.way ?? { opens: null };
      if (opens === null) return;
      commit((at) =>
        opens.kind === 'apart'
          ? rowsMoved(
              at,
              shutOn(found).flatMap((way) => way.apart ?? []),
            )
          : panelsTakenOut(at, takesOf(found), LEVEL, aKey),
      );
    },
  };
}

/** The way shown, the place pressed and what stands round it, as the step reads them. */
export function usePanelsAround(input: {
  readonly here: boolean;
  readonly editable: boolean;
  readonly state: PanelsStepState;
  readonly document: StudioDocument | null;
  readonly ground: PanelGround | null;
  readonly rows: readonly PanelRow[];
  readonly kinds: readonly PanelKind[];
  readonly card: CardNow | null;
  readonly cardKind: PanelKind | null;
  readonly sun: SunYieldRead;
  readonly layouts: Pick<PanelLayouts, 'of' | 'version'>;
  readonly asked: PlaceAsked | null;
  readonly read: ReturnType<typeof useWhyWants>;
}) {
  const { state, document, rows, kinds, card, cardKind, sun, layouts, asked, read } = input;
  const showsWay = state.foot?.kind === 'way_up';
  // Where people come up is shown for the layout on offer; else the way is that of the design's rows.
  const onOffer = showsWay ? card : null;
  const offered = useMemo(
    () =>
      onOffer === null ? rows : onOffer.rows.map((row, i): PanelRow => ({ ...row, id: `${i}` })),
    [onOffer, rows],
  );
  const offeredKinds = useMemo(
    () => (onOffer === null || cardKind === null ? kinds : [cardKind]),
    [onOffer, cardKind, kinds],
  );
  const walks = input.here && input.editable && (showsWay || (card === null && rows.length > 0));
  const ways = usePanelWays(input.ground, offered, offeredKinds, walks);
  const perPanel = kwhPerPanelOf(asked?.kind.spec.watt ?? 0, sun.value?.kwhPerKwp ?? null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the layouts' version stands for their answers
  const now = useMemo(
    () => panelsPlaceOf({ state, document, asked, ways, perPanel, layoutOf: layouts.of, ...read }),
    [state, document, asked, read, ways.now, ways.last, perPanel, layouts.version],
  );
  const wayUp = useMemo(
    () => (showsWay ? wayUpOf(document, offered, ways.now) : null),
    [showsWay, document, offered, ways.now],
  );
  const shown = showsWay || now.way !== null ? (ways.now ?? ways.last) : null;
  return { now, ways, wayUp, shown, showsWay, adds: now.why?.adds ?? NO_DRAFTS };
}

const NO_DRAFTS: readonly RowDraft[] = [];
